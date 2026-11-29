import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { publish } from '../lib/bus';
import { uuid } from '../lib/crypto';
import { badRequest, conflict, notFound, parse, readJson } from '../lib/http';
import { audit } from '../services/audit';
import { generateDataset } from '../services/lab/dataset';
import { SCENARIOS, startRun, stopRun, TRY_KINDS, type Scenario, staleDatasetOrigin } from '../services/lab/runner';

/* Sandbox Lab API (console). Test mode only. Generating data and running
   attacks needs the `lab` permission; blocking cards/devices needs `manage`. */

type Vars = { Variables: { user: ConsoleUser } };

export function labRoutes(db: Db) {
  const app = new Hono<Vars>();

  const ctx = async (c: Parameters<typeof tenantContext>[1], action: 'read' | 'lab' | 'manage' = 'read') => {
    const t = await tenantContext(db, c, c.get('user'));
    t.require(action);
    return t;
  };
  const testOnly = (t: { livemode: boolean }) => {
    if (t.livemode) throw badRequest('Sandbox Lab runs in Test mode only. Switch to Test mode.');
  };
  const tenantRow = async (id: string) => {
    const [row] = await db.query<{ id: string; slug: string; name: string; pulse_config: unknown; publishable_key: string }>(
      `SELECT id, slug, name, pulse_config, publishable_key FROM tenants WHERE id=$1`,
      [id],
    );
    return row;
  };

  app.get('/lab', async (c) => {
    const t = await ctx(c);
    const [dataset] = await db.query(`SELECT * FROM lab_datasets WHERE tenant_id=$1`, [t.tenant.id]);
    const composition = dataset
      ? {
          byCondition: await db.query(`SELECT condition AS key, COUNT(*)::int AS count FROM lab_cards WHERE tenant_id=$1 GROUP BY 1 ORDER BY 2 DESC`, [t.tenant.id]),
          byIssuer: await db.query(`SELECT issuer AS key, COUNT(*)::int AS count FROM lab_cards WHERE tenant_id=$1 GROUP BY 1 ORDER BY 2 DESC LIMIT 10`, [t.tenant.id]),
          byKind: await db.query(`SELECT brand || ' ' || kind AS key, COUNT(*)::int AS count FROM lab_cards WHERE tenant_id=$1 GROUP BY 1 ORDER BY 2 DESC`, [t.tenant.id]),
          owned: Number((await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM lab_cards WHERE tenant_id=$1 AND owner_idx IS NOT NULL`, [t.tenant.id]))[0].n),
        }
      : null;
    const runs = await db.query(
      `SELECT id, scenario, params, status, stats, error, created_by, started_at, finished_at FROM lab_runs
       WHERE tenant_id=$1 ORDER BY started_at DESC LIMIT 20`,
      [t.tenant.id],
    );
    const staleOrigin = dataset ? await staleDatasetOrigin(db, t.tenant.id) : null;
    return c.json({ dataset: dataset ?? null, staleOrigin, composition, runs, can: { lab: t.can('lab'), manage: t.can('manage') } });
  });

  app.post('/lab/dataset', async (c) => {
    const t = await ctx(c, 'lab');
    testOnly(t);
    const body = parse(
      z.object({
        cards: z.number().int().min(100).max(10_000).default(10_000),
        users: z.number().int().min(20).max(1_000).default(300),
        noosidShare: z.number().min(0).max(1).default(0.15),
        seed: z.number().int().min(1).max(2 ** 31 - 1).optional(),
      }),
      await readJson(c),
    );
    const [busy] = await db.query(
      `SELECT 1 FROM lab_datasets WHERE tenant_id=$1 AND status='GENERATING' AND created_at > NOW() - interval '10 minutes'
       UNION ALL SELECT 1 FROM lab_runs WHERE tenant_id=$1 AND status='RUNNING'`,
      [t.tenant.id],
    );
    if (busy) throw conflict('The Lab is busy (generating data or running). Try again when it finishes.');
    const [{ n: generating }] = await db.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM lab_datasets WHERE status='GENERATING' AND created_at > NOW() - interval '10 minutes'`,
    );
    if (Number(generating) >= 2) throw conflict('Two Lab datasets are being generated right now. Try again in a minute.');
    const seed = body.seed ?? Math.floor(Math.random() * 2 ** 31);
    await db.query(
      `INSERT INTO lab_datasets (tenant_id, status, seed, card_count, user_count, created_by)
       VALUES ($1,'GENERATING',$2,$3,$4,$5)
       ON CONFLICT (tenant_id) DO UPDATE SET status='GENERATING', seed=$2, card_count=$3, user_count=$4, noosid_count=0,
         progress=0, error=NULL, created_by=$5, created_at=NOW(), ready_at=NULL`,
      [t.tenant.id, seed, body.cards, body.users, t.actor.label],
    );
    const row = await tenantRow(t.tenant.id);
    void generateDataset(db, row, t.actor, { cards: body.cards, users: body.users, noosidShare: body.noosidShare, seed });
    return c.json({ status: 'GENERATING', seed }, 202);
  });

  /** "Try it now": makes sure a small Lab world exists, then runs one checkout of the chosen kind. */
  app.post('/lab/try', async (c) => {
    const t = await ctx(c, 'lab');
    testOnly(t);
    const body = parse(z.object({ kind: z.enum(TRY_KINDS) }), await readJson(c));
    const row = await tenantRow(t.tenant.id);
    const [ds] = await db.query<{ status: string }>(`SELECT status FROM lab_datasets WHERE tenant_id=$1`, [t.tenant.id]);
    if (ds?.status === 'GENERATING') throw conflict('The Lab is preparing test data. Try again in a few seconds.');
    if (ds?.status !== 'READY') {
      const seed = Math.floor(Math.random() * 2 ** 31);
      await db.query(
        `INSERT INTO lab_datasets (tenant_id, status, seed, card_count, user_count, created_by)
         VALUES ($1,'GENERATING',$2,400,40,$3)
         ON CONFLICT (tenant_id) DO UPDATE SET status='GENERATING', seed=$2, card_count=400, user_count=40, noosid_count=0,
           progress=0, error=NULL, created_by=$3, created_at=NOW(), ready_at=NULL`,
        [t.tenant.id, seed, t.actor.label],
      );
      await generateDataset(db, row, t.actor, { cards: 400, users: 40, noosidShare: 0.25, seed });
    }
    return c.json(await startRun(db, row, t.actor, 'try', { kind: body.kind, delayMs: 200 }), 201);
  });

  app.get('/lab/cards', async (c) => {
    const t = await ctx(c);
    const q = (c.req.query('q') ?? '').trim();
    const condition = c.req.query('condition');
    const page = Math.min(1000, Math.max(0, Math.floor(Number(c.req.query('page') ?? 0)) || 0));
    const params: unknown[] = [t.tenant.id];
    let where = 'c.tenant_id=$1';
    if (condition) {
      params.push(condition);
      where += ` AND c.condition=$${params.length}`;
    }
    if (q) {
      params.push(`%${q}%`);
      where += ` AND (c.bin || c.last4 ILIKE $${params.length} OR c.issuer ILIKE $${params.length} OR c.brand ILIKE $${params.length})`;
    }
    const rows = await db.query(
      `SELECT c.idx, c.bin, c.last4, c.brand, c.issuer, c.kind, c.exp_month, c.exp_year, c.condition, u.name AS owner,
         k.status AS registry_status
       FROM lab_cards c
       LEFT JOIN lab_users u ON u.tenant_id=c.tenant_id AND u.idx=c.owner_idx
       LEFT JOIN cards k ON k.tenant_id=c.tenant_id AND k.livemode=FALSE AND k.fingerprint=c.fingerprint
       WHERE ${where} ORDER BY c.idx LIMIT 50 OFFSET ${page * 50}`,
      params,
    );
    const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM lab_cards c WHERE ${where}`, params);
    return c.json({ cards: rows, total: Number(n), page });
  });

  app.get('/lab/users', async (c) => {
    const t = await ctx(c);
    const page = Math.min(1000, Math.max(0, Math.floor(Number(c.req.query('page') ?? 0)) || 0));
    const rows = await db.query(
      `SELECT u.idx, u.name, u.email, u.city, u.customer_ref, u.device_ref, (u.noosid_user_id IS NOT NULL) AS noosid,
         (SELECT COUNT(*)::int FROM lab_cards c WHERE c.tenant_id=u.tenant_id AND c.owner_idx=u.idx) AS cards,
         (SELECT COUNT(*)::int FROM tx_sessions s WHERE s.tenant_id=u.tenant_id AND s.livemode=FALSE AND s.customer_ref=u.customer_ref) AS sessions
       FROM lab_users u WHERE u.tenant_id=$1 ORDER BY u.idx LIMIT 50 OFFSET ${page * 50}`,
      [t.tenant.id],
    );
    const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM lab_users WHERE tenant_id=$1`, [t.tenant.id]);
    return c.json({ users: rows, total: Number(n), page });
  });

  app.post('/lab/runs', async (c) => {
    const t = await ctx(c, 'lab');
    testOnly(t);
    const body = parse(z.object({ scenario: z.enum(SCENARIOS), params: z.record(z.string(), z.unknown()).default({}) }), await readJson(c));
    const row = await tenantRow(t.tenant.id);
    return c.json(await startRun(db, row, t.actor, body.scenario as Scenario, body.params), 201);
  });

  app.get('/lab/runs/:runId', async (c) => {
    const t = await ctx(c);
    const [run] = await db.query(`SELECT * FROM lab_runs WHERE id=$1 AND tenant_id=$2`, [c.req.param('runId'), t.tenant.id]);
    if (!run) throw notFound('Run not found.');
    const steps = await db.query(
      `SELECT seq, at, actor, action, outcome, layer, detail FROM lab_steps WHERE run_id=$1 ORDER BY seq DESC LIMIT 400`,
      [c.req.param('runId')],
    );
    return c.json({ run, steps });
  });

  app.post('/lab/runs/:runId/stop', async (c) => {
    const t = await ctx(c, 'lab');
    const [own] = await db.query(`SELECT 1 FROM lab_runs WHERE id=$1 AND tenant_id=$2`, [c.req.param('runId'), t.tenant.id]);
    if (!own) throw notFound('Run not found.');
    return c.json({ stopping: stopRun(c.req.param('runId')) });
  });

  /* ----------------------------------- blocking (real controls, Test mode) */

  app.post('/lab/runs/:runId/block-cards', async (c) => {
    const t = await ctx(c, 'manage');
    testOnly(t);
    const [run] = await db.query<{ artifacts: { exposedCards?: Array<{ fingerprint: string }> } }>(
      `SELECT artifacts FROM lab_runs WHERE id=$1 AND tenant_id=$2`,
      [c.req.param('runId'), t.tenant.id],
    );
    const fps = (run?.artifacts?.exposedCards ?? []).map((x) => x.fingerprint);
    if (!fps.length) throw badRequest('This run exposed no cards.');
    const rows = await db.query<{ bin: string; last4: string }>(
      `UPDATE cards SET status='BLOCKED', status_reason='Exposed by payment-page skimmer (Sandbox Lab run)'
       WHERE tenant_id=$1 AND livemode=FALSE AND fingerprint = ANY($2::text[]) AND status <> 'BLOCKED' RETURNING bin, last4`,
      [t.tenant.id, fps],
    );
    for (const r of rows) publish(t.tenant, 'card.status', { bin: r.bin, last4: r.last4, status: 'BLOCKED' });
    await audit(db, t.actor, 'cards.bulk_blocked', { tenantId: t.tenant.id, target: c.req.param('runId'), detail: { count: rows.length } });
    return c.json({ blocked: rows.length });
  });

  app.post('/lab/runs/:runId/block-devices', async (c) => {
    const t = await ctx(c, 'manage');
    testOnly(t);
    const [run] = await db.query<{ scenario: string; artifacts: { attackerDevices?: string[] } }>(
      `SELECT scenario, artifacts FROM lab_runs WHERE id=$1 AND tenant_id=$2`,
      [c.req.param('runId'), t.tenant.id],
    );
    const devices = run?.artifacts?.attackerDevices ?? [];
    if (!devices.length) throw badRequest('This run has no attacker devices.');
    let n = 0;
    for (const d of devices) {
      const res = await db.query(
        `INSERT INTO blocked_devices (id, tenant_id, livemode, device_ref, reason, created_by) VALUES ($1,$2,FALSE,$3,$4,$5)
         ON CONFLICT (tenant_id, livemode, device_ref) DO NOTHING RETURNING id`,
        [uuid(), t.tenant.id, d, `Sandbox Lab ${run.scenario} attacker`, t.actor.label],
      );
      n += res.length;
    }
    await audit(db, t.actor, 'devices.bulk_blocked', { tenantId: t.tenant.id, target: c.req.param('runId'), detail: { count: n } });
    return c.json({ blocked: n });
  });

  /* ------------------------------------------- device block list (any mode) */

  app.get('/blocked-devices', async (c) => {
    const t = await ctx(c);
    return c.json({
      devices: await db.query(
        `SELECT id, device_ref, reason, created_by, created_at FROM blocked_devices WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 200`,
        [t.tenant.id, t.livemode],
      ),
    });
  });

  app.post('/blocked-devices', async (c) => {
    const t = await ctx(c, 'manage');
    const body = parse(z.object({ deviceRef: z.string().trim().min(3).max(120), reason: z.string().trim().min(3).max(200) }), await readJson(c));
    await db.query(
      `INSERT INTO blocked_devices (id, tenant_id, livemode, device_ref, reason, created_by) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (tenant_id, livemode, device_ref) DO UPDATE SET reason=$5`,
      [uuid(), t.tenant.id, t.livemode, body.deviceRef, body.reason, t.actor.label],
    );
    await audit(db, t.actor, 'device.blocked', { tenantId: t.tenant.id, target: body.deviceRef, detail: { reason: body.reason, livemode: t.livemode } });
    return c.json({ ok: true }, 201);
  });

  app.post('/blocked-devices/:id/remove', async (c) => {
    const t = await ctx(c, 'manage');
    const rows = await db.query<{ device_ref: string }>(
      `DELETE FROM blocked_devices WHERE id=$1 AND tenant_id=$2 AND livemode=$3 RETURNING device_ref`,
      [c.req.param('id'), t.tenant.id, t.livemode],
    );
    if (!rows.length) throw notFound();
    await audit(db, t.actor, 'device.unblocked', { tenantId: t.tenant.id, target: rows[0].device_ref });
    return c.json({ ok: true });
  });

  return app;
}
