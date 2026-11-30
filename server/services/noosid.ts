import crypto from 'node:crypto';
import { qrDataUrl } from '../lib/qr';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { Queryable } from '../db';
import { env, webauthn } from '../env';
import type { CanonicalAction } from '../lib/canonical';
import { randomToken, sha256Hex, uuid } from '../lib/crypto';
import { ApiError, badRequest, conflict, forbidden, notFound, unauthorized } from '../lib/http';
import { publish } from '../lib/bus';
import { audit } from './audit';
import { decideWithPasskey, loadSessionRow, sessionCanonical, type Tenant } from './trust';

/* NoosID for people. One NoosID account per person, protected only by
   passkeys (phone, laptop, or hardware security key). Merchants link their
   customer accounts to it with a short code (QR). A payment for a linked
   customer waits for a passkey approval whose WebAuthn challenge is the hash of
   the canonical transaction text — what the person sees is what they sign. */

const CHALLENGE_TTL_MS = 5 * 60_000;
const APPROVAL_TTL_MS = 10 * 60_000;
const LINK_TTL_MS = 10 * 60_000;
const SESSION_DAYS = 30;
const RECOVERY_CODES = 10;

export type CredentialKind = 'platform' | 'security_key' | 'hybrid' | 'virtual';

interface CredentialRow {
  id: string;
  user_id: string;
  credential_id: string;
  public_key: string;
  counter: number;
  transports: string[];
  kind: CredentialKind;
  label: string;
  status: string;
  created_at: Date;
}

const b64u = (b: Uint8Array | Buffer) => Buffer.from(b).toString('base64url');

/** Challenge for a payment decision: SHA-256 of the canonical text, base64url. */
export function transactionChallenge(canonical: string) {
  return b64u(crypto.createHash('sha256').update(canonical, 'utf8').digest());
}

function kindOf(attachment: string | undefined, transports: string[], virtual: boolean): CredentialKind {
  if (virtual) return 'virtual';
  if (attachment === 'platform' || transports.includes('internal')) return 'platform';
  if (transports.includes('hybrid')) return 'hybrid';
  return 'security_key';
}

