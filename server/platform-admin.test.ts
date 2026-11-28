import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';

/* Platform administration (/api/ops) and the small-business onboarding path. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let amazoo = '';
const PW = 'NoosGuard!2026-demo';
const TEST_KEY = 'ngk_sbx_amazoo_local_development_only_key';

async function session(email: string, password = PW) {
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  return client(res.headers.get('set-cookie')!.split(';')[0]);
}

function client(cookie: string) {
  return async (path: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  const [t] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`);
  amazoo = t.id;
});

describe('platform administration', () => {
  it('is closed to merchant users', async () => {
    const owner = await session('owner@amazoo.local');
    expect((await owner('/ops/overview')).status).toBe(403);
    expect((await owner('/ops/accounts')).status).toBe(403);
    expect((await owner(`/ops/accounts/${amazoo}/suspend`, { reason: 'try' })).status).toBe(403);
  });

  it('lets staff search accounts, users and transactions across businesses', async () => {
    const staff = await session('admin@noosguard.local');
    const ov = await staff('/ops/overview');
    expect(ov.status).toBe(200);
    expect(Number(ov.data.counts.accounts)).toBeGreaterThanOrEqual(1);
    const acc = await staff('/ops/accounts?q=amazoo');
    expect(acc.data.accounts.map((a: { slug: string }) => a.slug)).toContain('amazoo');
    const detail = await staff(`/ops/accounts/${amazoo}`);
    expect(detail.data.members.length).toBeGreaterThanOrEqual(2);
    const users = await staff('/ops/users?kind=merchant');
    expect(users.data.users.every((u: { role: string }) => u.role === 'MERCHANT')).toBe(true);
    expect((await staff('/ops/transactions?mode=test')).status).toBe(200);
    expect((await staff('/ops/connections')).status).toBe(200);
    expect((await staff('/ops/noosid-users')).status).toBe(200);
  });

  it('auditors can read but not act', async () => {
    const auditor = await session('auditor@noosguard.local');
    expect((await auditor('/ops/accounts')).status).toBe(200);
    expect((await auditor(`/ops/accounts/${amazoo}/suspend`, { reason: 'not allowed' })).status).toBe(403);
  });

  it('suspending an account stops its API keys and console changes; reactivating restores them', async () => {
    const staff = await session('admin@noosguard.local');
    const owner = await session('owner@amazoo.local');
    const v1 = () =>
      app.request('/v1/sessions', {
        method: 'POST',
        headers: { authorization: `Bearer ${TEST_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ orderRef: `SUSP-${Date.now()}`, amountCents: 1000, currency: 'USD', customerRef: 'user:susp' }),
      });
    expect((await v1()).status).toBe(201);
    expect((await staff(`/ops/accounts/${amazoo}/suspend`, { reason: 'chargeback investigation' })).status).toBe(200);
    expect((await v1()).status).toBe(403);
    const write = await owner(`/tenants/${amazoo}/sites?tenant=${amazoo}`, { name: 'x', domain: 'x.example.com' });
    expect(write.status).toBe(403);
    expect((await owner(`/sessions?tenant=${amazoo}&mode=test`)).status).toBe(200); // still readable
    expect((await staff(`/ops/accounts/${amazoo}/reactivate`, {})).status).toBe(200);
    expect((await v1()).status).toBe(201);
  });

  it('staff-issued reset links work once', async () => {
    const staff = await session('admin@noosguard.local');
    const created = await staff('/ops/users', { email: 'newstaff@noosguard.local', name: 'New Staff', role: 'AUDITOR' });
    expect(created.status).toBe(201);
    const reset = (password: string) =>
      app.request('/api/auth/reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: created.data.resetToken, password }),
      });
    expect((await reset('Fresh-staff-pass-1')).status).toBe(200);
    expect((await reset('Another-pass-22')).status).toBe(400);
    await session('newstaff@noosguard.local', 'Fresh-staff-pass-1');
  });
});

describe('small-business onboarding', () => {
  it('an individual seller signs up without a company and runs a test checkout', async () => {
    const res = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accountType: 'INDIVIDUAL', name: 'Lan Nguyen', email: 'lan@seller.vn', password: 'LanShop-2026' }),
    });
    expect(res.status).toBe(201);
    const { tenantId } = await res.json();
    const me = client(res.headers.get('set-cookie')!.split(';')[0]);
    const tenants = await me('/tenants');
    const mine = tenants.data.tenants.find((t: { id: string }) => t.id === tenantId);
    expect(mine.account_type).toBe('INDIVIDUAL');
    expect(mine.name).toBe('Lan Nguyen (shop)');

    const run = await me(`/lab/try?tenant=${tenantId}&mode=test`, { kind: 'stolen_card' });
    expect(run.status).toBe(201);
    let status = 'RUNNING';
    for (let i = 0; i < 60 && status === 'RUNNING'; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const d = await me(`/lab/runs/${run.data.id}?tenant=${tenantId}&mode=test`);
      status = d.data.run.status;
    }
    expect(status).toBe('DONE');
    // The bank declines the stolen card first; NoosGuard then blocks the retry itself.
    const d = await me(`/lab/runs/${run.data.id}?tenant=${tenantId}&mode=test`);
    const outcomes = [...d.data.steps].reverse().map((x: { outcome: string; layer: string }) => `${x.outcome}/${x.layer}`);
    expect(outcomes[0]).toBe('declined/issuer');
    expect(outcomes[1]).toBe('blocked/pulse');
  });

  it('every "Try it now" scenario completes and shows where it was stopped', async () => {
    const res = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accountType: 'BUSINESS', company: 'Try Co', name: 'Try Owner', email: 'try@co.vn', password: 'TryCo-2026!' }),
    });
    const { tenantId } = await res.json();
    const me = client(res.headers.get('set-cookie')!.split(';')[0]);
    const results: Record<string, string[]> = {};
    for (const kind of ['legit', 'takeover', 'bot']) {
      const run = await me(`/lab/try?tenant=${tenantId}&mode=test`, { kind });
      expect(run.status).toBe(201);
      let d = await me(`/lab/runs/${run.data.id}?tenant=${tenantId}&mode=test`);
      for (let i = 0; i < 80 && d.data.run.status === 'RUNNING'; i++) {
        await new Promise((r) => setTimeout(r, 250));
        d = await me(`/lab/runs/${run.data.id}?tenant=${tenantId}&mode=test`);
      }
      expect(d.data.run.status).toBe('DONE');
      results[kind] = d.data.steps.map((x: { outcome: string }) => x.outcome);
    }
    expect(results.legit.length).toBe(1);
    expect(results.takeover.every((o) => o !== 'approved')).toBe(true);
    expect(results.bot.some((o) => o === 'blocked' || o === 'held')).toBe(true);
  });
});
