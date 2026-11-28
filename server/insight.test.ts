import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { autoTrain } from './services/ml/autotrain';

/* Decision detail + copilot explanation (Phase 3). No ANTHROPIC_API_KEY in
   tests: the explanation must come from the model's own data. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let me: (path: string, body?: unknown) => Promise<{ status: number; data: any }>;
let tenantId = '';

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  const res = await app.request('/api/auth/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accountType: 'INDIVIDUAL', name: 'Hoa Le', email: 'hoa@shop.vn', password: 'HoaShop-2026!' }),
  });
  tenantId = (await res.json()).tenantId;
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  me = async (path, body) => {
    const sep = path.includes('?') ? '&' : '?';
    const r = await app.request(`/api${path}${sep}tenant=${tenantId}&mode=test`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  // A takeover attempt and a card-testing bot give us held and blocked decisions.
  for (const kind of ['takeover', 'bot', 'legit']) {
    const run = await me('/lab/try', { kind });
    let d = await me(`/lab/runs/${run.data.id}`);
    for (let i = 0; i < 80 && d.data.run.status === 'RUNNING'; i++) {
      await new Promise((r) => setTimeout(r, 250));
      d = await me(`/lab/runs/${run.data.id}`);
    }
  }
});

describe('decision detail and copilot', () => {
  it('explains a decision layer by layer with the model’s own explanation', async () => {
    const list = await me('/sessions');
    expect(list.data.sessions.length).toBeGreaterThan(0);
    for (const s of list.data.sessions.slice(0, 6)) {
      const r = await me(`/sessions/${s.id}/detail?locale=vi`);
      expect(r.status).toBe(200);
      expect(r.data.detail.layers.map((l: { key: string }) => l.key)).toEqual(['pulse', 'device', 'noosid', 'policy', 'model', 'review']);
      expect(r.data.explanation.source).toBe('model');
      expect(['release', 'reject', 'verify']).toContain(r.data.explanation.suggestion);
      expect(r.data.explanation.summary).toMatch(/Giao dịch/);
      // Human-scale numbers only (log-transformed features are converted back).
      expect([r.data.explanation.summary, ...r.data.explanation.points].join(' ')).not.toMatch(/\d[.,]\d{4,}/);
      expect(r.data.copilot.llm).toBe(false);
    }
    const blocked = list.data.sessions.find((s: { verdict: string }) => s.verdict === 'DENY');
    if (blocked) {
      const r = await me(`/sessions/${blocked.id}/detail?locale=en`);
      expect(r.data.detail.layers.some((l: { state: string }) => l.state === 'stopped')).toBe(true);
      expect(r.data.explanation.summary).toMatch(/payment/);
    }
  });

  it('the review queue carries an advisory suggestion and the review records it against the decision', async () => {
    // A real hold: on Amazoo the owner proposes "hold above 1 ₫", the approver approves it,
    // then a regular shopper's checkout in the Lab is held by that policy.
    const [amz] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug='amazoo'`);
    const as = async (email: string) => {
      const res = await app.request('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password: 'NoosGuard!2026-demo' }),
      });
      const cookie = res.headers.get('set-cookie')!.split(';')[0];
      return async (path: string, body?: unknown) => {
        const sep = path.includes('?') ? '&' : '?';
        const r = await app.request(`/api${path}${sep}tenant=${amz.id}&mode=test`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { status: r.status, data: await r.json().catch(() => ({})) };
      };
    };
    const owner = await as('owner@amazoo.local');
    const approver = await as('approver@amazoo.local');
    const pol = await owner('/policies', { kind: 'HOLD_ABOVE_AMOUNT', params: { amountCents: 1 }, rationale: 'Test: hold every order for review' });
    expect(pol.status).toBe(201);
    expect((await approver(`/policies/${pol.data.id}/decide`, { decision: 'approve' })).status).toBe(200);
    const run = await owner('/lab/try', { kind: 'legit' });
    expect(run.status).toBe(201);
    let d = await owner(`/lab/runs/${run.data.id}`);
    for (let i = 0; i < 80 && d.data.run.status === 'RUNNING'; i++) {
      await new Promise((r) => setTimeout(r, 250));
      d = await owner(`/lab/runs/${run.data.id}`);
    }
    const q = await owner('/sessions?review=PENDING');
    expect(q.data.sessions.length).toBeGreaterThan(0);
    const s = q.data.sessions[0];
    expect(['release', 'reject', 'verify']).toContain(s.aiSuggestion);
    const detail = await owner(`/sessions/${s.id}/detail`);
    expect(detail.data.detail.layers.find((l: { key: string }) => l.key === 'policy').state).toBe('held');
    expect((await approver(`/sessions/${s.id}/review`, { decision: 'reject', note: 'test' })).status).toBe(200);
    const [row] = await db.query<{ detail: { suggestion: string; decision: string } }>(
      `SELECT detail FROM audit_events WHERE action='review.ai_compare' AND target=$1`,
      [s.id],
    );
    expect(row.detail.decision).toBe('reject');
    expect(row.detail.suggestion).toBe(s.aiSuggestion);
  });

  it('another business cannot read the detail', async () => {
    const [other] = await db.query<{ id: string }>(`SELECT id FROM tx_sessions WHERE tenant_id <> $1 LIMIT 1`, [tenantId]);
    if (!other) return;
    expect((await me(`/sessions/${other.id}/detail`)).status).toBe(404);
  });

  it('the learning loop trains a shadow candidate when enough new labels exist, and never promotes it', async () => {
    const run = await me('/lab/runs', { scenario: 'card_testing', params: { attempts: 40, botDevices: 4, legitShare: 45, delayMs: 0 } });
    expect(run.status).toBe(201);
    let d = await me(`/lab/runs/${run.data.id}`);
    for (let i = 0; i < 120 && d.data.run.status === 'RUNNING'; i++) {
      await new Promise((r) => setTimeout(r, 250));
      d = await me(`/lab/runs/${run.data.id}`);
    }
    const out = await autoTrain(db);
    expect(out.trained.length).toBeGreaterThanOrEqual(1);
    const [m] = await db.query<{ status: string; trained_by: string }>(
      `SELECT status, trained_by FROM ai_models WHERE tenant_id=$1 ORDER BY trained_at DESC LIMIT 1`,
      [tenantId],
    );
    expect(m).toEqual({ status: 'SHADOW', trained_by: 'NoosAI auto-train' });
    // Immediately again: nothing new to learn from (and one experiment at a time).
    const count = async () => Number((await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_models WHERE tenant_id=$1`, [tenantId]))[0].n);
    const before = await count();
    await autoTrain(db);
    expect(await count()).toBe(before);
    const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_models WHERE tenant_id=$1 AND status='CHAMPION'`, [tenantId]);
    expect(Number(n)).toBe(0);
  });
});

describe('merchant API: explain and customer risk', () => {
  const KEY = 'ngk_sbx_amazoo_local_development_only_key';
  const v1 = (path: string) => app.request(`/v1${path}`, { headers: { authorization: `Bearer ${KEY}` } });

  it('explains an Amazoo decision and summarises the customer, scoped to the key', async () => {
    const [s] = await db.query<{ id: string; customer_ref: string }>(
      `SELECT s.id, s.customer_ref FROM tx_sessions s JOIN tenants t ON t.id=s.tenant_id WHERE t.slug='amazoo' AND NOT s.livemode ORDER BY s.created_at DESC LIMIT 1`,
    );
    const ex = await (await v1(`/sessions/${s.id}/explain?locale=en`)).json();
    expect(ex.layers).toHaveLength(6);
    expect(ex.explanation.source).toBe('model');
    const risk = await (await v1(`/customers/${encodeURIComponent(s.customer_ref)}/risk`)).json();
    expect(risk.counts.total).toBeGreaterThan(0);
    expect(risk.sessions[0]).toHaveProperty('verdict');
    // Another business's session is not reachable with Amazoo's key.
    const [other] = await db.query<{ id: string }>(`SELECT id FROM tx_sessions WHERE tenant_id=$1 LIMIT 1`, [tenantId]);
    expect((await v1(`/sessions/${other.id}/explain`)).status).toBe(404);
  });
});
