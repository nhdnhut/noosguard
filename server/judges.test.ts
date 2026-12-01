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

  it('have full rights of their role', async () => {
    const site = (await login('jury-admin-site', 'jury-pass')).headers.get('set-cookie')!.split(';')[0];
    const dash = (await login('jury-admin-dash', 'jury-pass')).headers.get('set-cookie')!.split(';')[0];
    const [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`);
    expect((await call(site, '/ops/settings', 'PATCH', { dashboardNotice: 'Jury' })).status).toBe(200);
    expect((await call(dash, `/settings/protection?tenant=${tenantId}&mode=test`, 'PUT', { preset: 'balanced' })).status).toBe(200);
  });

  it('a shared jury account cannot change its email, password or two-step sign-in (one judge must not lock out the others)', async () => {
    const dash = (await login('jury-admin-dash', 'jury-pass')).headers.get('set-cookie')!.split(';')[0];
    for (const [path, body] of [
      ['/auth/email', { newEmail: 'someone@example.com', password: 'jury-pass' }],
      ['/auth/password', { current: 'jury-pass', next: 'a-new-long-password-2026' }],
      ['/auth/2fa/setup', {}],
      ['/auth/2fa/enable', { code: '123456' }],
    ] as const) {
      const r = await call(dash, path, 'POST', body);
      expect(r.status, path).toBe(403);
      expect(((await r.json()) as { error: { code: string } }).error.code).toBe('shared_account');
    }
    expect((await login('jury-admin-dash', 'jury-pass')).status).toBe(200);
  });

  it('NoosID: the jury signs in with user name and password and reads its profile', async () => {
    const id = (path: string, init: RequestInit = {}) => app.request(`/noosid/api${path}`, init);
    expect((await (await id('/judge-login')).json()).enabled).toBe(true);
    const bad = await id('/judge-login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-noosid': '1' }, body: JSON.stringify({ username: 'jury-noosid', password: 'nope' }) });
    expect(bad.status).toBe(401);
    const ok = await id('/judge-login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-noosid': '1' }, body: JSON.stringify({ username: 'Jury-NoosID', password: 'jury-pass' }) });
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get('set-cookie')!.split(';')[0];
    const me = await id('/state', { headers: { cookie } });
    expect((await me.json()).signedIn).toBe(true);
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
