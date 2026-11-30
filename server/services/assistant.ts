import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { Queryable } from '../db';
import type { TenantContext } from '../lib/access';
import { uuid } from '../lib/crypto';
import { aiClient, type AiTarget } from './aiProvider';
import { facts } from './copilot';
import { buildGraph } from './graph';
import { sessionDetail } from './insight';
import { mapAnalysis, pipeline, riskOverview } from './noosai';
import { getProtection } from './protection';

/* The dashboard assistant: answers questions about the business's own
   payments, explains decisions, suggests next steps, and tries out protection
   changes on past payments before anyone changes a setting.

   - Read-only. Its tools only read; it never changes a setting, releases or
     rejects a payment. It links to the page where a person does that.
   - Non-identifying. Tools return counts, amounts, reasons and short payment
     ids; never emails, names, card numbers, IPs or customer references.
   - Scoped. Every tool runs in the caller's business and test/live mode, and
     payment data needs sessions.read.
   - Recorded without content: one row per question (who, when, tools used,
     tokens). The conversation itself is not stored. */

export const MAX_TURNS = 24;
const MAX_ROUNDS = 7;

type Scope = { id: string; livemode: boolean };
const days = z.number().int().min(1).max(90).default(7);

const PAGES = `Dashboard pages (link with markdown, e.g. [Giao dịch](/admin/transactions)):
- /admin — Tổng quan / Overview
- /admin/analytics — Phân tích / Analytics
- /admin/transactions — Giao dịch: search and filter all payments
- /admin/sessions/<id> — one payment: layers, model factors, explanation, release/reject (needs sessions.review)
- /admin/ai — NoosAI & rà soát: review queue of held payments, NoosAI recommendations (maker-checker)
- /admin/noosai — NoosAI quyết định thế nào: the decision pipeline with real counts
- /admin/events — Sự kiện bảo mật: live security events
- /admin/map — Bản đồ giao dịch: payments by country, regional analysis
- /admin/network — Mạng lưới giao dịch: graph of customers/devices/cards, fraud rings
- /admin/cases — Vụ việc: investigation cases
- /admin/models — Mô hình & huấn luyện: champion/shadow models, training, promotion
- /admin/security — Shield & Pulse: NoosShield page-integrity alerts, NoosPulse checkout signals
- /admin/lab — Sandbox Lab: simulate attacks/traffic in test mode
- /admin/customers, /admin/cards — customers, cards & issuing banks
- /admin/developers — API reference, API explorer, webhooks, hosted checkout, sandbox values
- /admin/integrate — Trung tâm tích hợp: step-by-step integration for each stack
- /admin/connections — Trạng thái kết nối; /admin/integrations — API & webhook (keys, webhook endpoint, signing secret, deliveries)
- /admin/members — team and roles
- /admin/settings?tab=protection — Mức bảo vệ (presets cautious/balanced/relaxed/custom, model threshold, hold above amount, new-device hold, auto-decide, fail mode)
- /admin/settings?tab=lists — allow & block lists (customer, email domain, BIN, card country)
- /admin/settings?tab=notifications — Telegram / email alerts
- /admin/settings?tab=connectors — Stripe / PayPal dispute connectors (disputes become fraud labels)
- /admin/settings?tab=ai — AI provider for explanations and this assistant`;

