import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { z } from 'zod';
import type { Queryable } from '../db';
import type { SessionDetail } from './insight';
import { aiClient, recordAiResult, resolveAi, safeError, type AiTarget } from './aiProvider';

/* NoosAI copilot: a short, plain-language explanation of one decision and an
   advisory suggestion for the reviewer. It never decides — a person releases
   or rejects, and both the suggestion and the decision are recorded.

   Two sources, same shape:
   - 'model'  (always available, free): written from the scoring model's own
     feature contributions, the layer facts and the customer/card/device
     history. Deterministic; nothing is estimated.
   - 'claude' (only when the business turned it on in Settings → AI, with
     NoosGuard's Claude access or its own key): Claude rewrites the same facts
     as a reviewer would read them. Only non-identifying facts are sent (no
     email, name, full card number, IP, customer reference). Results are
     cached per session and capped per business per day (its own cap). */

export type Suggestion = 'release' | 'reject' | 'verify';
export interface Explanation {
  source: 'model' | 'claude';
  summary: string;
  points: string[];
  suggestion: Suggestion;
  suggestionReason: string;
}

/** Whether this business has Claude explanations turned on (and configured). */
export const llmEnabled = async (q: Queryable, tenantId: string) => Boolean(await resolveAi(q, tenantId));

const FEATURE_TEXT: Record<string, { vi: (v: number) => string; en: (v: number) => string }> = {
  // Stored as log10(1 + minor units): describe it without a misleading number.
  logAmount: { vi: () => 'giá trị đơn hàng', en: () => 'the order amount' },
  noDevice: { vi: (v) => (v ? 'không có thiết bị đã gắn' : 'có thiết bị đã gắn'), en: (v) => (v ? 'no bound device' : 'a bound device') },
  deviceAgeDays: { vi: (v) => `thiết bị ${v.toFixed(0)} ngày tuổi`, en: (v) => `device ${v.toFixed(0)} days old` },
  deviceCards10m: { vi: (v) => `${v} thẻ khác nhau trên thiết bị trong 10 phút`, en: (v) => `${v} different cards on the device in 10 min` },
  deviceAttempts1m: { vi: (v) => `${v} lần thử trên thiết bị trong 1 phút`, en: (v) => `${v} attempts on the device in 1 min` },
  cardFirstSeen: { vi: (v) => (v ? 'thẻ xuất hiện lần đầu' : 'thẻ đã từng dùng'), en: (v) => (v ? 'card seen for the first time' : 'card seen before') },
  cardDeclineRate: { vi: (v) => `tỷ lệ bị từ chối của thẻ ${(v * 100).toFixed(0)}%`, en: (v) => `card decline rate ${(v * 100).toFixed(0)}%` },
  // Stored as log1p(count).
  customerAllowed: {
    vi: (v) => `khách đã có ${Math.round(Math.expm1(v))} giao dịch được cho phép`,
    en: (v) => `customer has ${Math.round(Math.expm1(v))} allowed payments`,
  },
  customerFailed1h: { vi: (v) => `khách thất bại ${v} lần trong 1 giờ`, en: (v) => `customer failed ${v} times in 1 h` },
  noosidLinked: { vi: (v) => (v ? 'khách đã liên kết NoosID' : 'khách chưa liên kết NoosID'), en: (v) => (v ? 'customer linked NoosID' : 'customer has no NoosID link') },
  deviceSeenForCustomer: { vi: (v) => (v ? 'thiết bị quen của khách' : 'thiết bị lạ với khách'), en: (v) => (v ? 'device known for this customer' : 'device new for this customer') },
};

/** An amount in the currency's normal units as plain text ("27000 VND", "322.92 USD"), for an LLM:
 *  given raw minor units it once wrote 27.000 ₫ as "270.000 VND". */
export function majorAmount(minor: number, currency: string) {
  let digits = 2;
  try {
    digits = new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    /* unknown code: assume two decimals */
  }
  return `${(minor / 10 ** digits).toFixed(digits)} ${currency}`;
}

