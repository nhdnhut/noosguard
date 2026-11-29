import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';

/* Authorization matrix: every console and platform route, called as nobody,
   as a read-only viewer, without the CSRF header and against another
   business. A new route that forgets a check fails here. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let tenantId = '';
let otherTenant = '';
const cookies: Record<string, string> = {};
const FAKE = '00000000-0000-4000-8000-000000000000';

/** Routes anyone may call without a console session. */
const PUBLIC = [
  /^\/api\/auth\/(login|login\/2fa|signup|forgot|reset|state|handoff)$/,
  /^\/api\/public\//,
  /^\/api\/internal\//, // runner token, checked separately
];
/** Mutations a read-only member may make: their own account and their own new business. */
const VIEWER_ALLOWED = [
  /^\/api\/auth\/(logout|password|2fa\/setup|2fa\/enable|2fa\/disable)$/,
  /^\/api\/auth\/sessions\/:id\/revoke$/,
  /^\/api\/tenants$/,
];

async function login(email: string, password: string) {
  const r = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return r.headers.get('set-cookie')!.split(';')[0];
}
const fill = (path: string) => path.replace(/:[A-Za-z]+\{[^}]+\}/g, 'x').replace(/:([A-Za-z]+)/g, (_, k) => (k === 'provider' ? 'stripe' : FAKE)).replace(/\*$/, 'x');

let routes: Array<{ method: string; path: string }> = [];

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  cookies.owner = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
  const r = await app.request(`/api/tenants/${tenantId}/members?tenant=${tenantId}&mode=test`, {
    method: 'POST',
    headers: { cookie: cookies.owner, 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: JSON.stringify({ email: 'viewer@matrix.test', name: 'Matrix Viewer', role: 'VIEWER' }),
  });
  cookies.viewer = await login('viewer@matrix.test', (await r.json()).initialPassword);
  // A second business the viewer and owner do not belong to.
  const s = await app.request('/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' }, body: JSON.stringify({ accountType: 'BUSINESS', company: 'Other Shop', name: 'Other Owner', email: 'other@matrix.test', password: 'Other-shop-pass-2026' }) });
  otherTenant = (await s.json()).tenantId;
  const seen = new Set<string>();
  routes = app.routes
    .filter((x) => x.path.startsWith('/api/') && x.method !== 'ALL' && x.method !== 'OPTIONS')
    .map((x) => ({ method: x.method, path: x.path }))
    .filter((x) => !seen.has(`${x.method} ${x.path}`) && seen.add(`${x.method} ${x.path}`));
});

