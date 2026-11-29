import type { Queryable } from '../db';

/* NoosAI analyses that people read: the map by region, the week's risk
   drivers and model health, and the decision pipeline with real counts.
   Deterministic statistics over the business's own sessions; every number
   says what it was computed from. */

type Scope = { id: string; livemode: boolean };

/** Per shopper country: this window vs the window before (same length). */
export async function mapAnalysis(q: Queryable, s: Scope, days: number) {
  const rows = await q.query<{ country: string; cur: string; prev: string; cur_deny: string; prev_deny: string; cross: string; amount: string }>(
    `SELECT s.geo_country AS country,
       COUNT(*) FILTER (WHERE s.created_at > NOW() - make_interval(days => $3)) AS cur,
       COUNT(*) FILTER (WHERE s.created_at <= NOW() - make_interval(days => $3)) AS prev,
       COUNT(*) FILTER (WHERE s.created_at > NOW() - make_interval(days => $3) AND s.verdict='DENY') AS cur_deny,
       COUNT(*) FILTER (WHERE s.created_at <= NOW() - make_interval(days => $3) AND s.verdict='DENY') AS prev_deny,
       COUNT(*) FILTER (WHERE s.created_at > NOW() - make_interval(days => $3) AND s.card_country IS NOT NULL AND s.card_country <> s.geo_country) AS cross,
       COALESCE(SUM(s.amount_cents) FILTER (WHERE s.created_at > NOW() - make_interval(days => $3)), 0) AS amount
     FROM tx_sessions s
     WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.geo_country IS NOT NULL AND s.created_at > NOW() - make_interval(days => $3 * 2)
     GROUP BY 1`,
    [s.id, s.livemode, days],
  );
  const regions = rows
    .map((r) => {
      const cur = Number(r.cur);
      const prev = Number(r.prev);
      const denyRate = cur ? Number(r.cur_deny) / cur : 0;
      const prevDenyRate = prev ? Number(r.prev_deny) / prev : null;
      const findings: string[] = [];
      if (!prev && cur) findings.push('new_country');
      if (prev >= 5 && cur >= prev * 2) findings.push('volume_up');
      if (prev >= 5 && cur <= prev * 0.5) findings.push('volume_down');
      if (cur >= 5 && denyRate >= 0.3 && (prevDenyRate == null || denyRate >= prevDenyRate + 0.15)) findings.push('declines_up');
      if (cur >= 5 && Number(r.cross) / cur >= 0.5) findings.push('foreign_cards');
      return { country: r.country, sessions: cur, previous: prev, denyRate: Math.round(denyRate * 1000) / 1000, previousDenyRate: prevDenyRate == null ? null : Math.round(prevDenyRate * 1000) / 1000, crossBorder: Number(r.cross), amountCents: Number(r.amount), findings };
    })
    .filter((r) => r.sessions || r.previous)
    .sort((a, b) => b.findings.length - a.findings.length || b.sessions - a.sessions);
  return { days, regions, basis: 'Shopper country from the edge, this window vs the previous window of the same length.' };
}

