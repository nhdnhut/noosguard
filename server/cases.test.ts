import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';
import { openHoldCase, syncCases } from './services/cases';
import { applyOutcome } from './services/connectors';
import { detectAnomalies } from './services/anomaly';

/* Phase 9a: fraud cases — opened by holds, disputes and anomalies; worked by
   analysts; held payments released only by checkers; outcomes become labels. */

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

/** Shopper flow that ends HOLD: amount above the merchant's hold line. */
async function heldPayment(paymentRef?: string) {
  const customerRef = `c:${crypto.randomUUID()}`;
  const start = await ng.checkout.start({ orderRef: `C-${crypto.randomUUID().slice(0, 8)}`, amountCents: 90_000, currency: 'USD', customerRef });
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  await ng.devices.enroll(customerRef, publicKey.export({ format: 'jwk' }) as Record<string, unknown>);
  const sig = crypto.sign('sha256', Buffer.from(start.canonical.approve), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  const done = await ng.checkout.complete(start.sessionId, 'approve', sig);
  if (paymentRef) await ng.sessions.attachPayment(start.sessionId, paymentRef);
  return { ...done, sessionId: start.sessionId };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  ng = new NoosGuard({
    apiKey: DEV_API_KEY,
    baseUrl: 'https://ng.test',
    maxRetries: 0,
    fetch: async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : (input as Request).url);
      return app.request(url.pathname + url.search, init as RequestInit);
    },
  });
  cookies.owner = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
  cookies.approver = await login('approver@amazoo.local', 'NoosGuard!2026-demo');
  for (const role of ['ANALYST', 'VIEWER'] as const) {
    const r = await call('owner', 'POST', `/tenants/${tenantId}/members`, { email: `${role.toLowerCase()}@cases.test`, name: `Case ${role}`, role });
    const j = await r.json();
    cookies[role.toLowerCase()] = await login(`${role.toLowerCase()}@cases.test`, j.initialPassword);
  }
  await call('owner', 'PUT', '/settings/protection', { preset: 'custom', holdAboveCents: 50_000, holdNewDeviceMinutes: null });
});

describe('cases open by themselves', () => {
  it('a held payment gets one case (idempotent), with priority and a 4-hour due time', async () => {
    const held = await heldPayment();
    expect(held.verdict).toBe('HOLD');
    const a = (await openHoldCase(db, { tenantId, livemode: false, sessionId: held.sessionId, orderRef: 'x', reasons: [] }))!;
    const b = (await openHoldCase(db, { tenantId, livemode: false, sessionId: held.sessionId, orderRef: 'x', reasons: [] }))!;
    expect(b.id).toBe(a.id);
    const [c] = await db.query<{ priority: number; hours: number }>(`SELECT priority, EXTRACT(EPOCH FROM due_at - created_at)/3600 AS hours FROM cases WHERE id=$1`, [a.id]);
    expect(c.priority).toBeGreaterThan(20);
    expect(Math.round(Number(c.hours))).toBe(4);
  });

  it('upkeep opens cases for holds that have none, and closes cases whose payment was decided elsewhere', async () => {
    const held = await heldPayment();
    await syncCases(db);
    const [c] = await db.query<{ id: string }>(`SELECT id FROM cases WHERE session_id=$1 AND kind='HOLD'`, [held.sessionId]);
    expect(c).toBeTruthy();
    expect((await call('approver', 'POST', `/sessions/${held.sessionId}/review`, { decision: 'release' })).status).toBe(200);
    await syncCases(db);
    const [after] = await db.query<{ status: string; resolution: string }>(`SELECT status, resolution FROM cases WHERE id=$1`, [c.id]);
    expect(after).toEqual({ status: 'RESOLVED', resolution: 'decided_elsewhere' });
  });

  it('Sandbox Lab holds open no case; an old hold picked up late is due from the payment time but pages nobody', async () => {
    expect(await openHoldCase(db, { tenantId, livemode: false, sessionId: crypto.randomUUID(), orderRef: 'LAB-1', reasons: [] })).toBeNull();
    const held = await heldPayment();
    await db.query(`UPDATE tx_sessions SET created_at = NOW() - interval '2 days' WHERE id=$1`, [held.sessionId]);
    await db.query(`DELETE FROM cases WHERE session_id=$1`, [held.sessionId]);
    await syncCases(db);
    const [c] = await db.query<{ overdue: boolean; notified: boolean }>(
      `SELECT due_at < NOW() AS overdue, overdue_notified_at IS NOT NULL AS notified FROM cases WHERE session_id=$1 AND kind='HOLD'`,
      [held.sessionId],
    );
    expect(c).toEqual({ overdue: true, notified: true });
  });

  it('a provider fraud dispute opens a DISPUTE case; a dispute won adds to its timeline', async () => {
    const ref = `pi_case_${crypto.randomUUID().slice(0, 8)}`;
    const p = await heldPayment(ref);
    const conn = { id: crypto.randomUUID(), tenant_id: tenantId, livemode: false };
    await applyOutcome(db, conn, { label: 'fraud', refs: [ref], why: 'stripe dispute: fraudulent' });
    const [c] = await db.query<{ id: string; kind: string }>(`SELECT id, kind FROM cases WHERE session_id=$1 AND kind='DISPUTE'`, [p.sessionId]);
    expect(c.kind).toBe('DISPUTE');
    await applyOutcome(db, conn, { label: 'legit', refs: [ref], why: 'stripe dispute won' });
    const notes = await db.query<{ body: string }>(`SELECT body FROM case_events WHERE case_id=$1 AND kind='note'`, [c.id]);
    expect(notes.map((n) => n.body).join(' ')).toContain('dispute won');
  });

  it('an anomaly alert opens an ANOMALY case', async () => {
    await call('owner', 'POST', '/settings/lists', { list: 'block', kind: 'email_domain', value: 'casesburst.test' });
    for (let i = 0; i < 6; i++) {
      await ng.checkout.start({ orderRef: `CB-${i}-${Date.now()}`, amountCents: 900, currency: 'USD', customerRef: `c:${crypto.randomUUID()}`, customerEmail: `x${i}@casesburst.test` });
    }
    await detectAnomalies(db);
    const rows = await db.query(`SELECT 1 FROM cases WHERE tenant_id=$1 AND kind='ANOMALY'`, [tenantId]);
    expect(rows.length).toBeGreaterThan(0);
  });
});