async function saveChallenge(q: Queryable, purpose: 'register' | 'login' | 'add', challenge: string, userId: string | null, data: object) {
  const id = uuid();
  await q.query(
    `INSERT INTO noosid_challenges (id, purpose, challenge, user_id, data, expires_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, purpose, challenge, userId, JSON.stringify(data), new Date(Date.now() + CHALLENGE_TTL_MS)],
  );
  return id;
}

async function takeChallenge(q: Queryable, id: string, purpose: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw badRequest('Unknown or expired challenge.');
  const [row] = await q.query<{ challenge: string; user_id: string | null; data: Record<string, string> }>(
    `UPDATE noosid_challenges SET used_at=NOW()
     WHERE id=$1 AND purpose=$2 AND used_at IS NULL AND expires_at > NOW() RETURNING challenge, user_id, data`,
    [id, purpose],
  );
  if (!row) throw badRequest('Unknown or expired challenge. Start again.');
  return row;
}

/* ---------------------------------------------------------- registration */

export const LAB_EMAIL_DOMAIN = 'sandbox.noosid.test';

/** Short public identifier; with a recovery code it restores access (no email needed). */
export function newHandle() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(8);
  return `nid-${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}`;
}

export async function beginRegistration(q: Queryable, input: { email?: string | null; displayName: string }, opts: { lab?: boolean } = {}) {
  const email = input.email?.trim().toLowerCase() || null;
  // Sandbox Lab shoppers live under a reserved domain nobody can register (E-12).
  if (email && !opts.lab && email.endsWith(`@${LAB_EMAIL_DOMAIN}`)) throw badRequest('This email domain is reserved for Sandbox Lab.');
  if (email) {
    const [exists] = await q.query(`SELECT 1 FROM noosid_users WHERE email=$1`, [email]);
    if (exists) throw conflict('This email already has a NoosID. Sign in with your passkey or use a recovery code.');
  }
  const handle = newHandle();
  const userHandle = crypto.randomBytes(32);
  const options = await generateRegistrationOptions({
    rpName: webauthn.rpName,
    rpID: webauthn.rpId,
    userName: email ?? handle,
    userDisplayName: input.displayName,
    userID: userHandle,
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    supportedAlgorithmIDs: [-7, -257],
  });
  const challengeId = await saveChallenge(q, 'register', options.challenge, null, {
    email,
    handle,
    displayName: input.displayName,
    userHandle: b64u(userHandle),
  });
  return { challengeId, options };
}

async function verifyNewCredential(expectedChallenge: string, response: RegistrationResponseJSON) {
  let v;
  try {
    v = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: webauthn.origins,
      expectedRPID: webauthn.rpId,
      requireUserVerification: true,
    });
  } catch (err) {
    throw badRequest(`Passkey could not be verified: ${err instanceof Error ? err.message : 'invalid response'}`);
  }
  if (!v.verified || !v.registrationInfo) throw badRequest('Passkey could not be verified.');
  return v.registrationInfo;
}

async function insertCredential(
  q: Queryable,
  userId: string,
  info: Awaited<ReturnType<typeof verifyNewCredential>>,
  response: RegistrationResponseJSON,
  label: string | undefined,
  virtual: boolean,
) {
  const transports = response.response.transports ?? [];
  const kind = kindOf(response.authenticatorAttachment, transports, virtual);
  const [dupe] = await q.query(`SELECT 1 FROM noosid_credentials WHERE credential_id=$1`, [info.credential.id]);
  if (dupe) throw conflict('This passkey is already registered.');
  const id = uuid();
  const fallback = { platform: 'This device', security_key: 'Security key', hybrid: 'Phone (QR)', virtual: 'Virtual phone (sandbox)' }[kind];
  await q.query(
    `INSERT INTO noosid_credentials (id, user_id, credential_id, public_key, counter, transports, device_type, backed_up, kind, aaguid, label)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      id,
      userId,
      info.credential.id,
      b64u(info.credential.publicKey),
      info.credential.counter,
      JSON.stringify(transports),
      info.credentialDeviceType,
      info.credentialBackedUp,
      kind,
      info.aaguid,
      (label?.trim() || fallback).slice(0, 60),
    ],
  );
  return { id, kind };
}

function newRecoveryCodes() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: RECOVERY_CODES }, () => {
    const bytes = crypto.randomBytes(8);
    const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    return `${chars.slice(0, 4)}-${chars.slice(4)}`;
  });
}

async function storeRecoveryCodes(q: Queryable, userId: string) {
  await q.query(`DELETE FROM noosid_recovery_codes WHERE user_id=$1`, [userId]);
  const codes = newRecoveryCodes();
  for (const code of codes) {
    await q.query(`INSERT INTO noosid_recovery_codes (id, user_id, code_hash) VALUES ($1,$2,$3)`, [uuid(), userId, sha256Hex(code)]);
  }
  return codes;
}

export async function finishRegistration(
  q: Queryable,
  input: { challengeId: string; response: RegistrationResponseJSON; label?: string; virtual?: boolean },
) {
  const ch = await takeChallenge(q, input.challengeId, 'register');
  const info = await verifyNewCredential(ch.challenge, input.response);
  if (ch.data.email) {
    const [exists] = await q.query(`SELECT 1 FROM noosid_users WHERE email=$1`, [ch.data.email]);
    if (exists) throw conflict('This email already has a NoosID.');
  }
  const userId = uuid();
  const handle = (ch.data.handle as string | undefined) ?? newHandle();
  await q.query(`INSERT INTO noosid_users (id, email, display_name, webauthn_user_id, handle) VALUES ($1,$2,$3,$4,$5)`, [
    userId,
    ch.data.email ?? null,
    ch.data.displayName,
    ch.data.userHandle,
    handle,
  ]);
  const cred = await insertCredential(q, userId, info, input.response, input.label, Boolean(input.virtual));
  const recoveryCodes = await storeRecoveryCodes(q, userId);
  await audit(q, { id: null, label: `noosid:${handle}` }, 'noosid.account.created', { target: userId, detail: { kind: cred.kind } });
  return { userId, recoveryCodes, handle };
}

