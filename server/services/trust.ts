import type { Queryable } from '../db';
import { canonicalString, type CanonicalAction } from '../lib/canonical';
import { jwkThumbprint, normaliseJwk, randomToken, uuid, verifyP256, type P256Jwk } from '../lib/crypto';
import { badRequest, conflict, forbidden, notFound } from '../lib/http';
import { audit, type Actor } from './audit';
import { activePolicies, policyHoldReasons } from './policy';
import { pulseCheck, type PulseConfig } from './pulse';
import { enqueueWebhook } from './webhooks';
import { publish } from '../lib/bus';
import { recordCard, type CardInfo } from './cards';

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  pulse_config: Partial<PulseConfig> | null;
  /** Test (false) or Live (true) mode — set by the API key or console toggle. */
  livemode: boolean;
}

const SESSION_TTL_MS = 10 * 60 * 1000;

interface SessionRow {
  id: string;
  tenant_id: string;
  order_ref: string;
  payment_ref: string | null;
  amount_cents: string;
  currency: string;
  customer_ref: string;
  merchant_label: string;
  nonce: string;
  expires_at: Date;
  status: string;
  action: string | null;
  verdict: string | null;
  reasons: string[];
  pulse_verdict: string | null;
  device_id: string | null;
  card_bin: string | null;
  card_last4: string | null;
  created_at: Date;
  decided_at: Date | null;
  review_status: string | null;
  reviewed_at: Date | null;
  review_note: string | null;
}

async function activeDevice(q: Queryable, tenant: Tenant, customerRef: string) {
  const [row] = await q.query<{ id: string; thumbprint: string; public_jwk: P256Jwk; enrolled_at: Date }>(
    `SELECT id, thumbprint, public_jwk, enrolled_at FROM devices
     WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE'`,
    [tenant.id, tenant.livemode, customerRef],
  );
  return row ?? null;
}

export function publicSession(s: SessionRow, tenant: Tenant) {
  const input = {
    tenant: tenant.slug,
    session: s.id,
    order: s.order_ref,
    amountCents: s.amount_cents,
    currency: s.currency,
    customer: s.customer_ref,
    nonce: s.nonce,
    expiresAt: s.expires_at,
  };
  return {
    id: s.id,
    orderRef: s.order_ref,
    paymentRef: s.payment_ref,
    amountCents: Number(s.amount_cents),
    currency: s.currency,
    customerRef: s.customer_ref,
    merchantLabel: s.merchant_label,
    status: s.status,
    action: s.action,
    verdict: s.verdict,
    reasons: s.reasons,
    pulseVerdict: s.pulse_verdict,
    review: s.review_status ? { status: s.review_status, at: s.reviewed_at, note: s.review_note } : null,
    expiresAt: new Date(s.expires_at).toISOString(),
    createdAt: new Date(s.created_at).toISOString(),
    decidedAt: s.decided_at ? new Date(s.decided_at).toISOString() : null,
    canonical: {
      approve: canonicalString(input, 'approve'),
      deny: canonicalString(input, 'deny'),
    },
  };
}

async function loadSession(q: Queryable, tenant: Tenant, id: string, lock = false) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Session not found.');
  const [s] = await q.query<SessionRow>(
    `SELECT * FROM tx_sessions WHERE id=$1 AND tenant_id=$2 AND livemode=$3 ${lock ? 'FOR UPDATE' : ''}`,
    [id, tenant.id, tenant.livemode],
  );
  if (!s) throw notFound('Session not found.');
  return s;
}

/* -------------------------------------------------------------- create ---- */

export interface CreateInput {
  orderRef: string;
  paymentRef?: string;
  amountCents: number;
  currency: string;
  customerRef: string;
  merchantLabel?: string;
  deviceRef?: string;
  card?: { bin: string; last4: string; fingerprint: string };
}

