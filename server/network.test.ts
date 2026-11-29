import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';
import { personalisedRank } from './services/graph';

/* Phase 13: the transaction network, its analysis and actions; NoosAI map/risk/pipeline. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let tenantId = '';
let cookie = '';
const call = (method: string, path: string, body?: unknown) =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=test`, {
    method,
    headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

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
  const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }) });
  cookie = res.headers.get('set-cookie')!.split(';')[0];
  await db.query(`INSERT INTO bin_directory (prefix, brand, issuer, country) VALUES ('411111','VISA','Test Bank','US') ON CONFLICT DO NOTHING`);
});

describe('personalised rank', () => {
  it('risk flows from a seed to its neighbours and fades with distance', () => {
    const r = personalisedRank(['a', 'b', 'c', 'd'], [['a', 'b', 1], ['b', 'c', 1], ['c', 'd', 1]], new Set(['a']));
    expect(r.get('a')!).toBeGreaterThan(r.get('b')!);
    expect(r.get('b')!).toBeGreaterThan(r.get('d')!);
  });
});

describe('transaction network', () => {
  it('three customers sharing one card form a ring; a fraud label raises its risk; actions block and open a case', async () => {
    const tag = crypto.randomUUID().slice(0, 6);
    const card = { bin: '411111', last4: '4242', fingerprint: crypto.randomBytes(12).toString('hex') };
    const refs = [0, 1, 2].map((i) => `user:ring-${tag}-${i}`);
    let first = '';
    for (const ref of refs) {
      const s = await ng.checkout.start({ orderRef: `RING-${tag}-${ref.slice(-1)}`, amountCents: 5000, currency: 'USD', customerRef: ref, card });
      first ||= s.sessionId;
    }
    await call('POST', `/ml/sessions/${first}/label`, { label: 'fraud' });
    const g = await (await call('GET', '/network?days=1&min=2')).json();
    const ring = g.clusters.find((k: { customers: number; ring: boolean }) => k.customers >= 3 && k.ring);
    expect(ring).toBeTruthy();
    expect(ring.maxCustomersOnCard).toBeGreaterThanOrEqual(3);
    expect(ring.fraud).toBeGreaterThanOrEqual(1);
    expect(ring.analysis.level).toBe('high');
    expect(ring.analysis.facts.join(' ')).toMatch(/card_shared:3/);
    const ranked = g.nodes.filter((n: { cluster: number; kind: string }) => n.cluster === ring.id && n.kind === 'customer') as Array<{ label: string; rank: number }>;
    const seeded = ranked.find((n) => n.label === refs[0])!;
    const others = ranked.filter((n) => n.label !== refs[0]);
    expect(others.every((n) => n.rank > 0 && n.rank < seeded.rank)).toBe(true);

    const blocked = await (await call('POST', '/network/actions', { action: 'block_customers', customers: [...refs, 'user:not-ours'], note: 'card ring' })).json();
    expect(blocked.blocked).toBe(3);
    const opened = await call('POST', '/network/actions', { action: 'open_case', customers: refs, note: 'card ring' });
    expect(opened.status).toBe(201);
    expect((await call('POST', '/network/actions', { action: 'block_customers', customers: ['cust_deadbeef'], note: 'x' })).status).toBe(400);
  });

  it('NoosAI map, risk and pipeline analyses answer from the business’s own sessions', async () => {
    const map = await (await call('GET', '/noosai/map?days=7')).json();
    expect(map.basis).toMatch(/Shopper country/);
    const risk = await (await call('GET', '/noosai/risk?days=7')).json();
    expect(risk.mix.sessions).toBeGreaterThanOrEqual(3);
    const pipe = await (await call('GET', '/noosai/pipeline?days=7')).json();
    expect(pipe.steps.map((s: { key: string }) => s.key)).toEqual(['pulse', 'device', 'noosid', 'lists', 'model', 'verdict', 'review', 'labels', 'training']);
    expect(pipe.steps.find((s: { key: string }) => s.key === 'labels').count).toBeGreaterThanOrEqual(1);
  });
});
