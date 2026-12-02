import type { Queryable } from '../db';
import { TXN_FEATURES } from './ml/features';
import { explainModel, riskOf, type ModelParams } from './ml/models';

/* One payment decision, explained: what each layer saw and did, what the
   model weighed (recomputed from the exact model version that scored it),
   and what else this device, card and customer did recently. Everything is
   derived from stored data; nothing here is estimated or invented. */

export type LayerKey = 'pulse' | 'device' | 'noosid' | 'policy' | 'model' | 'review';
export type LayerState = 'pass' | 'stopped' | 'held' | 'skipped' | 'pending';

export interface Layer {
  key: LayerKey;
  state: LayerState;
  /** Machine facts behind the state (reason strings, verdicts). */
  facts: string[];
}

export interface Contribution {
  feature: string;
  value: number;
  contribution: number;
}

export interface SessionDetail {
  session: Record<string, unknown> & {
    id: string;
    verdict: string | null;
    reasons: string[];
    pulse_verdict: string | null;
    pulse_reasons: string[];
    review_status: string | null;
    approval_method: string | null;
    amount_cents: number;
    currency: string;
  };
  layers: Layer[];
  model: null | {
    modelId: string;
    version: string;
    p: number;
    threshold: number | null;
    contributions: Contribution[];
    shadow: Array<{ modelId: string; version: string; p: number }>;
    /** The platform's advisory baseline (no approved model of this business): it never holds or rejects. */
    baseline?: boolean;
  };
  features: Record<string, number> | null;
  labels: Array<{ source: string; label: string }>;
  history: {
    device: HistoryRow[];
    card: HistoryRow[];
    customer: HistoryRow[];
  };
}

interface HistoryRow {
  id: string;
  order_ref: string;
  amount_cents: number;
  currency: string;
  verdict: string | null;
  review_status: string | null;
  created_at: string;
}

const has = (rs: string[], prefix: string) => rs.some((r) => r.startsWith(prefix));

export function decisionLayers(s: SessionDetail['session'], p: number | null): Layer[] {
  const reasons = s.reasons ?? [];
  const pulseReasons = s.pulse_reasons ?? [];
  const pulseBlocked = s.pulse_verdict === 'BLOCK';
  const out: Layer[] = [];

  out.push({
    key: 'pulse',
    state: pulseBlocked ? 'stopped' : s.pulse_verdict === 'CHALLENGE' ? 'held' : s.pulse_verdict ? 'pass' : 'skipped',
    // The decision repeats NoosPulse's reasons as "pulse:<reason>"; show each reason once.
    facts: [...new Set([s.pulse_verdict ?? '—', ...pulseReasons, ...reasons.filter((r) => r.startsWith('pulse:')).map((r) => r.slice('pulse:'.length))])],
  });
  if (pulseBlocked) {
    // Nothing after NoosPulse ran: the payment never reached a device or a person.
    for (const key of ['device', 'noosid', 'policy', 'model', 'review'] as const) out.push({ key, state: 'skipped', facts: [] });
    return out;
  }

  const deviceFail = reasons.find((r) => ['no_enrolled_device', 'signature_invalid', 'session_expired', 'customer_denied_on_device'].includes(r));
  const viaNoosid = s.approval_method === 'passkey' || s.approval_method === 'noosid' || has(reasons, 'noosid:');
  out.push({
    key: 'device',
    state: deviceFail ? 'stopped' : has(reasons, 'device:') ? 'held' : viaNoosid ? 'skipped' : s.verdict ? 'pass' : 'pending',
    facts: [deviceFail ?? (has(reasons, 'device:') ? reasons.find((r) => r.startsWith('device:'))! : s.approval_method ?? '—')],
  });
  out.push({
    key: 'noosid',
    state: reasons.includes('customer_denied_in_noosid_app') ? 'stopped' : viaNoosid ? (s.verdict ? 'pass' : 'pending') : 'skipped',
    facts: viaNoosid ? reasons.filter((r) => r.startsWith('noosid') || r.startsWith('customer_denied')) : [],
  });
  const policy = reasons.filter((r) => r.startsWith('policy:'));
  out.push({ key: 'policy', state: policy.length ? 'held' : s.verdict ? 'pass' : 'pending', facts: policy });
  const model = reasons.filter((r) => r.startsWith('noosai:'));
  out.push({
    key: 'model',
    state: model.length ? 'held' : p === null ? 'skipped' : s.verdict ? 'pass' : 'pending',
    facts: p === null ? [] : [`p=${p.toFixed(2)}`, ...model],
  });
  out.push({
    key: 'review',
    state:
      s.review_status === 'PENDING' ? 'pending' : s.review_status === 'REJECTED' ? 'stopped' : s.review_status === 'RELEASED' ? 'pass' : 'skipped',
    facts: s.review_status ? [s.review_status, ...(s.review_note ? [String(s.review_note)] : [])] : [],
  });
  return out;
}

