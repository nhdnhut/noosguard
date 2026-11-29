import { sandboxCreate, sandboxDecide } from './sandbox';
import type { Queryable } from '../db';
import { canonicalString, type CanonicalAction } from '../lib/canonical';
import { jwkThumbprint, normaliseJwk, randomToken, uuid, verifyP256, type P256Jwk } from '../lib/crypto';
import { badRequest, conflict, notFound } from '../lib/http';
import { audit, type Actor } from './audit';
import { activePolicies, policyHoldReasons } from './policy';
import { pulseCheck, type PulseConfig } from './pulse';
import { enqueueWebhook } from './webhooks';
import { publish } from '../lib/bus';
import { recordCard, type CardInfo } from './cards';
import { computeFeatures } from './ml/features';
import { addLabel, recordFeatures } from './ml/registry';
import { riskHold, waiveChallenge } from './ml/playbooks';
import { getProtection, listMatch, protectionHolds } from './protection';

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  pulse_config: Partial<PulseConfig> | null;
  /** Test (false) or Live (true) mode — set by the API key or console toggle. */
  livemode: boolean;
}

const SESSION_TTL_MS = 10 * 60 * 1000;

export interface SessionRow {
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
    approvalMethod: (s as SessionRow & { approval_method?: string | null }).approval_method ?? null,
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

type HoldNotifier = (e: { tenantId: string; livemode: boolean; sessionId: string; orderRef: string; amountCents: number; currency: string; reasons: string[] }) => void;
let holdNotifier: HoldNotifier | null = null;
/** Called (fire-and-forget) whenever a payment is held for review. */
export function setHoldNotifier(fn: HoldNotifier) {
  holdNotifier = fn;
}

export interface CreateInput {
  orderRef: string;
  paymentRef?: string;
  amountCents: number;
  currency: string;
  customerRef: string;
  merchantLabel?: string;
  deviceRef?: string;
  card?: { bin: string; last4: string; fingerprint: string };
  /** Optional: only the domain is kept (for allow/block lists). */
  customerEmail?: string;
  shopperCountry?: string;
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

