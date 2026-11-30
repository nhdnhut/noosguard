import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { Db } from '../db';
import type { ConsoleUser } from '../lib/access';
import { uuid } from '../lib/crypto';
import { STAFF_PERMISSIONS, type StaffRole } from '../lib/permissions';
import { aiClient, type AiTarget } from './aiProvider';
import { businessTools, runChatLoop, runTool, toolLabel, type ChatEvent, type ChatInput } from './assistant';
import { mailStatus } from './mail';
import { statusReport } from './monitor';
import { opsHealth } from './opsAlerts';
import { platformSettings, settingsSchema } from './platformSettings';
import { staffPropose, staffProposeTool } from './assistantActions';

/* The admin-site assistant for NoosGuard staff: platform health, businesses,
   cross-merchant risk, API and webhook health, and — through tenant_tool —
   the same read-only analyses a business sees, for any business.
   Its tools read. Platform admins can get PROPOSALS (assistantActions.ts):
   a card that runs only after they click Agree, audited. No customer identities, no staff or
   requester emails, no message bodies reach the model. */

const days = z.number().int().min(1).max(90).default(7);

const PAGES = `Admin pages (link with markdown):
- /ops — overview; /ops/accounts and /ops/accounts/<id> — businesses (suspend/reactivate, plan, status)
- /ops/users — console users (disable, reset password, reset 2FA, force sign-out, roles)
- /ops/noosid — NoosID people; /ops/inquiries — contact requests; /ops/mail — email templates, log, test send
- /ops/transactions — every payment; /ops/connections — API keys and webhooks per business (revoke key, redeliver)
- /ops/network — cards/devices shared by several businesses; /ops/map — global map
- /ops/developers — API usage, errors, latency, SDKs, webhook health per business
- /ops/settings — platform settings and AI providers (import the server's key, add, test, choose default)
- /ops/audit — audit log; /ops/status — uptime; /ops/tests — end-to-end runs; /ops/system — backups, jobs, health`;

interface StaffTool {
  tool: Anthropic.Tool;
  label: { vi: string; en: string };
  input: z.ZodType;
  run: (db: Db, input: never, ctx: { canRead: boolean; locale: 'vi' | 'en' }) => Promise<unknown>;
}

const num = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null || isNaN(Number(v)) ? v : Number(v)]));

async function findTenant(db: Db, ref: string) {
  const [t] = await db.query<{ id: string; name: string }>(
    /^[0-9a-f-]{36}$/i.test(ref) ? `SELECT id, name FROM tenants WHERE id=$1` : `SELECT id, name FROM tenants WHERE name ILIKE '%' || $1 || '%' OR slug ILIKE '%' || $1 || '%' ORDER BY created_at LIMIT 1`,
    [ref],
  );
  return t ?? null;
}

