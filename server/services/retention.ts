import type { Db } from '../db';
import { audit, SYSTEM } from './audit';

/* Data retention: per business and per mode, operational telemetry older than
   the configured number of days is deleted. Trust sessions, labels and model
   features are business records (and training data) and are kept; audit
   events are never purged here. */

export const RETENTION_DEFAULTS = { test: 30, live: 365 };
export const RETENTION_LIMITS = { min: 7, max: 3650 };

const TABLES: Array<{ table: string; extra?: string }> = [
  { table: 'pulse_attempts' },
  { table: 'payment_events' },
  { table: 'ai_windows', extra: `AND id NOT IN (SELECT window_id FROM policy_proposals WHERE window_id IS NOT NULL)` },
  { table: 'shield_alerts', extra: `AND acknowledged_at IS NOT NULL` },
  { table: 'webhook_deliveries', extra: `AND status IN ('DELIVERED','FAILED')` },
  { table: 'ai_playbook_runs' },
];

export async function purgeExpired(db: Db) {
  const tenants = await db.query<{ id: string; retention: { test?: number; live?: number } | null }>(
    `SELECT id, retention FROM tenants`,
  );
  const summary: Array<{ tenant: string; livemode: boolean; deleted: Record<string, number> }> = [];
  for (const t of tenants) {
    for (const livemode of [false, true]) {
      const days = (livemode ? t.retention?.live : t.retention?.test) ?? (livemode ? RETENTION_DEFAULTS.live : RETENTION_DEFAULTS.test);
      const deleted: Record<string, number> = {};
      for (const { table, extra } of TABLES) {
        const rows = await db.query(
          `DELETE FROM ${table} WHERE tenant_id=$1 AND livemode=$2 AND created_at < NOW() - ($3 || ' days')::interval ${extra ?? ''} RETURNING 1`,
          [t.id, livemode, String(days)],
        );
        if (rows.length) deleted[table] = rows.length;
      }
      if (!livemode) {
        const runs = await db.query(
          `DELETE FROM lab_runs WHERE tenant_id=$1 AND status <> 'RUNNING' AND started_at < NOW() - ($2 || ' days')::interval RETURNING 1`,
          [t.id, String(days)],
        );
        if (runs.length) deleted.lab_runs = runs.length;
      }
      if (Object.keys(deleted).length) {
        summary.push({ tenant: t.id, livemode, deleted });
        await audit(db, SYSTEM, 'retention.purged', { tenantId: t.id, detail: { livemode, days, deleted } });
      }
    }
  }
  // Idempotency records only need to outlive client retries.
  await db.query(`DELETE FROM idempotency_records WHERE created_at < NOW() - interval '2 days'`);
  await db.query(`DELETE FROM api_request_log WHERE created_at < NOW() - interval '7 days'`);
  return summary;
}
