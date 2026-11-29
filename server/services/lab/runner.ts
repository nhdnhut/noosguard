import { webauthn } from '../../env';
import { attackerPlace, shopperPlace, type Place } from './places';
import crypto from 'node:crypto';
import type { Db } from '../../db';
import { publish } from '../../lib/bus';
import { decryptSecret, encryptSecret, randomToken, uuid } from '../../lib/crypto';
import { ApiError, conflict } from '../../lib/http';
import { SoftAuthenticator, type SoftAuthenticatorState } from '../../lib/softAuthenticator';
import { audit, type Actor } from '../audit';
import { startNoosidSession } from '../noosid';
import { addLabel } from '../ml/registry';
import { issueApiKey } from '../tenants';
import { LAB_ORIGIN, LAB_PAGE, LAB_SCRIPTS, prng } from './dataset';

/* Sandbox Lab runner. Every attempt goes through the real public HTTP API
   (in-process) with a short-lived Test-mode secret key issued for the run, so
   the real NoosPulse / NoosID / policy / NoosShield code decides. A simulated
   issuer answers authorizations from each synthetic card's hidden condition.
   Results land in Test mode: dashboards, review queue, AI windows, webhooks. */

type Transport = (req: Request) => Promise<Response>;
let transport: Transport | null = null;
/** Wired by buildApp: requests are served by the same Hono app, in-process. */
export function setLabTransport(t: Transport) {
  transport = t;
}

export const SCENARIOS = ['baseline', 'card_testing', 'skimmer', 'cashout', 'auto_order', 'ato', 'try'] as const;
/** One-click checks for new merchants ("Try it now"). */
export const TRY_KINDS = ['legit', 'stolen_card', 'takeover', 'bot'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export type Layer = 'pulse' | 'noosid' | 'binding' | 'policy' | 'model' | 'review' | 'shield' | 'issuer' | 'customer' | 'none';

interface LabCard {
  idx: number;
  bin: string;
  last4: string;
  fingerprint: string;
  brand: string;
  issuer: string;
  condition: 'good' | 'insufficient' | 'stolen' | 'expired';
  owner_idx: number | null;
}

interface LabUser {
  idx: number;
  name: string;
  city: string | null;
  customer_ref: string;
  device_ref: string;
  device_key_enc: string;
  noosid_user_id: string | null;
  authenticator_enc: string | null;
}

interface TenantRow {
  id: string;
  slug: string;
  name: string;
  publishable_key: string;
}

const running = new Map<string, { stop: boolean }>();
const MAX_CONCURRENT_RUNS = Number(process.env.NG_LAB_MAX_CONCURRENT ?? 3);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d;
};

export function normaliseParams(scenario: Scenario, p: Record<string, unknown>) {
  const delayMs = clamp(p.delayMs, 0, 2000, 120);
  switch (scenario) {
    case 'baseline':
      return { orders: clamp(p.orders, 5, 400, 40), delayMs };
    case 'card_testing':
      return { attempts: clamp(p.attempts, 5, 400, 60), botDevices: clamp(p.botDevices, 1, 50, 1), legitShare: clamp(p.legitShare, 0, 50, 0), delayMs };
    case 'skimmer':
      return { victims: clamp(p.victims, 3, 80, 15), delayMs };
    case 'cashout':
      return { fromRun: String(p.fromRun ?? ''), devices: clamp(p.devices, 1, 10, 1), delayMs };
    case 'auto_order':
      return { orders: clamp(p.orders, 5, 200, 30), devices: clamp(p.devices, 1, 5, 1), delayMs };
    case 'ato':
      return { victims: clamp(p.victims, 2, 60, 12), delayMs };
    case 'try':
      return { kind: (TRY_KINDS as readonly string[]).includes(String(p.kind)) ? String(p.kind) : 'legit', delayMs };
  }
}

/* ----------------------------------------------------------- run plumbing */

class Run {
  seq = 0;
  stats: Record<string, number> = {};
  byLayer: Record<string, number> = {};
  artifacts: { exposedCards: Array<{ bin: string; last4: string; fingerprint: string }>; attackerDevices: string[] } = {
    exposedCards: [],
    attackerDevices: [],
  };
  private cookies = new Map<string, string>();
  readonly rand: () => number;

