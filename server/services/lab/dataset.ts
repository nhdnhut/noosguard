import crypto from 'node:crypto';
import type { Db } from '../../db';
import { webauthn } from '../../env';
import { publish } from '../../lib/bus';
import { encryptSecret, sha256Hex } from '../../lib/crypto';
import { SoftAuthenticator } from '../../lib/softAuthenticator';
import { audit, type Actor } from '../audit';
import { beginRegistration, claimLink, createLinkCode, finishRegistration } from '../noosid';
import { ingestBeacon } from '../shield';
import { enrollDevice, type Tenant } from '../trust';

/* Sandbox Lab dataset: synthetic cards on the issuer BIN directory, synthetic
   shoppers, and one virtual phone per shopper (a P-256 device key; a share of
   shoppers also hold a NoosID account with a software passkey, linked to this
   business). Everything lives in Test mode only. */

export const LAB_PAGE = '/lab/checkout';
export const LAB_ORIGIN = 'https://shop.lab.noosguard.test';
export const LAB_SCRIPTS = [
  `${LAB_ORIGIN}/_next/static/chunks/checkout.js`,
  `${LAB_ORIGIN}/_next/static/chunks/framework.js`,
  'https://js.stripe-like-psp.test/v3/elements.js',
  'https://www.googletagmanager.com/gtm.js',
];

const FAMILY = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
const MIDDLE = ['Văn', 'Thị', 'Minh', 'Ngọc', 'Thanh', 'Quang', 'Hữu', 'Thu', 'Gia', 'Đức', 'Hoài', 'Khánh'];
const GIVEN = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Hải', 'Hạnh', 'Hiếu', 'Hoa', 'Hùng', 'Khoa', 'Lan', 'Linh', 'Long', 'Mai', 'Nam', 'Nga', 'Phúc', 'Phương', 'Quân', 'Tâm', 'Thảo', 'Trang', 'Trung', 'Tú', 'Vy', 'Yến'];
const CITIES = ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ', 'Huế', 'Nha Trang', 'Biên Hòa', 'Vũng Tàu', 'Buôn Ma Thuột'];