/** What drove risk this window (summed model contributions on held/denied payments) and model health. */
export async function riskOverview(q: Queryable, s: Scope, days: number) {
  const drivers = await q.query<{ feature: string; total: string; sessions: string }>(
    `SELECT t->>'feature' AS feature, SUM((t->>'contribution')::float) AS total, COUNT(*) AS sessions
     FROM tx_sessions s JOIN tx_features f ON f.session_id=s.id, jsonb_array_elements(f.scores->'champion'->'top') t
     WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.created_at > NOW() - make_interval(days => $3) AND s.verdict IN ('HOLD','DENY')
       AND (t->>'contribution')::float > 0
     GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
    [s.id, s.livemode, days],
  );
  const [champion] = await q.query<{ version: string; metrics: Record<string, unknown>; trained_at: string; promoted_at: string | null }>(
    `SELECT version, metrics, trained_at, promoted_at FROM ai_models WHERE tenant_id=$1 AND livemode=$2 AND status='CHAMPION' ORDER BY promoted_at DESC NULLS LAST LIMIT 1`,
    [s.id, s.livemode],
  );
  const [labels] = await q.query<{ fraud: string; legit: string }>(
    `SELECT COUNT(*) FILTER (WHERE label='fraud') AS fraud, COUNT(*) FILTER (WHERE label='legit') AS legit
     FROM ai_labels WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3)`,
    [s.id, s.livemode, days],
  );
  const [mix] = await q.query<Record<string, string>>(
    `SELECT COUNT(*) AS sessions, COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
       COUNT(*) FILTER (WHERE verdict='DENY') AS deny, COUNT(*) FILTER (WHERE review_status='RELEASED') AS released, COUNT(*) FILTER (WHERE review_status='REJECTED') AS rejected
     FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3)`,
    [s.id, s.livemode, days],
  );
  const m = Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, Number(v)]));
  return {
    days,
    mix: m,
    // Of held payments a person decided, how many were released: high = the holds cost good customers.
    holdPrecision: m.released + m.rejected ? Math.round((m.rejected / (m.released + m.rejected)) * 1000) / 1000 : null,
    drivers: drivers.map((d) => ({ feature: d.feature, weight: Math.round(Number(d.total) * 100) / 100, sessions: Number(d.sessions) })),
    model: champion
      ? { version: champion.version, auc: (champion.metrics as { validation?: { auc?: number } }).validation?.auc ?? null, validationN: (champion.metrics as { validation?: { n?: number } }).validation?.n ?? null, trainedAt: champion.trained_at, promotedAt: champion.promoted_at }
      : null,
    labels: { fraud: Number(labels.fraud), legit: Number(labels.legit) },
  };
}

/** The decision pipeline, step by step, with how many payments each step touched in the window. */
export async function pipeline(q: Queryable, s: Scope, days: number) {
  const [r] = await q.query<Record<string, string>>(
    `SELECT COUNT(*) AS sessions,
       COUNT(*) FILTER (WHERE pulse_verdict IS NOT NULL) AS pulse_checked,
       COUNT(*) FILTER (WHERE pulse_verdict='BLOCK') AS pulse_block,
       COUNT(*) FILTER (WHERE pulse_verdict='CHALLENGE') AS pulse_challenge,
       COUNT(*) FILTER (WHERE approval_method='device_key') AS device_signed,
       COUNT(*) FILTER (WHERE approval_method='passkey') AS noosid,
       COUNT(*) FILTER (WHERE reasons::text LIKE '%signature_invalid%') AS bad_signature,
       COUNT(*) FILTER (WHERE reasons::text LIKE '%list:blocked%') AS list_block,
       COUNT(*) FILTER (WHERE reasons::text LIKE '%settings:%' OR reasons::text LIKE '%policy:%') AS rule_hold,
       COUNT(*) FILTER (WHERE reasons::text LIKE '%noosai:%') AS model_hold,
       COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow,
       COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
       COUNT(*) FILTER (WHERE verdict='DENY') AS deny,
       COUNT(*) FILTER (WHERE review_status IN ('RELEASED','REJECTED')) AS reviewed
     FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3)`,
    [s.id, s.livemode, days],
  );
  const [l] = await q.query<{ labels: string; models: string }>(
    `SELECT (SELECT COUNT(*) FROM ai_labels WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - make_interval(days => $3)) AS labels,
            (SELECT COUNT(*) FROM ai_models WHERE tenant_id=$1 AND livemode=$2 AND trained_at > NOW() - make_interval(days => $3)) AS models`,
    [s.id, s.livemode, days],
  );
  const n = (k: string) => Number(r[k] ?? 0);
  return {
    days,
    steps: [
      { key: 'pulse', count: n('pulse_checked'), detail: { block: n('pulse_block'), challenge: n('pulse_challenge') } },
      { key: 'device', count: n('device_signed'), detail: { invalid: n('bad_signature') } },
      { key: 'noosid', count: n('noosid'), detail: {} },
      { key: 'lists', count: n('list_block') + n('rule_hold'), detail: { blocked: n('list_block'), held: n('rule_hold') } },
      { key: 'model', count: n('model_hold'), detail: { held: n('model_hold') } },
      { key: 'verdict', count: n('sessions'), detail: { allow: n('allow'), hold: n('hold'), deny: n('deny') } },
      { key: 'review', count: n('reviewed'), detail: {} },
      { key: 'labels', count: Number(l.labels), detail: {} },
      { key: 'training', count: Number(l.models), detail: {} },
    ],
  };
}
