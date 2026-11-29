import type { Db, Queryable } from '../db';
import { env } from '../env';
import { decryptSecret, hmacHex, randomToken } from '../lib/crypto';
import { ApiError, conflict, notFound } from '../lib/http';
import { audit } from './audit';
import { attachApproval } from './noosid';
import { createSession, decide, enrollDevice, getSession, type CreateInput, type Tenant } from './trust';

/* Hosted protected checkout pages.
   The shop's server creates a page (with its secret key) and sends the
   shopper to it. On NoosGuard's page the shopper's browser signs with its
   device key, or the shopper approves in NoosID. The page then sends the
   shopper back to the shop with a result signed with the shop's webhook
   secret: ng_page, ng_session, ng_verdict, ng_t, ng_sig =
   HMAC-SHA256(secret, "<page>.<session>.<verdict>.<t>"). The shop verifies it
   (SDK: verifyReturn) and charges only on ALLOW. NoosGuard never touches the
   card: the charge stays with the shop's payment provider. */

const PAGE_TTL_MS = 30 * 60_000;
export const siteUrl = () => (process.env.NG_SITE_URL || env.publicUrl).replace(/\/$/, '');

const hostOf = (u: string) => {
  try {
    return new URL(u.includes('://') ? u : `https://${u}`).host.toLowerCase();
  } catch {
    return '';
  }
};

/** Return/cancel URLs must be on the business's allowed origins (no open redirect). Test mode also allows localhost. */
export async function assertReturnUrl(q: Queryable, tenant: Tenant, raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new ApiError(400, 'return_url_not_allowed', 'returnUrl/cancelUrl must be absolute URLs.');
  }
  const local = !tenant.livemode && (u.hostname === 'localhost' || u.hostname === '127.0.0.1') && (u.protocol === 'http:' || u.protocol === 'https:');
  if (!local && u.protocol !== 'https:') throw new ApiError(400, 'return_url_not_allowed', 'returnUrl/cancelUrl must use https.');
  if (local) return;
  const [t] = await q.query<{ allowed_origins: string[] | null }>(`SELECT allowed_origins FROM tenants WHERE id=$1`, [tenant.id]);
  const allowed = new Set((t?.allowed_origins ?? []).map(hostOf));
  if (!allowed.has(u.host.toLowerCase())) {
    throw new ApiError(400, 'return_url_not_allowed', `${u.host} is not one of your allowed origins (Settings → API & webhook). Add it first.`);
  }
}

