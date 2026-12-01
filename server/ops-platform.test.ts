import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { platformAi } from './services/aiProvider';
import { runStaffTool } from './services/staffAssistant';

/* Admin site: platform settings, AI providers (import the environment's key,
   add, default, change), usage, the cross-merchant network, API usage and the
   staff assistant — with a local fake Anthropic-compatible gateway. */

const GOOD = 'sk-test-platform-0123456789';
const OTHER = 'sk-test-platform-second-987654';
let gateway: http.Server;
let gw = '';
const bodies: Array<Record<string, unknown>> = [];
let db: Db;
let app: ReturnType<typeof buildApp>;
const cookie: Record<string, string> = {};
let tenantId = '';

const call = (who: string, path: string, method = 'GET', body?: unknown) =>
  app.request(`/api${path}`, { method, headers: { cookie: cookie[who], 'content-type': 'application/json', 'x-noosguard-console': '1', 'x-ng-locale': 'vi' }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeAll(async () => {
  gateway = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const key = String(req.headers.authorization ?? '').replace(/^Bearer /, '') || String(req.headers['x-api-key'] ?? '');
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      bodies.push(body);
      if (req.url?.startsWith('/service-status')) {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify({ providers: { claude: { level: 'ok', upstream: { description: 'All good' } } } }));
      }
      if (key !== GOOD && key !== OTHER) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid key' } }));
      }
      if (req.url?.startsWith('/api/key-info/history')) {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify({ usage_history: [{ created_at: '2026-11-30 06:33:34', model: 'gw/opus', input_tokens: 10, output_tokens: 5, total_tokens: 15, cache_read: 0, duration_ms: 900, status_code: 200 }], usage_history_pagination: { page: 1, limit: 30, total: 1, total_pages: 1 } }));
      }
      if (req.url?.startsWith('/api/key-info')) {
        res.setHeader('content-type', 'application/json');
        const out = key === OTHER;
        return res.end(JSON.stringify({ name: 'k', provider: 'claude', tokens_total: 1000, tokens_used: out ? 1000 : 100, tokens_remaining: out ? 0 : 900, rate_limit_per_min: 40, expires_at: '2026-12-30T00:00:00Z', is_active: true, is_expired: false, is_exhausted: out, maintenance: false }));
      }
      if (req.url?.startsWith('/v1/models')) {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify({ data: [{ type: 'model', id: 'gw/opus', display_name: 'Opus', created_at: '2026-01-01T00:00:00Z' }], has_more: false, first_id: null, last_id: null }));
      }
      if (!body.stream) {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: 'OK' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
      }
      const msgs = (body.messages ?? []) as Array<{ content: unknown }>;
      const hadTool = msgs.some((m) => Array.isArray(m.content) && (m.content as Array<{ type: string }>).some((b) => b.type === 'tool_result'));
      const ev = (e: string, d: object) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write(ev('message_start', { type: 'message_start', message: { id: 'x', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5, output_tokens: 0 } } }));
      if (!hadTool) {
        res.write(ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 't1', name: 'tenant_tool', input: {} } }));
        res.write(ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"business":"Amazoo","tool":"business_overview","input":{"days":30}}' } }));
        res.write(ev('content_block_stop', { type: 'content_block_stop', index: 0 }));
        res.write(ev('message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 3 } }));
      } else {
        res.write(ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }));
        res.write(ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Amazoo ổn.' } }));
        res.write(ev('content_block_stop', { type: 'content_block_stop', index: 0 }));
        res.write(ev('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 3 } }));
      }
      res.write(ev('message_stop', { type: 'message_stop' }));
      res.end();
    });
  });
  await new Promise<void>((r) => gateway.listen(0, '127.0.0.1', r));
  gw = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_API_KEY = GOOD;
  process.env.ANTHROPIC_BASE_URL = gw;
  process.env.NG_AI_MODEL = 'gw/env-model';

  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  for (const [who, email] of [['admin', 'admin@noosguard.local'], ['analyst', 'analyst@noosguard.local'], ['owner', 'owner@amazoo.local']]) {
    const r = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'NoosGuard!2026-demo' }) });
    cookie[who] = r.headers.get('set-cookie')!.split(';')[0];
  }
});

afterAll(() => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_BASE_URL;
  delete process.env.NG_AI_MODEL;
  return new Promise<void>((r) => gateway.close(() => r()));
});

