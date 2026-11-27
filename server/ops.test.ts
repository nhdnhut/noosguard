import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { csvCell } from './routes/ops';
import { purgeExpired } from './services/retention';
import { seed } from './seed';

let db: Db;
let app: ReturnType<typeof buildApp>;
let tenant = '';

async function login(email: string) {
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'NoosGuard!2026-demo' }),
  });
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  return (path: string, body?: unknown) => {
    const sep = path.includes('?') ? '&' : '?';
    return app.request(`/api${path}${sep}tenant=${tenant}&mode=test`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  tenant = (await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`))[0].id;
});

describe('operations', () => {
  it('system health is for platform staff only and reports real state', async () => {
    const owner = await login('owner@amazoo.local');
    expect((await owner('/system/health')).status).toBe(403);
    const admin = await login('admin@noosguard.local');
    const h = await (await admin('/system/health')).json();
    expect(h.database.migrations).toBeGreaterThanOrEqual(7);
    expect(h.database.latencyMs).toBeGreaterThanOrEqual(0);
    expect(h.counts.businesses).toBe(1);
  });

  it('retention is validated, permissioned, and actually purges old telemetry', async () => {
    const owner = await login('owner@amazoo.local');
    expect((await owner('/retention', { test: 1, live: 365 })).status).toBe(400);
    expect((await owner('/retention', { test: 7, live: 400 })).status).toBe(200);
    const approver = await login('approver@amazoo.local');
    expect((await approver('/retention', { test: 30, live: 30 })).status).toBe(403);
    await db.query(
      `INSERT INTO payment_events (id, tenant_id, outcome, checkout_endpoint, signed, livemode, created_at)
       VALUES (gen_random_uuid(), $1, 'approved', 'checkout', false, false, NOW() - interval '10 days'),
              (gen_random_uuid(), $1, 'approved', 'checkout', false, false, NOW() - interval '2 days'),
              (gen_random_uuid(), $1, 'approved', 'checkout', false, true,  NOW() - interval '10 days')`,
      [tenant],
    );
    const out = await purgeExpired(db);
    expect(out.find((o) => !o.livemode)?.deleted.payment_events).toBe(1);
    const left = await db.query<{ livemode: boolean }>(`SELECT livemode FROM payment_events WHERE tenant_id=$1`, [tenant]);
    expect(left).toHaveLength(2); // the 2-day test event and the live event (live keeps 400 days)
  });

  it('CSV export is scoped, audited and safe against formula injection', async () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell('-2+3')).toBe(`"'-2+3"`);
    const owner = await login('owner@amazoo.local');
    const res = await owner('/export/sessions.csv?range=7d');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    expect((await res.text()).split('\r\n')[0]).toContain('order_ref');
    const audit = await owner('/export/audit.csv');
    expect(audit.status).toBe(200);
  });
});
