import crypto from 'node:crypto';
import { Hono } from 'hono';
import { beforeAll, describe, expect, it } from 'vitest';
import { API } from './api-spec';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { NoosGuard, verifyReturn } from '../sdk/node/dist/esm/index.js';
import { v1Routes } from './routes/v1';

/* Phase 10: API spec contract, sandbox scenarios, explorer, hosted pages, webhook tools, setup. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let tenantId = '';
let webhookSecret = '';
const cookies: Record<string, string> = {};

const call = (who: string, method: string, path: string, body?: unknown, mode = 'test') =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=${mode}`, {
    method,
    headers: { cookie: cookies[who], 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const viaApp: typeof fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : (input as Request).url);
  return app.request(url.pathname + url.search, init as RequestInit);
};

function signer() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    jwk: publicKey.export({ format: 'jwk' }) as Record<string, unknown>,
    sign: (msg: string) => crypto.sign('sha256', Buffer.from(msg), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url'),
  };
}

async function login(email: string, password: string) {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return res.headers.get('set-cookie')!.split(';')[0];
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  ng = new NoosGuard({ apiKey: DEV_API_KEY, baseUrl: 'https://ng.test', fetch: viaApp, maxRetries: 0 });
  cookies.owner = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
  const r = await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: 'viewer@dev.test', name: 'Dev Viewer', role: 'VIEWER' });
  cookies.viewer = await login('viewer@dev.test', (await r.json()).initialPassword);
  webhookSecret = (await (await call('owner', 'POST', `/tenants/${tenantId}/webhook-secret`, { graceHours: 0 })).json()).secret;
  await call('owner', 'PATCH', `/tenants/${tenantId}`, { allowedOrigins: ['https://shop.test'], webhookUrl: 'http://127.0.0.1:9/hook' });
});

describe('API reference', () => {
  it('documents every /v1 route and nothing that does not exist', () => {
    const mounted = new Hono().route('/v1', v1Routes(db));
    const real = new Set(mounted.routes.filter((r) => r.method !== 'ALL' && r.method !== 'OPTIONS').map((r) => `${r.method} ${r.path}`));
    const documented = new Set(API.map((e) => `${e.method} ${e.path.replace(/:[A-Za-z]+/g, (m) => m)}`));
    const norm = (s: string) => s.replace(/:[A-Za-z]+/g, ':p');
    const realN = new Set([...real].map(norm));
    const docN = new Set([...documented].map(norm));
    expect([...realN].filter((r) => !docN.has(r))).toEqual([]);
    expect([...docN].filter((d) => !realN.has(d))).toEqual([]);
  });
});

describe('sandbox scenarios', () => {
  it('test_deny_* is denied at once, test_hold_* and amount 1337 are held after a valid signature; live mode ignores them', async () => {
    const deny = await ng.checkout.start({ orderRef: `SB-D-${Date.now()}`, amountCents: 1000, currency: 'USD', customerRef: 'test_deny_1' });
    expect(deny.next).toBe('deny');
    for (const [customerRef, amountCents] of [['test_hold_1', 1000], [`c:${crypto.randomUUID()}`, 1337]] as const) {
      const s = await ng.checkout.start({ orderRef: `SB-H-${crypto.randomUUID().slice(0, 6)}`, amountCents, currency: 'USD', customerRef });
      const k = signer();
      await ng.devices.enroll(customerRef, k.jwk);
      const done = await ng.checkout.complete(s.sessionId, 'approve', k.sign(s.canonical.approve));
      expect(done.verdict).toBe('HOLD');
      expect(done.reasons[0]).toMatch(/^sandbox:/);
    }
    const { sandboxCreate, sandboxDecide } = await import('./services/sandbox');
    expect(sandboxCreate(true, 'test_deny_1')).toBeNull();
    expect(sandboxDecide(true, 'test_hold_1', 1337)).toEqual({});
  });
});

describe('API explorer', () => {
  it('runs a real test-mode request with a short-lived key; refuses live mode, browser-only routes and viewers', async () => {
    const r = await call('owner', 'POST', '/dev/explorer', { method: 'POST', path: '/v1/sessions', body: { orderRef: 'EXP-1', amountCents: 500, currency: 'USD', customerRef: 'test_allow_x' } });
    expect(r.status).toBe(200);
    const out = await r.json();
    expect(out.status).toBe(201);
    expect(out.body.session.orderRef).toBe('EXP-1');
    expect(out.keyPrefix).toMatch(/^ngk_test_/);
    const [k] = await db.query<{ expires_at: string }>(`SELECT expires_at FROM api_keys WHERE prefix=$1`, [out.keyPrefix]);
    expect(new Date(k.expires_at).getTime() - Date.now()).toBeLessThanOrEqual(10 * 60_000 + 5000);
    const [log] = await db.query<{ path: string }>(`SELECT path FROM api_request_log WHERE key_prefix=$1 ORDER BY created_at DESC LIMIT 1`, [out.keyPrefix]);
    expect(log.path).toBe('/v1/sessions');
    expect((await call('owner', 'POST', '/dev/explorer', { method: 'GET', path: '/v1/protection' }, 'live')).status).toBe(400);
    // An API error (here a return URL outside the allowed origins) comes back as the API's own 4xx, never a 500.
    const bad = await call('owner', 'POST', '/dev/explorer', { method: 'POST', path: '/v1/checkout/pages', body: { orderRef: 'EXP-2', amountCents: 500, currency: 'USD', customerRef: 'c1', returnUrl: 'https://not-allowed.example/done', cancelUrl: 'https://not-allowed.example/cart' } });
    expect(bad.status).toBe(200);
    const badOut = (await bad.json()) as { status: number; body: { error: { code: string } } };
    expect(badOut.status).toBe(400);
    expect(badOut.body.error.code).toBe('return_url_not_allowed');
    expect((await call('owner', 'POST', '/dev/explorer', { method: 'POST', path: '/v1/shield/beacon', body: {} })).status).toBe(400);
    expect((await call('viewer', 'POST', '/dev/explorer', { method: 'GET', path: '/v1/protection' })).status).toBe(403);
  });
});

describe('hosted checkout page', () => {
  it('creates a page, the shopper signs on it, and the shop gets a signed result it can verify', async () => {
    await expect(
      ng.checkout.createPage({ orderRef: 'PG-0', amountCents: 2000, currency: 'USD', customerRef: 'user:pg0', returnUrl: 'https://evil.test/ok', cancelUrl: 'https://shop.test/c' }),
    ).rejects.toMatchObject({ code: 'return_url_not_allowed' });
    const page = await ng.checkout.createPage({ orderRef: 'PG-1', amountCents: 2000, currency: 'USD', customerRef: 'user:pg1', returnUrl: 'https://shop.test/done', cancelUrl: 'https://shop.test/cart' });
    expect(page.url).toMatch(/\/pay\/pg_[A-Za-z0-9]+$/);
    const view = await (await app.request(`/api/public/pay/${page.id}`)).json();
    expect(view).toMatchObject({ orderRef: 'PG-1', amountCents: 2000, status: 'OPEN', deviceEnrolled: false });
    // Only what the page needs: no customer reference field, reasons, risk or card data (the canonical
    // string the browser signs does name the customer, by design).
    expect(Object.keys(view).sort()).toEqual(['amountCents', 'canonical', 'currency', 'deviceEnrolled', 'id', 'livemode', 'locale', 'merchant', 'noosid', 'orderRef', 'review', 'scope', 'status', 'verdict']);
    const k = signer();
    expect((await app.request(`/api/public/pay/${page.id}/enroll`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ publicJwk: k.jwk }) })).status).toBe(201);
    const d = await (await app.request(`/api/public/pay/${page.id}/decide`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'approve', signature: k.sign(view.canonical.approve) }) })).json();
    expect(d.verdict).toBe('ALLOW');
    const fin = await (await app.request(`/api/public/pay/${page.id}/finish`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
    const u = new URL(fin.redirect);
    expect(u.origin + u.pathname).toBe('https://shop.test/done');
    expect(verifyReturn(u.searchParams, webhookSecret)).toMatchObject({ pageId: page.id, verdict: 'ALLOW' });
    const tampered = new URLSearchParams(u.searchParams);
    tampered.set('ng_session', crypto.randomUUID());
    expect(() => verifyReturn(tampered, webhookSecret)).toThrow();
    // A finished page cannot be signed again.
    expect((await app.request(`/api/public/pay/${page.id}/decide`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'approve', signature: k.sign(view.canonical.approve) }) })).status).toBe(409);
    expect((await app.request('/api/public/pay/pg_nope')).status).toBe(404);
  });

  it('a denied shopper is sent to cancelUrl', async () => {
    const page = await ng.checkout.createPage({ orderRef: 'PG-2', amountCents: 2000, currency: 'USD', customerRef: 'test_deny_pg', returnUrl: 'https://shop.test/done', cancelUrl: 'https://shop.test/cart' });
    expect(page.verdict).toBe('DENY');
    const fin = await (await app.request(`/api/public/pay/${page.id}/finish`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
    expect(fin.redirect).toMatch(/^https:\/\/shop\.test\/cart\?.*ng_verdict=DENY/);
  });
});

describe('webhook tools and setup', () => {
  it('sends a test event, shows what was sent, and replays it with the same event id', async () => {
    const r = await (await call('owner', 'POST', '/dev/webhooks/test', { event: 'session.released' })).json();
    const d = (await (await call('owner', 'GET', `/dev/webhooks/${r.id}`)).json()).delivery;
    expect(d.event).toBe('session.released');
    expect(d.payload.data.test).toBe(true);
    expect(d.attempts).toBeGreaterThanOrEqual(1);
    expect(d.last_signature).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    const rep = await (await call('owner', 'POST', `/dev/webhooks/${r.id}/replay`)).json();
    const again = (await (await call('owner', 'GET', `/dev/webhooks/${rep.id}`)).json()).delivery;
    expect(again.replay_of).toBe(r.id);
    expect(again.payload.id).toBe(d.payload.id);
    expect((await call('viewer', 'POST', `/dev/webhooks/${r.id}/replay`)).status).toBe(403);
  });

  it('the setup checklist reflects real state', async () => {
    const s = await (await call('owner', 'GET', '/dev/setup')).json();
    const by = Object.fromEntries(s.items.map((i: { key: string; state: string }) => [i.key, i.state]));
    expect(by.keys).toBe('done');
    expect(by.origins).toBe('done');
    expect(by.server).toBe('done');
    expect(s.live).toBeTruthy();
  });
});
