import Anthropic from '@anthropic-ai/sdk';
import type { Queryable } from '../db';
import { decryptSecret, encryptSecret, sha256Hex } from '../lib/crypto';
import { assertPublicDestination, EgressError, validateWebhookUrl } from '../lib/egress';
import { ApiError } from '../lib/http';

/* Which Claude (if any) writes a business's NoosAI explanations.

   - 'noosai'   (default): the built-in model's own explanation only. Nothing
                 leaves NoosGuard.
   - 'platform': the Claude access NoosGuard itself is configured with
                 (ANTHROPIC_API_KEY, optional ANTHROPIC_BASE_URL / NG_AI_MODEL).
                 Only offered when that is configured.
   - 'own':      the business's own key for the Anthropic API or an
                 Anthropic-compatible gateway (base URL + key + model). The key
                 is stored encrypted, never returned, and the base URL must be a
                 public https address (same SSRF rules as webhooks).

   Whatever the mode, only the non-identifying facts built in copilot.facts()
   are sent. */

export type AiMode = 'noosai' | 'platform' | 'own';
export const ANTHROPIC_URL = 'https://api.anthropic.com';
const DEFAULT_MODEL = 'claude-opus-5-5';

export interface AiTarget {
  mode: 'platform' | 'own';
  baseURL: string;
  apiKey: string;
  model: string;
  dailyCap: number;
}

export interface AiSettingsRow {
  mode: AiMode;
  base_url: string | null;
  api_key_enc: string | null;
  key_hint: string | null;
  model: string | null;
  daily_cap: number;
  last_ok_at: string | null;
  last_error: string | null;
  updated_by: string | null;
  updated_at: string | null;
}

export interface PlatformAi {
  id: string | null;
  name: string;
  baseURL: string;
  apiKey: string;
  model: string;
}

/** The environment's Claude access, if any (the starting point staff can import). */
export const envAi = (): PlatformAi | null => {
  const apiKey = process.env.ANTHROPIC_API_KEY ?? '';
  if (!apiKey) return null;
  return { id: null, name: 'Environment', baseURL: normaliseBaseUrl(process.env.ANTHROPIC_BASE_URL || ANTHROPIC_URL), apiKey, model: process.env.NG_AI_MODEL || DEFAULT_MODEL };
};

/** NoosGuard's own Claude: the default provider staff set in the admin site, else the environment. */
export async function platformAi(q: Queryable, opts: { forBusinesses?: boolean } = {}): Promise<PlatformAi | null> {
  if (opts.forBusinesses) {
    const { platformSettings } = await import('./platformSettings');
    if (!(await platformSettings(q)).platformAiForBusinesses) return null;
  }
  // The default first, then the others by priority; skip any whose last quota
  // check says it cannot serve (expired, out of tokens, off, maintenance) when
  // failover is on.
  const rows = await q.query<{ id: string; name: string; base_url: string; api_key_enc: string; model: string; quota: Quota | null }>(
    `SELECT id, name, base_url, api_key_enc, model, quota FROM ai_providers WHERE enabled ORDER BY is_default DESC, priority, created_at`,
  );
  const { platformSettings } = await import('./platformSettings');
  const failover = (await platformSettings(q)).aiFailover;
  const pick = failover ? (rows.find((r) => !unusable(r.quota)) ?? rows[0]) : rows[0];
  if (pick) return { id: pick.id, name: pick.name, baseURL: pick.base_url, apiKey: decryptSecret(pick.api_key_enc), model: pick.model };
  return envAi();
}

/** The SDK adds /v1/messages itself: accept a pasted ".../v1" too. */
export function normaliseBaseUrl(raw: string) {
  return raw.trim().replace(/\/+$/, '').replace(/\/v1$/, '');
}

export const keyHint = (k: string) => (k.length > 12 ? `${k.slice(0, 5)}…${k.slice(-4)}` : '••••');