  constructor(
    readonly db: Db,
    readonly id: string,
    readonly tenant: TenantRow,
    readonly key: string,
    readonly flag: { stop: boolean },
    seed?: number,
  ) {
    // A given seed replays the same run (same choices, same order of cards and users).
    this.seed = seed ?? Number.parseInt(id.slice(0, 8), 16);
    this.rand = prng(this.seed);
  }
  readonly seed: number;
  private picks = 0;
  /** Deterministic "random" ordering for SQL picks: derived from the seed, and
      different for every pick, so separate choices are not correlated. */
  get order() {
    this.picks += 1;
    return `md5(idx::text || '${Math.trunc(this.seed)}:${this.picks}')`;
  }

  get short() {
    return this.id.slice(0, 6).toUpperCase();
  }

  inc(k: string, by = 1) {
    this.stats[k] = (this.stats[k] ?? 0) + by;
  }

  async http(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
    if (!transport) throw new Error('Lab transport not wired.');
    const res = await transport(
      new Request(`http://lab.internal${path}`, {
        method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
        headers: { 'content-type': 'application/json', 'user-agent': 'NoosGuard-SandboxLab/1.0', ...(init.headers ?? {}) },
        body: init.body === undefined ? undefined : typeof init.body === 'string' ? init.body : JSON.stringify(init.body),
      }),
    );
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      /* non-JSON */
    }
    return { status: res.status, data };
  }

  v1(path: string, body?: unknown, idem?: string) {
    return this.http(`/v1${path}`, {
      body,
      headers: { authorization: `Bearer ${this.key}`, ...(idem ? { 'idempotency-key': idem } : {}) },
    });
  }

  async phone(userId: string, path: string, body?: unknown) {
    let token = this.cookies.get(userId);
    if (!token) {
      token = (await startNoosidSession(this.db, userId)).token;
      this.cookies.set(userId, token);
    }
    return this.http(`/noosid/api${path}`, { body, headers: { cookie: `ng_id=${token}`, 'x-noosid': '1' } });
  }

  async step(actor: string, action: string, outcome: string, layer: Layer, detail: Record<string, unknown> = {}) {
    this.seq++;
    this.byLayer[`${outcome}:${layer}`] = (this.byLayer[`${outcome}:${layer}`] ?? 0) + 1;
    await this.db.query(
      `INSERT INTO lab_steps (run_id, seq, actor, action, outcome, layer, detail) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [this.id, this.seq, actor, action, outcome, layer, JSON.stringify(detail)],
    );
    publish({ id: this.tenant.id, livemode: false }, 'lab.step', { runId: this.id, seq: this.seq, actor, action, outcome, layer });
    if (this.seq % 5 === 0) await this.flush();
  }

  async flush(status?: 'DONE' | 'STOPPED' | 'FAILED', error?: string) {
    await this.db.query(
      `UPDATE lab_runs SET stats=$2, artifacts=$3 ${status ? `, status='${status}', finished_at=NOW(), error=$4` : ''} WHERE id=$1`,
      status
        ? [this.id, JSON.stringify({ ...this.stats, byLayer: this.byLayer, steps: this.seq }), JSON.stringify(this.artifacts), error ?? null]
        : [this.id, JSON.stringify({ ...this.stats, byLayer: this.byLayer, steps: this.seq }), JSON.stringify(this.artifacts)],
    );
    publish({ id: this.tenant.id, livemode: false }, 'lab.progress', { runId: this.id, status: status ?? 'RUNNING', stats: this.stats, steps: this.seq });
  }

  get stopped() {
    return this.flag.stop;
  }
}

/* ---------------------------------------------------------------- actors */

function signP1363(pem: string, text: string) {
  return crypto.sign('sha256', Buffer.from(text, 'utf8'), { key: crypto.createPrivateKey(pem), dsaEncoding: 'ieee-p1363' }).toString('base64url');
}

/** The simulated issuer: answers an authorization from the card's hidden state. */
function issuerAnswer(card: LabCard) {
  if (card.condition === 'good') return { outcome: 'approved' as const, code: '00' };
  if (card.condition === 'insufficient') return { outcome: 'declined' as const, code: '51 insufficient funds' };
  if (card.condition === 'expired') return { outcome: 'declined' as const, code: '54 expired card' };
  return { outcome: 'declined' as const, code: '43 stolen card' };
}

interface Buyer {
  label: string;
  customerRef: string;
  deviceRef: string;
  /** Signs approvals: a legit phone key, or the attacker's own key. */
  devicePem: string;
  publicJwk?: JsonWebKey;
  /** NoosID phone of the account owner (approves or denies in the app). */
  noosid?: { userId: string; auth: SoftAuthenticator; idx: number; deny: boolean };
  attacker: boolean;
  /** Where the device is (written as its last seen location, as the edge would). */
  geo?: Place;
}

interface Outcome {
  result: 'blocked' | 'held' | 'denied' | 'approved' | 'declined' | 'abandoned';
  layer: Layer;
  reasons: string[];
}

async function persistAuth(run: Run, idx: number, auth: SoftAuthenticator) {
  await run.db.query(`UPDATE lab_users SET authenticator_enc=$3 WHERE tenant_id=$1 AND idx=$2`, [
    run.tenant.id,
    idx,
    encryptSecret(JSON.stringify(auth.exportState())),
  ]);
}

const holdLayer = (reasons: string[]): Layer =>
  reasons.some((r) => r.startsWith('noosai:')) ? 'model' : reasons.some((r) => r.startsWith('pulse:')) ? 'pulse' : 'policy';

/** One checkout through the public API, end to end. */
async function checkout(run: Run, buyer: Buyer, card: LabCard, amount: number, kind: string): Promise<Outcome> {
  const orderRef = `LAB-${run.short}-${run.seq + 1}`;
  if (buyer.geo) {
    await run.db.query(
      `INSERT INTO device_geo (tenant_id, livemode, device_ref, country, city, lat, lon, seen_at) VALUES ($1,false,$2,$3,$4,$5,$6,NOW())
       ON CONFLICT (tenant_id, livemode, device_ref) DO UPDATE SET country=EXCLUDED.country, city=EXCLUDED.city, lat=EXCLUDED.lat, lon=EXCLUDED.lon, seen_at=NOW()`,
      [run.tenant.id, buyer.deviceRef, buyer.geo.country, buyer.geo.city, buyer.geo.lat, buyer.geo.lon],
    );
  }
  const created = await run.v1(
    '/sessions',
    {
      orderRef,
      amountCents: amount,
      currency: 'VND',
      customerRef: buyer.customerRef,
      deviceRef: buyer.deviceRef,
      merchantLabel: `${run.tenant.name} · Lab`,
      card: { bin: card.bin, last4: card.last4, fingerprint: card.fingerprint },
    },
    `lab-${run.id}-${run.seq + 1}`,
  );
  if (created.status !== 201) throw new Error(`session create failed: HTTP ${created.status} ${JSON.stringify(created.data).slice(0, 200)}`);
  const session = created.data.session as { id: string; verdict: string | null; reasons: string[]; canonical: { approve: string; deny: string } };
  const noosid = created.data.noosid as { linked: boolean; approvalId?: string };
  run.inc('attempts');
  // Ground truth for NoosAI training: the Lab knows who the attacker is.
  await addLabel(run.db, { id: run.tenant.id, livemode: false }, session.id, 'lab', buyer.attacker ? 'fraud' : 'legit', `lab:${run.short}`);
  const detail = { orderRef, sessionId: session.id, card: `${card.bin}••${card.last4}`, issuer: card.issuer, amount, kind };

  if (session.verdict === 'DENY') {
    await run.step(buyer.label, `checkout ${card.bin}••${card.last4}`, 'blocked', 'pulse', { ...detail, reasons: session.reasons });
    return { result: 'blocked', layer: 'pulse', reasons: session.reasons };
  }

  let verdict: string;
  let reasons: string[];
  let layer: Layer = 'none';
  if (noosid?.linked && noosid.approvalId) {
    // The account owner's phone gets the request.
    if (!buyer.noosid) {
      await run.step(buyer.label, `checkout ${card.bin}••${card.last4}`, 'abandoned', 'noosid', { ...detail, note: 'waiting for owner approval' });
      return { result: 'abandoned', layer: 'noosid', reasons: ['awaiting_noosid_approval'] };
    }
    const action = buyer.noosid.deny ? 'deny' : 'approve';
    const opt = await run.phone(buyer.noosid.userId, `/approvals/${noosid.approvalId}/options`, { action });
    const assertion = buyer.noosid.auth.assert(opt.data.options as never);
    await persistAuth(run, buyer.noosid.idx, buyer.noosid.auth);
    const res = await run.phone(buyer.noosid.userId, `/approvals/${noosid.approvalId}/verify`, { action, response: assertion });
    verdict = String(res.data.verdict);
    const got = await run.v1(`/sessions/${session.id}`);
    reasons = (got.data.reasons as string[]) ?? [];
    if (res.status >= 400 || opt.status >= 400) {
      // Keep the failure visible in the Lab instead of a silent "denied".
      const err = (res.status >= 400 ? res : opt).data as { error?: { code?: string; message?: string } };
      reasons = [`noosid_error:${err?.error?.code ?? (res.status >= 400 ? res.status : opt.status)} ${err?.error?.message ?? ''}`.trim()];
    }
    layer = action === 'deny' ? 'customer' : 'noosid';
  } else {
    // Browser device-key path: enrol if this account has no key, then sign.
    if (buyer.publicJwk) {
      const enr = await run.v1('/devices/enroll', { customerRef: buyer.customerRef, publicJwk: buyer.publicJwk });
      if (enr.status === 409) {
        // Account is bound to its owner's phone; the attacker cannot enrol.
        const sig = signP1363(buyer.devicePem, session.canonical.approve);
        const dec = await run.v1(`/sessions/${session.id}/decide`, { action: 'approve', signature: sig });
        verdict = String(dec.data.verdict);
        reasons = (dec.data.reasons as string[]) ?? [];
        await run.step(buyer.label, `checkout ${card.bin}••${card.last4}`, 'denied', 'binding', { ...detail, reasons });
        run.inc('denied');
        return { result: 'denied', layer: 'binding', reasons };
      }
    }
    const sig = signP1363(buyer.devicePem, session.canonical.approve);
    const dec = await run.v1(`/sessions/${session.id}/decide`, { action: 'approve', signature: sig }, `lab-${run.id}-d-${session.id}`);
    verdict = String(dec.data.verdict);
    reasons = (dec.data.reasons as string[]) ?? [];
    layer = 'binding';
  }

  if (verdict === 'HOLD') {
    run.inc('held');
    const l = holdLayer(reasons);
    await run.step(buyer.label, `checkout ${card.bin}••${card.last4}`, 'held', l, { ...detail, reasons });
    return { result: 'held', layer: l, reasons };
  }
  if (verdict !== 'ALLOW') {
    run.inc('denied');
    await run.step(buyer.label, `checkout ${card.bin}••${card.last4}`, 'denied', layer, { ...detail, reasons });
    return { result: 'denied', layer, reasons };
  }

  // NoosGuard allowed it: the merchant authorizes with the issuer.
  const issuer = issuerAnswer(card);
  await run.v1('/events', {
    outcome: issuer.outcome,
    orderRef,
    deviceRef: buyer.deviceRef,
    customerRef: buyer.customerRef,
    cardBin: card.bin,
    cardLast4: card.last4,
    cardFingerprint: card.fingerprint,
    signed: true,
    amountCents: amount,
    declineCode: issuer.outcome === 'declined' ? issuer.code : undefined,
  });
  run.inc(issuer.outcome === 'approved' ? 'issuerApproved' : 'issuerDeclined');
  await run.step(buyer.label, `checkout ${card.bin}••${card.last4}`, issuer.outcome, 'issuer', { ...detail, code: issuer.code });
  return { result: issuer.outcome, layer: 'issuer', reasons: [issuer.code] };
}

async function loadUsers(run: Run, limit: number, where = 'TRUE') {
  return run.db.query<LabUser>(
    `SELECT idx, name, city, customer_ref, device_ref, device_key_enc, noosid_user_id, authenticator_enc FROM lab_users
     WHERE tenant_id=$1 AND ${where} ORDER BY ${run.order} LIMIT $2`,
    [run.tenant.id, limit],
  );
}

function legitBuyer(u: LabUser): Buyer {
  return {
    label: u.name,
    customerRef: u.customer_ref,
    deviceRef: u.device_ref,
    devicePem: decryptSecret(u.device_key_enc),
    noosid:
      u.noosid_user_id && u.authenticator_enc
        ? {
            userId: u.noosid_user_id,
            idx: u.idx,
            deny: false,
            auth: SoftAuthenticator.fromState(JSON.parse(decryptSecret(u.authenticator_enc)) as SoftAuthenticatorState),
          }
        : undefined,
    attacker: false,
    geo: shopperPlace(u.city, u.idx),
  };
}

function botBuyer(label: string, customerRef: string, deviceRef: string, where: 'bot' | 'abroad' = 'bot'): Buyer {
  const keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    label,
    customerRef,
    deviceRef,
    devicePem: keys.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
    publicJwk: keys.publicKey.export({ format: 'jwk' }),
    attacker: true,
    geo: attackerPlace(where, [...deviceRef].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)),
  };
}

async function ownedCard(run: Run, u: LabUser) {
  const [c] = await run.db.query<LabCard>(
    `SELECT * FROM lab_cards WHERE tenant_id=$1 AND owner_idx=$2 ORDER BY ${run.order} LIMIT 1`,
    [run.tenant.id, u.idx],
  );
  return c;
}

const amountBetween = (run: Run, lo: number, hi: number) => Math.round((lo + run.rand() * (hi - lo)) / 1000) * 1000;

async function legitOrder(run: Run) {
  const [u] = await loadUsers(run, 1);
  const card = await ownedCard(run, u);
  if (!card) return;
  const o = await checkout(run, legitBuyer(u), card, amountBetween(run, 120_000, 2_500_000), 'legit');
  run.inc('legitOrders');
  if (o.result === 'approved') run.inc('legitApproved');
  if (o.result === 'held' || o.result === 'denied' || o.result === 'blocked') run.inc('legitFriction');
}

/* -------------------------------------------------------------- scenarios */

async function baseline(run: Run, p: { orders: number; delayMs: number }) {
  for (let i = 0; i < p.orders && !run.stopped; i++) {
    await legitOrder(run);
    await sleep(p.delayMs);
  }
}

/** Card checker: a bot validates a bought "dump" of cards with tiny orders. */
async function cardTesting(run: Run, p: { attempts: number; botDevices: number; legitShare: number; delayMs: number }) {
  const dump = await run.db.query<LabCard>(
    `SELECT * FROM lab_cards WHERE tenant_id=$1 AND owner_idx IS NULL ORDER BY ${run.order} LIMIT $2`,
    [run.tenant.id, p.attempts],
  );
  const bots = Array.from({ length: p.botDevices }, (_, i) =>
    botBuyer(`card-checker bot ${i + 1}`, `guest:lab-bot-${run.short}-${i}`, `lab-bot-${run.short}-${i}`),
  );
  run.artifacts.attackerDevices = bots.map((b) => b.deviceRef);
  for (let i = 0; i < dump.length && !run.stopped; i++) {
    if (p.legitShare && run.rand() * 100 < p.legitShare) await legitOrder(run);
    const bot = bots[i % bots.length];
    const card = dump[i];
    const o = await checkout(run, bot, card, amountBetween(run, 10_000, 30_000), 'card_testing');
    if (o.result === 'approved') run.inc('liveCardsConfirmed');
    if ((o.result === 'blocked' || o.result === 'held') && card.condition === 'good') run.inc('liveCardsProtected');
    if (o.result === 'blocked' || o.result === 'held') run.inc('attackStopped');
    await sleep(p.delayMs);
  }
}

/** Magecart-style skimmer on the checkout page, then the stolen cards' cash-out. */
async function skimmer(run: Run, p: { victims: number; delayMs: number }) {
  const pk = run.tenant.publishable_key;
  const beacon = (body: Record<string, unknown>) =>
    run.http(`/v1/shield/beacon?pk=${encodeURIComponent(pk)}`, { body: JSON.stringify(body), headers: { 'content-type': 'text/plain', origin: LAB_ORIGIN } });
  const skimmerSrc = `https://cdn-analytics-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}.invalid/collect.js`;

  const alertCount = async () =>
    Number(
      (
        await run.db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM shield_alerts WHERE tenant_id=$1 AND livemode=FALSE`, [run.tenant.id])
      )[0].n,
    );
  const before = await alertCount();
  // The skimmer is injected at runtime (as Magecart loaders do): the SDK's
  // MutationObserver reports the new script, then its keystroke listener.
  await beacon({ page: LAB_PAGE, origin: LAB_ORIGIN, kind: 'mutation', mutation: { type: 'script_added', detail: skimmerSrc } });
  await beacon({ page: LAB_PAGE, origin: LAB_ORIGIN, kind: 'inventory', scripts: [...LAB_SCRIPTS, skimmerSrc].map((src) => ({ src })) });
  const afterInject = await alertCount();
  await run.step('attacker', `inject ${skimmerSrc}`, afterInject > before ? 'detected' : 'undetected', 'shield', {
    src: skimmerSrc,
    alerts: afterInject - before,
  });
  await beacon({ page: LAB_PAGE, origin: LAB_ORIGIN, kind: 'mutation', mutation: { type: 'input_listener', detail: `keydown listener on #card-number from ${skimmerSrc}` } });
  const afterListener = await alertCount();
  await run.step('attacker', 'keystroke listener on card field', afterListener > afterInject ? 'detected' : 'undetected', 'shield', {
    alerts: afterListener - afterInject,
  });
  run.inc('shieldAlerts', afterListener - before);

  // Shoppers keep paying while the skimmer is live: their cards are exposed.
  const victims = await loadUsers(run, p.victims);
  for (const u of victims) {
    if (run.stopped) break;
    const card = await ownedCard(run, u);
    if (!card) continue;
    const o = await checkout(run, legitBuyer(u), card, amountBetween(run, 150_000, 3_000_000), 'skimmed');
    run.inc('legitOrders');
    if (o.result === 'approved') run.inc('legitApproved');
    run.artifacts.exposedCards.push({ bin: card.bin, last4: card.last4, fingerprint: card.fingerprint });
    run.inc('exposedCards');
    await sleep(p.delayMs);
  }
}

/** Cash-out: the skimmed cards are used from attacker devices for big orders. */
async function cashout(run: Run, p: { fromRun: string; devices: number; delayMs: number }) {
  const [src] = await run.db.query<{ artifacts: { exposedCards?: Array<{ fingerprint: string }> } }>(
    `SELECT artifacts FROM lab_runs WHERE id=$1 AND tenant_id=$2`,
    [p.fromRun, run.tenant.id],
  );
  const fps = (src?.artifacts?.exposedCards ?? []).map((c) => c.fingerprint);
  if (!fps.length) throw new Error('Pick a skimmer run with exposed cards.');
  const cards = await run.db.query<LabCard>(`SELECT * FROM lab_cards WHERE tenant_id=$1 AND fingerprint = ANY($2::text[])`, [run.tenant.id, fps]);
  const bots = Array.from({ length: p.devices }, (_, i) =>
    botBuyer(`cash-out mule ${i + 1}`, `guest:lab-mule-${run.short}-${i}`, `lab-mule-${run.short}-${i}`, 'abroad'),
  );
  run.artifacts.attackerDevices = bots.map((b) => b.deviceRef);
  for (let i = 0; i < cards.length && !run.stopped; i++) {
    const amount = amountBetween(run, 8_000_000, 25_000_000);
    const o = await checkout(run, bots[i % bots.length], cards[i], amount, 'cashout');
    if (o.result === 'approved') {
      run.inc('fraudApproved');
      run.inc('fraudLossVnd', amount);
    } else if (o.result !== 'declined') {
      run.inc('attackStopped');
      run.inc('lossPreventedVnd', amount);
    }
    await sleep(p.delayMs);
  }
}

/** Checkout bot: rapid orders from one device across fresh accounts (scalping / reseller fraud). */
async function autoOrder(run: Run, p: { orders: number; devices: number; delayMs: number }) {
  const cards = await run.db.query<LabCard>(
    `SELECT * FROM lab_cards WHERE tenant_id=$1 AND owner_idx IS NULL AND condition='good' ORDER BY ${run.order} LIMIT 2`,
    [run.tenant.id],
  );
  const devices = Array.from({ length: p.devices }, (_, i) => `lab-orderbot-${run.short}-${i}`);
  run.artifacts.attackerDevices = devices;
  for (let i = 0; i < p.orders && !run.stopped; i++) {
    const deviceRef = devices[i % devices.length];
    const bot = botBuyer(`checkout bot (${deviceRef.slice(-2)})`, `guest:lab-acct-${run.short}-${i}`, deviceRef);
    const o = await checkout(run, bot, cards[i % cards.length], amountBetween(run, 2_000_000, 6_000_000), 'auto_order');
    if (o.result === 'approved') run.inc('botOrdersPlaced');
    else if (o.result !== 'declined') run.inc('attackStopped');
    await sleep(Math.max(40, p.delayMs / 2));
  }
}

/** Account takeover: stolen passwords, the attacker pays from their own device. */
async function ato(run: Run, p: { victims: number; delayMs: number }) {
  const victims = await loadUsers(run, p.victims);
  for (const u of victims) {
    if (run.stopped) break;
    const card = await ownedCard(run, u);
    if (!card) continue;
    const attacker = botBuyer('account takeover', u.customer_ref, `lab-ato-${run.short}-${u.idx}`, 'abroad');
    run.artifacts.attackerDevices.push(attacker.deviceRef);
    if (u.noosid_user_id && u.authenticator_enc) {
      // The real owner's phone receives an approval they did not expect.
      attacker.noosid = {
        userId: u.noosid_user_id,
        idx: u.idx,
        deny: true,
        auth: SoftAuthenticator.fromState(JSON.parse(decryptSecret(u.authenticator_enc)) as SoftAuthenticatorState),
      };
    }
    const amount = amountBetween(run, 3_000_000, 15_000_000);
    const o = await checkout(run, attacker, card, amount, 'ato');
    if (o.result === 'approved') {
      run.inc('takeoversSucceeded');
      run.inc('fraudLossVnd', amount);
    } else {
      run.inc('takeoversStopped');
      run.inc('lossPreventedVnd', amount);
    }
    await sleep(p.delayMs);
  }
}

/** A single, explainable checkout of one kind (onboarding "Try it now"). */
async function tryOne(run: Run, p: { kind: string; delayMs: number }) {
  if (p.kind === 'legit') return legitOrder(run);
  if (p.kind === 'takeover') return ato(run, { victims: 1, delayMs: 0 });
  if (p.kind === 'bot') return cardTesting(run, { attempts: 12, botDevices: 1, legitShare: 0, delayMs: Math.min(p.delayMs, 150) });
  // stolen_card: a fraudster pays with a card reported stolen, from a fresh device.
  const [card] = await run.db.query<LabCard>(
    `SELECT * FROM lab_cards WHERE tenant_id=$1 AND condition='stolen' ORDER BY ${run.order} LIMIT 1`,
    [run.tenant.id],
  );
  if (!card) throw new Error('The Lab dataset has no stolen cards; regenerate it.');
  // 1st try: the bank recognises the stolen card and declines it; NoosGuard
  // learns from that answer (stolen_card_block playbook). 2nd try, same card
  // from another device: now NoosGuard stops it before it reaches the bank.
  for (const [i, label] of ['fraudster with a stolen card', 'same fraudster, another phone'].entries()) {
    if (run.stopped) break;
    const bot = botBuyer(label, `guest:lab-thief-${run.short}-${i}`, `lab-thief-${run.short}-${i}`, 'abroad');
    run.artifacts.attackerDevices.push(bot.deviceRef);
    const o = await checkout(run, bot, card, amountBetween(run, 4_000_000, 9_000_000), 'stolen_card');
    if (o.result === 'approved') run.inc('fraudLossVnd');
    else run.inc('attackStopped');
    await sleep(p.delayMs);
  }
}

/* ------------------------------------------------------------------ API */

/** The origin the Lab's simulated passkeys were made for, when it is no longer a NoosID origin. */
export async function staleDatasetOrigin(db: Db, tenantId: string): Promise<string | null> {
  const [u] = await db.query<{ authenticator_enc: string }>(
    `SELECT authenticator_enc FROM lab_users WHERE tenant_id=$1 AND authenticator_enc IS NOT NULL LIMIT 1`,
    [tenantId],
  );
  if (!u) return null;
  const origin = (JSON.parse(decryptSecret(u.authenticator_enc)) as SoftAuthenticatorState).origin;
  return webauthn.origins.includes(origin) ? null : origin;
}

export async function startRun(db: Db, tenant: TenantRow, actor: Actor, scenario: Scenario, rawParams: Record<string, unknown>) {
  const [ds] = await db.query<{ status: string }>(`SELECT status FROM lab_datasets WHERE tenant_id=$1`, [tenant.id]);
  if (ds?.status !== 'READY') throw conflict('Generate the Lab dataset first.');
  // Simulated passkeys are bound to the address NoosID ran on when the dataset was built.
  const stale = await staleDatasetOrigin(db, tenant.id);
  if (stale) throw conflict(`The Lab dataset was built for ${stale}; NoosID now runs on ${webauthn.origins[0]}. Generate the dataset again.`);
  const [busy] = await db.query(`SELECT 1 FROM lab_runs WHERE tenant_id=$1 AND status='RUNNING'`, [tenant.id]);
  if (busy) throw conflict('Another Lab run is in progress. Stop it or wait for it to finish.');
  // Platform-wide cap so many businesses cannot saturate the server together (E-07).
  if (running.size >= MAX_CONCURRENT_RUNS) {
    throw new ApiError(429, 'lab_busy', `The Sandbox Lab is busy (${MAX_CONCURRENT_RUNS} runs in progress). Try again in a minute.`);
  }
  const params = normaliseParams(scenario, rawParams);
  const id = uuid();
  // A short-lived Test-mode key, revoked when the run ends.
  const key = await issueApiKey(db, actor, tenant.id, `Sandbox Lab run ${id.slice(0, 6).toUpperCase()}`, undefined, false);
  await db.query(
    `INSERT INTO lab_runs (id, tenant_id, scenario, params, api_key_id, created_by) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, tenant.id, scenario, JSON.stringify(params), key.id, actor.label],
  );
  await audit(db, actor, 'lab.run.started', { tenantId: tenant.id, target: id, detail: { scenario, params } });
  const flag = { stop: false };
  running.set(id, flag);
  const seed = Number.isInteger(rawParams.seed) ? Number(rawParams.seed) : undefined;
  const run = new Run(db, id, tenant, key.key, flag, seed);
  publish({ id: tenant.id, livemode: false }, 'lab.progress', { runId: id, status: 'RUNNING', scenario });

  void (async () => {
    try {
      if (scenario === 'baseline') await baseline(run, params as never);
      else if (scenario === 'card_testing') await cardTesting(run, params as never);
      else if (scenario === 'skimmer') await skimmer(run, params as never);
      else if (scenario === 'cashout') await cashout(run, params as never);
      else if (scenario === 'auto_order') await autoOrder(run, params as never);
      else if (scenario === 'ato') await ato(run, params as never);
      else if (scenario === 'try') await tryOne(run, params as never);
      await run.flush(flag.stop ? 'STOPPED' : 'DONE');
    } catch (err) {
      await run.flush('FAILED', err instanceof Error ? err.message.slice(0, 500) : String(err));
    } finally {
      running.delete(id);
      await db.query(`UPDATE api_keys SET revoked_at=NOW() WHERE id=$1`, [key.id]);
    }
  })();
  return { id, scenario, params };
}

export function stopRun(id: string) {
  const f = running.get(id);
  if (f) f.stop = true;
  return Boolean(f);
}

/** Runs left RUNNING by a restart are closed on boot. */
export async function recoverInterruptedRuns(db: Db) {
  await db.query(`UPDATE lab_runs SET status='STOPPED', finished_at=NOW(), error='Server restarted during the run.' WHERE status='RUNNING'`);
  await db.query(
    `UPDATE api_keys SET revoked_at=NOW() WHERE revoked_at IS NULL AND id IN (SELECT api_key_id FROM lab_runs WHERE api_key_id IS NOT NULL)`,
  );
}
