import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { runTool } from './services/assistant';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';

/* The dashboard assistant: a fake Anthropic-compatible gateway streams a tool
   call, then an answer. Checks the tool loop, streaming to the browser,
   scoping, the absence of identities, and the content-free usage log. */

const KEY = 'sk-test-assistant-0123456789';
const requests: Array<Record<string, unknown>> = [];
let gateway: http.Server;
let gatewayUrl = '';
let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let cookie = '';
let tenantId = '';
const customerRef = `c:hidden-${crypto.randomUUID()}`;

const sse = (res: http.ServerResponse, events: Array<[string, object]>) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const [event, data] of events) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  res.end();
};
const start = (model: string) => ['message_start', { type: 'message_start', message: { id: 'msg_x', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } }] as [string, object];

const call = (method: string, path: string, body?: unknown) =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=test`, {
    method,
    headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1', 'x-ng-locale': 'vi' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  gateway = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      requests.push(body);
      const msgs = (body.messages ?? []) as Array<{ role: string; content: unknown }>;
      const model = String(body.model);
      if (!body.stream) {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: 'OK' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
      }
      const hadTool = msgs.some((m) => Array.isArray(m.content) && (m.content as Array<{ type: string }>).some((b) => b.type === 'tool_result'));
      if (!hadTool) {
        return sse(res, [
          start(model),
          ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'toolu_1', name: 'list_payments', input: {} } }],
          ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"filter":"recent","limit":5}' } }],
          ['content_block_stop', { type: 'content_block_stop', index: 0 }],
          ['message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 12 } }],
          ['message_stop', { type: 'message_stop' }],
        ]);
      }
      sse(res, [
        start(model),
        ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
        ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Có 1 giao dịch ' } }],
        ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'gần đây.' } }],
        ['content_block_stop', { type: 'content_block_stop', index: 0 }],
        ['message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 8 } }],
        ['message_stop', { type: 'message_stop' }],
      ]);
    });
  });
  await new Promise<void>((r) => gateway.listen(0, '127.0.0.1', r));
  gatewayUrl = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`;

  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  const viaApp: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : (input as Request).url);
    return app.request(url.pathname + url.search, init as RequestInit);
  };
  ng = new NoosGuard({ apiKey: DEV_API_KEY, baseUrl: 'https://ng.test', fetch: viaApp, maxRetries: 0 });
  const st = await ng.checkout.start({ orderRef: `AS-${crypto.randomUUID().slice(0, 8)}`, amountCents: 133700, currency: 'USD', customerRef, customerEmail: 'secret.shopper@example.com' });
  if (st.next !== 'deny') {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    await ng.devices.enroll(customerRef, publicKey.export({ format: 'jwk' }) as Record<string, unknown>);
    const sig = crypto.sign('sha256', Buffer.from(st.canonical.approve), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    await ng.checkout.complete(st.sessionId, 'approve', sig);
  }
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0];
});

afterAll(() => new Promise<void>((r) => gateway.close(() => r())));

