import type { Db, Queryable } from '../../db';
import { uuid } from '../../lib/crypto';
import { audit, type Actor } from '../audit';
import { featureVector, monotoneVector, TXN_FEATURES, type TxnFeatures } from './features';
import { binaryMetrics, predict, train, type Example } from './trainer';
import type { ModelParams } from './models';

/* NoosAI baseline model (platform level).

   Every business scores payments with its own champion model once it has one
   (trained on its own labels, promoted by maker-checker). Until then the
   baseline scores and explains them, so NoosAI is active from the first
   payment — but it is ADVISORY: it never holds or waives a payment (see
   playbooks.ts). Lab data is synthetic; e.g. "no bound device" separates
   attackers from shoppers there far better than in a real shop, so letting it
   decide would hold real first-time customers.

   Trained ONLY on Sandbox Lab ground truth: sessions whose order starts with
   LAB- and whose label came from the Lab simulator (source 'lab') — synthetic
   attacks and purchases, never a business's real customers. Logistic model
   with monotone constraints, so every factor reads in the intuitive direction. */

const CLASSES = ['legit', 'fraud'];
const MIN_EXAMPLES = 200;

export interface Baseline {
  id: string;
  version: string;
  params: ModelParams;
  metrics: { validation?: { auc?: number; n?: number } };
  trained_at: string;
}

let cache: { at: number; value: Baseline | null } | null = null;
export const invalidateBaseline = () => {
  cache = null;
};

export async function activeBaseline(q: Queryable): Promise<Baseline | null> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const [row] = await q.query<Baseline>(`SELECT id, version, params, metrics, trained_at FROM ai_baseline_models WHERE active LIMIT 1`);
  cache = { at: Date.now(), value: row ?? null };
  return cache.value;
}

export async function baselineDataset(q: Queryable) {
  const rows = await q.query<{ features: TxnFeatures; created_at: Date; label: 'fraud' | 'legit' }>(
    `SELECT f.features, f.created_at, l.label FROM tx_features f
     JOIN tx_sessions s ON s.id = f.session_id
     JOIN ai_labels l ON l.session_id = f.session_id AND l.source = 'lab'
     WHERE NOT f.livemode AND s.order_ref LIKE 'LAB-%'
     ORDER BY f.created_at DESC LIMIT 20000`,
  );
  return rows.map((r) => ({ x: featureVector(r.features), y: r.label === 'fraud' ? 1 : 0, at: new Date(r.created_at).getTime() }) as Example);
}

export async function trainBaseline(db: Db, actor: Actor, opts: { minExamples?: number; minPerClass?: number } = {}) {
  const data = await baselineDataset(db);
  const fraud = data.filter((e) => e.y === 1).length;
  const min = opts.minExamples ?? MIN_EXAMPLES;
  const per = opts.minPerClass ?? 20;
  if (data.length < min || fraud < per || data.length - fraud < per) {
    return { trained: false as const, reason: `Not enough Sandbox Lab ground truth: ${data.length} sessions (${fraud} fraud). Run Lab scenarios first.` };
  }
  const out = train(CLASSES, [...TXN_FEATURES], data, { monotone: monotoneVector() });
  const scores = out.validation.map((e) => predict(out.model, e.x)[1]);
  const validation = binaryMetrics(scores, out.validation.map((e) => e.y));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-');
  const version = `ng-baseline-${stamp}`;
  const id = uuid();
  await db.tx(async (q) => {
    await q.query(`UPDATE ai_baseline_models SET active=FALSE WHERE active`);
    await q.query(
      `INSERT INTO ai_baseline_models (id, version, algorithm, params, metrics, training, active, trained_by) VALUES ($1,$2,'logistic',$3,$4,$5,TRUE,$6)`,
      [id, version, JSON.stringify(out.model), JSON.stringify({ validation }), JSON.stringify({ examples: data.length, fraud, legit: data.length - fraud, source: 'sandbox-lab' }), actor.label],
    );
  });
  invalidateBaseline();
  await audit(db, actor, 'noosai.baseline_trained', { target: id, detail: { version, examples: data.length, auc: validation.auc } });
  return { trained: true as const, id, version, examples: data.length, fraud, validation };
}

/** Trains a baseline once when none exists and the Lab has enough ground truth. */
export async function ensureBaseline(db: Db) {
  if (await activeBaseline(db)) return;
  const r = await trainBaseline(db, { id: null, label: 'NoosAI baseline (startup)' });
  console.log(`[noosai] baseline ${r.trained ? `trained ${r.version} on ${r.examples} Lab sessions` : `not trained: ${r.reason}`}`);
}
