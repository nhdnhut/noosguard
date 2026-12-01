import { Hono } from 'hono';
import { qrDataUrl } from '../lib/qr';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { Db } from '../db';
import { env } from '../env';
import { DEMO_ACCOUNTS, SEED_USERS } from '../seed';
import { type ConsoleUser, isPlatform, type MemberRole, tenantContext } from '../lib/access';
import { publish } from '../lib/bus';
import crypto from 'node:crypto';
import { decryptSecret, encryptSecret, hashPassword, hmacHex, randomToken, sha256Hex, uuid, verifyPassword } from '../lib/crypto';
import { newTotpSecret, otpauthUri, totpStep, verifyTotp } from '../lib/totp';
import { validateWebhookUrl } from '../lib/egress';
import { clientIp, limiter } from '../lib/clientIp';
import { ApiError, badRequest, conflict, forbidden, notFound, parse, readJson, unauthorized } from '../lib/http';
import { evaluateWindow } from '../../src/modules/ai/windowModel';
import { createManualProposal, decideProposal, loadProposal, submitProposal, windowCounts } from '../services/ai';
import { audit } from '../services/audit';
import { dashUrl, mailConfigured, opsUrl } from '../services/mail';
import { fmtWhen, requestLocale, sendTemplate } from '../services/mailer';
import { CODE_MINUTES, issueCode, loadMedia, mediaUrl, saveMedia, useCode } from '../services/profile';
import { platformSettings } from '../services/platformSettings';
import { isJudge, loginKey } from '../services/judges';
import { deviceLabel } from '../services/mailTemplates';
import { issueReset } from '../services/passwords';
import { runIntegrationCheck } from '../services/integration';
import { DEFAULT_PULSE } from '../services/pulse';
import { createTenant, issueApiKey, rollApiKey, rotateWebhookSecret } from '../services/tenants';
import { merchantDecision, publicSession } from '../services/trust';
import { sessionDetail } from '../services/insight';
import { explain, llmEnabled } from '../services/copilot';
import { dispatchWebhooks, enqueueWebhook } from '../services/webhooks';
import { insightsRoutes } from './insights';
import { labRoutes } from './lab';
import { mlRoutes } from './ml';
import { opsRoutes } from './ops';
import { platformRoutes } from './platform';
import { opsPlatformRoutes } from './opsPlatform';
import { settingsRoutes } from './settings';
import { assistantRoutes } from './assistant';
import { caseRoutes } from './cases';
import { maskDeep, maskText, PII_KEYS_RE } from '../lib/pii';
import { type BuiltinMemberRole, MEMBER_PERMISSIONS, OWNER_ONLY, STAFF_PERMISSIONS, type StaffRole } from '../lib/permissions';
import { developerRoutes } from './developers';
import { teamRoutes } from './team';
import { transactionRoutes } from './transactions';

/* Console API for the NoosGuard dashboard. Sessions are random tokens stored
   as SHA-256 hashes in HttpOnly SameSite=Strict cookies; mutations also need
   a custom header that cross-site forms cannot send. Every tenant-scoped call
   resolves membership + Test/Live mode through tenantContext(). */

type Vars = { Variables: { user: ConsoleUser } };

const COOKIE = 'ng_session';
const SESSION_HOURS = 12;
/** A session nobody has used for this long is over (open pages refresh it). */
const IDLE_MINUTES = 30;
const loginByAccountIp = limiter(5, 5 * 60_000);
const loginByIp = limiter(30, 15 * 60_000);
const createBusinessByUser = limiter(10, 24 * 3600_000);
const signupsByIp = new Map<string, { n: number; until: number }>();
/** Email changes: 3 an hour per person. */
const emailChangeByUser = (() => {
  const m = new Map<string, number[]>();
  const live = (id: string) => (m.get(id) ?? []).filter((t) => t > Date.now() - 3_600_000);
  return { blocked: (id: string) => live(id).length >= 3, hit: (id: string) => m.set(id, [...live(id), Date.now()]) };
})();
const forgotByIp = new Map<string, { n: number; until: number }>();
const checkRuns = new Map<string, number>();

/** "shop.vn" or "https://shop.vn/path" → "https://shop.vn"; null if it is not a public host name. */
export function normalizeWebsite(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) || u.username || u.password) return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

const MEMBER_ROLES = ['OWNER', 'ADMIN', 'ANALYST', 'APPROVER', 'VIEWER'] as const;

/** Console paths a shared demo account may not mutate (demo mode only). */
const DEMO_LOCKED = [
  /\/auth\/password$/,
  /\/auth\/email(\/verify)?$/,
  /\/auth\/profile$/,
  /\/tenants\/[^/]+\/members/,
  /\/tenants\/[^/]+\/keys/,
  /\/tenants\/[^/]+\/webhook-secret$/,
  /\/tenants\/[^/]+\/sites\/[^/]+\/delete$/,
  /\/tenants\/[^/]+$/, // PATCH business profile / webhook URL / origins / status
];

function slugify(name: string) {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'business'
  );
}

const MFA_TTL_MS = 5 * 60_000;
const mfaKey = () => `mfa-ticket:${process.env.NG_SECRETS_KEY ?? 'dev'}`;
/** Short-lived proof that the password step succeeded (no session yet). */
function mfaTicket(userId: string) {
  const exp = Date.now() + MFA_TTL_MS;
  return `${userId}.${exp}.${hmacHex(mfaKey(), `${userId}.${exp}`)}`;
}
function readMfaTicket(ticket: string) {
  const [userId, exp, sig] = ticket.split('.');
  if (!userId || !exp || !sig || Number(exp) < Date.now()) return null;
  const want = hmacHex(mfaKey(), `${userId}.${exp}`);
  return want.length === sig.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig)) ? userId : null;
}
const mfaAttempts = limiter(5, 10 * 60_000);

async function startSession(db: Db, c: Parameters<typeof setCookie>[0], userId: string, mfa = false) {
  const token = randomToken(32);
  await db.query(
    `INSERT INTO console_sessions (token_hash, user_id, expires_at, id, ip, user_agent, last_seen_at, mfa)
     VALUES ($1,$2,NOW() + ($3 || ' hours')::interval, $4, $5, $6, NOW(), $7)`,
    [sha256Hex(token), userId, String(SESSION_HOURS), uuid(), clientIp(c as never), (c.req.header('user-agent') ?? '').slice(0, 200), mfa],
  );
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Strict',
    secure: env.mode === 'production',
    path: '/',
    // No Max-Age: a browser-session cookie, gone when the browser closes.
  });
}

async function mePayload(db: Db, u: ConsoleUser) {
  const memberships = await db.query<{ tenant_id: string; role: MemberRole; name: string; slug: string }>(
    `SELECT m.tenant_id, m.role, t.name, t.slug FROM tenant_members m JOIN tenants t ON t.id = m.tenant_id
     WHERE m.user_id = $1 ORDER BY m.created_at`,
    [u.id],
  );
  const [extra] = await db.query<{ avatar_id: string | null; locale: string | null; email_verified_at: string | null; created_at: string; totp: boolean }>(
    `SELECT avatar_id, locale, email_verified_at, created_at, (totp_enabled_at IS NOT NULL) AS totp FROM users WHERE id=$1`,
    [u.id],
  );
  return {
    user: {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      platform: isPlatform(u),
      avatarUrl: mediaUrl(extra?.avatar_id),
      locale: extra?.locale ?? null,
      emailVerified: Boolean(extra?.email_verified_at),
      createdAt: extra?.created_at ?? null,
      twoFactor: Boolean(extra?.totp),
    },
    memberships: memberships.map((m) => ({ tenantId: m.tenant_id, role: m.role, name: m.name, slug: m.slug })),
    notice: (await platformSettings(db)).dashboardNotice,
  };
}

/** Which console this request reached: the platform admin, the business
    dashboard, or neither (one address for everything, as in development). */
function consoleArea(c: { req: { header: (n: string) => string | undefined } }): 'admin' | 'dash' | null {
  const hostOf = (u?: string) => {
    try {
      return u ? new URL(u).host.toLowerCase() : '';
    } catch {
      return '';
    }
  };
  const admin = hostOf(process.env.NG_ADMIN_URL);
  const dash = hostOf(process.env.NG_DASH_URL);
  if (!admin || !dash || admin === dash) return null;
  const host = (c.req.header('x-forwarded-host') ?? c.req.header('host') ?? '').split(',')[0].trim().toLowerCase();
  return host === admin ? 'admin' : host === dash ? 'dash' : null;
}

/** NoosGuard staff sign in only at the platform admin address, businesses only
    at the dashboard. Nothing ever carries a session from one to the other. */
function requireOwnArea(c: { req: { header: (n: string) => string | undefined } }, u: ConsoleUser) {
  const area = consoleArea(c);
  if (area === 'dash' && isPlatform(u)) throw new ApiError(403, 'use_admin_host', 'NoosGuard staff sign in at the platform admin address.');
  if (area === 'admin' && !isPlatform(u)) throw new ApiError(403, 'use_dash_host', 'Business accounts sign in at the dashboard address.');
}

/** Account page link for a person (staff use the platform admin). */
const accountUrlFor = (u: { role: string }) => (isPlatform(u as ConsoleUser) ? opsUrl('/ops/account') : dashUrl('/admin/account'));

/** Email when a sign-in comes from a device and network not seen in 90 days
    (never on someone's first sign-in). Call before recording this sign-in. */
async function newSigninAlert(db: Db, u: ConsoleUser, ip: string, ua: string, country: string | undefined, header: (n: string) => string | undefined) {
  const device = deviceLabel(ua);
  const prior = await db.query<{ ip: string | null; user_agent: string | null }>(
    `SELECT ip, user_agent FROM login_events WHERE user_id=$1 AND ok AND reason <> 'password_ok_awaiting_2fa' AND created_at > NOW() - interval '90 days' ORDER BY created_at DESC LIMIT 200`,
    [u.id],
  );
  if (!prior.length || prior.some((p) => p.ip === ip || deviceLabel(p.user_agent ?? '') === device)) return;
  const [row] = await db.query<{ locale: string | null }>(`SELECT locale FROM users WHERE id=$1`, [u.id]);
  void sendTemplate(
    db,
    'new_signin',
    u.email,
    { name: u.name, when: fmtWhen(), ip, device, country, accountUrl: accountUrlFor(u), forgotUrl: dashUrl('/admin/forgot-password') },
    { locale: row?.locale ?? requestLocale(header), userId: u.id },
  );
}

