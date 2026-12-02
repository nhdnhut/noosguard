import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, isPlatform } from '../lib/access';
import { STAFF_PERMISSIONS, type StaffRole } from '../lib/permissions';
import { dashUrl, mailStatus, opsUrl } from '../services/mail';
import { CUSTOM_PLACEHOLDERS, CUSTOM_TONES, LOGO_PATH, MAIL_KINDS, mailLinks, renderCustom, renderMail, sampleData, unknownPlaceholders, type CustomTemplate, type CustomVars, type MailKind } from '../services/mailTemplates';
import fs from 'node:fs';

let logoData: string | null = null;
const previewLogo = () => (logoData ??= `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`);
import { deliverAndLog, fmtWhen, sendTemplate, undeliverable } from '../services/mailer';
import { hashPassword, randomToken, uuid } from '../lib/crypto';
import { ApiError, badRequest, conflict, forbidden, notFound, parse, readJson } from '../lib/http';
import { audit } from '../services/audit';
import { statusReport } from '../services/monitor';
import { opsHealth } from '../services/opsAlerts';
import { mapData, mapSessions } from '../services/map';
import { issueReset } from '../services/passwords';
import { artifactFile, queueRun, runnerConfigured } from './testruns';
import { sessionDetail } from '../services/insight';
import { explain } from '../services/copilot';

/* NoosGuard platform administration (admin.noosguard…/ops → /api/ops/*).
   Cross-tenant views of accounts, users, NoosID users, transactions and
   connections. Every route needs a platform staff role; writes need
   PLATFORM_ADMIN. Merchant users never reach this API. */

type Vars = { Variables: { user: ConsoleUser } };

