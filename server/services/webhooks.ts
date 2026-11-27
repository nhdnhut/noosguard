import type { Db, Queryable } from '../db';
import { decryptSecret, hmacHex, uuid } from '../lib/crypto';

/* Outbound merchant webhooks. Signature header:
     X-NoosGuard-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
   Delivery retries with exponential backoff up to 6 attempts. */

export async function enqueueWebhook(q: Queryable, tenantId: string, event: string, data: Record<string, unknown>) {
  const payload = { id: uuid(), event, created: new Date().toISOString(), data };
  await q.query(
    `INSERT INTO webhook_deliveries (id, tenant_id, event, payload) VALUES ($1,$2,$3,$4)`,
    [payload.id, tenantId, event, JSON.stringify(payload)],
  );
  return payload.id;
}

export function signWebhook(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${hmacHex(secret, `${t}.${body}`)}`;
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
      webhook_url: string | null;
      webhook_secret_enc: string | null;
      event: string;
    }>(
      `SELECT d.id, d.payload, d.attempts, d.event, t.webhook_url, t.webhook_secret_enc
       FROM webhook_deliveries d JOIN tenants t ON t.id = d.tenant_id
       WHERE d.status IN ('PENDING','RETRYING') AND d.next_attempt_at <= NOW()
       ORDER BY d.created_at LIMIT 20`,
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
      let code: number | null = null;
      let error: string | null = null;
      try {
        const res = await fetch(d.webhook_url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-noosguard-event': d.event,
            'x-noosguard-signature': signWebhook(decryptSecret(d.webhook_secret_enc), body),
          },
          body,
          signal: AbortSignal.timeout(8000),
        });
        code = res.status;
        if (!res.ok) error = `HTTP ${res.status}`;
      } catch (err) {
        error = err instanceof Error ? err.message : String(err);
      }
      if (!error) {
        await db.query(
          `UPDATE webhook_deliveries SET status='DELIVERED', attempts=$2, last_status_code=$3, last_error=NULL, delivered_at=NOW() WHERE id=$1`,
          [d.id, attempts, code],
        );
      } else {
        const final = attempts >= 6;
        const backoff = Math.min(600, 5 * 2 ** (attempts - 1));
        await db.query(
          `UPDATE webhook_deliveries SET status=$2, attempts=$3, last_status_code=$4, last_error=$5,
             next_attempt_at = NOW() + ($6 || ' seconds')::interval WHERE id=$1`,
          [d.id, final ? 'FAILED' : 'RETRYING', attempts, code, error, String(backoff)],
        );
      }
    }
  } finally {
    running = false;
  }
}