const fmtAmount = (minor: number, currency: string, locale: 'vi' | 'en') => {
  const f = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { style: 'currency', currency });
  return f.format(minor / 10 ** (f.resolvedOptions().maximumFractionDigits ?? 2));
};

/** Feature values on a human scale (some are stored log-transformed). */
export function displayValue(feature: string, v: number) {
  if (feature === 'customerAllowed') return Math.round(Math.expm1(v));
  if (feature === 'logAmount') return Math.round(10 ** v - 1);
  return Math.round(v * 100) / 100;
}

/** Facts both sources use. Non-identifying by construction. */
export function facts(d: SessionDetail) {
  const s = d.session;
  const prior = d.history.customer;
  const cardHist = d.history.card;
  return {
    verdict: s.verdict,
    review: s.review_status,
    amount: majorAmount(s.amount_cents, s.currency),
    currency: s.currency,
    reasons: (s.reasons ?? []).map((r) => r.replace(/noosid:[^\s]+/, 'noosid:<linked customer>')),
    pulse: { verdict: s.pulse_verdict, reasons: s.pulse_reasons ?? [] },
    layers: d.layers.map((l) => ({ layer: l.key, state: l.state })),
    model: d.model
      ? {
          version: d.model.version,
          risk: Math.round(d.model.p * 100) / 100,
          advisoryBaseline: Boolean(d.model.baseline),
          threshold: d.model.threshold,
          topFactors: d.model.contributions.slice(0, 5).map((c) => ({ feature: c.feature, value: displayValue(c.feature, c.value), pushesRisk: c.contribution > 0, weight: c.contribution })),
        }
      : null,
    history: {
      customerPrior: prior.length,
      customerPriorAllowed: prior.filter((h) => h.verdict === 'ALLOW').length,
      customerPriorRejected: prior.filter((h) => h.review_status === 'REJECTED' || h.verdict === 'DENY').length,
      cardPrior: cardHist.length,
      cardPriorDenied: cardHist.filter((h) => h.verdict === 'DENY').length,
      devicePrior: d.history.device.length,
    },
    labels: d.labels.map((l) => `${l.source}:${l.label}`),
  };
}

/** Deterministic suggestion from stored facts (also the floor for Claude). */
export function ruleSuggestion(d: SessionDetail): { s: Suggestion; why: { vi: string; en: string } } {
  const f = facts(d);
  const p = f.model?.risk ?? null;
  const blockedCard = f.reasons.some((r) => /block list|stolen|lost/i.test(r)) || f.pulse.reasons.some((r) => /block list|stolen/i.test(r));
  if (blockedCard || f.history.cardPriorDenied >= 2) {
    return { s: 'reject', why: { vi: 'Thẻ đã bị chặn hoặc bị từ chối nhiều lần gần đây.', en: 'The card is blocked or was denied several times recently.' } };
  }
  // An advisory baseline alone is never grounds to reject (it was not trained on this business).
  if (p !== null && p >= 0.9 && !f.model?.advisoryBaseline && f.history.customerPriorAllowed === 0) {
    return { s: 'reject', why: { vi: 'Rủi ro rất cao và khách chưa có giao dịch hợp lệ nào trước đó.', en: 'Very high risk and no earlier legitimate payment from this customer.' } };
  }
  if ((p === null || p < 0.5) && f.history.customerPriorAllowed >= 2 && f.history.customerPriorRejected === 0) {
    return { s: 'release', why: { vi: 'Khách quen với nhiều giao dịch hợp lệ, điểm rủi ro thấp.', en: 'Returning customer with several legitimate payments and a low risk score.' } };
  }
  return { s: 'verify', why: { vi: 'Chưa đủ chắc chắn: nên liên hệ khách (hoặc mời duyệt bằng NoosID) trước khi quyết định.', en: 'Not conclusive: contact the customer (or ask for a NoosID approval) before deciding.' } };
}

