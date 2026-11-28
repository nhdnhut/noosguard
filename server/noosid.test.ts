import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { env } from './env';
import { SoftAuthenticator } from './lib/softAuthenticator';
import { seed } from './seed';

/* NoosID for people, end to end with a software WebAuthn authenticator that
   emits the same bytes as a phone: passkey sign-up → merchant link (QR code) →
   payment approval bound to the exact transaction → verdict at the merchant. */

const TEST_KEY = 'ngk_sbx_amazoo_local_development_only_key';
const ORIGIN = env.publicUrl;

let db: Db;
let app: ReturnType<typeof buildApp>;

const v1 = (path: string, body?: unknown) =>
  app.request(`/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${TEST_KEY}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

function idClient(cookie = '') {
  const self = {
    cookie,
    async call(path: string, body?: unknown) {
      const res = await app.request(`/noosid/api${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { cookie: self.cookie, 'content-type': 'application/json', 'x-noosid': '1' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const set = res.headers.get('set-cookie');
      if (set?.startsWith('ng_id=')) self.cookie = set.split(';')[0];
      return res;
    },
  };
  return self;
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
});

describe('NoosID passkeys', () => {
  const phone = new SoftAuthenticator(ORIGIN);
  const securityKey = new SoftAuthenticator(ORIGIN, 'cross-platform', ['usb', 'nfc']);
  const person = idClient();
  let recoveryCodes: string[] = [];
  let approvalId = '';
  let sessionId = '';

  it('creates an account with a passkey and returns one-time recovery codes', async () => {
    const opt = await (await person.call('/register/options', { email: 'mai@example.vn', displayName: 'Mai Pham' })).json();
    expect(opt.options.authenticatorSelection.userVerification).toBe('required');
    const res = await person.call('/register/verify', { challengeId: opt.challengeId, response: phone.register(opt.options), label: 'Mai’s phone' });
    expect(res.status).toBe(201);
    recoveryCodes = (await res.json()).recoveryCodes;
    expect(recoveryCodes).toHaveLength(10);
    const me = await (await person.call('/me')).json();
    expect(me.user.email).toBe('mai@example.vn');
    expect(me.credentials).toHaveLength(1);
    expect(me.credentials[0]).toMatchObject({ kind: 'platform', label: 'Mai’s phone' });
  });

  it('rejects a replayed registration challenge', async () => {
    const opt = await (await idClient().call('/register/options', { email: 'x@example.vn', displayName: 'X Y' })).json();
    const a = new SoftAuthenticator(ORIGIN);
    const c = idClient();
    expect((await c.call('/register/verify', { challengeId: opt.challengeId, response: a.register(opt.options) })).status).toBe(201);
    expect((await c.call('/register/verify', { challengeId: opt.challengeId, response: a.register(opt.options) })).status).toBe(400);
  });

  it('signs in with a discoverable passkey and adds a hardware security key', async () => {
    const fresh = idClient();
    const opt = await (await fresh.call('/login/options', {})).json();
    expect((await fresh.call('/login/verify', { challengeId: opt.challengeId, response: phone.assert(opt.options) })).status).toBe(200);
    const add = await (await fresh.call('/passkeys/options', {})).json();
    expect(add.options.excludeCredentials).toHaveLength(1);
    const res = await fresh.call('/passkeys/verify', { challengeId: add.challengeId, response: securityKey.register(add.options) });
    expect(res.status).toBe(201);
    expect((await res.json()).kind).toBe('security_key');
  });

  it('refuses a passkey from another origin (phishing site)', async () => {
    const c = idClient();
    const opt = await (await c.call('/login/options', {})).json();
    // The real passkey, relayed through a look-alike site, signs that site's
    // origin into clientDataJSON — the server refuses it.
    const relayed = phone.assert(opt.options, undefined, 'https://noosguard-login.evil.example');
    const res = await c.call('/login/verify', { challengeId: opt.challengeId, response: relayed });
    expect(res.status).toBe(401);
    expect((await res.json()).error.message).toMatch(/origin/i);
  });

  it('links the shop account with a one-time code (QR), then the payment waits for NoosID', async () => {
    const link = await (await v1('/noosid/link-codes', { customerRef: 'user:mai' })).json();
    expect(link.url).toContain(`/id/link/${link.code}`);
    expect((await app.request(`/sdk/qr.svg?u=${encodeURIComponent(link.url)}`)).headers.get('content-type')).toContain('svg');
    expect((await app.request(`/sdk/qr.svg?u=${encodeURIComponent('https://evil.example/x')}`)).status).toBe(400);

    const claimed = await person.call('/links/claim', { code: link.code });
    expect(claimed.status).toBe(201);
    expect((await person.call('/links/claim', { code: link.code })).status).toBe(400); // single use
    expect((await (await v1('/noosid/customers/user:mai')).json()).linked).toBe(true);

    const created = await (
      await v1('/sessions', {
        orderRef: 'AMZ-9001',
        amountCents: 129900,
        currency: 'VND',
        customerRef: 'user:mai',
        card: { bin: '970436', last4: '4242', fingerprint: 'fp_mai_vcb_4242' },
      })
    ).json();
    expect(created.noosid.linked).toBe(true);
    approvalId = created.noosid.approvalId;
    sessionId = created.session.id;
    const list = await (await person.call('/approvals')).json();
    expect(list.approvals[0]).toMatchObject({ id: approvalId, status: 'PENDING', amountCents: 129900, orderRef: 'AMZ-9001' });
  });

  it('an assertion for the deny text cannot approve (dynamic linking)', async () => {
    const deny = await (await person.call(`/approvals/${approvalId}/options`, { action: 'deny' })).json();
    const signedDeny = phone.assert(deny.options);
    const res = await person.call(`/approvals/${approvalId}/verify`, { action: 'approve', response: signedDeny });
    expect(res.status).toBe(401);
  });

  it('approves the exact transaction with the hardware key → ALLOW at the merchant', async () => {
    const opt = await (await person.call(`/approvals/${approvalId}/options`, { action: 'approve' })).json();
    expect(opt.canonical).toContain('amount=129900');
    expect(opt.options.allowCredentials).toHaveLength(2);
    const res = await person.call(`/approvals/${approvalId}/verify`, { action: 'approve', response: securityKey.assert(opt.options) });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: 'APPROVED', verdict: 'ALLOW' });
    const session = await (await v1(`/sessions/${sessionId}`)).json();
    expect(session).toMatchObject({ verdict: 'ALLOW', reasons: ['passkey_verified'] });
    // Approving again is refused.
    const again = await person.call(`/approvals/${approvalId}/options`, { action: 'approve' });
    expect(again.status).toBe(409);
  });

  it('"This wasn’t me" from the app denies the payment', async () => {
    const created = await (await v1('/sessions', { orderRef: 'AMZ-9002', amountCents: 5000000, currency: 'VND', customerRef: 'user:mai' })).json();
    const id = created.noosid.approvalId;
    const opt = await (await person.call(`/approvals/${id}/options`, { action: 'deny' })).json();
    const res = await person.call(`/approvals/${id}/verify`, { action: 'deny', response: phone.assert(opt.options) });
    expect(await res.json()).toMatchObject({ status: 'DENIED', verdict: 'DENY' });
  });

  it('the cardholder freezes a card → NoosPulse blocks it at the shop', async () => {
    const me = await (await person.call('/me')).json();
    const card = me.cards.find((c: { last4: string }) => c.last4 === '4242');
    expect(card).toBeTruthy();
    expect((await person.call(`/cards/${card.id}`, { frozen: true })).status).toBe(200);
    const created = await (
      await v1('/sessions', {
        orderRef: 'AMZ-9003',
        amountCents: 1000,
        currency: 'VND',
        customerRef: 'guest:thief',
        deviceRef: 'dev-thief',
        card: { bin: '970436', last4: '4242', fingerprint: 'fp_mai_vcb_4242' },
      })
    ).json();
    expect(created.session.verdict).toBe('DENY');
    expect(created.pulse.verdict).toBe('BLOCK');
    expect((await person.call(`/cards/${card.id}`, { frozen: false })).status).toBe(200);
  });

  it('cannot remove the last passkey; recovery code allows only enrolling a new one', async () => {
    const me = await (await person.call('/me')).json();
    expect((await person.call(`/passkeys/${me.credentials[1].id}/revoke`, {})).status).toBe(200);
    expect((await person.call(`/passkeys/${me.credentials[0].id}/revoke`, {})).status).toBe(409);

    const lost = idClient();
    expect((await lost.call('/recover', { email: 'mai@example.vn', code: 'WRONG-CODE' })).status).toBe(401);
    expect((await lost.call('/recover', { email: 'mai@example.vn', code: recoveryCodes[0] })).status).toBe(200);
    expect((await lost.call('/approvals')).status).toBe(403); // limited session
    const add = await (await lost.call('/passkeys/options', {})).json();
    const newPhone = new SoftAuthenticator(ORIGIN);
    expect((await lost.call('/passkeys/verify', { challengeId: add.challengeId, response: newPhone.register(add.options) })).status).toBe(201);
    expect((await lost.call('/approvals')).status).toBe(200); // full session now
    // The same recovery code cannot be used twice.
    expect((await idClient().call('/recover', { email: 'mai@example.vn', code: recoveryCodes[0] })).status).toBe(401);
  });

  it('requires the NoosID header on mutations (CSRF)', async () => {
    const res = await app.request('/noosid/api/logout', { method: 'POST', headers: { cookie: person.cookie } });
    expect(res.status).toBe(403);
  });
});