describe('assistant', () => {
  it('is off until the business turns AI on, and says where', async () => {
    expect((await (await call('GET', '/assistant/status')).json()).enabled).toBe(false);
    const r = await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'Xin chào' }] });
    expect(r.status).toBe(409);
    expect((await r.json()).error.code).toBe('ai_off');
  });

  it('streams an answer after running a read-only tool; nothing identifying reaches the model; usage is logged without content', async () => {
    const put = await call('PUT', '/settings/ai', { mode: 'own', baseUrl: gatewayUrl, apiKey: KEY, model: 'gw/model-x', dailyCap: 3 });
    expect(put.status).toBe(200);
    expect((await (await call('GET', '/assistant/status')).json()).enabled).toBe(true);
    requests.length = 0;
    const r = await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'Gần đây có giao dịch nào?' }], page: '/admin/transactions' });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/event-stream');
    const events = (await r.text())
      .split('\n\n')
      .map((c) => c.split('\n').find((l) => l.startsWith('data:'))?.slice(5).trim())
      .filter(Boolean)
      .map((d) => JSON.parse(d!));
    expect(events.find((e) => e.type === 'tool')).toMatchObject({ name: 'list_payments' });
    expect(events.filter((e) => e.type === 'text').map((e) => e.text).join('')).toBe('Có 1 giao dịch gần đây.');
    expect(events.at(-1)).toMatchObject({ type: 'done', tools: ['list_payments'] });

    expect(requests).toHaveLength(2);
    const second = JSON.stringify(requests[1]);
    expect(second).toContain('tool_result');
    expect(second).toContain('133700');
    expect(second).not.toContain(customerRef);
    expect(second).not.toContain('secret.shopper');
    expect(String((requests[0] as { system: string }).system)).toContain('Amazoo');

    const [log] = await db.query<Record<string, unknown>>(`SELECT * FROM ai_chat_log WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 1`, [tenantId]);
    expect(log).toMatchObject({ model: 'gw/model-x', tools: ['list_payments'], error: null });
    expect(JSON.stringify(log)).not.toContain('Gần đây');
  });

  it('enforces the daily cap and validates input', async () => {
    expect((await call('POST', '/assistant/chat', { messages: [{ role: 'assistant', content: 'x' }] })).status).toBe(400);
    await (await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'a' }] })).text();
    await (await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'b' }] })).text();
    const r = await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'c' }] });
    expect(r.status).toBe(429);
    expect((await r.json()).error.code).toBe('ai_cap');
  });
});

describe('per-person limit', () => {
  it('a person gets at most the daily number of questions (platform setting)', async () => {
    const { setPlatformSettings } = await import('./services/platformSettings');
    await db.query(`DELETE FROM ai_chat_log`);
    await setPlatformSettings(db, { assistantPerUserDaily: 1 }, 'test');
    await db.query(`UPDATE tenant_ai_settings SET daily_cap=100`);
    const ok = await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'a' }] });
    expect(ok.status).toBe(200);
    await ok.text();
    const r = await call('POST', '/assistant/chat', { messages: [{ role: 'user', content: 'b' }] });
    expect(r.status).toBe(429);
    expect((await r.json()).error.code).toBe('ai_user_cap');
    const st = await (await call('GET', '/assistant/status')).json();
    expect(st).toMatchObject({ userUsed: 1, userCap: 1 });
    await setPlatformSettings(db, { assistantPerUserDaily: 20 }, 'test');
  });
});

