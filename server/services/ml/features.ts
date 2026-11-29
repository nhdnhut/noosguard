import type { Queryable } from '../../db';
import { haversineKm } from '../../lib/geo';

/* ng-txn features, computed once when a trust session is created. Nothing
   here may depend on what happens after creation (outcome, review, labels),
   so training and live scoring see identical, leak-free inputs.

   Features describe this customer, device and card — not the attack going on
   around them. BIN-wide velocity and the NoosPulse verdict are deliberately
   excluded: during a BIN flood they would mark every real customer on that BIN
   as risky. Floods are NoosPulse's job; the model judges the individual. */

export const TXN_FEATURES = [
  'logAmount',
  'noDevice',
  'deviceAgeDays',
  'deviceCards10m',
  'deviceAttempts1m',
  'cardFirstSeen',
  'cardDeclineRate',
  'customerAllowed',
  'customerFailed1h',
  'noosidLinked',
  'deviceSeenForCustomer',
  // Phase 8: location and behaviour.
  'geoKnown',
  'geoCardMismatch',
  'travelKmh',
  'nightHour',
  'amountZ',
  'deviceDeclineRate',
] as const;
export type TxnFeature = (typeof TXN_FEATURES)[number];

/** Known direction of each feature's effect on fraud risk, enforced in training
 *  (monotone constraints): +1 may only raise risk, -1 may only lower it, 0 is free.
 *  Without this, a model can learn artefacts such as "customers with more good
 *  payments are riskier" when attackers reuse customer references. */
export const MONOTONE: Record<TxnFeature, -1 | 0 | 1> = {
  logAmount: 0,
  noDevice: 1,
  deviceAgeDays: -1,
  deviceCards10m: 1,
  deviceAttempts1m: 1,
  cardFirstSeen: 1,
  cardDeclineRate: 1,
  customerAllowed: -1,
  customerFailed1h: 1,
  noosidLinked: -1,
  deviceSeenForCustomer: -1,
  geoKnown: 0,
  geoCardMismatch: 1,
  travelKmh: 1,
  nightHour: 0,
  amountZ: 0,
  deviceDeclineRate: 1,
};
export const monotoneVector = () => TXN_FEATURES.map((k) => MONOTONE[k]);
export type TxnFeatures = Record<TxnFeature, number>;

export function featureVector(f: Partial<TxnFeatures>) {
  return TXN_FEATURES.map((k) => Number(f[k] ?? 0));
}