describe('platform settings', () => {
  it('staff read; only platform admins change; businesses cannot reach it', async () => {
    expect((await call('owner', '/ops/settings')).status).toBe(403);
    const r = await (await call('analyst', '/ops/settings')).json();
    expect(r.settings.signupsOpen).toBe(true);
    expect(r.canEdit).toBe(false);
    expect((await call('analyst', '/ops/settings', 'PATCH', { signupsOpen: false })).status).toBe(403);
    expect((await call('admin', '/ops/settings', 'PATCH', { unknownKey: 1 })).status).toBe(400);
    const p = await call('admin', '/ops/settings', 'PATCH', { dashboardNotice: 'Bảo trì 22:00', maxBusinessesPerOwner: 3 });
    expect((await p.json()).settings).toMatchObject({ dashboardNotice: 'Bảo trì 22:00', maxBusinessesPerOwner: 3 });
    expect((await (await call('owner', '/auth/me')).json()).notice).toBe('Bảo trì 22:00');
    // Closing sign-ups is enforced.
    await call('admin', '/ops/settings', 'PATCH', { signupsOpen: false });
    const s = await app.request('/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Closed', email: 'closed@x.test', password: 'Closed-pass-2026' }) });
    expect(s.status).toBe(403);
    await call('admin', '/ops/settings', 'PATCH', { signupsOpen: true, dashboardNotice: '' });
  });
});

describe('AI providers', () => {
  it('imports the environment key, adds another, switches the default, never returns keys', async () => {
    const list0 = await (await call('admin', '/ops/ai/providers')).json();
    expect(list0).toMatchObject({ env: { available: true, imported: false, model: 'gw/env-model' }, active: 'env', providers: [] });
    expect((await call('analyst', '/ops/ai/providers/import-env', 'POST')).status).toBe(403);

    const imp = await call('admin', '/ops/ai/providers/import-env', 'POST');
    expect(imp.status).toBe(201);
    const text = await imp.text();
    expect(text).not.toContain(GOOD);
    const first = JSON.parse(text).provider as { id: string; is_default: boolean; source: string };
    expect(first).toMatchObject({ is_default: true, source: 'env' });
    expect((await (await call('admin', '/ops/ai/providers/import-env', 'POST')).json()).imported).toBe(false);

    expect((await call('admin', '/ops/ai/providers', 'POST', { name: 'Bad', baseUrl: gw, apiKey: 'sk-wrong-key-123456', model: 'gw/opus' })).status).toBe(400);
    const models = await (await call('admin', '/ops/ai/models', 'POST', { baseUrl: gw, apiKey: OTHER })).json();
    expect(models.models[0].id).toBe('gw/opus');
    const add = await call('admin', '/ops/ai/providers', 'POST', { name: 'Second', baseUrl: `${gw}/v1`, apiKey: OTHER, model: 'gw/opus', makeDefault: true });
    expect(add.status).toBe(201);
    const second = (await add.json()).provider as { id: string; is_default: boolean; key_hint: string };
    expect(second.is_default).toBe(true);
    expect((await platformAi(db))?.model).toBe('gw/opus');

    // Removing the default needs another default first; turning it off too.
    expect((await call('admin', `/ops/ai/providers/${second.id}`, 'DELETE')).status).toBe(400);
    expect((await call('admin', `/ops/ai/providers/${second.id}`, 'PATCH', { enabled: false })).status).toBe(400);
    // New address without the key is refused (it would send the old key elsewhere).
    expect((await call('admin', `/ops/ai/providers/${second.id}`, 'PATCH', { baseUrl: 'http://127.0.0.2:9' })).status).toBe(400);
    expect((await call('admin', `/ops/ai/providers/${first.id}/default`, 'POST')).status).toBe(200);
    expect((await platformAi(db))?.model).toBe('gw/env-model');
    expect((await (await call('admin', `/ops/ai/providers/${second.id}/test`, 'POST')).json()).ok).toBe(true);

    // Businesses choosing NoosGuard's Claude get the default provider; staff can switch that offer off.
    const put = await call('owner', `/settings/ai?tenant=${tenantId}&mode=test`, 'PUT', { mode: 'platform' });
    expect(put.status).toBe(200);
    await call('admin', '/ops/settings', 'PATCH', { platformAiForBusinesses: false });
    expect((await (await call('owner', `/settings/ai?tenant=${tenantId}&mode=test`)).json()).ai.platformAvailable).toBe(false);
    await call('admin', '/ops/settings', 'PATCH', { platformAiForBusinesses: true });

    const usage = await (await call('analyst', '/ops/ai/usage?days=7')).json();
    expect(usage.modes.platform).toBeGreaterThanOrEqual(1);
  });

  it('quota: read from the gateway, history listed, and failover skips an exhausted default', async () => {
    const list = await (await call('admin', '/ops/ai/providers')).json();
    const env = list.providers.find((p: { source: string }) => p.source === 'env');
    const second = list.providers.find((p: { name: string }) => p.name === 'Second');
    expect(env.quota).toMatchObject({ supported: true, tokensRemaining: 900, rateLimitPerMin: 40, service: { level: 'ok' } });
    const h = await (await call('analyst', `/ops/ai/providers/${env.id}/history`)).json();
    expect(h.rows[0]).toMatchObject({ model: 'gw/opus', input: 10 });
    // Make the exhausted key the default: failover serves from the other one.
    await call('admin', `/ops/ai/providers/${second.id}/default`, 'POST');
    await call('admin', `/ops/ai/providers/${second.id}/quota`, 'POST');
    expect((await platformAi(db))?.model).toBe('gw/env-model');
    const l2 = await (await call('admin', '/ops/ai/providers')).json();
    expect(l2.serving).toBe(env.id);
    expect(l2.skipped).toContain(second.id);
    await call('admin', '/ops/settings', 'PATCH', { aiFailover: false });
    expect((await platformAi(db))?.model).toBe('gw/opus');
    await call('admin', '/ops/settings', 'PATCH', { aiFailover: true });
    await call('admin', `/ops/ai/providers/${env.id}/default`, 'POST');
  });

  it('the staff assistant streams an answer after reading a business through tenant_tool', async () => {
    bodies.length = 0;
    const r = await call('analyst', '/ops/assistant/chat', 'POST', { messages: [{ role: 'user', content: 'Amazoo thế nào?' }] });
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(text).toContain('tenant_tool');
    expect(text).toContain('Amazoo ổn.');
    const second = JSON.stringify(bodies.at(-1));
    expect(second).toContain('tool_result');
    expect(second).not.toContain('owner@amazoo.local');
    const [log] = await db.query<{ tools: string[] }>(`SELECT tools FROM ai_staff_chat_log ORDER BY created_at DESC LIMIT 1`);
    expect(log.tools).toEqual(['tenant_tool']);
    expect((await call('owner', '/ops/assistant/chat', 'POST', { messages: [{ role: 'user', content: 'x' }] })).status).toBe(403);
  });

  it('every staff tool runs on real tables', async () => {
    for (const [name, input] of [
      ['platform_overview', {}],
      ['list_businesses', { sort: 'risk' }],
      ['list_businesses', { sort: 'errors' }],
      ['business_detail', { business: 'Amazoo' }],
      ['tenant_tool', { business: tenantId, tool: 'simulate_protection', input: { threshold: 0.6 } }],
      ['cross_merchant', {}],
      ['api_health', {}],
      ['system_health', {}],
      ['inquiries', {}],
    ] as const) {
      const out = (await runStaffTool(db, name, input, { canRead: true, locale: 'vi' })) as Record<string, unknown>;
      expect(out.error, name).toBeUndefined();
    }
  });
});