const PRODUCT = `NoosGuard protects online payments for small and large shops. Ecosystem:
- NoosPulse: checkout signals (velocity, card testing, bot patterns) before the payment.
- NoosShield: browser tag watching the checkout page for skimmers / injected scripts.
- NoosID: shopper app; passkey device binding and approving payments by phone (QR link).
- NoosAI: the risk model (logistic + gradient-boosted trees), trained on the business's own labels, champion/shadow with maker-checker promotion; plus deterministic analyses (map, network rings, risk drivers).
Decision per payment: Pulse → device signature → NoosID → allow/block lists and policies → model score vs threshold → playbook → human review (HOLD) → labels → retraining.
Verdicts: ALLOW, HOLD (waits for a person: release or reject), DENY.
Integration: server SDK (@noosguard/node) checkout.start → shopper signs on device → checkout.complete; webhooks session.held/released/rejected; attachPayment(sessionId, paymentId) after charging so disputes find the payment.
Sandbox (test mode only): customer refs test_hold_*, test_deny_*, test_noosid_*; amount 1337 holds.
Test vs live: separate keys and data; the dashboard shows one mode at a time (Test/Live switch in the top bar).

Exact setup facts (do not invent other steps or fields):
- API keys and webhook: page "API & webhook" (/admin/integrations). Create secret key ngk_test_…/ngk_live_… (shown once) and publishable key ngp_…; roll keys. Webhook: one endpoint URL field (https), "send test" button, signing secret shown once with rotation (24 h grace for the old secret), and the list of recent deliveries with status codes. There is no per-event selection: every event is sent.
- Node SDK: import { NoosGuard } from '@noosguard/node'; const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY }). Webhook secret is passed to verify(), not to the constructor.
- Webhook verification: header X-NoosGuard-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>. With the SDK: ng.webhooks.verify(rawBody, req.headers['x-noosguard-signature'], secret). Use the raw body, reject old timestamps, answer 2xx fast, process idempotently (deliveries retry).
- Developers page (/admin/developers): tabs Setup checklist, API reference, API explorer (test mode; runs real calls with a short-lived key), Webhooks (send a sample event of a chosen type, delivery detail, replay), Hosted checkout pages, Sandbox values.
- Integration hub (/admin/integrate): step-by-step for Node, Next.js, PHP, Python, WooCommerce plugin, hosted page, with a live integration check.
- Connection status (/admin/connections): last API call, browser tag seen, webhook health.
- Allowed origins (shop websites that may load noosguard.js and receive hosted-page results): edited on "API & webhook" (/admin/integrations); adding a shop site in onboarding also adds its origin.
If you are not sure about a UI detail, say so and link the page instead of guessing.`;

export function systemPrompt(t: { tenantName: string; livemode: boolean; locale: 'vi' | 'en'; canRead: boolean; canReview: boolean; canManage: boolean }) {
  return `You are the NoosGuard assistant inside the dashboard of the business "${t.tenantName}" (${t.livemode ? 'LIVE' : 'TEST'} data).
You help the shop's team: support questions about NoosGuard, explanations of decisions, analysis of their payments, suggestions, and trying out protection changes on past payments before they change anything.

Rules:
- Answer in ${t.locale === 'vi' ? 'Vietnamese' : 'English'}, plainly, for a shop owner who is not a fraud expert. Short paragraphs and lists; no tables wider than 4 columns.
- Use the tools for any number about this business. Never invent numbers, payments or causes; say when data is missing or a sample is too small (fewer than ~30 payments or ~10 labels).
- You cannot change anything. To act, give the exact page as a markdown link and say what to click. Settings changes, releases and rejections are made by a person.
- Suggestions are advice. For protection changes, run simulate_protection first and give the trade-off (more fraud stopped vs more good customers held).
- Never ask for or repeat secrets (API keys, passwords). You never see customer identities; do not try to identify people.
- If a question is outside NoosGuard and payments security, say briefly that you help with NoosGuard.
- Payment ids are short prefixes; link a payment as [#abcd1234](/admin/sessions/<full id>).
- The user's permissions: read payments ${t.canRead ? 'yes' : 'no'}, review holds ${t.canReview ? 'yes' : 'no'}, change settings ${t.canManage ? 'yes' : 'no'}.

${PRODUCT}

${PAGES}`;
}

/* ------------------------------------------------------------- tools */

interface ToolDef {
  tool: Anthropic.Tool;
  label: { vi: string; en: string };
  input: z.ZodType;
  needsRead: boolean;
  run: (q: Queryable, s: Scope, input: never) => Promise<unknown>;
}

const shortReasons = (r: string[] | null) => (r ?? []).map((x) => x.replace(/noosid:[^\s]+/, 'noosid:<linked>')).slice(0, 6);