const TOOLS: StaffTool[] = [
  {
    tool: { name: 'platform_overview', description: 'Whole-platform numbers: businesses (live, suspended, new), users, NoosID people, payments and verdicts in the last 24 h, pending reviews, webhook failures, AI modes.', input_schema: { type: 'object', properties: {} } },
    label: { vi: 'Đang xem tổng quan nền tảng', en: 'Reading the platform overview' },
    input: z.object({}),
    run: async (db) => {
      const [c] = await db.query<Record<string, string>>(
        `SELECT (SELECT COUNT(*) FROM tenants) AS businesses, (SELECT COUNT(*) FROM tenants WHERE status='LIVE' AND suspended_at IS NULL) AS live,
           (SELECT COUNT(*) FROM tenants WHERE suspended_at IS NOT NULL) AS suspended, (SELECT COUNT(*) FROM tenants WHERE created_at > NOW() - interval '7 days') AS new_7d,
           (SELECT COUNT(*) FROM users WHERE role='MERCHANT') AS merchant_users, (SELECT COUNT(*) FROM noosid_users) AS noosid_people,
           (SELECT COUNT(*) FROM tx_sessions WHERE created_at > NOW() - interval '24 hours') AS payments_24h,
           (SELECT COUNT(*) FROM tx_sessions WHERE created_at > NOW() - interval '24 hours' AND livemode) AS live_payments_24h,
           (SELECT COUNT(*) FROM tx_sessions WHERE review_status='PENDING') AS pending_review,
           (SELECT COUNT(*) FROM webhook_deliveries WHERE status='FAILED' AND created_at > NOW() - interval '24 hours') AS webhook_failed_24h,
           (SELECT COUNT(*) FROM inquiries WHERE status='NEW') AS new_inquiries`,
      );
      const verdicts = await db.query<{ verdict: string; n: string }>(`SELECT COALESCE(verdict,'OPEN') AS verdict, COUNT(*) AS n FROM tx_sessions WHERE created_at > NOW() - interval '24 hours' GROUP BY 1`);
      const ai = await db.query<{ mode: string; n: string }>(`SELECT COALESCE(s.mode,'noosai') AS mode, COUNT(*) AS n FROM tenants t LEFT JOIN tenant_ai_settings s ON s.tenant_id=t.id GROUP BY 1`);
      return { ...num(c), verdicts24h: Object.fromEntries(verdicts.map((v) => [v.verdict, Number(v.n)])), aiModes: Object.fromEntries(ai.map((v) => [v.mode, Number(v.n)])) };
    },
  },
  {
    tool: {
      name: 'list_businesses',
      description: 'Businesses with their status, plan, age, payments, deny and hold rates, pending reviews, API errors and webhook failures in the window. Sort by risk (deny rate), volume, errors or newest.',
      input_schema: { type: 'object', properties: { sort: { type: 'string', enum: ['risk', 'volume', 'errors', 'newest'] }, days: { type: 'integer', minimum: 1, maximum: 90 }, limit: { type: 'integer', minimum: 1, maximum: 50 } } },
    },
    label: { vi: 'Đang xem danh sách doanh nghiệp', en: 'Listing businesses' },
    input: z.object({ sort: z.enum(['risk', 'volume', 'errors', 'newest']).default('risk'), days, limit: z.number().int().min(1).max(50).default(15) }),
    run: async (db, i: { sort: string; days: number; limit: number }) => {
      const order = { risk: 'deny_rate DESC NULLS LAST, payments DESC', volume: 'payments DESC', errors: 'api_errors DESC, webhook_failed DESC', newest: 'created_at DESC' }[i.sort];
      const rows = await db.query<Record<string, unknown>>(
        `SELECT * FROM (
           SELECT t.id, t.name, t.status, t.plan, t.account_type, t.created_at, (t.suspended_at IS NOT NULL) AS suspended,
             (SELECT COUNT(*) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.created_at > NOW() - make_interval(days => $1)) AS payments,
             (SELECT ROUND(AVG(CASE WHEN s.verdict='DENY' THEN 1.0 ELSE 0 END), 3) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.created_at > NOW() - make_interval(days => $1)) AS deny_rate,
             (SELECT ROUND(AVG(CASE WHEN s.verdict='HOLD' THEN 1.0 ELSE 0 END), 3) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.created_at > NOW() - make_interval(days => $1)) AS hold_rate,
             (SELECT COUNT(*) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.review_status='PENDING') AS pending_review,
             (SELECT COUNT(*) FROM api_request_log l WHERE l.tenant_id=t.id AND l.status >= 400 AND l.created_at > NOW() - make_interval(days => $1)) AS api_errors,
             (SELECT COUNT(*) FROM webhook_deliveries w WHERE w.tenant_id=t.id AND w.status='FAILED' AND w.created_at > NOW() - make_interval(days => $1)) AS webhook_failed
           FROM tenants t) x
         ORDER BY ${order} LIMIT $2`,
        [i.days, i.limit],
      );
      return { days: i.days, businesses: rows.map((r) => ({ ...num(r), id: r.id, name: r.name, status: r.status, plan: r.plan, created_at: r.created_at, page: `/ops/accounts/${String(r.id)}` })) };
    },
  },
  {
    tool: {
      name: 'business_detail',
      description: "One business by id or (part of) its name: setup (keys, webhook, origins, sites, members by role), AI mode, verdict mix and API health in the window. No people's emails.",
      input_schema: { type: 'object', properties: { business: { type: 'string', description: 'Business id or name' }, days: { type: 'integer', minimum: 1, maximum: 90 } }, required: ['business'] },
    },
    label: { vi: 'Đang xem một doanh nghiệp', en: 'Reading one business' },
    input: z.object({ business: z.string().trim().min(2).max(120), days }),
    run: async (db, i: { business: string; days: number }) => {
      const t = await findTenant(db, i.business);
      if (!t) return { error: 'No business matches.' };
      const [b] = await db.query<Record<string, unknown>>(
        `SELECT t.id, t.name, t.status, t.plan, t.account_type, t.industry, t.country, t.created_at, t.suspended_at, t.suspended_reason, (t.webhook_url IS NOT NULL) AS webhook,
           COALESCE(array_length(t.allowed_origins, 1), 0) AS origins, t.require_2fa, COALESCE(s.mode,'noosai') AS ai_mode,
           (SELECT COUNT(*) FROM api_keys k WHERE k.tenant_id=t.id AND k.revoked_at IS NULL) AS active_keys,
           (SELECT COUNT(*) FROM sites x WHERE x.tenant_id=t.id) AS sites
         FROM tenants t LEFT JOIN tenant_ai_settings s ON s.tenant_id=t.id WHERE t.id=$1`,
        [t.id],
      );
      const members = await db.query<{ role: string; n: string }>(`SELECT role, COUNT(*) AS n FROM tenant_members WHERE tenant_id=$1 GROUP BY 1`, [t.id]);
      const mix = await db.query<{ livemode: boolean; verdict: string; n: string }>(
        `SELECT livemode, COALESCE(verdict,'OPEN') AS verdict, COUNT(*) AS n FROM tx_sessions WHERE tenant_id=$1 AND created_at > NOW() - make_interval(days => $2) GROUP BY 1, 2`,
        [t.id, i.days],
      );
      const [api] = await db.query<Record<string, string | null>>(
        `SELECT COUNT(*) AS requests, COUNT(*) FILTER (WHERE status >= 400) AS errors, MAX(created_at) AS last_call FROM api_request_log WHERE tenant_id=$1 AND created_at > NOW() - make_interval(days => $2)`,
        [t.id, i.days],
      );
      return {
        ...b,
        members: Object.fromEntries(members.map((m) => [m.role, Number(m.n)])),
        verdicts: mix.map((m) => ({ mode: m.livemode ? 'live' : 'test', verdict: m.verdict, n: Number(m.n) })),
        api: num(api),
        page: `/ops/accounts/${t.id}`,
      };
    },
  },
  {
    tool: {
      name: 'tenant_tool',
      description:
        "Run one of a business's own read-only analyses for any business: list_payments, explain_payment, risk_overview, map_analysis, fraud_rings, decision_pipeline, get_setup, simulate_protection, business_overview. Pass the business id or name, test or live mode, the tool name and its input.",
      input_schema: {
        type: 'object',
        properties: {
          business: { type: 'string' },
          mode: { type: 'string', enum: ['test', 'live'] },
          tool: { type: 'string', enum: ['business_overview', 'list_payments', 'explain_payment', 'risk_overview', 'map_analysis', 'fraud_rings', 'decision_pipeline', 'get_setup', 'simulate_protection'] },
          input: { type: 'object', description: "The tool's own input, as for the business assistant" },
        },
        required: ['business', 'tool'],
      },
    },
    label: { vi: 'Đang phân tích dữ liệu của doanh nghiệp', en: "Analysing a business's data" },
    input: z.object({ business: z.string().trim().min(2).max(120), mode: z.enum(['test', 'live']).default('test'), tool: z.string(), input: z.record(z.string(), z.unknown()).default({}) }),
    run: async (db, i: { business: string; mode: 'test' | 'live'; tool: string; input: Record<string, unknown> }, ctx) => {
      const t = await findTenant(db, i.business);
      if (!t) return { error: 'No business matches.' };
      if (!businessTools().some((x) => x.name === i.tool)) return { error: 'Unknown tool.' };
      const out = await runTool(db, { id: t.id, livemode: i.mode === 'live' }, ctx.canRead, i.tool, i.input);
      return { business: t.name, businessId: t.id, mode: i.mode, tool: i.tool, result: out };
    },
  },
  {
    tool: {
      name: 'cross_merchant',
      description: 'Cards and devices seen at more than one business in the window (short hashes, never card numbers), with how many businesses, payments, denies and fraud labels. Use for fraud spreading across merchants.',
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 90 }, mode: { type: 'string', enum: ['test', 'live'] } } },
    },
    label: { vi: 'Đang dò thẻ và thiết bị dùng ở nhiều doanh nghiệp', en: 'Looking for cards and devices shared across businesses' },
    input: z.object({ days: z.number().int().min(1).max(90).default(30), mode: z.enum(['test', 'live']).default('test') }),
    run: async (db, i: { days: number; mode: string }) => {
      const rows = await db.query<Record<string, unknown>>(
        `WITH s AS (
           SELECT s.tenant_id, s.verdict, s.customer_ref, CASE WHEN s.card_bin IS NOT NULL THEN s.card_bin || ':' || s.card_last4 END AS card, d.thumbprint AS device,
             EXISTS (SELECT 1 FROM ai_labels l WHERE l.session_id=s.id AND l.label='fraud') AS fraud
           FROM tx_sessions s LEFT JOIN devices d ON d.id=s.device_id
           WHERE s.livemode=$2 AND s.created_at > NOW() - make_interval(days => $1)
         ), ids AS (SELECT 'card' AS kind, card AS ident, * FROM s WHERE card IS NOT NULL UNION ALL SELECT 'device', device, * FROM s WHERE device IS NOT NULL)
         SELECT kind, md5('ng-xm:' || kind || ':' || ident) AS h, COUNT(DISTINCT tenant_id) AS businesses, COUNT(*) AS payments,
           COUNT(*) FILTER (WHERE verdict='DENY') AS denied, COUNT(*) FILTER (WHERE fraud) AS fraud, COUNT(DISTINCT tenant_id::text || customer_ref) AS customers
         FROM ids GROUP BY 1, 2 HAVING COUNT(DISTINCT tenant_id) > 1 ORDER BY 3 DESC, 6 DESC LIMIT 30`,
        [i.days, i.mode === 'live'],
      );
      return { days: i.days, mode: i.mode, shared: rows.map((r) => ({ ...num(r), kind: r.kind, id: `${r.kind === 'card' ? 'C' : 'D'}-${String(r.h).slice(0, 10)}` })), page: '/ops/network' };
    },
  },
  {
    tool: {
      name: 'api_health',
      description: 'Public API health across businesses: requests, 4xx/5xx, p50/p95 latency, top error codes, businesses with the most errors and failed webhooks.',
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 30 } } },
    },
    label: { vi: 'Đang kiểm tra sức khỏe API', en: 'Checking API health' },
    input: z.object({ days: z.number().int().min(1).max(30).default(7) }),
    run: async (db, i: { days: number }) => {
      const [t] = await db.query<Record<string, unknown>>(
        `SELECT COUNT(*) AS requests, COUNT(*) FILTER (WHERE status >= 500) AS server_errors, COUNT(*) FILTER (WHERE status BETWEEN 400 AND 499) AS client_errors,
           ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ms)) AS p50_ms, ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY ms)) AS p95_ms
         FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1)`,
        [i.days],
      );
      const codes = await db.query<Record<string, unknown>>(`SELECT error_code, status, COUNT(*) AS n FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1) AND error_code IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 10`, [i.days]);
      const worst = await db.query<Record<string, unknown>>(
        `SELECT t.name, COUNT(l.id) FILTER (WHERE l.status >= 400) AS api_errors, COUNT(l.id) AS requests,
           (SELECT COUNT(*) FROM webhook_deliveries w WHERE w.tenant_id=t.id AND w.status='FAILED' AND w.created_at > NOW() - make_interval(days => $1)) AS webhook_failed
         FROM tenants t LEFT JOIN api_request_log l ON l.tenant_id=t.id AND l.created_at > NOW() - make_interval(days => $1)
         GROUP BY t.id, t.name ORDER BY 2 DESC, 4 DESC LIMIT 10`,
        [i.days],
      );
      return { days: i.days, totals: num(t), errorCodes: codes.map(num), worst: worst.map((w) => ({ ...num(w), name: w.name })), page: '/ops/developers' };
    },
  },
  {
    tool: { name: 'system_health', description: 'Uptime of every public address, backups and restore checks, background jobs, email setup, the latest end-to-end test runs, and platform settings.', input_schema: { type: 'object', properties: {} } },
    label: { vi: 'Đang kiểm tra hệ thống', en: 'Checking the system' },
    input: z.object({}),
    run: async (db) => {
      const status = await statusReport(db);
      const health = await opsHealth(db).catch(() => null);
      const runs = await db.query<Record<string, unknown>>(`SELECT status, trigger, created_at, finished_at, summary FROM test_runs ORDER BY created_at DESC LIMIT 3`);
      const { staffInbox: _s, ...mail } = mailStatus();
      const ai = await db.query<{ name: string; model: string; is_default: boolean; enabled: boolean; quota: Record<string, unknown> | null; last_error: string | null }>(
        `SELECT name, model, is_default, enabled, quota, last_error FROM ai_providers ORDER BY is_default DESC, priority`,
      );
      return {
        uptime: status.targets.map(({ url: _u, ...x }) => x),
        health,
        mail,
        e2e: runs,
        settings: await platformSettings(db),
        aiProviders: ai.map((p) => ({ name: p.name, model: p.model, default: p.is_default, enabled: p.enabled, lastError: p.last_error, quota: p.quota ? { tokensRemaining: p.quota.tokensRemaining, tokensTotal: p.quota.tokensTotal, expiresAt: p.quota.expiresAt, exhausted: p.quota.exhausted, expired: p.quota.expired, maintenance: p.quota.maintenance, service: p.quota.service } : null })),
        pages: ['/ops/status', '/ops/system', '/ops/tests', '/ops/settings'],
      };
    },
  },
  {
    tool: { name: 'inquiries', description: 'Contact requests by status with company, industry, requirement and age (no emails or message text).', input_schema: { type: 'object', properties: { status: { type: 'string', enum: ['NEW', 'CONTACTED', 'CLOSED'] } } } },
    label: { vi: 'Đang xem yêu cầu liên hệ', en: 'Reading contact requests' },
    input: z.object({ status: z.enum(['NEW', 'CONTACTED', 'CLOSED']).default('NEW') }),
    run: async (db, i: { status: string }) => {
      const rows = await db.query<Record<string, unknown>>(`SELECT reference, company, industry, requirement, volume, created_at FROM inquiries WHERE status=$1 ORDER BY created_at DESC LIMIT 20`, [i.status]);
      return { status: i.status, inquiries: rows, page: '/ops/inquiries' };
    },
  },
];

