import type { Db, Queryable } from '../../db';
import { publish } from '../../lib/bus';
import { uuid } from '../../lib/crypto';
import { badRequest, conflict, forbidden, notFound } from '../../lib/http';
import { audit, type Actor } from '../audit';
import { featureVector, TXN_FEATURES, type TxnFeatures } from './features';
import { binaryMetrics, contributions, predict, train, type Example, type SoftmaxModel } from './trainer';

/* NoosAI model registry for ng-txn (per business, per Test/Live mode).

   CANDIDATE → SHADOW → (request: maker) → (approve: a different checker) → CHAMPION
   Only the champion's score can affect a payment, and only through the
   `hold_high_risk` playbook, which holds for human review — it never denies.
   Shadow models are scored on every session for comparison and never act. */

export type Label = 'fraud' | 'legit';
export type LabelSource = 'analyst' | 'review' | 'customer' | 'issuer' | 'lab';
const CLASSES = ['legit', 'fraud'];
const MIN_EXAMPLES = 30;
const MIN_PER_CLASS = 5;

interface ModelRow {
  id: string;
  tenant_id: string;
  livemode: boolean;
  version: string;
  status: 'CANDIDATE' | 'SHADOW' | 'CHAMPION' | 'RETIRED' | 'REJECTED';
  params: SoftmaxModel;
  metrics: Record<string, unknown>;
  promotion_requested_by: string | null;
}

type Scope = { id: string; livemode: boolean };

/* ----------------------------------------------------------- scoring */

const cache = new Map<string, { at: number; champion: ModelRow | null; shadows: ModelRow[] }>();
const cacheKey = (s: Scope) => `${s.id}:${s.livemode}`;
export function invalidateModels(s: Scope) {
  cache.delete(cacheKey(s));
}

async function activeModels(q: Queryable, s: Scope) {
  const hit = cache.get(cacheKey(s));
  if (hit && Date.now() - hit.at < 5000) return hit;
  const rows = await q.query<ModelRow>(
    `SELECT id, tenant_id, livemode, version, status, params, metrics, promotion_requested_by FROM ai_models
     WHERE tenant_id=$1 AND livemode=$2 AND kind='txn' AND status IN ('CHAMPION','SHADOW')`,
    [s.id, s.livemode],
  );
  const entry = { at: Date.now(), champion: rows.find((r) => r.status === 'CHAMPION') ?? null, shadows: rows.filter((r) => r.status === 'SHADOW') };
  cache.set(cacheKey(s), entry);
  return entry;
}

export interface SessionScores {
  champion?: { modelId: string; version: string; p: number; top: Array<{ feature: string; contribution: number }> };
  shadow?: Record<string, { version: string; p: number }>;
}

/** Stores the session's features and the scores of champion + shadow models. */
export async function recordFeatures(q: Queryable, s: Scope, sessionId: string, features: TxnFeatures) {
  const models = await activeModels(q, s);
  const x = featureVector(features);
  const scores: SessionScores = {};
  if (models.champion) {
    const p = predict(models.champion.params, x)[1];
    scores.champion = {
      modelId: models.champion.id,
      version: models.champion.version,
      p,
      top: contributions(models.champion.params, x, 1)
        .slice(0, 3)
        .map((c) => ({ feature: c.feature, contribution: Math.round(c.contribution * 100) / 100 })),
    };
  }
  if (models.shadows.length) {
    scores.shadow = Object.fromEntries(models.shadows.map((m) => [m.id, { version: m.version, p: predict(m.params, x)[1] }]));
  }
  await q.query(`INSERT INTO tx_features (session_id, tenant_id, livemode, features, scores) VALUES ($1,$2,$3,$4,$5)`, [
    sessionId,
    s.id,
    s.livemode,
    JSON.stringify(features),
    JSON.stringify(scores),
  ]);
  return scores;
}

export async function sessionScores(q: Queryable, sessionId: string): Promise<SessionScores | null> {
  const [row] = await q.query<{ scores: SessionScores }>(`SELECT scores FROM tx_features WHERE session_id=$1`, [sessionId]);
  return row?.scores ?? null;
}

/* ------------------------------------------------------------- labels */

