import type { Db, Queryable } from '../db';
import { evaluateWindow, type WindowCounts } from '../../src/modules/ai/windowModel';
import { uuid } from '../lib/crypto';
import { conflict, forbidden, notFound } from '../lib/http';
import { audit, SYSTEM, type Actor } from './audit';
import { POLICY_SNAPSHOT_MINUTES, type PolicyKind } from './policy';
import { enqueueWebhook } from './webhooks';

/* NoosAI — ng-window-v1 runs over each tenant's live 5-minute window of payment
   events. Review / technical windows produce DRAFT recommendations only; an
   analyst submits (maker) and the merchant approver activates (checker). */

export const WINDOW_MINUTES = 5;

export async function windowCounts(q: Queryable, tenantId: string, end = new Date()): Promise<WindowCounts> {
  const [r] = await q.query<Record<string, string | number>>(
    `SELECT COUNT(*) AS requests,
            COUNT(*) FILTER (WHERE outcome IN ('declined','gateway_error')) AS rejected,
            COUNT(*) FILTER (WHERE outcome = 'gateway_error') AS gateway_errors,
            COUNT(DISTINCT device_ref) AS devices,
            COUNT(DISTINCT checkout_endpoint) AS endpoints,
            COUNT(*) FILTER (WHERE signed) AS signed
     FROM payment_events
     WHERE tenant_id = $1 AND created_at > $2::timestamptz - ($3 || ' minutes')::interval AND created_at <= $2::timestamptz`,
    [tenantId, end.toISOString(), String(WINDOW_MINUTES)],
  );
  return {
    requests: Number(r.requests),
    rejected: Number(r.rejected),
    gatewayErrors: Number(r.gateway_errors),
    distinctDevices: Math.max(Number(r.devices), Number(r.requests) > 0 ? 1 : 0),
    checkoutEndpoints: Number(r.endpoints),
    signedOrders: Number(r.signed),
  };
}

function rationale(pred: ReturnType<typeof evaluateWindow>, counts: WindowCounts): string {
  const top = pred.topContributors
    .slice(0, 3)
    .map((c) => `${c.feature} (+${c.marginContribution.toFixed(2)})`)
    .join(', ');
  const p = pred.probabilities;
  return `ng-window-v1 classified the last ${WINDOW_MINUTES} min as ${pred.predictedClass} ` +
    `(normal ${(p.normal * 100).toFixed(0)}% · review ${(p.review * 100).toFixed(0)}% · technical ${(p.technical * 100).toFixed(0)}%). ` +
    `Window: ${counts.requests} attempts, ${counts.rejected} rejected, ${counts.gatewayErrors} gateway errors, ` +
    `${counts.distinctDevices} devices, ${counts.signedOrders} signed. Top margin contributors: ${top || 'n/a'}.`;
}