  const emailDomain = input.customerEmail?.split('@')[1]?.toLowerCase() ?? null;
  // Where the shopper is: the device's last location seen by noosguard.js (6 h), else what the merchant sent.
  let geo: { country: string | null; city: string | null; lat: number | null; lon: number | null } | null = null;
  if (input.deviceRef) {
    const [g] = await q.query<{ country: string | null; city: string | null; lat: number | null; lon: number | null }>(
      `SELECT country, city, lat, lon FROM device_geo WHERE tenant_id=$1 AND livemode=$2 AND device_ref=$3 AND seen_at > NOW() - interval '6 hours'`,
      [tenant.id, tenant.livemode, input.deviceRef],
    );
    if (g) geo = g;
  }
  if (!geo && input.shopperCountry) geo = { country: input.shopperCountry.toUpperCase(), city: null, lat: null, lon: null };
  const lists = await listMatch(q, tenant, { customerRef: input.customerRef, emailDomain, bin: input.card?.bin, cardCountry: card?.country });
  const listBlock = lists.block
    ? `list:blocked ${lists.block.kind} ${lists.block.value}`
    : sandboxCreate(tenant.livemode, input.customerRef);
  const blocked = pulse?.verdict === 'BLOCK' || Boolean(listBlock);
  // Point-in-time features for NoosAI (before this session exists).
  const features = await computeFeatures(q, tenant, {
    customerRef: input.customerRef,
    deviceRef: input.deviceRef,
    amountCents: input.amountCents,
    card: input.card ? { bin: input.card.bin, fingerprint: input.card.fingerprint } : undefined,
    cardFirstSeen: card?.firstSeen,
    pulseVerdict: pulse?.verdict ?? null,
    geo,
    cardCountry: card?.country ?? null,
  });
  const id = uuid();
  const [row] = await q.query<SessionRow>(
    `INSERT INTO tx_sessions (id, tenant_id, order_ref, payment_ref, amount_cents, currency, customer_ref,
       merchant_label, nonce, expires_at, status, verdict, reasons, pulse_verdict, card_bin, card_last4, decided_at,
       livemode, card_brand, card_issuer, pulse_reasons)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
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
      JSON.stringify(
        blocked ? [...(listBlock ? [listBlock] : []), ...(pulse?.verdict === 'BLOCK' ? pulse.reasons.map((r) => `pulse:${r}`) : [])] : [],
      ),
      pulse?.verdict ?? null,
      input.card?.bin ?? null,
      input.card?.last4 ?? null,
      blocked ? new Date() : null,
      tenant.livemode,
      card?.brand ?? null,
      card?.issuer ?? null,
      JSON.stringify(pulse?.reasons ?? []),
    ],
  );
  // Returning card on a returning device: this customer already paid successfully with this
  // card from this device (before now). Used to satisfy a BIN-velocity step-up.
  if (input.card && input.deviceRef) {
    const [prev] = await q.query(
      `SELECT 1 FROM payment_events WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND device_ref=$4
         AND card_fingerprint=$5 AND outcome='approved' LIMIT 1`,
      [tenant.id, tenant.livemode, input.customerRef, input.deviceRef, input.card.fingerprint],
    );
    if (prev) await q.query(`UPDATE tx_sessions SET returning_card=TRUE WHERE id=$1`, [id]);
  }
  if (emailDomain || card?.country || geo) {
    await q.query(
      `UPDATE tx_sessions SET customer_email_domain=$2, card_country=$3, geo_country=$4, geo_city=$5, geo_lat=$6, geo_lon=$7 WHERE id=$1`,
      [id, emailDomain, card?.country ?? null, geo?.country ?? null, geo?.city ?? null, geo?.lat ?? null, geo?.lon ?? null],
    );
  }
  const scores = await recordFeatures(q, tenant, id, features);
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
    risk: scores.champion ? { score: Math.round(scores.champion.p * 1000) / 1000, model: scores.champion.version } : null,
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

export function sessionCanonical(s: SessionRow, tenant: Tenant, action: CanonicalAction) {
  return canonicalString(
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
    action,
  );
}

/** Shared verdict logic once the customer's authenticator has been verified. */
async function verdictFor(
  q: Queryable,
  tenant: Tenant,
  s: SessionRow,
  action: CanonicalAction,
  authenticatorSince: Date,
  okReason: string,
  denyReason: string,
): Promise<{ verdict: 'ALLOW' | 'HOLD' | 'DENY'; reasons: string[] }> {
  if (action === 'deny') return { verdict: 'DENY', reasons: [denyReason] };
  const row = s as SessionRow & { customer_email_domain?: string | null; card_country?: string | null };
  const lists = await listMatch(q, tenant, {
    customerRef: s.customer_ref,
    emailDomain: row.customer_email_domain,
    bin: s.card_bin,
    cardCountry: row.card_country,
  });
  if (lists.block) return { verdict: 'DENY', reasons: [`list:blocked ${lists.block.kind} ${lists.block.value}`] };
  const sandbox = sandboxDecide(tenant.livemode, s.customer_ref, Number(s.amount_cents));
  if (sandbox.hold) return { verdict: 'HOLD', reasons: [sandbox.hold] };
  if (sandbox.allow) return { verdict: 'ALLOW', reasons: [okReason, sandbox.allow] };
  const holds = policyHoldReasons(await activePolicies(q, tenant.id, tenant.livemode), {
    amountCents: Number(s.amount_cents),
    deviceEnrolledAt: authenticatorSince,
  });
  const notes: string[] = [];
  if (lists.allow) notes.push(`list:allowed ${lists.allow.kind} ${lists.allow.value}`);
  else holds.push(...protectionHolds(await getProtection(q, tenant), { amountCents: Number(s.amount_cents), deviceEnrolledAt: authenticatorSince }));
  if (s.pulse_verdict === 'CHALLENGE') {
    const waived = await waiveChallenge(q, tenant, s.id, s.order_ref, (s as SessionRow & { pulse_reasons?: string[] }).pulse_reasons ?? [], {
      passkey: okReason.includes('passkey'),
      returningCard: Boolean((s as SessionRow & { returning_card?: boolean }).returning_card),
    });
    if (waived) notes.push(waived);
    else holds.push('pulse:CHALLENGE (velocity) — human review required');
  }
  const risk = lists.allow ? null : await riskHold(q, tenant, s.id, s.order_ref);
  if (risk) holds.push(risk);
  return holds.length ? { verdict: 'HOLD', reasons: holds } : { verdict: 'ALLOW', reasons: [okReason, ...notes] };
}

async function recordDecision(
  q: Queryable,
  tenant: Tenant,
  s: SessionRow,
  input: { action: CanonicalAction; verdict: 'ALLOW' | 'HOLD' | 'DENY'; reasons: string[]; deviceId: string | null; method: string; noosidUserId?: string | null },
) {
  const [row] = await q.query<SessionRow>(
    `UPDATE tx_sessions SET status='DECIDED', action=$3, verdict=$4, reasons=$5, device_id=$6, decided_at=NOW(),
       review_status = CASE WHEN $4 = 'HOLD' THEN 'PENDING' ELSE NULL END, approval_method=$7, noosid_user_id=$8
     WHERE id=$1 AND tenant_id=$2 RETURNING *`,
    [s.id, tenant.id, input.action, input.verdict, JSON.stringify(input.reasons), input.deviceId, input.method, input.noosidUserId ?? null],
  );
  publish(tenant, 'session.decided', {
    id: s.id,
    orderRef: s.order_ref,
    verdict: input.verdict,
    reasons: input.reasons,
    amountCents: Number(s.amount_cents),
    method: input.method,
  });
  if (input.verdict === 'HOLD') {
    holdNotifier?.({ tenantId: tenant.id, livemode: tenant.livemode, sessionId: s.id, orderRef: s.order_ref, amountCents: Number(s.amount_cents), currency: s.currency, reasons: input.reasons });
    await enqueueWebhook(q, tenant, 'session.held', {
      sessionId: s.id,
      orderRef: s.order_ref,
      paymentRef: s.payment_ref,
      reasons: input.reasons,
    });
  }
  return publicSession(row, tenant);
}

export async function decide(
  q: Queryable,
  tenant: Tenant,
  input: { sessionId: string; action: CanonicalAction; signature: string },
) {
  const s = await loadSession(q, tenant, input.sessionId, true);
  if (s.status !== 'CREATED') {
    throw conflict(`Session already ${s.status.toLowerCase()} with verdict ${s.verdict}.`, { verdict: s.verdict });
  }

  // Customers who linked NoosID approve with a passkey only; a browser key
  // (which a merchant integration could re-bind) must not bypass that.
  const [linked] = await q.query(
    `SELECT 1 FROM noosid_links WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE'`,
    [tenant.id, tenant.livemode, s.customer_ref],
  );
  if (linked) {
    throw conflict('This customer approves payments with a NoosID passkey; browser device-key decisions are not accepted.', {
      code: 'noosid_required',
    });
  }

