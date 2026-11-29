import type { Db } from '../db';
import { notifyTenant } from './notify';
import { merchantDecision, type Tenant } from './trust';

/* Merchant timer: payments held longer than N hours are released or rejected
   automatically, as the merchant chose in Settings → Protection. Each one is
   audited as an automatic decision and gives no training label. */
export async function autoDecideHeld(db: Db) {
  const due = await db.query<{ id: string; tenant_id: string; livemode: boolean; auto_action: 'release' | 'reject'; auto_after_hours: number; slug: string; name: string; pulse_config: Tenant['pulse_config']; order_ref: string }>(
    `SELECT s.id, s.tenant_id, s.livemode, p.auto_action, p.auto_after_hours, t.slug, t.name, t.pulse_config, s.order_ref
     FROM tx_sessions s
     JOIN tenant_protection p ON p.tenant_id = s.tenant_id AND p.livemode = s.livemode
     JOIN tenants t ON t.id = s.tenant_id
     WHERE s.review_status='PENDING' AND p.auto_action IS NOT NULL AND p.auto_after_hours > 0
       AND s.decided_at < NOW() - (p.auto_after_hours || ' hours')::interval AND t.suspended_at IS NULL
     ORDER BY s.decided_at LIMIT 100`,
  );
  for (const d of due) {
    const tenant: Tenant = { id: d.tenant_id, slug: d.slug, name: d.name, pulse_config: d.pulse_config, livemode: d.livemode };
    try {
      await db.tx((q) =>
        merchantDecision(
          q,
          tenant,
          { sessionId: d.id, decision: d.auto_action, note: `Automatic after ${d.auto_after_hours} h without review (Settings → Protection)` },
          { id: null, label: 'auto-decision timer' },
          { label: false },
        ),
      );
      void notifyTenant(db, d.tenant_id, 'session.auto_decided', `NoosGuard: ${d.order_ref} ${d.auto_action === 'release' ? 'released' : 'rejected'} automatically`, `No one reviewed it within ${d.auto_after_hours} h.`);
    } catch {
      // Reviewed meanwhile (conflict) — nothing to do.
    }
  }
  return due.length;
}
