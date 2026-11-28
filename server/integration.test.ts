import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { runIntegrationCheck } from './services/integration';
import { rotateWebhookSecret } from './services/tenants';
import { verifyWebhook } from '../sdk/node/dist/esm/index.js';

/* Phase 6c: the integration check measures real things. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let tenantId: string;
let secret = '';
let strict = true;
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (d) => (raw += d));
  req.on('end', () => {
    if (!strict) return res.writeHead(200).end('ok');
    try {
      verifyWebhook(raw, req.headers['x-noosguard-signature'] as string, secret);
      res.writeHead(200).end('ok');
    } catch {
      res.writeHead(400).end('bad signature');
    }
  });
});

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port;
  await db.query(`UPDATE tenants SET webhook_url=$2, allowed_origins='{}' WHERE id=$1`, [tenantId, `http://127.0.0.1:${port}/hook`]);
  secret = await rotateWebhookSecret(db, { id: null, label: 'test' }, tenantId);
});
afterAll(() => server.close());

describe('integration check', () => {
  it('logs /v1 calls without bodies, with route shapes and error codes', async () => {
    await app.request('/v1/sessions/00000000-0000-0000-0000-000000000000', { headers: { authorization: `Bearer ${DEV_API_KEY}`, 'user-agent': 'noosguard-node/1.0.0' } });
    await new Promise((r) => setTimeout(r, 50));
    const [row] = await db.query<{ path: string; status: number; error_code: string; sdk: string; key_prefix: string }>(
      `SELECT path, status, error_code, sdk, key_prefix FROM api_request_log ORDER BY id DESC LIMIT 1`,
    );
    expect(row).toMatchObject({ path: '/v1/sessions/:id', status: 404, error_code: 'not_found', sdk: 'noosguard-node/1.0.0' });
    expect(row.key_prefix.length).toBe(13);
  });

  it('webhook passes only when the endpoint refuses a wrong signature', async () => {
    strict = true;
    const ok = await runIntegrationCheck(db, tenantId, false, null);
    const hook = ok.items.find((i) => i.key === 'webhook')!;
    expect(hook.state).toBe('pass');
    expect(hook.detail).toMatchObject({ status: 200, badSignatureStatus: 400, verifiesSignature: true });

    strict = false; // an endpoint that accepts anything
    const lax = (await runIntegrationCheck(db, tenantId, false, null)).items.find((i) => i.key === 'webhook')!;
    expect(lax.state).toBe('warn');
    expect(lax.detail).toMatchObject({ verifiesSignature: false });
  });

  it('flags sites that are not allowed origins for the browser tag', async () => {
    const res = await runIntegrationCheck(db, tenantId, false, null);
    const origins = res.items.find((i) => i.key === 'origins')!;
    expect(origins.state).toBe('fail');
    expect((origins.detail.missing as string[]).length).toBeGreaterThan(0);
  });
});