/* ---------------------------------------------------------------- login */

export async function beginLogin(q: Queryable) {
  const options = await generateAuthenticationOptions({ rpID: webauthn.rpId, userVerification: 'required', allowCredentials: [] });
  const challengeId = await saveChallenge(q, 'login', options.challenge, null, {});
  return { challengeId, options };
}

async function verifyAssertion(
  q: Queryable,
  expectedChallenge: string,
  response: AuthenticationResponseJSON,
  userId?: string,
): Promise<CredentialRow> {
  const [cred] = await q.query<CredentialRow>(
    `SELECT c.* FROM noosid_credentials c JOIN noosid_users u ON u.id = c.user_id
     WHERE c.credential_id=$1 AND c.status='ACTIVE' AND u.status='ACTIVE'`,
    [response.id],
  );
  if (!cred || (userId && cred.user_id !== userId)) throw unauthorized('This passkey is not registered to an active NoosID.');
  let v;
  try {
    v = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: webauthn.origins,
      expectedRPID: webauthn.rpId,
      requireUserVerification: true,
      credential: {
        id: cred.credential_id,
        publicKey: Buffer.from(cred.public_key, 'base64url'),
        counter: cred.counter,
        transports: cred.transports as never,
      },
    });
  } catch (err) {
    throw unauthorized(`Passkey check failed: ${err instanceof Error ? err.message : 'invalid assertion'}`);
  }
  if (!v.verified) throw unauthorized('Passkey check failed.');
  await q.query(`UPDATE noosid_credentials SET counter=$2, last_used_at=NOW() WHERE id=$1`, [cred.id, v.authenticationInfo.newCounter]);
  await q.query(`UPDATE noosid_users SET last_seen_at=NOW() WHERE id=$1`, [cred.user_id]);
  return cred;
}

export async function finishLogin(q: Queryable, input: { challengeId: string; response: AuthenticationResponseJSON }) {
  const ch = await takeChallenge(q, input.challengeId, 'login');
  const cred = await verifyAssertion(q, ch.challenge, input.response);
  return { userId: cred.user_id };
}

/* -------------------------------------------------------------- sessions */

export async function startNoosidSession(q: Queryable, userId: string, recovery = false) {
  const token = randomToken(32);
  await q.query(
    `INSERT INTO noosid_sessions (token_hash, user_id, recovery, expires_at) VALUES ($1,$2,$3,$4)`,
    [sha256Hex(token), userId, recovery, new Date(Date.now() + (recovery ? 15 * 60_000 : SESSION_DAYS * 86_400_000))],
  );
  return { token, maxAge: recovery ? 15 * 60 : SESSION_DAYS * 86_400 };
}

export async function sessionUser(q: Queryable, token: string | undefined) {
  if (!token) return null;
  const [row] = await q.query<{ id: string; email: string; display_name: string; recovery: boolean; signed_in_at: Date }>(
    `SELECT u.id, u.email, u.display_name, s.recovery, s.created_at AS signed_in_at FROM noosid_sessions s JOIN noosid_users u ON u.id = s.user_id
     WHERE s.token_hash=$1 AND s.expires_at > NOW() AND s.last_seen_at > NOW() - interval '30 minutes' AND u.status='ACTIVE'`,
    [sha256Hex(token)],
  );
  // An open app keeps its session alive; one left unused for 30 minutes is over.
  if (row) await q.query(`UPDATE noosid_sessions SET last_seen_at=NOW() WHERE token_hash=$1 AND last_seen_at < NOW() - interval '1 minute'`, [sha256Hex(token)]);
  return row ?? null;
}

export async function endNoosidSession(q: Queryable, token: string) {
  await q.query(`DELETE FROM noosid_sessions WHERE token_hash=$1`, [sha256Hex(token)]);
}

/* ------------------------------------------------- passkeys (management) */

