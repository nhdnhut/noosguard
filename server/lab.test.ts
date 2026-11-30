import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { luhnComplete, luhnValid } from './services/lab/dataset';
import { seed } from './seed';

/* Sandbox Lab end to end: a (small) synthetic dataset, then every attack
   scenario through the real public API, checking which defence stopped it. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let cookie = '';
let tenant = '';

const api = async (path: string, body?: unknown, mode = 'test') => {
  const sep = path.includes('?') ? '&' : '?';
  const res = await app.request(`/api${path}${sep}tenant=${tenant}&mode=${mode}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
};

async function until<T>(fn: () => Promise<T>, ok: (v: T) => boolean, ms = 60_000) {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (ok(v)) return v;
    if (Date.now() - start > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function run(scenario: string, params: Record<string, unknown> = {}) {
  const started = await api('/lab/runs', { scenario, params: { delayMs: 0, ...params } });
  expect(started.status).toBe(201);
  const done = await until(
    () => api(`/lab/runs/${started.data.id}`),
    (r) => r.data.run.status !== 'RUNNING',
  );
  expect(done.data.run.error).toBeNull();
  expect(done.data.run.status).toBe('DONE');
  return done.data.run as { id: string; stats: Record<string, number> & { byLayer: Record<string, number> }; artifacts: { exposedCards: unknown[]; attackerDevices: string[] } };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0];
  const me = await (await app.request('/api/auth/me', { headers: { cookie } })).json();
  tenant = me.memberships[0].tenantId;
});

describe('Sandbox Lab', () => {
  it('Luhn helpers', () => {
    expect(luhnValid('4111111111111111')).toBe(true);
    expect(luhnValid(luhnComplete('970436123456789'))).toBe(true);
  });

  it('refuses to run in Live mode', async () => {
    expect((await api('/lab/dataset', { cards: 100, users: 20 }, 'live')).status).toBe(400);
  });

  it('generates synthetic cards, shoppers and virtual phones (some with NoosID)', async () => {
    expect((await api('/lab/dataset', { cards: 400, users: 30, noosidShare: 0.25, seed: 42 })).status).toBe(202);
    const lab = await until(() => api('/lab'), (r) => r.data.dataset?.status !== 'GENERATING');
    expect(lab.data.dataset).toMatchObject({ status: 'READY', card_count: 400, user_count: 30 });
    expect(lab.data.dataset.noosid_count).toBeGreaterThan(5);
    const cards = await api('/lab/cards');
    expect(cards.data.total).toBe(400);
    expect(cards.data.cards[0]).not.toHaveProperty('pan');
    const users = await api('/lab/users');
    expect(users.data.users.some((u: { noosid: boolean }) => u.noosid)).toBe(true);
  });

  it('legit shoppers pay with their phones', async () => {
    const r = await run('baseline', { orders: 12 });
    expect(r.stats.legitOrders).toBe(12);
    expect(r.stats.legitApproved).toBeGreaterThan(4);
    expect(r.stats.legitFriction ?? 0).toBe(0);
  });

  it('card checker from one device: NoosPulse blocks after the 4th card', async () => {
    const r = await run('card_testing', { attempts: 12, botDevices: 1 });
    expect(r.stats.attackStopped).toBeGreaterThanOrEqual(9);
    expect(r.stats.byLayer['blocked:pulse']).toBeGreaterThanOrEqual(9);
  });

  it('checkout bot: device velocity challenges, then blocks', async () => {
    const r = await run('auto_order', { orders: 20, devices: 1 });
    expect(r.stats.byLayer['held:pulse']).toBeGreaterThan(0);
    expect(r.stats.byLayer['blocked:pulse']).toBeGreaterThan(0);
  });

  it('account takeover fails: device binding and the owner’s NoosID refusal', async () => {
    const r = await run('ato', { victims: 8 });
    expect(r.stats.takeoversSucceeded ?? 0).toBe(0);
    expect(r.stats.takeoversStopped).toBe(8);
    expect((r.stats.byLayer['denied:binding'] ?? 0) + (r.stats.byLayer['denied:customer'] ?? 0)).toBe(8);
  });

  it('skimmer is detected; blocking exposed cards stops the cash-out', async () => {
    const sk = await run('skimmer', { victims: 5 });
    expect(sk.stats.exposedCards).toBe(5);
    expect(sk.stats.shieldAlerts).toBeGreaterThanOrEqual(2);
    expect(sk.stats.byLayer['detected:shield']).toBe(2);
    const alerts = await api('/events?type=shield');
    expect(alerts.data.events.length).toBeGreaterThanOrEqual(2);
    expect((await api(`/lab/runs/${sk.id}/block-cards`, {})).data.blocked).toBe(5);
    const co = await run('cashout', { fromRun: sk.id, devices: 5 });
    expect(co.stats.fraudApproved ?? 0).toBe(0);
    expect(co.stats.byLayer['blocked:pulse']).toBe(5);
  });

  it('blocking an attacker device stops it on the next attempt', async () => {
    const first = await run('card_testing', { attempts: 2, botDevices: 1 });
    expect((await api(`/lab/runs/${first.id}/block-devices`, {})).data.blocked).toBe(1);
    const list = await api('/blocked-devices');
    expect(list.data.devices.map((d: { device_ref: string }) => d.device_ref)).toContain(first.artifacts.attackerDevices[0]);
    // The Lab key is revoked once the run ends.
    const keys = await db.query<{ revoked_at: Date | null }>(`SELECT k.revoked_at FROM api_keys k JOIN lab_runs r ON r.api_key_id=k.id WHERE r.id=$1`, [first.id]);
    expect(keys[0].revoked_at).not.toBeNull();
  });

  it('the NoosAI baseline learns from Lab ground truth only and scores businesses without a champion', async () => {
    const { trainBaseline, activeBaseline } = await import('./services/ml/baseline');
    const r = await trainBaseline(db, { id: null, label: 'test' }, { minExamples: 10, minPerClass: 2 });
    expect(r.trained).toBe(true);
    expect((await activeBaseline(db))?.version).toMatch(/^ng-baseline-/);
    const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_models WHERE status='CHAMPION'`);
    expect(Number(n)).toBe(0);
    await run('baseline', { orders: 3 });
    const [row] = await db.query<{ scores: { champion?: { baseline?: boolean; version: string } } }>(`SELECT scores FROM tx_features ORDER BY created_at DESC LIMIT 1`);
    expect(row.scores.champion).toMatchObject({ baseline: true, version: expect.stringMatching(/^ng-baseline-/) });
    // Advisory only: a baseline score never holds a payment.
    const held = await db.query(`SELECT 1 FROM tx_sessions WHERE reasons::text LIKE '%ng-baseline-%'`);
    expect(held).toHaveLength(0);
  });
});
