import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { ApiError, notFound, parse, readJson } from '../lib/http';
import { limiter } from '../lib/clientIp';

const trainLimiter = limiter(1, 20_000);
import { audit } from '../services/audit';
import { listPlaybooks, PLAYBOOKS, playbook, recentRuns, setPlaybook, type PlaybookKey } from '../services/ml/playbooks';
import {
  addLabel,
  approvePromotion,
  labelSummary,
  listModels,
  rejectModel,
  requestPromotion,
  rollback,
  setShadow,
  shadowReport,
  driftReport,
  trainModel,
} from '../services/ml/registry';

/* NoosAI training & automation (console). Scoped to business + Test/Live.
   train / shadow / request promotion → `propose` (maker)
   approve promotion / reject / rollback → `approve` (checker, different person)
   playbooks → `manage` · analyst labels → `review` */

type Vars = { Variables: { user: ConsoleUser } };

export function mlRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = async (c: Parameters<typeof tenantContext>[1], action: 'read' | 'propose' | 'approve' | 'manage' | 'review' = 'read') => {
    const t = await tenantContext(db, c, c.get('user'));
    t.require(action);
    return { ...t, scope: { id: t.tenant.id, livemode: t.livemode } };
  };

  app.get('/ml', async (c) => {
    const t = await ctx(c);
    return c.json({
      labels: await labelSummary(db, t.scope),
      models: await listModels(db, t.scope),
      playbooks: await listPlaybooks(db, t.scope),
      runs: await recentRuns(db, t.scope),
      can: { propose: t.can('propose'), approve: t.can('approve'), manage: t.can('manage'), review: t.can('review') },
      me: t.user.id,
    });
  });

  app.post('/ml/train', async (c) => {
    const t = await ctx(c, 'propose');
    // Training is CPU-bound and synchronous: one per business per 20 s (E-07).
    if (trainLimiter.blocked(t.tenant.id)) throw new ApiError(429, 'rate_limited', 'A model was trained moments ago. Try again in a few seconds.');
    const body = (await c.req.json().catch(() => ({}))) as { algorithm?: string };
    const out = await trainModel(db, t.scope, t.actor, body.algorithm === 'gbdt' ? 'gbdt' : 'logistic');
    trainLimiter.hit(t.tenant.id); // only completed trainings count
    return c.json(out, 201);
  });

  app.get('/ml/models/:id/drift', async (c) => {
    const t = await ctx(c, 'read');
    return c.json(await driftReport(db, t.scope, c.req.param('id')));
  });

  app.post('/ml/models/:id/shadow', async (c) => {
    const t = await ctx(c, 'propose');
    const body = parse(z.object({ on: z.boolean() }), await readJson(c));
    await db.tx((q) => setShadow(q, t.scope, t.actor, c.req.param('id'), body.on));
    return c.json({ ok: true });
  });

  app.post('/ml/models/:id/request-promotion', async (c) => {
    const t = await ctx(c, 'propose');
    await db.tx((q) => requestPromotion(q, t.scope, t.actor, c.req.param('id')));
    return c.json({ ok: true });
  });

  app.post('/ml/models/:id/approve', async (c) => {
    const t = await ctx(c, 'approve');
    const body = parse(z.object({ note: z.string().max(500).optional() }), await readJson(c));
    await db.tx((q) => approvePromotion(q, t.scope, t.actor, c.req.param('id'), body.note));
    return c.json({ ok: true });
  });

  app.post('/ml/models/:id/reject', async (c) => {
    const t = await ctx(c, 'approve');
    const body = parse(z.object({ note: z.string().max(500).optional() }), await readJson(c));
    await db.tx((q) => rejectModel(q, t.scope, t.actor, c.req.param('id'), body.note));
    return c.json({ ok: true });
  });

  app.post('/ml/rollback', async (c) => {
    const t = await ctx(c, 'approve');
    const body = parse(z.object({ modelId: z.string().uuid().nullable() }), await readJson(c));
    await db.tx((q) => rollback(q, t.scope, t.actor, body.modelId));
    return c.json({ ok: true });
  });

  app.get('/ml/models/:id/shadow-report', async (c) => {
    const t = await ctx(c);
    const pb = await playbook(db, t.scope, 'hold_high_risk');
    return c.json(await shadowReport(db, t.scope, c.req.param('id'), pb.params.threshold));
  });

  app.post('/ml/playbooks/:key', async (c) => {
    const t = await ctx(c, 'manage');
    const key = c.req.param('key') as PlaybookKey;
    if (!(key in PLAYBOOKS)) throw notFound('Unknown playbook.');
    const body = parse(z.object({ enabled: z.boolean(), params: z.record(z.string(), z.number()).default({}) }), await readJson(c));
    // Weakening a protection (switching it off, or loosening a risk threshold)
    // needs checker rights, so an admin alone cannot undo an approved model (E-14).
    const current = await playbook(db, t.scope, key);
    const loosens =
      (current.enabled && !body.enabled) ||
      (key === 'hold_high_risk' && (body.params.threshold ?? current.params.threshold) > current.params.threshold) ||
      (key === 'waive_low_risk_challenge' && (body.params.maxRisk ?? current.params.maxRisk) > current.params.maxRisk);
    if (loosens) t.require('approve');
    await setPlaybook(db, t.scope, key, body.enabled, body.params, t.actor);
    return c.json({ ok: true });
  });

  /** Analyst label on a session (highest-priority label source). */
  app.post('/ml/sessions/:id/label', async (c) => {
    const t = await ctx(c, 'review');
    const body = parse(z.object({ label: z.enum(['fraud', 'legit']) }), await readJson(c));
    const [s] = await db.query(`SELECT 1 FROM tx_sessions WHERE id=$1 AND tenant_id=$2 AND livemode=$3`, [
      c.req.param('id'),
      t.tenant.id,
      t.livemode,
    ]);
    if (!s) throw notFound('Session not found.');
    await addLabel(db, t.scope, c.req.param('id'), 'analyst', body.label, t.actor.label);
    await audit(db, t.actor, 'noosai.label', { tenantId: t.tenant.id, target: c.req.param('id'), detail: { label: body.label } });
    return c.json({ ok: true });
  });

  app.get('/ml/sessions/:id/explain', async (c) => {
    const t = await ctx(c);
    const [row] = await db.query(
      `SELECT f.features, f.scores, (SELECT json_agg(json_build_object('source', a.source, 'label', a.label)) FROM ai_labels a WHERE a.session_id=f.session_id) AS labels
       FROM tx_features f WHERE f.session_id=$1 AND f.tenant_id=$2 AND f.livemode=$3`,
      [c.req.param('id'), t.tenant.id, t.livemode],
    );
    if (!row) throw notFound('No features recorded for this session.');
    return c.json(row);
  });

  return app;
}