describe('assistant tools', () => {
  const scope = () => ({ id: tenantId, livemode: false });

  it('query, timeline, behaviour and integration tools run on real tables', async () => {
    const found = (await runTool(db, scope(), true, 'search_transactions', { minAmount: 100000, reason: '', limit: 5 })) as { total: number; payments: Array<{ id: string }> };
    expect(found.total).toBeGreaterThanOrEqual(1);
    const id = found.payments[0].id;
    const tl = (await runTool(db, scope(), true, 'payment_timeline', { id: id.slice(0, 8) })) as { steps: Array<{ step: string }> };
    expect(tl.steps.map((x) => x.step)).toEqual(expect.arrayContaining(['session_created', 'decision']));
    const bp = (await runTool(db, scope(), true, 'behavior_profile', { id })) as { customer: Record<string, unknown> };
    expect(bp.customer).toHaveProperty('last_day');
    expect(JSON.stringify(bp)).not.toContain(customerRef);
    const g = (await runTool(db, scope(), true, 'integration_guide', { stack: 'node' })) as { install: string; webhook: string };
    expect(g.install).toContain('noosguard-node');
    const st = (await runTool(db, scope(), false, 'integration_status', {})) as { serverApi: Record<string, unknown> };
    expect(st.serverApi).toHaveProperty('active_keys');
    expect(await runTool(db, scope(), true, 'search_transactions', { from: "2026-01-01'; DROP TABLE x;--" })).toMatchObject({ error: expect.stringContaining('Invalid input') });
  });

  it('simulates a protection change without changing settings', async () => {
    const before = await db.query(`SELECT * FROM ai_playbooks WHERE tenant_id=$1`, [tenantId]);
    const out = (await runTool(db, scope(), true, 'simulate_protection', { threshold: 0.5, holdAboveMinorUnits: 100000, days: 30 })) as {
      payments: number; proposed: { flagged: number; threshold: number }; current: { flagged: number };
    };
    expect(out.payments).toBeGreaterThan(0);
    expect(out.proposed.threshold).toBe(0.5);
    // The 1 337,00 USD payment is above the proposed amount hold.
    expect(out.proposed.flagged).toBeGreaterThanOrEqual(1);
    expect(await db.query(`SELECT * FROM ai_playbooks WHERE tenant_id=$1`, [tenantId])).toEqual(before);
  });

  it('refuses payment data without sessions.read, bad input and unknown tools; finds payments by short id only in scope', async () => {
    expect(await runTool(db, scope(), false, 'list_payments', { filter: 'recent' })).toMatchObject({ error: expect.stringContaining('sessions.read') });
    expect(await runTool(db, scope(), true, 'list_payments', { filter: 'everything' })).toMatchObject({ error: expect.stringContaining('Invalid input') });
    expect(await runTool(db, scope(), true, 'drop_tables', {})).toMatchObject({ error: expect.stringContaining('Unknown tool') });
    const [s] = await db.query<{ id: string }>(`SELECT id FROM tx_sessions WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 1`, [tenantId]);
    const hit = (await runTool(db, scope(), true, 'explain_payment', { id: s.id.slice(0, 8) })) as { id: string };
    expect(hit.id).toBe(s.id);
    expect(JSON.stringify(hit)).not.toContain(customerRef);
    expect(await runTool(db, { id: crypto.randomUUID(), livemode: false }, true, 'explain_payment', { id: s.id })).toMatchObject({ error: expect.any(String) });
    const setup = (await runTool(db, scope(), false, 'get_setup', {})) as { protection: { threshold: number }; activeApiKeys: number };
    expect(setup.protection.threshold).toBeGreaterThan(0);
    expect(setup.activeApiKeys).toBeGreaterThan(0);
    const rings = (await runTool(db, scope(), true, 'fraud_rings', {})) as { clusters: number };
    expect(typeof rings.clusters).toBe('number');
  });
});