const PAGE = 50;
const page = (raw: string | undefined) => Math.max(1, Math.min(10_000, Number(raw) || 1));
const like = (q: string | undefined) => (q && q.trim() ? `%${q.trim().replace(/[%_\\]/g, (m) => `\\${m}`)}%` : null);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export function platformRoutes(db: Db) {
  const app = new Hono<Vars>();

  app.use('*', async (c, next) => {
    const u = c.get('user');
    if (!u || !isPlatform(u)) throw forbidden('NoosGuard platform staff only.');
    await next();
  });
  const admin = (u: ConsoleUser) => {
    if (u.role !== 'PLATFORM_ADMIN') throw forbidden('Platform admins only.');
    return { id: u.id, label: `${u.email} (PLATFORM_ADMIN)` };
  };

  /* --------------------------------------------------------- overview */

  app.get('/overview', async (c) => {
    const [counts] = await db.query<Record<string, string>>(
      `SELECT
         (SELECT COUNT(*) FROM tenants) AS accounts,
         (SELECT COUNT(*) FROM tenants WHERE status='LIVE' AND suspended_at IS NULL) AS live_accounts,
         (SELECT COUNT(*) FROM tenants WHERE suspended_at IS NOT NULL) AS suspended_accounts,
         (SELECT COUNT(*) FROM tenants WHERE created_at > NOW() - interval '7 days') AS new_accounts_7d,
         (SELECT COUNT(*) FROM users WHERE role='MERCHANT') AS merchant_users,
         (SELECT COUNT(*) FROM users WHERE role<>'MERCHANT') AS staff_users,
         (SELECT COUNT(*) FROM noosid_users) AS noosid_users,
         (SELECT COUNT(*) FROM tx_sessions WHERE created_at > NOW() - interval '24 hours') AS tx_24h,
         (SELECT COUNT(*) FROM tx_sessions WHERE created_at > NOW() - interval '24 hours' AND livemode) AS tx_live_24h,
         (SELECT COUNT(*) FROM tx_sessions WHERE review_status='PENDING') AS pending_review,
         (SELECT COUNT(*) FROM webhook_deliveries WHERE status='FAILED' AND created_at > NOW() - interval '24 hours') AS webhook_failed_24h,
         (SELECT COUNT(*) FROM webhook_deliveries WHERE status='DELIVERED' AND created_at > NOW() - interval '24 hours') AS webhook_ok_24h`,
    );
    const verdicts = await db.query(
      `SELECT COALESCE(verdict,'OPEN') AS verdict, COUNT(*) AS n FROM tx_sessions
       WHERE created_at > NOW() - interval '24 hours' GROUP BY 1 ORDER BY 2 DESC`,
    );
    const topAccounts = await db.query(
      `SELECT t.id, t.name, t.slug, COUNT(s.id) AS tx_24h,
         COUNT(*) FILTER (WHERE s.verdict='DENY') AS denied, COUNT(*) FILTER (WHERE s.verdict='HOLD') AS held
       FROM tenants t JOIN tx_sessions s ON s.tenant_id=t.id AND s.created_at > NOW() - interval '24 hours'
       GROUP BY t.id ORDER BY tx_24h DESC LIMIT 8`,
    );
    const signups = await db.query(
      `SELECT id, name, slug, account_type, status, created_at FROM tenants ORDER BY created_at DESC LIMIT 8`,
    );
    return c.json({ counts, verdicts, topAccounts, signups });
  });

  /* --------------------------------------------------------- accounts */

  app.get('/accounts', async (c) => {
    const q = like(c.req.query('q'));
    const status = c.req.query('status');
    const p = page(c.req.query('page'));
    const where: string[] = [];
    const args: unknown[] = [];
    if (q) {
      args.push(q);
      where.push(`(t.name ILIKE $${args.length} OR t.slug ILIKE $${args.length} OR t.website ILIKE $${args.length}
        OR EXISTS (SELECT 1 FROM tenant_members m JOIN users u ON u.id=m.user_id WHERE m.tenant_id=t.id AND u.email ILIKE $${args.length}))`);
    }
    if (status === 'SUSPENDED') where.push('t.suspended_at IS NOT NULL');
    else if (status) {
      args.push(status);
      where.push(`t.status = $${args.length} AND t.suspended_at IS NULL`);
    }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [{ total }] = await db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM tenants t ${w}`, args);
    const rows = await db.query(
      `SELECT t.id, t.name, t.slug, t.account_type, t.status, t.plan, t.website, t.created_at, t.suspended_at, t.suspended_reason,
         (SELECT u.email FROM tenant_members m JOIN users u ON u.id=m.user_id WHERE m.tenant_id=t.id AND m.role='OWNER' ORDER BY m.created_at LIMIT 1) AS owner_email,
         (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id=t.id) AS members,
         (SELECT COUNT(*) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.created_at > NOW() - interval '24 hours') AS tx_24h,
         (SELECT MAX(s.created_at) FROM tx_sessions s WHERE s.tenant_id=t.id) AS last_tx_at
       FROM tenants t ${w} ORDER BY t.created_at DESC LIMIT ${PAGE} OFFSET ${(p - 1) * PAGE}`,
      args,
    );
    return c.json({ accounts: rows, total: Number(total), page: p, pageSize: PAGE });
  });

  app.get('/accounts/:id', async (c) => {
    const id = c.req.param('id');
    if (!isUuid(id)) throw notFound('Account not found.');
    const [account] = await db.query(
      `SELECT id, name, slug, account_type, status, plan, industry, website, country, monthly_volume, modules, onboarding,
         webhook_url, allowed_origins, publishable_key, publishable_key_live, created_at, suspended_at, suspended_reason,
         (webhook_secret_enc IS NOT NULL) AS has_webhook_secret
       FROM tenants WHERE id=$1`,
      [id],
    );
    if (!account) throw notFound('Account not found.');
    const [members, sites, keys, webhooks, volume, recent] = await Promise.all([
      db.query(
        `SELECT u.id, u.email, u.name, u.disabled, u.last_login_at, m.role, m.created_at
         FROM tenant_members m JOIN users u ON u.id=m.user_id WHERE m.tenant_id=$1 ORDER BY m.created_at`,
        [id],
      ),
      db.query(`SELECT id, name, domain, platform, created_at FROM sites WHERE tenant_id=$1 ORDER BY created_at`, [id]),
      db.query(
        `SELECT id, label, prefix, livemode, created_at, last_used_at, revoked_at FROM api_keys WHERE tenant_id=$1 ORDER BY created_at DESC`,
        [id],
      ),
      db.query(
        `SELECT status, COUNT(*) AS n, MAX(created_at) AS last_at FROM webhook_deliveries
         WHERE tenant_id=$1 AND created_at > NOW() - interval '7 days' GROUP BY status`,
        [id],
      ),
      db.query(
        `SELECT date_trunc('day', created_at) AS day, livemode,
           COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
           COUNT(*) FILTER (WHERE verdict='DENY') AS deny, COUNT(*) AS total
         FROM tx_sessions WHERE tenant_id=$1 AND created_at > NOW() - interval '14 days' GROUP BY 1, 2 ORDER BY 1`,
        [id],
      ),
      db.query(
        `SELECT id, order_ref, amount_cents, currency, verdict, review_status, livemode, created_at
         FROM tx_sessions WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 10`,
        [id],
      ),
    ]);
    return c.json({ account, members, sites, keys, webhooks, volume, recent });
  });

  app.post('/accounts/:id/suspend', async (c) => {
    const actor = admin(c.get('user'));
    const body = parse(z.object({ reason: z.string().trim().min(3).max(300) }), await readJson(c));
    const rows = await db.query(
      `UPDATE tenants SET suspended_at=NOW(), suspended_reason=$2 WHERE id=$1 AND suspended_at IS NULL RETURNING id`,
      [c.req.param('id'), body.reason],
    );
    if (!rows.length) throw conflict('Account not found or already suspended.');
    await audit(db, actor, 'platform.account_suspended', { tenantId: c.req.param('id'), detail: { reason: body.reason } });
    return c.json({ ok: true });
  });

  app.post('/accounts/:id/reactivate', async (c) => {
    const actor = admin(c.get('user'));
    const rows = await db.query(
      `UPDATE tenants SET suspended_at=NULL, suspended_reason=NULL WHERE id=$1 AND suspended_at IS NOT NULL RETURNING id`,
      [c.req.param('id')],
    );
    if (!rows.length) throw conflict('Account not found or not suspended.');
    await audit(db, actor, 'platform.account_reactivated', { tenantId: c.req.param('id') });
    return c.json({ ok: true });
  });

  app.patch('/accounts/:id', async (c) => {
    const actor = admin(c.get('user'));
    const body = parse(
      z.object({
        plan: z.enum(['starter', 'business', 'enterprise']).optional(),
        status: z.enum(['ONBOARDING', 'SANDBOX', 'LIVE']).optional(),
      }),
      await readJson(c),
    );
    const id = c.req.param('id');
    if (body.plan) await db.query(`UPDATE tenants SET plan=$2 WHERE id=$1`, [id, body.plan]);
    if (body.status) await db.query(`UPDATE tenants SET status=$2 WHERE id=$1`, [id, body.status]);
    await audit(db, actor, 'platform.account_updated', { tenantId: id, detail: body });
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ users */

  app.get('/users', async (c) => {
    const q = like(c.req.query('q'));
    const kind = c.req.query('kind'); // 'staff' | 'merchant' | undefined
    const p = page(c.req.query('page'));
    const where: string[] = [];
    const args: unknown[] = [];
    if (q) {
      args.push(q);
      where.push(`(u.email ILIKE $${args.length} OR u.name ILIKE $${args.length})`);
    }
    if (kind === 'staff') where.push(`u.role <> 'MERCHANT'`);
    if (kind === 'merchant') where.push(`u.role = 'MERCHANT'`);
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [{ total }] = await db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM users u ${w}`, args);
    const rows = await db.query(
      `SELECT u.id, u.email, u.name, u.role, u.disabled, u.created_at, u.last_login_at,
         COALESCE((SELECT json_agg(json_build_object('tenantId', t.id, 'tenant', t.name, 'role', m.role))
           FROM tenant_members m JOIN tenants t ON t.id=m.tenant_id WHERE m.user_id=u.id), '[]') AS memberships
       FROM users u ${w} ORDER BY u.created_at DESC LIMIT ${PAGE} OFFSET ${(p - 1) * PAGE}`,
      args,
    );
    return c.json({ users: rows, total: Number(total), page: p, pageSize: PAGE });
  });

  app.get('/users/:id', async (c) => {
    const id = c.req.param('id');
    if (!isUuid(id)) throw notFound('User not found.');
    const [user] = await db.query(
      `SELECT id, email, name, role, disabled, created_at, last_login_at FROM users WHERE id=$1`,
      [id],
    );
    if (!user) throw notFound('User not found.');
    const [memberships, sessions, activity] = await Promise.all([
      db.query(
        `SELECT t.id AS tenant_id, t.name, t.slug, m.role, m.created_at FROM tenant_members m JOIN tenants t ON t.id=m.tenant_id
         WHERE m.user_id=$1 ORDER BY m.created_at`,
        [id],
      ),
      db.query(`SELECT COUNT(*) AS n FROM console_sessions WHERE user_id=$1 AND expires_at > NOW()`, [id]),
      db.query(`SELECT action, target, tenant_id, created_at FROM audit_events WHERE actor_id=$1 ORDER BY created_at DESC LIMIT 20`, [id]),
    ]);
    return c.json({ user, memberships, activeSessions: Number((sessions[0] as { n: string }).n), activity });
  });

  app.post('/users', async (c) => {
    const actor = admin(c.get('user'));
    const body = parse(
      z.object({
        email: z.string().trim().email(),
        name: z.string().trim().min(2).max(120),
        role: z.enum(['PLATFORM_ADMIN', 'FRAUD_ANALYST', 'AUDITOR', 'SUPPORT', 'COMPLIANCE']),
      }),
      await readJson(c),
    );
    const email = body.email.toLowerCase();
    const [exists] = await db.query(`SELECT 1 FROM users WHERE email=$1`, [email]);
    if (exists) throw conflict('A user with this email already exists.');
    const id = uuid();
    // No password is chosen by the admin: the new staff member sets one via a one-time link.
    await db.query(`INSERT INTO users (id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,$5)`, [
      id,
      email,
      body.name,
      hashPassword(randomToken(32)),
      body.role,
    ]);
    const reset = await issueReset(db, id, actor.id);
    await audit(db, actor, 'platform.staff_created', { target: email, detail: { role: body.role } });
    return c.json({ id, ...reset }, 201);
  });

  app.post('/users/:id/disable', async (c) => {
    const actor = admin(c.get('user'));
    const id = c.req.param('id');
    if (id === actor.id) throw badRequest('You cannot disable your own account.');
    await db.query(`UPDATE users SET disabled=TRUE WHERE id=$1`, [id]);
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [id]);
    await audit(db, actor, 'platform.user_disabled', { target: id });
    return c.json({ ok: true });
  });

  app.post('/users/:id/enable', async (c) => {
    const actor = admin(c.get('user'));
    await db.query(`UPDATE users SET disabled=FALSE WHERE id=$1`, [c.req.param('id')]);
    await audit(db, actor, 'platform.user_enabled', { target: c.req.param('id') });
    return c.json({ ok: true });
  });

  /** One-time password link (valid 24 h). Shown to the admin once; no email provider is configured. */
  app.post('/users/:id/reset-password', async (c) => {
    const actor = admin(c.get('user'));
    const id = c.req.param('id');
    const [u] = await db.query(`SELECT 1 FROM users WHERE id=$1`, [id]);
    if (!u) throw notFound('User not found.');
    const reset = await issueReset(db, id, actor.id);
    await audit(db, actor, 'platform.password_reset_issued', { target: id });
    return c.json(reset);
  });

  app.post('/users/:id/role', async (c) => {
    const actor = admin(c.get('user'));
    const id = c.req.param('id');
    if (id === actor.id) throw badRequest('You cannot change your own role.');
    const body = parse(z.object({ role: z.enum(['PLATFORM_ADMIN', 'FRAUD_ANALYST', 'AUDITOR', 'SUPPORT', 'COMPLIANCE', 'MERCHANT']) }), await readJson(c));
    await db.query(`UPDATE users SET role=$2 WHERE id=$1`, [id, body.role]);
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [id]);
    await audit(db, actor, 'platform.user_role_changed', { target: id, detail: body });
    return c.json({ ok: true });
  });

  /** Ends every console session of this person (stolen laptop, departing employee). */
  app.post('/users/:id/logout', async (c) => {
    const actor = admin(c.get('user'));
    const n = await db.query(`DELETE FROM console_sessions WHERE user_id=$1 RETURNING token_hash`, [c.req.param('id')]);
    await audit(db, actor, 'platform.user_logged_out', { target: c.req.param('id'), detail: { sessions: n.length } });
    return c.json({ ok: true, sessions: n.length });
  });

  /** Lost phone: turn two-step sign-in off so the person can set it up again (they are logged out). */
  app.post('/users/:id/reset-2fa', async (c) => {
    const actor = admin(c.get('user'));
    const id = c.req.param('id');
    if (id === actor.id) throw badRequest('Ask another platform admin to reset your own two-step sign-in.');
    const [u] = await db.query<{ id: string; email: string; name: string; role: string; locale: string | null }>(
      `UPDATE users SET totp_enabled_at=NULL, totp_secret_enc=NULL, recovery_codes='{}' WHERE id=$1 RETURNING id, email, name, role, locale`,
      [id],
    );
    if (!u) throw notFound('User not found.');
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [id]);
    await audit(db, actor, 'platform.user_2fa_reset', { target: id });
    void sendTemplate(
      db,
      'twofa_reset',
      u.email,
      { name: u.name, when: fmtWhen(), by: c.get('user').email, accountUrl: u.role === 'MERCHANT' ? dashUrl('/admin/account') : opsUrl('/ops/account') },
      { locale: u.locale, userId: u.id, triggeredBy: actor.id },
    );
    return c.json({ ok: true });
  });

  app.post('/users/:id/memberships/:tid/remove', async (c) => {
    const actor = admin(c.get('user'));
    const { id, tid } = c.req.param();
    const [m] = await db.query<{ role: string }>(`SELECT role FROM tenant_members WHERE tenant_id=$1 AND user_id=$2`, [tid, id]);
    if (!m) throw notFound('Membership not found.');
    if (m.role === 'OWNER') {
      const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM tenant_members WHERE tenant_id=$1 AND role='OWNER'`, [tid]);
      if (Number(n) <= 1) throw badRequest('This is the only owner of the business. Add another owner first.');
    }
    await db.query(`DELETE FROM tenant_members WHERE tenant_id=$1 AND user_id=$2`, [tid, id]);
    await audit(db, actor, 'platform.membership_removed', { tenantId: tid, target: id });
    return c.json({ ok: true });
  });

  /* ---------------------------------------------------- NoosID users */

  app.get('/noosid-users', async (c) => {
    const q = like(c.req.query('q'));
    const p = page(c.req.query('page'));
    const args: unknown[] = q ? [q] : [];
    const w = q ? `WHERE (u.email ILIKE $1 OR u.handle ILIKE $1 OR u.display_name ILIKE $1)` : '';
    const [{ total }] = await db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM noosid_users u ${w}`, args);
    const rows = await db.query(
      `SELECT u.id, COALESCE(u.email, u.handle) AS email, u.handle, u.display_name, u.status, u.created_at, u.last_seen_at,
         (SELECT COUNT(*) FROM noosid_credentials k WHERE k.user_id=u.id AND k.status='ACTIVE') AS passkeys,
         (SELECT COUNT(*) FROM noosid_links l WHERE l.user_id=u.id AND l.status='ACTIVE') AS links,
         (SELECT COUNT(*) FROM noosid_approvals a WHERE a.user_id=u.id) AS approvals
       FROM noosid_users u ${w} ORDER BY u.created_at DESC LIMIT ${PAGE} OFFSET ${(p - 1) * PAGE}`,
      args,
    );
    return c.json({ users: rows, total: Number(total), page: p, pageSize: PAGE });
  });

  app.get('/noosid-users/:id', async (c) => {
    const id = c.req.param('id');
    if (!isUuid(id)) throw notFound('NoosID user not found.');
    const [user] = await db.query(
      `SELECT id, COALESCE(email, handle) AS email, handle, display_name, status, created_at, last_seen_at FROM noosid_users WHERE id=$1`,
      [id],
    );
    if (!user) throw notFound('NoosID user not found.');
    const [passkeys, links, approvals] = await Promise.all([
      db.query(
        `SELECT id, label, kind, device_type, backed_up, status, created_at, last_used_at FROM noosid_credentials WHERE user_id=$1 ORDER BY created_at`,
        [id],
      ),
      db.query(
        `SELECT l.id, t.name AS tenant, l.livemode, l.status, l.created_at FROM noosid_links l JOIN tenants t ON t.id=l.tenant_id
         WHERE l.user_id=$1 ORDER BY l.created_at DESC`,
        [id],
      ),
      db.query(
        `SELECT a.id, a.status, a.created_at, a.decided_at, t.name AS tenant, s.amount_cents, s.currency, s.order_ref
         FROM noosid_approvals a JOIN tenants t ON t.id=a.tenant_id JOIN tx_sessions s ON s.id=a.session_id
         WHERE a.user_id=$1 ORDER BY a.created_at DESC LIMIT 20`,
        [id],
      ),
    ]);
    return c.json({ user, passkeys, links, approvals });
  });

  for (const [path, status, action] of [
    ['lock', 'LOCKED', 'platform.noosid_locked'],
    ['unlock', 'ACTIVE', 'platform.noosid_unlocked'],
  ] as const) {
    app.post(`/noosid-users/:id/${path}`, async (c) => {
      const actor = admin(c.get('user'));
      const id = c.req.param('id');
      await db.query(`UPDATE noosid_users SET status=$2 WHERE id=$1`, [id, status]);
      if (status === 'LOCKED') {
        await db.query(`DELETE FROM noosid_sessions WHERE user_id=$1`, [id]);
        await db.query(`UPDATE noosid_approvals SET status='EXPIRED' WHERE user_id=$1 AND status='PENDING'`, [id]);
      }
      await audit(db, actor, action, { target: id });
      return c.json({ ok: true });
    });
  }

  /* ----------------------------------------------------- transactions */

  app.get('/transactions', async (c) => {
    const p = page(c.req.query('page'));
    const where: string[] = [];
    const args: unknown[] = [];
    const add = (sql: string, v: unknown) => {
      args.push(v);
      where.push(sql.replace('?', `$${args.length}`));
    };
    const q = c.req.query('q')?.trim();
    if (q) {
      if (isUuid(q)) add('s.id = ?', q);
      else {
        args.push(like(q), q);
        where.push(`(s.order_ref ILIKE $${args.length - 1} OR s.customer_ref ILIKE $${args.length - 1} OR s.card_last4 = $${args.length})`);
      }
    }
    if (c.req.query('tenant')) add('s.tenant_id = ?', c.req.query('tenant'));
    if (c.req.query('verdict')) add('s.verdict = ?', c.req.query('verdict'));
    if (c.req.query('review')) add('s.review_status = ?', c.req.query('review'));
    const mode = c.req.query('mode');
    if (mode === 'live' || mode === 'test') add('s.livemode = ?', mode === 'live');
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [{ total }] = await db.query<{ total: string }>(`SELECT COUNT(*) AS total FROM tx_sessions s ${w}`, args);
    const rows = await db.query(
      `SELECT s.id, s.tenant_id, t.name AS tenant, s.order_ref, s.amount_cents, s.currency, s.customer_ref, s.verdict,
         s.review_status, s.approval_method, s.livemode, s.card_brand, s.card_last4, s.reasons, s.created_at, s.decided_at
       FROM tx_sessions s JOIN tenants t ON t.id=s.tenant_id ${w}
       ORDER BY s.created_at DESC LIMIT ${PAGE} OFFSET ${(p - 1) * PAGE}`,
      args,
    );
    return c.json({ transactions: rows, total: Number(total), page: p, pageSize: PAGE });
  });

  app.get('/transactions/:id', async (c) => {
    const id = c.req.param('id');
    if (!isUuid(id)) throw notFound('Transaction not found.');
    const [tx] = await db.query(
      `SELECT s.*, t.name AS tenant, t.slug AS tenant_slug FROM tx_sessions s JOIN tenants t ON t.id=s.tenant_id WHERE s.id=$1`,
      [id],
    );
    if (!tx) throw notFound('Transaction not found.');
    const t = tx as { tenant_id: string; order_ref: string };
    const [[features], events, webhooks] = await Promise.all([
      db.query(`SELECT features, scores FROM tx_features WHERE session_id=$1`, [id]),
      db.query(
        `SELECT outcome, checkout_endpoint, signed, card_bin, created_at FROM payment_events
         WHERE tenant_id=$1 AND order_ref=$2 ORDER BY created_at`,
        [t.tenant_id, t.order_ref],
      ),
      db.query(
        `SELECT id, event, status, attempts, last_status_code, created_at, delivered_at FROM webhook_deliveries
         WHERE tenant_id=$2 AND payload->'data'->>'sessionId' = $1 ORDER BY created_at`,
        [id, t.tenant_id],
      ),
    ]);
    const detail = await sessionDetail(db, null, id);
    const explanation = detail ? await explain(db, detail, t.tenant_id, c.req.query('locale') === 'en' ? 'en' : 'vi', false) : null;
    return c.json({ transaction: tx, features: features ?? null, events, webhooks, detail, explanation });
  });

  /* ------------------------------------------------------ connections */

  app.get('/connections', async (c) => {
    const [keys, sites, failing, totals] = await Promise.all([
      db.query(
        `SELECT k.id, k.label, k.prefix, k.livemode, k.created_at, k.last_used_at, k.revoked_at, t.id AS tenant_id, t.name AS tenant
         FROM api_keys k JOIN tenants t ON t.id=k.tenant_id ORDER BY k.last_used_at DESC NULLS LAST, k.created_at DESC LIMIT 200`,
      ),
      db.query(
        `SELECT s.id, s.name, s.domain, s.platform, s.created_at, t.id AS tenant_id, t.name AS tenant
         FROM sites s JOIN tenants t ON t.id=s.tenant_id ORDER BY s.created_at DESC LIMIT 200`,
      ),
      db.query(
        `SELECT d.id, d.event, d.status, d.attempts, d.last_status_code, d.last_error, d.created_at, d.livemode,
           t.id AS tenant_id, t.name AS tenant, t.webhook_url
         FROM webhook_deliveries d JOIN tenants t ON t.id=d.tenant_id
         WHERE d.status IN ('FAILED','RETRYING') OR (d.status='PENDING' AND d.attempts > 0)
         ORDER BY d.created_at DESC LIMIT 100`,
      ),
      db.query(
        `SELECT t.id AS tenant_id, t.name AS tenant, t.webhook_url,
           COUNT(d.id) FILTER (WHERE d.status='DELIVERED') AS delivered,
           COUNT(d.id) FILTER (WHERE d.status='FAILED') AS failed,
           ROUND(AVG(d.duration_ms) FILTER (WHERE d.status='DELIVERED')) AS avg_ms
         FROM tenants t LEFT JOIN webhook_deliveries d ON d.tenant_id=t.id AND d.created_at > NOW() - interval '24 hours'
         GROUP BY t.id ORDER BY failed DESC, delivered DESC`,
      ),
    ]);
    return c.json({ keys, sites, failing, webhooks: totals });
  });

  app.post('/keys/:id/revoke', async (c) => {
    const actor = admin(c.get('user'));
    const rows = await db.query<{ tenant_id: string }>(
      `UPDATE api_keys SET revoked_at=NOW() WHERE id=$1 AND revoked_at IS NULL RETURNING tenant_id`,
      [c.req.param('id')],
    );
    if (!rows.length) throw conflict('Key not found or already revoked.');
    await audit(db, actor, 'platform.key_revoked', { tenantId: rows[0].tenant_id, target: c.req.param('id') });
    return c.json({ ok: true });
  });

  app.post('/webhooks/:id/redeliver', async (c) => {
    const actor = admin(c.get('user'));
    const rows = await db.query<{ tenant_id: string }>(
      `UPDATE webhook_deliveries SET status='PENDING', next_attempt_at=NOW() WHERE id=$1 AND status IN ('FAILED','RETRYING','PENDING') RETURNING tenant_id`,
      [c.req.param('id')],
    );
    if (!rows.length) throw conflict('Delivery not found or already delivered.');
    await audit(db, actor, 'platform.webhook_redelivered', { tenantId: rows[0].tenant_id, target: c.req.param('id') });
    return c.json({ ok: true });
  });

  /* -------------------------------------------------------------- map */

  const opsMapScope = (c: { req: { query: (k: string) => string | undefined } }) => {
    const tenant = c.req.query('tenant');
    const mode = c.req.query('mode');
    const verdict = c.req.query('verdict') ?? '';
    return {
      tenantId: tenant && /^[0-9a-f-]{36}$/i.test(tenant) ? tenant : null,
      livemode: mode === 'live' ? true : mode === 'test' ? false : null,
      range: c.req.query('range') ?? '7d',
      verdict: ['ALLOW', 'HOLD', 'DENY', 'REVIEW'].includes(verdict) ? verdict : null,
    };
  };
  app.get('/map', async (c) => c.json(await mapData(db, opsMapScope(c))));
  app.get('/map/sessions', async (c) => {
    const country = c.req.query('country') ?? '';
    if (!/^[A-Za-z]{2}$/.test(country)) return c.json({ sessions: [] });
    return c.json({ sessions: await mapSessions(db, opsMapScope(c), country, c.req.query('city') || null) });
  });

  /* ----------------------------------------------- tests and status */

  app.get('/tests', async (c) => {
    const runs = await db.query(
      `SELECT id, status, trigger, requested_by, created_at, started_at, finished_at,
         summary->'totals' AS totals, error FROM test_runs ORDER BY created_at DESC LIMIT 50`,
    );
    return c.json({ runs, runnerConfigured: runnerConfigured() });
  });

  app.post('/tests/run', async (c) => {
    const actor = admin(c.get('user'));
    if (!runnerConfigured()) throw badRequest('The e2e runner is not configured on this deployment.');
    const id = await queueRun(db, 'manual', actor.label);
    if (!id) throw conflict('A test run is already queued or running.');
    await audit(db, actor, 'platform.tests_queued', { target: id });
    return c.json({ id }, 201);
  });

  app.get('/tests/:id', async (c) => {
    const [run] = await db.query(`SELECT * FROM test_runs WHERE id=$1`, [c.req.param('id')]);
    if (!run) throw notFound('Run not found.');
    return c.json({ run });
  });

  /** Report files, videos and screenshots of a run (staff only). */
  app.get('/tests/:id/files/*', async (c) => {
    const rel = decodeURIComponent(c.req.path.split('/files/')[1] ?? '');
    const f = artifactFile(c.req.param('id'), rel);
    if (!f) throw notFound('File not found.');
    c.header('content-type', f.type);
    c.header('cache-control', 'private, max-age=3600');
    c.header('x-content-type-options', 'nosniff');
    // Reports are static HTML from our runner; still keep them from framing or scripting other origins.
    c.header('content-security-policy', "default-src 'self' 'unsafe-inline' data: blob:; frame-ancestors 'self'");
    return c.body(fs.readFileSync(f.file));
  });

  app.get('/status', async (c) => {
    const [last] = await db.query(
      `SELECT id, status, finished_at, summary->'totals' AS totals FROM test_runs WHERE status IN ('PASSED','FAILED','ERROR') ORDER BY finished_at DESC LIMIT 1`,
    );
    return c.json({ ...(await statusReport(db)), lastTestRun: last ?? null, ops: await opsHealth(db) });
  });

  /* -------------------------------------------------------- inquiries */

  app.get('/inquiries', async (c) => {
    const status = c.req.query('status');
    const args: unknown[] = [];
    const w = status && ['NEW', 'CONTACTED', 'CLOSED'].includes(status) ? (args.push(status), 'WHERE i.status=$1') : '';
    const rows = await db.query(
      `SELECT i.*, u.email AS handled_by_email FROM inquiries i LEFT JOIN users u ON u.id=i.handled_by ${w}
       ORDER BY (i.status='NEW') DESC, i.created_at DESC LIMIT 200`,
      args,
    );
    const [n] = await db.query<{ open: string }>(`SELECT COUNT(*) AS open FROM inquiries WHERE status='NEW'`);
    return c.json({ inquiries: rows, open: Number(n.open) });
  });
  app.patch('/inquiries/:id', async (c) => {
    const actor = admin(c.get('user'));
    if (!isUuid(c.req.param('id'))) throw notFound('No such inquiry.');
    const b = parse(z.object({ status: z.enum(['NEW', 'CONTACTED', 'CLOSED']), note: z.string().max(2000).optional() }), await readJson(c));
    const [row] = await db.query<{ reference: string }>(
      `UPDATE inquiries SET status=$2, note=COALESCE($3, note), handled_by=$4, handled_at=NOW() WHERE id=$1 RETURNING reference`,
      [c.req.param('id'), b.status, b.note ?? null, actor.id],
    );
    if (!row) throw notFound('No such inquiry.');
    await audit(db, actor, 'platform.inquiry_updated', { target: row.reference, detail: { status: b.status } });
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ email */

  app.get('/mail', async (c) => {
    const status = c.req.query('status');
    const kind = c.req.query('kind');
    const q = like(c.req.query('q'));
    const args: unknown[] = [];
    const w: string[] = [];
    if (status && ['SENT', 'FAILED', 'NOT_CONFIGURED', 'DISABLED'].includes(status)) w.push(`l.status=$${args.push(status)}`);
    if (kind && kind in MAIL_KINDS) w.push(`l.kind=$${args.push(kind)}`);
    if (q) w.push(`(l.to_email ILIKE $${args.push(q)} OR l.subject ILIKE $${args.length})`);
    const log = await db.query(
      `SELECT l.id, l.kind, l.to_email, l.subject, l.locale, l.status, l.error, l.created_at, t.email AS triggered_by_email
       FROM mail_log l LEFT JOIN users t ON t.id=l.triggered_by ${w.length ? `WHERE ${w.join(' AND ')}` : ''}
       ORDER BY l.created_at DESC LIMIT 200`,
      args,
    );
    const stats = await db.query<{ status: string; d1: string; d7: string }>(
      `SELECT status, COUNT(*) FILTER (WHERE created_at > NOW() - interval '1 day') AS d1, COUNT(*) AS d7
       FROM mail_log WHERE created_at > NOW() - interval '7 days' GROUP BY status`,
    );
    const settings = await db.query<{ kind: string; enabled: boolean; updated_at: string; email: string | null }>(
      `SELECT s.kind, s.enabled, s.updated_at, u.email FROM mail_settings s LEFT JOIN users u ON u.id=s.updated_by`,
    );
    const last = await db.query<{ kind: string; at: string }>(`SELECT kind, MAX(created_at) AS at FROM mail_log WHERE status='SENT' GROUP BY kind`);
    const kinds = (Object.keys(MAIL_KINDS) as MailKind[]).map((k) => {
      const s = settings.find((x) => x.kind === k);
      return {
        kind: k,
        ...MAIL_KINDS[k],
        enabled: MAIL_KINDS[k].required || (s ? s.enabled : true),
        changedBy: s?.email ?? null,
        changedAt: s?.updated_at ?? null,
        lastSentAt: last.find((x) => x.kind === k)?.at ?? null,
      };
    });
    return c.json({
      status: mailStatus(),
      stats: Object.fromEntries(stats.map((s) => [s.status, { day: Number(s.d1), week: Number(s.d7) }])),
      kinds,
      log,
    });
  });

  /** The real template, filled with example data, as HTML (shown in a sandboxed frame). */
  app.get('/mail/preview/:kind', async (c) => {
    const kind = c.req.param('kind') as MailKind;
    if (!(kind in MAIL_KINDS)) throw notFound('No such email.');
    const m = renderMail(kind, sampleData(kind, dashUrl('')) as never, c.req.query('locale') === 'en' ? 'en' : 'vi', previewLogo());
    return c.json({ subject: m.subject, html: m.html, text: m.text });
  });

  /** The same preview as its own page, for the console's preview frame: no scripts,
      nothing loaded from elsewhere, framed only by our own pages. */
  app.get('/mail/preview/:kind/page', async (c) => {
    const kind = c.req.param('kind') as MailKind;
    if (!(kind in MAIL_KINDS)) throw notFound('No such email.');
    const m = renderMail(kind, sampleData(kind, dashUrl('')) as never, c.req.query('locale') === 'en' ? 'en' : 'vi', previewLogo());
    c.header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; sandbox");
    c.header('x-frame-options', 'SAMEORIGIN');
    c.header('cache-control', 'no-store');
    // The sent email links Google Fonts; this frame loads nothing from elsewhere, so drop the
    // link instead of letting the CSP reject it (a console error on every preview).
    return c.html(m.html.replace(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/gi, ''));
  });

  app.patch('/mail/kinds/:kind', async (c) => {
    const actor = admin(c.get('user'));
    const kind = c.req.param('kind') as MailKind;
    if (!(kind in MAIL_KINDS)) throw notFound('No such email.');
    if (MAIL_KINDS[kind].required) throw badRequest('Security and password emails cannot be turned off.');
    const b = parse(z.object({ enabled: z.boolean() }), await readJson(c));
    await db.query(
      `INSERT INTO mail_settings (kind, enabled, updated_by, updated_at) VALUES ($1,$2,$3,NOW())
       ON CONFLICT (kind) DO UPDATE SET enabled=EXCLUDED.enabled, updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
      [kind, b.enabled, actor.id],
    );
    await audit(db, actor, 'platform.mail_kind_updated', { target: kind, detail: { enabled: b.enabled } });
    return c.json({ ok: true });
  });

  /** Sends one template with example data to the signed-in admin's own address. */
  app.post('/mail/test', async (c) => {
    const actor = admin(c.get('user'));
    const me = c.get('user');
    const b = parse(z.object({ kind: z.string().max(40).default('test'), locale: z.enum(['vi', 'en']).default('vi') }), await readJson(c));
    const kind = b.kind as MailKind;
    if (!(kind in MAIL_KINDS)) throw notFound('No such email.');
    if (!mailStatus().configured) throw new ApiError(409, 'mail_not_configured', 'Email is not configured on this deployment.');
    const data = kind === 'test' ? { to: me.email, when: fmtWhen(), host: mailStatus().host ?? '-' } : sampleData(kind, dashUrl(''));
    // Logged like any send; the on/off switch does not block a test.
    const ok = await sendTemplate(db, kind, me.email, data as never, { locale: b.locale, triggeredBy: actor.id, force: true });
    await audit(db, actor, 'platform.mail_test_sent', { target: kind });
    if (!ok) throw new ApiError(502, 'mail_failed', 'The SMTP server did not accept the message. See the log below.');
    return c.json({ ok: true, to: me.email });
  });

  /* ----------------------------------------------------- custom email */
  /* Templates the team writes and sends to one customer at a time. Anyone on
     the platform team can read and preview them; admins write and send. Every
     send is in the mail log (no body) and the audit log. */

  const customBody = z.object({
    name: z.string().trim().min(1).max(80),
    locale: z.enum(['vi', 'en']),
    tone: z.enum(CUSTOM_TONES).default('info'),
    subject: z.string().trim().min(1).max(160),
    heading: z.string().trim().min(1).max(160),
    body: z.string().trim().min(1).max(6000),
    ctaLabel: z.string().trim().max(40).nullish(),
    ctaUrl: z
      .string()
      .trim()
      .max(500)
      .refine((u) => /^(https:\/\/|\{\{\s*dashboard\s*\}\})/i.test(u), 'The button link must start with https:// or {{dashboard}}.')
      .nullish(),
  });
  type CustomRow = { id: string; name: string; locale: 'vi' | 'en'; tone: CustomTemplate['tone']; subject: string; heading: string; body: string; cta_label: string | null; cta_url: string | null };
  const asTemplate = (r: Pick<CustomRow, 'locale' | 'tone' | 'subject' | 'heading' | 'body' | 'cta_label' | 'cta_url'>): CustomTemplate => ({
    locale: r.locale, tone: r.tone, subject: r.subject, heading: r.heading, body: r.body, ctaLabel: r.cta_label, ctaUrl: r.cta_url,
  });

  /** Name and company for an address: a console account and its business, else a contact-form request. */
  const recipientFor = async (email: string): Promise<{ name: string; company: string; userId: string | null; source: 'account' | 'inquiry' | 'manual' }> => {
    const [u] = await db.query<{ id: string; name: string; company: string | null }>(
      `SELECT u.id, u.name, (SELECT t.name FROM tenant_members m JOIN tenants t ON t.id=m.tenant_id WHERE m.user_id=u.id ORDER BY m.created_at LIMIT 1) AS company
       FROM users u WHERE lower(u.email)=lower($1)`,
      [email],
    );
    if (u) return { name: u.name, company: u.company ?? '', userId: u.id, source: 'account' };
    const [i] = await db.query<{ company: string }>(`SELECT company FROM inquiries WHERE lower(email)=lower($1) ORDER BY created_at DESC LIMIT 1`, [email]);
    if (i) return { name: '', company: i.company, userId: null, source: 'inquiry' };
    return { name: '', company: '', userId: null, source: 'manual' };
  };
  const varsFor = (b: { to?: string | null; name?: string | null; company?: string | null }, found: { name: string; company: string }, sender: string | null): CustomVars => ({
    email: b.to ?? 'lan@example.com',
    name: b.name?.trim() || found.name || (b.to ? b.to.split('@')[0] : 'Lan'),
    company: b.company?.trim() || found.company || (b.to ? '' : 'Lan Shop'),
    sender,
  });

  app.get('/mail/custom', async (c) => {
    const templates = await db.query(
      `SELECT t.id, t.name, t.locale, t.tone, t.subject, t.heading, t.body, t.cta_label, t.cta_url, t.created_at, t.updated_at,
              u.email AS updated_by_email,
              (SELECT COUNT(*)::int FROM mail_log l WHERE l.template_id=t.id AND l.status='SENT') AS sent,
              (SELECT MAX(created_at) FROM mail_log l WHERE l.template_id=t.id AND l.status='SENT') AS last_sent_at
       FROM mail_templates t LEFT JOIN users u ON u.id=COALESCE(t.updated_by, t.created_by)
       ORDER BY t.locale DESC, t.name`,
    );
    const log = await db.query(
      `SELECT l.id, l.to_email, l.subject, l.status, l.error, l.created_at, t.name AS template, u.email AS triggered_by_email
       FROM mail_log l LEFT JOIN mail_templates t ON t.id=l.template_id LEFT JOIN users u ON u.id=l.triggered_by
       WHERE l.kind='custom' ORDER BY l.created_at DESC LIMIT 50`,
    );
    return c.json({ templates, log, placeholders: CUSTOM_PLACEHOLDERS, status: mailStatus() });
  });

  /** People the team can write to: console accounts (with their business) and contact-form requests. */
  app.get('/mail/custom/recipients', async (c) => {
    const q = like(c.req.query('q'));
    if (!q) return c.json({ recipients: [] });
    const accounts = await db.query<{ email: string; name: string; company: string | null }>(
      `SELECT u.email, u.name, t.name AS company FROM users u
       LEFT JOIN LATERAL (SELECT t.name FROM tenant_members m JOIN tenants t ON t.id=m.tenant_id WHERE m.user_id=u.id ORDER BY m.created_at LIMIT 1) t ON true
       WHERE u.role='MERCHANT' AND NOT u.disabled AND (u.email ILIKE $1 OR u.name ILIKE $1 OR t.name ILIKE $1)
       ORDER BY u.last_login_at DESC NULLS LAST LIMIT 8`,
      [q],
    );
    const leads = await db.query<{ email: string; company: string }>(
      `SELECT DISTINCT ON (lower(email)) email, company FROM inquiries WHERE email ILIKE $1 OR company ILIKE $1 ORDER BY lower(email), created_at DESC LIMIT 6`,
      [q],
    );
    const seen = new Set(accounts.map((a) => a.email.toLowerCase()));
    return c.json({
      recipients: [
        ...accounts.map((a) => ({ email: a.email, name: a.name, company: a.company ?? '', source: 'account' })),
        ...leads.filter((l) => !seen.has(l.email.toLowerCase())).map((l) => ({ email: l.email, name: '', company: l.company, source: 'inquiry' })),
      ],
    });
  });

  /** Renders a draft (saved or not) for one recipient, or for example values. Nothing is sent. */
  app.post('/mail/custom/render', async (c) => {
    const b = parse(
      customBody.extend({ name: z.string().max(80).optional(), to: z.string().trim().email().nullish(), recipientName: z.string().max(120).nullish(), company: z.string().max(160).nullish() }),
      await readJson(c),
    );
    const found = b.to ? await recipientFor(b.to) : { name: '', company: '' };
    const me = c.get('user');
    const m = renderCustom(
      asTemplate({ locale: b.locale, tone: b.tone, subject: b.subject, heading: b.heading, body: b.body, cta_label: b.ctaLabel ?? null, cta_url: b.ctaUrl ?? null }),
      varsFor({ to: b.to, name: b.recipientName, company: b.company }, found, me.name || me.email),
      previewLogo(),
    );
    const unknown = [...new Set([b.subject, b.heading, b.body, b.ctaLabel ?? '', b.ctaUrl ?? ''].flatMap(unknownPlaceholders))];
    return c.json({ subject: m.subject, html: m.html.replace(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/gi, ''), text: m.text, unknown });
  });

  app.post('/mail/custom', async (c) => {
    const actor = admin(c.get('user'));
    const b = parse(customBody, await readJson(c));
    const [row] = await db.query<{ id: string }>(
      `INSERT INTO mail_templates (name, locale, tone, subject, heading, body, cta_label, cta_url, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) RETURNING id`,
      [b.name, b.locale, b.tone, b.subject, b.heading, b.body, b.ctaLabel || null, b.ctaUrl || null, actor.id],
    );
    await audit(db, actor, 'platform.mail_template_created', { target: b.name });
    return c.json({ id: row.id }, 201);
  });

  app.patch('/mail/custom/:id', async (c) => {
    const actor = admin(c.get('user'));
    if (!isUuid(c.req.param('id'))) throw notFound('No such template.');
    const b = parse(customBody, await readJson(c));
    const [row] = await db.query<{ id: string }>(
      `UPDATE mail_templates SET name=$2, locale=$3, tone=$4, subject=$5, heading=$6, body=$7, cta_label=$8, cta_url=$9, updated_by=$10, updated_at=NOW()
       WHERE id=$1 RETURNING id`,
      [c.req.param('id'), b.name, b.locale, b.tone, b.subject, b.heading, b.body, b.ctaLabel || null, b.ctaUrl || null, actor.id],
    );
    if (!row) throw notFound('No such template.');
    await audit(db, actor, 'platform.mail_template_updated', { target: b.name });
    return c.json({ ok: true });
  });

  app.delete('/mail/custom/:id', async (c) => {
    const actor = admin(c.get('user'));
    if (!isUuid(c.req.param('id'))) throw notFound('No such template.');
    const [row] = await db.query<{ name: string }>(`DELETE FROM mail_templates WHERE id=$1 RETURNING name`, [c.req.param('id')]);
    if (!row) throw notFound('No such template.');
    await audit(db, actor, 'platform.mail_template_deleted', { target: row.name });
    return c.json({ ok: true });
  });

  /** Sends a saved template to one person. The reply goes to the admin who sent it. */
  app.post('/mail/custom/:id/send', async (c) => {
    const actor = admin(c.get('user'));
    const me = c.get('user');
    if (!isUuid(c.req.param('id'))) throw notFound('No such template.');
    const b = parse(
      z.object({ to: z.string().trim().email().max(254), name: z.string().trim().max(120).nullish(), company: z.string().trim().max(160).nullish() }),
      await readJson(c),
    );
    const [t] = await db.query<CustomRow>(`SELECT * FROM mail_templates WHERE id=$1`, [c.req.param('id')]);
    if (!t) throw notFound('No such template.');
    if (!mailStatus().configured) throw new ApiError(409, 'mail_not_configured', 'Email is not configured on this deployment.');
    if (undeliverable(b.to)) throw badRequest('Test addresses (example.com, .test, .local…) cannot receive email.');
    const found = await recipientFor(b.to);
    const m = renderCustom(asTemplate(t), varsFor({ to: b.to, name: b.name, company: b.company }, found, me.name || me.email), undefined, mailLinks());
    const r = await deliverAndLog(db, 'custom', b.to, m, { locale: t.locale, enabled: true, userId: found.userId, triggeredBy: actor.id, replyTo: me.email, templateId: t.id });
    await audit(db, actor, 'platform.mail_custom_sent', { target: b.to.toLowerCase(), detail: { template: t.name, status: r.status } });
    if (r.status !== 'SENT') throw new ApiError(502, 'mail_failed', r.error ? `The SMTP server did not accept the message: ${r.error}` : 'The message was not sent.');
    return c.json({ ok: true, to: b.to, subject: m.subject });
  });

  /* ------------------------------------------------------------ audit */

  app.get('/audit', async (c) => {
    if (!STAFF_PERMISSIONS[c.get('user').role as StaffRole]?.includes('audit.read')) throw forbidden('Your role cannot read the audit log.');
    const p = page(c.req.query('page'));
    const q = like(c.req.query('q'));
    const args: unknown[] = q ? [q] : [];
    const w = q ? `WHERE (e.action ILIKE $1 OR e.actor_label ILIKE $1 OR e.target ILIKE $1)` : '';
    const rows = await db.query(
      `SELECT e.id, e.action, e.actor_label, e.target, e.detail, e.created_at, e.tenant_id, t.name AS tenant
       FROM audit_events e LEFT JOIN tenants t ON t.id=e.tenant_id ${w}
       ORDER BY e.created_at DESC LIMIT ${PAGE} OFFSET ${(p - 1) * PAGE}`,
      args,
    );
    return c.json({ events: rows, page: p, pageSize: PAGE });
  });

  return app;
}

