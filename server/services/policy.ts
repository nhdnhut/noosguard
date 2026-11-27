import type { Queryable } from '../db';

/* Policy kinds an analyst can propose and a merchant approver can activate.
   Every approved policy is a 15-minute snapshot. Technical incidents never
   produce customer-facing holds: an outage must not be mistaken for fraud. */

export type PolicyKind = 'HOLD_NEW_DEVICES' | 'HOLD_ABOVE_AMOUNT' | 'OPS_INCIDENT';
export const POLICY_SNAPSHOT_MINUTES = 15;

export interface ActivePolicy {
  id: string;
  kind: PolicyKind;
  params: Record<string, number | string>;
  active_until: string;
}

export async function activePolicies(q: Queryable, tenantId: string, livemode: boolean): Promise<ActivePolicy[]> {
  return q.query<ActivePolicy>(
    `SELECT id, kind, params, active_until FROM policy_proposals
     WHERE tenant_id = $1 AND livemode = $2 AND status = 'APPROVED' AND active_from <= NOW() AND active_until > NOW()
     ORDER BY active_until DESC`,
    [tenantId, livemode],
  );
}

export interface PolicyContext {
  amountCents: number;
  deviceEnrolledAt: Date | null;
}

/** Returns hold reasons produced by active policies (empty = no hold). */
export function policyHoldReasons(policies: ActivePolicy[], ctx: PolicyContext): string[] {
  const reasons: string[] = [];
  for (const p of policies) {
    if (p.kind === 'HOLD_NEW_DEVICES' && ctx.deviceEnrolledAt) {
      const maxAge = Number(p.params.maxDeviceAgeMinutes ?? 30);
      const ageMin = (Date.now() - ctx.deviceEnrolledAt.getTime()) / 60000;
      if (ageMin < maxAge) reasons.push(`policy:HOLD_NEW_DEVICES (device enrolled ${ageMin.toFixed(1)} min ago < ${maxAge} min)`);
    }
    if (p.kind === 'HOLD_ABOVE_AMOUNT' && ctx.amountCents >= Number(p.params.amountCents ?? Infinity)) {
      reasons.push(`policy:HOLD_ABOVE_AMOUNT (>= ${p.params.amountCents} cents)`);
    }
  }
  return reasons;
}