/** Error text safe to show and store: never the key, never long. */
export function safeError(err: unknown, apiKey?: string) {
  let m = err instanceof Error ? err.message : String(err);
  if (apiKey) m = m.split(apiKey).join('[key]');
  m = m.replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-…');
  return m.replace(/\s+/g, ' ').slice(0, 200);
}

export function checkBaseUrl(raw: string) {
  try {
    const u = validateWebhookUrl(raw);
    if (u.search || u.hash) throw new EgressError('x');
    return normaliseBaseUrl(u.toString());
  } catch {
    throw new ApiError(400, 'ai_base_url', 'The API address must be a public https URL, e.g. https://api.anthropic.com');
  }
}

export async function loadAiSettings(q: Queryable, tenantId: string): Promise<AiSettingsRow> {
  const [r] = await q.query<AiSettingsRow>(
    `SELECT mode, base_url, api_key_enc, key_hint, model, daily_cap, last_ok_at, last_error, updated_by, updated_at FROM tenant_ai_settings WHERE tenant_id=$1`,
    [tenantId],
  );
  if (r) return r;
  const { platformSettings } = await import('./platformSettings');
  const cap = (await platformSettings(q)).defaultAiDailyCap;
  return { mode: 'noosai', base_url: null, api_key_enc: null, key_hint: null, model: null, daily_cap: cap, last_ok_at: null, last_error: null, updated_by: null, updated_at: null };
}

/** Where this business's Claude requests go, or null for the built-in model only. */
export async function resolveAi(q: Queryable, tenantId: string): Promise<AiTarget | null> {
  const s = await loadAiSettings(q, tenantId);
  if (s.mode === 'platform') {
    const p = await platformAi(q, { forBusinesses: true });
    return p ? { mode: 'platform', baseURL: p.baseURL, apiKey: p.apiKey, model: p.model, dailyCap: s.daily_cap } : null;
  }
  if (s.mode === 'own' && s.api_key_enc && s.base_url && s.model) {
    return { mode: 'own', baseURL: s.base_url, apiKey: decryptSecret(s.api_key_enc), model: s.model, dailyCap: s.daily_cap };
  }
  return null;
}

const clients = new Map<string, Anthropic>();
export async function aiClient(t: AiTarget) {
  // Business-supplied addresses are checked right before each use (DNS may change).
  if (t.mode === 'own') await assertPublicDestination(t.baseURL);
  const id = sha256Hex(`${t.baseURL}\n${t.apiKey}`);
  let c = clients.get(id);
  if (!c) {
    if (clients.size > 200) clients.clear();
    c = new Anthropic({ apiKey: t.apiKey, baseURL: t.baseURL, timeout: 30_000, maxRetries: 1 });
    clients.set(id, c);
  }
  return c;
}

/** A tiny request that proves the address, key and model work together. */
export async function testAi(t: AiTarget) {
  const started = Date.now();
  const c = await aiClient(t);
  const r = await c.messages.create({ model: t.model, max_tokens: 16, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] });
  const text = r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim();
  return { ok: true as const, model: r.model, latencyMs: Date.now() - started, reply: text.slice(0, 40) };
}

export async function listAiModels(t: AiTarget) {
  const c = await aiClient(t);
  const out: Array<{ id: string; name: string }> = [];
  for await (const m of c.models.list({ limit: 100 })) {
    out.push({ id: m.id, name: m.display_name ?? m.id });
    if (out.length >= 200) break;
  }
  return out;
}

