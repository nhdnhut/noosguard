import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, isPlatform } from '../lib/access';
import { encryptSecret, sha256Hex, uuid } from '../lib/crypto';
import { ApiError, forbidden, notFound, parse, readJson } from '../lib/http';
import { checkBaseUrl, checkQuota, envAi, keyHint, listAiModels, platformAi, quotaHistory, safeError, testAi, unusable, type AiTarget, type Quota } from '../services/aiProvider';
import { ChatInput } from '../services/assistant';
import { logStaffChat, staffChat, staffChatsToday } from '../services/staffAssistant';
import { staffCancel, staffConfirm } from '../services/assistantActions';
import { audit } from '../services/audit';
import { analytics } from '../services/analytics';
import { baselineDataset, trainBaseline } from '../services/ml/baseline';
import { decryptSecret } from '../lib/crypto';
import { PLATFORM_SETTINGS, platformSettings, setPlatformSettings, settingsSchema } from '../services/platformSettings';

/* Admin site: platform settings, the AI providers NoosGuard offers (import
   the environment's key, add, change, test, choose the default), AI usage,
   the cross-merchant network and API usage across businesses.
   Reads: any staff. Changes: platform admins, audited; keys never returned. */

type Vars = { Variables: { user: ConsoleUser } };

const isUuidish = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export function opsPlatformRoutes(db: Db) {
  const app = new Hono<Vars>();
  app.use('*', async (c, next) => {
    const u = c.get('user');
    if (!u || !isPlatform(u)) throw forbidden('NoosGuard platform staff only.');
    await next();
  });
  const admin = (u: ConsoleUser) => {
    if (u.role !== 'PLATFORM_ADMIN') throw forbidden('Platform admins only.');
    return { id: u.id, label: `${u.email} (PLATFORM_ADMIN)` };
  };

  /* -------------------------------------------------------- settings */

  app.get('/settings', async (c) => {
    const rows = await db.query<{ key: string; updated_by: string | null; updated_at: string }>(`SELECT key, updated_by, updated_at FROM platform_settings`);
    return c.json({
      settings: await platformSettings(db),
      defaults: Object.fromEntries(Object.entries(PLATFORM_SETTINGS).map(([k, d]) => [k, d.default])),
      changed: Object.fromEntries(rows.map((r) => [r.key, { by: r.updated_by, at: r.updated_at }])),
      canEdit: c.get('user').role === 'PLATFORM_ADMIN',
    });
  });

  app.patch('/settings', async (c) => {
    const actor = admin(c.get('user'));
    const body = parse(settingsSchema, await readJson(c));
    const changed = await setPlatformSettings(db, body, actor.label);
    await audit(db, actor, 'platform.settings_changed', { detail: changed });
    return c.json({ settings: await platformSettings(db) });
  });

  /* ---------------------------------------------------- AI providers */

  type Row = { id: string; name: string; base_url: string; api_key_enc: string; key_hint: string; model: string; is_default: boolean; enabled: boolean; source: string; last_ok_at: string | null; last_error: string | null; created_by: string | null; created_at: string; updated_at: string; quota: Quota | null; quota_checked_at: string | null; priority: number };
  const publicRow = ({ api_key_enc: _k, ...r }: Row) => r;
  const target = (r: { base_url: string; api_key_enc: string; model: string }): AiTarget => ({ mode: 'platform', baseURL: r.base_url, apiKey: decryptSecret(r.api_key_enc), model: r.model, dailyCap: 1 });
  const load = async (id: string) => {
    const [r] = await db.query<Row>(`SELECT * FROM ai_providers WHERE id=$1`, [id]);
    if (!r) throw notFound('Provider not found.');
    return r;
  };
  const record = (id: string, error: string | null) =>
    db.query(error ? `UPDATE ai_providers SET last_error=$2 WHERE id=$1` : `UPDATE ai_providers SET last_ok_at=NOW(), last_error=NULL WHERE id=$1`, error ? [id, error] : [id]);
  const tryTarget = async (t: AiTarget) => {
    try {
      return await testAi(t);
    } catch (err) {
      throw new ApiError(400, 'ai_rejected', `The provider did not accept this: ${safeError(err, t.apiKey)}`);
    }
  };

  const refreshQuota = async (r: Row) => {
    const q = await checkQuota(target(r));
    await db.query(`UPDATE ai_providers SET quota=$2::jsonb, quota_checked_at=NOW() WHERE id=$1`, [r.id, JSON.stringify(q)]);
    return q;
  };

  app.get('/ai/providers', async (c) => {
    let rows = await db.query<Row>(`SELECT * FROM ai_providers ORDER BY is_default DESC, priority, created_at`);
    // Quotas older than 5 minutes are refreshed (in parallel, bounded by the 10 s fetch timeout).
    const stale = rows.filter((r) => r.enabled && (!r.quota_checked_at || Date.now() - new Date(r.quota_checked_at).getTime() > 5 * 60_000));
    if (stale.length) {
      await Promise.all(stale.map((r) => refreshQuota(r).catch(() => undefined)));
      rows = await db.query<Row>(`SELECT * FROM ai_providers ORDER BY is_default DESC, priority, created_at`);
    }
    const serving = await platformAi(db);
    const env = envAi();
    const envHash = env ? sha256Hex(`${env.baseURL}\n${env.apiKey}`) : null;
    const imported = env ? rows.some((r) => r.source === 'env' && sha256Hex(`${r.base_url}\n${decryptSecret(r.api_key_enc)}`) === envHash) : false;
    return c.json({
      providers: rows.map(publicRow),
      env: env ? { available: true, baseUrl: env.baseURL, model: env.model, keyHint: keyHint(env.apiKey), imported } : { available: false },
      // What businesses choosing "NoosGuard's Claude" get right now.
      active: rows.find((r) => r.is_default && r.enabled) ? 'provider' : env ? 'env' : 'none',
      // Which provider answers right now (after failover), and why another was skipped.
      serving: serving?.id ?? (serving ? 'env' : null),
      skipped: rows.filter((r) => r.enabled && unusable(r.quota)).map((r) => r.id),
      warnPct: (await platformSettings(db)).aiQuotaWarnPct,
      failover: (await platformSettings(db)).aiFailover,
      canEdit: c.get('user').role === 'PLATFORM_ADMIN',
    });
  });

  const providerInput = z.object({
    name: z.string().trim().min(2).max(80),
    baseUrl: z.string().trim().max(300),
    apiKey: z.string().trim().min(8).max(400).regex(/^\S+$/),
    model: z.string().trim().min(2).max(120).regex(/^[A-Za-z0-9._:/@[\]-]+$/),
    makeDefault: z.boolean().default(false),
  });

  const insert = async (p: { name: string; baseURL: string; apiKey: string; model: string; makeDefault: boolean; source: 'manual' | 'env' }, by: string) => {
    const id = uuid();
    await db.tx(async (q) => {
      const [{ n }] = await q.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_providers WHERE is_default`);
      const makeDefault = p.makeDefault || Number(n) === 0;
      if (makeDefault) await q.query(`UPDATE ai_providers SET is_default=FALSE WHERE is_default`);
      await q.query(
        `INSERT INTO ai_providers (id, name, base_url, api_key_enc, key_hint, model, is_default, source, last_ok_at, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9)`,
        [id, p.name, p.baseURL, encryptSecret(p.apiKey), keyHint(p.apiKey), p.model, makeDefault, p.source, by],
      );
    });
    return id;
  };

  app.post('/ai/providers', async (c) => {
    const actor = admin(c.get('user'));
    const b = parse(providerInput, await readJson(c));
    const baseURL = checkBaseUrl(b.baseUrl);
    const check = await tryTarget({ mode: 'platform', baseURL, apiKey: b.apiKey, model: b.model, dailyCap: 1 });
    const id = await insert({ name: b.name, baseURL, apiKey: b.apiKey, model: b.model, makeDefault: b.makeDefault, source: 'manual' }, actor.label);
    await audit(db, actor, 'platform.ai_provider_added', { target: id, detail: { name: b.name, baseUrl: baseURL, model: b.model, default: b.makeDefault } });
    return c.json({ provider: publicRow(await load(id)), check }, 201);
  });

  /** Imports the Claude access the server environment holds (ANTHROPIC_*), tested first. */
  app.post('/ai/providers/import-env', async (c) => {
    const actor = admin(c.get('user'));
    const env = envAi();
    if (!env) throw new ApiError(400, 'ai_env_missing', 'The server environment has no Claude key (ANTHROPIC_API_KEY).');
    const rows = await db.query<Row>(`SELECT * FROM ai_providers WHERE source='env'`);
    const same = rows.find((r) => r.base_url === env.baseURL && decryptSecret(r.api_key_enc) === env.apiKey);
    if (same) return c.json({ provider: publicRow(same), imported: false });
    const check = await tryTarget({ mode: 'platform', baseURL: env.baseURL, apiKey: env.apiKey, model: env.model, dailyCap: 1 });
    let host = 'environment';
    try {
      host = new URL(env.baseURL).host;
    } catch {
      /* keep the generic name */
    }
    const id = await insert({ name: `Claude · ${host}`, baseURL: env.baseURL, apiKey: env.apiKey, model: env.model, makeDefault: false, source: 'env' }, actor.label);
    await audit(db, actor, 'platform.ai_provider_imported', { target: id, detail: { baseUrl: env.baseURL, model: env.model } });
    return c.json({ provider: publicRow(await load(id)), check, imported: true }, 201);
  });

  app.patch('/ai/providers/:id', async (c) => {
    const actor = admin(c.get('user'));
    const cur = await load(c.req.param('id'));
    const b = parse(
      z.object({ name: z.string().trim().min(2).max(80).optional(), baseUrl: z.string().trim().max(300).optional(), apiKey: z.string().trim().min(8).max(400).regex(/^\S+$/).optional(), model: providerInput.shape.model.optional(), enabled: z.boolean().optional() }),
      await readJson(c),
    );
    const baseURL = b.baseUrl ? checkBaseUrl(b.baseUrl) : cur.base_url;
    // A new address with the old key would send that key somewhere else.
    if (baseURL !== cur.base_url && !b.apiKey) throw new ApiError(400, 'ai_key_required', 'Enter the API key again when you change the address.');
    const apiKey = b.apiKey ?? decryptSecret(cur.api_key_enc);
    const model = b.model ?? cur.model;
    const changesAccess = b.apiKey || baseURL !== cur.base_url || model !== cur.model;
    if (changesAccess) await tryTarget({ mode: 'platform', baseURL, apiKey, model, dailyCap: 1 });
    if (b.enabled === false && cur.is_default) throw new ApiError(400, 'ai_default', 'Choose another default provider before turning this one off.');
    await db.query(
      `UPDATE ai_providers SET name=$2, base_url=$3, api_key_enc=$4, key_hint=$5, model=$6, enabled=$7, updated_at=NOW()${changesAccess ? ', last_ok_at=NOW(), last_error=NULL' : ''} WHERE id=$1`,
      [cur.id, b.name ?? cur.name, baseURL, encryptSecret(apiKey), keyHint(apiKey), model, b.enabled ?? cur.enabled],
    );
    await audit(db, actor, 'platform.ai_provider_changed', { target: cur.id, detail: { name: b.name, baseUrl: b.baseUrl ? baseURL : undefined, model: b.model, keyChanged: Boolean(b.apiKey), enabled: b.enabled } });
    return c.json({ provider: publicRow(await load(cur.id)) });
  });

  app.post('/ai/providers/:id/default', async (c) => {
    const actor = admin(c.get('user'));
    const cur = await load(c.req.param('id'));
    if (!cur.enabled) throw new ApiError(400, 'ai_disabled', 'Turn the provider on first.');
    await db.tx(async (q) => {
      await q.query(`UPDATE ai_providers SET is_default=FALSE WHERE is_default`);
      await q.query(`UPDATE ai_providers SET is_default=TRUE WHERE id=$1`, [cur.id]);
    });
    await audit(db, actor, 'platform.ai_provider_default', { target: cur.id, detail: { name: cur.name } });
    return c.json({ ok: true });
  });

  app.post('/ai/providers/:id/quota', async (c) => {
    const cur = await load(c.req.param('id'));
    return c.json({ quota: await refreshQuota(cur) });
  });

  app.get('/ai/providers/:id/history', async (c) => {
    const cur = await load(c.req.param('id'));
    try {
      const h = await quotaHistory(target(cur), Number(c.req.query('page') ?? 1) || 1);
      return c.json(h ?? { rows: null, pagination: null });
    } catch (err) {
      throw new ApiError(400, 'ai_history', `The provider's history could not be read: ${safeError(err, decryptSecret(cur.api_key_enc))}`);
    }
  });

  /** Failover order: lower first (the default always first). */
  app.post('/ai/providers/:id/priority', async (c) => {
    const actor = admin(c.get('user'));
    const cur = await load(c.req.param('id'));
    const b = parse(z.object({ priority: z.number().int().min(0).max(1000) }), await readJson(c));
    await db.query(`UPDATE ai_providers SET priority=$2, updated_at=NOW() WHERE id=$1`, [cur.id, b.priority]);
    await audit(db, actor, 'platform.ai_provider_priority', { target: cur.id, detail: { priority: b.priority } });
    return c.json({ ok: true });
  });

  app.post('/ai/providers/:id/test', async (c) => {
    admin(c.get('user'));
    const cur = await load(c.req.param('id'));
    const t = target(cur);
    try {
      const r = await testAi(t);
      await record(cur.id, null);
      const quota = await refreshQuota(cur).catch(() => null);
      return c.json({ ...r, quota });
    } catch (err) {
      const error = safeError(err, t.apiKey);
      await record(cur.id, error);
      return c.json({ ok: false, error });
    }
  });

  app.post('/ai/providers/:id/models', async (c) => {
    admin(c.get('user'));
    const cur = await load(c.req.param('id'));
    try {
      return c.json({ models: await listAiModels(target(cur)) });
    } catch (err) {
      throw new ApiError(400, 'ai_rejected', `Could not list models: ${safeError(err, decryptSecret(cur.api_key_enc))}`);
    }
  });

  /** Models for a provider being added (typed address and key, nothing saved). */
  app.post('/ai/models', async (c) => {
    admin(c.get('user'));
    const b = parse(z.object({ baseUrl: z.string().trim().max(300), apiKey: z.string().trim().min(8).max(400) }), await readJson(c));
    const t: AiTarget = { mode: 'platform', baseURL: checkBaseUrl(b.baseUrl), apiKey: b.apiKey, model: 'x', dailyCap: 1 };
    try {
      return c.json({ models: await listAiModels(t) });
    } catch (err) {
      throw new ApiError(400, 'ai_rejected', `Could not list models: ${safeError(err, b.apiKey)}`);
    }
  });

  app.delete('/ai/providers/:id', async (c) => {
    const actor = admin(c.get('user'));
    const cur = await load(c.req.param('id'));
    if (cur.is_default) {
      const [other] = await db.query(`SELECT 1 FROM ai_providers WHERE id<>$1 AND enabled`, [cur.id]);
      if (other) throw new ApiError(400, 'ai_default', 'Choose another default provider before removing this one.');
    }
    await db.query(`DELETE FROM ai_providers WHERE id=$1`, [cur.id]);
    await audit(db, actor, 'platform.ai_provider_removed', { target: cur.id, detail: { name: cur.name } });
    return c.json({ ok: true });
  });

  /** How AI is used across businesses: modes, explanations, assistant questions, tokens. */
  app.get('/ai/usage', async (c) => {
    const days = Math.min(90, Math.max(1, Number(c.req.query('days') ?? 7) || 7));
    const modes = await db.query<{ mode: string; n: string }>(
      `SELECT COALESCE(s.mode, 'noosai') AS mode, COUNT(*) AS n FROM tenants t LEFT JOIN tenant_ai_settings s ON s.tenant_id=t.id GROUP BY 1`,
    );
    const perTenant = await db.query<Record<string, string | null>>(
      `SELECT t.id, t.name, COALESCE(s.mode, 'noosai') AS mode, s.model,
         (SELECT COUNT(*) FROM ai_explanations e WHERE e.tenant_id=t.id AND e.source='claude' AND e.created_at > NOW() - make_interval(days => $1)) AS explanations,
         (SELECT COUNT(*) FROM ai_chat_log l WHERE l.tenant_id=t.id AND l.created_at > NOW() - make_interval(days => $1)) AS questions,
         (SELECT COALESCE(SUM(l.input_tokens + l.output_tokens), 0) FROM ai_chat_log l WHERE l.tenant_id=t.id AND l.created_at > NOW() - make_interval(days => $1)) AS tokens,
         (SELECT COUNT(*) FROM ai_chat_log l WHERE l.tenant_id=t.id AND l.error IS NOT NULL AND l.error <> 'aborted' AND l.created_at > NOW() - make_interval(days => $1)) AS errors,
         s.last_error
       FROM tenants t LEFT JOIN tenant_ai_settings s ON s.tenant_id=t.id
       ORDER BY 6 DESC, 5 DESC, t.name LIMIT 100`,
      [days],
    );
    const [staff] = await db.query<{ n: string; tokens: string }>(
      `SELECT COUNT(*) AS n, COALESCE(SUM(input_tokens + output_tokens), 0) AS tokens FROM ai_staff_chat_log WHERE created_at > NOW() - make_interval(days => $1)`,
      [days],
    );
    return c.json({
      days,
      modes: Object.fromEntries(modes.map((m) => [m.mode, Number(m.n)])),
      tenants: perTenant.map((r) => ({ ...r, explanations: Number(r.explanations), questions: Number(r.questions), tokens: Number(r.tokens), errors: Number(r.errors) })),
      staff: { questions: Number(staff.n), tokens: Number(staff.tokens) },
    });
  });

  /* ----------------------------------------------- cross-merchant network */

  /** Cards and devices seen at more than one business. Identifiers are shown
      as short hashes; business names are visible to staff only. */
  app.get('/network', async (c) => {
    const days = Math.min(90, Math.max(1, Number(c.req.query('days') ?? 30) || 30));
    const live = c.req.query('mode') === 'live';
    const shared = await db.query<{ kind: string; ident: string; businesses: string; names: string[]; sessions: string; denied: string; held: string; fraud: string; customers: string; last_seen: string }>(
      `WITH s AS (
         SELECT s.id, s.tenant_id, s.customer_ref, s.verdict, s.review_status, s.created_at,
           CASE WHEN s.card_bin IS NOT NULL THEN s.card_bin || ':' || s.card_last4 END AS card,
           d.thumbprint AS device,
           EXISTS (SELECT 1 FROM ai_labels l WHERE l.session_id=s.id AND l.label='fraud') AS fraud
         FROM tx_sessions s LEFT JOIN devices d ON d.id=s.device_id
         WHERE s.livemode=$2 AND s.created_at > NOW() - make_interval(days => $1)
       ), ids AS (
         SELECT 'card' AS kind, card AS ident, * FROM s WHERE card IS NOT NULL
         UNION ALL SELECT 'device', device, * FROM s WHERE device IS NOT NULL
       )
       SELECT ids.kind, ids.ident, COUNT(DISTINCT ids.tenant_id) AS businesses,
         ARRAY_AGG(DISTINCT t.name) AS names, COUNT(*) AS sessions,
         COUNT(*) FILTER (WHERE ids.verdict='DENY' OR ids.review_status='REJECTED') AS denied,
         COUNT(*) FILTER (WHERE ids.verdict='HOLD') AS held,
         COUNT(*) FILTER (WHERE ids.fraud) AS fraud,
         COUNT(DISTINCT ids.tenant_id::text || ids.customer_ref) AS customers,
         MAX(ids.created_at) AS last_seen
       FROM ids JOIN tenants t ON t.id = ids.tenant_id
       GROUP BY ids.kind, ids.ident HAVING COUNT(DISTINCT ids.tenant_id) > 1
       ORDER BY 3 DESC, 8 DESC, 6 DESC LIMIT 200`,
      [days, live],
    );
    const perTenant = await db.query<Record<string, string>>(
      `SELECT t.id, t.name, COUNT(s.id) AS sessions,
         COUNT(DISTINCT s.customer_ref) AS customers,
         COUNT(*) FILTER (WHERE s.verdict='DENY') AS denied,
         COUNT(*) FILTER (WHERE s.verdict='HOLD') AS held,
         COUNT(DISTINCT s.device_id) AS devices
       FROM tenants t JOIN tx_sessions s ON s.tenant_id=t.id AND s.livemode=$2 AND s.created_at > NOW() - make_interval(days => $1)
       GROUP BY t.id, t.name ORDER BY 3 DESC LIMIT 50`,
      [days, live],
    );
    const short = (k: string, v: string) => `${k === 'card' ? 'C' : 'D'}-${sha256Hex(`ng-xm:${k}:${v}`).slice(0, 10)}`;
    return c.json({
      days,
      mode: live ? 'live' : 'test',
      shared: shared.map((r) => ({
        kind: r.kind,
        id: short(r.kind, r.ident),
        businesses: Number(r.businesses),
        names: r.names,
        sessions: Number(r.sessions),
        denied: Number(r.denied),
        held: Number(r.held),
        fraud: Number(r.fraud),
        customers: Number(r.customers),
        lastSeen: r.last_seen,
      })),
      businesses: perTenant.map((r) => ({ id: r.id, name: r.name, sessions: Number(r.sessions), customers: Number(r.customers), denied: Number(r.denied), held: Number(r.held), devices: Number(r.devices) })),
    });
  });

  /* ------------------------------------------------------ API usage */

  app.get('/api-usage', async (c) => {
    const days = Math.min(30, Math.max(1, Number(c.req.query('days') ?? 7) || 7));
    const p = [days];
    const [totals] = await db.query<Record<string, string | null>>(
      `SELECT COUNT(*) AS requests, COUNT(*) FILTER (WHERE status >= 500) AS server_errors, COUNT(*) FILTER (WHERE status >= 400 AND status < 500) AS client_errors,
         PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ms) AS p50, PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY ms) AS p95,
         COUNT(DISTINCT tenant_id) AS businesses, COUNT(*) FILTER (WHERE livemode) AS live
       FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1)`,
      p,
    );
    const daily = await db.query<{ day: string; requests: string; errors: string }>(
      `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day, COUNT(*) AS requests, COUNT(*) FILTER (WHERE status >= 400) AS errors
       FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1) GROUP BY 1 ORDER BY 1`,
      p,
    );
    const endpoints = await db.query<Record<string, string | null>>(
      `SELECT method, regexp_replace(path, '/[0-9a-f-]{36}', '/:id', 'g') AS path, COUNT(*) AS requests,
         COUNT(*) FILTER (WHERE status >= 400) AS errors, PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY ms) AS p95
       FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1) GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 25`,
      p,
    );
    const errors = await db.query<{ error_code: string; status: string; n: string }>(
      `SELECT error_code, status::text, COUNT(*) AS n FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1) AND error_code IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 15`,
      p,
    );
    const tenants = await db.query<Record<string, string | null>>(
      `SELECT t.id, t.name, COUNT(l.id) AS requests, COUNT(l.id) FILTER (WHERE l.status >= 400) AS errors, COUNT(l.id) FILTER (WHERE l.livemode) AS live,
         MAX(l.created_at) AS last_call, MODE() WITHIN GROUP (ORDER BY l.sdk) AS sdk,
         (SELECT COUNT(*) FROM api_keys k WHERE k.tenant_id=t.id AND k.revoked_at IS NULL) AS keys,
         (SELECT COUNT(*) FROM webhook_deliveries w WHERE w.tenant_id=t.id AND w.status='FAILED' AND w.created_at > NOW() - make_interval(days => $1)) AS webhook_failed,
         (SELECT COUNT(*) FROM webhook_deliveries w WHERE w.tenant_id=t.id AND w.status='DELIVERED' AND w.created_at > NOW() - make_interval(days => $1)) AS webhook_ok
       FROM tenants t LEFT JOIN api_request_log l ON l.tenant_id=t.id AND l.created_at > NOW() - make_interval(days => $1)
       GROUP BY t.id, t.name ORDER BY 3 DESC, t.name LIMIT 100`,
      p,
    );
    const sdks = await db.query<{ sdk: string | null; n: string }>(
      `SELECT sdk, COUNT(*) AS n FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1) GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
      p,
    );
    const num = (v: string | null | undefined) => (v == null ? null : Math.round(Number(v)));
    return c.json({
      days,
      totals: { requests: num(totals.requests), serverErrors: num(totals.server_errors), clientErrors: num(totals.client_errors), p50: num(totals.p50), p95: num(totals.p95), businesses: num(totals.businesses), live: num(totals.live) },
      daily: daily.map((d) => ({ day: d.day, requests: Number(d.requests), errors: Number(d.errors) })),
      endpoints: endpoints.map((e) => ({ method: e.method, path: e.path, requests: num(e.requests), errors: num(e.errors), p95: num(e.p95) })),
      errors: errors.map((e) => ({ code: e.error_code, status: Number(e.status), n: Number(e.n) })),
      tenants: tenants.map((r) => ({ id: r.id, name: r.name, requests: num(r.requests), errors: num(r.errors), live: num(r.live), lastCall: r.last_call, sdk: r.sdk, keys: num(r.keys), webhookFailed: num(r.webhook_failed), webhookOk: num(r.webhook_ok) })),
      sdks: sdks.map((s) => ({ sdk: s.sdk ?? 'other', n: Number(s.n) })),
    });
  });

  /* ------------------------------------------------------- analytics */

  app.get('/analytics', async (c) => c.json(await analytics(db, Math.min(90, Math.max(7, Number(c.req.query('days') ?? 30) || 30)))));

  /* --------------------------------------------- NoosAI baseline model */

  app.get('/ai/baseline', async (c) => {
    const models = await db.query(`SELECT id, version, algorithm, metrics, training, active, trained_by, trained_at FROM ai_baseline_models ORDER BY trained_at DESC LIMIT 10`);
    const [use] = await db.query<{ tenants: string; sessions: string }>(
      `SELECT COUNT(DISTINCT tenant_id) AS tenants, COUNT(*) AS sessions FROM tx_features WHERE scores->'champion'->>'baseline' = 'true' AND created_at > NOW() - interval '7 days'`,
    );
    return c.json({ models, available: (await baselineDataset(db)).length, usage7d: { businesses: Number(use.tenants), payments: Number(use.sessions) }, canEdit: c.get('user').role === 'PLATFORM_ADMIN' });
  });

  app.post('/ai/baseline/train', async (c) => {
    const actor = admin(c.get('user'));
    const r = await trainBaseline(db, actor);
    if (!r.trained) throw new ApiError(400, 'baseline_data', r.reason);
    return c.json(r, 201);
  });

  /* ------------------------------------------------- staff assistant */

  const busy = new Set<string>();
  app.get('/assistant/status', async (c) => {
    const settings = await platformSettings(db);
    const p = await platformAi(db);
    return c.json({
      enabled: Boolean(p) && settings.staffAssistant,
      mode: 'platform',
      model: p?.model ?? null,
      usedToday: await staffChatsToday(db),
      cap: settings.staffAssistantDailyCap,
      canConfigure: c.get('user').role === 'PLATFORM_ADMIN',
    });
  });

  /** A platform admin agrees to the staff assistant's proposal. */
  app.post('/assistant/actions/:id/confirm', async (c) => {
    if (!isUuidish(c.req.param('id'))) throw notFound('Proposal not found.');
    return c.json(await staffConfirm(db, c.get('user'), c.req.param('id'), (patch, by) => setPlatformSettings(db, patch, by)));
  });
  app.post('/assistant/actions/:id/cancel', async (c) => {
    if (!isUuidish(c.req.param('id'))) throw notFound('Proposal not found.');
    return c.json(await staffCancel(db, c.get('user'), c.req.param('id')));
  });

  app.post('/assistant/chat', async (c) => {
    const u = c.get('user');
    const input = parse(ChatInput, await readJson(c));
    const settings = await platformSettings(db);
    const p = await platformAi(db);
    if (!p || !settings.staffAssistant) throw new ApiError(409, 'ai_off', 'Add an AI provider in Settings to use the assistant.');
    if ((await staffChatsToday(db)) >= settings.staffAssistantDailyCap) throw new ApiError(429, 'ai_cap', 'The daily limit for staff AI questions is reached.');
    if (busy.has(u.id)) throw new ApiError(429, 'ai_busy', 'Wait for the current answer to finish.');
    const t: AiTarget = { mode: 'platform', baseURL: p.baseURL, apiKey: p.apiKey, model: p.model, dailyCap: settings.staffAssistantDailyCap };
    const locale = c.req.header('x-ng-locale') === 'en' ? 'en' : 'vi';
    busy.add(u.id);
    return streamSSE(c, async (stream) => {
      const abort = new AbortController();
      stream.onAbort(() => abort.abort());
      const send = (e: object) => stream.writeSSE({ event: 'msg', data: JSON.stringify(e) });
      let result: { tools: string[]; usage: { input: number; output: number } } = { tools: [], usage: { input: 0, output: 0 } };
      let error: string | null = null;
      let logged = false;
      try {
        result = await staffChat(db, u, t, input, locale, send, abort.signal);
        await logStaffChat(db, u, { ...result, model: t.model }).catch(() => undefined);
        logged = true;
        await send({ type: 'done', tools: result.tools });
      } catch (err) {
        error = abort.signal.aborted ? 'aborted' : safeError(err, t.apiKey);
        if (!abort.signal.aborted) {
          console.warn('[staff-assistant]', error);
          await send({ type: 'error', message: locale === 'vi' ? 'Trợ lý AI chưa trả lời được. Thử lại sau giây lát.' : 'The assistant could not answer. Try again in a moment.' }).catch(() => undefined);
        }
      } finally {
        busy.delete(u.id);
        if (!logged) await logStaffChat(db, u, { ...result, error, model: t.model }).catch(() => undefined);
      }
    });
  });

  return app;
}