export async function addLabel(q: Queryable, s: Scope, sessionId: string, source: LabelSource, label: Label, actor?: string) {
  await q.query(
    `INSERT INTO ai_labels (session_id, tenant_id, livemode, source, label, actor) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (session_id, source) DO UPDATE SET label=$5, actor=$6, created_at=NOW()`,
    [sessionId, s.id, s.livemode, source, label, actor ?? null],
  );
}

export async function labelByOrderRef(q: Queryable, s: Scope, orderRef: string, source: LabelSource, label: Label) {
  const [row] = await q.query<{ id: string }>(
    `SELECT id FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND order_ref=$3 ORDER BY created_at DESC LIMIT 1`,
    [s.id, s.livemode, orderRef],
  );
  if (row) await addLabel(q, s, row.id, source, label);
  return row?.id ?? null;
}

const RESOLVED_LABEL = `(SELECT a.label FROM ai_labels a WHERE a.session_id = f.session_id
   ORDER BY CASE a.source WHEN 'analyst' THEN 1 WHEN 'review' THEN 2 WHEN 'customer' THEN 3 WHEN 'issuer' THEN 4 ELSE 5 END LIMIT 1)`;

export async function labelSummary(q: Queryable, s: Scope) {
  const bySource = await q.query<{ source: string; label: string; n: string }>(
    `SELECT source, label, COUNT(*) AS n FROM ai_labels WHERE tenant_id=$1 AND livemode=$2 GROUP BY 1,2 ORDER BY 1,2`,
    [s.id, s.livemode],
  );
  const [resolved] = await q.query<{ fraud: string; legit: string; unlabelled: string }>(
    `SELECT COUNT(*) FILTER (WHERE lbl='fraud') AS fraud, COUNT(*) FILTER (WHERE lbl='legit') AS legit,
            COUNT(*) FILTER (WHERE lbl IS NULL) AS unlabelled
     FROM (SELECT ${RESOLVED_LABEL} AS lbl FROM tx_features f WHERE f.tenant_id=$1 AND f.livemode=$2) x`,
    [s.id, s.livemode],
  );
  return {
    bySource: bySource.map((r) => ({ source: r.source, label: r.label, count: Number(r.n) })),
    fraud: Number(resolved?.fraud ?? 0),
    legit: Number(resolved?.legit ?? 0),
    unlabelled: Number(resolved?.unlabelled ?? 0),
    minimum: { examples: MIN_EXAMPLES, perClass: MIN_PER_CLASS },
  };
}

async function dataset(q: Queryable, s: Scope) {
  const rows = await q.query<{ features: TxnFeatures; created_at: Date; lbl: Label; src: LabelSource }>(
    `SELECT f.features, f.created_at, ${RESOLVED_LABEL} AS lbl, ${RESOLVED_LABEL.replace('a.label', 'a.source')} AS src FROM tx_features f
     WHERE f.tenant_id=$1 AND f.livemode=$2`,
    [s.id, s.livemode],
  );
  const labelled = rows.filter((r) => r.lbl);
  const sources: Record<string, number> = {};
  for (const r of labelled) sources[r.src] = (sources[r.src] ?? 0) + 1;
  return {
    examples: labelled.map((r) => ({ x: featureVector(r.features), y: r.lbl === 'fraud' ? 1 : 0, at: new Date(r.created_at).getTime() }) as Example),
    sources,
  };
}

/* ----------------------------------------------------------- training */