export async function beginAddCredential(q: Queryable, userId: string) {
  const [u] = await q.query<{ email: string | null; handle: string; display_name: string; webauthn_user_id: string }>(
    `SELECT email, handle, display_name, webauthn_user_id FROM noosid_users WHERE id=$1`,
    [userId],
  );
  if (!u) throw notFound();
  const existing = await q.query<{ credential_id: string; transports: string[] }>(
    `SELECT credential_id, transports FROM noosid_credentials WHERE user_id=$1 AND status='ACTIVE'`,
    [userId],
  );
  const options = await generateRegistrationOptions({
    rpName: webauthn.rpName,
    rpID: webauthn.rpId,
    userName: u.email ?? u.handle,
    userDisplayName: u.display_name,
    userID: Buffer.from(u.webauthn_user_id, 'base64url'),
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    excludeCredentials: existing.map((c) => ({ id: c.credential_id, transports: c.transports as never })),
    supportedAlgorithmIDs: [-7, -257],
  });
  const challengeId = await saveChallenge(q, 'add', options.challenge, userId, {});
  return { challengeId, options };
}

export async function finishAddCredential(
  q: Queryable,
  userId: string,
  input: { challengeId: string; response: RegistrationResponseJSON; label?: string; virtual?: boolean },
) {
  const ch = await takeChallenge(q, input.challengeId, 'add');
  if (ch.user_id !== userId) throw forbidden('This challenge belongs to another account.');
  const info = await verifyNewCredential(ch.challenge, input.response);
  const cred = await insertCredential(q, userId, info, input.response, input.label, Boolean(input.virtual));
  await audit(q, { id: null, label: `noosid:${userId}` }, 'noosid.passkey.added', { target: cred.id, detail: { kind: cred.kind } });
  return cred;
}

export async function revokeCredential(q: Queryable, userId: string, credentialRowId: string) {
  const active = await q.query<{ id: string }>(`SELECT id FROM noosid_credentials WHERE user_id=$1 AND status='ACTIVE'`, [userId]);
  if (!active.some((c) => c.id === credentialRowId)) throw notFound('Passkey not found.');
  if (active.length <= 1) {
    throw conflict('This is your only passkey. Add another passkey or security key before removing it, so you are never locked out.');
  }
  await q.query(`UPDATE noosid_credentials SET status='REVOKED', revoked_at=NOW() WHERE id=$1`, [credentialRowId]);
  await audit(q, { id: null, label: `noosid:${userId}` }, 'noosid.passkey.revoked', { target: credentialRowId });
}

/* -------------------------------------------------------------- recovery */

const recoveryFailures = new Map<string, { n: number; until: number }>();

/** `email` may be the account email or its NoosID handle. */
export async function recover(q: Queryable, input: { email: string; code: string }) {
  const email = input.email.trim().toLowerCase();
  const lim = recoveryFailures.get(email);
  if (lim && lim.until > Date.now() && lim.n >= 5) {
    throw new ApiError(429, 'rate_limited', 'Too many recovery attempts. Try again in 15 minutes.');
  }
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})$/, '$1-$2');
  const [row] = await q.query<{ id: string; user_id: string }>(
    `SELECT r.id, r.user_id FROM noosid_recovery_codes r JOIN noosid_users u ON u.id = r.user_id
     WHERE (u.email=$1 OR u.handle=$1) AND r.code_hash=$2 AND r.used_at IS NULL AND u.status='ACTIVE'`,
    [email, sha256Hex(code)],
  );
  if (!row) {
    recoveryFailures.set(email, { n: (lim && lim.until > Date.now() ? lim.n : 0) + 1, until: Date.now() + 15 * 60_000 });
    throw unauthorized('Email / NoosID handle or recovery code is not valid.');
  }
  recoveryFailures.delete(email);
  await q.query(`UPDATE noosid_recovery_codes SET used_at=NOW() WHERE id=$1`, [row.id]);
  await audit(q, { id: null, label: `noosid:${email}` }, 'noosid.recovery.used', { target: row.user_id });
  return { userId: row.user_id };
}

export async function regenerateRecoveryCodes(q: Queryable, userId: string) {
  const codes = await storeRecoveryCodes(q, userId);
  await audit(q, { id: null, label: `noosid:${userId}` }, 'noosid.recovery.regenerated', { target: userId });
  return codes;
}