export function modelExplanation(d: SessionDetail, locale: 'vi' | 'en'): Explanation {
  const s = d.session;
  const amount = fmtAmount(s.amount_cents, s.currency, locale);
  const stopped = d.layers.find((l) => l.state === 'stopped' || l.state === 'held');
  const layerName: Record<string, { vi: string; en: string }> = {
    pulse: { vi: 'NoosPulse', en: 'NoosPulse' },
    device: { vi: 'ràng buộc thiết bị', en: 'device binding' },
    noosid: { vi: 'NoosID', en: 'NoosID' },
    policy: { vi: 'chính sách', en: 'policy' },
    model: { vi: 'mô hình NoosAI', en: 'the NoosAI model' },
    review: { vi: 'rà soát', en: 'review' },
  };
  const verdictWord = { vi: { ALLOW: 'được cho phép', HOLD: 'bị tạm giữ', DENY: 'bị từ chối' }, en: { ALLOW: 'was allowed', HOLD: 'was held', DENY: 'was denied' } } as const;
  const v = (s.verdict ?? 'HOLD') as 'ALLOW' | 'HOLD' | 'DENY';
  const by = stopped ? (locale === 'vi' ? ` tại lớp ${layerName[stopped.key][locale]}` : ` at ${layerName[stopped.key][locale]}`) : '';
  const summary =
    locale === 'vi'
      ? `Giao dịch ${amount} ${verdictWord.vi[v] ?? 'đang chờ'}${by}.${d.model ? ` Điểm rủi ro ${d.model.p.toFixed(2).replace('.', ',')} (ngưỡng ${String(d.model.threshold ?? 0.8).replace('.', ',')}).` : ''}`
      : `This ${amount} payment ${verdictWord.en[v] ?? 'is pending'}${by}.${d.model ? ` Risk score ${d.model.p.toFixed(2)} (threshold ${d.model.threshold ?? 0.8}).` : ''}`;

  const points: string[] = [];
  for (const c of (d.model?.contributions ?? []).filter((x) => x.contribution > 0).slice(0, 3)) {
    const t = FEATURE_TEXT[c.feature];
    if (t) points.push(`${locale === 'vi' ? 'Làm tăng rủi ro' : 'Raises risk'}: ${t[locale](c.value)} (+${c.contribution.toFixed(2)})`);
  }
  for (const c of (d.model?.contributions ?? []).filter((x) => x.contribution < 0).slice(0, 2)) {
    const t = FEATURE_TEXT[c.feature];
    if (t) points.push(`${locale === 'vi' ? 'Làm giảm rủi ro' : 'Lowers risk'}: ${t[locale](c.value)} (${c.contribution.toFixed(2)})`);
  }
  for (const r of [...(s.reasons ?? []), ...(s.pulse_reasons ?? [])].filter((r) => r.startsWith('pulse:') || r.startsWith('policy:') || r.startsWith('device:')).slice(0, 2)) {
    points.push(r);
  }
  const f = facts(d);
  points.push(
    locale === 'vi'
      ? `Lịch sử: khách ${f.history.customerPriorAllowed}/${f.history.customerPrior} giao dịch được cho phép; thẻ bị từ chối ${f.history.cardPriorDenied} lần.`
      : `History: customer ${f.history.customerPriorAllowed}/${f.history.customerPrior} payments allowed; card denied ${f.history.cardPriorDenied} times.`,
  );
  const rule = ruleSuggestion(d);
  return { source: 'model', summary, points, suggestion: rule.s, suggestionReason: rule.why[locale] };
}

const ClaudeOut = z.object({
  summary: z.string(),
  points: z.array(z.string()),
  suggestion: z.enum(['release', 'reject', 'verify']),
  suggestionReason: z.string(),
});