export const staffToolLabel = (name: string, locale: 'vi' | 'en') => TOOLS.find((t) => t.tool.name === name)?.label[locale] ?? toolLabel(name, locale);

export async function runStaffTool(db: Db, name: string, raw: unknown, ctx: { canRead: boolean; locale: 'vi' | 'en' }) {
  const def = TOOLS.find((t) => t.tool.name === name);
  if (!def) return { error: `Unknown tool ${name}` };
  const parsed = def.input.safeParse(raw ?? {});
  if (!parsed.success) return { error: `Invalid input: ${parsed.error.issues.map((x) => x.message).join('; ')}` };
  return def.run(db, parsed.data as never, ctx);
}

export function staffSystemPrompt(u: ConsoleUser, locale: 'vi' | 'en') {
  return `You are the NoosGuard staff assistant in the platform admin site. The person asking is ${u.role} staff.
You help operate the platform: health, businesses, fraud across merchants, API and webhook problems, AI usage, and you can run any business's own read-only analyses through tenant_tool.

Rules:
- Answer in ${locale === 'vi' ? 'Vietnamese' : 'English'}, short and concrete: what you found, why it matters, what to do next with a link to the admin page.
- Every number comes from a tool. Never invent data; say when samples are small.
- You never change anything yourself. ${u.role === 'PLATFORM_ADMIN' ? 'When asked (or when it clearly follows), call propose_action for a platform setting, suspending/reactivating a business, or an inquiry status: a card with Agree / Cancel appears and it runs only after the admin agrees. Suspensions affect real merchants: state the evidence first.' : 'This staff role cannot approve changes; recommend the action and the page for a platform admin.'} Anything else: link the page; a person does it. Never claim a proposal is done. Name the buttons as shown: ${locale === 'vi' ? '“Đồng ý” / “Hủy”' : '“Agree” / “Cancel”'}.
- Never ask for or repeat secrets. You do not see customer identities or people's emails; do not try to identify them.
- Business-level data is the business's own; use it only to operate and protect the platform.

${PAGES}`;
}