export async function saveAiSettings(
  q: Queryable,
  tenantId: string,
  by: string,
  input: { mode: AiMode; baseUrl?: string; apiKey?: string; model?: string; dailyCap?: number },
) {
  const cur = await loadAiSettings(q, tenantId);
  let baseUrl = cur.base_url;
  let keyEnc = cur.api_key_enc;
  let hint = cur.key_hint;
  let model = cur.model;
  if (input.mode === 'platform' && !(await platformAi(q, { forBusinesses: true }))) throw new ApiError(400, 'ai_platform_off', 'NoosGuard has no Claude access configured. Use your own key instead.');
  if (input.mode === 'own') {
    baseUrl = checkBaseUrl(input.baseUrl || cur.base_url || ANTHROPIC_URL);
    if (input.apiKey) {
      keyEnc = encryptSecret(input.apiKey);
      hint = keyHint(input.apiKey);
    }
    // A new address with the old key would send that key somewhere else: ask for it again.
    if (cur.base_url && baseUrl !== cur.base_url && !input.apiKey) throw new ApiError(400, 'ai_key_required', 'Enter the API key again when you change the address.');
    if (!keyEnc) throw new ApiError(400, 'ai_key_required', 'Enter the API key.');
    model = input.model?.trim() || model || DEFAULT_MODEL;
  }
  await q.query(
    `INSERT INTO tenant_ai_settings (tenant_id, mode, base_url, api_key_enc, key_hint, model, daily_cap, updated_by, updated_at, last_ok_at, last_error)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),NULL,NULL)
     ON CONFLICT (tenant_id) DO UPDATE SET mode=$2, base_url=$3, api_key_enc=$4, key_hint=$5, model=$6, daily_cap=$7, updated_by=$8, updated_at=NOW(), last_ok_at=NULL, last_error=NULL`,
    [tenantId, input.mode, baseUrl, keyEnc, hint, model, input.dailyCap ?? cur.daily_cap, by],
  );
}

/** Removes the stored key and goes back to the built-in model. */
export async function clearAiSettings(q: Queryable, tenantId: string, by: string) {
  await q.query(
    `UPDATE tenant_ai_settings SET mode='noosai', api_key_enc=NULL, key_hint=NULL, base_url=NULL, model=NULL, last_ok_at=NULL, last_error=NULL, updated_by=$2, updated_at=NOW() WHERE tenant_id=$1`,
    [tenantId, by],
  );
}

export async function recordAiResult(q: Queryable, tenantId: string, error: string | null) {
  await q.query(
    error
      ? `UPDATE tenant_ai_settings SET last_error=$2 WHERE tenant_id=$1`
      : `UPDATE tenant_ai_settings SET last_ok_at=NOW(), last_error=NULL WHERE tenant_id=$1`,
    error ? [tenantId, error] : [tenantId],
  );
}

export async function publicAiSettings(q: Queryable, s: AiSettingsRow) {
  const p = await platformAi(q, { forBusinesses: true });
  return {
    mode: s.mode,
    baseUrl: s.base_url,
    keySet: Boolean(s.api_key_enc),
    keyHint: s.key_hint,
    model: s.model,
    dailyCap: s.daily_cap,
    lastOkAt: s.last_ok_at,
    lastError: s.last_error,
    updatedBy: s.updated_by,
    updatedAt: s.updated_at,
    platformAvailable: Boolean(p),
    platformModel: p?.model ?? null,
  };
}

/* ------------------------------------------------------------ quota */

/* Some Anthropic-compatible gateways publish the key's quota at
   GET <base>/api/key-info (Bearer key) and their health at /service-status.
   The Anthropic API itself has no such endpoint: `supported: false`. */

export interface Quota {
  supported: boolean;
  name?: string | null;
  tokensTotal?: number | null;
  tokensUsed?: number | null;
  tokensRemaining?: number | null;
  rateLimitPerMin?: number | null;
  activatedAt?: string | null;
  expiresAt?: string | null;
  active?: boolean;
  expired?: boolean;
  exhausted?: boolean;
  maintenance?: boolean;
  maintenanceMessage?: string | null;
  service?: { level: string | null; upstream: string | null } | null;
  error?: string;
  checkedAt: string;
}

