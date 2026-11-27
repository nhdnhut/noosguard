import { webcrypto } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { uuid } from './lib/crypto';
import { seed } from './seed';
import { runAiCycle } from './services/ai';

const API_KEY = 'ngk_sbx_amazoo_local_development_only_key';
const PASSWORD = 'NoosGuard!2026-demo';

let db: Db;
let app: ReturnType<typeof buildApp>;

const api = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  app.request(`/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${API_KEY}`, 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function login(email: string) {
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  const cookie = res.headers.get('set-cookie')!.split(';')[0];
  return (path: string, body?: unknown) =>
    app.request(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
}

async function newDevice() {
  const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const jwk = await webcrypto.subtle.exportKey('jwk', pair.publicKey);
  const sign = async (msg: string) =>
    Buffer.from(
      await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(msg)),
    ).toString('base64url');
  return { pair, jwk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, sign };
}

async function checkout(customerRef: string, device: Awaited<ReturnType<typeof newDevice>>, amountCents = 12900) {
  const created = await api('/sessions', { orderRef: `AMZ-${uuid().slice(0, 8)}`, amountCents, currency: 'USD', customerRef });
  expect(created.status).toBe(201);
  const { session } = await created.json();
  const enr = await api('/devices/enroll', { customerRef, publicJwk: device.jwk });
  expect([200, 201]).toContain(enr.status);
  const sig = await device.sign(session.canonical.approve);
  const res = await api(`/sessions/${session.id}/decide`, { action: 'approve', signature: sig });
  return { session, res, body: await res.json() };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
});

describe('NoosID + API contract', () => {
  it('rejects requests without a valid API key', async () => {
    const res = await app.request('/v1/policy', { headers: { authorization: 'Bearer ngk_wrong' } });
    expect(res.status).toBe(401);
  });

  it('enrolls a non-extractable P-256 key and allows a correctly signed approval', async () => {
    const device = await newDevice();
    expect(device.pair.privateKey.extractable).toBe(false);
    const { res, body, session } = await checkout('cust-allow', device);
    expect(res.status).toBe(200);
    expect(body.verdict).toBe('ALLOW');
    expect(session.canonical.approve.split('\n')).toHaveLength(10);
  });

  it('denies a signature over a tampered amount', async () => {
    const device = await newDevice();
    const created = await (await api('/sessions', { orderRef: 'AMZ-T1', amountCents: 5000, currency: 'USD', customerRef: 'cust-tamper' })).json();
    await api('/devices/enroll', { customerRef: 'cust-tamper', publicJwk: device.jwk });
    const forged = created.session.canonical.approve.replace('amount=5000', 'amount=1');
    const res = await api(`/sessions/${created.session.id}/decide`, { action: 'approve', signature: await device.sign(forged) });
    const body = await res.json();
    expect(body.verdict).toBe('DENY');
    expect(body.reasons).toContain('signature_invalid');
  });

  it('records a signed customer deny as DENY', async () => {
    const device = await newDevice();
    const created = await (await api('/sessions', { orderRef: 'AMZ-D1', amountCents: 5000, currency: 'USD', customerRef: 'cust-deny' })).json();
    await api('/devices/enroll', { customerRef: 'cust-deny', publicJwk: device.jwk });
    const res = await api(`/sessions/${created.session.id}/decide`, {
      action: 'deny',
      signature: await device.sign(created.session.canonical.deny),
    });
    expect((await res.json()).reasons).toContain('customer_denied_on_device');
  });

  it('keeps one active key per account until unlinked', async () => {
    const a = await newDevice();
    const b = await newDevice();
    expect((await api('/devices/enroll', { customerRef: 'cust-one', publicJwk: a.jwk })).status).toBe(201);
    expect((await api('/devices/enroll', { customerRef: 'cust-one', publicJwk: b.jwk })).status).toBe(409);
    expect((await api('/devices/unlink', { customerRef: 'cust-one' })).status).toBe(200);
    expect((await api('/devices/enroll', { customerRef: 'cust-one', publicJwk: b.jwk })).status).toBe(201);
  });

  it('replays an idempotent create and rejects a changed body with 409', async () => {
    const body = { orderRef: 'AMZ-IDEM', amountCents: 2500, currency: 'USD', customerRef: 'cust-idem' };
    const one = await api('/sessions', body, { 'idempotency-key': 'idem-1' });
    const two = await api('/sessions', body, { 'idempotency-key': 'idem-1' });
    expect((await one.json()).session.id).toBe((await two.json()).session.id);
    expect(two.headers.get('idempotent-replayed')).toBe('true');
    const three = await api('/sessions', { ...body, amountCents: 1 }, { 'idempotency-key': 'idem-1' });
    expect(three.status).toBe(409);
  });

  it('rejects private key material at enrollment', async () => {
    const res = await api('/devices/enroll', { customerRef: 'x', publicJwk: { kty: 'EC', crv: 'P-256', x: 'a', y: 'b', d: 'c' } });
    expect(res.status).toBe(400);
  });
});

