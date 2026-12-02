import { Hono } from 'hono';
import { z } from 'zod';
import { API, endpointFor, WEBHOOK_EVENTS } from '../api-spec';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { limiter } from '../lib/clientIp';
import { uuid } from '../lib/crypto';
import { ApiError, badRequest, notFound, parse, readJson } from '../lib/http';
import { audit } from '../services/audit';
import { SANDBOX } from '../services/sandbox';
import { issueApiKey } from '../services/tenants';
import { dispatchWebhooks, enqueueWebhook } from '../services/webhooks';
import { v1Routes } from './v1';
import { errorResponse } from '../lib/http';

/* Developers section of the dashboard: API reference, API explorer (test
   mode, real requests), webhook inspector with replay and test events, the
   setup checklist and hosted checkout pages. */

type Vars = { Variables: { user: ConsoleUser } };

const EXPLORER_TTL_MS = 10 * 60_000;
const explorerKeys = new Map<string, { key: string; id: string; until: number }>();
const explorerLimit = limiter(30, 60_000);

export function developerRoutes(db: Db) {
  const app = new Hono<Vars>();
  // Mounted like the real app so logs and route shapes read /v1/….
  // Same error mapping as the public API, so the explorer shows the real 4xx (not a 500).
  const v1 = new Hono().route('/v1', v1Routes(db));
  v1.onError((err, c) => errorResponse(err, c));
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));

  app.get('/spec', async (c) => {
    await ctx(c);
    return c.json({ api: API, events: WEBHOOK_EVENTS, sandbox: SANDBOX });
  });

  /** Runs a real /v1 request in TEST mode with a short-lived key that never leaves the server. */
  app.post('/explorer', async (c) => {
    const t = await ctx(c);
    t.require('developers.use');
    if (t.livemode) throw new ApiError(400, 'test_mode_only', 'The API explorer works in test mode only. Switch the dashboard to Test.');
    const body = parse(
      z.object({
        method: z.enum(['GET', 'POST']),
        path: z.string().regex(/^\/v1\/[A-Za-z0-9/_:.%-]+(\?[A-Za-z0-9=&_.%-]*)?$/).max(300),
        body: z.record(z.string(), z.unknown()).optional(),
      }),
      await readJson(c),
    );
    const [pathOnly] = body.path.split('?');
    const ep = endpointFor(body.method, pathOnly);
    if (!ep || !ep.explorer) throw badRequest('This endpoint cannot be called from the explorer (browser-only or unknown).');
    const userKey = `${t.user.id}:${t.tenant.id}`;
    if (explorerLimit.blocked(userKey)) throw new ApiError(429, 'rate_limited', 'At most 30 explorer calls per minute.');
    explorerLimit.hit(userKey);

    let k = explorerKeys.get(userKey);
    if (!k || k.until < Date.now() + 30_000) {
      const issued = await db.tx(async (q) => {
        const out = await issueApiKey(q, t.actor, t.tenant.id, 'API explorer (10 min)', undefined, false);
        await q.query(`UPDATE api_keys SET expires_at = NOW() + interval '10 minutes' WHERE id=$1`, [out.id]);
        return out;
      });
      k = { key: issued.key, id: issued.id, until: Date.now() + EXPLORER_TTL_MS };
      explorerKeys.set(userKey, k);
    }
    const started = Date.now();
    const res = await v1.request(body.path, {
      method: body.method,
      headers: {
        authorization: `Bearer ${k.key}`,
        'content-type': 'application/json',
        'user-agent': 'noosguard-explorer/1.0',
        ...(body.method === 'POST' ? { 'idempotency-key': uuid() } : {}),
      },
      body: body.method === 'POST' ? JSON.stringify(body.body ?? {}) : undefined,
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text || null;
    }
    await audit(db, t.actor, 'developers.explorer', { tenantId: t.tenant.id, target: `${body.method} ${ep.path}`, detail: { status: res.status } });
    return c.json({
      status: res.status,
      ms: Date.now() - started,
      headers: { 'noosguard-mode': res.headers.get('noosguard-mode'), 'content-type': res.headers.get('content-type') },
      body: json,
      keyPrefix: k.key.slice(0, 13),
    });
  });

  /* ------------------------------------------------------- webhooks */

  app.get('/webhooks/:id', async (c) => {
    const t = await ctx(c);
    const [d] = await db.query(
      `SELECT id, event, status, attempts, last_status_code, last_error, duration_ms, created_at, delivered_at, payload, last_signature, last_response, replay_of
       FROM webhook_deliveries WHERE id=$1 AND tenant_id=$2 AND livemode=$3`,
      [c.req.param('id'), t.tenant.id, t.livemode],
    );
    if (!d) throw notFound('Delivery not found.');
    return c.json({ delivery: d });
  });

  /** Sends the same event again (same event id, so the shop can de-duplicate), freshly signed. */
  app.post('/webhooks/:id/replay', async (c) => {
    const t = await ctx(c);
    t.require('webhooks.manage');
    const [d] = await db.query<{ id: string; event: string; payload: Record<string, unknown> }>(
      `SELECT id, event, payload FROM webhook_deliveries WHERE id=$1 AND tenant_id=$2 AND livemode=$3`,
      [c.req.param('id'), t.tenant.id, t.livemode],
    );
    if (!d) throw notFound('Delivery not found.');
    const id = uuid();
    await db.query(`INSERT INTO webhook_deliveries (id, tenant_id, event, payload, livemode, replay_of) VALUES ($1,$2,$3,$4,$5,$6)`, [
      id,
      t.tenant.id,
      d.event,
      JSON.stringify(d.payload),
      t.livemode,
      d.id,
    ]);
    await audit(db, t.actor, 'webhook.replayed', { tenantId: t.tenant.id, target: d.id });
    await dispatchWebhooks(db);
    return c.json({ id });
  });

  /** A sample event of any type, marked test: true, to exercise the shop's handler. */
  app.post('/webhooks/test', async (c) => {
    const t = await ctx(c);
    t.require('webhooks.manage');
    const body = parse(z.object({ event: z.enum(WEBHOOK_EVENTS.map((e) => e.event) as [string, ...string[]]) }), await readJson(c));
    const sample = WEBHOOK_EVENTS.find((e) => e.event === body.event)!;
    const id = await enqueueWebhook(db, t.tenant, sample.event, { ...sample.data, test: true });
    await dispatchWebhooks(db);
    return c.json({ id });
  });

  /* -------------------------------------------------- hosted pages */

  app.get('/pages', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT p.id, p.status, p.created_at, p.finished_at, p.expires_at, s.order_ref, s.amount_cents, s.currency, s.verdict, s.review_status
       FROM checkout_pages p JOIN tx_sessions s ON s.id=p.session_id
       WHERE p.tenant_id=$1 AND p.livemode=$2 ORDER BY p.created_at DESC LIMIT 50`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ pages: rows });
  });

  /* ------------------------------------------------- setup checklist */

  /** One checklist, from real data, for the current mode, plus the go-live view. */
  app.get('/setup', async (c) => {
    const t = await ctx(c);
    const facts = async (live: boolean) => {
      const [r] = await db.query<{
        keys: string;
        origins: number;
        webhook: boolean;
        secret: boolean;
        delivered: string | null;
        api7d: string;
        browser: string | null;
        signed7d: string;
        connector: string | null;
        connector_event: string | null;
        channels: string;
        protection: boolean;
        check_at: string | null;
        check_results: Array<{ key: string; state: string }> | null;
      }>(
        `SELECT
           (SELECT COUNT(*) FROM api_keys WHERE tenant_id=$1 AND livemode=$2 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > NOW()) AND label NOT LIKE 'API explorer%') AS keys,
           COALESCE(array_length(t.allowed_origins, 1), 0) AS origins,
           (t.webhook_url IS NOT NULL) AS webhook,
           (t.webhook_secret_enc IS NOT NULL) AS secret,
           (SELECT MAX(delivered_at) FROM webhook_deliveries WHERE tenant_id=$1 AND livemode=$2 AND status='DELIVERED') AS delivered,
           (SELECT COUNT(*) FROM api_request_log WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '7 days') AS api7d,
           (SELECT MAX(last_seen) FROM shield_scripts WHERE tenant_id=$1 AND livemode=$2) AS browser,
           (SELECT COUNT(*) FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND approval_method IS NOT NULL AND created_at > NOW() - interval '7 days' AND order_ref NOT LIKE 'LAB-%') AS signed7d,
           (SELECT provider FROM payment_connectors WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 1) AS connector,
           (SELECT MAX(last_event_at) FROM payment_connectors WHERE tenant_id=$1 AND livemode=$2) AS connector_event,
           (SELECT COUNT(*) FROM notification_channels WHERE tenant_id=$1 AND enabled) AS channels,
           EXISTS (SELECT 1 FROM tenant_protection WHERE tenant_id=$1 AND livemode=$2) AS protection,
           (SELECT created_at FROM integration_checks WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 1) AS check_at,
           (SELECT results FROM integration_checks WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 1) AS check_results
         FROM tenants t WHERE t.id=$1`,
        [t.tenant.id, live],
      );
      const checkItems = Array.isArray(r.check_results) ? r.check_results : ((r.check_results as unknown as { items?: Array<{ state: string }> })?.items ?? []);
      const checkOk = Boolean(r.check_at) && checkItems.length > 0 && !checkItems.some((i) => i.state === 'fail');
      const state = (ok: boolean, partial = false) => (ok ? 'done' : partial ? 'partial' : 'todo');
      return [
        { key: 'keys', state: state(Number(r.keys) > 0), detail: { keys: Number(r.keys) }, to: '/admin/integrations' },
        { key: 'origins', state: state(r.origins > 0), detail: { origins: r.origins }, to: '/admin/settings' },
        { key: 'server', state: state(Number(r.api7d) > 0), detail: { requests7d: Number(r.api7d) }, to: '/admin/developers?tab=explorer' },
        { key: 'browser', state: state(Boolean(r.browser) || Number(r.signed7d) > 0, false), detail: { lastSeen: r.browser, signed7d: Number(r.signed7d) }, to: '/admin/integrate' },
        { key: 'webhook', state: state(r.webhook && r.secret && Boolean(r.delivered), r.webhook || r.secret), detail: { url: r.webhook, secret: r.secret, lastDelivered: r.delivered }, to: '/admin/developers?tab=webhooks' },
        { key: 'connector', state: state(Boolean(r.connector) && Boolean(r.connector_event), Boolean(r.connector)), detail: { provider: r.connector, lastEvent: r.connector_event }, to: '/admin/settings' },
        { key: 'notifications', state: state(Number(r.channels) > 0), detail: { channels: Number(r.channels) }, to: '/admin/settings' },
        { key: 'protection', state: state(r.protection), detail: {}, to: '/admin/settings' },
        { key: 'check', state: state(checkOk, Boolean(r.check_at)), detail: { at: r.check_at }, to: '/admin/integrate' },
      ];
    };
    return c.json({ mode: t.livemode ? 'live' : 'test', items: await facts(t.livemode), live: t.livemode ? null : await facts(true) });
  });

  return app;
}