const devQuickstartData = (name: string, company: string) => ({
  name,
  company,
  sdkUrl: `${(process.env.NG_SITE_URL || process.env.NG_PUBLIC_URL || dashUrl('')).replace(/\/$/, '')}/sdk/noosguard-node-${SDK_VERSION}.tgz`,
  docsUrl: dashUrl('/admin/developers?tab=api'),
  explorerUrl: dashUrl('/admin/developers?tab=explorer'),
  integrateUrl: dashUrl('/admin/integrate'),
  keysUrl: dashUrl('/admin/integrations'),
  sandboxUrl: dashUrl('/admin/developers?tab=sandbox'),
  webhooksUrl: dashUrl('/admin/developers?tab=webhooks'),
});

const SDK_VERSION = '1.3.0';

/** Security notice to the account holder (password / two-step changes). */
async function securityMail(db: Db, userId: string, kind: 'password_changed' | 'twofa_on' | 'twofa_off', extra: { ip?: string; how?: 'settings' | 'reset_link' }, header: (n: string) => string | undefined) {
  const [u] = await db.query<{ email: string; name: string; role: string; locale: string | null }>(`SELECT email, name, role, locale FROM users WHERE id=$1`, [userId]);
  if (!u) return;
  const base = { name: u.name, when: fmtWhen(), accountUrl: accountUrlFor(u), forgotUrl: dashUrl('/admin/forgot-password') };
  const opts = { locale: u.locale ?? requestLocale(header), userId };
  if (kind === 'password_changed') void sendTemplate(db, kind, u.email, { ...base, ip: extra.ip, how: extra.how ?? 'settings' }, opts);
  else void sendTemplate(db, kind, u.email, base, opts);
}