export async function staffChat(db: Db, u: ConsoleUser, target: AiTarget, input: z.infer<typeof ChatInput>, locale: 'vi' | 'en', emit: (e: ChatEvent) => Promise<void>, signal: AbortSignal) {
  const client = await aiClient(target);
  const canRead = Boolean(STAFF_PERMISSIONS[u.role as StaffRole]?.includes('sessions.read'));
  const messages: Anthropic.MessageParam[] = input.messages.map((m) => ({ role: m.role, content: m.content }));
  if (input.page) {
    const last = messages[messages.length - 1];
    last.content = `${String(last.content)}\n\n(Currently open page: ${input.page})`;
  }
  return runChatLoop({
    client,
    model: target.model,
    system: staffSystemPrompt(u, locale),
    tools: [...TOOLS.map((t) => t.tool), ...(u.role === 'PLATFORM_ADMIN' ? [staffProposeTool] : [])],
    messages,
    run: async (name, raw) => {
      if (name !== 'propose_action') return runStaffTool(db, name, raw, { canRead, locale });
      const card = await staffPropose(db, u, raw, locale, settingsSchema as never);
      await emit({ type: 'action', action: card });
      return { proposed: true, id: card.id, title: card.title, status: 'Waiting for the admin to click Agree or Cancel. Nothing has changed yet.' };
    },
    label: (name) => (name === 'propose_action' ? (locale === 'vi' ? 'Đang chuẩn bị đề xuất' : 'Preparing a proposal') : staffToolLabel(name, locale)),
    locale,
    emit,
    signal,
  });
}

export async function logStaffChat(db: Db, u: ConsoleUser, r: { tools: string[]; usage: { input: number; output: number }; error?: string | null; model: string }) {
  await db.query(
    `INSERT INTO ai_staff_chat_log (id, user_id, user_label, model, tools, input_tokens, output_tokens, error) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [uuid(), u.id, `${u.email} (${u.role})`, r.model, JSON.stringify(r.tools), r.usage.input, r.usage.output, r.error ?? null],
  );
}

export async function staffChatsToday(db: Db) {
  const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_staff_chat_log WHERE created_at > NOW() - interval '1 day'`);
  return Number(n);
}
