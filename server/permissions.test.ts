import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';
import { checkCustomRole, MEMBER_PERMISSIONS } from './lib/permissions';

/* Phase 12: built-in roles unchanged, custom roles with guard rails, PII masking. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let tenantId = '';
const cookies: Record<string, string> = {};

const call = (who: string, method: string, path: string, body?: unknown) =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=test`, {
    method,
    headers: { cookie: cookies[who], 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
async function login(email: string, password: string) {
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  expect(res.status).toBe(200);
  return res.headers.get('set-cookie')!.split(';')[0];
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  ng = new NoosGuard({
    apiKey: DEV_API_KEY, baseUrl: 'https://ng.test', maxRetries: 0,
    fetch: async (input, init) => { const u = new URL(typeof input === 'string' ? input : (input as Request).url); return app.request(u.pathname + u.search, init as RequestInit); },
  });
  cookies.owner = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
  for (const role of ['ADMIN', 'VIEWER'] as const) {
    const r = await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: `${role.toLowerCase()}@perm.test`, name: `Perm ${role}`, role });
    cookies[role.toLowerCase()] = await login(`${role.toLowerCase()}@perm.test`, (await r.json()).initialPassword);
  }
});

describe('built-in roles', () => {
  it('reproduce the actions roles had before custom roles', () => {
    const legacy: Record<string, string[]> = {
      OWNER: ['read', 'manage', 'members', 'propose', 'approve', 'review', 'scripts', 'ack', 'audit', 'lab', 'cases'],
      ADMIN: ['read', 'manage', 'members', 'propose', 'scripts', 'ack', 'audit', 'lab', 'cases'],
      ANALYST: ['read', 'propose', 'ack', 'lab', 'cases'],
      APPROVER: ['read', 'approve', 'review', 'scripts', 'ack'],
      VIEWER: ['read'],
    };
    const map: Record<string, string> = { read: 'sessions.read', manage: 'business.manage', members: 'members.manage', propose: 'policies.propose', approve: 'policies.approve', review: 'sessions.review', scripts: 'shield.manage', ack: 'alerts.ack', audit: 'audit.read', lab: 'lab.run', cases: 'cases.work' };
    for (const [role, actions] of Object.entries(legacy)) {
      const perms = new Set(MEMBER_PERMISSIONS[role as keyof typeof MEMBER_PERMISSIONS]);
      for (const a of Object.keys(map)) expect(perms.has(map[a] as never), `${role} ${a}`).toBe(actions.includes(a));
    }
  });
});

describe('custom roles', () => {
  it('owners compose roles within guard rails; members get exactly those permissions', async () => {
    expect(checkCustomRole(['sessions.read', 'policies.propose', 'policies.approve'])).toMatch(/maker/);
    expect((await call('admin', 'POST', '/team/roles', { name: 'X', permissions: ['sessions.read'] })).status).toBe(403);
    expect((await call('owner', 'POST', '/team/roles', { name: 'Bad', permissions: ['sessions.read', 'policies.propose', 'policies.approve'] })).status).toBe(400);
    const created = await (await call('owner', 'POST', '/team/roles', { name: 'Finance', description: 'Reads payments and exports', permissions: ['sessions.read', 'customers.pii', 'data.export', 'audit.read'] })).json();
    const r = await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: 'finance@perm.test', name: 'Finance Person', role: 'CUSTOM', customRoleId: created.id });
    expect(r.status).toBe(201);
    cookies.finance = await login('finance@perm.test', (await r.json()).initialPassword);
    const t = (await (await call('finance', 'GET', '/tenants')).json()).tenants.find((x: { id: string }) => x.id === tenantId);
    expect(t.custom_role).toBe('Finance');
    expect(t.permissions.sort()).toEqual(['audit.read', 'customers.pii', 'data.export', 'sessions.read']);
    expect((await call('finance', 'GET', '/audit')).status).toBe(200);
    expect((await call('finance', 'POST', `/tenants/${tenantId}/keys`, { label: 'nope' })).status).toBe(403);
    expect((await call('owner', 'DELETE', `/team/roles/${created.id}`)).status).toBe(409); // still assigned
  });

  it('a role that can review or manage the team is assigned by owners only', async () => {
    const role = await (await call('owner', 'POST', '/team/roles', { name: 'Reviewer', permissions: ['sessions.read', 'sessions.review'] })).json();
    expect((await call('admin', 'POST', `/tenants/${tenantId}/members`, { email: 'rev@perm.test', name: 'Rev Person', role: 'CUSTOM', customRoleId: role.id })).status).toBe(403);
    expect((await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: 'rev@perm.test', name: 'Rev Person', role: 'CUSTOM', customRoleId: role.id })).status).toBe(201);
  });

  it('granular permissions replace "manage": a keys-only role creates keys but cannot change protection', async () => {
    const role = await (await call('owner', 'POST', '/team/roles', { name: 'Developer', permissions: ['sessions.read', 'keys.manage', 'webhooks.manage', 'developers.use'] })).json();
    const r = await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: 'dev@perm.test', name: 'Dev Person', role: 'CUSTOM', customRoleId: role.id });
    cookies.dev = await login('dev@perm.test', (await r.json()).initialPassword);
    expect((await call('dev', 'POST', `/tenants/${tenantId}/keys`, { label: 'ci' })).status).toBe(201);
    expect((await call('dev', 'PUT', '/settings/protection', { preset: 'cautious' })).status).toBe(403);
    expect((await call('dev', 'POST', '/dev/explorer', { method: 'GET', path: '/v1/protection' })).status).toBe(200);
  });
});

describe('PII masking', () => {
  it('viewers see stable pseudonyms instead of customer references, no BIN, no canonical strings', async () => {
    const ref = `user:pii-${crypto.randomUUID().slice(0, 6)}`;
    await ng.checkout.start({ orderRef: `PII-${Date.now()}`, amountCents: 1500, currency: 'USD', customerRef: ref, customerEmail: 'someone@private.example', card: { bin: '545454', last4: '5454', fingerprint: crypto.randomBytes(12).toString('hex') } });
    const owner = await (await call('owner', 'GET', '/sessions')).text();
    expect(owner).toContain(ref);
    const viewerRes = await call('viewer', 'GET', '/sessions');
    expect(viewerRes.status).toBe(200);
    const viewer = await viewerRes.text();
    expect(viewer).not.toContain(ref);
    expect(viewer).not.toContain('545454');
    expect(viewer).not.toContain('noosguard:v1|');
    const body = JSON.parse(viewer);
    const mine = body.sessions.find((s: { orderRef: string }) => s.orderRef.startsWith('PII-'));
    expect(mine.customerRef).toMatch(/^cust_[0-9a-f]{8}$/);
    const again = JSON.parse(await (await call('viewer', 'GET', '/sessions')).text()).sessions.find((s: { orderRef: string }) => s.orderRef === mine.orderRef);
    expect(again.customerRef).toBe(mine.customerRef);
  });
});

describe('two-step sign-in', () => {
  it('password then code; recovery codes work once; sessions can be listed and revoked', async () => {
    const { totp } = await import('./lib/totp');
    const r = await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: 'mfa@perm.test', name: 'Mfa Person', role: 'ANALYST' });
    const pw = (await r.json()).initialPassword as string;
    cookies.mfa = await login('mfa@perm.test', pw);
    const setup = await (await call('mfa', 'POST', '/auth/2fa/setup')).json();
    expect(setup.uri).toMatch(/^otpauth:\/\/totp\//);
    expect((await call('mfa', 'POST', '/auth/2fa/enable', { code: '000000' })).status).toBe(400);
    const en = await (await call('mfa', 'POST', '/auth/2fa/enable', { code: totp(setup.secret) })).json();
    expect(en.recoveryCodes).toHaveLength(10);

    const step1 = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'mfa@perm.test', password: pw }) });
    const s1 = await step1.json();
    expect(s1.mfaRequired).toBe(true);
    expect(step1.headers.get('set-cookie')).toBeNull(); // no session yet
    const bad = await app.request('/api/auth/login/2fa', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: s1.ticket, code: '123456' }) });
    expect(bad.status).toBe(401);
    const good = await app.request('/api/auth/login/2fa', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: s1.ticket, code: totp(setup.secret) }) });
    expect(good.status).toBe(200);
    cookies.mfa2 = good.headers.get('set-cookie')!.split(';')[0];

    // The same code cannot be used twice.
    const again = await (await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'mfa@perm.test', password: pw }) })).json();
    expect((await app.request('/api/auth/login/2fa', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: again.ticket, code: totp(setup.secret) }) })).status).toBe(401);
    const s2 = await (await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'mfa@perm.test', password: pw }) })).json();
    const rec = en.recoveryCodes[0];
    expect((await app.request('/api/auth/login/2fa', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: s2.ticket, code: rec }) })).status).toBe(200);
    expect((await app.request('/api/auth/login/2fa', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket: s2.ticket, code: rec }) })).status).toBe(401);

    const list = await (await call('mfa2', 'GET', '/auth/sessions')).json();
    expect(list.sessions.length).toBeGreaterThanOrEqual(2);
    expect(list.logins.map((l: { reason: string }) => l.reason)).toEqual(expect.arrayContaining(['totp', 'recovery_code', 'bad_2fa_code']));
    const other = list.sessions.find((x: { current: boolean }) => !x.current);
    expect((await call('mfa2', 'POST', `/auth/sessions/${other.id}/revoke`)).status).toBe(200);
  });

  it('a business can require it: members without it are stopped with a clear code', async () => {
    expect((await call('owner', 'PATCH', `/tenants/${tenantId}`, { requireTwoFactor: true })).status).toBe(400); // owner has no 2FA yet
    const { totp } = await import('./lib/totp');
    const setup = await (await call('owner', 'POST', '/auth/2fa/setup')).json();
    await call('owner', 'POST', '/auth/2fa/enable', { code: totp(setup.secret) });
    expect((await call('owner', 'PATCH', `/tenants/${tenantId}`, { requireTwoFactor: true })).status).toBe(200);
    const blocked = await call('viewer', 'GET', '/sessions');
    expect(blocked.status).toBe(403);
    expect((await blocked.json()).error.code).toBe('two_factor_required');
    expect((await call('mfa2', 'GET', '/sessions')).status).toBe(200);
    await call('owner', 'PATCH', `/tenants/${tenantId}`, { requireTwoFactor: false });
  });
});

describe('TOTP', () => {
  it('matches the RFC 6238 test vectors (SHA-1, last 6 digits)', async () => {
    const { totp, base32Encode } = await import('./lib/totp');
    const secret = base32Encode(Buffer.from('12345678901234567890'));
    expect(totp(secret, 59_000)).toBe('287082');
    expect(totp(secret, 1_111_111_109_000)).toBe('081804');
    expect(totp(secret, 2_000_000_000_000)).toBe('279037');
  });
});

describe('transactions', () => {
  it('filters, exports only with data.export (audited, identities only with customers.pii), bulk-reviews held payments', async () => {
    const held: string[] = [];
    for (let i = 0; i < 2; i++) {
      const ref = `test_hold_bulk${i}`;
      const s = await ng.checkout.start({ orderRef: `BULK-${i}-${Date.now()}`, amountCents: 2000, currency: 'USD', customerRef: ref });
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
      await ng.devices.enroll(ref, publicKey.export({ format: 'jwk' }) as Record<string, unknown>);
      const sig = crypto.sign('sha256', Buffer.from(s.canonical.approve), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
      expect((await ng.checkout.complete(s.sessionId, 'approve', sig)).verdict).toBe('HOLD');
      held.push(s.sessionId);
    }
    const list = await (await call('owner', 'GET', '/transactions?verdict=HOLD&review=PENDING&order=BULK-')).json();
    expect(list.rows.length).toBeGreaterThanOrEqual(2);
    expect(list.totals.hold).toBeGreaterThanOrEqual(2);
    expect((await call('viewer', 'GET', '/transactions/export.csv')).status).toBe(403);
    const csv = await (await call('owner', 'GET', '/transactions/export.csv?order=BULK-')).text();
    expect(csv.split('\r\n')[0]).toContain('customer_ref');
    expect(csv).toContain('test_hold_bulk0');
    expect((await call('viewer', 'POST', '/transactions/bulk-review', { ids: held, decision: 'release' })).status).toBe(403);
    const done = await (await call('owner', 'POST', '/transactions/bulk-review', { ids: held, decision: 'release', note: 'bulk ok' })).json();
    expect(done.done).toBe(2);
    const audit = await (await call('owner', 'GET', '/audit?format=csv')).text();
    expect(audit).toContain('data.exported');
  });
});