export async function trainModel(db: Db, s: Scope, actor: Actor) {
  const { examples: data, sources } = await dataset(db, s);
  const fraud = data.filter((e) => e.y === 1).length;
  const legit = data.length - fraud;
  if (data.length < MIN_EXAMPLES || fraud < MIN_PER_CLASS || legit < MIN_PER_CLASS) {
    throw badRequest(
      `Not enough labelled sessions to train: ${data.length} (${fraud} fraud, ${legit} legit). Need at least ${MIN_EXAMPLES}, with ${MIN_PER_CLASS} of each class.`,
    );
  }
  const out = train(CLASSES, [...TXN_FEATURES], data);
  const scores = out.validation.map((e) => predict(out.model, e.x)[1]);
  const labels = out.validation.map((e) => e.y);
  const validation = binaryMetrics(scores, labels);

  // Same validation examples scored by the current champion, for a fair comparison.
  const { champion } = await activeModels(db, s);
  const championMetrics = champion
    ? binaryMetrics(
        out.validation.map((e) => predict(champion.params, e.x)[1]),
        labels,
      )
    : null;

  const weights = TXN_FEATURES.map((f, i) => ({
    feature: f,
    weight: Math.round(((out.model.weights[1][i] - out.model.weights[0][i]) / out.model.temperature) * 1000) / 1000,
  })).sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-');
  const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM ai_models WHERE tenant_id=$1 AND livemode=$2`, [s.id, s.livemode]);
  const version = `ng-txn-${stamp}-${Number(n) + 1}`;
  const id = uuid();
  await db.query(
    `INSERT INTO ai_models (id, tenant_id, livemode, kind, version, status, params, metrics, training, trained_by)
     VALUES ($1,$2,$3,'txn',$4,'CANDIDATE',$5,$6,$7,$8)`,
    [
      id,
      s.id,
      s.livemode,
      version,
      JSON.stringify(out.model),
      JSON.stringify({
        validation,
        champion: championMetrics ? { version: champion!.version, ...championMetrics } : null,
        calibration: { temperature: out.model.temperature, nllBefore: out.nllUncalibrated, nllAfter: out.nllCalibrated },
        weights,
      }),
      JSON.stringify({ examples: data.length, fraud, legit, sources, split: out.split, features: TXN_FEATURES, algorithm: 'softmax-sgd-l2+temperature' }),
      actor.label,
    ],
  );
  publish(s, 'ai.model.trained', { id, version, auc: validation.auc });
  await audit(db, actor, 'noosai.model.trained', {
    tenantId: s.id,
    target: version,
    detail: { examples: data.length, fraud, legit, auc: validation.auc, livemode: s.livemode },
  });
  return { id, version, validation };
}

/* ---------------------------------------------------------- lifecycle */

async function loadModel(q: Queryable, s: Scope, id: string, lock = false) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Model not found.');
  const [m] = await q.query<ModelRow>(
    `SELECT * FROM ai_models WHERE id=$1 AND tenant_id=$2 AND livemode=$3 ${lock ? 'FOR UPDATE' : ''}`,
    [id, s.id, s.livemode],
  );
  if (!m) throw notFound('Model not found.');
  return m;
}

export async function setShadow(q: Queryable, s: Scope, actor: Actor, id: string, on: boolean) {
  const m = await loadModel(q, s, id, true);
  if (on && m.status !== 'CANDIDATE') throw conflict(`Only candidate models can start shadowing (this one is ${m.status}).`);
  if (!on && m.status !== 'SHADOW') throw conflict('This model is not in shadow mode.');
  await q.query(`UPDATE ai_models SET status=$2 WHERE id=$1`, [id, on ? 'SHADOW' : 'CANDIDATE']);
  invalidateModels(s);
  await audit(q, actor, on ? 'noosai.model.shadow_started' : 'noosai.model.shadow_stopped', { tenantId: s.id, target: m.version });
}

/** Maker: asks for the model to become champion. */
export async function requestPromotion(q: Queryable, s: Scope, actor: Actor, id: string) {
  const m = await loadModel(q, s, id, true);
  if (m.status !== 'SHADOW' && m.status !== 'CANDIDATE') throw conflict(`A ${m.status} model cannot be promoted.`);
  await q.query(
    `UPDATE ai_models SET promotion_requested_by=$2, promotion_requested_label=$3, promotion_requested_at=NOW() WHERE id=$1`,
    [id, actor.id, actor.label],
  );
  publish(s, 'ai.model.promotion_requested', { id, version: m.version });
  await audit(q, actor, 'noosai.model.promotion_requested', { tenantId: s.id, target: m.version });
}

/** Checker: a different person approves; the old champion is retired. */
export async function approvePromotion(q: Queryable, s: Scope, actor: Actor, id: string, note?: string) {
  const m = await loadModel(q, s, id, true);
  if (!m.promotion_requested_by) throw conflict('Promotion has not been requested for this model.');
  if (m.promotion_requested_by === actor.id) throw forbidden('Maker and checker must be different people.');
  if (m.status !== 'SHADOW' && m.status !== 'CANDIDATE') throw conflict(`A ${m.status} model cannot be promoted.`);
  await q.query(
    `UPDATE ai_models SET status='RETIRED', retired_at=NOW() WHERE tenant_id=$1 AND livemode=$2 AND kind='txn' AND status='CHAMPION'`,
    [s.id, s.livemode],
  );
  await q.query(`UPDATE ai_models SET status='CHAMPION', promoted_by_label=$2, promoted_at=NOW(), note=$3 WHERE id=$1`, [
    id,
    actor.label,
    note ?? null,
  ]);
  invalidateModels(s);
  publish(s, 'ai.model.promoted', { id, version: m.version });
  await audit(q, actor, 'noosai.model.promoted', { tenantId: s.id, target: m.version, detail: { note: note ?? null } });
}

export async function rejectModel(q: Queryable, s: Scope, actor: Actor, id: string, note?: string) {
  const m = await loadModel(q, s, id, true);
  if (m.status === 'CHAMPION' || m.status === 'RETIRED') throw conflict(`A ${m.status} model cannot be rejected.`);
  await q.query(`UPDATE ai_models SET status='REJECTED', note=$2 WHERE id=$1`, [id, note ?? null]);
  invalidateModels(s);
  await audit(q, actor, 'noosai.model.rejected', { tenantId: s.id, target: m.version, detail: { note: note ?? null } });
}

/** Emergency rollback: restore a previously approved model (or none). */
export async function rollback(q: Queryable, s: Scope, actor: Actor, id: string | null) {
  await q.query(
    `UPDATE ai_models SET status='RETIRED', retired_at=NOW() WHERE tenant_id=$1 AND livemode=$2 AND kind='txn' AND status='CHAMPION'`,
    [s.id, s.livemode],
  );
  let version = 'none';
  if (id) {
    const m = await loadModel(q, s, id, true);
    if (m.status !== 'RETIRED') throw conflict('Only a retired (previously approved) model can be restored.');
    await q.query(`UPDATE ai_models SET status='CHAMPION', retired_at=NULL WHERE id=$1`, [id]);
    version = m.version;
  }
  invalidateModels(s);
  publish(s, 'ai.model.promoted', { id, version, rollback: true });
  await audit(q, actor, 'noosai.model.rollback', { tenantId: s.id, target: version });
}

/* -------------------------------------------------------- reporting */

export async function listModels(q: Queryable, s: Scope) {
  return q.query(
    `SELECT id, version, status, metrics, training, trained_by, trained_at, promotion_requested_label, promotion_requested_at,
       promoted_by_label, promoted_at, retired_at, note, (promotion_requested_by IS NOT NULL) AS promotion_requested, promotion_requested_by
     FROM ai_models WHERE tenant_id=$1 AND livemode=$2 AND kind='txn' ORDER BY trained_at DESC LIMIT 30`,
    [s.id, s.livemode],
  );
}

/** How a shadow model would have behaved against the champion on live traffic. */
export async function shadowReport(q: Queryable, s: Scope, id: string, threshold: number) {
  const m = await loadModel(q, s, id);
  const rows = await q.query<{ scores: SessionScores; lbl: Label | null }>(
    `SELECT f.scores, ${RESOLVED_LABEL} AS lbl FROM tx_features f
     WHERE f.tenant_id=$1 AND f.livemode=$2 AND f.scores->'shadow' ? $3 ORDER BY f.created_at DESC LIMIT 5000`,
    [s.id, s.livemode, id],
  );
  let agree = 0;
  let shadowHolds = 0;
  let championHolds = 0;
  const labelled = { shadow: [] as number[], champion: [] as number[], y: [] as number[] };
  for (const r of rows) {
    const sp = r.scores.shadow?.[id]?.p ?? 0;
    const cp = r.scores.champion?.p ?? 0;
    const sh = sp >= threshold;
    const ch = cp >= threshold;
    if (sh === ch) agree++;
    if (sh) shadowHolds++;
    if (ch) championHolds++;
    if (r.lbl) {
      labelled.shadow.push(sp);
      labelled.champion.push(cp);
      labelled.y.push(r.lbl === 'fraud' ? 1 : 0);
    }
  }
  return {
    version: m.version,
    threshold,
    sessions: rows.length,
    agreement: rows.length ? agree / rows.length : null,
    shadowHolds,
    championHolds,
    labelled: labelled.y.length,
    shadow: labelled.y.length ? binaryMetrics(labelled.shadow, labelled.y, [threshold]) : null,
    champion: labelled.y.length ? binaryMetrics(labelled.champion, labelled.y, [threshold]) : null,
  };
}
