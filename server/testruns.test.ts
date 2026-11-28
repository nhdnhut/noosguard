import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { runChecks } from './services/monitor';

/* Phase 5: test-run queue (runner token), artifacts, uptime status. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let staff: (path: string, body?: unknown) => Promise<Response>;
const TOKEN = 'runner-token-for-tests-0123456789';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ng-e2e-'));

beforeAll(async () => {
  process.env.NG_RUNNER_TOKEN = TOKEN;
  process.env.NG_E2E_ARTIFACTS = dir;
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@noosguard.local', password: 'NoosGuard!2026-demo' }),
  });
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  staff = async (p, body) =>
    app.request(`/api${p}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
});

const runner = (p: string, body?: unknown, token = TOKEN) =>
  app.request(`/api/internal${p}`, {
    method: 'POST',
    headers: { 'x-ng-runner-token': token, 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });

describe('end-to-end test runs', () => {
  it('staff queue a run; only the runner token can claim and complete it; files are served without traversal', async () => {
    const q = await staff('/ops/tests/run', {});
    expect(q.status).toBe(201);
    const { id } = await q.json();
    expect((await staff('/ops/tests/run', {})).status).toBe(409); // one at a time

    expect((await runner('/tests/claim', {}, 'wrong-token')).status).toBe(403);
    const claimed = await (await runner('/tests/claim')).json();
    expect(claimed.run.id).toBe(id);
    expect((await (await runner('/tests/claim')).json()).run).toBeNull();

    fs.mkdirSync(path.join(dir, id, 'report'), { recursive: true });
    fs.writeFileSync(path.join(dir, id, 'report', 'index.html'), '<h1>report</h1>');
    const done = await runner(`/tests/${id}/complete`, { status: 'PASSED', summary: { totals: { passed: 4, failed: 0 } } });
    expect(done.status).toBe(200);

    const list = await (await staff('/ops/tests')).json();
    expect(list.runs[0]).toMatchObject({ id, status: 'PASSED', totals: { passed: 4, failed: 0 } });
    const file = await staff(`/ops/tests/${id}/files/report/index.html`);
    expect(file.status).toBe(200);
    expect(await file.text()).toContain('report');
    expect((await staff(`/ops/tests/${id}/files/..%2F..%2Fetc%2Fpasswd`)).status).toBe(404);
  });

  it('a merchant cannot see or start test runs', async () => {
    const res = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }),
    });
    const cookie = res.headers.get('set-cookie')!.split(';')[0];
    expect((await app.request('/api/ops/tests', { headers: { cookie } })).status).toBe(403);
  });
});

describe('uptime monitoring', () => {
  it('stores real check results and reports uptime only from them', async () => {
    // An unreachable target records a failure (no network needed).
    await runChecks(db, [{ name: 'Nowhere', url: 'https://127.0.0.1:9/' }]);
    const pub = await (await app.request('/api/public/status')).json();
    const t = pub.targets.find((x: { name: string }) => x.name === 'Nowhere');
    expect(t).toMatchObject({ up: false, uptime24h: 0, checks24h: 1 });
    expect(t).not.toHaveProperty('url'); // public view omits URLs
  });
});
