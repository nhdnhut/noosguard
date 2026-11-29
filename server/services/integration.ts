import type { Db } from '../db';
import { decryptSecret, uuid } from '../lib/crypto';
import { assertPublicDestination, EgressError } from '../lib/egress';
import { previousSecret, signWebhook } from './webhooks';

/* "Check my integration": each item is measured from real data or a real
   request, never assumed. States: pass · warn · fail · skip (cannot be
   checked yet, with the reason). */

export type CheckState = 'pass' | 'warn' | 'fail' | 'skip';
export interface CheckItem {
  key: 'keys' | 'server' | 'browser' | 'signing' | 'origins' | 'webhook';
  state: CheckState;
  detail: Record<string, unknown>;
}

const hostOf = (u: string) => {
  try {
    return new URL(/^https?:\/\//.test(u) ? u : `https://${u}`).host.toLowerCase();
  } catch {
    return '';
  }
};

async function postPing(url: string, body: string, signature: string) {
  const started = Date.now();
  try {
    await assertPublicDestination(url);
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/json', 'x-noosguard-event': 'integration.ping', 'x-noosguard-signature': signature },
      body,
      signal: AbortSignal.timeout(8000),
    });
    await res.arrayBuffer().catch(() => undefined);
    return { status: res.status, ms: Date.now() - started, error: null as string | null };
  } catch (err) {
    // Generic messages: raw network errors would make this an internal-network probe.
    const error = err instanceof EgressError ? err.message : err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : 'connection_failed';
    return { status: null as number | null, ms: Date.now() - started, error };
  }
}

