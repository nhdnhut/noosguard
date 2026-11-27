import type { Queryable } from '../../db';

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
  'customerSessions1h',
  'noosidLinked',
  'deviceSeenForCustomer',
] as const;
export type TxnFeature = (typeof TXN_FEATURES)[number];
export type TxnFeatures = Record<TxnFeature, number>;

export function featureVector(f: Partial<TxnFeatures>) {
  return TXN_FEATURES.map((k) => Number(f[k] ?? 0));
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
            COUNT(*) FILTER (WHERE created_at > NOW() - interval '1 hour') AS recent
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
  return {
    logAmount: Math.log10(1 + Math.max(0, input.amountCents)),
    noDevice: device ? 0 : 1,
    deviceAgeDays: device ? Math.min(30, (Date.now() - new Date(device.enrolled_at).getTime()) / 86_400_000) : 0,
    deviceCards10m: Math.min(20, deviceCards),
    deviceAttempts1m: Math.min(30, deviceAttempts),
    cardFirstSeen: input.card && input.cardFirstSeen ? 1 : 0,
    cardDeclineRate: declineRate,
    customerAllowed: Math.log1p(Number(cust?.allowed ?? 0)),
    customerSessions1h: Math.min(30, Number(cust?.recent ?? 0)),
    noosidLinked: linked ? 1 : 0,
    deviceSeenForCustomer: seenDevice ? 1 : 0,
  };
}