async function claudeExplanation(t: AiTarget, d: SessionDetail, locale: 'vi' | 'en'): Promise<Explanation> {
  const client = await aiClient(t);
  const lang = locale === 'vi' ? 'Vietnamese' : 'English';
  const response = await client.messages.parse({
    model: t.model,
    max_tokens: 2000,
    output_config: {
      effort: 'low',
      format: jsonSchemaOutputFormat({
        type: 'object',
        properties: {
          summary: { type: 'string' },
          points: { type: 'array', items: { type: 'string' } },
          suggestion: { type: 'string', enum: ['release', 'reject', 'verify'] },
          suggestionReason: { type: 'string' },
        },
        required: ['summary', 'points', 'suggestion', 'suggestionReason'],
        additionalProperties: false,
      } as const),
    },
    system:
      'You help a shop owner review card payments that a fraud system held or blocked. ' +
      'You receive only structured facts recorded by the system. Explain the decision in plain language for a non-technical seller, ' +
      'in at most 2 sentences for the summary and 3-5 short points. Use only the facts given; do not invent data, numbers or causes. ' +
      'The amount is already formatted for the reader ("27.000 ₫" is twenty-seven thousand dong): copy it exactly, never rescale it. ' +
      'Then suggest one action: "release" (looks legitimate), "reject" (looks fraudulent) or "verify" (contact the customer first). ' +
      'The suggestion is advisory; a person decides. Write in ' + lang + '.',
    // The amount as the reader writes it ("27.000 ₫" / "$322.92"), so Claude copies it instead of converting.
    messages: [{ role: 'user', content: JSON.stringify({ facts: { ...facts(d), amount: fmtAmount(d.session.amount_cents, d.session.currency, locale) }, ruleBasedSuggestion: ruleSuggestion(d).s }) }],
  });
  if (response.stop_reason === 'refusal' || !response.parsed_output) throw new Error('copilot: no usable answer');
  // Validate again on our side before it reaches a reviewer.
  const out = ClaudeOut.parse(response.parsed_output);
  return { source: 'claude', ...out, points: out.points.slice(0, 6) };
}

/** Cached explanation; Claude when the business enabled it and is under its daily cap, else the model's own. */
export async function explain(q: Queryable, d: SessionDetail, tenantId: string, locale: 'vi' | 'en', preferLlm = true): Promise<Explanation> {
  const target = preferLlm ? await resolveAi(q, tenantId) : null;
  const want: 'claude' | 'model' = target ? 'claude' : 'model';
  const [cached] = await q.query<{ body: Explanation }>(
    `SELECT body FROM ai_explanations WHERE session_id=$1 AND locale=$2 AND source=$3`,
    [d.session.id, locale, want],
  );
  if (cached) return cached.body;

  let out = modelExplanation(d, locale);
  if (target) {
    const [{ n }] = await q.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM ai_explanations WHERE tenant_id=$1 AND source='claude' AND created_at > NOW() - interval '1 day'`,
      [tenantId],
    );
    if (Number(n) < target.dailyCap) {
      try {
        out = await claudeExplanation(target, d, locale);
        await recordAiResult(q, tenantId, null);
      } catch (err) {
        // Fall back to the model's own explanation; never block a review on the LLM.
        const msg = safeError(err, target.apiKey);
        console.warn('[copilot] Claude unavailable:', msg);
        await recordAiResult(q, tenantId, msg).catch(() => undefined);
      }
    }
  }
  await q.query(
    `INSERT INTO ai_explanations (session_id, tenant_id, locale, source, body) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (session_id, locale, source) DO NOTHING`,
    [d.session.id, tenantId, locale, out.source, JSON.stringify(out)],
  );
  if (d.session.review_status === 'PENDING') {
    await q.query(`UPDATE tx_sessions SET ai_suggestion=$2 WHERE id=$1 AND ai_suggestion IS NULL`, [d.session.id, out.suggestion]);
  }
  return out;
}
