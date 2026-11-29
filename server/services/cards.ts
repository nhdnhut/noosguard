import type { Queryable } from '../db';
import { uuid } from '../lib/crypto';
import { publish } from '../lib/bus';

/* Card & issuer registry. Stores fingerprints (never a PAN), BIN, last4, the
   card network and the issuing bank resolved from the BIN directory. Merchants
   can WATCH or BLOCK a card; NoosPulse honours BLOCKED cards before auth. */

export interface CardInfo {
  id: string;
  brand: string;
  issuer: string;
  status: 'OK' | 'WATCH' | 'BLOCKED';
  country?: string | null;
  /** True when this fingerprint was seen for the first time by this call. */
  firstSeen?: boolean;
}

export function brandFromBin(bin: string): string {
  if (bin.startsWith('9704')) return 'NAPAS';
  if (/^4/.test(bin)) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(bin)) return 'MASTERCARD';
  if (/^3[47]/.test(bin)) return 'AMEX';
  if (/^35/.test(bin)) return 'JCB';
  if (/^62/.test(bin)) return 'UNIONPAY';
  return 'UNKNOWN';
}

export async function resolveIssuer(q: Queryable, bin: string) {
  const [row] = await q.query<{ brand: string; issuer: string; country: string }>(
    `SELECT brand, issuer, country FROM bin_directory WHERE $1 LIKE prefix || '%' ORDER BY length(prefix) DESC LIMIT 1`,
    [bin],
  );
  if (row) return row;
  const brand = brandFromBin(bin);
  return { brand, issuer: `Unknown issuer (${brand})`, country: null as string | null };
}

export async function recordCard(
  q: Queryable,
  tenant: { id: string; livemode: boolean },
  input: { bin: string; last4: string; fingerprint: string; customerRef?: string; declined?: boolean },
): Promise<CardInfo> {
  const issuer = await resolveIssuer(q, input.bin);
  const [row] = await q.query<{ id: string; status: CardInfo['status']; inserted: boolean }>(
    `INSERT INTO cards (id, tenant_id, livemode, fingerprint, bin, last4, brand, issuer, issuer_country, attempts, declines)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,$10)
     ON CONFLICT (tenant_id, livemode, fingerprint) DO UPDATE
       SET attempts = cards.attempts + 1, declines = cards.declines + EXCLUDED.declines, last_seen = NOW()
     RETURNING id, status, (xmax = 0) AS inserted`,
    [uuid(), tenant.id, tenant.livemode, input.fingerprint, input.bin, input.last4, issuer.brand, issuer.issuer, issuer.country, input.declined ? 1 : 0],
  );
  if (input.customerRef) {
    await q.query(
      `INSERT INTO card_customers (card_id, customer_ref) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [row.id, input.customerRef],
    );
  }
  if (row.inserted) publish(tenant, 'card.first_seen', { bin: input.bin, last4: input.last4, brand: issuer.brand, issuer: issuer.issuer });
  return { id: row.id, brand: issuer.brand, issuer: issuer.issuer, status: row.status, firstSeen: row.inserted, country: issuer.country };
}
