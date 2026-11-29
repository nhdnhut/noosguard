import { noteDispute } from './cases';
import crypto from 'node:crypto';
import type { Db, Queryable } from '../db';
import { decryptSecret } from '../lib/crypto';
import { addLabel } from './ml/registry';

/* Payment-provider connectors. The merchant points a Stripe or PayPal webhook
   at /connectors/<provider>/<token>; NoosGuard verifies the provider's
   signature and turns real outcomes into training labels on the session with
   the same paymentRef:
     fraud  ← dispute for fraud / unauthorised use, early fraud warning
     legit  ← dispute closed in the merchant's favour
   Everything else is acknowledged and ignored (refunds are not fraud). */

export interface StripeConfig {
  signingSecret?: string;
}
export interface PayPalConfig {
  env: 'sandbox' | 'live';
  clientId: string;
  clientSecret: string;
  webhookId: string;
}

type Outcome = { label: 'fraud' | 'legit'; refs: string[]; why: string } | null;

export function verifyStripe(raw: string, header: string | undefined, secret: string, toleranceSec = 300) {
  if (!header) return false;
  const parts = header.split(',').map((p) => p.split('=') as [string, string]);
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || !sigs.length || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest();
  return sigs.some((s) => {
    const given = Buffer.from(s, 'hex');
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
}

export function stripeOutcome(event: { type?: string; data?: { object?: Record<string, unknown> } }): Outcome {
  const o = event.data?.object ?? {};
  const refs = [o.payment_intent, o.charge].filter((x): x is string => typeof x === 'string');
  if (event.type === 'charge.dispute.created' && o.reason === 'fraudulent') return { label: 'fraud', refs, why: 'stripe dispute: fraudulent' };
  if (event.type === 'radar.early_fraud_warning.created') return { label: 'fraud', refs, why: 'stripe early fraud warning' };
  if (event.type === 'charge.dispute.closed' && o.status === 'won') return { label: 'legit', refs, why: 'stripe dispute won' };
  return null;
}

const paypalApi = (env: 'sandbox' | 'live') => (env === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

export async function paypalToken(c: Pick<PayPalConfig, 'env' | 'clientId' | 'clientSecret'>) {
  const res = await fetch(`${paypalApi(c.env)}/v1/oauth2/token`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`PayPal auth failed (HTTP ${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

export async function verifyPayPal(raw: string, headers: (k: string) => string | undefined, c: PayPalConfig) {
  const token = await paypalToken(c);
  const res = await fetch(`${paypalApi(c.env)}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      auth_algo: headers('paypal-auth-algo'),
      cert_url: headers('paypal-cert-url'),
      transmission_id: headers('paypal-transmission-id'),
      transmission_sig: headers('paypal-transmission-sig'),
      transmission_time: headers('paypal-transmission-time'),
      webhook_id: c.webhookId,
      webhook_event: JSON.parse(raw),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return false;
  return ((await res.json()) as { verification_status?: string }).verification_status === 'SUCCESS';
}

export function paypalOutcome(event: { event_type?: string; resource?: Record<string, unknown> }): Outcome {
  const r = event.resource ?? {};
  const txs = (r.disputed_transactions as Array<{ seller_transaction_id?: string }> | undefined) ?? [];
  const refs = txs.map((t) => t.seller_transaction_id).filter((x): x is string => Boolean(x));
  if ((event.event_type === 'CUSTOMER.DISPUTE.CREATED' || event.event_type === 'RISK.DISPUTE.CREATED') && r.reason === 'UNAUTHORISED') {
    return { label: 'fraud', refs, why: 'paypal dispute: unauthorised' };
  }
  const outcome = (r.dispute_outcome as { outcome_code?: string } | undefined)?.outcome_code;
  if (event.event_type === 'CUSTOMER.DISPUTE.RESOLVED' && outcome === 'RESOLVED_SELLER_FAVOUR') return { label: 'legit', refs, why: 'paypal dispute won' };
  return null;
}

/** Applies a provider outcome as an 'issuer' label to the matching sessions. */
export async function applyOutcome(db: Db, connector: { id: string; tenant_id: string; livemode: boolean }, out: Outcome) {
  let applied = 0;
  if (out && out.refs.length) {
    const rows = await db.query<{ id: string }>(
      `SELECT id FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND payment_ref = ANY($3)`,
      [connector.tenant_id, connector.livemode, out.refs],
    );
    for (const r of rows) await addLabel(db, { id: connector.tenant_id, livemode: connector.livemode }, r.id, 'issuer', out.label, out.why);
    await noteDispute(db, { id: connector.tenant_id, livemode: connector.livemode }, rows.map((r) => r.id), out.label, out.why);
    applied = rows.length;
    if (!applied) {
      // Not linked yet: keep it until the merchant calls attachPayment (30 days).
      await db.query(`INSERT INTO pending_outcomes (tenant_id, livemode, refs, label, why) VALUES ($1,$2,$3,$4,$5)`, [
        connector.tenant_id,
        connector.livemode,
        out.refs,
        out.label,
        out.why,
      ]);
    }
  }
  await db.query(
    `UPDATE payment_connectors SET events_received=events_received+1, labels_applied=labels_applied+$2, last_event_at=NOW(), last_error=NULL WHERE id=$1`,
    [connector.id, applied],
  );
  return applied;
}

export async function loadConnector(db: Db, provider: 'stripe' | 'paypal', token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const [c] = await db.query<{ id: string; tenant_id: string; livemode: boolean; config_enc: string }>(
    `SELECT id, tenant_id, livemode, config_enc FROM payment_connectors WHERE provider=$1 AND token=$2`,
    [provider, token],
  );
  return c ? { ...c, config: JSON.parse(decryptSecret(c.config_enc)) as StripeConfig & PayPalConfig } : null;
}

/** Applies outcomes that arrived before this payment ref was linked to the session. */
export async function applyPendingOutcomes(q: Queryable, s: { id: string; livemode: boolean }, sessionId: string, paymentRef: string) {
  const rows = await q.query<{ id: string; label: 'fraud' | 'legit'; why: string }>(
    `DELETE FROM pending_outcomes WHERE tenant_id=$1 AND livemode=$2 AND $3 = ANY(refs) AND created_at > NOW() - interval '30 days' RETURNING id, label, why`,
    [s.id, s.livemode, paymentRef],
  );
  for (const r of rows) {
    await addLabel(q, s, sessionId, 'issuer', r.label, r.why);
    await noteDispute(q, s, [sessionId], r.label, r.why);
  }
  if (rows.length) await q.query(`UPDATE payment_connectors SET labels_applied = labels_applied + $3 WHERE tenant_id=$1 AND livemode=$2`, [s.id, s.livemode, rows.length]);
  return rows.length;
}
