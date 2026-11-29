import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { NoosGuard, verifyWebhook } from '../sdk/node/dist/esm/index.js';
import { previousSecret, signWebhook } from './services/webhooks';

/* Phase 9c: rotating secrets without breaking a live shop. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let cookie = '';
let tenantId = '';

const call = (method: string, path: string, body?: unknown) =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=test`, {
    method,
    headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0];
});

describe('webhook secret rotation', () => {
  it('during the grace period both secrets sign; after it only the new one; no grace drops the old one at once', async () => {
    const first = (await (await call('POST', `/tenants/${tenantId}/webhook-secret`, { graceHours: 0 })).json()).secret as string;
    const second = await (await call('POST', `/tenants/${tenantId}/webhook-secret`, {})).json();
    expect(second.graceHours).toBe(24);
    const [t] = await db.query<{ webhook_secret_prev_enc: string | null; webhook_secret_prev_until: string | null }>(
      `SELECT webhook_secret_prev_enc, webhook_secret_prev_until FROM tenants WHERE id=$1`,
      [tenantId],
    );
    const prev = previousSecret(t);
    expect(prev).toBe(first);
    const body = JSON.stringify({ id: 'evt', event: 'session.released', data: {} });
    const header = signWebhook(second.secret, body, undefined, prev);
    expect(verifyWebhook(body, header, second.secret).event).toBe('session.released');
    expect(verifyWebhook(body, header, first).event).toBe('session.released');

    await db.query(`UPDATE tenants SET webhook_secret_prev_until = NOW() - interval '1 minute' WHERE id=$1`, [tenantId]);
    const [after] = await db.query<{ webhook_secret_prev_enc: string | null; webhook_secret_prev_until: string | null }>(
      `SELECT webhook_secret_prev_enc, webhook_secret_prev_until FROM tenants WHERE id=$1`,
      [tenantId],
    );
    expect(previousSecret(after)).toBeNull();
    expect(() => verifyWebhook(body, signWebhook(second.secret, body, undefined, previousSecret(after)), first)).toThrow();

    await call('POST', `/tenants/${tenantId}/webhook-secret`, { graceHours: 0 });
    const [none] = await db.query<{ webhook_secret_prev_enc: string | null }>(`SELECT webhook_secret_prev_enc FROM tenants WHERE id=$1`, [tenantId]);
    expect(none.webhook_secret_prev_enc).toBeNull();
  });
});

describe('API key roll', () => {
  it('a rolled key keeps working until its grace ends, then is refused; the new key works', async () => {
    const issued = await (await call('POST', `/tenants/${tenantId}/keys`, { label: 'roll test' })).json();
    const viaApp: typeof fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : (input as Request).url);
      return app.request(url.pathname + url.search, init as RequestInit);
    };
    const oldNg = new NoosGuard({ apiKey: issued.key, baseUrl: 'https://ng.test', fetch: viaApp, maxRetries: 0 });
    const rolled = await call('POST', `/tenants/${tenantId}/keys/${issued.id}/roll`, { graceHours: 24 });
    expect(rolled.status).toBe(201);
    const fresh = await rolled.json();
    expect(fresh.key).not.toBe(issued.key);
    expect((await oldNg.protection()).failMode).toBeTruthy();
    await db.query(`UPDATE api_keys SET expires_at = NOW() - interval '1 second' WHERE id=$1`, [issued.id]);
    await expect(oldNg.protection()).rejects.toMatchObject({ status: 401 });
    const newNg = new NoosGuard({ apiKey: fresh.key, baseUrl: 'https://ng.test', fetch: viaApp, maxRetries: 0 });
    expect((await newNg.protection()).failMode).toBeTruthy();
    expect((await call('POST', `/tenants/${tenantId}/keys/${issued.id}/roll`, {})).status).toBe(404);
  });
});