  let out: { verdict: 'ALLOW' | 'HOLD' | 'DENY'; reasons: string[] };
  const device = await activeDevice(q, tenant, s.customer_ref);
  const message = sessionCanonical(s, tenant, input.action);

  if (new Date(s.expires_at).getTime() < Date.now()) {
    out = { verdict: 'DENY', reasons: ['session_expired'] };
  } else if (!device) {
    out = { verdict: 'DENY', reasons: ['no_enrolled_device'] };
  } else if (!verifyP256(device.public_jwk, message, input.signature)) {
    out = { verdict: 'DENY', reasons: ['signature_invalid'] };
  } else {
    out = await verdictFor(q, tenant, s, input.action, new Date(device.enrolled_at), 'signature_valid', 'customer_denied_on_device');
  }

  // A device bound right after another one was unlinked is the signature of an
  // account takeover: hold the first payments for a human for 24 hours.
  if (device && out.verdict === 'ALLOW') {
    const [swap] = await q.query(
      `SELECT 1 FROM devices WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='UNLINKED'
         AND unlinked_at > NOW() - interval '24 hours' AND unlinked_at <= $4`,
      [tenant.id, tenant.livemode, s.customer_ref, device.enrolled_at],
    );
    if (swap) out = { verdict: 'HOLD', reasons: ['device:replaced within 24 h — human review required'] };
  }
  if (device && out.reasons[0] !== 'signature_invalid') {
    await q.query(`UPDATE devices SET last_signed_at=NOW() WHERE id=$1`, [device.id]);
  }
  if (out.reasons[0] === 'customer_denied_on_device') await addLabel(q, tenant, s.id, 'customer', 'fraud');
  // A browser-key decision supersedes any NoosID app approval still pending.
  await q.query(`UPDATE noosid_approvals SET status='EXPIRED', decided_at=NOW() WHERE session_id=$1 AND status='PENDING'`, [s.id]);
  return recordDecision(q, tenant, s, { action: input.action, ...out, deviceId: device?.id ?? null, method: 'device_key' });
}

/** Decision signed with a NoosID passkey (WebAuthn). The caller has verified
    the assertion against the canonical challenge for this exact action. */
export async function decideWithPasskey(
  q: Queryable,
  tenant: Tenant,
  input: { sessionId: string; action: CanonicalAction; userId: string; credentialSince: Date },
) {
  const s = await loadSession(q, tenant, input.sessionId, true);
  if (s.status !== 'CREATED') {
    throw conflict(`Session already ${s.status.toLowerCase()} with verdict ${s.verdict}.`, { verdict: s.verdict });
  }
  const out =
    new Date(s.expires_at).getTime() < Date.now()
      ? { verdict: 'DENY' as const, reasons: ['session_expired'] }
      : await verdictFor(q, tenant, s, input.action, input.credentialSince, 'passkey_verified', 'customer_denied_in_noosid_app');
  if (input.action === 'deny') await addLabel(q, tenant, s.id, 'customer', 'fraud');
  return recordDecision(q, tenant, s, {
    action: input.action,
    ...out,
    deviceId: null,
    method: 'passkey',
    noosidUserId: input.userId,
  });
}

export async function loadSessionRow(q: Queryable, tenant: Tenant, id: string) {
  return loadSession(q, tenant, id);
}

/* --------------------------------------------------- merchantDecision ----- */

export async function merchantDecision(
  q: Queryable,
  tenant: Tenant,
  input: { sessionId: string; decision: 'release' | 'reject'; note?: string },
  actor: Actor,
  opts: { label?: boolean } = {},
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
  // Automatic decisions (merchant's timer) are not human evidence: no training label.
  if (opts.label !== false) await addLabel(q, tenant, s.id, 'review', input.decision === 'release' ? 'legit' : 'fraud', actor.label);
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


