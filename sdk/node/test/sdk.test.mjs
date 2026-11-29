import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { NoosGuard, NoosGuardError, verifyReturn, verifyWebhook } from '../dist/esm/index.js';
import cjs from '../dist/cjs/index.cjs';

const sign = (secret, body, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

test('verifies NoosGuard webhook signatures and rejects tampering and replays', () => {
  const body = JSON.stringify({ id: 'e1', event: 'session.held', livemode: false, created: new Date().toISOString(), data: { orderRef: 'A1' } });
  const secret = 'whsec_test_123';
  assert.equal(verifyWebhook(body, sign(secret, body), secret).event, 'session.held');
  assert.throws(() => verifyWebhook(body + ' ', sign(secret, body), secret), NoosGuardError);
  assert.throws(() => verifyWebhook(body, sign('other', body), secret), /does not match/);
  assert.throws(() => verifyWebhook(body, sign(secret, body, Math.floor(Date.now() / 1000) - 3600), secret), /too old/);
  assert.throws(() => verifyWebhook(body, undefined, secret), /Missing/);
});

test('accepts either v1 during a webhook secret rotation, and only those', () => {
  const t = Math.floor(Date.now() / 1000);
  const body = JSON.stringify({ id: 'evt_r', event: 'session.released', data: {} });
  const h = (s) => crypto.createHmac('sha256', s).update(`${t}.${body}`).digest('hex');
  const header = `t=${t},v1=${h('whsec_new')},v1=${h('whsec_old')}`;
  assert.equal(verifyWebhook(body, header, 'whsec_new').event, 'session.released');
  assert.equal(verifyWebhook(body, header, 'whsec_old').event, 'session.released');
  assert.throws(() => verifyWebhook(body, header, 'whsec_other'), NoosGuardError);
});

test('verifyReturn accepts a genuine hosted-page result and refuses forged or old ones', () => {
  const secret = 'whsec_page';
  const t = Math.floor(Date.now() / 1000);
  const q = (verdict, ts = t, s = secret) => new URLSearchParams({ ng_page: 'pg_abc', ng_session: 's1', ng_verdict: verdict, ng_t: String(ts), ng_sig: crypto.createHmac('sha256', s).update(`pg_abc.s1.${verdict}.${ts}`).digest('hex') });
  assert.deepEqual(verifyReturn(q('ALLOW'), secret), { pageId: 'pg_abc', sessionId: 's1', verdict: 'ALLOW' });
  const forged = q('DENY'); forged.set('ng_verdict', 'ALLOW');
  assert.throws(() => verifyReturn(forged, secret), NoosGuardError);
  assert.throws(() => verifyReturn(q('ALLOW', t - 2000), secret), NoosGuardError);
  assert.throws(() => verifyReturn(q('ALLOW', t, 'other'), secret), NoosGuardError);
});

test('refuses publishable keys on the server', () => {
  assert.throws(() => new NoosGuard({ apiKey: 'ngp_test_abc' }), /secret key/);
});

test('retries 5xx with the same idempotency key, then succeeds', async () => {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push(init.headers['idempotency-key']);
    if (seen.length < 3) return new Response(JSON.stringify({ error: { code: 'x', message: 'boom' } }), { status: 503 });
    return new Response(JSON.stringify({ session: { id: 's1', verdict: null, canonical: { approve: 'a', deny: 'd' }, reasons: [] }, device: { enrolled: false }, pulse: null, risk: null }), { status: 201 });
  };
  const ng = new NoosGuard({ apiKey: 'ngk_test_x', fetch, maxRetries: 2 });
  const out = await ng.checkout.start({ orderRef: 'O1', amountCents: 100, currency: 'USD', customerRef: 'c1' });
  assert.equal(out.next, 'sign');
  assert.equal(new Set(seen).size, 1);
  assert.equal(seen.length, 3);
});

test('does not retry 4xx and exposes the API error code', async () => {
  let calls = 0;
  const fetch = async () => (calls++, new Response(JSON.stringify({ error: { code: 'invalid_request', message: 'bad' } }), { status: 400 }));
  const ng = new NoosGuard({ apiKey: 'ngk_test_x', fetch });
  await assert.rejects(ng.sessions.get('s1'), (e) => e.code === 'invalid_request' && !e.unavailable);
  assert.equal(calls, 1);
});

test('network failures are marked unavailable so the merchant fail mode applies', async () => {
  const ng = new NoosGuard({ apiKey: 'ngk_live_x', fetch: async () => { throw new Error('ECONNREFUSED'); }, maxRetries: 0 });
  assert.equal(ng.livemode, true);
  await assert.rejects(ng.sessions.get('s1'), (e) => e.unavailable && e.code === 'unreachable');
});

test('CommonJS build exports the same API', () => {
  assert.equal(typeof cjs.NoosGuard, 'function');
  assert.equal(typeof cjs.verifyWebhook, 'function');
});
