import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb } from './db';
import { DEV_API_KEY, seed } from './seed';
import { signWebhook } from './services/webhooks';
// The SDK exactly as merchants install it (built output).
import { NoosGuard, verifyWebhook } from '../sdk/node/dist/esm/index.js';

/* Contract: @noosguard/node against the real /v1 API. */

let ng: NoosGuard;

beforeAll(async () => {
  const db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  const app = buildApp(db);
  const viaApp: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : (input as Request).url);
    return app.request(url.pathname + url.search, init as RequestInit);
  };
  ng = new NoosGuard({ apiKey: DEV_API_KEY, baseUrl: 'https://ng.test', fetch: viaApp, maxRetries: 0 });
});

describe('@noosguard/node against the live API', () => {
  it('start → enroll the browser key → sign → complete gives a verdict the merchant can trust', async () => {
    const customerRef = `guest:sdk-${Date.now()}`;
    const start = await ng.checkout.start({ orderRef: `SDK-${Date.now()}`, amountCents: 2500, currency: 'USD', customerRef });
    expect(start.next).toBe('sign');
    expect(start.canonical.approve).toContain(start.sessionId);

    // What noosid.js does in the browser: a P-256 key whose private half never leaves.
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = publicKey.export({ format: 'jwk' });
    const enrolled = await ng.devices.enroll(customerRef, jwk as Record<string, unknown>, 'vitest');
    expect(enrolled.alreadyEnrolled).toBe(false);

    const signature = crypto.sign('sha256', Buffer.from(start.canonical.approve), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    const done = await ng.checkout.complete(start.sessionId, 'approve', signature);
    expect(['ALLOW', 'HOLD']).toContain(done.verdict);

    const status = await ng.checkout.status(start.sessionId);
    expect(status.verdict).toBe(done.verdict);
    const why = await ng.sessions.explain(start.sessionId);
    expect(why.layers.map((l) => l.key)).toContain('device');
  });

  it('a forged signature is refused', async () => {
    const customerRef = `guest:forge-${Date.now()}`;
    const start = await ng.checkout.start({ orderRef: `SDK-F-${Date.now()}`, amountCents: 900, currency: 'USD', customerRef });
    const { publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    await ng.devices.enroll(customerRef, publicKey.export({ format: 'jwk' }) as Record<string, unknown>);
    const other = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    const forged = crypto.sign('sha256', Buffer.from(start.canonical.approve), { key: other, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    // A signature from another key is recorded as a denial, never an approval.
    const out = await ng.checkout.complete(start.sessionId, 'approve', forged);
    expect(out.verdict).toBe('DENY');
    expect((await ng.checkout.status(start.sessionId)).verdict).toBe('DENY');
  });

  it('verifies webhooks signed by the server', () => {
    const body = JSON.stringify({ id: 'e', event: 'session.held', livemode: false, created: new Date().toISOString(), data: {} });
    expect(verifyWebhook(body, signWebhook('whsec_x', body), 'whsec_x').event).toBe('session.held');
  });
});
