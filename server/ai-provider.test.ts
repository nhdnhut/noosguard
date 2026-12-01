import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { normaliseBaseUrl, safeError } from './services/aiProvider';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';

/* Settings → AI: a business turns on Claude with its own key for the Anthropic
   API or an Anthropic-compatible gateway. A local fake gateway records what
   NoosGuard sends. */

const GOOD_KEY = 'sk-test-good-0123456789abcdef';
const seen: Array<{ path: string; auth: string; body: Record<string, unknown> | null }> = [];
let gateway: http.Server;
let gatewayUrl = '';

let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let cookie = '';
let tenantId = '';

const call = (method: string, path: string, body?: unknown) =>
  app.request(`/api${path}${path.includes('?') ? '&' : '?'}tenant=${tenantId}&mode=test`, {
    method,
    headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  gateway = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const auth = String(req.headers['x-api-key'] ?? '') || String(req.headers.authorization ?? '').replace(/^Bearer /, '');
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      seen.push({ path: req.url ?? '', auth, body });
      res.setHeader('content-type', 'application/json');
      if (auth !== GOOD_KEY) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: `invalid x-api-key ${auth}` } }));
      }
      if (req.url?.startsWith('/v1/models')) {
        return res.end(JSON.stringify({ data: [{ type: 'model', id: 'gw/claude-sonnet-5', display_name: 'Sonnet via gateway', created_at: '2026-01-01T00:00:00Z' }], has_more: false, first_id: null, last_id: null }));
      }
      const structured = Boolean((body?.output_config as { format?: unknown } | undefined)?.format);
      const text = structured
        ? JSON.stringify({ summary: 'Đơn bị giữ vì thiết bị mới.', points: ['Thiết bị lạ với khách'], suggestion: 'verify', suggestionReason: 'Hỏi lại khách trước.' })
        : 'OK';
      res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: body?.model, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 5, output_tokens: 5 } }));
    });
  });
  await new Promise<void>((r) => gateway.listen(0, '127.0.0.1', r));
  gatewayUrl = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`;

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

afterAll(() => new Promise<void>((r) => gateway.close(() => r())));

describe('AI provider settings', () => {
  it('defaults to NoosAI only; the platform option is refused when NoosGuard has no Claude access', async () => {
    const r = await (await call('GET', '/settings/ai')).json();
    expect(r.ai).toMatchObject({ mode: 'noosai', keySet: false, platformAvailable: false });
    const p = await call('PUT', '/settings/ai', { mode: 'platform' });
    expect(p.status).toBe(400);
    expect((await p.json()).error.code).toBe('ai_platform_off');
  });

  it('a wrong key is refused before saving, and the error never echoes the key', async () => {
    const bad = 'sk-test-wrong-9999999999999';
    const r = await call('PUT', '/settings/ai', { mode: 'own', baseUrl: gatewayUrl, apiKey: bad, model: 'gw/claude-sonnet-5' });
    expect(r.status).toBe(400);
    const text = await r.text();
    expect(text).toContain('ai_rejected');
    expect(text).not.toContain(bad);
    expect((await (await call('GET', '/settings/ai')).json()).ai.mode).toBe('noosai');
  });

  it('rejects addresses with query strings or credentials', async () => {
    for (const baseUrl of [`${gatewayUrl}/?x=1`, 'http://user:pw@example.com', 'ftp://example.com']) {
      const r = await call('PUT', '/settings/ai', { mode: 'own', baseUrl, apiKey: GOOD_KEY, model: 'm' });
      expect(r.status, baseUrl).toBe(400);
    }
  });

  it('lists models, tests, saves encrypted, and never returns the key', async () => {
    const m = await (await call('POST', '/settings/ai/models', { mode: 'own', baseUrl: `${gatewayUrl}/v1/`, apiKey: GOOD_KEY })).json();
    expect(m.models).toEqual([{ id: 'gw/claude-sonnet-5', name: 'Sonnet via gateway' }]);

    const put = await call('PUT', '/settings/ai', { mode: 'own', baseUrl: `${gatewayUrl}/v1`, apiKey: GOOD_KEY, model: 'gw/claude-sonnet-5', dailyCap: 50 });
    expect(put.status).toBe(200);
    const saved = await put.text();
    expect(saved).not.toContain(GOOD_KEY);
    const body = JSON.parse(saved);
    expect(body.check).toMatchObject({ ok: true, model: 'gw/claude-sonnet-5' });
    expect(body.ai).toMatchObject({ mode: 'own', baseUrl: gatewayUrl, keySet: true, model: 'gw/claude-sonnet-5', dailyCap: 50 });
    expect(body.ai.keyHint).toMatch(/^sk-te…cdef$/);

    const [row] = await db.query<{ api_key_enc: string }>(`SELECT api_key_enc FROM tenant_ai_settings WHERE tenant_id=$1`, [tenantId]);
    expect(row.api_key_enc).not.toContain(GOOD_KEY);
    expect((await (await call('POST', '/settings/ai/test')).json()).ok).toBe(true);

    // Changing the address without re-entering the key would send the key elsewhere.
    const moved = await call('PUT', '/settings/ai', { mode: 'own', baseUrl: 'http://127.0.0.2:9', model: 'gw/claude-sonnet-5' });
    expect(moved.status).toBe(400);
    expect((await moved.json()).error.code).toBe('ai_key_required');
  });

  it('explanations come from Claude and send only non-identifying facts', async () => {
    const customerRef = `c:secret-${crypto.randomUUID()}`;
    const start = await ng.checkout.start({ orderRef: `AI-${crypto.randomUUID().slice(0, 8)}`, amountCents: 4200, currency: 'USD', customerRef, customerEmail: 'private.person@example.com' });
    seen.length = 0;
    const r = await (await call('GET', `/sessions/${start.sessionId}/detail?locale=vi`)).json();
    expect(r.copilot.llm).toBe(true);
    expect(r.explanation).toMatchObject({ source: 'claude', suggestion: 'verify' });
    const sent = seen.find((s) => s.path.startsWith('/v1/messages'));
    expect(sent?.body?.model).toBe('gw/claude-sonnet-5');
    const payload = JSON.stringify(sent?.body);
    expect(payload).not.toContain(customerRef);
    expect(payload).not.toContain('private.person');
    expect((await (await call('GET', '/settings/ai')).json()).usedToday).toBeGreaterThanOrEqual(1);
  });

  it('removing goes back to NoosAI and drops the stored key', async () => {
    const r = await (await call('DELETE', '/settings/ai')).json();
    expect(r.ai).toMatchObject({ mode: 'noosai', keySet: false });
    const [row] = await db.query<{ api_key_enc: string | null }>(`SELECT api_key_enc FROM tenant_ai_settings WHERE tenant_id=$1`, [tenantId]);
    expect(row.api_key_enc).toBeNull();
  });
});

describe('helpers', () => {
  it('normalises pasted base URLs and scrubs keys from errors', () => {
    expect(normaliseBaseUrl('https://api.example.com/v1/')).toBe('https://api.example.com');
    expect(normaliseBaseUrl('https://api.anthropic.com')).toBe('https://api.anthropic.com');
    expect(safeError(new Error('bad key sk-abcdefghijklmnop here'), undefined)).toBe('bad key sk-… here');
    expect(safeError(new Error('k=plainsecretvalue'), 'plainsecretvalue')).toBe('k=[key]');
  });
});