export async function createSession(q: Queryable, tenant: Tenant, input: CreateInput) {
  let card: CardInfo | null = null;
  if (input.card) {
    card = await recordCard(q, tenant, {
      bin: input.card.bin,
      last4: input.card.last4,
      fingerprint: input.card.fingerprint,
      customerRef: input.customerRef,
    });
  }
  let pulse: Awaited<ReturnType<typeof pulseCheck>> | null = null;
  if (input.card && input.deviceRef) {
    pulse = await pulseCheck(q, tenant, {
      cardBin: input.card.bin,
      cardFingerprint: input.card.fingerprint,
      deviceRef: input.deviceRef,
      cardStatus: card?.status,
    });
  }

  const blocked = pulse?.verdict === 'BLOCK';
  const id = uuid();
  const [row] = await q.query<SessionRow>(
    `INSERT INTO tx_sessions (id, tenant_id, order_ref, payment_ref, amount_cents, currency, customer_ref,
       merchant_label, nonce, expires_at, status, verdict, reasons, pulse_verdict, card_bin, card_last4, decided_at,
       livemode, card_brand, card_issuer)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING *`,
    [
      id,
      tenant.id,
      input.orderRef,
      input.paymentRef ?? null,
      input.amountCents,
      input.currency.toUpperCase(),
      input.customerRef,
      input.merchantLabel ?? tenant.name,
      randomToken(18),
      new Date(Date.now() + SESSION_TTL_MS),
      blocked ? 'DECIDED' : 'CREATED',
      blocked ? 'DENY' : null,
      JSON.stringify(blocked ? pulse!.reasons.map((r) => `pulse:${r}`) : []),
      pulse?.verdict ?? null,
      input.card?.bin ?? null,
      input.card?.last4 ?? null,
      blocked ? new Date() : null,
      tenant.livemode,
      card?.brand ?? null,
      card?.issuer ?? null,
    ],
  );
  publish(tenant, blocked ? 'session.blocked' : 'session.created', {
    id,
    orderRef: input.orderRef,
    amountCents: input.amountCents,
    verdict: blocked ? 'DENY' : null,
  });

  const device = await activeDevice(q, tenant, input.customerRef);
  return {
    session: publicSession(row, tenant),
    device: device ? { enrolled: true, thumbprint: device.thumbprint, enrolledAt: device.enrolled_at } : { enrolled: false },
    pulse: pulse ? { verdict: pulse.verdict, reasons: pulse.reasons } : null,
  };
}

/* -------------------------------------------------------- enroll/unlink --- */

export async function enrollDevice(
  q: Queryable,
  tenant: Tenant,
  input: { customerRef: string; publicJwk: unknown; userAgent?: string },
) {
  let jwk: P256Jwk;
  try {
    jwk = normaliseJwk(input.publicJwk);
  } catch (err) {
    throw badRequest(err instanceof Error ? err.message : 'Invalid public key.');
  }
  const thumbprint = jwkThumbprint(jwk);
  const existing = await activeDevice(q, tenant, input.customerRef);
  if (existing) {
    if (existing.thumbprint === thumbprint) {
      return { deviceId: existing.id, thumbprint, enrolledAt: existing.enrolled_at, alreadyEnrolled: true };
    }
    throw conflict('Another device key is already active for this account. Unlink it before enrolling a new one.', {
      activeThumbprint: existing.thumbprint,
    });
  }
  const id = uuid();
  const [row] = await q.query<{ enrolled_at: Date }>(
    `INSERT INTO devices (id, tenant_id, customer_ref, public_jwk, thumbprint, user_agent, livemode)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING enrolled_at`,
    [id, tenant.id, input.customerRef, JSON.stringify(jwk), thumbprint, input.userAgent?.slice(0, 300) ?? null, tenant.livemode],
  );
  publish(tenant, 'device.enrolled', { customerRef: input.customerRef, thumbprint });
  await audit(q, { id: null, label: `tenant:${tenant.slug}` }, 'noosid.device.enrolled', {
    tenantId: tenant.id,
    target: input.customerRef,
    detail: { thumbprint },
  });
  return { deviceId: id, thumbprint, enrolledAt: row.enrolled_at, alreadyEnrolled: false };
}

export async function unlinkDevice(q: Queryable, tenant: Tenant, input: { customerRef: string }, actor: Actor) {
  const rows = await q.query<{ id: string; thumbprint: string }>(
    `UPDATE devices SET status='UNLINKED', unlinked_at=NOW()
     WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE' RETURNING id, thumbprint`,
    [tenant.id, tenant.livemode, input.customerRef],
  );
  if (rows.length === 0) throw notFound('No active device for this customer.');
  await audit(q, actor, 'noosid.device.unlinked', {
    tenantId: tenant.id,
    target: input.customerRef,
    detail: { thumbprint: rows[0].thumbprint },
  });
  return { unlinked: true, thumbprint: rows[0].thumbprint };
}

/* --------------------------------------------------------------- decide --- */

