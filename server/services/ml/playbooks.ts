import type { Queryable } from '../../db';
import { publish } from '../../lib/bus';
import { uuid } from '../../lib/crypto';
import { audit, SYSTEM } from '../audit';

/* Automation playbooks: small, explainable automatic responses. Each firing is
   recorded (ai_playbook_runs), published live and audited. None of them can
   approve a payment; the strongest action is a hold for human review or a
   block that an operator can lift. */

export const PLAYBOOKS = {
  hold_high_risk: { enabled: true, params: { threshold: 0.8 } },
  waive_low_risk_challenge: { enabled: true, params: { maxRisk: 0.15 } },
  stolen_card_block: { enabled: true, params: {} },
  decline_watch: { enabled: true, params: { declines: 3, windowMinutes: 10 } },
  device_auto_block: { enabled: true, params: { pulseBlocks: 3, windowMinutes: 10, hours: 24 } },
} as const;
export type PlaybookKey = keyof typeof PLAYBOOKS;
type Scope = { id: string; livemode: boolean };

export async function playbook<K extends PlaybookKey>(q: Queryable, s: Scope, key: K) {
  const [row] = await q.query<{ enabled: boolean; params: Record<string, number> }>(
    `SELECT enabled, params FROM ai_playbooks WHERE tenant_id=$1 AND livemode=$2 AND key=$3`,
    [s.id, s.livemode, key],
  );
  const d = PLAYBOOKS[key];
  return { enabled: row ? row.enabled : d.enabled, params: { ...d.params, ...(row?.params ?? {}) } as Record<string, number> };
}

export async function listPlaybooks(q: Queryable, s: Scope) {
  const out = [];
  for (const key of Object.keys(PLAYBOOKS) as PlaybookKey[]) {
    const p = await playbook(q, s, key);
    const [last] = await q.query<{ n: string; last: Date | null }>(
      `SELECT COUNT(*) AS n, MAX(created_at) AS last FROM ai_playbook_runs WHERE tenant_id=$1 AND livemode=$2 AND key=$3 AND created_at > NOW() - interval '24 hours'`,
      [s.id, s.livemode, key],
    );
    out.push({ key, ...p, fired24h: Number(last?.n ?? 0), lastFired: last?.last ?? null });
  }
  return out;
}

export async function setPlaybook(q: Queryable, s: Scope, key: PlaybookKey, enabled: boolean, params: Record<string, number>, actor: { id: string | null; label: string }) {
  const allowed = Object.keys(PLAYBOOKS[key].params);
  const clean = Object.fromEntries(Object.entries(params).filter(([k, v]) => allowed.includes(k) && Number.isFinite(v)));
  if (key === 'hold_high_risk' && clean.threshold !== undefined) clean.threshold = Math.min(0.99, Math.max(0.5, clean.threshold));
  await q.query(
    `INSERT INTO ai_playbooks (tenant_id, livemode, key, enabled, params, updated_by) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (tenant_id, livemode, key) DO UPDATE SET enabled=$4, params=$5, updated_by=$6, updated_at=NOW()`,
    [s.id, s.livemode, key, enabled, JSON.stringify(clean), actor.label],
  );
  await audit(q, actor, 'noosai.playbook.updated', { tenantId: s.id, target: key, detail: { enabled, params: clean, livemode: s.livemode } });
}

async function fired(q: Queryable, s: Scope, key: PlaybookKey, target: string, detail: Record<string, unknown>) {
  await q.query(`INSERT INTO ai_playbook_runs (id, tenant_id, livemode, key, target, detail) VALUES ($1,$2,$3,$4,$5,$6)`, [
    uuid(),
    s.id,
    s.livemode,
    key,
    target,
    JSON.stringify(detail),
  ]);
  publish(s, 'playbook.fired', { key, target, ...detail });
  await audit(q, SYSTEM, `noosai.playbook.${key}`, { tenantId: s.id, target, detail: { ...detail, livemode: s.livemode } });
}

export async function recentRuns(q: Queryable, s: Scope) {
  return q.query(
    `SELECT key, target, detail, created_at FROM ai_playbook_runs WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 50`,
    [s.id, s.livemode],
  );
}

/* ------------------------------------------------------------ triggers */

/** hold_high_risk: returns a hold reason when the champion's risk is high. */
export async function riskHold(q: Queryable, s: Scope, sessionId: string, orderRef: string) {
  const pb = await playbook(q, s, 'hold_high_risk');
  if (!pb.enabled) return null;
  const [row] = await q.query<{ scores: { champion?: { p: number; version: string; baseline?: boolean; top?: Array<{ feature: string }> } } }>(
    `SELECT scores FROM tx_features WHERE session_id=$1`,
    [sessionId],
  );
  const c = row?.scores?.champion;
  // The NoosAI baseline (Lab-trained) only advises: it scores and explains,
  // but only a business's own approved champion may hold payments.
  if (!c || c.baseline || c.p < pb.params.threshold) return null;
  const why = (c.top ?? []).map((t) => t.feature).join(', ');
  await fired(q, s, 'hold_high_risk', orderRef, { p: Math.round(c.p * 1000) / 1000, version: c.version, sessionId });
  return `noosai:txn risk ${c.p.toFixed(2)} ≥ ${pb.params.threshold} (${c.version}${why ? `; ${why}` : ''}) — human review required`;
}

/** waive_low_risk_challenge: during a BIN flood, real customers on the same BIN
    are challenged too. If the challenge came only from BIN velocity, the
    customer signed with their own device, and the champion model scores the
    payment as low risk, the hold is waived. Device and watch-list challenges
    are never waived, and nothing is waived without a champion model. */