describe('NoosPulse', () => {
  it('blocks a device cycling through distinct cards (card testing)', async () => {
    let last = '';
    for (let i = 0; i < 4; i++) {
      const res = await api('/pulse/check', { cardBin: '424242', cardFingerprint: `fp-card-${i}-xxxx`, deviceRef: 'dev-tester' });
      last = (await res.json()).verdict;
    }
    expect(last).toBe('BLOCK');
  });

  it('denies a session at create time when Pulse blocks', async () => {
    const res = await api('/sessions', {
      orderRef: 'AMZ-P1',
      amountCents: 100,
      currency: 'USD',
      customerRef: 'cust-p',
      deviceRef: 'dev-tester',
      card: { bin: '424242', last4: '0005', fingerprint: 'fp-card-5-xxxx' },
    });
    const body = await res.json();
    expect(body.session.verdict).toBe('DENY');
    expect(body.pulse.verdict).toBe('BLOCK');
  });
});

describe('NoosAI + human-in-the-loop', () => {
  it('drafts a review policy from a decline cluster; maker-checker activates it; new devices are held', async () => {
    for (let i = 0; i < 32; i++) {
      await api('/events', {
        outcome: i % 8 < 3 ? 'declined' : 'approved',
        deviceRef: `dev-${i % 3}`,
        checkoutEndpoint: `checkout-${i % 3}`,
        signed: i % 2 === 0,
      });
    }
    await runAiCycle(db);

    const analyst = await login('analyst@noosguard.local');
    const ai = await (await analyst('/ai')).json();
    expect(ai.live.prediction.predictedClass).toBe('review');
    const draft = ai.proposals.find((p: { status: string }) => p.status === 'DRAFT');
    expect(draft.kind).toBe('HOLD_NEW_DEVICES');

    // An analyst cannot approve their own proposal.
    expect((await analyst(`/policies/${draft.id}/submit`, {})).status).toBe(200);
    expect((await analyst(`/policies/${draft.id}/decide`, { decision: 'approve' })).status).toBe(403);

    const approver = await login('approver@amazoo.local');
    expect((await approver(`/policies/${draft.id}/decide`, { decision: 'approve' })).status).toBe(200);

    const { body } = await checkout('cust-new-device', await newDevice());
    expect(body.verdict).toBe('HOLD');

    // Analysts cannot release held orders; the merchant approver can.
    expect((await analyst(`/sessions/${body.id}/review`, { decision: 'release' })).status).toBe(403);
    const released = await approver(`/sessions/${body.id}/review`, { decision: 'release', note: 'Verified by phone' });
    expect((await released.json()).review.status).toBe('RELEASED');

    const hooks = await db.query<{ event: string }>(`SELECT event FROM webhook_deliveries`);
    expect(hooks.map((h) => h.event)).toEqual(expect.arrayContaining(['policy.activated', 'session.held', 'session.released']));
  });

  it('never drafts a customer hold for a gateway outage window', async () => {
    const tenant = (await db.query<{ id: string }>(`SELECT id FROM tenants`))[0];
    await db.query(`DELETE FROM payment_events`);
    await db.query(`DELETE FROM policy_proposals WHERE status <> 'APPROVED'`);
    for (let i = 0; i < 38; i++) {
      await api('/events', { outcome: i < 19 ? 'gateway_error' : i < 22 ? 'declined' : 'approved', deviceRef: `d-${i}`, signed: i < 8 });
    }
    await runAiCycle(db);
    const drafts = await db.query<{ kind: string }>(`SELECT kind FROM policy_proposals WHERE tenant_id=$1 AND status='DRAFT'`, [tenant.id]);
    expect(drafts.map((d) => d.kind)).toEqual(['OPS_INCIDENT']);
  });
});

describe('NoosShield', () => {
  it('learns a page inventory, then alerts on a newly injected foreign script', async () => {
    const [t] = await db.query<{ publishable_key: string }>(`SELECT publishable_key FROM tenants`);
    const beacon = (b: object, origin: string | null = 'http://localhost:3000') =>
      app.request(`/v1/shield/beacon?pk=${t.publishable_key}`, {
        method: 'POST',
        body: JSON.stringify(b),
        headers: origin ? { origin } : {},
      });
    // Forged telemetry (no Origin, or a foreign one) is refused (security review E-10).
    expect((await beacon({ page: '/x', origin: 'http://localhost:3000', kind: 'inventory' }, null)).status).toBe(403);
    expect((await beacon({ page: '/x', origin: 'https://evil.example', kind: 'inventory' }, 'https://evil.example')).status).toBe(403);
    await beacon({ page: '/checkout/card-gateway/:id', origin: 'http://localhost:3000', kind: 'inventory', scripts: [{ src: 'http://localhost:3000/app.js', hash: 'aa' }] });
    await db.query(`UPDATE shield_scripts SET first_seen = NOW() - interval '5 minutes'`);
    await beacon({
      page: '/checkout/card-gateway/:id',
      origin: 'http://localhost:3000',
      kind: 'mutation',
      scripts: [{ src: 'https://skimmer.example/collect.js' }],
      mutation: { type: 'script_added', detail: 'https://skimmer.example/collect.js' },
    });
    const alerts = await db.query<{ kind: string; severity: string }>(`SELECT kind, severity FROM shield_alerts`);
    expect(alerts).toEqual(expect.arrayContaining([{ kind: 'NEW_SCRIPT', severity: 'high' }]));
  });
});

describe('Console access control', () => {
  it('requires the CSRF header on mutations and blocks auditors from writes', async () => {
    const auditor = await login('auditor@noosguard.local');
    expect((await auditor('/audit')).status).toBe(200);
    expect((await auditor('/tenants', { slug: 'x-co', name: 'X Co' })).status).toBe(403);
  });
});