describe('proposed actions (agree before anything runs)', () => {
  const ctxFor = async (email: string, permissions: string[]) => {
    const [u] = await db.query<{ id: string; email: string }>(`SELECT id, email FROM users WHERE email=$1`, [email]);
    const [t] = await db.query<{ id: string; slug: string; name: string; pulse_config: unknown; webhook_url: string | null }>(`SELECT id, slug, name, pulse_config, webhook_url FROM tenants WHERE id=$1`, [tenantId]);
    const perms = new Set(permissions);
    return {
      user: { id: u.id, email: u.email, role: 'MERCHANT' },
      tenant: { ...t, livemode: false },
      memberRole: 'OWNER',
      customRole: null,
      permissions: perms,
      livemode: false,
      can: () => true,
      require: () => undefined,
      actor: { id: u.id, label: `${u.email} (OWNER)` },
    } as never;
  };
  const latest = async () => (await db.query<{ id: string; customer_ref: string }>(`SELECT id, customer_ref FROM tx_sessions WHERE tenant_id=$1 AND livemode=false AND customer_ref=$2 ORDER BY created_at DESC LIMIT 1`, [tenantId, customerRef]))[0];

  it('a proposal changes nothing; Agree runs it once with the person’s permissions and audits it', async () => {
    const { propose } = await import('./services/assistantActions');
    const s = await latest();
    expect(s).toBeTruthy();
    await db.query(`DELETE FROM tenant_lists WHERE tenant_id=$1 AND kind='customer' AND value=$2`, [tenantId, s.customer_ref]);
    const owner = await ctxFor('owner@amazoo.local', ['sessions.read', 'lists.manage']);
    const card = await propose(db, owner, { action: 'list_from_payment', payment: s.id.slice(0, 8), list: 'block', what: 'customer', reason: 'test' }, 'en');
    expect(card.title).toMatch(/customer/);
    expect(JSON.stringify(card)).not.toContain(customerRef);
    expect(await db.query(`SELECT 1 FROM tenant_lists WHERE tenant_id=$1 AND value=$2`, [tenantId, s.customer_ref])).toHaveLength(0);

    // Someone else cannot agree to it.
    const other = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'approver@amazoo.local', password: 'NoosGuard!2026-demo' }) });
    const otherCookie = other.headers.get('set-cookie')!.split(';')[0];
    const stolen = await app.request(`/api/assistant/actions/${card.id}/confirm?tenant=${tenantId}&mode=test`, { method: 'POST', headers: { cookie: otherCookie, 'x-noosguard-console': '1' } });
    expect(stolen.status).toBe(409);

    const ok = await call('POST', `/assistant/actions/${card.id}/confirm`);
    expect(ok.status).toBe(200);
    expect(await db.query(`SELECT 1 FROM tenant_lists WHERE tenant_id=$1 AND list='block' AND kind='customer' AND value=$2`, [tenantId, s.customer_ref])).toHaveLength(1);
    expect(await db.query(`SELECT 1 FROM audit_events WHERE action='assistant.action' AND target=$1`, [card.id])).toHaveLength(1);
    expect((await call('POST', `/assistant/actions/${card.id}/confirm`)).status).toBe(409);
    await db.query(`DELETE FROM tenant_lists WHERE tenant_id=$1 AND kind='customer' AND value=$2`, [tenantId, s.customer_ref]);
  });

  it('refuses proposals the person could not approve, bad input, and runs nothing after Cancel', async () => {
    const { propose } = await import('./services/assistantActions');
    const s = await latest();
    const viewer = await ctxFor('owner@amazoo.local', ['sessions.read']);
    await expect(propose(db, viewer, { action: 'set_protection', preset: 'cautious', reason: 'x' }, 'en')).rejects.toThrow(/protection.manage/);
    await expect(propose(db, viewer, { action: 'drop_everything', reason: 'x' }, 'en')).rejects.toThrow();
    const owner = await ctxFor('owner@amazoo.local', ['sessions.read', 'sessions.review', 'cases.work', 'protection.manage']);
    await expect(propose(db, owner, { action: 'review_payment', payment: s.id, decision: 'release', reason: 'x' }, 'en')).rejects.toThrow(/not held/);
    const before = await db.query(`SELECT preset FROM tenant_protection WHERE tenant_id=$1`, [tenantId]).catch(() => []);
    const card = await propose(db, owner, { action: 'set_protection', preset: 'cautious', reason: 'x' }, 'en');
    expect((await call('POST', `/assistant/actions/${card.id}/cancel`)).status).toBe(200);
    expect((await call('POST', `/assistant/actions/${card.id}/confirm`)).status).toBe(409);
    expect(await db.query(`SELECT preset FROM tenant_protection WHERE tenant_id=$1`, [tenantId]).catch(() => [])).toEqual(before);
    const opened = await propose(db, owner, { action: 'open_case', payment: s.id.slice(0, 8), assignee: 'me', reason: 'x' }, 'en');
    expect(opened.details.join(' ')).toContain('owner@amazoo.local');
    const r = await call('POST', `/assistant/actions/${opened.id}/confirm`);
    expect(r.status).toBe(200);
    const out = (await r.json()) as { link: string; caseId: string };
    expect(out.link).toMatch(/^\/admin\/cases\//);
    const [cs] = await db.query<{ assignee_id: string | null }>(`SELECT assignee_id FROM cases WHERE id=$1`, [out.caseId]);
    const [me] = await db.query<{ id: string }>(`SELECT id FROM users WHERE email='owner@amazoo.local'`);
    expect(cs.assignee_id).toBe(me.id);
  });
});