export async function waiveChallenge(
  q: Queryable,
  s: Scope,
  sessionId: string,
  orderRef: string,
  pulseReasons: string[],
  stepUp: { passkey: boolean; returningCard: boolean } = { passkey: false, returningCard: false },
) {
  if (!pulseReasons.length || !pulseReasons.every((r) => r.startsWith('BIN '))) return null;
  // The challenge asks for step-up; a NoosID passkey approval is that step-up, and so is a
  // card this customer already paid with from this same device. Device-level velocity
  // (a device cycling cards) is never waived.
  const [row] = await q.query<{ scores: { champion?: { p: number; version: string; baseline?: boolean } } }>(`SELECT scores FROM tx_features WHERE session_id=$1`, [sessionId]);
  // Advisory baseline scores neither hold nor waive anything.
  const c = row?.scores?.champion?.baseline ? undefined : row?.scores?.champion;
  const riskOk = !c || c.p < 0.5;
  if (riskOk && (stepUp.passkey || stepUp.returningCard)) {
    return stepUp.passkey ? 'pulse:CHALLENGE satisfied — approved with a NoosID passkey' : 'pulse:CHALLENGE satisfied — returning card on this customer’s own device';
  }
  const pb = await playbook(q, s, 'waive_low_risk_challenge');
  if (!pb.enabled) return null;
  if (!c || c.p > pb.params.maxRisk) return null;
  await fired(q, s, 'waive_low_risk_challenge', orderRef, { p: Math.round(c.p * 1000) / 1000, version: c.version, sessionId });
  return `pulse:CHALLENGE waived — low risk ${c.p.toFixed(2)} ≤ ${pb.params.maxRisk} (${c.version})`;
}

/** After a payment outcome: issuer-reported lost/stolen → block; repeated declines → watch. */
export async function onPaymentOutcome(
  q: Queryable,
  s: Scope,
  e: { outcome: string; declineCode?: string | null; fingerprint?: string | null; orderRef?: string | null },
) {
  if (e.outcome !== 'declined' || !e.fingerprint) return { stolen: false };
  let stolen = false;
  if (e.declineCode && /^(41|43)\b/.test(e.declineCode)) {
    stolen = true;
    const pb = await playbook(q, s, 'stolen_card_block');
    if (pb.enabled) {
      const rows = await q.query<{ bin: string; last4: string }>(
        `UPDATE cards SET status='BLOCKED', status_reason='Issuer reported lost/stolen (code ' || $4 || ')'
         WHERE tenant_id=$1 AND livemode=$2 AND fingerprint=$3 AND status <> 'BLOCKED' RETURNING bin, last4`,
        [s.id, s.livemode, e.fingerprint, e.declineCode.slice(0, 2)],
      );
      if (rows.length) {
        publish(s, 'card.status', { bin: rows[0].bin, last4: rows[0].last4, status: 'BLOCKED', by: 'playbook' });
        await fired(q, s, 'stolen_card_block', `${rows[0].bin}••${rows[0].last4}`, { code: e.declineCode, orderRef: e.orderRef ?? null });
      }
    }
  }
  const watch = await playbook(q, s, 'decline_watch');
  if (watch.enabled) {
    const [r] = await q.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM payment_events WHERE tenant_id=$1 AND livemode=$2 AND card_fingerprint=$3 AND outcome='declined'
       AND created_at > NOW() - ($4 || ' minutes')::interval`,
      [s.id, s.livemode, e.fingerprint, String(watch.params.windowMinutes)],
    );
    if (Number(r.n) >= watch.params.declines) {
      const rows = await q.query<{ bin: string; last4: string }>(
        `UPDATE cards SET status='WATCH', status_reason=$4 WHERE tenant_id=$1 AND livemode=$2 AND fingerprint=$3 AND status='OK' RETURNING bin, last4`,
        [s.id, s.livemode, e.fingerprint, `${r.n} declines in ${watch.params.windowMinutes} min`],
      );
      if (rows.length) await fired(q, s, 'decline_watch', `${rows[0].bin}••${rows[0].last4}`, { declines: Number(r.n) });
    }
  }
  return { stolen };
}

/** After a NoosPulse BLOCK: a device that keeps getting blocked is blocked for hours. */
export async function onPulseBlock(q: Queryable, s: Scope, deviceRef: string) {
  const pb = await playbook(q, s, 'device_auto_block');
  if (!pb.enabled) return;
  const [r] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM pulse_attempts WHERE tenant_id=$1 AND livemode=$2 AND device_ref=$3 AND verdict='BLOCK'
     AND created_at > NOW() - ($4 || ' minutes')::interval`,
    [s.id, s.livemode, deviceRef, String(pb.params.windowMinutes)],
  );
  if (Number(r.n) < pb.params.pulseBlocks) return;
  const rows = await q.query(
    `INSERT INTO blocked_devices (id, tenant_id, livemode, device_ref, reason, created_by, expires_at)
     VALUES ($1,$2,$3,$4,$5,'playbook:device_auto_block', NOW() + ($6 || ' hours')::interval)
     ON CONFLICT (tenant_id, livemode, device_ref) DO NOTHING RETURNING id`,
    [uuid(), s.id, s.livemode, deviceRef, `${r.n} NoosPulse blocks in ${pb.params.windowMinutes} min`, String(pb.params.hours)],
  );
  if (rows.length) await fired(q, s, 'device_auto_block', deviceRef, { pulseBlocks: Number(r.n), hours: pb.params.hours });
}