const TOOLS: ToolDef[] = [
  {
    tool: {
      name: 'business_overview',
      description: 'Counts and amounts of payments in the last N days: by verdict, pending reviews, top decision reasons, currencies. Use first for "how are we doing" questions.',
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 90, description: 'Window in days (default 7)' } } },
    },
    label: { vi: 'Đang xem tổng quan giao dịch', en: 'Reading the payment overview' },
    input: z.object({ days }),
    needsRead: true,
    run: async (q, s, { days: d }: { days: number }) => {
      const [mix] = await q.query<Record<string, string>>(
        `SELECT COUNT(*) AS payments, COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
           COUNT(*) FILTER (WHERE verdict='DENY') AS deny, COUNT(*) FILTER (WHERE review_status='PENDING') AS pending_review,
           COUNT(*) FILTER (WHERE review_status='RELEASED') AS released, COUNT(*) FILTER (WHERE review_status='REJECTED') AS rejected,
           COUNT(DISTINCT customer_ref) AS customers
         FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3) AND verdict IS NOT NULL`,
        [s.id, s.livemode, d],
      );
      const amounts = await q.query<{ currency: string; n: string; total: string }>(
        `SELECT currency, COUNT(*) AS n, SUM(amount_cents) AS total FROM tx_sessions
         WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3) AND verdict IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 5`,
        [s.id, s.livemode, d],
      );
      const reasons = await q.query<{ reason: string; n: string }>(
        `SELECT regexp_replace(r, '^(noosid:).*', '\\1<linked>') AS reason, COUNT(*) AS n
         FROM tx_sessions, jsonb_array_elements_text(reasons) r
         WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3) AND verdict IN ('HOLD','DENY')
         GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
        [s.id, s.livemode, d],
      );
      return {
        days: d,
        ...Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, Number(v)])),
        amounts: amounts.map((a) => ({ currency: a.currency, payments: Number(a.n), totalMinorUnits: Number(a.total) })),
        topHoldDenyReasons: reasons.map((r) => ({ reason: r.reason, payments: Number(r.n) })),
      };
    },
  },
  {
    tool: {
      name: 'list_payments',
      description: 'Recent payments matching a filter, newest first: short id, time, amount, verdict, review status, reasons, country, card brand. No customer identities.',
      input_schema: {
        type: 'object',
        properties: {
          filter: { type: 'string', enum: ['pending_review', 'held', 'denied', 'released', 'rejected', 'recent'] },
          days: { type: 'integer', minimum: 1, maximum: 90 },
          limit: { type: 'integer', minimum: 1, maximum: 20 },
        },
        required: ['filter'],
      },
    },
    label: { vi: 'Đang xem danh sách giao dịch', en: 'Listing payments' },
    input: z.object({ filter: z.enum(['pending_review', 'held', 'denied', 'released', 'rejected', 'recent']), days, limit: z.number().int().min(1).max(20).default(10) }),
    needsRead: true,
    run: async (q, s, i: { filter: string; days: number; limit: number }) => {
      const where: Record<string, string> = {
        pending_review: `review_status='PENDING'`,
        held: `verdict='HOLD'`,
        denied: `verdict='DENY'`,
        released: `review_status='RELEASED'`,
        rejected: `review_status='REJECTED'`,
        recent: `verdict IS NOT NULL`,
      };
      const rows = await q.query<{ id: string; created_at: string; amount_cents: number; currency: string; verdict: string; review_status: string | null; reasons: string[]; geo_country: string | null; card_brand: string | null; ai_suggestion: string | null }>(
        `SELECT id, created_at, amount_cents, currency, verdict, review_status, reasons, geo_country, card_brand, ai_suggestion FROM tx_sessions
         WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3) AND ${where[i.filter]}
         ORDER BY created_at DESC LIMIT $4`,
        [s.id, s.livemode, i.days, i.limit],
      );
      return rows.map((r) => ({
        id: r.id,
        short: r.id.slice(0, 8),
        at: r.created_at,
        amountMinorUnits: r.amount_cents,
        currency: r.currency,
        verdict: r.verdict,
        review: r.review_status,
        reasons: shortReasons(r.reasons),
        country: r.geo_country,
        cardBrand: r.card_brand,
        noosaiSuggestion: r.ai_suggestion,
      }));
    },
  },
  {
    tool: {
      name: 'explain_payment',
      description: 'Everything recorded about one payment, non-identifying: verdict, each check layer, model risk and top factors, customer/card history counts. Accepts the full id or the 8-character short id.',
      input_schema: { type: 'object', properties: { id: { type: 'string', description: 'Payment id or short id' } }, required: ['id'] },
    },
    label: { vi: 'Đang phân tích một giao dịch', en: 'Analysing a payment' },
    input: z.object({ id: z.string().trim().regex(/^[0-9a-f-]{8,36}$/i) }),
    needsRead: true,
    run: async (q, s, { id }: { id: string }) => {
      const [hit] = await q.query<{ id: string }>(
        `SELECT id FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND id::text LIKE $3 ORDER BY created_at DESC LIMIT 1`,
        [s.id, s.livemode, `${id.toLowerCase()}%`],
      );
      if (!hit) return { error: 'No payment with this id in this business and mode.' };
      const d = await sessionDetail(q, s, hit.id);
      if (!d) return { error: 'Not found.' };
      return { id: hit.id, createdAt: d.session.created_at, ...facts(d) };
    },
  },
  {
    tool: {
      name: 'risk_overview',
      description: "This window's risk: verdict mix, how many held payments were released vs rejected (hold precision), top model risk drivers, champion model (version, validation AUC and sample size), label counts.",
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 90 } } },
    },
    label: { vi: 'Đang đọc tổng quan rủi ro của NoosAI', en: "Reading NoosAI's risk overview" },
    input: z.object({ days }),
    needsRead: true,
    run: (q, s, { days: d }: { days: number }) => riskOverview(q, s, d),
  },
  {
    tool: {
      name: 'map_analysis',
      description: 'Payments by shopper country in the window vs the window before: volume, decline rate, foreign cards, findings (new_country, volume_up/down, declines_up, foreign_cards).',
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 90 } } },
    },
    label: { vi: 'Đang phân tích bản đồ giao dịch', en: 'Analysing the payment map' },
    input: z.object({ days }),
    needsRead: true,
    run: async (q, s, { days: d }: { days: number }) => {
      const r = (await mapAnalysis(q, s, d)) as unknown as { regions?: unknown[] } & Record<string, unknown>;
      return Array.isArray(r.regions) ? { ...r, regions: r.regions.slice(0, 15) } : r;
    },
  },
  {
    tool: {
      name: 'fraud_rings',
      description: 'Clusters of customers sharing devices or cards (the transaction network): size, shared device/card counts, denies, fraud labels, risk and the deterministic analysis with suggested actions. Rings = 3+ customers on one device or card.',
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 90 }, onlyRings: { type: 'boolean' } } },
    },
    label: { vi: 'Đang dò mạng lưới và cụm gian lận', en: 'Searching the network for fraud rings' },
    input: z.object({ days: z.number().int().min(1).max(90).default(30), onlyRings: z.boolean().default(true) }),
    needsRead: true,
    run: async (q, s, i: { days: number; onlyRings: boolean }) => {
      const g = await buildGraph(q, s, i.days);
      const list = g.clusters.filter((c) => (i.onlyRings ? c.ring : c.customers > 1));
      return {
        days: i.days,
        sessionsInGraph: g.sessions,
        clusters: list.length,
        top: list.slice(0, 8).map((c) => ({
          cluster: c.id, customers: c.customers, devices: c.devices, cards: c.cards, payments: c.sessions, denied: c.deny, held: c.hold, fraudLabels: c.fraud,
          amountMinorUnits: c.amount, countries: c.countries, maxCustomersOnDevice: c.maxCustomersOnDevice, maxCustomersOnCard: c.maxCustomersOnCard, ring: c.ring, risk: c.risk, analysis: c.analysis,
        })),
        page: '/admin/network',
      };
    },
  },
  {
    tool: {
      name: 'decision_pipeline',
      description: 'How many payments each step of the decision pipeline touched in the window (Pulse, device, NoosID, lists/policy, model, playbook, review, labels).',
      input_schema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 90 } } },
    },
    label: { vi: 'Đang xem đường đi quyết định', en: 'Reading the decision pipeline' },
    input: z.object({ days }),
    needsRead: true,
    run: (q, s, { days: d }: { days: number }) => pipeline(q, s, d),
  },
  {
    tool: {
      name: 'get_setup',
      description: "The business's current protection settings and setup status: preset, model threshold, amount hold, new-device hold, auto-decide, fail mode, API keys, webhook, allowed origins, dispute connectors, notification channels, list entries.",
      input_schema: { type: 'object', properties: {} },
    },
    label: { vi: 'Đang kiểm tra cấu hình', en: 'Checking the setup' },
    input: z.object({}),
    needsRead: false,
    run: async (q, s) => {
      const protection = await getProtection(q, s);
      const count = async (sql: string) => {
        try {
          const [r] = await q.query<{ n: string }>(sql, [s.id, s.livemode]);
          return Number(r?.n ?? 0);
        } catch {
          return null;
        }
      };
      const [tenant] = await q.query<{ webhook_url: string | null }>(`SELECT webhook_url FROM tenants WHERE id=$1`, [s.id]);
      return {
        mode: s.livemode ? 'live' : 'test',
        protection: { ...protection, updatedBy: undefined },
        activeApiKeys: await count(`SELECT COUNT(*) AS n FROM api_keys WHERE tenant_id=$1 AND livemode=$2 AND revoked_at IS NULL`),
        webhookConfigured: Boolean(tenant?.webhook_url),
        disputeConnectors: await count(`SELECT COUNT(*) AS n FROM payment_connectors WHERE tenant_id=$1 AND livemode=$2`),
        listEntries: await count(`SELECT COUNT(*) AS n FROM tenant_lists WHERE tenant_id=$1 AND livemode=$2`),
        paymentsLast7d: await count(`SELECT COUNT(*) AS n FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '7 days'`),
      };
    },
  },
  {
    tool: {
      name: 'simulate_protection',
      description:
        'Try a protection change on past payments without changing anything. Re-scores the window with the stored champion model scores and amounts: how many payments would be held at the given model threshold and/or "hold above amount", vs the current settings, and how that splits across payments people later labelled fraud or legit. Use before suggesting any threshold or amount change.',
      input_schema: {
        type: 'object',
        properties: {
          threshold: { type: 'number', minimum: 0.3, maximum: 0.99, description: 'Model risk threshold to try (hold at or above)' },
          holdAboveMinorUnits: { type: 'integer', minimum: 1, description: 'Hold payments above this amount (minor units of the currency)' },
          days: { type: 'integer', minimum: 1, maximum: 90 },
        },
      },
    },
    label: { vi: 'Đang thử thay đổi trên dữ liệu đã qua', en: 'Trying the change on past payments' },
    input: z.object({ threshold: z.number().min(0.3).max(0.99).optional(), holdAboveMinorUnits: z.number().int().positive().optional(), days: z.number().int().min(1).max(90).default(30) }),
    needsRead: true,
    run: async (q, s, i: { threshold?: number; holdAboveMinorUnits?: number; days: number }) => {
      const cur = await getProtection(q, s);
      const rows = await q.query<{ p: number | null; amount: string; label: string | null; verdict: string }>(
        `SELECT (f.scores->'champion'->>'p')::float AS p, s.amount_cents AS amount, s.verdict,
           (SELECT CASE WHEN bool_or(l.label='fraud') THEN 'fraud' ELSE 'legit' END FROM ai_labels l WHERE l.session_id=s.id) AS label
         FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id
         WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.created_at > NOW() - make_interval(days => $3) AND s.verdict IS NOT NULL`,
        [s.id, s.livemode, i.days],
      );
      const scored = rows.filter((r) => r.p != null);
      const outcome = (th: number, above: number | null) => {
        const flagged = rows.filter((r) => (r.p != null && r.p >= th) || (above != null && Number(r.amount) > above));
        return {
          flagged: flagged.length,
          flaggedShare: rows.length ? Math.round((flagged.length / rows.length) * 1000) / 1000 : null,
          labelledFraudFlagged: flagged.filter((r) => r.label === 'fraud').length,
          labelledLegitFlagged: flagged.filter((r) => r.label === 'legit').length,
        };
      };
      const th = i.threshold ?? cur.threshold;
      const above = i.holdAboveMinorUnits ?? cur.holdAboveCents;
      return {
        days: i.days,
        payments: rows.length,
        withModelScore: scored.length,
        labelled: { fraud: rows.filter((r) => r.label === 'fraud').length, legit: rows.filter((r) => r.label === 'legit').length },
        current: { threshold: cur.threshold, holdAboveMinorUnits: cur.holdAboveCents, ...outcome(cur.threshold, cur.holdAboveCents) },
        proposed: { threshold: th, holdAboveMinorUnits: above, ...outcome(th, above) },
        note: 'Counts only the model threshold and amount rule; signatures, lists, Pulse and new-device holds are unchanged. Already-denied payments stay denied.',
        change: '/admin/settings?tab=protection',
      };
    },
  },
];

export const toolLabel = (name: string, locale: 'vi' | 'en') => TOOLS.find((t) => t.tool.name === name)?.label[locale] ?? name;

export async function runTool(q: Queryable, s: Scope, canRead: boolean, name: string, raw: unknown) {
  const def = TOOLS.find((t) => t.tool.name === name);
  if (!def) return { error: `Unknown tool ${name}` };
  if (def.needsRead && !canRead) return { error: 'This person may not read payment data (sessions.read).' };
  const parsed = def.input.safeParse(raw ?? {});
  if (!parsed.success) return { error: `Invalid input: ${parsed.error.issues.map((x) => x.message).join('; ')}` };
  return def.run(q, s, parsed.data as never);
}

/* -------------------------------------------------------------- chat */

export const ChatInput = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(MAX_TURNS)
    .refine((m) => m[m.length - 1].role === 'user', 'The last message must be the question.'),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_?=&.-]*$/).optional(),
});

export type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string; label: string }
  | { type: 'done'; tools: string[] }
  | { type: 'error'; message: string };

/** The streamed tool loop both assistants use. */
export async function runChatLoop(o: {
  client: Anthropic;
  model: string;
  system: string;
  tools: Anthropic.Tool[];
  messages: Anthropic.MessageParam[];
  run: (name: string, input: unknown) => Promise<unknown>;
  label: (name: string) => string;
  locale: 'vi' | 'en';
  emit: (e: ChatEvent) => Promise<void>;
  signal: AbortSignal;
}) {
  const messages = [...o.messages];
  const used: string[] = [];
  const usage = { input: 0, output: 0 };
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const stream = o.client.messages.stream(
      { model: o.model, max_tokens: 4000, system: o.system, tools: o.tools, messages, output_config: { effort: 'medium' } },
      { signal: o.signal },
    );
    stream.on('text', (delta) => {
      void o.emit({ type: 'text', text: delta });
    });
    const message = await stream.finalMessage();
    usage.input += message.usage.input_tokens;
    usage.output += message.usage.output_tokens;
    const calls = message.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
    if (message.stop_reason !== 'tool_use' || !calls.length) break;
    messages.push({ role: 'assistant', content: message.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const call of calls) {
      used.push(call.name);
      await o.emit({ type: 'tool', name: call.name, label: o.label(call.name) });
      let out: unknown;
      try {
        out = await o.run(call.name, call.input);
      } catch (err) {
        out = { error: err instanceof Error ? err.message.slice(0, 200) : 'Tool failed' };
      }
      const text = JSON.stringify(out);
      results.push({ type: 'tool_result', tool_use_id: call.id, content: text.length > 30_000 ? `${text.slice(0, 30_000)}…(truncated)` : text, ...(out && typeof out === 'object' && 'error' in out ? { is_error: true } : {}) });
    }
    messages.push({ role: 'user', content: results });
    if (round === MAX_ROUNDS - 1) await o.emit({ type: 'text', text: o.locale === 'vi' ? '\n\n(Đã dừng sau nhiều bước tra cứu. Hãy hỏi cụ thể hơn.)' : '\n\n(Stopped after many lookups. Try a narrower question.)' });
  }
  return { tools: used, usage };
}

export const businessTools = () => TOOLS.map((d) => d.tool);

export async function chat(
  q: Queryable,
  t: TenantContext,
  target: AiTarget,
  input: z.infer<typeof ChatInput>,
  locale: 'vi' | 'en',
  emit: (e: ChatEvent) => Promise<void>,
  signal: AbortSignal,
) {
  const client = await aiClient(target);
  const scope = { id: t.tenant.id, livemode: t.livemode };
  const canRead = t.permissions.has('sessions.read');
  const system = systemPrompt({
    tenantName: t.tenant.name,
    livemode: t.livemode,
    locale,
    canRead,
    canReview: t.permissions.has('sessions.review'),
    canManage: t.permissions.has('protection.manage'),
  });
  const messages: Anthropic.MessageParam[] = input.messages.map((m) => ({ role: m.role, content: m.content }));
  if (input.page) {
    const last = messages[messages.length - 1];
    last.content = `${String(last.content)}\n\n(Currently open page: ${input.page})`;
  }
  return runChatLoop({
    client,
    model: target.model,
    system,
    tools: businessTools(),
    messages,
    run: (name, raw) => runTool(q, scope, canRead, name, raw),
    label: (name) => toolLabel(name, locale),
    locale,
    emit,
    signal,
  });
}

export async function logChat(q: Queryable, t: TenantContext, r: { tools: string[]; usage: { input: number; output: number }; error?: string | null; model: string }) {
  await q.query(
    `INSERT INTO ai_chat_log (id, tenant_id, livemode, user_id, user_label, model, tools, input_tokens, output_tokens, error) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [uuid(), t.tenant.id, t.livemode, t.actor.id, t.actor.label, r.model, JSON.stringify(r.tools), r.usage.input, r.usage.output, r.error ?? null],
  );
}

export async function chatsToday(q: Queryable, tenantId: string) {
  const [{ n }] = await q.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_chat_log WHERE tenant_id=$1 AND created_at > NOW() - interval '1 day'`, [tenantId]);
  return Number(n);
}
