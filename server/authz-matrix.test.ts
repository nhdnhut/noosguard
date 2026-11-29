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
  /^\/api\/auth\/(login|login\/2fa|signup|forgot|reset)$/,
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
