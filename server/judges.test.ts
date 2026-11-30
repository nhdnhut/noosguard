import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { ensureJudges } from './services/judges';

/* Judge accounts: set from the environment, sign in by user name, full use of
   the product, but no account takeover, people changes, live key revocation or
   NoosGuard AI key changes. Removing the variables disables them. */

let db: Db;
let app: ReturnType<typeof buildApp>;
const login = (email: string, password: string) => app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
const call = (cookie: string, path: string, method = 'GET', body?: unknown) =>
  app.request(`/api${path}`, { method, headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  process.env.NG_JUDGE_SITE_USER = 'jury-admin-site';
  process.env.NG_JUDGE_DASH_USER = 'jury-admin-dash';
  process.env.NG_JUDGE_PASSWORD = 'jury-pass';
  process.env.NG_JUDGE_NOOSID_USER = 'jury-noosid';
  await ensureJudges(db);
});

describe('judge accounts', () => {
  it('sign in by user name; the site judge is platform admin, the dash judge owns the demo business', async () => {
    const site = await login('jury-admin-site', 'jury-pass');
    expect(site.status).toBe(200);
    expect((await site.json()).user).toMatchObject({ role: 'PLATFORM_ADMIN', email: 'jury-admin-site@judges.local' });
    const dash = await login('JURY-admin-dash', 'jury-pass');
    expect(dash.status).toBe(200);
    const me = (await dash.json()) as { memberships: Array<{ role: string; slug: string }> };
    expect(me.memberships.find((m) => m.slug === 'amazoo')?.role).toBe('OWNER');
    expect((await login('jury-admin-dash', 'wrong')).status).toBe(401);
  });

  it('can operate, but cannot take over accounts, change people or replace AI keys', async () => {
    const site = (await login('jury-admin-site', 'jury-pass')).headers.get('set-cookie')!.split(';')[0];
    const dash = (await login('jury-admin-dash', 'jury-pass')).headers.get('set-cookie')!.split(';')[0];
    const [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`);
    expect((await call(site, '/ops/settings', 'PATCH', { dashboardNotice: 'Jury' })).status).toBe(200);
    expect((await call(site, '/ops/users', 'POST', { email: 'x@y.test', name: 'X', role: 'PLATFORM_ADMIN' })).status).toBe(403);
    expect((await call(site, '/ops/ai/providers', 'POST', { name: 'x', baseUrl: 'https://a.example', apiKey: 'sk-aaaaaaaaaaaa', model: 'm' })).status).toBe(403);
    expect((await call(site, '/auth/password', 'POST', { current: 'jury-pass', next: 'another-pass-123' })).status).toBe(403);
    expect((await call(dash, '/auth/2fa/setup', 'POST')).status).toBe(403);
    expect((await call(dash, `/tenants/${tenantId}/members?tenant=${tenantId}`, 'POST', { email: 'a@b.test', role: 'VIEWER' })).status).toBe(403);
    expect((await call(dash, `/settings/protection?tenant=${tenantId}&mode=test`, 'PUT', { preset: 'balanced' })).status).toBe(200);
  });

  it('NoosID: the jury signs in with user name and password, reads its profile, cannot remove passkeys', async () => {
    const id = (path: string, init: RequestInit = {}) => app.request(`/noosid/api${path}`, init);
    expect((await (await id('/judge-login')).json()).enabled).toBe(true);
    const bad = await id('/judge-login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-noosid': '1' }, body: JSON.stringify({ username: 'jury-noosid', password: 'nope' }) });
    expect(bad.status).toBe(401);
    const ok = await id('/judge-login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-noosid': '1' }, body: JSON.stringify({ username: 'Jury-NoosID', password: 'jury-pass' }) });
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get('set-cookie')!.split(';')[0];
    const me = await id('/state', { headers: { cookie } });
    expect((await me.json()).signedIn).toBe(true);
    expect((await id('/passkeys/abc/revoke', { method: 'POST', headers: { cookie, 'content-type': 'application/json', 'x-noosid': '1' }, body: '{}' })).status).toBe(403);
    expect((await id('/recovery-codes', { method: 'POST', headers: { cookie, 'content-type': 'application/json', 'x-noosid': '1' }, body: '{}' })).status).toBe(403);
  });

  it('removing the variables disables them', async () => {
    delete process.env.NG_JUDGE_DASH_USER;
    delete process.env.NG_JUDGE_NOOSID_USER;
    await ensureJudges(db);
    expect((await (await app.request('/noosid/api/judge-login')).json()).enabled).toBe(false);
    expect((await login('jury-admin-dash', 'jury-pass')).status).toBe(401);
    expect((await login('jury-admin-site', 'jury-pass')).status).toBe(200);
  });
});