describe('device-key bypass protections (security review E-08)', () => {
  const sign = (pem: crypto.KeyObject, text: string) =>
    crypto.sign('sha256', Buffer.from(text), { key: pem, dsaEncoding: 'ieee-p1363' }).toString('base64url');

  it('a NoosID-linked customer cannot be approved with a browser device key', async () => {
    const keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    // user:mai is linked to NoosID earlier in this file; an attacker binds a browser key.
    await v1('/devices/unlink', { customerRef: 'user:mai' });
    expect((await v1('/devices/enroll', { customerRef: 'user:mai', publicJwk: keys.publicKey.export({ format: 'jwk' }) })).status).toBe(201);
    const created = await (await v1('/sessions', { orderRef: 'AMZ-E08-1', amountCents: 990000, currency: 'VND', customerRef: 'user:mai' })).json();
    const res = await v1(`/sessions/${created.session.id}/decide`, { action: 'approve', signature: sign(keys.privateKey, created.session.canonical.approve) });
    expect(res.status).toBe(409);
    expect((await (await v1(`/sessions/${created.session.id}`)).json()).verdict).toBeNull();
  });

  it('a device bound right after another was unlinked is held for review', async () => {
    const first = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const second = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    expect((await v1('/devices/enroll', { customerRef: 'user:swap', publicJwk: first.publicKey.export({ format: 'jwk' }) })).status).toBe(201);
    await new Promise((r) => setTimeout(r, 20));
    await v1('/devices/unlink', { customerRef: 'user:swap' });
    expect((await v1('/devices/enroll', { customerRef: 'user:swap', publicJwk: second.publicKey.export({ format: 'jwk' }) })).status).toBe(201);
    const created = await (await v1('/sessions', { orderRef: 'AMZ-E08-2', amountCents: 50000, currency: 'VND', customerRef: 'user:swap' })).json();
    const out = await (await v1(`/sessions/${created.session.id}/decide`, { action: 'approve', signature: sign(second.privateKey, created.session.canonical.approve) })).json();
    expect(out.verdict).toBe('HOLD');
    expect(out.reasons[0]).toMatch(/^device:replaced/);
  });
});