async function customerDeclines1h(q: Queryable, t: string, m: boolean, customerRef: string) {
  const [r] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM payment_events WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3
       AND outcome='declined' AND created_at > NOW() - interval '1 hour'`,
    [t, m, customerRef],
  );
  return Number(r?.n ?? 0);
}

export async function computeFeatures(
  q: Queryable,
  tenant: { id: string; livemode: boolean },
  input: {
    customerRef: string;
    deviceRef?: string;
    amountCents: number;
    card?: { bin: string; fingerprint: string };
    cardFirstSeen?: boolean;
    pulseVerdict?: string | null;
    geo?: { country: string | null; lat: number | null; lon: number | null } | null;
    cardCountry?: string | null;
  },
): Promise<TxnFeatures> {
  const t = tenant.id;
  const m = tenant.livemode;
  const [device] = await q.query<{ enrolled_at: Date }>(
    `SELECT enrolled_at FROM devices WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE'`,
    [t, m, input.customerRef],
  );
  let deviceCards = 0;
  let deviceAttempts = 0;
  if (input.deviceRef) {
    const [r] = await q.query<{ cards: string; attempts: string }>(
      `SELECT COUNT(DISTINCT card_fingerprint) FILTER (WHERE created_at > NOW() - interval '10 minutes') AS cards,
              COUNT(*) FILTER (WHERE created_at > NOW() - interval '60 seconds') AS attempts
       FROM pulse_attempts WHERE tenant_id=$1 AND livemode=$2 AND device_ref=$3 AND created_at > NOW() - interval '10 minutes'`,
      [t, m, input.deviceRef],
    );
    deviceCards = Number(r?.cards ?? 0);
    deviceAttempts = Number(r?.attempts ?? 0);
  }
  let declineRate = 0;
  if (input.card) {
    const [c] = await q.query<{ attempts: number; declines: number }>(
      `SELECT attempts, declines FROM cards WHERE tenant_id=$1 AND livemode=$2 AND fingerprint=$3`,
      [t, m, input.card.fingerprint],
    );
    if (c) declineRate = Number(c.declines) / Math.max(1, Number(c.attempts));
  }
  const [cust] = await q.query<{ allowed: string; recent: string }>(
    `SELECT COUNT(*) FILTER (WHERE verdict='ALLOW') AS allowed,
            COUNT(*) FILTER (WHERE created_at > NOW() - interval '1 hour' AND verdict='DENY') AS recent
     FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3`,
    [t, m, input.customerRef],
  );
  // Has this customer paid from this device before? (an account takeover pays from a new one)
  let seenDevice = false;
  if (input.deviceRef) {
    const [d] = await q.query(
      `SELECT 1 FROM payment_events WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND device_ref=$4 LIMIT 1`,
      [t, m, input.customerRef, input.deviceRef],
    );
    seenDevice = Boolean(d);
  }
  const [linked] = await q.query(
    `SELECT 1 FROM noosid_links WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE'`,
    [t, m, input.customerRef],
  );
  const logAmount = Math.log10(1 + Math.max(0, input.amountCents));

  // Speed needed to get here from this customer's previous located payment (7 days).
  let travelKmh = 0;
  const g = input.geo;
  if (g?.lat != null && g?.lon != null) {
    const [prev] = await q.query<{ geo_lat: number; geo_lon: number; created_at: Date }>(
      `SELECT geo_lat, geo_lon, created_at FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3
         AND geo_lat IS NOT NULL AND created_at > NOW() - interval '7 days' ORDER BY created_at DESC LIMIT 1`,
      [t, m, input.customerRef],
    );
    if (prev) {
      const km = haversineKm({ lat: g.lat, lon: g.lon }, { lat: Number(prev.geo_lat), lon: Number(prev.geo_lon) });
      const hours = Math.max(0.25, (Date.now() - new Date(prev.created_at).getTime()) / 3_600_000);
      if (km > 50) travelKmh = Math.log1p(Math.min(20_000, km / hours));
    }
  }
  // Local hour from longitude (no time-zone database needed for a coarse night signal).
  const localHour = g?.lon != null ? (new Date().getUTCHours() + Math.round(g.lon / 15) + 24) % 24 : null;

  // How unusual is this amount for this customer (log scale, needs 3+ earlier payments)?
  const [hist] = await q.query<{ n: string; mean: number | null; sd: number | null }>(
    `SELECT COUNT(*) AS n, AVG(LOG(1 + amount_cents)) AS mean, STDDEV_POP(LOG(1 + amount_cents)) AS sd FROM (
       SELECT amount_cents FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 ORDER BY created_at DESC LIMIT 50) x`,
    [t, m, input.customerRef],
  );
  const amountZ = Number(hist?.n ?? 0) >= 3 && hist.mean != null ? Math.max(-5, Math.min(5, (logAmount - Number(hist.mean)) / Math.max(0.15, Number(hist.sd ?? 0)))) : 0;

  let deviceDeclineRate = 0;
  if (input.deviceRef) {
    const [d] = await q.query<{ total: string; declined: string }>(
      `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE outcome='declined') AS declined FROM payment_events
       WHERE tenant_id=$1 AND livemode=$2 AND device_ref=$3 AND created_at > NOW() - interval '30 days'`,
      [t, m, input.deviceRef],
    );
    if (Number(d?.total ?? 0) > 0) deviceDeclineRate = Number(d.declined) / Number(d.total);
  }

  return {
    logAmount,
    noDevice: device ? 0 : 1,
    deviceAgeDays: device ? Math.min(30, (Date.now() - new Date(device.enrolled_at).getTime()) / 86_400_000) : 0,
    deviceCards10m: Math.min(20, deviceCards),
    deviceAttempts1m: Math.min(30, deviceAttempts),
    cardFirstSeen: input.card && input.cardFirstSeen ? 1 : 0,
    cardDeclineRate: declineRate,
    customerAllowed: Math.log1p(Number(cust?.allowed ?? 0)),
    // Failed attempts in the last hour (denied, or declined by the issuer): card testers fail
    // often; a shopper who bought several times successfully does not.
    customerFailed1h: Math.min(30, Number(cust?.recent ?? 0) + (await customerDeclines1h(q, t, m, input.customerRef))),
    noosidLinked: linked ? 1 : 0,
    deviceSeenForCustomer: seenDevice ? 1 : 0,
    geoKnown: g?.country ? 1 : 0,
    geoCardMismatch: g?.country && input.cardCountry && g.country !== input.cardCountry.toUpperCase() ? 1 : 0,
    travelKmh,
    nightHour: localHour != null && localHour < 6 ? 1 : 0,
    amountZ,
    deviceDeclineRate,
  };
}