/* --------------------------------------------------- merchant linking */

export async function createLinkCode(q: Queryable, tenant: Tenant, customerRef: string) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const raw = Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join('');
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  const expiresAt = new Date(Date.now() + LINK_TTL_MS);
  await q.query(
    `INSERT INTO noosid_link_codes (code, tenant_id, livemode, customer_ref, expires_at) VALUES ($1,$2,$3,$4,$5)`,
    [code, tenant.id, tenant.livemode, customerRef, expiresAt],
  );
  const url = `${env.publicUrl}/id/link/${code}`;
  // qrUrl is a data: URL so any shop page shows it, whatever its image policy.
  return { code, url, qrUrl: qrDataUrl(url), expiresAt: expiresAt.toISOString() };
}

export async function previewLink(q: Queryable, code: string) {
  const [row] = await q.query<{ name: string; livemode: boolean; customer_ref: string; claimed_at: Date | null; expires_at: Date }>(
    `SELECT t.name, l.livemode, l.customer_ref, l.claimed_at, l.expires_at FROM noosid_link_codes l
     JOIN tenants t ON t.id = l.tenant_id WHERE l.code=$1`,
    [code.toUpperCase()],
  );
  if (!row) throw notFound('This link code does not exist.');
  return {
    merchant: row.name,
    livemode: row.livemode,
    expired: new Date(row.expires_at).getTime() < Date.now(),
    claimed: Boolean(row.claimed_at),
  };
}

export async function claimLink(q: Queryable, userId: string, code: string) {
  const [row] = await q.query<{ tenant_id: string; livemode: boolean; customer_ref: string; name: string; slug: string }>(
    `UPDATE noosid_link_codes l SET claimed_by=$2, claimed_at=NOW()
     FROM tenants t
     WHERE l.code=$1 AND t.id = l.tenant_id AND l.claimed_at IS NULL AND l.expires_at > NOW()
     RETURNING l.tenant_id, l.livemode, l.customer_ref, t.name, t.slug`,
    [code.toUpperCase(), userId],
  );
  if (!row) throw badRequest('This link code is expired or was already used. Ask the shop for a new one.');
  // A merchant customer account maps to exactly one NoosID; re-linking replaces the old one.
  await q.query(
    `UPDATE noosid_links SET status='REVOKED', revoked_at=NOW()
     WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE'`,
    [row.tenant_id, row.livemode, row.customer_ref],
  );
  await expirePendingApprovals(q, row.tenant_id, row.livemode, row.customer_ref);
  const id = uuid();
  await q.query(`INSERT INTO noosid_links (id, user_id, tenant_id, livemode, customer_ref) VALUES ($1,$2,$3,$4,$5)`, [
    id,
    userId,
    row.tenant_id,
    row.livemode,
    row.customer_ref,
  ]);
  publish({ id: row.tenant_id, livemode: row.livemode }, 'noosid.linked', { customerRef: row.customer_ref });
  await audit(q, { id: null, label: `noosid:${userId}` }, 'noosid.link.created', {
    tenantId: row.tenant_id,
    target: row.customer_ref,
  });
  return { linkId: id, merchant: row.name };
}

export async function revokeLink(q: Queryable, userId: string, linkId: string) {
  const rows = await q.query<{ tenant_id: string; livemode: boolean; customer_ref: string }>(
    `UPDATE noosid_links SET status='REVOKED', revoked_at=NOW() WHERE id=$1 AND user_id=$2 AND status='ACTIVE'
     RETURNING tenant_id, livemode, customer_ref`,
    [linkId, userId],
  );
  if (!rows.length) throw notFound('Link not found.');
  await expirePendingApprovals(q, rows[0].tenant_id, rows[0].livemode, rows[0].customer_ref);
  await audit(q, { id: null, label: `noosid:${userId}` }, 'noosid.link.revoked', { tenantId: rows[0].tenant_id, target: rows[0].customer_ref });
}

