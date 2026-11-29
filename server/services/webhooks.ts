import { assertPublicDestination, EgressError } from '../lib/egress';
import type { Db, Queryable } from '../db';
import { decryptSecret, hmacHex, uuid } from '../lib/crypto';
import { publish } from '../lib/bus';

/* Outbound merchant webhooks. Signature header:
     X-NoosGuard-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
   Delivery retries with exponential backoff up to 6 attempts. */

export async function enqueueWebhook(
  q: Queryable,
  tenant: { id: string; livemode: boolean },
  event: string,
  data: Record<string, unknown>,
) {
  const payload = { id: uuid(), event, livemode: tenant.livemode, created: new Date().toISOString(), data };
  await q.query(
    `INSERT INTO webhook_deliveries (id, tenant_id, event, payload, livemode) VALUES ($1,$2,$3,$4,$5)`,
    [payload.id, tenant.id, event, JSON.stringify(payload), tenant.livemode],
  );
  return payload.id;
}

/** `t=<unix>,v1=<hmac>[,v1=<hmac with the previous secret>]`: during a rotation's
    grace period both secrets sign, and verifiers accept any matching v1. */
export function signWebhook(secret: string, body: string, t = Math.floor(Date.now() / 1000), previous?: string | null) {
  const v1 = [secret, ...(previous ? [previous] : [])].map((s) => `v1=${hmacHex(s, `${t}.${body}`)}`);
  return `t=${t},${v1.join(',')}`;
}

/** The previous secret while its grace period lasts, else null. */
export function previousSecret(t: { webhook_secret_prev_enc?: string | null; webhook_secret_prev_until?: string | Date | null }) {
  if (!t.webhook_secret_prev_enc || !t.webhook_secret_prev_until || new Date(t.webhook_secret_prev_until).getTime() < Date.now()) return null;
  return decryptSecret(t.webhook_secret_prev_enc);
}

let running = false;

export async function dispatchWebhooks(db: Db) {
  if (running) return;
  running = true;
  try {
    const due = await db.query<{
      id: string;
      payload: Record<string, unknown>;
      attempts: number;
      tenant_id: string;
      livemode: boolean;
      webhook_url: string | null;
      webhook_secret_enc: string | null;
      webhook_secret_prev_enc: string | null;
      webhook_secret_prev_until: string | null;
      event: string;
    }>(
      // Claim due deliveries with a 60 s lease (SKIP LOCKED), so several app
      // nodes can run the dispatcher without sending the same webhook twice.
      `WITH claimed AS (
         UPDATE webhook_deliveries SET next_attempt_at = NOW() + interval '60 seconds'
         WHERE id IN (
           SELECT id FROM webhook_deliveries
           WHERE status IN ('PENDING','RETRYING') AND next_attempt_at <= NOW()
           ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED)
         RETURNING id, payload, attempts, event, tenant_id, livemode)
       SELECT d.id, d.payload, d.attempts, d.event, d.tenant_id, d.livemode, t.webhook_url, t.webhook_secret_enc, t.webhook_secret_prev_enc, t.webhook_secret_prev_until
       FROM claimed d JOIN tenants t ON t.id = d.tenant_id`,
    );
    for (const d of due) {
      const attempts = d.attempts + 1;
      if (!d.webhook_url || !d.webhook_secret_enc) {
        await db.query(
          `UPDATE webhook_deliveries SET status='FAILED', attempts=$2, last_error='Tenant has no webhook endpoint configured.' WHERE id=$1`,
          [d.id, attempts],
        );
        continue;
      }
      const body = JSON.stringify(d.payload);
      const signature = signWebhook(decryptSecret(d.webhook_secret_enc), body, undefined, previousSecret(d));
      let response: string | null = null;
      let code: number | null = null;
      let error: string | null = null;
      const started = Date.now();
      try {
        await assertPublicDestination(d.webhook_url);
        const res = await fetch(d.webhook_url, {
          method: 'POST',
          redirect: 'manual',
          headers: {
            'content-type': 'application/json',
            'x-noosguard-event': d.event,
            'x-noosguard-signature': signature,
          },
          body,
          signal: AbortSignal.timeout(8000),
        });
        code = res.status;
        // The first 300 characters of the shop's answer, for its own debugging (Developers → Webhooks).
        response = (await res.text().catch(() => '')).slice(0, 300) || null;
        if (!res.ok) error = `HTTP ${res.status}`;
      } catch (err) {
        // Generic messages only: raw network errors would turn the delivery log
        // into a port/host oracle for the internal network.
        error = err instanceof EgressError ? err.message : err instanceof Error && err.name === 'TimeoutError' ? 'Timed out after 8 s.' : 'Connection failed.';
      }
      const duration = Date.now() - started;
      publish({ id: d.tenant_id, livemode: d.livemode }, 'webhook.attempt', {
        event: d.event,
        ok: !error,
        status: code,
        durationMs: duration,
      });
      if (!error) {
        await db.query(
          `UPDATE webhook_deliveries SET status='DELIVERED', attempts=$2, last_status_code=$3, last_error=NULL, delivered_at=NOW(), duration_ms=$4,
             last_signature=$5, last_response=$6 WHERE id=$1`,
          [d.id, attempts, code, duration, signature, response],
        );
      } else {
        const final = attempts >= 6;
        const backoff = Math.min(600, 5 * 2 ** (attempts - 1));
        await db.query(
          `UPDATE webhook_deliveries SET status=$2, attempts=$3, last_status_code=$4, last_error=$5, duration_ms=$7,
             next_attempt_at = NOW() + ($6 || ' seconds')::interval, last_signature=$8, last_response=$9 WHERE id=$1`,
          [d.id, final ? 'FAILED' : 'RETRYING', attempts, code, error, String(backoff), duration, signature, response],
        );
      }
    }
  } finally {
    running = false;
  }
}
