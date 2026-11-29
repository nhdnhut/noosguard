import { openCase } from './cases';
import type { Db } from '../db';
import { uuid } from '../lib/crypto';
import { notifyTenant } from './notify';

/* Per-merchant anomaly watch, every 15 minutes. Compares the last hour with
   the same business's own hourly average over the previous 7 days. Each alert
   fires once (dedupe key) and goes to the merchant's notification channels.
   Lab traffic (synthetic) is ignored. */

const REAL = `order_ref NOT LIKE 'LAB-%'`;

export async function detectAnomalies(db: Db) {
  const scopes = await db.query<{ tenant_id: string; livemode: boolean }>(
    `SELECT DISTINCT tenant_id, livemode FROM tx_sessions WHERE created_at > NOW() - interval '1 hour' AND ${REAL}`,
  );
  const fired: Array<{ tenantId: string; kind: string }> = [];
  const hour = new Date().toISOString().slice(0, 13);
  for (const s of scopes) {
    const [r] = await db.query<{ deny1h: number; total1h: number; deny7d: number; total7d: number }>(
      `SELECT COUNT(*) FILTER (WHERE created_at > NOW() - interval '1 hour' AND verdict='DENY')::int AS deny1h,
              COUNT(*) FILTER (WHERE created_at > NOW() - interval '1 hour')::int AS total1h,
              COUNT(*) FILTER (WHERE created_at <= NOW() - interval '1 hour' AND verdict='DENY')::int AS deny7d,
              COUNT(*) FILTER (WHERE created_at <= NOW() - interval '1 hour')::int AS total7d
       FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '7 days 1 hour' AND ${REAL}`,
      [s.tenant_id, s.livemode],
    );
    const avgDeny = r.deny7d / (7 * 24);
    const avgTotal = r.total7d / (7 * 24);
    const found: Array<{ kind: string; dedupe: string; detail: Record<string, unknown>; text: string }> = [];
    if (r.deny1h >= Math.max(5, 3 * avgDeny)) {
      found.push({
        kind: 'deny_spike',
        dedupe: `deny_spike:${hour}`,
        detail: { lastHour: r.deny1h, hourlyAverage: Math.round(avgDeny * 10) / 10 },
        text: `${r.deny1h} payments denied in the last hour (usual: ${avgDeny.toFixed(1)} per hour). This often means a card-testing attack.`,
      });
    }
    if (r.total1h >= Math.max(20, 4 * avgTotal)) {
      found.push({
        kind: 'volume_spike',
        dedupe: `volume_spike:${hour}`,
        detail: { lastHour: r.total1h, hourlyAverage: Math.round(avgTotal * 10) / 10 },
        text: `${r.total1h} checkout attempts in the last hour (usual: ${avgTotal.toFixed(1)} per hour).`,
      });
    }
    const fresh = await db.query<{ country: string; n: number }>(
      `SELECT geo_country AS country, COUNT(*)::int AS n FROM tx_sessions
       WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '1 hour' AND geo_country IS NOT NULL AND ${REAL}
         AND geo_country NOT IN (SELECT DISTINCT geo_country FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND geo_country IS NOT NULL
                                 AND created_at BETWEEN NOW() - interval '30 days' AND NOW() - interval '1 hour')
       GROUP BY geo_country HAVING COUNT(*) >= 3`,
      [s.tenant_id, s.livemode],
    );
    for (const c of fresh) {
      found.push({
        kind: 'new_country',
        dedupe: `new_country:${c.country}:${hour.slice(0, 10)}`,
        detail: { country: c.country, lastHour: c.n },
        text: `${c.n} payments in the last hour from ${c.country}, a country not seen in the previous 30 days.`,
      });
    }
    for (const a of found) {
      const ins = await db.query(
        `INSERT INTO anomaly_alerts (id, tenant_id, livemode, kind, dedupe, detail) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id`,
        [uuid(), s.tenant_id, s.livemode, a.kind, a.dedupe, JSON.stringify({ ...a.detail, text: a.text })],
      );
      if (!ins.length) continue;
      fired.push({ tenantId: s.tenant_id, kind: a.kind });
      await openCase(db, { id: s.tenant_id, livemode: s.livemode }, { kind: 'ANOMALY', anomalyId: ins[0].id as string, title: a.text.slice(0, 200) });
      void notifyTenant(db, s.tenant_id, 'anomaly', `NoosGuard: unusual activity${s.livemode ? '' : ' (test)'}`, a.text);
    }
  }
  return fired;
}