async function expirePendingApprovals(q: Queryable, tenantId: string, livemode: boolean, customerRef: string) {
  await q.query(
    `UPDATE noosid_approvals a SET status='EXPIRED', decided_at=NOW() FROM tx_sessions s
     WHERE a.session_id = s.id AND a.tenant_id=$1 AND a.livemode=$2 AND s.customer_ref=$3 AND a.status='PENDING'`,
    [tenantId, livemode, customerRef],
  );
}

export async function linkedUser(q: Queryable, tenant: Tenant, customerRef: string) {
  const [row] = await q.query<{ user_id: string }>(
    `SELECT l.user_id FROM noosid_links l JOIN noosid_users u ON u.id = l.user_id
     WHERE l.tenant_id=$1 AND l.livemode=$2 AND l.customer_ref=$3 AND l.status='ACTIVE' AND u.status='ACTIVE'`,
    [tenant.id, tenant.livemode, customerRef],
  );
  return row?.user_id ?? null;
}

/* ------------------------------------------------------------- approvals */

/** Called after a session is created: if the customer has a linked NoosID,
    the payment waits for a passkey approval in the NoosID app. */
/** Set by the app: tells the person's devices that an approval is waiting (Web Push). */
type ApprovalNotifier = (n: { userId: string; approvalId: string; sessionId: string; tenantName: string }) => void;
let approvalNotifier: ApprovalNotifier = () => undefined;
export function setApprovalNotifier(fn: ApprovalNotifier) {
  approvalNotifier = fn;
}

