import { beforeAll, describe, expect, it } from 'vitest';
import { TXN_FEATURES } from './services/ml/features';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { binaryMetrics, predict, train } from './services/ml/trainer';
import { contributionsGbdt, predictGbdt, trainGbdt } from './services/ml/gbdt';
import { driftReport, trainModel } from './services/ml/registry';

/* NoosAI training loop end to end: labelled traffic (Lab ground truth, review
   decisions, issuer answers) → train → shadow → maker-checker promotion →
   the champion holds risky payments for review → rollback. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let tenant = '';
const cookies: Record<string, string> = {};

async function login(email: string) {
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'NoosGuard!2026-demo' }),
  });
  cookies[email] = res.headers.get('set-cookie')!.split(';')[0];
}

const as = (email: string) => async (path: string, body?: unknown) => {
  const sep = path.includes('?') ? '&' : '?';
  const res = await app.request(`/api${path}${sep}tenant=${tenant}&mode=test`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { cookie: cookies[email], 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
};
const owner = as('owner@amazoo.local');
const approver = as('approver@amazoo.local');

async function until<T>(fn: () => Promise<T>, ok: (v: T) => boolean, ms = 90_000) {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (ok(v)) return v;
    if (Date.now() - start > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function run(scenario: string, params: Record<string, unknown>) {
  // A fixed seed makes every run identical, so the assertions do not depend on luck.
  const started = await owner('/lab/runs', { scenario, params: { delayMs: 0, seed: Number(process.env.LAB_SEED ?? 20261129), ...params } });
  expect(started.status).toBe(201);
  const done = await until(() => owner(`/lab/runs/${started.data.id}`), (r) => r.data.run.status !== 'RUNNING');
  expect(done.data.run.error).toBeNull();
  return done.data.run as { id: string; stats: Record<string, number> & { byLayer: Record<string, number> } };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  await login('owner@amazoo.local');
  await login('approver@amazoo.local');
  const me = await (await app.request('/api/auth/me', { headers: { cookie: cookies['owner@amazoo.local'] } })).json();
  tenant = me.memberships[0].tenantId;
});

describe('trainer', () => {
  it('learns a separable problem and calibrates', () => {
    const data = Array.from({ length: 400 }, (_, i) => {
      const y = i % 3 === 0 ? 1 : 0;
      const noise = Math.sin(i * 12.9898) * 0.6;
      return { x: [y ? 2 + noise : noise, y ? -1 + noise : 1 + noise], y, at: i };
    });
    const out = train(['legit', 'fraud'], ['a', 'b'], data);
    const m = binaryMetrics(
      out.validation.map((e) => predict(out.model, e.x)[1]),
      out.validation.map((e) => e.y),
    );
    expect(m.auc).toBeGreaterThan(0.95);
    expect(out.model.temperature).toBeGreaterThan(0);
    expect(out.nllCalibrated!).toBeLessThanOrEqual(out.nllUncalibrated! + 1e-9);
  });
});

describe('boosted trees', () => {
  // Fraud only when BOTH signals are on (an interaction a linear model cannot express).
  const make = (n: number, seed: number) => {
    let r = seed;
    const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    return Array.from({ length: n }, (_, i) => {
      const a = rnd() < 0.5 ? 1 : 0;
      const b = rnd() < 0.5 ? 1 : 0;
      const noise = rnd();
      const y = a && b ? (noise < 0.95 ? 1 : 0) : noise < 0.05 ? 1 : 0;
      return { x: [a, b, rnd()], y, at: i };
    });
  };

  it('learns an interaction the logistic model cannot, and explanations add up to the log-odds', () => {
    const data = make(600, 11);
    const g = trainGbdt(['legit', 'fraud'], ['geoCardMismatch', 'nightHour', 'noise'], data);
    const l = train(['legit', 'fraud'], ['geoCardMismatch', 'nightHour', 'noise'], data);
    const auc = (score: (x: number[]) => number) => binaryMetrics(g.validation.map((e) => score(e.x)), g.validation.map((e) => e.y)).auc!;
    const gAuc = auc((x) => predictGbdt(g.model, x));
    const lAuc = auc((x) => predict(l.model, x)[1]);
    expect(gAuc).toBeGreaterThan(0.9);
    expect(gAuc).toBeGreaterThan(lAuc);
    const x = [1, 1, 0.3];
    const sum = contributionsGbdt(g.model, x).reduce((a, c) => a + c.contribution, 0);
    const rootSum = g.model.trees.reduce((a, t) => a + g.model.lr * t.v, 0);
    const logit = Math.log(predictGbdt(g.model, x) / (1 - predictGbdt(g.model, x)));
    expect(g.model.base + rootSum + sum).toBeCloseTo(logit, 6);
    const c = Object.fromEntries(contributionsGbdt(g.model, x).map((k) => [k.feature, Math.abs(k.contribution)]));
    expect(c.noise).toBeLessThan(0.25 * Math.min(c.geoCardMismatch, c.nightHour));
  });
});

describe('monotone constraints', () => {
  // Data where more "good history" (feature 0) goes with fraud: an artefact the model must not learn.
  const data = Array.from({ length: 400 }, (_, i) => {
    const history = i % 10;
    const fraud = history > 6 ? 1 : i % 7 === 0 ? 1 : 0;
    return { x: [history, (i * 37) % 11], y: fraud, at: i };
  });
  it('logistic: a -1 feature never raises risk, whatever the data says', () => {
    const free = train(['legit', 'fraud'], ['history', 'noise'], data);
    const mono = train(['legit', 'fraud'], ['history', 'noise'], data, { monotone: [-1, 0] });
    const lift = (m: typeof free.model) => predict(m, [9, 5])[1] - predict(m, [0, 5])[1];
    expect(lift(free.model)).toBeGreaterThan(0.2); // unconstrained it learns the artefact
    expect(lift(mono.model)).toBeLessThanOrEqual(1e-9);
  });
  it('boosted trees: risk is non-increasing along a -1 feature', () => {
    const g = trainGbdt(['legit', 'fraud'], ['history', 'noise'], data, { monotone: [-1, 0] });
    for (const noise of [0, 5, 10]) {
      const curve = Array.from({ length: 10 }, (_, h) => predictGbdt(g.model, [h, noise]));
      for (let h = 1; h < 10; h++) expect(curve[h]).toBeLessThanOrEqual(curve[h - 1] + 1e-9);
    }
  });
});

describe('NoosAI training loop', () => {
  let candidate = '';

  it('refuses to train without enough labels', async () => {
    const r = await owner('/ml/train', {});
    expect(r.status).toBe(400);
  });

  it('collects labels from Lab ground truth, issuers and reviews', async () => {
    expect((await owner('/lab/dataset', { cards: 800, users: 60, noosidShare: 0.2, seed: 7 })).status).toBe(202);
    await until(() => owner('/lab'), (r) => r.data.dataset?.status === 'READY');
    await run('baseline', { orders: 45 });
    await run('ato', { victims: 10 });
    await run('auto_order', { orders: 14, devices: 1 });
    await run('card_testing', { attempts: 60, botDevices: 15, legitShare: 45 });
    const ml = await owner('/ml');
    expect(ml.data.labels.fraud).toBeGreaterThan(20);
    expect(ml.data.labels.legit).toBeGreaterThan(20);
    const sources = ml.data.labels.bySource.map((s: { source: string }) => s.source);
    expect(sources).toContain('lab');
    // Issuer "43 stolen card" answers blocked cards via the playbook and labelled sessions.
    expect(sources).toContain('issuer');
    expect(ml.data.runs.some((r: { key: string }) => r.key === 'stolen_card_block')).toBe(true);
  });

  it('trains a calibrated candidate with time-ordered validation', async () => {
    const r = await owner('/ml/train', {});
    expect(r.status).toBe(201);
    expect(r.data.validation.auc).toBeGreaterThan(0.85);
    candidate = r.data.id;
    const ml = await owner('/ml');
    const m = ml.data.models.find((x: { id: string }) => x.id === candidate);
    expect(m.status).toBe('CANDIDATE');
    expect(m.metrics.calibration.temperature).toBeGreaterThan(0);
    expect(m.metrics.weights.length).toBe(TXN_FEATURES.length);
  });

  it('trains a boosted-tree challenger on the same labels; it shadows next to the logistic model; drift is measured', async () => {
    const scope = { id: tenant, livemode: false };
    const out = await trainModel(db, scope, { id: null, label: 'test' }, 'gbdt');
    expect(out.version).toContain('gbdt');
    expect(out.validation.auc).toBeGreaterThan(0.8);
    const ml = await owner('/ml');
    const m = ml.data.models.find((x: { id: string }) => x.id === out.id);
    expect(m.params?.algorithm ?? m.training?.algorithm).toBeTruthy();
    expect((await owner(`/ml/models/${out.id}/shadow`, { on: true })).status).toBe(200);
    await run('baseline', { orders: 6 });
    const [row] = await db.query<{ scores: { shadow?: Record<string, { p: number }> } }>(`SELECT scores FROM tx_features WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 1`, [tenant]);
    expect(row.scores.shadow?.[out.id]?.p).toBeGreaterThanOrEqual(0);
    const drift = await driftReport(db, scope, out.id);
    expect(drift.available).toBe(true);
    expect(drift.features.length).toBe(TXN_FEATURES.length);
    expect((await owner(`/ml/models/${out.id}/shadow`, { on: false })).status).toBe(200);
  });

  it('shadow mode scores live sessions without acting', async () => {
    expect((await owner(`/ml/models/${candidate}/shadow`, { on: true })).status).toBe(200);
    const r = await run('card_testing', { attempts: 30, botDevices: 15, legitShare: 30 });
    expect(r.stats.byLayer['held:model'] ?? 0).toBe(0);
    const rep = await owner(`/ml/models/${candidate}/shadow-report`);
    expect(rep.data.sessions).toBeGreaterThan(20);
    expect(rep.data.shadowHolds).toBeGreaterThan(0);
    expect(rep.data.championHolds).toBe(0);
  });

  it('promotion needs a maker and a different checker', async () => {
    expect((await approver(`/ml/models/${candidate}/request-promotion`, {})).status).toBe(403); // approver cannot propose
    expect((await owner(`/ml/models/${candidate}/request-promotion`, {})).status).toBe(200);
    expect((await owner(`/ml/models/${candidate}/approve`, {})).status).toBe(403); // same person
    expect((await approver(`/ml/models/${candidate}/approve`, { note: 'Shadow results reviewed' })).status).toBe(200);
    const ml = await owner('/ml');
    expect(ml.data.models.find((x: { id: string }) => x.id === candidate).status).toBe('CHAMPION');
  });

  it('the champion holds the card-checker botnet for human review', async () => {
    const r = await run('card_testing', { attempts: 30, botDevices: 15, legitShare: 40 });
    expect(r.stats.byLayer['held:model']).toBeGreaterThan(5);
    // Real shoppers on the flooded BINs. Measured over seeds 1–6 with the step-up rules
    // (passkey or returning card satisfies a BIN challenge), monotone constraints and the
    // failed-attempts feature: 6 of 72 held (0–25 % per seed), 175 of 181 attack attempts
    // stopped. Guard: at most a quarter of real shoppers held on any seed.
    expect(r.stats.legitFriction ?? 0).toBeLessThanOrEqual(Math.ceil((r.stats.legitOrders ?? 0) * 0.25));
    const held = await owner('/sessions?review=PENDING');
    const byModel = held.data.sessions.filter((x: { reasons: string[] }) => x.reasons.some((r) => r.startsWith('noosai:txn risk')));
    expect(byModel.length).toBeGreaterThan(5);
    // The reviewer rejects one: that decision becomes a training label.
    expect((await approver(`/sessions/${byModel[0].id}/review`, { decision: 'reject', note: 'card-testing bot' })).status).toBe(200);
    const ml = await owner('/ml');
    expect(ml.data.labels.bySource.some((x: { source: string; label: string }) => x.source === 'review' && x.label === 'fraud')).toBe(true);
  });

  it('analyst labels and per-session explanations', async () => {
    const s = await db.query<{ session_id: string }>(`SELECT session_id FROM tx_features ORDER BY created_at DESC LIMIT 1`);
    expect((await owner(`/ml/sessions/${s[0].session_id}/label`, { label: 'legit' })).status).toBe(200);
    const ex = await owner(`/ml/sessions/${s[0].session_id}/explain`);
    expect(ex.data.scores.champion.version).toMatch(/^ng-txn-/);
    expect(ex.data.labels.map((l: { source: string }) => l.source)).toContain('analyst');
  });

  it('playbooks can be tuned, and a rollback removes the champion', async () => {
    expect((await owner('/ml/playbooks/hold_high_risk', { enabled: true, params: { threshold: 0.9 } })).status).toBe(200);
    const ml = await owner('/ml');
    expect(ml.data.playbooks.find((p: { key: string }) => p.key === 'hold_high_risk').params.threshold).toBe(0.9);
    expect((await approver('/ml/rollback', { modelId: null })).status).toBe(200);
    const after = await owner('/ml');
    expect(after.data.models.some((m: { status: string }) => m.status === 'CHAMPION')).toBe(false);
  });
});

describe('Lab dataset rebuild', () => {
  it('a second dataset replaces the first, NoosID link codes and all', async () => {
    expect((await owner('/lab/dataset', { cards: 300, users: 30, noosidShare: 0.3, seed: 8 })).status).toBe(202);
    const lab = await until(() => owner('/lab'), (r) => ['READY', 'FAILED'].includes(r.data.dataset?.status));
    expect(lab.data.dataset.error).toBeNull();
    expect(lab.data.dataset.status).toBe('READY');
    expect(lab.data.staleOrigin).toBeNull();
  });
});

describe('merchant risk overview (/v1/risk/overview)', () => {
  it('gives a merchant admin its queue, protections, model and Lab runs', async () => {
    const res = await app.request('/v1/risk/overview', { headers: { authorization: 'Bearer ngk_sbx_amazoo_local_development_only_key' } });
    expect(res.status).toBe(200);
    const o = await res.json();
    expect(o.livemode).toBe(false);
    expect(o.totals.sessions).toBeGreaterThan(50);
    expect(o.reviewQueue.length).toBeGreaterThan(0);
    expect(o.protections.pulse_blocks).toBeGreaterThan(0);
    expect(o.labRuns.length).toBeGreaterThan(0);
    const live = await (await app.request('/v1/risk/overview', { headers: { authorization: 'Bearer ngk_live_amazoo_local_development_only_key' } })).json();
    expect(live.livemode).toBe(true);
    expect(live.labRuns).toEqual([]);
  });
});
