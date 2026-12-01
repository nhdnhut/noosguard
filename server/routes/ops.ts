import { runtimeHealth } from '../services/runtime';
import os from 'node:os';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { env } from '../env';
import { type ConsoleUser, isPlatform, tenantContext } from '../lib/access';
import { heartbeats, startedAt } from '../lib/heartbeat';
import { forbidden, parse, readJson } from '../lib/http';
import { audit } from '../services/audit';
import { RETENTION_DEFAULTS, RETENTION_LIMITS } from '../services/retention';

/* Operations: platform health (staff only), per-business data retention, and
   CSV exports of a business's own records. */

type Vars = { Variables: { user: ConsoleUser } };

/** CSV cell: quoted, and neutralised against spreadsheet formula injection. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function csv(c: Context, name: string, header: string[], rows: unknown[][]) {
  const body = [header.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\r\n');
  c.header('content-type', 'text/csv; charset=utf-8');
  c.header('content-disposition', `attachment; filename="${name}"`);
  c.header('cache-control', 'no-store');
  return c.body('﻿' + body);
}

const RANGE_DAYS: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 };

export function opsRoutes(db: Db) {
  const app = new Hono<Vars>();

  app.get('/system/health', async (c) => {
    const u = c.get('user');
    if (!isPlatform(u)) throw forbidden('Platform staff only.');
    const t0 = performance.now();
    await db.query('SELECT 1');
    const dbLatencyMs = Math.round((performance.now() - t0) * 10) / 10;
    const [migrations] = await db.query<{ n: string; last: string }>(`SELECT COUNT(*) AS n, MAX(name) AS last FROM schema_migrations`).catch(() => [
      { n: '0', last: '' },
    ]);
    const [webhooks] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE status='PENDING') AS pending, COUNT(*) FILTER (WHERE status='RETRYING') AS retrying,
         COUNT(*) FILTER (WHERE status='FAILED' AND created_at > NOW() - interval '24 hours') AS failed_24h,
         COUNT(*) FILTER (WHERE status='DELIVERED' AND created_at > NOW() - interval '24 hours') AS delivered_24h,
         MIN(created_at) FILTER (WHERE status IN ('PENDING','RETRYING')) AS oldest_pending
       FROM webhook_deliveries`,
    );
    const [lab] = await db.query<Record<string, string>>(
      `SELECT (SELECT COUNT(*) FROM lab_runs WHERE status='RUNNING') AS running_runs,
              (SELECT COUNT(*) FROM lab_datasets WHERE status='GENERATING') AS generating_datasets`,
    );
    const throughput = await db.query(
      `SELECT date_trunc('minute', created_at) AS minute, COUNT(*)::int AS sessions FROM tx_sessions
       WHERE created_at > NOW() - interval '15 minutes' GROUP BY 1 ORDER BY 1`,
    );
    const [counts] = await db.query<Record<string, string>>(
      `SELECT (SELECT COUNT(*) FROM tenants) AS businesses, (SELECT COUNT(*) FROM users) AS console_users,
              (SELECT COUNT(*) FROM noosid_users) AS noosid_users, (SELECT COUNT(*) FROM console_sessions WHERE expires_at > NOW()) AS active_sessions`,
    );
    const mem = process.memoryUsage();
    return c.json({
      generatedAt: new Date().toISOString(),
      process: {
        mode: env.mode,
        role: process.env.NG_ROLE ?? 'all',
        release: process.env.NG_RELEASE ?? null,
        node: process.version,
        startedAt,
        uptimeSeconds: Math.round(process.uptime()),
        rssMb: Math.round(mem.rss / 1048576),
        heapUsedMb: Math.round(mem.heapUsed / 1048576),
        loadAverage: os.loadavg().map((l) => Math.round(l * 100) / 100),
        cpus: os.cpus().length,
      },
      database: { driver: db.driver, latencyMs: dbLatencyMs, migrations: Number(migrations?.n ?? 0), lastMigration: migrations?.last ?? null },
      loops: heartbeats(),
      webhooks: Object.fromEntries(Object.entries(webhooks).map(([k, v]) => [k, k === 'oldest_pending' ? v : Number(v)])),
      lab: { runningRuns: Number(lab.running_runs), generatingDatasets: Number(lab.generating_datasets), maxConcurrent: Number(process.env.NG_LAB_MAX_CONCURRENT ?? 3) },
      throughput,
      counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)])),
      runtime: await runtimeHealth(db),
    });
  });

  app.get('/retention', async (c) => {
    const t = await tenantContext(db, c, c.get('user'));
    const [row] = await db.query<{ retention: { test?: number; live?: number } | null }>(`SELECT retention FROM tenants WHERE id=$1`, [t.tenant.id]);
    return c.json({
      test: row?.retention?.test ?? RETENTION_DEFAULTS.test,
      live: row?.retention?.live ?? RETENTION_DEFAULTS.live,
      defaults: RETENTION_DEFAULTS,
      limits: RETENTION_LIMITS,
      canEdit: t.can('manage'),
    });
  });

  app.post('/retention', async (c) => {
    const t = await tenantContext(db, c, c.get('user'));
    t.require('manage');
    const days = z.number().int().min(RETENTION_LIMITS.min).max(RETENTION_LIMITS.max);
    const body = parse(z.object({ test: days, live: days }), await readJson(c));
    await db.query(`UPDATE tenants SET retention=$2 WHERE id=$1`, [t.tenant.id, JSON.stringify(body)]);
    await audit(db, t.actor, 'retention.updated', { tenantId: t.tenant.id, detail: body });
    return c.json({ ok: true, ...body });
  });

  app.get('/export/sessions.csv', async (c) => {
    const t = await tenantContext(db, c, c.get('user'));
    t.require('read');
    const days = RANGE_DAYS[c.req.query('range') ?? '30d'] ?? 30;
    const rows = await db.query<Record<string, unknown>>(
      `SELECT s.created_at, s.order_ref, s.customer_ref, s.amount_cents, s.currency, s.verdict, s.review_status, s.approval_method,
         s.card_brand, s.card_issuer, s.card_bin, s.card_last4, s.pulse_verdict, s.reasons, (f.scores->'champion'->>'p') AS model_risk
       FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id
       WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.created_at > NOW() - ($3 || ' days')::interval
       ORDER BY s.created_at DESC LIMIT 50000`,
      [t.tenant.id, t.livemode, String(days)],
    );
    await audit(db, t.actor, 'export.sessions', { tenantId: t.tenant.id, detail: { rows: rows.length, days, livemode: t.livemode } });
    const cols = ['created_at', 'order_ref', 'customer_ref', 'amount_cents', 'currency', 'verdict', 'review_status', 'approval_method', 'card_brand', 'card_issuer', 'card_bin', 'card_last4', 'pulse_verdict', 'reasons', 'model_risk'];
    return csv(c, `noosguard-sessions-${t.livemode ? 'live' : 'test'}-${days}d.csv`, cols, rows.map((r) => cols.map((k) => r[k])));
  });

  app.get('/export/audit.csv', async (c) => {
    const t = await tenantContext(db, c, c.get('user'));
    t.require('audit');
    const rows = await db.query<Record<string, unknown>>(
      `SELECT created_at, actor_label, action, target, detail FROM audit_events WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 50000`,
      [t.tenant.id],
    );
    await audit(db, t.actor, 'export.audit', { tenantId: t.tenant.id, detail: { rows: rows.length } });
    const cols = ['created_at', 'actor_label', 'action', 'target', 'detail'];
    return csv(c, 'noosguard-audit.csv', cols, rows.map((r) => cols.map((k) => r[k])));
  });

  return app;
}