export async function sessionDetail(
  q: Queryable,
  scope: { id: string; livemode: boolean } | null,
  sessionId: string,
): Promise<SessionDetail | null> {
  const [session] = await q.query<SessionDetail['session'] & { tenant_id: string; livemode: boolean; device_id: string | null; customer_ref: string; card_bin: string | null; card_last4: string | null }>(
    scope
      ? `SELECT * FROM tx_sessions WHERE id=$1 AND tenant_id=$2 AND livemode=$3`
      : `SELECT * FROM tx_sessions WHERE id=$1`,
    scope ? [sessionId, scope.id, scope.livemode] : [sessionId],
  );
  if (!session) return null;
  const tenant = session.tenant_id;
  const live = session.livemode;

  const [[fx], labels] = await Promise.all([
    q.query<{ features: Record<string, number>; scores: { champion?: { modelId: string; version: string; p: number }; shadow?: Record<string, { version: string; p: number }> } }>(
      `SELECT features, scores FROM tx_features WHERE session_id=$1`,
      [sessionId],
    ),
    q.query<{ source: string; label: string }>(`SELECT source, label FROM ai_labels WHERE session_id=$1 ORDER BY created_at`, [sessionId]),
  ]);

  let model: SessionDetail['model'] = null;
  if (fx?.scores?.champion) {
    const c = fx.scores.champion;
    const [m] = await q.query<{ params: ModelParams }>(`SELECT params FROM ai_models WHERE id=$1 UNION ALL SELECT params FROM ai_baseline_models WHERE id=$1`, [c.modelId]);
    const [pb] = await q.query<{ params: { threshold?: number } }>(
      `SELECT params FROM ai_playbooks WHERE tenant_id=$1 AND livemode=$2 AND key='hold_high_risk'`,
      [tenant, live],
    );
    const feats = fx.features as Record<string, number>;
    const contrib = m ? explainModel(m.params, feats).map((r) => ({ ...r, contribution: Math.round(r.contribution * 1000) / 1000 })) : [];
    model = {
      modelId: c.modelId,
      version: c.version,
      p: m ? riskOf(m.params, feats) : c.p,
      threshold: pb?.params?.threshold ?? 0.8,
      contributions: contrib,
      shadow: Object.entries(fx.scores.shadow ?? {}).map(([modelId, v]) => ({ modelId, version: v.version, p: v.p })),
      baseline: Boolean((c as { baseline?: boolean }).baseline),
    };
  }

  const hist = (where: string, arg: unknown) =>
    q.query<HistoryRow>(
      `SELECT id, order_ref, amount_cents, currency, verdict, review_status, created_at FROM tx_sessions
       WHERE tenant_id=$1 AND livemode=$2 AND id <> $3 AND ${where} ORDER BY created_at DESC LIMIT 8`,
      [tenant, live, sessionId, arg],
    );
  const [device, card, customer] = await Promise.all([
    session.device_id ? hist('device_id = $4', session.device_id) : Promise.resolve([] as HistoryRow[]),
    session.card_bin && session.card_last4 ? hist(`card_bin || ':' || card_last4 = $4`, `${session.card_bin}:${session.card_last4}`) : Promise.resolve([] as HistoryRow[]),
    hist('customer_ref = $4', session.customer_ref),
  ]);

  return {
    session,
    layers: decisionLayers(session, model?.p ?? null),
    model,
    features: fx ? (Object.fromEntries(TXN_FEATURES.map((k) => [k, Number((fx.features as Record<string, number>)[k] ?? 0)])) as Record<string, number>) : null,
    labels,
    history: { device, card, customer },
  };
}