describe('authorization matrix', () => {
  it('found the console and platform routes', () => {
    expect(routes.length).toBeGreaterThan(120);
  });

  it('every non-public route needs a session', async () => {
    const leaks: string[] = [];
    for (const r of routes) {
      if (PUBLIC.some((p) => p.test(r.path))) continue;
      const res = await app.request(`${fill(r.path)}?tenant=${tenantId}&mode=test`, { method: r.method, headers: { 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: r.method === 'GET' ? undefined : '{}' });
      if (res.status !== 401) leaks.push(`${r.method} ${r.path} → ${res.status}`);
    }
    expect(leaks).toEqual([]);
  });

  it('a read-only viewer cannot change anything in the business', async () => {
    const leaks: string[] = [];
    for (const r of routes) {
      if (r.method === 'GET' || PUBLIC.some((p) => p.test(r.path)) || VIEWER_ALLOWED.some((p) => p.test(r.path))) continue;
      const path = fill(r.path).replace(/\/tenants\/[0-9a-f-]{36}/, `/tenants/${tenantId}`);
      const res = await app.request(`${path}?tenant=${tenantId}&mode=test`, {
        method: r.method,
        headers: { cookie: cookies.viewer, 'content-type': 'application/json', 'x-noosguard-console': '1' },
        body: '{}',
      });
      // 403 (no permission) or 400/404 (refused before any change) are fine; success is a leak.
      if (res.status < 300) leaks.push(`${r.method} ${r.path} → ${res.status}`);
    }
    expect(leaks).toEqual([]);
  });

  it('mutations without the console header are refused (CSRF)', async () => {
    const leaks: string[] = [];
    for (const r of routes) {
      if (r.method === 'GET' || PUBLIC.some((p) => p.test(r.path))) continue;
      const res = await app.request(`${fill(r.path)}?tenant=${tenantId}&mode=test`, { method: r.method, headers: { cookie: cookies.owner, 'content-type': 'application/json' }, body: '{}' });
      if (res.status !== 403) leaks.push(`${r.method} ${r.path} → ${res.status}`);
    }
    expect(leaks).toEqual([]);
  });

  it('a business owner cannot read another business (IDOR)', async () => {
    const leaks: string[] = [];
    for (const r of routes) {
      if (r.method !== 'GET' || PUBLIC.some((p) => p.test(r.path)) || /^\/api\/(auth|tenants$|ops)/.test(r.path) || r.path === '/api/tenants') continue;
      const path = fill(r.path).replace(/\/tenants\/[0-9a-f-]{36}/, `/tenants/${otherTenant}`);
      const res = await app.request(`${path}?tenant=${otherTenant}&mode=test`, { headers: { cookie: cookies.owner } });
      if (res.status < 300) {
        const body = await res.text();
        // Routes that are not about a business (catalogs, the caller's own data) may answer.
        if (!/"(catalog|events|api|sandbox|steps)"/.test(body.slice(0, 200))) leaks.push(`${r.method} ${r.path} → ${res.status}`);
      }
    }
    expect(leaks).toEqual([]);
  });

  it('platform routes are staff-only', async () => {
    const leaks: string[] = [];
    for (const r of routes.filter((x) => x.path.startsWith('/api/ops/'))) {
      const res = await app.request(fill(r.path), { method: r.method, headers: { cookie: cookies.owner, 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: r.method === 'GET' ? undefined : '{}' });
      if (res.status !== 403) leaks.push(`${r.method} ${r.path} → ${res.status}`);
    }
    expect(leaks).toEqual([]);
  });
});

describe('session handoff between console hosts', () => {
  it('a one-time token carries the session to an allowed host, once', async () => {
    process.env.NG_CONSOLE_HOSTS = 'dash.ng.test,admin.ng.test';
    const bad = await app.request('/api/auth/handoff', { method: 'POST', headers: { cookie: cookies.owner, 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: JSON.stringify({ to: 'https://evil.test/ops' }) });
    expect(bad.status).toBe(400);
    const r = await app.request('/api/auth/handoff', { method: 'POST', headers: { cookie: cookies.owner, 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: JSON.stringify({ to: 'https://admin.ng.test/ops?x=1' }) });
    const { url } = await r.json();
    const u = new URL(url);
    expect(u.host).toBe('admin.ng.test');
    const first = await app.request(u.pathname + u.search);
    expect(first.status).toBe(302);
    expect(first.headers.get('location')).toBe('/ops?x=1');
    const sess = first.headers.get('set-cookie')!.split(';')[0];
    expect((await (await app.request('/api/auth/state', { headers: { cookie: sess } })).json()).user.email).toBe('owner@amazoo.local');
    const again = await app.request(u.pathname + u.search);
    expect(again.headers.get('set-cookie')).toBeNull();
    expect(again.headers.get('location')).toBe('/ops/login');
    expect((await (await app.request('/api/auth/state')).json()).user).toBeNull();
  });
  it('the next path cannot leave the host', async () => {
    const r = await app.request('/api/auth/handoff?t=' + 'x'.repeat(40) + '&next=' + encodeURIComponent('//evil.test/x'));
    expect(r.headers.get('location')).toBe('/admin/login');
  });
});

describe('public inquiries', () => {
  const body = { companyName: 'Pacific Shop', businessEmail: 'cto@pacific.example', industry: 'ecommerce', role: 'CTO', integrationInterests: ['noosid'], deploymentRequirements: 'api_sandbox', message: 'We want signed checkout next to Stripe for our shop.', website: '' };
  const send = (b: unknown, ip: string) => app.request('/api/public/inquiries', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(b) });
  it('stores a valid inquiry, rejects bots and floods, and only platform staff read it', async () => {
    process.env.NG_TRUST_PROXY = 'true';
    const r = await send(body, '198.51.100.7');
    expect(r.status).toBe(201);
    const { reference } = await r.json();
    expect(reference).toMatch(/^NG-\d{6}-[0-9A-F]{6}$/);
    expect((await send({ ...body, website: 'spam' }, '198.51.100.8')).status).toBe(400);
    expect((await send({ ...body, message: 'short' }, '198.51.100.9')).status).toBe(400);
    for (let i = 0; i < 4; i++) await send(body, '198.51.100.10');
    expect((await send(body, '198.51.100.10')).status).toBe(201);
    expect((await send(body, '198.51.100.10')).status).toBe(429);
    expect((await app.request('/api/ops/inquiries', { headers: { cookie: cookies.owner } })).status).toBe(403);
    const staff = await login('admin@noosguard.local', 'NoosGuard!2026-demo');
    const list = await (await app.request('/api/ops/inquiries', { headers: { cookie: staff } })).json();
    const row = list.inquiries.find((x: { reference: string }) => x.reference === reference);
    expect(row.company).toBe('Pacific Shop');
    const upd = await app.request(`/api/ops/inquiries/${row.id}`, { method: 'PATCH', headers: { cookie: staff, 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: JSON.stringify({ status: 'CONTACTED', note: 'Replied by email' }) });
    expect(upd.status).toBe(200);
    delete process.env.NG_TRUST_PROXY;
  });
});

describe('forgot password without email', () => {
  it('queues a known account for staff once, and answers the same for unknown emails', async () => {
    const ask = (email: string, ip: string) => app.request('/api/auth/forgot', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email }) });
    process.env.NG_TRUST_PROXY = 'true';
    const known = await (await ask('owner@amazoo.local', '198.51.100.40')).json();
    const unknown = await (await ask('nobody@nowhere.example', '198.51.100.41')).json();
    await ask('owner@amazoo.local', '198.51.100.42');
    expect(known).toEqual(unknown);
    const rows = await db.query<{ email: string }>(`SELECT email FROM inquiries WHERE requirement='password_reset'`);
    expect(rows.map((r) => r.email)).toEqual(['owner@amazoo.local']);
    delete process.env.NG_TRUST_PROXY;
  });
});