export async function createPage(
  db: Db,
  tenant: Tenant,
  input: CreateInput & { returnUrl: string; cancelUrl: string; locale?: 'vi' | 'en' },
) {
  await assertReturnUrl(db, tenant, input.returnUrl);
  await assertReturnUrl(db, tenant, input.cancelUrl);
  const [t] = await db.query<{ webhook_secret_enc: string | null }>(`SELECT webhook_secret_enc FROM tenants WHERE id=$1`, [tenant.id]);
  if (!t?.webhook_secret_enc) {
    throw new ApiError(409, 'webhook_secret_missing', 'Create a webhook signing secret first (API & webhook): the page signs its result with it.');
  }
  return db.tx(async (q) => {
    const out = await createSession(q, tenant, input);
    const noosid = await attachApproval(q, tenant, out.session.id, input.customerRef, out.session.verdict);
    const id = `pg_${randomToken(18).replace(/[^A-Za-z0-9]/g, '')}`;
    const expiresAt = new Date(Date.now() + PAGE_TTL_MS);
    await q.query(
      `INSERT INTO checkout_pages (id, tenant_id, livemode, session_id, return_url, cancel_url, locale, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, tenant.id, tenant.livemode, out.session.id, input.returnUrl, input.cancelUrl, input.locale ?? 'vi', expiresAt],
    );
    await audit(q, { id: null, label: `tenant:${tenant.slug}` }, 'checkout_page.created', { tenantId: tenant.id, target: id, detail: { orderRef: input.orderRef } });
    return { id, url: `${siteUrl()}/pay/${id}`, sessionId: out.session.id, verdict: out.session.verdict, noosid: noosid.linked, expiresAt: expiresAt.toISOString() };
  });
}

interface PageRow {
  id: string;
  tenant_id: string;
  livemode: boolean;
  session_id: string;
  return_url: string;
  cancel_url: string;
  locale: string;
  status: string;
  expires_at: string;
  slug: string;
  name: string;
  pulse_config: Tenant['pulse_config'];
  webhook_secret_enc: string | null;
}

async function loadPage(q: Queryable, id: string) {
  if (!/^pg_[A-Za-z0-9]{16,40}$/.test(id)) throw notFound('Checkout page not found.');
  const [p] = await q.query<PageRow>(
    `SELECT p.*, t.slug, t.name, t.pulse_config, t.webhook_secret_enc FROM checkout_pages p JOIN tenants t ON t.id=p.tenant_id WHERE p.id=$1`,
    [id],
  );
  if (!p) throw notFound('Checkout page not found.');
  const tenant: Tenant = { id: p.tenant_id, slug: p.slug, name: p.name, pulse_config: p.pulse_config, livemode: p.livemode };
  return { p, tenant };
}

/** What the page shows. Only what the shopper already knows: shop name, order, amount. */
export async function pageView(db: Db, id: string) {
  const { p, tenant } = await loadPage(db, id);
  const s = await getSession(db, tenant, p.session_id);
  const [device] = await db.query(
    `SELECT 1 FROM devices WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=(SELECT customer_ref FROM tx_sessions WHERE id=$3) AND status='ACTIVE'`,
    [tenant.id, tenant.livemode, p.session_id],
  );
  const [approval] = await db.query<{ id: string; status: string }>(
    `SELECT id, status FROM noosid_approvals WHERE session_id=$1 ORDER BY created_at DESC LIMIT 1`,
    [p.session_id],
  );
  const expired = new Date(p.expires_at).getTime() < Date.now();
  return {
    id: p.id,
    merchant: tenant.name,
    livemode: tenant.livemode,
    locale: p.locale,
    status: expired && p.status === 'OPEN' ? 'EXPIRED' : p.status,
    orderRef: s.orderRef,
    amountCents: s.amountCents,
    currency: s.currency,
    verdict: s.verdict,
    review: s.review?.status ?? null,
    canonical: s.verdict ? null : s.canonical,
    scope: `noosguard:${tenant.id}`,
    deviceEnrolled: Boolean(device),
    noosid: approval
      ? {
          approvalId: approval.id,
          status: approval.status,
          approveUrl: `${env.publicUrl}/id/approve/${approval.id}`,
          qrUrl: `${env.publicUrl}/sdk/qr.svg?u=${encodeURIComponent(`${env.publicUrl}/id/approve/${approval.id}`)}`,
        }
      : null,
  };
}

async function openPage(db: Db, id: string) {
  const out = await loadPage(db, id);
  if (out.p.status !== 'OPEN') throw conflict('This checkout page is already finished.');
  if (new Date(out.p.expires_at).getTime() < Date.now()) throw conflict('This checkout page has expired. Go back to the shop and try again.');
  return out;
}

export async function pageEnroll(db: Db, id: string, publicJwk: unknown, userAgent?: string) {
  const { p, tenant } = await openPage(db, id);
  const [s] = await db.query<{ customer_ref: string }>(`SELECT customer_ref FROM tx_sessions WHERE id=$1`, [p.session_id]);
  return db.tx((q) => enrollDevice(q, tenant, { customerRef: s.customer_ref, publicJwk, userAgent }));
}

export async function pageDecide(db: Db, id: string, action: 'approve' | 'deny', signature: string) {
  const { p, tenant } = await openPage(db, id);
  const s = await db.tx((q) => decide(q, tenant, { sessionId: p.session_id, action, signature }));
  return { verdict: s.verdict, reasons: s.reasons };
}

/** Signed result for the shop. */
export function signReturn(secret: string, page: string, session: string, verdict: string, t: number) {
  return hmacHex(secret, `${page}.${session}.${verdict}.${t}`);
}

/** Closes the page once the session has a verdict and returns where to send the shopper. */
export async function pageFinish(db: Db, id: string, cancelled = false) {
  const { p, tenant } = await loadPage(db, id);
  const s = await getSession(db, tenant, p.session_id);
  const verdict = cancelled ? 'CANCELLED' : s.verdict;
  if (!verdict) throw conflict('Not decided yet.');
  if (!p.webhook_secret_enc) throw conflict('The shop has no signing secret.');
  const t = Math.floor(Date.now() / 1000);
  const sig = signReturn(decryptSecret(p.webhook_secret_enc), p.id, p.session_id, verdict, t);
  await db.query(`UPDATE checkout_pages SET status=$2, finished_at=COALESCE(finished_at, NOW()) WHERE id=$1 AND status='OPEN'`, [p.id, cancelled ? 'CANCELLED' : 'DONE']);
  const base = verdict === 'ALLOW' || verdict === 'HOLD' ? p.return_url : p.cancel_url;
  const u = new URL(base);
  u.searchParams.set('ng_page', p.id);
  u.searchParams.set('ng_session', p.session_id);
  u.searchParams.set('ng_verdict', verdict);
  u.searchParams.set('ng_t', String(t));
  u.searchParams.set('ng_sig', sig);
  return { redirect: u.toString(), verdict };
}
