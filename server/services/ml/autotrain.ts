import type { Db } from '../../db';
import { publish } from '../../lib/bus';
import { audit } from '../audit';
import { setShadow, trainModel } from './registry';

/* The learning loop. Reviewer decisions, customer denials, bank outcomes and
   Lab ground truth become labels; when enough new ones have arrived, a new
   CANDIDATE model is trained and put in SHADOW (it scores every payment but
   decides nothing). Promotion to CHAMPION still needs a maker and a
   different checker — the loop never changes what decides payments. */

const NEW_LABELS = Number(process.env.NG_AUTOTRAIN_NEW_LABELS ?? 30);
const MIN_HOURS = Number(process.env.NG_AUTOTRAIN_MIN_HOURS ?? 20);
const ACTOR = { id: null, label: 'NoosAI auto-train' };

export async function autoTrain(db: Db) {
  const scopes = await db.query<{ tenant_id: string; livemode: boolean; new_labels: string; last_trained: Date | null; shadowing: boolean }>(
    `SELECT l.tenant_id, l.livemode,
       COUNT(*) FILTER (WHERE l.created_at > COALESCE(m.last_trained, 'epoch'::timestamptz)) AS new_labels,
       m.last_trained, COALESCE(m.shadowing, FALSE) AS shadowing
     FROM ai_labels l
     LEFT JOIN (
       SELECT tenant_id, livemode, MAX(trained_at) AS last_trained, BOOL_OR(status = 'SHADOW') AS shadowing
       FROM ai_models GROUP BY tenant_id, livemode
     ) m ON m.tenant_id = l.tenant_id AND m.livemode = l.livemode
     JOIN tenants t ON t.id = l.tenant_id AND t.suspended_at IS NULL
     GROUP BY l.tenant_id, l.livemode, m.last_trained, m.shadowing`,
  );
  const trained: string[] = [];
  for (const s of scopes) {
    if (s.shadowing) continue; // one experiment at a time
    if (Number(s.new_labels) < NEW_LABELS) continue;
    if (s.last_trained && Date.now() - new Date(s.last_trained).getTime() < MIN_HOURS * 3600_000) continue;
    const scope = { id: s.tenant_id, livemode: s.livemode };
    try {
      // Both families are trained on the same labels and compared in SHADOW.
      for (const algorithm of ['logistic', 'gbdt'] as const) {
        const out = await trainModel(db, scope, ACTOR, algorithm);
        await db.tx((q) => setShadow(q, scope, ACTOR, out.id, true));
        await audit(db, ACTOR, 'noosai.autotrain', { tenantId: s.tenant_id, target: out.id, detail: { version: out.version, auc: out.validation.auc, algorithm, livemode: s.livemode } });
        publish(scope, 'ml.autotrain', { modelId: out.id, version: out.version, algorithm });
        trained.push(out.version);
      }
    } catch {
      // Not enough balanced labels yet; try again next cycle.
    }
  }
  return { trained };
}