export function consoleRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1], id?: string | null) => tenantContext(db, c, c.get('user'), id);

  /* ----------------------------------------------------------- public */

  /** Demo accounts to try: always outside production; in production only when
      NG_DEMO_MODE=true (a judged demo). */
  app.get('/public/demo', (c) => {
    // Accounts and passwords are never published on a production deployment.
    if (env.mode === 'production') return c.json({ enabled: false });
    return c.json({
      enabled: true,
      judged: env.demoMode,
      password: env.seedPassword || 'NoosGuard!2026-demo',
      accounts: SEED_USERS.map((u) => ({ email: u.email, name: u.name, role: 'membership' in u ? u.membership : u.role })),
    });
  });

  app.post('/auth/login', async (c) => {
    // An email, or a judge's user name (no @).
    const body = parse(z.object({ email: z.string().trim().min(3).max(200), password: z.string().min(1).max(200) }), await readJson(c));
    const key = loginKey(body.email);
    // Per account+IP (no targeted lockout of the real user from elsewhere) and
    // per IP across accounts (password spraying).
    const ip = clientIp(c);
    if (loginByAccountIp.blocked(`${key}|${ip}`) || loginByIp.blocked(ip)) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many failed attempts. Try again in a few minutes.' } }, 429);
    }
    const [u] = await db.query<ConsoleUser & { password_hash: string; disabled: boolean; totp_enabled_at: string | null }>(
      `SELECT id, email, name, role, password_hash, disabled, totp_enabled_at FROM users WHERE email=$1`,
      [key],
    );
    const ua = (c.req.header('user-agent') ?? '').slice(0, 200);
    if (!u || u.disabled || !verifyPassword(body.password, u.password_hash)) {
      loginByAccountIp.hit(`${key}|${ip}`);
      loginByIp.hit(ip);
      await db.query(`INSERT INTO login_events (user_id, email, ok, reason, ip, user_agent) VALUES ($1,$2,false,$3,$4,$5)`, [u?.id ?? null, key, !u ? 'unknown_account' : u.disabled ? 'disabled' : 'bad_password', ip, ua]);
      throw unauthorized('Email or password is incorrect.');
    }
    loginByAccountIp.reset(`${key}|${ip}`);
    try {
      requireOwnArea(c, u);
    } catch (err) {
      await db.query(`INSERT INTO login_events (user_id, email, ok, reason, ip, user_agent) VALUES ($1,$2,false,'wrong_address',$3,$4)`, [u.id, key, ip, ua]);
      throw err;
    }
    if (u.totp_enabled_at) {
      // Password is right; the session starts only after the authenticator code.
      await db.query(`INSERT INTO login_events (user_id, email, ok, reason, ip, user_agent) VALUES ($1,$2,true,'password_ok_awaiting_2fa',$3,$4)`, [u.id, key, ip, ua]);
      return c.json({ mfaRequired: true, ticket: mfaTicket(u.id) });
    }
    await newSigninAlert(db, u, ip, ua, c.req.header('x-ng-geo-country'), (n) => c.req.header(n));
    await db.query(`INSERT INTO login_events (user_id, email, ok, reason, ip, user_agent) VALUES ($1,$2,true,'password',$3,$4)`, [u.id, key, ip, ua]);
    await db.query(`UPDATE users SET locale=$2 WHERE id=$1 AND locale IS NULL`, [u.id, requestLocale((n) => c.req.header(n))]);
    await startSession(db, c, u.id);
    await db.query(`UPDATE users SET last_login_at=NOW() WHERE id=$1`, [u.id]);
    await audit(db, { id: u.id, label: `${u.email} (${u.role})` }, 'console.login');
    return c.json(await mePayload(db, u));
  });
  /** Second step of sign-in: the authenticator code (or a one-time recovery code). */
  app.post('/auth/login/2fa', async (c) => {
    const body = parse(z.object({ ticket: z.string().max(300), code: z.string().trim().max(20) }), await readJson(c));
    const userId = readMfaTicket(body.ticket);
    if (!userId) throw unauthorized('This sign-in expired. Enter your password again.');
    if (mfaAttempts.blocked(userId)) throw new ApiError(429, 'rate_limited', 'Too many wrong codes. Wait a few minutes.');
    const [u] = await db.query<ConsoleUser & { totp_secret_enc: string | null; recovery_codes: string[]; disabled: boolean; totp_last_step: string | null }>(
      `SELECT id, email, name, role, totp_secret_enc, recovery_codes, disabled, totp_last_step FROM users WHERE id=$1 AND totp_enabled_at IS NOT NULL`,
      [userId],
    );
    if (!u || u.disabled || !u.totp_secret_enc) throw unauthorized('Sign in again.');
    requireOwnArea(c, u);
    const code = body.code.replace(/\s/g, '');
    let how = 'totp';
    // Each code works once: a step at or before the last accepted one is a replay.
    const step = totpStep(decryptSecret(u.totp_secret_enc), code);
    let ok = step !== null && (u.totp_last_step == null || step > Number(u.totp_last_step));
    if (ok) {
      const claimed = await db.query(`UPDATE users SET totp_last_step=$2 WHERE id=$1 AND (totp_last_step IS NULL OR totp_last_step < $2) RETURNING id`, [u.id, step]);
      ok = claimed.length > 0;
    }
    if (!ok) {
      const h = sha256Hex(code.toUpperCase());
      if (u.recovery_codes.includes(h)) {
        await db.query(`UPDATE users SET recovery_codes = array_remove(recovery_codes, $2) WHERE id=$1`, [u.id, h]);
        ok = true;
        how = 'recovery_code';
      }
    }
    const ip = clientIp(c);
    const ua = (c.req.header('user-agent') ?? '').slice(0, 200);
    if (!ok) {
      mfaAttempts.hit(userId);
      await db.query(`INSERT INTO login_events (user_id, email, ok, reason, ip, user_agent) VALUES ($1,$2,false,'bad_2fa_code',$3,$4)`, [u.id, u.email, ip, ua]);
      throw unauthorized('That code is not right. Use the 6-digit code from your authenticator app.');
    }
    mfaAttempts.reset(userId);
    await newSigninAlert(db, u, ip, ua, c.req.header('x-ng-geo-country'), (n) => c.req.header(n));
    await db.query(`INSERT INTO login_events (user_id, email, ok, reason, ip, user_agent) VALUES ($1,$2,true,$3,$4,$5)`, [u.id, u.email, how, ip, ua]);
    await startSession(db, c, u.id, true);
    await db.query(`UPDATE users SET last_login_at=NOW() WHERE id=$1`, [u.id]);
    await audit(db, { id: u.id, label: `${u.email} (${u.role})` }, 'console.login', { detail: { twoFactor: how } });
    return c.json(await mePayload(db, u));
  });


  /** Self-serve signup: a business owner creates an account and a business.
      Where email works (and staff keep it on), the account is created only
      after the 6-digit code sent to the address is entered. */
  const signupInput = z.object({
    // Individual sellers need no company name: their shop is named after them.
    accountType: z.enum(['BUSINESS', 'INDIVIDUAL']).default('BUSINESS'),
    company: z.string().trim().max(120).optional(),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    password: z.string().min(10).max(200),
    website: z.string().trim().max(200).optional(),
    industry: z.string().trim().max(80).optional(),
  });
  type PendingSignup = { accountType: 'BUSINESS' | 'INDIVIDUAL'; company: string; name: string; email: string; passwordHash: string; website: string | null; industry: string | null; locale: 'vi' | 'en' };

  async function createAccount(c: Parameters<typeof setCookie>[0], p: PendingSignup, verified: boolean) {
    const [exists] = await db.query(`SELECT 1 FROM users WHERE email=$1`, [p.email]);
    if (exists) throw new ApiError(409, 'email_taken', 'An account with this email already exists. Sign in instead.');
    const userId = uuid();
    const tenantId = await db.tx(async (q) => {
      await q.query(`INSERT INTO users (id, email, name, password_hash, role, locale, email_verified_at) VALUES ($1,$2,$3,$4,'MERCHANT',$5,$6)`, [
        userId,
        p.email,
        p.name,
        p.passwordHash,
        p.locale,
        verified ? new Date().toISOString() : null,
      ]);
      let slug = slugify(p.company);
      const [taken] = await q.query(`SELECT 1 FROM tenants WHERE slug=$1`, [slug]);
      if (taken) slug = `${slug}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
      const id = await createTenant(q, { id: userId, label: p.email }, { slug, name: p.company, allowedOrigins: [] });
      await q.query(
        `UPDATE tenants SET status='ONBOARDING', website=$2, industry=$3, publishable_key_live=$4, account_type=$5,
           onboarding='{"profile": true}'::jsonb WHERE id=$1`,
        [id, p.website, p.industry, `ngp_live_${randomToken(16)}`, p.accountType],
      );
      await q.query(`INSERT INTO tenant_members (tenant_id, user_id, role) VALUES ($1,$2,'OWNER')`, [id, userId]);
      await audit(q, { id: userId, label: p.email }, 'account.signup', { tenantId: id, target: p.company, detail: { accountType: p.accountType, emailVerified: verified } });
      return id;
    });
    void sendTemplate(
      db,
      'welcome',
      p.email,
      { name: p.name, company: p.company, loginUrl: dashUrl('/admin'), accountType: p.accountType, integrateUrl: dashUrl('/admin/integrate'), docsUrl: dashUrl('/admin/developers'), settingsUrl: dashUrl('/admin/integrations') },
      { locale: p.locale, userId },
    );
    await startSession(db, c, userId);
    return { ...(await mePayload(db, { id: userId, email: p.email, name: p.name, role: 'MERCHANT' })), tenantId };
  }

  const sendSignupCode = async (p: PendingSignup) => {
    const { id, code } = await issueCode(db, 'signup', p.email, { payload: p });
    await sendTemplate(db, 'signup_code', p.email, { name: p.name, code, minutes: CODE_MINUTES }, { locale: p.locale, force: true });
    return id;
  };

  app.post('/auth/signup', async (c) => {
    const ip = clientIp(c);
    const lim = signupsByIp.get(ip);
    if (lim && lim.n >= 5 && lim.until > Date.now()) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many sign-ups from this network. Try again later.' } }, 429);
    }
    const settings = await platformSettings(db);
    if (!settings.signupsOpen) throw new ApiError(403, 'signups_closed', 'New sign-ups are paused. Contact NoosGuard to open an account.');
    const body = parse(signupInput, (await readJson(c)) as Record<string, unknown>);
    const company = body.company && body.company.length >= 2 ? body.company : body.accountType === 'INDIVIDUAL' ? `${body.name} (shop)` : '';
    if (!company) throw new ApiError(400, 'company_required', 'Enter your business name.');
    const website = body.website ? normalizeWebsite(body.website) : null;
    if (body.website && !website) throw new ApiError(400, 'website_invalid', 'Enter a website like shop.example.vn, or leave it empty.');
    const email = body.email.toLowerCase();
    const [exists] = await db.query(`SELECT 1 FROM users WHERE email=$1`, [email]);
    if (exists) throw new ApiError(409, 'email_taken', 'An account with this email already exists. Sign in instead.');
    signupsByIp.set(ip, { n: (lim && lim.until > Date.now() ? lim.n : 0) + 1, until: Date.now() + 60 * 60_000 });
    const pending: PendingSignup = {
      accountType: body.accountType,
      company,
      name: body.name,
      email,
      passwordHash: hashPassword(body.password),
      website,
      industry: body.industry ?? null,
      locale: requestLocale((n) => c.req.header(n)) === 'en' ? 'en' : 'vi',
    };
    if (mailConfigured() && settings.signupEmailCode) {
      const verificationId = await sendSignupCode(pending);
      return c.json({ verify: true, verificationId, email, minutes: CODE_MINUTES }, 202);
    }
    return c.json(await createAccount(c, pending, false), 201);
  });

  app.post('/auth/signup/verify', async (c) => {
    const body = parse(z.object({ verificationId: z.string().uuid(), code: z.string().trim().max(12) }), await readJson(c));
    const r = await useCode<PendingSignup>(db, 'signup', body.verificationId, body.code.replace(/\s+/g, ''));
    return c.json(await createAccount(c, r.payload, true), 201);
  });

  /** A new code for a sign-up waiting for one (at most one a minute). */
  app.post('/auth/signup/resend', async (c) => {
    const body = parse(z.object({ verificationId: z.string().uuid() }), await readJson(c));
    const [row] = await db.query<{ payload_enc: string | null; recent: boolean }>(
      `SELECT payload_enc, (created_at > NOW() - interval '60 seconds') AS recent FROM email_codes WHERE id=$1 AND purpose='signup' AND used_at IS NULL AND expires_at > NOW() - interval '1 day'`,
      [body.verificationId],
    );
    if (!row?.payload_enc) throw new ApiError(400, 'code_invalid', 'Start the sign-up again.');
    if (row.recent) throw new ApiError(429, 'rate_limited', 'Wait a minute before asking for another code.');
    const verificationId = await sendSignupCode(JSON.parse(decryptSecret(row.payload_enc)) as PendingSignup);
    return c.json({ verificationId, minutes: CODE_MINUTES });
  });

  /** Completes a one-time password link issued by NoosGuard staff. */
  /** Self-serve password reset. Same answer whether or not the email has an
      account; `mail: false` only says this deployment cannot send email. */
  app.post('/auth/forgot', async (c) => {
    const ip = clientIp(c);
    const lim = forgotByIp.get(ip);
    if (lim && lim.n >= 5 && lim.until > Date.now()) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many requests. Try again later.' } }, 429);
    }
    forgotByIp.set(ip, { n: (lim && lim.until > Date.now() ? lim.n : 0) + 1, until: Date.now() + 60 * 60_000 });
    const body = parse(z.object({ email: z.string().trim().email().max(200) }), await readJson(c));
    if (!mailConfigured()) {
      // No email here: queue the request for staff (Ops → Inquiries), who check
      // the person and issue a one-time link. Same answer for unknown emails.
      const [u] = await db.query<{ id: string; name: string }>(`SELECT id, name FROM users WHERE email=$1 AND NOT disabled`, [body.email.toLowerCase()]);
      if (u) {
        const [open] = await db.query(`SELECT 1 FROM inquiries WHERE email=$1 AND requirement='password_reset' AND status='NEW' AND created_at > NOW() - interval '1 day'`, [body.email.toLowerCase()]);
        if (!open) {
          const reference = `NG-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${uuid().slice(0, 6).toUpperCase()}`;
          await db.query(
            `INSERT INTO inquiries (id, reference, company, email, industry, role, requirement, message, locale) VALUES ($1,$2,$3,$4,'account','account holder','password_reset',$5,$6)`,
            [uuid(), reference, u.name, body.email.toLowerCase(), 'Password reset requested on the sign-in page. Confirm it is this person (reply from this address), then issue a one-time link in Ops → Users.', c.req.header('accept-language')?.slice(0, 2) ?? null],
          );
          await audit(db, { id: u.id, label: body.email }, 'console.password_reset_requested', { detail: { queued: true } });
        }
      }
      return c.json({ mail: false, queued: true });
    }
    const [u] = await db.query<{ id: string; name: string; locale: string | null }>(`SELECT id, name, locale FROM users WHERE email=$1 AND NOT disabled`, [body.email.toLowerCase()]);
    if (u) {
      const [recent] = await db.query(`SELECT 1 FROM password_resets WHERE user_id=$1 AND created_at > NOW() - interval '2 minutes'`, [u.id]);
      if (!recent) {
        const reset = await issueReset(db, u.id, u.id);
        await audit(db, { id: u.id, label: body.email }, 'console.password_reset_requested');
        void sendTemplate(
          db,
          'password_reset',
          body.email,
          { name: u.name, resetUrl: dashUrl(reset.resetPath), ip, requestedAt: fmtWhen() },
          { locale: u.locale ?? requestLocale((n) => c.req.header(n)), userId: u.id },
        );
      }
    }
    return c.json({ mail: true });
  });

  app.post('/auth/reset', async (c) => {
    const body = parse(z.object({ token: z.string().min(10).max(200), password: z.string().min(10).max(200) }), await readJson(c));
    const userId = await db.tx(async (q) => {
      const [r] = await q.query<{ user_id: string }>(
        `UPDATE password_resets SET used_at=NOW() WHERE token_hash=$1 AND used_at IS NULL AND expires_at > NOW() RETURNING user_id`,
        [sha256Hex(body.token)],
      );
      if (!r) throw new ApiError(400, 'reset_invalid', 'This link is invalid, used or expired. Request a new one.');
      await q.query(`UPDATE users SET password_hash=$2 WHERE id=$1`, [r.user_id, hashPassword(body.password)]);
      await q.query(`DELETE FROM console_sessions WHERE user_id=$1`, [r.user_id]);
      await audit(q, { id: r.user_id, label: 'password reset link' }, 'console.password_reset');
      return r.user_id;
    });
    const [u] = await db.query<ConsoleUser>(`SELECT id, email, name, role FROM users WHERE id=$1 AND NOT disabled`, [userId]);
    if (!u) throw forbidden('This account is disabled.');
    await securityMail(db, u.id, 'password_changed', { ip: clientIp(c), how: 'reset_link' }, (n) => c.req.header(n));
    // Every session ended above; the person signs in again at their own address.
    return c.json({ ok: true, area: isPlatform(u) ? 'admin' : 'dash', loginUrl: isPlatform(u) ? opsUrl('/ops/login') : dashUrl('/admin/login') });
  });

  /* ----------------------------------------------------- authenticated */

  /** Ends this browser's session; also fine when there is none (a reopened page calls it). */
  app.post('/auth/logout', async (c) => {
    if (c.req.header('x-noosguard-console') !== '1') throw forbidden('Missing console request header.');
    const token = getCookie(c, COOKIE);
    if (token) await db.query(`DELETE FROM console_sessions WHERE token_hash=$1`, [sha256Hex(token)]);
    deleteCookie(c, COOKIE, { path: '/' });
    // No Clear-Site-Data: in a browser with a large cache it can hold this
    // response for a long time and sign-out looks broken. API answers are
    // never cached (no-store), so there is nothing to clear.
    return c.json({ ok: true });
  });

  /** Who is signed in on this host, without a 401 when nobody is (the console asks on every load). */
  app.get('/auth/state', async (c) => {
    const token = getCookie(c, COOKIE);
    if (!token) return c.json({ user: null });
    const [u] = await db.query<ConsoleUser>(
      `SELECT u.id, u.email, u.name, u.role FROM console_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash=$1 AND s.expires_at > NOW() AND COALESCE(s.last_seen_at, s.created_at) > NOW() - ($2 || ' minutes')::interval AND NOT u.disabled`,
      [sha256Hex(token), String(IDLE_MINUTES)],
    );
    return c.json(u ? await mePayload(db, u) : { user: null });
  });

  app.use('*', async (c, next) => {
    const token = getCookie(c, COOKIE);
    if (!token) throw unauthorized();
    const [u] = await db.query<ConsoleUser>(
      `SELECT u.id, u.email, u.name, u.role FROM console_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash=$1 AND s.expires_at > NOW() AND COALESCE(s.last_seen_at, s.created_at) > NOW() - ($2 || ' minutes')::interval AND NOT u.disabled`,
      [sha256Hex(token), String(IDLE_MINUTES)],
    );
    if (!u) throw unauthorized('Session expired. Please sign in again.');
    void db
      .query(`UPDATE console_sessions SET last_seen_at=NOW() WHERE token_hash=$1 AND (last_seen_at IS NULL OR last_seen_at < NOW() - interval '1 minute')`, [sha256Hex(token)])
      .catch(() => undefined);
    if (c.req.method !== 'GET' && c.req.header('x-noosguard-console') !== '1') {
      throw forbidden('Missing console request header.');
    }
    c.set('user', u);
    // Shared demo accounts may explore and operate, but not take account-wide
    // actions that would lock other judges out or break the shop integration.
    if (env.demoMode && DEMO_ACCOUNTS.includes(u.email) && c.req.method !== 'GET' && DEMO_LOCKED.some((r) => r.test(c.req.path))) {
      throw forbidden('This shared demo account cannot change passwords, members, API keys, webhooks or business status. Create your own business to try these.');
    }
    await next();
    // Customer identities only for people with customers.pii (see lib/pii.ts).
    if (!(c.res.headers.get('content-type') ?? '').includes('application/json') || c.req.path.includes('/auth/')) return;
    const text = await c.res.clone().text();
    if (!PII_KEYS_RE.test(text)) return;
    let pii = false;
    if (isPlatform(u) && /\/ops\//.test(c.req.path)) pii = STAFF_PERMISSIONS[u.role as StaffRole].includes('customers.pii');
    else {
      try {
        pii = (await tenantContext(db, c, u)).can('customers.pii');
      } catch {
        pii = false;
      }
    }
    if (pii) return;
    const refs = new Map<string, string>();
    const masked = maskText(JSON.stringify(maskDeep(JSON.parse(text), refs)), refs);
    const headers = new Headers(c.res.headers);
    headers.delete('content-length');
    c.res = new Response(masked, { status: c.res.status, headers });
  });

  app.get('/auth/me', async (c) => c.json(await mePayload(db, c.get('user'))));

  /* ------------------------------------------------ account security */

  app.get('/auth/2fa', async (c) => {
    const [u] = await db.query<{ totp_enabled_at: string | null; codes: number }>(
      `SELECT totp_enabled_at, COALESCE(array_length(recovery_codes, 1), 0) AS codes FROM users WHERE id=$1`,
      [c.get('user').id],
    );
    return c.json({ enabled: Boolean(u.totp_enabled_at), enabledAt: u.totp_enabled_at, recoveryCodesLeft: Number(u.codes) });
  });

  /** Step 1: a new secret for the authenticator app (not active until a code confirms it). */
  app.post('/auth/2fa/setup', async (c) => {
    const u = c.get('user');
    // Shared jury accounts: one person must not lock the others out.
    if (isJudge(u.email)) throw new ApiError(403, 'shared_account', 'This is a shared jury account: its email, password and two-step sign-in cannot be changed.');
    const [cur] = await db.query<{ totp_enabled_at: string | null }>(`SELECT totp_enabled_at FROM users WHERE id=$1`, [u.id]);
    if (cur.totp_enabled_at) throw conflict('Two-step sign-in is already on. Turn it off first to change the app.');
    const secret = newTotpSecret();
    await db.query(`UPDATE users SET totp_secret_enc=$2 WHERE id=$1`, [u.id, encryptSecret(secret)]);
    const uri = otpauthUri(secret, u.email);
    // The QR is drawn here and sent inline: the secret never goes into a URL (logs, caches).
    return c.json({ secret, uri, qr: qrDataUrl(uri) });
  });

  /** Step 2: the first code turns it on and returns ten one-time recovery codes (shown once). */
  app.post('/auth/2fa/enable', async (c) => {
    const u = c.get('user');
    // Shared jury accounts: one person must not lock the others out.
    if (isJudge(u.email)) throw new ApiError(403, 'shared_account', 'This is a shared jury account: its email, password and two-step sign-in cannot be changed.');
    const body = parse(z.object({ code: z.string().trim().regex(/^\d{6}$/) }), await readJson(c));
    const [row] = await db.query<{ totp_secret_enc: string | null; totp_enabled_at: string | null }>(`SELECT totp_secret_enc, totp_enabled_at FROM users WHERE id=$1`, [u.id]);
    if (row.totp_enabled_at) throw conflict('Two-step sign-in is already on.');
    if (!row.totp_secret_enc || !verifyTotp(decryptSecret(row.totp_secret_enc), body.code)) throw badRequest('That code is not right. Check the time on your phone and try the newest code.');
    const codes = Array.from({ length: 10 }, () => randomToken(8).replace(/[^A-Za-z0-9]/g, '').slice(0, 10).toUpperCase());
    await db.query(`UPDATE users SET totp_enabled_at=NOW(), recovery_codes=$2 WHERE id=$1`, [u.id, codes.map((x) => sha256Hex(x))]);
    // Other sessions were opened without the second step: end them.
    const token = getCookie(c, COOKIE);
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1 AND token_hash <> $2`, [u.id, token ? sha256Hex(token) : '']);
    await db.query(`UPDATE console_sessions SET mfa=true WHERE user_id=$1`, [u.id]);
    await audit(db, { id: u.id, label: u.email }, 'account.2fa_enabled');
    await securityMail(db, u.id, 'twofa_on', {}, (n) => c.req.header(n));
    return c.json({ recoveryCodes: codes });
  });

  app.post('/auth/2fa/disable', async (c) => {
    const u = c.get('user');
    const body = parse(z.object({ password: z.string().min(1).max(200), code: z.string().trim().max(20) }), await readJson(c));
    const [row] = await db.query<{ password_hash: string; totp_secret_enc: string | null }>(`SELECT password_hash, totp_secret_enc FROM users WHERE id=$1`, [u.id]);
    if (!verifyPassword(body.password, row.password_hash) || !row.totp_secret_enc || !verifyTotp(decryptSecret(row.totp_secret_enc), body.code)) {
      throw badRequest('Password or code is not right.');
    }
    const [req] = await db.query(
      `SELECT 1 FROM tenant_members m JOIN tenants t ON t.id=m.tenant_id WHERE m.user_id=$1 AND t.require_2fa LIMIT 1`,
      [u.id],
    );
    if (req) throw conflict('A business you belong to requires two-step sign-in, so it cannot be turned off.');
    await db.query(`UPDATE users SET totp_enabled_at=NULL, totp_secret_enc=NULL, recovery_codes='{}' WHERE id=$1`, [u.id]);
    await audit(db, { id: u.id, label: u.email }, 'account.2fa_disabled');
    await securityMail(db, u.id, 'twofa_off', {}, (n) => c.req.header(n));
    return c.json({ ok: true });
  });

  app.get('/auth/sessions', async (c) => {
    const token = getCookie(c, COOKIE);
    const rows = await db.query(
      `SELECT id, ip, user_agent, created_at, last_seen_at, expires_at, mfa, (token_hash = $2) AS current
       FROM console_sessions WHERE user_id=$1 AND expires_at > NOW() ORDER BY created_at DESC`,
      [c.get('user').id, token ? sha256Hex(token) : ''],
    );
    const logins = await db.query(
      `SELECT ok, reason, ip, user_agent, created_at FROM login_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20`,
      [c.get('user').id],
    );
    return c.json({ sessions: rows, logins });
  });

  app.post('/auth/sessions/:id/revoke', async (c) => {
    const n = await db.query(`DELETE FROM console_sessions WHERE id=$1 AND user_id=$2 RETURNING id`, [c.req.param('id'), c.get('user').id]);
    if (!n.length) throw notFound('Session not found.');
    return c.json({ ok: true });
  });

  app.post('/auth/password', async (c) => {
    const u = c.get('user');
    // Shared jury accounts: one person must not lock the others out.
    if (isJudge(u.email)) throw new ApiError(403, 'shared_account', 'This is a shared jury account: its email, password and two-step sign-in cannot be changed.');
    const body = parse(z.object({ current: z.string(), next: z.string().min(12).max(200) }), await readJson(c));
    const [row] = await db.query<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id=$1`, [u.id]);
    if (!verifyPassword(body.current, row.password_hash)) throw badRequest('Current password is incorrect.');
    await db.query(`UPDATE users SET password_hash=$2 WHERE id=$1`, [u.id, hashPassword(body.next)]);
    // Sign out every other session of this user (keep the current one).
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1 AND token_hash <> $2`, [u.id, sha256Hex(getCookie(c, COOKIE) ?? '')]);
    await audit(db, { id: u.id, label: u.email }, 'console.password_changed');
    await securityMail(db, u.id, 'password_changed', { ip: clientIp(c), how: 'settings' }, (n) => c.req.header(n));
    return c.json({ ok: true });
  });

  /* --------------------------------------------------------- profile */

  app.patch('/auth/profile', async (c) => {
    const u = c.get('user');
    const body = parse(z.object({ name: z.string().trim().min(2).max(120).optional(), locale: z.enum(['vi', 'en']).optional() }), await readJson(c));
    if (body.name !== undefined) await db.query(`UPDATE users SET name=$2 WHERE id=$1`, [u.id, body.name]);
    if (body.locale !== undefined) await db.query(`UPDATE users SET locale=$2 WHERE id=$1`, [u.id, body.locale]);
    await audit(db, { id: u.id, label: u.email }, 'account.profile_updated', { detail: { name: body.name !== undefined, locale: body.locale } });
    const [fresh] = await db.query<ConsoleUser>(`SELECT id, email, name, role FROM users WHERE id=$1`, [u.id]);
    return c.json(await mePayload(db, fresh));
  });

  app.put('/auth/avatar', async (c) => {
    const u = c.get('user');
    const body = parse(z.object({ image: z.string().min(20).max(1_500_000) }), await readJson(c));
    const id = await saveMedia(db, 'avatar', body.image, u.id);
    const [old] = await db.query<{ avatar_id: string | null }>(`SELECT avatar_id FROM users WHERE id=$1`, [u.id]);
    await db.query(`UPDATE users SET avatar_id=$2 WHERE id=$1`, [u.id, id]);
    if (old?.avatar_id) await db.query(`DELETE FROM media WHERE id=$1`, [old.avatar_id]);
    await audit(db, { id: u.id, label: u.email }, 'account.avatar_updated');
    return c.json({ avatarUrl: mediaUrl(id) });
  });

  app.delete('/auth/avatar', async (c) => {
    const u = c.get('user');
    const [old] = await db.query<{ avatar_id: string | null }>(`SELECT avatar_id FROM users WHERE id=$1`, [u.id]);
    await db.query(`UPDATE users SET avatar_id=NULL WHERE id=$1`, [u.id]);
    if (old?.avatar_id) await db.query(`DELETE FROM media WHERE id=$1`, [old.avatar_id]);
    return c.json({ avatarUrl: null });
  });

  /** Images for signed-in people (avatars, logos), by unguessable id. */
  app.get('/media/:id', async (c) => {
    const m = await loadMedia(db, c.req.param('id'));
    if (!m) throw notFound('Image not found.');
    return new Response(new Uint8Array(m.bytes), {
      headers: {
        'content-type': m.mime,
        'cache-control': 'private, max-age=86400, immutable',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      },
    });
  });

  /** Step 1 of an email change: password, then a code to the new address. */
  app.post('/auth/email', async (c) => {
    const u = c.get('user');
    // Shared jury accounts: one person must not lock the others out.
    if (isJudge(u.email)) throw new ApiError(403, 'shared_account', 'This is a shared jury account: its email, password and two-step sign-in cannot be changed.');
    const body = parse(z.object({ newEmail: z.string().trim().email().max(200), password: z.string().min(1).max(200) }), await readJson(c));
    const newEmail = body.newEmail.toLowerCase();
    if (emailChangeByUser.blocked(u.id)) throw new ApiError(429, 'rate_limited', 'Too many email changes. Try again in an hour.');
    const [row] = await db.query<{ password_hash: string; locale: string | null }>(`SELECT password_hash, locale FROM users WHERE id=$1`, [u.id]);
    if (!verifyPassword(body.password, row.password_hash)) throw badRequest('Current password is incorrect.');
    if (newEmail === u.email.toLowerCase()) throw badRequest('This is already your email.');
    const [taken] = await db.query(`SELECT 1 FROM users WHERE email=$1`, [newEmail]);
    if (taken) throw new ApiError(409, 'email_taken', 'Another account uses this email.');
    if (!mailConfigured()) throw new ApiError(503, 'mail_off', 'Email is not configured here, so a new address cannot be confirmed. Ask NoosGuard support.');
    emailChangeByUser.hit(u.id);
    const { id, code } = await issueCode(db, 'email_change', newEmail, { userId: u.id, payload: { newEmail } });
    await sendTemplate(db, 'email_change_code', newEmail, { name: u.name, code, minutes: CODE_MINUTES, newEmail }, { locale: row.locale, userId: u.id, force: true });
    await audit(db, { id: u.id, label: u.email }, 'account.email_change_requested', { detail: { to: newEmail } });
    return c.json({ verificationId: id, email: newEmail, minutes: CODE_MINUTES });
  });

  /** Step 2: the code from the new address switches the sign-in email. */
  app.post('/auth/email/verify', async (c) => {
    const u = c.get('user');
    const body = parse(z.object({ verificationId: z.string().uuid(), code: z.string().trim().max(12) }), await readJson(c));
    const r = await useCode<{ newEmail: string }>(db, 'email_change', body.verificationId, body.code.replace(/\s+/g, ''), u.id);
    const newEmail = r.payload.newEmail;
    const [taken] = await db.query(`SELECT 1 FROM users WHERE email=$1`, [newEmail]);
    if (taken) throw new ApiError(409, 'email_taken', 'Another account uses this email.');
    const [row] = await db.query<{ email: string; name: string; locale: string | null }>(`SELECT email, name, locale FROM users WHERE id=$1`, [u.id]);
    await db.query(`UPDATE users SET email=$2, email_verified_at=NOW() WHERE id=$1`, [u.id, newEmail]);
    await audit(db, { id: u.id, label: newEmail }, 'account.email_changed', { detail: { from: row.email, to: newEmail } });
    const data = { name: row.name, oldEmail: row.email, newEmail, when: fmtWhen(), accountUrl: accountUrlFor(u) };
    void sendTemplate(db, 'email_changed', row.email, data, { locale: row.locale, userId: u.id });
    void sendTemplate(db, 'email_changed', newEmail, data, { locale: row.locale, userId: u.id });
    return c.json(await mePayload(db, { ...u, email: newEmail }));
  });

  /* ------------------------------------------------------- businesses */

  app.get('/tenants', async (c) => {
    const u = c.get('user');
    const rows = await db.query(
      `SELECT t.id, t.slug, t.name, t.kind, t.account_type, t.suspended_at, t.suspended_reason, t.status, t.plan, t.industry, t.website, t.country, t.monthly_volume,
         t.onboarding, t.modules, t.publishable_key, t.publishable_key_live, t.webhook_url, t.allowed_origins,
         t.pulse_config, t.created_at, t.require_2fa, t.logo_id, t.legal_name, t.tax_id, t.address, t.phone, t.support_email, m.role AS member_role, r.name AS custom_role, r.permissions AS custom_permissions,
         (t.webhook_secret_enc IS NOT NULL) AS has_webhook_secret,
         (SELECT COUNT(*) FROM api_keys k WHERE k.tenant_id=t.id AND k.revoked_at IS NULL) AS active_keys,
         (SELECT COUNT(*) FROM sites s WHERE s.tenant_id=t.id) AS sites,
         (SELECT COUNT(*) FROM devices d WHERE d.tenant_id=t.id AND d.status='ACTIVE') AS active_devices,
         (SELECT COUNT(*) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.created_at > NOW() - interval '24 hours') AS sessions_24h
       FROM tenants t LEFT JOIN tenant_members m ON m.tenant_id = t.id AND m.user_id = $1
       LEFT JOIN tenant_roles r ON r.id = m.custom_role_id
       ${isPlatform(u) ? '' : 'WHERE m.user_id IS NOT NULL'} ORDER BY t.created_at`,
      [u.id],
    );
    // What this person may do in each business (the dashboard hides what they cannot; the server still checks).
    const withPerms = rows.map((r) => {
      const row = r as { member_role: string | null; custom_permissions: string[] | null; suspended_at: string | null };
      const own = row.member_role === 'CUSTOM' ? (row.custom_permissions ?? []) : row.member_role ? MEMBER_PERMISSIONS[row.member_role as BuiltinMemberRole] : [];
      const staff = isPlatform(u) ? STAFF_PERMISSIONS[u.role as StaffRole] : [];
      let permissions = [...new Set([...own, ...staff])];
      if (row.suspended_at && !isPlatform(u)) permissions = permissions.filter((p) => p === 'sessions.read' || p === 'audit.read' || p === 'customers.pii');
      return { ...r, logo_url: mediaUrl((r as { logo_id: string | null }).logo_id), permissions };
    });
    return c.json({ tenants: withPerms, pulseDefaults: DEFAULT_PULSE });
  });

  app.post('/tenants', async (c) => {
    const u = c.get('user');
    // Each business can run heavy Lab jobs; cap how many one person creates (E-07).
    if (!isPlatform(u)) {
      const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM tenant_members WHERE user_id=$1 AND role='OWNER'`, [u.id]);
      const cap = (await platformSettings(db)).maxBusinessesPerOwner;
      if (Number(n) >= cap || createBusinessByUser.blocked(u.id)) {
        throw badRequest(`Business limit reached for this account (${cap}). Contact NoosGuard to raise it.`);
      }
      createBusinessByUser.hit(u.id);
    }
    const body = parse(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]{2,40}$/).optional(),
        name: z.string().min(2).max(120),
        website: z.string().max(200).optional(),
        industry: z.string().max(80).optional(),
      }),
      await readJson(c),
    );
    if (u.role !== 'PLATFORM_ADMIN' && u.role !== 'MERCHANT') throw forbidden('Your role cannot create businesses.');
    const id = await db.tx(async (q) => {
      const tid = await createTenant(q, { id: u.id, label: u.email }, {
        slug: body.slug ?? `${slugify(body.name)}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`,
        name: body.name,
        allowedOrigins: [],
      });
      await q.query(
        `UPDATE tenants SET status='ONBOARDING', website=$2, industry=$3, publishable_key_live=$4, onboarding='{"profile": true}'::jsonb WHERE id=$1`,
        [tid, body.website ?? null, body.industry ?? null, `ngp_live_${randomToken(16)}`],
      );
      if (u.role === 'MERCHANT') {
        await q.query(`INSERT INTO tenant_members (tenant_id, user_id, role) VALUES ($1,$2,'OWNER')`, [tid, u.id]);
      }
      return tid;
    });
    return c.json({ id }, 201);
  });

  app.patch('/tenants/:id', async (c) => {
    const t = await ctx(c);
    t.require('manage');
    const body = parse(
      z.object({
        name: z.string().min(2).max(120).optional(),
        legalName: z.string().trim().max(200).nullable().optional(),
        taxId: z.string().trim().max(40).nullable().optional(),
        address: z.string().trim().max(300).nullable().optional(),
        phone: z.string().trim().max(40).regex(/^[0-9+().\s-]*$/, 'Use digits, spaces and + ( ) - only.').nullable().optional(),
        supportEmail: z.string().trim().email().max(200).nullable().optional().or(z.literal('').transform(() => null)),
        accountType: z.enum(['BUSINESS', 'INDIVIDUAL']).optional(),
        industry: z.string().max(80).nullable().optional(),
        website: z.string().max(200).nullable().optional(),
        country: z.string().length(2).optional(),
        monthlyVolume: z.string().max(40).nullable().optional(),
        plan: z.enum(['starter', 'business', 'enterprise']).optional(),
        status: z.enum(['ONBOARDING', 'SANDBOX', 'LIVE']).optional(),
        modules: z.object({ noosid: z.boolean(), pulse: z.boolean(), shield: z.boolean(), ai: z.boolean() }).optional(),
        onboarding: z.record(z.string(), z.boolean()).optional(),
        webhookUrl: z.string().url().nullable().optional(),
        requireTwoFactor: z.boolean().optional(),
        allowedOrigins: z.array(z.string().url()).max(20).optional(),
        pulseConfig: z
          .object({
            deviceDistinctCards: z.number().int().min(2).max(50),
            deviceWindowSeconds: z.number().int().min(60).max(86400),
            binAttempts: z.number().int().min(3).max(1000),
            binWindowSeconds: z.number().int().min(10).max(3600),
          })
          .optional(),
      }),
      await readJson(c),
    );
    const id = t.tenant.id;
    const set = async (col: string, val: unknown, cast = '') =>
      db.query(`UPDATE tenants SET ${col}=$2${cast} WHERE id=$1`, [id, val]);
    if (body.name !== undefined) await set('name', body.name);
    if (body.legalName !== undefined) await set('legal_name', body.legalName || null);
    if (body.taxId !== undefined) await set('tax_id', body.taxId || null);
    if (body.address !== undefined) await set('address', body.address || null);
    if (body.phone !== undefined) await set('phone', body.phone || null);
    if (body.supportEmail !== undefined) await set('support_email', body.supportEmail || null);
    if (body.accountType !== undefined) await set('account_type', body.accountType);
    if (body.industry !== undefined) await set('industry', body.industry);
    if (body.website !== undefined) await set('website', body.website);
    if (body.country !== undefined) await set('country', body.country.toUpperCase());
    if (body.monthlyVolume !== undefined) await set('monthly_volume', body.monthlyVolume);
    if (body.plan !== undefined) await set('plan', body.plan);
    if (body.status !== undefined) await set('status', body.status);
    if (body.modules) await set('modules', JSON.stringify(body.modules), '::jsonb');
    if (body.onboarding) {
      await db.query(`UPDATE tenants SET onboarding = onboarding || $2::jsonb WHERE id=$1`, [id, JSON.stringify(body.onboarding)]);
    }
    if (body.webhookUrl !== undefined) {
      if (body.webhookUrl) {
        try {
          validateWebhookUrl(body.webhookUrl);
        } catch (err) {
          throw badRequest(err instanceof Error ? err.message : 'Invalid webhook URL.');
        }
      }
      await set('webhook_url', body.webhookUrl);
    }
    if (body.requireTwoFactor !== undefined) {
      if (t.memberRole !== 'OWNER' && t.user.role !== 'PLATFORM_ADMIN') throw forbidden('Only an owner can change the two-step sign-in rule.');
      const [me2] = await db.query(`SELECT 1 FROM users WHERE id=$1 AND totp_enabled_at IS NOT NULL`, [t.user.id]);
      if (body.requireTwoFactor && !me2) throw badRequest('Turn on two-step sign-in for your own account first, so you are not locked out.');
      await set('require_2fa', body.requireTwoFactor);
    }
    if (body.allowedOrigins) await set('allowed_origins', body.allowedOrigins);
    if (body.pulseConfig) await set('pulse_config', JSON.stringify(body.pulseConfig), '::jsonb');
    await audit(db, t.actor, 'tenant.updated', { tenantId: id, detail: body as Record<string, unknown> });
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ sites */

  app.get('/tenants/:id/sites', async (c) => {
    const t = await ctx(c);
    return c.json({ sites: await db.query(`SELECT * FROM sites WHERE tenant_id=$1 ORDER BY created_at`, [t.tenant.id]) });
  });

  app.post('/tenants/:id/sites', async (c) => {
    const t = await ctx(c);
    t.require('manage');
    const body = parse(
      z.object({
        name: z.string().trim().min(2).max(120),
        domain: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^(https?:\/\/)?[a-z0-9.-]+(:\d+)?$/, 'Use a domain such as shop.example.com'),
        platform: z.enum(['custom', 'shopify', 'woocommerce', 'haravan', 'sapo', 'amazoo', 'mobile']).default('custom'),
      }),
      await readJson(c),
    );
    const id = uuid();
    const domain = body.domain.replace(/^https?:\/\//, '');
    await db.query(`INSERT INTO sites (id, tenant_id, name, domain, platform) VALUES ($1,$2,$3,$4,$5)`, [
      id,
      t.tenant.id,
      body.name,
      domain,
      body.platform,
    ]);
    await db.query(`UPDATE tenants SET onboarding = onboarding || '{"site": true}'::jsonb WHERE id=$1`, [t.tenant.id]);
    // The shop's own page may use the publishable key and noosguard.js (HTTPS only;
    // localhost keeps its plain-HTTP origin for development).
    const origin = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(domain) ? `http://${domain}` : `https://${domain}`;
    await db.query(
      `UPDATE tenants SET allowed_origins = array_append(COALESCE(allowed_origins, '{}'), $2) WHERE id=$1 AND NOT ($2 = ANY(COALESCE(allowed_origins, '{}')))`,
      [t.tenant.id, origin],
    );
    await audit(db, t.actor, 'site.created', { tenantId: t.tenant.id, target: domain });
    return c.json({ id }, 201);
  });

  app.post('/tenants/:id/sites/:sid/delete', async (c) => {
    const t = await ctx(c);
    t.require('manage');
    await db.query(`DELETE FROM sites WHERE id=$1 AND tenant_id=$2`, [c.req.param('sid'), t.tenant.id]);
    await audit(db, t.actor, 'site.deleted', { tenantId: t.tenant.id, target: c.req.param('sid') });
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------- keys */

  app.get('/tenants/:id/keys', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, label, prefix, livemode, created_at, last_used_at, revoked_at, expires_at FROM api_keys WHERE tenant_id=$1 ORDER BY created_at DESC`,
      [t.tenant.id],
    );
    const [pk] = await db.query<{ publishable_key: string; publishable_key_live: string | null }>(
      `SELECT publishable_key, publishable_key_live FROM tenants WHERE id=$1`,
      [t.tenant.id],
    );
    return c.json({ keys: rows, publishable: { test: pk.publishable_key, live: pk.publishable_key_live } });
  });

  app.put('/tenants/:id/logo', async (c) => {
    const t = await ctx(c);
    t.require('manage');
    const body = parse(z.object({ image: z.string().min(20).max(1_500_000) }), await readJson(c));
    const id = await saveMedia(db, 'logo', body.image, t.actor.id);
    const [old] = await db.query<{ logo_id: string | null }>(`SELECT logo_id FROM tenants WHERE id=$1`, [t.tenant.id]);
    await db.query(`UPDATE tenants SET logo_id=$2 WHERE id=$1`, [t.tenant.id, id]);
    if (old?.logo_id) await db.query(`DELETE FROM media WHERE id=$1`, [old.logo_id]);
    await audit(db, t.actor, 'business.logo_updated', { tenantId: t.tenant.id });
    return c.json({ logoUrl: mediaUrl(id) });
  });

  app.delete('/tenants/:id/logo', async (c) => {
    const t = await ctx(c);
    t.require('manage');
    const [old] = await db.query<{ logo_id: string | null }>(`SELECT logo_id FROM tenants WHERE id=$1`, [t.tenant.id]);
    await db.query(`UPDATE tenants SET logo_id=NULL WHERE id=$1`, [t.tenant.id]);
    if (old?.logo_id) await db.query(`DELETE FROM media WHERE id=$1`, [old.logo_id]);
    return c.json({ logoUrl: null });
  });

  /** Emails the developer quickstart (API docs, steps, sample) to the person asking. */
  app.post('/tenants/:id/dev-docs', async (c) => {
    const t = await ctx(c);
    if (!mailConfigured()) throw new ApiError(503, 'mail_off', 'Email is not configured here.');
    const u = c.get('user');
    const [row] = await db.query<{ locale: string | null }>(`SELECT locale FROM users WHERE id=$1`, [u.id]);
    const ok = await sendTemplate(db, 'dev_quickstart', u.email, devQuickstartData(u.name, t.tenant.name), { locale: row?.locale, userId: u.id, force: true });
    return c.json({ ok, to: u.email });
  });

  app.post('/tenants/:id/keys', async (c) => {
    const t = await ctx(c);
    t.require('keys.manage');
    const body = parse(z.object({ label: z.string().min(2).max(80), livemode: z.boolean().default(false) }), await readJson(c));
    const [{ n: before }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM api_keys WHERE tenant_id=$1 AND label <> 'API explorer (10 min)'`, [t.tenant.id]);
    const out = await db.tx((q) => issueApiKey(q, t.actor, t.tenant.id, body.label, undefined, body.livemode));
    await db.query(`UPDATE tenants SET onboarding = onboarding || '{"keys": true}'::jsonb WHERE id=$1`, [t.tenant.id]);
    // The business's first own key: send the developer quickstart once.
    if (Number(before) === 0 && (await platformSettings(db)).devQuickstartMail) {
      const u = c.get('user');
      const [row] = await db.query<{ locale: string | null }>(`SELECT locale FROM users WHERE id=$1`, [u.id]);
      void sendTemplate(db, 'dev_quickstart', u.email, devQuickstartData(u.name, t.tenant.name), { locale: row?.locale, userId: u.id });
    }
    return c.json({ ...out, notice: 'This secret is shown once. Store it in your server-side secret manager.' }, 201);
  });

  app.post('/tenants/:id/keys/:kid/revoke', async (c) => {
    const t = await ctx(c);
    t.require('keys.manage');
    await db.query(`UPDATE api_keys SET revoked_at=NOW() WHERE id=$1 AND tenant_id=$2 AND revoked_at IS NULL`, [
      c.req.param('kid'),
      t.tenant.id,
    ]);
    await audit(db, t.actor, 'api_key.revoked', { tenantId: t.tenant.id, target: c.req.param('kid') });
    return c.json({ ok: true });
  });

  app.post('/tenants/:id/webhook-secret', async (c) => {
    const t = await ctx(c);
    t.require('webhooks.manage');
    // Default: the old secret keeps signing for 24 h, so a live shop can switch without failed webhooks.
    const body = parse(z.object({ graceHours: z.number().int().min(0).max(168).default(24) }), await readJson(c).catch(() => ({})));
    const secret = await db.tx((q) => rotateWebhookSecret(q, t.actor, t.tenant.id, undefined, body.graceHours));
    return c.json({
      secret,
      graceHours: body.graceHours,
      notice: body.graceHours
        ? `Shown once. The previous secret keeps signing for ${body.graceHours} h: deploy the new one as NOOSGUARD_WEBHOOK_SECRET before then.`
        : 'Shown once. The previous secret stopped working now. Configure the new one as NOOSGUARD_WEBHOOK_SECRET on your server.',
    });
  });

  app.post('/tenants/:id/keys/:kid/roll', async (c) => {
    const t = await ctx(c);
    t.require('keys.manage');
    const body = parse(z.object({ graceHours: z.number().int().min(1).max(168).default(24) }), await readJson(c).catch(() => ({})));
    const out = await db.tx((q) => rollApiKey(q, t.actor, t.tenant.id, c.req.param('kid'), body.graceHours));
    if (!out) throw notFound('Key not found, revoked or already expiring.');
    return c.json({ ...out, notice: `Shown once. The old key keeps working for ${body.graceHours} h; deploy this one before then.` }, 201);
  });

  app.post('/tenants/:id/webhook-test', async (c) => {
    const t = await ctx(c);
    t.require('webhooks.manage');
    await enqueueWebhook(db, t.tenant, 'ping', { by: t.user.email });
    await dispatchWebhooks(db);
    return c.json({ ok: true });
  });

  app.get('/webhooks', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, event, status, attempts, last_status_code, last_error, duration_ms, created_at, delivered_at
       FROM webhook_deliveries WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 50`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ deliveries: rows });
  });

  /* ------------------------------------------------------ integration */

  app.get('/integration', async (c) => {
    const t = await ctx(c);
    const [last] = await db.query(
      `SELECT id, results AS items, created_at FROM integration_checks WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 1`,
      [t.tenant.id, t.livemode],
    );
    const log = await db.query(
      `SELECT id, method, path, status, ms, error_code, key_prefix, sdk, created_at FROM api_request_log
       WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 100`,
      [t.tenant.id, t.livemode],
    );
    const [stats] = await db.query(
      `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status >= 400)::int AS errors,
         COALESCE(ROUND(AVG(ms)), 0)::int AS avg_ms FROM api_request_log
       WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours'`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ check: last ?? null, log, stats });
  });

  app.post('/integration/check', async (c) => {
    const t = await ctx(c);
    t.require('developers.use'); // it sends signed test webhooks to the shop
    const key = `${t.tenant.id}:${t.livemode}`;
    const lastRun = checkRuns.get(key) ?? 0;
    if (Date.now() - lastRun < 15_000) throw new ApiError(429, 'rate_limited', 'Wait a few seconds before checking again.');
    checkRuns.set(key, Date.now());
    return c.json(await runIntegrationCheck(db, t.tenant.id, t.livemode, t.user.id));
  });

  /* ---------------------------------------------------------- members */

  app.get('/tenants/:id/members', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT u.id, u.email, u.name, m.role, m.custom_role_id, r.name AS custom_role, u.last_login_at, u.disabled, m.created_at,
         (u.totp_enabled_at IS NOT NULL) AS two_factor
       FROM tenant_members m JOIN users u ON u.id = m.user_id LEFT JOIN tenant_roles r ON r.id = m.custom_role_id
       WHERE m.tenant_id=$1 ORDER BY m.created_at`,
      [t.tenant.id],
    );
    return c.json({ members: rows });
  });

  /** Adds a member. A new email gets an account with a one-time initial password. */
  app.post('/tenants/:id/members', async (c) => {
    const t = await ctx(c);
    t.require('members');
    const body = parse(
      z.object({
        email: z.string().trim().email(),
        name: z.string().trim().min(2).max(120),
        role: z.enum([...MEMBER_ROLES, 'CUSTOM']),
        customRoleId: z.string().uuid().optional(),
      }),
      await readJson(c),
    );
    let customRoleId: string | null = null;
    if (body.role === 'CUSTOM') {
      const [r] = await db.query<{ id: string; permissions: string[] }>(`SELECT id, permissions FROM tenant_roles WHERE id=$1 AND tenant_id=$2`, [body.customRoleId ?? null, t.tenant.id]);
      if (!r) throw badRequest('Pick one of this business’s custom roles.');
      // Roles carrying checker or team powers are handed out by owners only.
      if (r.permissions.some((p) => (OWNER_ONLY as string[]).includes(p)) && t.memberRole !== 'OWNER' && !t.user.role.startsWith('PLATFORM')) {
        throw forbidden('Only an owner can assign a role that can approve, review or manage the team.');
      }
      customRoleId = r.id;
    }
    // Ownership and the checker role shape governance: only an owner grants them,
    // otherwise an admin could appoint their own approver (maker = checker).
    if ((body.role === 'OWNER' || body.role === 'APPROVER') && t.memberRole !== 'OWNER' && !t.user.role.startsWith('PLATFORM')) {
      throw forbidden(`Only an owner can grant the ${body.role} role.`);
    }
    const email = body.email.toLowerCase();
    let initialPassword: string | null = null;
    const userId = await db.tx(async (q) => {
      const [existing] = await q.query<{ id: string; role: string }>(`SELECT id, role FROM users WHERE email=$1`, [email]);
      let id = existing?.id;
      if (id) {
        const [current] = await q.query<{ role: string }>(`SELECT role FROM tenant_members WHERE tenant_id=$1 AND user_id=$2`, [t.tenant.id, id]);
        if (current?.role === 'OWNER' && body.role !== 'OWNER') {
          if (t.memberRole !== 'OWNER') throw forbidden('Only an owner can change another owner’s role.');
          const [{ owners }] = await q.query<{ owners: string }>(
            `SELECT COUNT(*) AS owners FROM tenant_members WHERE tenant_id=$1 AND role='OWNER' AND user_id <> $2`,
            [t.tenant.id, id],
          );
          if (Number(owners) === 0) throw badRequest('A business needs at least one owner.');
        }
      }
      if (!id) {
        id = uuid();
        initialPassword = `${randomToken(9)}-Ng1`;
        await q.query(`INSERT INTO users (id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,'MERCHANT')`, [
          id,
          email,
          body.name,
          hashPassword(initialPassword),
        ]);
      }
      await q.query(
        `INSERT INTO tenant_members (tenant_id, user_id, role, custom_role_id) VALUES ($1,$2,$3,$4)
         ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role, custom_role_id = EXCLUDED.custom_role_id`,
        [t.tenant.id, id, body.role, customRoleId],
      );
      await audit(q, t.actor, 'member.added', { tenantId: t.tenant.id, target: email, detail: { role: body.role } });
      return id;
    });
    return c.json({ userId, initialPassword }, 201);
  });

  app.post('/tenants/:id/members/:uid/remove', async (c) => {
    const t = await ctx(c);
    t.require('members');
    const uid = c.req.param('uid');
    if (uid === t.user.id) throw badRequest('You cannot remove yourself.');
    const [target] = await db.query<{ role: string }>(`SELECT role FROM tenant_members WHERE tenant_id=$1 AND user_id=$2`, [t.tenant.id, uid]);
    if (!target) throw notFound('Member not found.');
    if (target.role === 'OWNER' && t.memberRole !== 'OWNER') throw forbidden('Only an owner can remove another owner.');
    const [{ owners }] = await db.query<{ owners: string }>(
      `SELECT COUNT(*) AS owners FROM tenant_members WHERE tenant_id=$1 AND role='OWNER' AND user_id <> $2`,
      [t.tenant.id, uid],
    );
    if (Number(owners) === 0) throw badRequest('A business needs at least one owner.');
    await db.query(`DELETE FROM tenant_members WHERE tenant_id=$1 AND user_id=$2`, [t.tenant.id, uid]);
    await audit(db, t.actor, 'member.removed', { tenantId: t.tenant.id, target: uid });
    return c.json({ ok: true });
  });

  /* ---------------------------------------------- sessions & HITL queue */

  app.get('/sessions', async (c) => {
    const t = await ctx(c);
    const review = c.req.query('review');
    const rows = await db.query(
      `SELECT * FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 ${review ? 'AND review_status = $3' : ''}
       ORDER BY created_at DESC LIMIT 100`,
      review ? [t.tenant.id, t.livemode, review] : [t.tenant.id, t.livemode],
    );
    // The review queue shows an advisory suggestion per held order; compute the
    // free model-based one for up to 25 rows that have none yet.
    if (review === 'PENDING') {
      const missing = (rows as Array<{ id: string; ai_suggestion: string | null }>).filter((r) => !r.ai_suggestion).slice(0, 25);
      for (const r of missing) {
        const d = await sessionDetail(db, { id: t.tenant.id, livemode: t.livemode }, r.id);
        if (d) r.ai_suggestion = (await explain(db, d, t.tenant.id, 'vi', false)).suggestion;
      }
    }
    return c.json({ sessions: rows.map((r) => ({ ...publicSession(r as never, t.tenant), aiSuggestion: (r as { ai_suggestion?: string | null }).ai_suggestion ?? null, cardBrand: (r as { card_brand?: string }).card_brand ?? null, cardIssuer: (r as { card_issuer?: string }).card_issuer ?? null, cardLast4: (r as { card_last4?: string }).card_last4 ?? null })) });
  });

  app.post('/sessions/:id/review', async (c) => {
    const t = await ctx(c);
    if (!t.can('review')) {
      throw forbidden('Only the business owner or approver can release or reject held orders (maker-checker).');
    }
    const body = parse(z.object({ decision: z.enum(['release', 'reject']), note: z.string().max(500).optional() }), await readJson(c));
    const [prior] = await db.query<{ ai_suggestion: string | null }>(
      `SELECT ai_suggestion FROM tx_sessions WHERE id=$1 AND tenant_id=$2 AND livemode=$3`,
      [c.req.param('id'), t.tenant.id, t.livemode],
    );
    const out = await db.tx((q) => merchantDecision(q, t.tenant, { sessionId: c.req.param('id'), ...body }, t.actor));
    // Record what the AI suggested next to what the person decided (the AI only advises).
    await audit(db, t.actor, 'review.ai_compare', {
      tenantId: t.tenant.id,
      target: c.req.param('id'),
      detail: { suggestion: prior?.ai_suggestion ?? null, decision: body.decision, agreed: prior?.ai_suggestion ? prior.ai_suggestion === body.decision : null },
    });
    void dispatchWebhooks(db);
    return c.json(out);
  });

  /** One decision, explained: layers, model contributions, history and the copilot's advice. */
  app.get('/sessions/:id/detail', async (c) => {
    const t = await ctx(c);
    const locale = c.req.query('locale') === 'en' ? 'en' : 'vi';
    const detail = await sessionDetail(db, { id: t.tenant.id, livemode: t.livemode }, c.req.param('id'));
    if (!detail) throw notFound('Session not found.');
    // Never keep the page waiting on the LLM: after 6 s show the model's own
    // explanation; Claude's finishes in the background and is cached for next time.
    const llm = explain(db, detail, t.tenant.id, locale).catch(() => null);
    const explanation = (await Promise.race([llm, new Promise<null>((r) => setTimeout(() => r(null), 6000))])) ?? (await explain(db, detail, t.tenant.id, locale, false));
    return c.json({ detail, explanation, copilot: { llm: await llmEnabled(db, t.tenant.id) }, can: { review: t.can('review'), cases: t.can('cases') } });
  });

  app.get('/devices', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, customer_ref, thumbprint, status, user_agent, enrolled_at, unlinked_at, last_signed_at
       FROM devices WHERE tenant_id=$1 AND livemode=$2 ORDER BY enrolled_at DESC LIMIT 200`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ devices: rows });
  });

  /* ------------------------------------------------------------ NoosAI */

  app.get('/ai', async (c) => {
    const t = await ctx(c);
    const counts = await windowCounts(db, t.tenant.id, t.livemode);
    const live = evaluateWindow(counts);
    const windows = await db.query(
      `SELECT id, window_start, window_end, counts, prediction, predicted_class FROM ai_windows
       WHERE tenant_id=$1 AND livemode=$2 ORDER BY window_end DESC LIMIT 60`,
      [t.tenant.id, t.livemode],
    );
    const proposals = await db.query(
      `SELECT p.*, su.email AS submitted_by_email, du.email AS decided_by_email,
         CASE WHEN p.status='APPROVED' AND p.active_until <= NOW() THEN 'EXPIRED' ELSE p.status END AS effective_status
       FROM policy_proposals p LEFT JOIN users su ON su.id=p.submitted_by LEFT JOIN users du ON du.id=p.decided_by
       WHERE p.tenant_id=$1 AND p.livemode=$2 ORDER BY p.created_at DESC LIMIT 50`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ live: { counts, prediction: live }, windows, proposals, can: { propose: t.can('propose'), approve: t.can('approve'), review: t.can('review') } });
  });

  app.post('/policies', async (c) => {
    const t = await ctx(c);
    t.require('propose');
    const body = parse(
      z.object({
        kind: z.enum(['HOLD_NEW_DEVICES', 'HOLD_ABOVE_AMOUNT']),
        params: z.record(z.string(), z.union([z.number(), z.string()])),
        rationale: z.string().min(10).max(1000),
      }),
      await readJson(c),
    );
    const id = await db.tx((q) => createManualProposal(q, t.actor, { tenantId: t.tenant.id, livemode: t.livemode, ...body }));
    return c.json({ id }, 201);
  });

  app.post('/policies/:id/submit', async (c) => {
    const p = await loadProposal(db, c.req.param('id'));
    const t = await ctx(c, p.tenant_id);
    t.require('propose');
    await db.tx((q) => submitProposal(q, t.actor, p.id));
    return c.json({ ok: true });
  });

  app.post('/policies/:id/decide', async (c) => {
    const p = await loadProposal(db, c.req.param('id'));
    const t = await ctx(c, p.tenant_id);
    if (!t.can('approve')) throw forbidden('Only the business owner or approver can activate policies (checker).');
    const body = parse(z.object({ decision: z.enum(['approve', 'reject']), note: z.string().max(500).optional() }), await readJson(c));
    await db.tx((q) => decideProposal(q, t.actor, p.id, body.decision, body.note));
    void dispatchWebhooks(db);
    return c.json({ ok: true });
  });

  /* ----------------------------------------------- NoosShield & Pulse */

  app.get('/shield', async (c) => {
    const t = await ctx(c);
    const scripts = await db.query(`SELECT * FROM shield_scripts WHERE tenant_id=$1 AND livemode=$2 ORDER BY page, first_seen`, [
      t.tenant.id,
      t.livemode,
    ]);
    const alerts = await db.query(
      `SELECT * FROM shield_alerts WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 100`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ scripts, alerts });
  });

  app.post('/shield/scripts/:id', async (c) => {
    const t = await ctx(c);
    t.require('scripts');
    const body = parse(
      z.object({ status: z.enum(['AUTHORIZED', 'BLOCKED', 'UNREVIEWED']), justification: z.string().min(3).max(500) }),
      await readJson(c),
    );
    const rows = await db.query<{ src: string }>(
      `UPDATE shield_scripts SET status=$3, justification=$4, reviewed_by=$5 WHERE id=$1 AND tenant_id=$2 AND livemode=$6 RETURNING src`,
      [c.req.param('id'), t.tenant.id, body.status, body.justification, t.user.id, t.livemode],
    );
    if (!rows[0]) throw notFound('Script not found.');
    await audit(db, t.actor, `shield.script.${body.status.toLowerCase()}`, { tenantId: t.tenant.id, target: rows[0].src, detail: body });
    return c.json({ ok: true });
  });

  app.post('/shield/alerts/:id/ack', async (c) => {
    const t = await ctx(c);
    t.require('ack');
    await db.query(`UPDATE shield_alerts SET acknowledged_by=$3, acknowledged_at=NOW() WHERE id=$1 AND tenant_id=$2 AND livemode=$4`, [
      c.req.param('id'),
      t.tenant.id,
      t.user.id,
      t.livemode,
    ]);
    await audit(db, t.actor, 'shield.alert.acknowledged', { tenantId: t.tenant.id, target: c.req.param('id') });
    return c.json({ ok: true });
  });

  app.get('/pulse', async (c) => {
    const t = await ctx(c);
    const attempts = await db.query(
      `SELECT id, card_bin, device_ref, verdict, reasons, created_at FROM pulse_attempts
       WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 100`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ attempts, config: { ...DEFAULT_PULSE, ...(t.tenant.pulse_config ?? {}) } });
  });

  /* ------------------------------------------------------ cards (manage) */

  app.post('/cards/:id', async (c) => {
    const t = await ctx(c);
    t.require('lists.manage');
    const body = parse(z.object({ status: z.enum(['OK', 'WATCH', 'BLOCKED']), reason: z.string().min(3).max(300) }), await readJson(c));
    const rows = await db.query<{ bin: string; last4: string }>(
      `UPDATE cards SET status=$3, status_reason=$4 WHERE id=$1 AND tenant_id=$2 AND livemode=$5 RETURNING bin, last4`,
      [c.req.param('id'), t.tenant.id, body.status, body.reason, t.livemode],
    );
    if (!rows[0]) throw notFound('Card not found.');
    publish(t.tenant, 'card.status', { bin: rows[0].bin, last4: rows[0].last4, status: body.status });
    await audit(db, t.actor, `card.${body.status.toLowerCase()}`, { tenantId: t.tenant.id, target: `${rows[0].bin}…${rows[0].last4}`, detail: body });
    return c.json({ ok: true });
  });

  /* ---------------------------------------------- platform users & audit */

  app.get('/users', async (c) => {
    const u = c.get('user');
    if (u.role !== 'PLATFORM_ADMIN' && u.role !== 'AUDITOR') throw forbidden('Platform staff only.');
    const rows = await db.query(
      `SELECT u.id, u.email, u.name, u.role, u.disabled, u.created_at, u.last_login_at,
         COALESCE(json_agg(json_build_object('tenant', t.name, 'role', m.role)) FILTER (WHERE m.tenant_id IS NOT NULL), '[]') AS memberships
       FROM users u LEFT JOIN tenant_members m ON m.user_id = u.id LEFT JOIN tenants t ON t.id = m.tenant_id
       GROUP BY u.id ORDER BY u.created_at`,
    );
    return c.json({ users: rows });
  });

  app.post('/users', async (c) => {
    const u = c.get('user');
    if (u.role !== 'PLATFORM_ADMIN') throw forbidden('Platform admins only.');
    const body = parse(
      z.object({
        email: z.string().email(),
        name: z.string().min(2).max(120),
        role: z.enum(['PLATFORM_ADMIN', 'FRAUD_ANALYST', 'AUDITOR']),
        password: z.string().min(12).max(200),
      }),
      await readJson(c),
    );
    const id = uuid();
    await db.query(`INSERT INTO users (id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,$5)`, [
      id,
      body.email.toLowerCase(),
      body.name,
      hashPassword(body.password),
      body.role,
    ]);
    await audit(db, { id: u.id, label: u.email }, 'user.created', { target: body.email, detail: { role: body.role } });
    return c.json({ id }, 201);
  });

  app.post('/users/:id/disable', async (c) => {
    const u = c.get('user');
    if (u.role !== 'PLATFORM_ADMIN') throw forbidden('Platform admins only.');
    if (c.req.param('id') === u.id) throw badRequest('You cannot disable your own account.');
    await db.query(`UPDATE users SET disabled=TRUE WHERE id=$1`, [c.req.param('id')]);
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [c.req.param('id')]);
    await audit(db, { id: u.id, label: u.email }, 'user.disabled', { target: c.req.param('id') });
    return c.json({ ok: true });
  });

  app.get('/audit', async (c) => {
    const u = c.get('user');
    const csv = c.req.query('format') === 'csv';
    const limit = csv ? 5000 : 200;
    let rows: Array<Record<string, unknown>>;
    if (u.role === 'PLATFORM_ADMIN' || u.role === 'AUDITOR') {
      const tenant = c.req.query('tenant');
      rows = tenant
        ? await db.query(`SELECT * FROM audit_events WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT ${limit}`, [tenant])
        : await db.query(`SELECT * FROM audit_events ORDER BY created_at DESC LIMIT ${limit}`);
    } else {
      const t = await ctx(c);
      t.require('audit');
      rows = await db.query(`SELECT * FROM audit_events WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT ${limit}`, [t.tenant.id]);
    }
    if (!csv) return c.json({ events: rows });
    // Cells that start with = + - @ are prefixed so spreadsheets never run them as formulas.
    const cell = (v: unknown) => {
      let s = v == null ? '' : typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v instanceof Date ? v.toISOString() : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const cols = ['created_at', 'actor_label', 'action', 'target', 'tenant_id', 'detail'];
    const body = [cols.join(','), ...rows.map((r) => cols.map((k) => cell(r[k])).join(','))].join('\r\n');
    return new Response(body, {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="noosguard-audit.csv"', 'cache-control': 'no-store' },
    });
  });


  app.route('/', insightsRoutes(db));
  app.route('/', labRoutes(db));
  app.route('/', mlRoutes(db));
  app.route('/', opsRoutes(db));
  app.route('/settings', settingsRoutes(db));
  app.route('/assistant', assistantRoutes(db));
  app.route('/cases', caseRoutes(db));
  app.route('/dev', developerRoutes(db));
  app.route('/team', teamRoutes(db));
  app.route('/transactions', transactionRoutes(db));
  app.route('/ops', platformRoutes(db));
  app.route('/ops', opsPlatformRoutes(db));

  return app;
}