describe('analytics', () => {
  it('counts page views without cookies (bots and bad input ignored) and reports series with previous period', async () => {
    const pv = (body: unknown, ua = 'Mozilla/5.0 Chrome/130', ip = '198.51.100.9') =>
      app.request('/api/public/pv', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': ua, 'x-forwarded-for': ip }, body: JSON.stringify(body) });
    expect((await pv({ area: 'site', path: '/products' })).status).toBe(204);
    await pv({ area: 'site', path: '/products?utm=x' });
    await pv({ area: 'dash', path: '/admin/sessions/3f2a6b1c-1111-4222-8333-444455556666' });
    await pv({ area: 'site', path: '/' }, 'Googlebot/2.1');
    await pv({ area: 'evil', path: '/x' });
    await pv({ area: 'site', path: 'https://evil.example' });
    const rows = await db.query<{ area: string; path: string; views: number }>(`SELECT area, path, views FROM page_views ORDER BY area, path`);
    expect(rows).toEqual([
      { area: 'dash', path: '/admin/sessions/:id', views: 1 },
      { area: 'site', path: '/products', views: 2 },
    ]);
    const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM page_visitors`);
    expect(Number(n)).toBe(2);
    expect(JSON.stringify(await db.query(`SELECT * FROM page_visitors`))).not.toContain('198.51.100.9');
    expect((await call('owner', '/ops/analytics')).status).toBe(403);
    const a = await (await call('analyst', '/ops/analytics?days=7')).json();
    expect(a.series.traffic).toHaveLength(7);
    expect(a.kpis.views.value).toBe(3);
    expect(a.topPages[0]).toMatchObject({ area: 'site', path: '/products', views: 2 });
  });
});

describe('network and API usage', () => {
  it('cross-merchant identifiers are hashed; API usage has totals and per-business rows', async () => {
    const nr = await call('analyst', '/ops/network?days=30');
    const n = await nr.json();
    expect(Array.isArray(n.shared)).toBe(true);
    for (const s of n.shared) expect(s.id).toMatch(/^[CD]-[0-9a-f]{10}$/);
    expect(Array.isArray(n.businesses)).toBe(true);
    const u = await (await call('analyst', '/ops/api-usage?days=7')).json();
    expect(u.totals).toHaveProperty('requests');
    expect(u.tenants.length).toBeGreaterThan(0);
  });
});