describe('NoosID without an email', () => {
  it('signs up with only a name and a passkey, and recovers with the handle and a code', async () => {
    const phone = new SoftAuthenticator(ORIGIN);
    const person = idClient();
    const opt = await (await person.call('/register/options', { displayName: 'Bao Tran' })).json();
    const res = await person.call('/register/verify', { challengeId: opt.challengeId, response: phone.register(opt.options), label: 'Bao’s phone' });
    expect(res.status).toBe(201);
    const { recoveryCodes, handle } = await res.json();
    expect(handle).toMatch(/^nid-[a-z0-9]{8}$/);
    const me = await (await person.call('/me')).json();
    expect(me.user.email).toBeNull();
    expect(me.user.handle).toBe(handle);
    const lost = idClient();
    expect((await lost.call('/recover', { email: handle, code: recoveryCodes[0] })).status).toBe(200);

    // Web Push: a VAPID key is served; only real browser push services are accepted.
    const key = await (await person.call('/push/key')).json();
    expect(key.publicKey.length).toBeGreaterThan(60);
    const keys = { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' };
    expect((await person.call('/push/subscribe', { endpoint: 'https://169.254.169.254/latest/meta-data', keys })).status).toBe(400);
    expect((await person.call('/push/subscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint', keys })).status).toBe(201);
    const [row] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM noosid_push_subscriptions`);
    expect(Number(row.n)).toBe(1);
    expect((await person.call('/push/unsubscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint' })).status).toBe(200);
  });
});