describe('case numbers', () => {
  it('count per business and stay unique when cases open at the same time', async () => {
    const starts = await Promise.all(
      [0, 1, 2, 3, 4].map((i) => ng.checkout.start({ orderRef: `N-${i}-${Date.now()}`, amountCents: 1000, currency: 'USD', customerRef: `c:${crypto.randomUUID()}` })),
    );
    await Promise.all(starts.map((s) => call('owner', 'POST', '/cases', { sessionId: s.sessionId })));
    const rows = await db.query<{ number: number }>(`SELECT number FROM cases WHERE tenant_id=$1`, [tenantId]);
    expect(new Set(rows.map((r) => Number(r.number))).size).toBe(rows.length);
    expect(Math.min(...rows.map((r) => Number(r.number)))).toBe(1);
  });
});

describe('working a case', () => {
  it('roles: analyst works it but cannot release; approver releases; viewer only reads; every step is audited', async () => {
    const held = await heldPayment();
    const { id } = (await openHoldCase(db, { tenantId, livemode: false, sessionId: held.sessionId, orderRef: 'r', reasons: [] }))!;
    const list = await (await call('viewer', 'GET', '/cases')).json();
    expect(list.cases.some((c: { id: string }) => c.id === id)).toBe(true);
    expect(list.can).toEqual({ work: false, review: false });
    expect((await call('viewer', 'POST', `/cases/${id}/assign`, { assigneeId: null })).status).toBe(403);

    const me = await (await call('analyst', 'GET', `/cases/${id}`)).json();
    const analystId = me.me as string;
    expect((await call('analyst', 'POST', `/cases/${id}/assign`, { assigneeId: analystId })).status).toBe(200);
    expect((await call('analyst', 'POST', `/cases/${id}/notes`, { body: 'Called the customer, no answer.', mentions: [analystId] })).status).toBe(200);
    expect((await call('analyst', 'POST', `/cases/${id}/resolve`, { resolution: 'approve' })).status).toBe(403);
    expect((await call('analyst', 'POST', `/cases/${id}/resolve`, { resolution: 'no_action' })).status).toBe(409); // still held

    expect((await call('approver', 'POST', `/cases/${id}/resolve`, { resolution: 'approve', note: 'Customer confirmed by phone.' })).status).toBe(200);
    const s = await ng.sessions.get(held.sessionId);
    expect(s.review?.status).toBe('RELEASED');
    const detail = await (await call('owner', 'GET', `/cases/${id}`)).json();
    expect(detail.case).toMatchObject({ status: 'RESOLVED', resolution: 'approve', assignee: { email: 'analyst@cases.test' } });
    expect(detail.timeline.map((e: { kind: string }) => e.kind)).toEqual(['opened', 'assign', 'note', 'resolve']);
    expect((await call('analyst', 'POST', `/cases/${id}/reopen`, {})).status).toBe(409); // a release cannot be undone
    const audit = await (await call('owner', 'GET', '/audit?format=csv')).text();
    expect(audit).toContain('case.assign');
    expect(audit).toContain('case.resolve');
  });

  it('confirming fraud on a manual case writes an analyst label; reopening keeps the history', async () => {
    const start = await ng.checkout.start({ orderRef: `M-${Date.now()}`, amountCents: 1200, currency: 'USD', customerRef: `c:${crypto.randomUUID()}` });
    const opened = await (await call('analyst', 'POST', '/cases', { sessionId: start.sessionId, note: 'Customer says the card was stolen.' })).json();
    expect((await call('analyst', 'POST', `/cases/${opened.id}/resolve`, { resolution: 'fraud_confirmed' })).status).toBe(200);
    const [l] = await db.query<{ source: string; label: string }>(`SELECT source, label FROM ai_labels WHERE session_id=$1`, [start.sessionId]);
    expect(l).toEqual({ source: 'analyst', label: 'fraud' });
    expect((await call('analyst', 'POST', `/cases/${opened.id}/reopen`, { note: 'More info came in.' })).status).toBe(200);
    const d = await (await call('analyst', 'GET', `/cases/${opened.id}`)).json();
    expect(d.case.status).toBe('INVESTIGATING');
    expect(d.timeline.map((e: { kind: string }) => e.kind)).toEqual(['opened', 'resolve', 'reopened']);
  });

  it('evidence: files are type-checked, size-limited and only downloadable as attachments', async () => {
    const start = await ng.checkout.start({ orderRef: `E-${Date.now()}`, amountCents: 1500, currency: 'USD', customerRef: `c:${crypto.randomUUID()}` });
    const { id } = await (await call('owner', 'POST', '/cases', { sessionId: start.sessionId })).json();
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
    expect((await call('owner', 'POST', `/cases/${id}/evidence`, { file: { name: 'fake.png', type: 'image/png', base64: Buffer.from('<script>').toString('base64') } })).status).toBe(400);
    expect((await call('owner', 'POST', `/cases/${id}/evidence`, { file: { name: 'x.html', type: 'text/html', base64: 'PGgxPg==' } })).status).toBe(400);
    expect((await call('owner', 'POST', `/cases/${id}/evidence`, { url: 'http://insecure.test' })).status).toBe(400);
    expect((await call('owner', 'POST', `/cases/${id}/evidence`, { text: 'Tracking VN123 delivered', file: { name: 'pod.png', type: 'image/png', base64: png.toString('base64') } })).status).toBe(201);
    const d = await (await call('owner', 'GET', `/cases/${id}`)).json();
    const ev = d.timeline.find((e: { kind: string }) => e.kind === 'evidence');
    const dl = await call('owner', 'GET', `/cases/${id}/files/${ev.id}`);
    expect(dl.headers.get('content-disposition')).toMatch(/^attachment/);
    expect(Buffer.from(await dl.arrayBuffer()).equals(png)).toBe(true);
  });

  it('the evidence pack holds only recorded facts and lists what is missing', async () => {
    const ref = `pi_pack_${crypto.randomUUID().slice(0, 8)}`;
    const p = await heldPayment(ref);
    await applyOutcome(db, { id: crypto.randomUUID(), tenant_id: tenantId, livemode: false }, { label: 'fraud', refs: [ref], why: 'stripe dispute: fraudulent' });
    const [{ id }] = await db.query<{ id: string }>(`SELECT id FROM cases WHERE session_id=$1 AND kind='DISPUTE'`, [p.sessionId]);
    const pack = await (await call('owner', 'GET', `/cases/${id}/evidence-pack`)).json();
    expect(pack.transaction).toMatchObject({ paymentRef: ref, amountCents: 90_000, currency: 'USD' });
    expect(pack.authentication.method).toBe('device_key');
    expect(pack.authentication.device.enrolledAt).toBeTruthy();
    expect(pack.missing).toEqual(expect.arrayContaining(['shopper_location', 'merchant_evidence (shipping proof, customer messages)']));
    expect(pack.labels.map((l: { source: string }) => l.source)).toContain('issuer');
  });

  it('overdue cases notify once; another business cannot read them', async () => {
    const start = await ng.checkout.start({ orderRef: `O-${Date.now()}`, amountCents: 1500, currency: 'USD', customerRef: `c:${crypto.randomUUID()}` });
    const { id } = await (await call('owner', 'POST', '/cases', { sessionId: start.sessionId })).json();
    await db.query(`UPDATE cases SET due_at = NOW() - interval '1 minute' WHERE id=$1`, [id]);
    expect((await syncCases(db)).overdue).toBeGreaterThanOrEqual(1);
    await syncCases(db);
    expect(await db.query(`SELECT 1 FROM case_events WHERE case_id=$1 AND kind='overdue'`, [id])).toHaveLength(1);
    const list = await (await call('owner', 'GET', '/cases?overdue=1')).json();
    expect(list.counts.overdue).toBeGreaterThanOrEqual(1);
    const [other] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE id <> $1 LIMIT 1`, [tenantId]);
    if (other) {
      const r = await app.request(`/api/cases/${id}?tenant=${other.id}&mode=test`, { headers: { cookie: cookies.owner } });
      expect([403, 404]).toContain(r.status);
    }
  });
});