const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function gatewayGet(t: Pick<AiTarget, 'mode' | 'baseURL' | 'apiKey'>, path: string, auth = true) {
  if (t.mode === 'own') await assertPublicDestination(t.baseURL);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const r = await fetch(`${t.baseURL}${path}`, { headers: { accept: 'application/json', ...(auth ? { authorization: `Bearer ${t.apiKey}` } : {}) }, signal: ctl.signal, redirect: 'error' });
    const type = r.headers.get('content-type') ?? '';
    const body = type.includes('json') ? ((await r.json().catch(() => null)) as Record<string, unknown> | null) : null;
    return { status: r.status, body };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkQuota(t: Pick<AiTarget, 'mode' | 'baseURL' | 'apiKey'>): Promise<Quota> {
  const checkedAt = new Date().toISOString();
  if (new URL(t.baseURL).host === 'api.anthropic.com') return { supported: false, checkedAt };
  try {
    const r = await gatewayGet(t, '/api/key-info');
    const b = r.body;
    if (!b || r.status === 404 || !('tokens_total' in b || 'tokens_remaining' in b)) {
      if (r.status === 401 || r.status === 403) return { supported: true, error: (b?.error as { message?: string } | undefined)?.message?.slice(0, 160) ?? 'The gateway refused this key.', checkedAt };
      return { supported: false, checkedAt };
    }
    let service: Quota['service'] = null;
    try {
      const s = await gatewayGet(t, '/service-status', false);
      const p = (s.body?.providers as Record<string, { level?: string; upstream?: { description?: string } }> | undefined)?.[String(b.provider ?? 'claude')];
      service = p ? { level: p.level ?? null, upstream: p.upstream?.description ?? null } : null;
    } catch {
      service = null;
    }
    return {
      supported: true,
      name: typeof b.name === 'string' ? b.name.slice(0, 80) : null,
      tokensTotal: numOrNull(b.tokens_total),
      tokensUsed: numOrNull(b.tokens_used),
      tokensRemaining: numOrNull(b.tokens_remaining),
      rateLimitPerMin: numOrNull(b.rate_limit_per_min),
      activatedAt: typeof b.activated_at === 'string' ? b.activated_at : null,
      expiresAt: typeof b.expires_at === 'string' ? b.expires_at : null,
      active: b.is_active !== false,
      expired: b.is_expired === true,
      exhausted: b.is_exhausted === true,
      maintenance: b.maintenance === true,
      maintenanceMessage: typeof b.maintenance_message === 'string' ? b.maintenance_message.slice(0, 200) : null,
      service,
      checkedAt,
    };
  } catch (err) {
    return { supported: true, error: safeError(err, t.apiKey), checkedAt };
  }
}

/** The gateway's own log of this key's recent requests (when it publishes one). */
export async function quotaHistory(t: Pick<AiTarget, 'mode' | 'baseURL' | 'apiKey'>, page = 1) {
  const r = await gatewayGet(t, `/api/key-info/history?page=${Math.max(1, Math.min(500, page))}&limit=30`);
  const rows = (r.body?.usage_history as Array<Record<string, unknown>> | undefined) ?? null;
  if (!rows) return null;
  return {
    rows: rows.slice(0, 30).map((x) => ({
      at: String(x.created_at ?? ''),
      model: String(x.model ?? ''),
      input: numOrNull(x.input_tokens),
      output: numOrNull(x.output_tokens),
      total: numOrNull(x.total_tokens),
      cacheRead: numOrNull(x.cache_read),
      ms: numOrNull(x.duration_ms),
      status: numOrNull(x.status_code),
    })),
    pagination: (r.body?.usage_history_pagination as { page: number; total: number; total_pages: number } | undefined) ?? null,
  };
}

/** A provider that cannot serve requests right now (by its last quota check). */
export const unusable = (q: Quota | null | undefined) => Boolean(q && q.supported && !q.error && (q.expired || q.exhausted || q.active === false || q.maintenance));