export async function decide(
  q: Queryable,
  tenant: Tenant,
  input: { sessionId: string; action: CanonicalAction; signature: string },
) {
  const s = await loadSession(q, tenant, input.sessionId, true);
  if (s.status !== 'CREATED') {
    throw conflict(`Session already ${s.status.toLowerCase()} with verdict ${s.verdict}.`, { verdict: s.verdict });
  }

  const reasons: string[] = [];
  let verdict: 'ALLOW' | 'HOLD' | 'DENY';
  const device = await activeDevice(q, tenant, s.customer_ref);
  const message = canonicalString(
    {
      tenant: tenant.slug,
      session: s.id,
      order: s.order_ref,
      amountCents: s.amount_cents,
      currency: s.currency,
      customer: s.customer_ref,
      nonce: s.nonce,
      expiresAt: s.expires_at,
    },
    input.action,
  );

  if (new Date(s.expires_at).getTime() < Date.now()) {
    verdict = 'DENY';
    reasons.push('session_expired');
  } else if (!device) {
    verdict = 'DENY';
    reasons.push('no_enrolled_device');
  } else if (!verifyP256(device.public_jwk, message, input.signature)) {
    verdict = 'DENY';
    reasons.push('signature_invalid');
  } else if (input.action === 'deny') {
    verdict = 'DENY';
    reasons.push('customer_denied_on_device');
  } else {
    const holds = policyHoldReasons(await activePolicies(q, tenant.id, tenant.livemode), {
      amountCents: Number(s.amount_cents),
      deviceEnrolledAt: new Date(device.enrolled_at),
    });
    if (s.pulse_verdict === 'CHALLENGE') holds.push('pulse:CHALLENGE (BIN velocity) — human review required');
    verdict = holds.length ? 'HOLD' : 'ALLOW';
    reasons.push(...(holds.length ? holds : ['signature_valid']));
  }

  const [row] = await q.query<SessionRow>(
    `UPDATE tx_sessions SET status='DECIDED', action=$3, verdict=$4, reasons=$5, device_id=$6, decided_at=NOW(),
       review_status = CASE WHEN $4 = 'HOLD' THEN 'PENDING' ELSE NULL END
     WHERE id=$1 AND tenant_id=$2 RETURNING *`,
    [s.id, tenant.id, input.action, verdict, JSON.stringify(reasons), device?.id ?? null],
  );
  if (device && reasons[0] !== 'signature_invalid') {
    await q.query(`UPDATE devices SET last_signed_at=NOW() WHERE id=$1`, [device.id]);
  }
  publish(tenant, 'session.decided', { id: s.id, orderRef: s.order_ref, verdict, reasons, amountCents: Number(s.amount_cents) });
  if (verdict === 'HOLD') {
    await enqueueWebhook(q, tenant, 'session.held', {
      sessionId: s.id,
      orderRef: s.order_ref,
      paymentRef: s.payment_ref,
      reasons,
    });
  }
  return publicSession(row, tenant);
}

/* --------------------------------------------------- merchantDecision ----- */

export async function merchantDecision(
  q: Queryable,
  tenant: Tenant,
  input: { sessionId: string; decision: 'release' | 'reject'; note?: string },
  actor: Actor,
) {
  const s = await loadSession(q, tenant, input.sessionId, true);
  if (s.verdict !== 'HOLD' || s.review_status !== 'PENDING') {
    throw conflict('Only held sessions awaiting review can be released or rejected.', {
      verdict: s.verdict,
      review: s.review_status,
    });
  }
  const status = input.decision === 'release' ? 'RELEASED' : 'REJECTED';
  const [row] = await q.query<SessionRow>(
    `UPDATE tx_sessions SET review_status=$3, reviewed_by=$4, reviewed_at=NOW(), review_note=$5
     WHERE id=$1 AND tenant_id=$2 RETURNING *`,
    [s.id, tenant.id, status, actor.id, input.note ?? null],
  );
  publish(tenant, 'session.reviewed', { id: s.id, orderRef: s.order_ref, status });
  await enqueueWebhook(q, tenant, input.decision === 'release' ? 'session.released' : 'session.rejected', {
    sessionId: s.id,
    orderRef: s.order_ref,
    paymentRef: s.payment_ref,
    note: input.note ?? null,
    reviewedBy: actor.label,
  });
  await audit(q, actor, `hitl.session.${input.decision}`, {
    tenantId: tenant.id,
    target: s.id,
    detail: { orderRef: s.order_ref, note: input.note ?? null },
  });
  return publicSession(row, tenant);
}

export async function getSession(q: Queryable, tenant: Tenant, id: string) {
  return publicSession(await loadSession(q, tenant, id), tenant);
}

export function assertMerchantApprover(role: string, userTenant: string | null, tenantId: string) {
  if (role !== 'MERCHANT_APPROVER' || userTenant !== tenantId) {
    throw forbidden('Only the merchant approver of this tenant can release or reject held orders (maker-checker).');
  }
}
