import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';

/* Regression tests for the security review (docs/agent/QA_REPORT.md):
   each reproduces the reviewer's exploit and expects it to fail now. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let tenant = '';
const PW = 'NoosGuard!2026-demo';
const TEST_KEY = 'ngk_sbx_amazoo_local_development_only_key';
const LIVE_KEY = 'ngk_live_amazoo_local_development_only_key';

async function login(email: string, password = PW) {
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  return async (path: string, body?: unknown, method?: string) => {
    const sep = path.includes('?') ? '&' : '?';
    const res2 = await app.request(`/api${path}${sep}tenant=${tenant}&mode=test`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res2.status, data: await res2.json().catch(() => ({})) };
  };
}

const v1 = (key: string, path: string, body?: unknown, idem?: string) =>
  app.request(`/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', ...(idem ? { 'idempotency-key': idem } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  const [t] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`);
  tenant = t.id;
});

describe('security review regressions', () => {
  it('E-02: an ADMIN cannot demote/remove the OWNER or appoint an APPROVER', async () => {
    const owner = await login('owner@amazoo.local');
    const add = await owner(`/tenants/${tenant}/members`, { email: 'ops@amazoo.local', name: 'Ops Admin', role: 'ADMIN' });
    expect(add.status).toBe(201);
    const admin = await login('ops@amazoo.local', add.data.initialPassword);
    expect((await admin(`/tenants/${tenant}/members`, { email: 'owner@amazoo.local', name: 'Amazoo Owner', role: 'VIEWER' })).status).toBe(403);
    expect((await admin(`/tenants/${tenant}/members`, { email: 'sock@amazoo.local', name: 'Sock Puppet', role: 'APPROVER' })).status).toBe(403);
    const [ownerRow] = await db.query<{ id: string }>(`SELECT id FROM users WHERE email='owner@amazoo.local'`);
    expect((await admin(`/tenants/${tenant}/members/${ownerRow.id}/remove`, {})).status).toBe(403);
    // The owner cannot demote themselves into a business with no owner either.
    expect((await owner(`/tenants/${tenant}/members`, { email: 'owner@amazoo.local', name: 'Amazoo Owner', role: 'VIEWER' })).status).toBe(400);
  });

  it('E-03: a member of another business cannot stop this business’s Lab run', async () => {
    const res = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ company: 'Other Shop', name: 'Other Owner', email: 'other@shop.vn', password: 'OtherShop!2026' }),
    });
    const other = res.headers.get('set-cookie')!.split(';')[0];
    const otherTenant = (await res.json()).tenantId;
    const fakeRun = '11111111-2222-3333-4444-555555555555';
    await db.query(`INSERT INTO lab_runs (id, tenant_id, scenario, created_by) VALUES ($1,$2,'baseline','test')`, [fakeRun, tenant]);
    const stop = await app.request(`/api/lab/runs/${fakeRun}/stop?tenant=${otherTenant}&mode=test`, {
      method: 'POST',
      headers: { cookie: other, 'x-noosguard-console': '1' },
    });
    expect(stop.status).toBe(404);
  });

  it('E-04: idempotency keys never replay across Test and Live', async () => {
    const body = { orderRef: 'IDEM-1', amountCents: 1000, currency: 'USD', customerRef: 'user:idem' };
    const test = await (await v1(TEST_KEY, '/sessions', body, 'same-key')).json();
    const liveRes = await v1(LIVE_KEY, '/sessions', body, 'same-key');
    expect(liveRes.headers.get('idempotent-replayed')).toBe('false');
    const live = await liveRes.json();
    expect(live.session.id).not.toBe(test.session.id);
    expect((await v1(LIVE_KEY, `/sessions/${live.session.id}`)).status).toBe(200);
  });

  it('E-09: Test-mode console cannot block a Live card', async () => {
    await v1(LIVE_KEY, '/sessions', {
      orderRef: 'LIVE-CARD',
      amountCents: 1000,
      currency: 'USD',
      customerRef: 'user:live',
      card: { bin: '970436', last4: '9999', fingerprint: 'fp_live_card_9999' },
    });
    const [card] = await db.query<{ id: string }>(`SELECT id FROM cards WHERE fingerprint='fp_live_card_9999' AND livemode=TRUE`);
    const owner = await login('owner@amazoo.local');
    expect((await owner(`/cards/${card.id}`, { status: 'BLOCKED', reason: 'cross-mode attempt' })).status).toBe(404);
    const [after] = await db.query<{ status: string }>(`SELECT status FROM cards WHERE id=$1`, [card.id]);
    expect(after.status).toBe('OK');
  });

  it('E-14: switching off a protection needs checker rights; tightening does not', async () => {
    const owner = await login('owner@amazoo.local');
    const add = await owner(`/tenants/${tenant}/members`, { email: 'ops2@amazoo.local', name: 'Ops Two', role: 'ADMIN' });
    const admin = await login('ops2@amazoo.local', add.data.initialPassword);
    expect((await admin('/ml/playbooks/hold_high_risk', { enabled: false, params: {} })).status).toBe(403);
    expect((await admin('/ml/playbooks/hold_high_risk', { enabled: true, params: { threshold: 0.95 } })).status).toBe(403);
    expect((await admin('/ml/playbooks/hold_high_risk', { enabled: true, params: { threshold: 0.7 } })).status).toBe(200);
    expect((await owner('/ml/playbooks/hold_high_risk', { enabled: true, params: { threshold: 0.8 } })).status).toBe(200);
  });

  it('E-05: webhook URLs must be http(s) without credentials', async () => {
    const owner = await login('owner@amazoo.local');
    expect((await owner(`/tenants/${tenant}`, { webhookUrl: 'ftp://internal/x' }, 'PATCH')).status).toBe(400);
    expect((await owner(`/tenants/${tenant}`, { webhookUrl: 'https://u:p@hooks.example.com/x' }, 'PATCH')).status).toBe(400);
  });
});

describe('request size limit', () => {
  it('refuses bodies over 256 KB before parsing', async () => {
    const big = JSON.stringify({ email: 'x@y.z', password: 'a'.repeat(300 * 1024) });
    const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: big });
    expect(res.status).toBe(413);
  });
});