export async function runIntegrationCheck(db: Db, tenantId: string, livemode: boolean, userId: string | null) {
  const [t] = await db.query<{ webhook_url: string | null; webhook_secret_enc: string | null; webhook_secret_prev_enc: string | null; webhook_secret_prev_until: string | null; allowed_origins: string[]; website: string | null }>(
    `SELECT webhook_url, webhook_secret_enc, webhook_secret_prev_enc, webhook_secret_prev_until, allowed_origins, website FROM tenants WHERE id=$1`,
    [tenantId],
  );
  const items: CheckItem[] = [];

  // 1. A secret key of this mode exists and has been used recently.
  const [k] = await db.query<{ active: string; last_used: string | null }>(
    `SELECT COUNT(*) FILTER (WHERE revoked_at IS NULL) AS active, MAX(last_used_at) AS last_used FROM api_keys WHERE tenant_id=$1 AND livemode=$2`,
    [tenantId, livemode],
  );
  const recentKey = k.last_used && Date.now() - new Date(k.last_used).getTime() < 7 * 86_400_000;
  items.push({ key: 'keys', state: Number(k.active) === 0 ? 'fail' : recentKey ? 'pass' : 'warn', detail: { active: Number(k.active), lastUsedAt: k.last_used } });

  // 2. The shop's server creates sessions, and its calls mostly succeed.
  const [srv] = await db.query<{ sessions: string; last: string | null }>(
    `SELECT COUNT(*) FILTER (WHERE created_at > NOW() - interval '24 hours') AS sessions, MAX(created_at) AS last
     FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND order_ref NOT LIKE 'LAB-%' AND order_ref NOT LIKE 'TRY-%'`,
    [tenantId, livemode],
  );
  const [log] = await db.query<{ total: string; errors: string; top: string | null }>(
    `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status >= 400) AS errors,
       (SELECT error_code FROM api_request_log WHERE tenant_id=$1 AND livemode=$2 AND status >= 400 AND created_at > NOW() - interval '24 hours'
        GROUP BY error_code ORDER BY COUNT(*) DESC LIMIT 1) AS top
     FROM api_request_log WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours'`,
    [tenantId, livemode],
  );
  const errorRate = Number(log.total) ? Number(log.errors) / Number(log.total) : 0;
  items.push({
    key: 'server',
    state: !srv.last ? 'fail' : Number(srv.sessions) === 0 ? 'warn' : errorRate > 0.2 ? 'warn' : 'pass',
    detail: { sessions24h: Number(srv.sessions), lastSessionAt: srv.last, requests24h: Number(log.total), errorRate, topError: log.top },
  });

  // 3. The browser tag reports from the checkout page.
  const [br] = await db.query<{ last: string | null; pages: string }>(
    `SELECT MAX(last_seen) AS last, COUNT(DISTINCT page) AS pages FROM shield_scripts WHERE tenant_id=$1 AND livemode=$2`,
    [tenantId, livemode],
  );
  const freshBrowser = br.last && Date.now() - new Date(br.last).getTime() < 86_400_000;
  items.push({ key: 'browser', state: !br.last ? 'fail' : freshBrowser ? 'pass' : 'warn', detail: { lastSeenAt: br.last, pages: Number(br.pages) } });

  // 4. Shoppers approve with a device key or NoosID (not only server calls).
  const [sg] = await db.query<{ signed: string; total: string }>(
    `SELECT COUNT(*) FILTER (WHERE approval_method IS NOT NULL) AS signed, COUNT(*) AS total
     FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '7 days' AND order_ref NOT LIKE 'LAB-%' AND order_ref NOT LIKE 'TRY-%'`,
    [tenantId, livemode],
  );
  items.push({
    key: 'signing',
    state: Number(sg.total) === 0 ? 'skip' : Number(sg.signed) === 0 ? 'fail' : Number(sg.signed) < Number(sg.total) * 0.5 ? 'warn' : 'pass',
    detail: { signed7d: Number(sg.signed), sessions7d: Number(sg.total) },
  });

  // 5. Every site of the business is an allowed origin for the browser tag.
  const sites = await db.query<{ domain: string }>(`SELECT domain FROM sites WHERE tenant_id=$1`, [tenantId]);
  const hosts = [...new Set([...sites.map((s) => hostOf(s.domain)), ...(t.website ? [hostOf(t.website)] : [])].filter(Boolean))];
  const allowed = new Set((t.allowed_origins ?? []).map(hostOf));
  const missing = hosts.filter((h) => !allowed.has(h));
  items.push({
    key: 'origins',
    state: hosts.length === 0 ? (allowed.size ? 'pass' : 'skip') : missing.length ? 'fail' : 'pass',
    detail: { sites: hosts, allowed: [...allowed], missing },
  });

  // 6. Webhook: a correctly signed ping must be accepted, a wrongly signed one refused.
  if (!t.webhook_url || !t.webhook_secret_enc) {
    items.push({ key: 'webhook', state: 'skip', detail: { reason: 'no_endpoint' } });
  } else {
    const body = JSON.stringify({ id: uuid(), event: 'integration.ping', livemode, created: new Date().toISOString(), data: { check: true } });
    const good = await postPing(t.webhook_url, body, signWebhook(decryptSecret(t.webhook_secret_enc), body, undefined, previousSecret(t)));
    const bad = good.status && good.status < 300 ? await postPing(t.webhook_url, body, signWebhook('wrong-secret-for-verification-check', body)) : null;
    const verifies = bad ? bad.status !== null && bad.status >= 400 && bad.status < 500 : null;
    items.push({
      key: 'webhook',
      state: !good.status || good.status >= 300 ? 'fail' : verifies ? 'pass' : 'warn',
      detail: { url: t.webhook_url, status: good.status, ms: good.ms, error: good.error, badSignatureStatus: bad?.status ?? null, verifiesSignature: verifies },
    });
  }

  const id = uuid();
  await db.query(`INSERT INTO integration_checks (id, tenant_id, livemode, results, created_by) VALUES ($1,$2,$3,$4,$5)`, [
    id,
    tenantId,
    livemode,
    JSON.stringify(items),
    userId,
  ]);
  return { id, livemode, createdAt: new Date().toISOString(), items };
}