export async function attachApproval(q: Queryable, tenant: Tenant, sessionId: string, customerRef: string, verdict: string | null) {
  if (verdict) return { linked: false as const };
  const userId = await linkedUser(q, tenant, customerRef);
  if (!userId) return { linked: false as const };
  const id = uuid();
  const expiresAt = new Date(Date.now() + APPROVAL_TTL_MS);
  await q.query(
    `INSERT INTO noosid_approvals (id, tenant_id, livemode, session_id, user_id, expires_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, tenant.id, tenant.livemode, sessionId, userId, expiresAt],
  );
  publish(tenant, 'noosid.approval.requested', { sessionId, approvalId: id, customerRef });
  // After the transaction commits, so the approval exists when the person taps.
  setTimeout(() => approvalNotifier({ userId, approvalId: id, sessionId, tenantName: tenant.name }), 50);
  const approveUrl = `${env.publicUrl}/id/approve/${id}`;
  return {
    linked: true as const,
    approvalId: id,
    approveUrl,
    qrUrl: qrDataUrl(approveUrl),
    expiresAt: expiresAt.toISOString(),
  };
}

interface ApprovalRow {
  id: string;
  tenant_id: string;
  livemode: boolean;
  session_id: string;
  user_id: string;
  status: string;
  created_at: Date;
  expires_at: Date;
  decided_at: Date | null;
}

async function approvalContext(q: Queryable, userId: string, approvalId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(approvalId)) throw notFound('Approval not found.');
  const [a] = await q.query<ApprovalRow>(`SELECT * FROM noosid_approvals WHERE id=$1 AND user_id=$2`, [approvalId, userId]);
  if (!a) throw notFound('Approval not found.');
  const [t] = await q.query<{ id: string; slug: string; name: string; pulse_config: null }>(
    `SELECT id, slug, name, pulse_config FROM tenants WHERE id=$1`,
    [a.tenant_id],
  );
  const tenant: Tenant = { ...t, livemode: a.livemode };
  const s = await loadSessionRow(q, tenant, a.session_id);
  return { a, tenant, s };
}

function approvalView(a: ApprovalRow, tenant: Tenant, s: Awaited<ReturnType<typeof loadSessionRow>>) {
  const expired = a.status === 'PENDING' && new Date(a.expires_at).getTime() < Date.now();
  return {
    id: a.id,
    status: expired ? 'EXPIRED' : a.status,
    merchant: s.merchant_label || tenant.name,
    livemode: a.livemode,
    orderRef: s.order_ref,
    amountCents: Number(s.amount_cents),
    currency: s.currency,
    card: s.card_last4 ? { bin: s.card_bin, last4: s.card_last4 } : null,
    verdict: s.verdict,
    reasons: s.reasons,
    createdAt: new Date(a.created_at).toISOString(),
    expiresAt: new Date(a.expires_at).toISOString(),
    decidedAt: a.decided_at ? new Date(a.decided_at).toISOString() : null,
    canonical: { approve: sessionCanonical(s, tenant, 'approve'), deny: sessionCanonical(s, tenant, 'deny') },
  };
}

export async function listApprovals(q: Queryable, userId: string) {
  const rows = await q.query<{ id: string }>(
    `SELECT id FROM noosid_approvals WHERE user_id=$1 ORDER BY created_at DESC LIMIT 25`,
    [userId],
  );
  const out = [];
  for (const r of rows) {
    const { a, tenant, s } = await approvalContext(q, userId, r.id);
    out.push(approvalView(a, tenant, s));
  }
  return out;
}

export async function getApproval(q: Queryable, userId: string, approvalId: string) {
  const { a, tenant, s } = await approvalContext(q, userId, approvalId);
  return approvalView(a, tenant, s);
}

export async function beginApproval(q: Queryable, userId: string, approvalId: string, action: CanonicalAction) {
  const { a, tenant, s } = await approvalContext(q, userId, approvalId);
  if (a.status !== 'PENDING' || new Date(a.expires_at).getTime() < Date.now()) throw conflict('This approval is no longer pending.');
  const creds = await q.query<{ credential_id: string; transports: string[] }>(
    `SELECT credential_id, transports FROM noosid_credentials WHERE user_id=$1 AND status='ACTIVE'`,
    [userId],
  );
  const canonical = sessionCanonical(s, tenant, action);
  const options = await generateAuthenticationOptions({
    rpID: webauthn.rpId,
    userVerification: 'required',
    challenge: Buffer.from(transactionChallenge(canonical), 'base64url'),
    allowCredentials: creds.map((c) => ({ id: c.credential_id, transports: c.transports as never })),
  });
  return { options, canonical };
}

export async function finishApproval(
  q: Queryable,
  userId: string,
  input: { approvalId: string; action: CanonicalAction; response: AuthenticationResponseJSON; userAgent?: string },
) {
  const { a, tenant, s } = await approvalContext(q, userId, input.approvalId);
  const [locked] = await q.query<{ status: string }>(`SELECT status FROM noosid_approvals WHERE id=$1 FOR UPDATE`, [a.id]);
  if (locked.status !== 'PENDING' || new Date(a.expires_at).getTime() < Date.now()) throw conflict('This approval is no longer pending.');
  // The approver must still be the NoosID linked to this shop account (E-13):
  // after a re-link or unlink, the previous NoosID cannot approve.
  if ((await linkedUser(q, tenant, s.customer_ref)) !== userId) {
    await q.query(`UPDATE noosid_approvals SET status='EXPIRED', decided_at=NOW() WHERE id=$1`, [a.id]);
    throw conflict('This shop account is no longer linked to your NoosID.');
  }
  // The assertion must be over THIS transaction and THIS action.
  const expected = transactionChallenge(sessionCanonical(s, tenant, input.action));
  const cred = await verifyAssertion(q, expected, input.response, userId);
  const session = await decideWithPasskey(q, tenant, {
    sessionId: s.id,
    action: input.action,
    userId,
    credentialSince: new Date(cred.created_at),
  });
  await q.query(
    `UPDATE noosid_approvals SET status=$2, credential_id=$3, user_agent=$4, decided_at=NOW() WHERE id=$1`,
    [a.id, input.action === 'approve' ? 'APPROVED' : 'DENIED', cred.id, input.userAgent?.slice(0, 300) ?? null],
  );
  await audit(q, { id: null, label: `noosid:${userId}` }, `noosid.approval.${input.action}`, {
    tenantId: tenant.id,
    target: s.id,
    detail: { orderRef: s.order_ref, verdict: session.verdict, credential: cred.label },
  });
  return { status: input.action === 'approve' ? 'APPROVED' : 'DENIED', verdict: session.verdict, reasons: session.reasons };
}

/* ---------------------------------------------------------------- profile */

export async function profile(q: Queryable, userId: string) {
  const [u] = await q.query<{ id: string; email: string | null; handle: string; display_name: string; created_at: Date }>(
    `SELECT id, email, handle, display_name, created_at FROM noosid_users WHERE id=$1`,
    [userId],
  );
  const credentials = await q.query(
    `SELECT id, label, kind, device_type, backed_up, transports, created_at, last_used_at
     FROM noosid_credentials WHERE user_id=$1 AND status='ACTIVE' ORDER BY created_at`,
    [userId],
  );
  const links = await q.query(
    `SELECT l.id, t.name AS merchant, l.livemode, l.customer_ref, l.created_at,
       (SELECT COUNT(*) FROM noosid_approvals a WHERE a.user_id=l.user_id AND a.tenant_id=l.tenant_id AND a.livemode=l.livemode) AS approvals
     FROM noosid_links l JOIN tenants t ON t.id = l.tenant_id
     WHERE l.user_id=$1 AND l.status='ACTIVE' ORDER BY l.created_at`,
    [userId],
  );
  // Cards seen on the person's linked merchant accounts (fingerprints only).
  const cards = await q.query(
    `SELECT c.id, c.bin, c.last4, c.brand, c.issuer, c.status, c.status_reason, c.last_seen, t.name AS merchant, c.livemode
     FROM noosid_links l
     JOIN cards c ON c.tenant_id = l.tenant_id AND c.livemode = l.livemode
     JOIN card_customers cc ON cc.card_id = c.id AND cc.customer_ref = l.customer_ref
     JOIN tenants t ON t.id = l.tenant_id
     WHERE l.user_id=$1 AND l.status='ACTIVE' ORDER BY c.last_seen DESC LIMIT 50`,
    [userId],
  );
  const [rc] = await q.query<{ left: string }>(
    `SELECT COUNT(*) FILTER (WHERE used_at IS NULL) AS left FROM noosid_recovery_codes WHERE user_id=$1`,
    [userId],
  );
  return {
    user: { id: u.id, email: u.email, handle: u.handle, displayName: u.display_name, createdAt: u.created_at },
    credentials,
    links,
    cards,
    recoveryCodesLeft: Number(rc?.left ?? 0),
  };
}

/** The cardholder freezes (or unfreezes) one of their cards at a linked shop.
    NoosPulse then blocks it before authorization, like a merchant block. */
export async function setCardFrozen(q: Queryable, userId: string, cardId: string, frozen: boolean) {
  const [card] = await q.query<{ id: string; tenant_id: string; livemode: boolean; bin: string; last4: string; status: string; status_reason: string | null }>(
    `SELECT c.id, c.tenant_id, c.livemode, c.bin, c.last4, c.status, c.status_reason FROM cards c
     JOIN card_customers cc ON cc.card_id = c.id
     JOIN noosid_links l ON l.tenant_id = c.tenant_id AND l.customer_ref = cc.customer_ref AND l.livemode = c.livemode
     WHERE c.id=$1 AND l.user_id=$2 AND l.status='ACTIVE' LIMIT 1`,
    [cardId, userId],
  );
  if (!card) throw notFound('Card not found on your linked accounts.');
  if (!frozen && card.status === 'BLOCKED' && !card.status_reason?.startsWith('Frozen by cardholder')) {
    throw forbidden('This card was blocked by the shop, not by you. Contact the shop to unblock it.');
  }
  const status = frozen ? 'BLOCKED' : 'OK';
  const reason = frozen ? 'Frozen by cardholder in NoosID' : null;
  await q.query(`UPDATE cards SET status=$2, status_reason=$3 WHERE id=$1`, [card.id, status, reason]);
  publish({ id: card.tenant_id, livemode: card.livemode }, 'card.status', { bin: card.bin, last4: card.last4, status, by: 'cardholder' });
  await audit(q, { id: null, label: `noosid:${userId}` }, frozen ? 'noosid.card.frozen' : 'noosid.card.unfrozen', {
    tenantId: card.tenant_id,
    target: card.id,
  });
  return { status };
}
