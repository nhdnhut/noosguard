import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { autoDecideHeld } from './services/autodecide';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';

/* Phase 6d: protection presets, lists in the decision path, auto-decide timer,
   payment connectors turning real disputes into labels. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let cookie = '';
let tenantId = '';

const consoleCall = (method: string, path: string, body?: unknown) =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=test`, {
    method,
    headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** A full shopper flow through the SDK: start, enroll a fresh device key, sign. */
async function pay(customerRef: string, amountCents: number, extra: Record<string, unknown> = {}) {
  const start = await ng.checkout.start({ orderRef: `S-${crypto.randomUUID().slice(0, 8)}`, amountCents, currency: 'USD', customerRef, ...extra });
  if (start.next === 'deny') return { verdict: 'DENY' as const, reasons: start.reasons, sessionId: start.sessionId };
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  await ng.devices.enroll(customerRef, publicKey.export({ format: 'jwk' }) as Record<string, unknown>);
  const sig = crypto.sign('sha256', Buffer.from(start.canonical.approve), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return { ...(await ng.checkout.complete(start.sessionId, 'approve', sig)), sessionId: start.sessionId };
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  const viaApp: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : (input as Request).url);
    return app.request(url.pathname + url.search, init as RequestInit);
  };
  ng = new NoosGuard({ apiKey: DEV_API_KEY, baseUrl: 'https://ng.test', fetch: viaApp, maxRetries: 0 });
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0];
});

describe('protection settings', () => {
  it('a preset sets the model threshold; amount holds apply to real decisions; the SDK reads the fail mode', async () => {
    const put = await consoleCall('PUT', '/settings/protection', { preset: 'cautious' });
    expect((await put.json()).protection).toMatchObject({ preset: 'cautious', threshold: 0.6, holdNewDeviceMinutes: 60 });
    await consoleCall('PUT', '/settings/protection', { preset: 'custom', holdNewDeviceMinutes: null, holdAboveCents: 50_000, failMode: 'closed' });
    expect((await pay(`c:${crypto.randomUUID()}`, 60_000)).reasons.join(' ')).toContain('settings:hold above');
    expect(await ng.protection()).toMatchObject({ failMode: 'closed', preset: 'custom' });
  });

  it('refuses an auto timer without a chosen action', async () => {
    const r = await consoleCall('PUT', '/settings/protection', { autoAfterHours: 4 });
    expect(r.status).toBe(400);
  });
});

describe('allow and block lists', () => {
  it('a blocked email domain is denied before any signature; an allowed customer skips the merchant holds', async () => {
    expect((await consoleCall('POST', '/settings/lists', { list: 'block', kind: 'email_domain', value: 'Mailinator.com' })).status).toBe(201);
    const blocked = await pay(`c:${crypto.randomUUID()}`, 1000, { customerEmail: 'x@mailinator.com' });
    expect(blocked.verdict).toBe('DENY');
    expect(blocked.reasons[0]).toContain('list:blocked email_domain mailinator.com');

    const vip = `vip:${crypto.randomUUID()}`;
    await consoleCall('POST', '/settings/lists', { list: 'allow', kind: 'customer', value: vip });
    const allowed = await pay(vip, 60_000); // above the 50 000 hold
    expect(allowed.verdict).toBe('ALLOW');
    expect(allowed.reasons.join(' ')).toContain('list:allowed customer');
  });

  it('validates values and refuses duplicates', async () => {
    expect((await consoleCall('POST', '/settings/lists', { list: 'block', kind: 'bin', value: '12' })).status).toBe(400);
    expect((await consoleCall('POST', '/settings/lists', { list: 'allow', kind: 'email_domain', value: 'mailinator.com' })).status).toBe(409);
  });
});

describe('auto-decide timer', () => {
  it('releases payments held longer than the merchant allows, without a training label', async () => {
    await consoleCall('PUT', '/settings/protection', { autoAfterHours: 2, autoAction: 'release' });
    const held = await pay(`c:${crypto.randomUUID()}`, 70_000);
    expect(held.verdict).toBe('HOLD');
    await db.query(`UPDATE tx_sessions SET decided_at = NOW() - interval '3 hours' WHERE id=$1`, [held.sessionId]);
    expect(await autoDecideHeld(db)).toBeGreaterThanOrEqual(1);
    const s = await ng.sessions.get(held.sessionId);
    expect(s.review?.status).toBe('RELEASED');
    expect(await db.query(`SELECT 1 FROM ai_labels WHERE session_id=$1`, [held.sessionId])).toHaveLength(0);
  });
});

describe('payment connectors', () => {
  it('a signed Stripe fraud dispute labels the session with that payment id; bad signatures are refused', async () => {
    const secret = `whsec_${'a'.repeat(32)}`;
    const saved = await (await consoleCall('POST', '/settings/connectors', { provider: 'stripe', signingSecret: secret })).json();
    expect(saved.path).toMatch(/^\/connectors\/stripe\//);

    const paid = await pay(`c:${crypto.randomUUID()}`, 1200);
    await ng.sessions.attachPayment(paid.sessionId, 'pi_test_123');

    const event = JSON.stringify({ type: 'charge.dispute.created', data: { object: { reason: 'fraudulent', payment_intent: 'pi_test_123', charge: 'ch_1' } } });
    const t = Math.floor(Date.now() / 1000);
    const sig = (s: string) => `t=${t},v1=${crypto.createHmac('sha256', s).update(`${t}.${event}`).digest('hex')}`;
    expect((await app.request(saved.path, { method: 'POST', headers: { 'stripe-signature': sig('whsec_wrong') }, body: event })).status).toBe(400);
    const ok = await app.request(saved.path, { method: 'POST', headers: { 'stripe-signature': sig(secret) }, body: event });
    expect(await ok.json()).toEqual({ received: true, labels: 1 });
    const [label] = await db.query<{ label: string; source: string }>(`SELECT label, source FROM ai_labels WHERE session_id=$1`, [paid.sessionId]);
    expect(label).toEqual({ label: 'fraud', source: 'issuer' });
  });

  it('a dispute that arrives before the payment is linked is applied when attachPayment comes in', async () => {
    const [{ token }] = await db.query<{ token: string }>(`SELECT token FROM payment_connectors WHERE provider='stripe'`);
    const event = JSON.stringify({ type: 'charge.dispute.created', data: { object: { reason: 'fraudulent', payment_intent: 'pi_early', charge: 'ch_early' } } });
    const t = Math.floor(Date.now() / 1000);
    const sig = `t=${t},v1=${crypto.createHmac('sha256', `whsec_${'a'.repeat(32)}`).update(`${t}.${event}`).digest('hex')}`;
    expect(await (await app.request(`/connectors/stripe/${token}`, { method: 'POST', headers: { 'stripe-signature': sig }, body: event })).json()).toEqual({ received: true, labels: 0 });
    const paid = await pay(`c:${crypto.randomUUID()}`, 1500);
    expect(await ng.sessions.attachPayment(paid.sessionId, 'pi_early')).toMatchObject({ labelsApplied: 1 });
    const [label] = await db.query<{ label: string }>(`SELECT label FROM ai_labels WHERE session_id=$1`, [paid.sessionId]);
    expect(label.label).toBe('fraud');
  });

  it('attachPayment refuses to overwrite a different payment id', async () => {
    const paid = await pay(`c:${crypto.randomUUID()}`, 900);
    await ng.sessions.attachPayment(paid.sessionId, 'cap_1');
    await expect(ng.sessions.attachPayment(paid.sessionId, 'cap_2')).rejects.toMatchObject({ status: 409 });
  });
});