/** Deterministic PRNG so a seed reproduces the same dataset. */
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function luhnComplete(partial: string) {
  let sum = 0;
  for (let i = 0; i < partial.length; i++) {
    let d = Number(partial[partial.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return partial + String((10 - (sum % 10)) % 10);
}

export function luhnValid(pan: string) {
  return luhnComplete(pan.slice(0, -1)) === pan;
}

export function labTenant(row: { id: string; slug: string; name: string; pulse_config: unknown }): Tenant {
  return { id: row.id, slug: row.slug, name: row.name, pulse_config: (row.pulse_config ?? null) as Tenant['pulse_config'], livemode: false };
}

async function setProgress(db: Db, tenantId: string, progress: number) {
  await db.query(`UPDATE lab_datasets SET progress=$2 WHERE tenant_id=$1`, [tenantId, progress]);
  publish({ id: tenantId, livemode: false }, 'lab.dataset', { progress });
}

/** Removes a previous dataset (its NoosID accounts and device keys too). */
async function clearDataset(db: Db, tenantId: string) {
  await db.query(
    `DELETE FROM noosid_users WHERE id IN (SELECT noosid_user_id FROM lab_users WHERE tenant_id=$1 AND noosid_user_id IS NOT NULL)`,
    [tenantId],
  );
  await db.query(
    `UPDATE devices SET status='UNLINKED', unlinked_at=NOW() WHERE tenant_id=$1 AND livemode=FALSE AND customer_ref LIKE 'lab:%' AND status='ACTIVE'`,
    [tenantId],
  );
  await db.query(`DELETE FROM lab_users WHERE tenant_id=$1`, [tenantId]);
  await db.query(`DELETE FROM lab_cards WHERE tenant_id=$1`, [tenantId]);
}

export async function generateDataset(
  db: Db,
  tenantRow: { id: string; slug: string; name: string; pulse_config: unknown; publishable_key: string },
  actor: Actor,
  opts: { cards: number; users: number; noosidShare: number; seed: number },
) {
  const tenant = labTenant(tenantRow);
  const rand = prng(opts.seed);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  try {
    await clearDataset(db, tenant.id);

    /* ---- cards ---- */
    const bins = await db.query<{ prefix: string; brand: string; issuer: string; country: string }>(
      `SELECT prefix, brand, issuer, country FROM bin_directory ORDER BY prefix`,
    );
    // Domestic Napas cards dominate Vietnamese e-commerce; international BINs fill the rest.
    const weighted = bins.flatMap((b) => Array(b.brand === 'NAPAS' ? 3 : 1).fill(b));
    const thisYear = new Date().getUTCFullYear();
    const seen = new Set<string>();
    const rows: unknown[][] = [];
    for (let i = 0; rows.length < opts.cards; i++) {
      const b = pick(weighted);
      let partial = b.prefix;
      while (partial.length < 15) partial += String(Math.floor(rand() * 10));
      const pan = luhnComplete(partial);
      if (seen.has(pan)) continue;
      seen.add(pan);
      const r = rand();
      const condition = r < 0.72 ? 'good' : r < 0.82 ? 'insufficient' : r < 0.95 ? 'stolen' : 'expired';
      const kind = b.brand === 'NAPAS' ? (rand() < 0.85 ? 'debit' : 'credit') : rand() < 0.6 ? 'credit' : 'debit';
      const expYear = condition === 'expired' ? thisYear - 1 - Math.floor(rand() * 2) : thisYear + 1 + Math.floor(rand() * 5);
      rows.push([
        tenant.id,
        rows.length,
        pan.slice(0, 6),
        pan.slice(-4),
        // Fingerprint as a merchant would compute it; the PAN itself is discarded.
        sha256Hex(`lab:${tenant.id}:${pan}`).slice(0, 32),
        b.brand,
        b.issuer,
        kind,
        1 + Math.floor(rand() * 12),
        expYear,
        condition,
      ]);
    }
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const values = chunk.map((_, k) => `(${Array.from({ length: 11 }, (__, j) => `$${k * 11 + j + 1}`).join(',')})`).join(',');
      await db.query(
        `INSERT INTO lab_cards (tenant_id, idx, bin, last4, fingerprint, brand, issuer, kind, exp_month, exp_year, condition) VALUES ${values}`,
        chunk.flat(),
      );
      await setProgress(db, tenant.id, Math.round(((i + chunk.length) / rows.length) * 40));
    }

    /* ---- shoppers + virtual phones ---- */
    // Each shopper owns 1–3 cards in good standing (or occasionally short of
    // funds); the rest of the population — including reported-stolen cards —
    // is the "dump" card-testing bots buy on the dark web.
    const usable = await db.query<{ idx: number }>(
      `SELECT idx FROM lab_cards WHERE tenant_id=$1 AND condition IN ('good','insufficient') ORDER BY idx LIMIT $2`,
      [tenant.id, opts.users * 3],
    );
    let cursor = 0;
    let noosidCount = 0;
    const noosidEvery = opts.noosidShare > 0 ? Math.max(1, Math.round(1 / opts.noosidShare)) : 0;
    // Each dataset is a new population: refs carry the dataset seed, so a rebuild never
    // looks like the old shoppers replacing their devices (an account-takeover signal).
    const gen = (opts.seed % 46656).toString(36).padStart(3, '0');
    for (let u = 0; u < opts.users; u++) {
      const name = `${pick(FAMILY)} ${pick(MIDDLE)} ${pick(GIVEN)}`;
      const email = `lab${u}.${tenant.slug}@sandbox.noosid.test`;
      const customerRef = `lab:${gen}-${u}`;
      const deviceRef = `lab-phone-${gen}-${u}`;
      const keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
      const jwk = keys.publicKey.export({ format: 'jwk' });
      await enrollDevice(db, tenant, { customerRef, publicJwk: jwk, userAgent: `NoosGuard Lab virtual phone #${u}` });

      let noosidUserId: string | null = null;
      let authenticatorEnc: string | null = null;
      if (noosidEvery && u % noosidEvery === 0) {
        const phone = new SoftAuthenticator(webauthn.origins[0]);
        const reg = await db.tx((q) => beginRegistration(q, { email, displayName: name }, { lab: true }));
        const out = await db.tx((q) =>
          finishRegistration(q, { challengeId: reg.challengeId, response: phone.register(reg.options), label: `Virtual phone #${u}`, virtual: true }),
        );
        const code = await db.tx((q) => createLinkCode(q, tenant, customerRef));
        await db.tx((q) => claimLink(q, out.userId, code.code));
        noosidUserId = out.userId;
        authenticatorEnc = encryptSecret(JSON.stringify(phone.exportState()));
        noosidCount++;
      }

      const owned = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < owned && cursor < usable.length; k++, cursor++) {
        await db.query(`UPDATE lab_cards SET owner_idx=$3 WHERE tenant_id=$1 AND idx=$2`, [tenant.id, usable[cursor].idx, u]);
      }
      await db.query(
        `INSERT INTO lab_users (tenant_id, idx, name, email, city, customer_ref, device_ref, device_key_enc, noosid_user_id, authenticator_enc)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          tenant.id,
          u,
          name,
          email,
          pick(CITIES),
          customerRef,
          deviceRef,
          encryptSecret(keys.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string),
          noosidUserId,
          authenticatorEnc,
        ],
      );
      if (u % 20 === 0) await setProgress(db, tenant.id, 40 + Math.round((u / opts.users) * 55));
    }

    /* ---- the lab shop's checkout page, inventoried by NoosShield ---- */
    await db.tx((q) =>
      ingestBeacon(q, tenant, {
        page: LAB_PAGE,
        origin: LAB_ORIGIN,
        kind: 'inventory',
        scripts: LAB_SCRIPTS.map((src) => ({ src })),
        forms: [{ action: `${LAB_ORIGIN}/api/checkout` }],
      }),
    );

    await db.query(
      `UPDATE lab_datasets SET status='READY', progress=100, noosid_count=$2, ready_at=NOW() WHERE tenant_id=$1`,
      [tenant.id, noosidCount],
    );
    publish({ id: tenant.id, livemode: false }, 'lab.dataset', { progress: 100, status: 'READY' });
    await audit(db, actor, 'lab.dataset.generated', {
      tenantId: tenant.id,
      detail: { cards: opts.cards, users: opts.users, noosid: noosidCount, seed: opts.seed },
    });
  } catch (err) {
    await db.query(`UPDATE lab_datasets SET status='FAILED', error=$2 WHERE tenant_id=$1`, [
      tenant.id,
      err instanceof Error ? err.message.slice(0, 500) : String(err),
    ]);
    publish({ id: tenant.id, livemode: false }, 'lab.dataset', { status: 'FAILED' });
  }
}