export async function runAiCycle(db: Db) {
  const tenants = await db.query<{ id: string }>(`SELECT id FROM tenants`);
  for (const t of tenants) {
    const end = new Date();
    const counts = await windowCounts(db, t.id, end);
    if (counts.requests === 0) continue;
    const pred = evaluateWindow(counts);
    const windowId = uuid();
    await db.query(
      `INSERT INTO ai_windows (id, tenant_id, window_start, window_end, counts, prediction, predicted_class)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        windowId,
        t.id,
        new Date(end.getTime() - WINDOW_MINUTES * 60000),
        end,
        JSON.stringify(counts),
        JSON.stringify(pred),
        pred.predictedClass,
      ],
    );
    // Review windows may propose a customer-facing hold (model gate: >= 5 signed
    // orders). Technical windows only ever draft an ops notice — no holds.
    let kind: PolicyKind;
    if (pred.predictedClass === 'review' && pred.canProposePolicy) kind = 'HOLD_NEW_DEVICES';
    else if (pred.predictedClass === 'technical' && !pred.isSmallSample) kind = 'OPS_INCIDENT';
    else continue;
    const [recent] = await db.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM policy_proposals WHERE tenant_id=$1 AND kind=$2
       AND (status IN ('DRAFT','SUBMITTED') OR (status='APPROVED' AND active_until > NOW()))
       AND created_at > NOW() - interval '15 minutes'`,
      [t.id, kind],
    );
    if (Number(recent.n) > 0) continue;
    await db.query(
      `INSERT INTO policy_proposals (id, tenant_id, window_id, kind, params, rationale)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        uuid(),
        t.id,
        windowId,
        kind,
        JSON.stringify(kind === 'HOLD_NEW_DEVICES' ? { maxDeviceAgeMinutes: 30 } : { note: 'Gateway degradation — do not lock customer accounts.' }),
        rationale(pred, counts),
      ],
    );
    await audit(db, SYSTEM, 'noosai.proposal.drafted', { tenantId: t.id, detail: { kind, class: pred.predictedClass } });
  }
}

/* ------------------------------------------------- proposal lifecycle ---- */

interface ProposalRow {
  id: string;
  tenant_id: string;
  status: string;
  kind: PolicyKind;
  submitted_by: string | null;
}

async function load(q: Queryable, id: string) {
  const [p] = await q.query<ProposalRow>(`SELECT * FROM policy_proposals WHERE id=$1 FOR UPDATE`, [id]);
  if (!p) throw notFound('Proposal not found.');
  return p;
}

export async function createManualProposal(
  q: Queryable,
  actor: Actor & { role: string },
  input: { tenantId: string; kind: PolicyKind; params: Record<string, number | string>; rationale: string },
) {
  if (actor.role !== 'FRAUD_ANALYST') throw forbidden('Only fraud analysts draft policy proposals.');
  const id = uuid();
  await q.query(
    `INSERT INTO policy_proposals (id, tenant_id, kind, params, rationale, status, submitted_by, submitted_at)
     VALUES ($1,$2,$3,$4,$5,'SUBMITTED',$6,NOW())`,
    [id, input.tenantId, input.kind, JSON.stringify(input.params), input.rationale, actor.id],
  );
  await audit(q, actor, 'policy.submitted', { tenantId: input.tenantId, target: id, detail: { kind: input.kind, manual: true } });
  return id;
}

export async function submitProposal(q: Queryable, actor: Actor & { role: string }, id: string) {
  if (actor.role !== 'FRAUD_ANALYST') throw forbidden('Only fraud analysts submit proposals (maker).');
  const p = await load(q, id);
  if (p.status !== 'DRAFT') throw conflict(`Proposal is ${p.status}.`);
  await q.query(`UPDATE policy_proposals SET status='SUBMITTED', submitted_by=$2, submitted_at=NOW() WHERE id=$1`, [id, actor.id]);
  await audit(q, actor, 'policy.submitted', { tenantId: p.tenant_id, target: id, detail: { kind: p.kind } });
}

export async function decideProposal(
  q: Queryable,
  actor: Actor & { role: string; tenantId: string | null },
  id: string,
  decision: 'approve' | 'reject',
  note?: string,
) {
  const p = await load(q, id);
  if (actor.role !== 'MERCHANT_APPROVER' || actor.tenantId !== p.tenant_id) {
    throw forbidden('Only the merchant approver of this tenant can activate policies (checker).');
  }
  if (p.submitted_by && p.submitted_by === actor.id) throw forbidden('Maker and checker must be different people.');
  if (p.status !== 'SUBMITTED') throw conflict(`Proposal is ${p.status}; only submitted proposals can be decided.`);
  if (decision === 'approve') {
    await q.query(
      `UPDATE policy_proposals SET status='APPROVED', decided_by=$2, decided_at=NOW(), decision_note=$3,
         active_from=NOW(), active_until=NOW() + ($4 || ' minutes')::interval WHERE id=$1`,
      [id, actor.id, note ?? null, String(POLICY_SNAPSHOT_MINUTES)],
    );
    await enqueueWebhook(q, p.tenant_id, 'policy.activated', { proposalId: id, kind: p.kind, minutes: POLICY_SNAPSHOT_MINUTES });
  } else {
    await q.query(
      `UPDATE policy_proposals SET status='REJECTED', decided_by=$2, decided_at=NOW(), decision_note=$3 WHERE id=$1`,
      [id, actor.id, note ?? null],
    );
  }
  await audit(q, actor, `policy.${decision}d`, { tenantId: p.tenant_id, target: id, detail: { kind: p.kind, note: note ?? null } });
}
