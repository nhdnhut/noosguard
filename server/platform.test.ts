import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';

const TEST_KEY = 'ngk_sbx_amazoo_local_development_only_key';
const LIVE_KEY = 'ngk_live_amazoo_local_development_only_key';
const PASSWORD = 'NoosGuard!2026-demo';

let db: Db;
let app: ReturnType<typeof buildApp>;

const v1 = (key: string, path: string, body?: unknown) =>
  app.request(`/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

function client(cookie: string) {
  return (path: string, body?: unknown, method?: string) =>
    app.request(`/api${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
}

async function login(email: string, password = PASSWORD) {
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  return client(res.headers.get('set-cookie')!.split(';')[0]);
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
});

describe('Self-serve onboarding', () => {
  let shop: ReturnType<typeof client>;
  let tenantId: string;

  it('signs up a business owner, creates the business and signs them in', async () => {
    const res = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ company: 'Lá Studio', name: 'Lan Nguyễn', email: 'lan@lastudio.vn', password: 'LaStudio!2026x' }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    tenantId = body.tenantId;
    expect(body.memberships[0]).toMatchObject({ role: 'OWNER', slug: 'la-studio' });
    shop = client(res.headers.get('set-cookie')!.split(';')[0]);
  });

  it('adds a site, issues test + live keys and records onboarding progress', async () => {
    expect((await shop(`/tenants/${tenantId}/sites`, { name: 'Lá Studio shop', domain: 'https://lastudio.vn', platform: 'woocommerce' })).status).toBe(201);
    const test = await (await shop(`/tenants/${tenantId}/keys`, { label: 'Server', livemode: false })).json();
    const live = await (await shop(`/tenants/${tenantId}/keys`, { label: 'Server live', livemode: true })).json();
    expect(test.key).toMatch(/^ngk_test_/);
    expect(live.key).toMatch(/^ngk_live_/);
    const { tenants } = await (await shop('/tenants')).json();
    expect(tenants).toHaveLength(1);
    expect(tenants[0].onboarding).toMatchObject({ profile: true, site: true, keys: true });

    // The new key works against the merchant API in its own mode.
    const policy = await (await v1(test.key, '/policy')).json();
    expect(policy.livemode).toBe(false);
  });

  it('keeps businesses isolated from each other', async () => {
    const [amazoo] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`);
    expect((await shop(`/overview?tenant=${amazoo.id}`)).status).toBe(403);
    expect((await shop(`/tenants/${amazoo.id}/keys`)).status).toBe(403);
  });

  it('lets an owner add a member and that member sign in with the one-time password', async () => {
    const res = await (await shop(`/tenants/${tenantId}/members`, { email: 'ops@lastudio.vn', name: 'Ops', role: 'APPROVER' })).json();
    expect(res.initialPassword).toBeTruthy();
    const ops = await login('ops@lastudio.vn', res.initialPassword);
    const me = await (await ops('/auth/me')).json();
    expect(me.memberships).toEqual([expect.objectContaining({ role: 'APPROVER' })]);
    expect((await ops(`/tenants/${tenantId}/keys`, { label: 'nope', livemode: false })).status).toBe(403);
  });
});

describe('Test / Live mode isolation', () => {
  it('never shows live traffic in test mode, or the reverse', async () => {
    await v1(LIVE_KEY, '/events', { outcome: 'declined', orderRef: 'LIVE-1' });
    await v1(TEST_KEY, '/events', { outcome: 'approved', orderRef: 'TEST-1' });
    const owner = await login('owner@amazoo.local');
    const live = await (await owner('/events?mode=live&type=payment')).json();
    const test = await (await owner('/events?mode=test&type=payment')).json();
    expect(live.events.map((e: { title: string }) => e.title).join()).toContain('LIVE-1');
    expect(test.events.map((e: { title: string }) => e.title).join()).not.toContain('LIVE-1');
  });
});

describe('Card & bank registry', () => {
  it('identifies the issuing bank from the BIN and lets the owner block a card for NoosPulse', async () => {
    await v1(TEST_KEY, '/events', {
      outcome: 'declined',
      cardBin: '970436',
      cardLast4: '1234',
      cardFingerprint: 'fp-vcb-1234-xxxxxx',
      customerRef: 'cust-vcb',
    });
    const owner = await login('owner@amazoo.local');
    const { cards } = await (await owner('/cards?q=970436')).json();
    expect(cards[0]).toMatchObject({ issuer: 'Vietcombank', brand: 'NAPAS', declines: 1 });
    const { banks } = await (await owner('/banks')).json();
    expect(banks.some((b: { issuer: string }) => b.issuer === 'Vietcombank')).toBe(true);

    expect((await owner(`/cards/${cards[0].id}`, { status: 'BLOCKED', reason: 'Confirmed stolen' })).status).toBe(200);
    const check = await (await v1(TEST_KEY, '/pulse/check', { cardBin: '970436', cardFingerprint: 'fp-vcb-1234-xxxxxx', deviceRef: 'dev-clean' })).json();
    expect(check.verdict).toBe('BLOCK');
  });
});

describe('Dashboard read models', () => {
  it('serves analytics, connection health and the event feed', async () => {
    const owner = await login('owner@amazoo.local');
    const analytics = await (await owner('/analytics?range=24h')).json();
    expect(analytics.totals.paymentEvents).toBeGreaterThan(0);
    expect(Array.isArray(analytics.series.payments)).toBe(true);
    const conn = await (await owner('/connection')).json();
    expect(conn.checks.api.status).toBe('connected');
    expect(conn.sites[0]).toMatchObject({ platform: 'amazoo' });
  });
});
