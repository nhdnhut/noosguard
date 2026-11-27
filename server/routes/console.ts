import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { Db } from '../db';
import { env } from '../env';
import { hashPassword, randomToken, sha256Hex, uuid, verifyPassword } from '../lib/crypto';
import { badRequest, forbidden, notFound, parse, readJson, unauthorized } from '../lib/http';
import { evaluateWindow } from '../../src/modules/ai/windowModel';
import { createManualProposal, decideProposal, submitProposal, windowCounts } from '../services/ai';
import { audit } from '../services/audit';
import { DEFAULT_PULSE } from '../services/pulse';
import { createTenant, issueApiKey, rotateWebhookSecret } from '../services/tenants';
import { assertMerchantApprover, merchantDecision, publicSession, type Tenant } from '../services/trust';
import { dispatchWebhooks, enqueueWebhook } from '../services/webhooks';

/* Console API for the NoosGuard admin. Sessions are random tokens stored as
   SHA-256 hashes, sent as HttpOnly SameSite=Strict cookies. Mutations also
   require a custom header, which cross-site forms cannot set. */

export type Role = 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'MERCHANT_APPROVER' | 'AUDITOR';

export interface ConsoleUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenant_id: string | null;
}

type Vars = { Variables: { user: ConsoleUser } };

const COOKIE = 'ng_session';
const SESSION_HOURS = 8;
const failures = new Map<string, { n: number; until: number }>();

export function consoleRoutes(db: Db) {
  const app = new Hono<Vars>();

  const actorOf = (u: ConsoleUser) => ({ id: u.id, label: `${u.email} (${u.role})`, role: u.role, tenantId: u.tenant_id });

  /** Tenant the user may act on: approvers are pinned to their own tenant. */
  const scopeTenant = async (u: ConsoleUser, requested?: string | null): Promise<Tenant & { webhook_url: string | null }> => {
    const id = u.role === 'MERCHANT_APPROVER' ? u.tenant_id : requested || null;
    const rows = id
      ? await db.query<Tenant & { webhook_url: string | null }>(`SELECT id, slug, name, pulse_config, webhook_url FROM tenants WHERE id=$1`, [id])
      : await db.query<Tenant & { webhook_url: string | null }>(`SELECT id, slug, name, pulse_config, webhook_url FROM tenants ORDER BY created_at LIMIT 1`);
    if (!rows[0]) throw notFound('Tenant not found.');
    return rows[0];
  };

  const requireRole = (u: ConsoleUser, ...roles: Role[]) => {
    if (!roles.includes(u.role)) throw forbidden(`Requires role: ${roles.join(' or ')}.`);
  };

  /* --------------------------------------------------------------- auth */

  app.post('/auth/login', async (c) => {
    const body = parse(z.object({ email: z.string().email(), password: z.string().min(1).max(200) }), await readJson(c));
    const key = body.email.toLowerCase();
    const f = failures.get(key);
    if (f && f.n >= 5 && f.until > Date.now()) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many failed attempts. Try again in a few minutes.' } }, 429);
    }
    const [u] = await db.query<ConsoleUser & { password_hash: string; disabled: boolean }>(
      `SELECT id, email, name, role, tenant_id, password_hash, disabled FROM users WHERE email=$1`,
      [key],
    );
    if (!u || u.disabled || !verifyPassword(body.password, u.password_hash)) {
      failures.set(key, { n: (f?.n ?? 0) + 1, until: Date.now() + 5 * 60_000 });
      throw unauthorized('Email or password is incorrect.');
    }
    failures.delete(key);
    const token = randomToken(32);
    await db.query(
      `INSERT INTO console_sessions (token_hash, user_id, expires_at) VALUES ($1,$2,NOW() + ($3 || ' hours')::interval)`,
      [sha256Hex(token), u.id, String(SESSION_HOURS)],
    );
    await db.query(`UPDATE users SET last_login_at=NOW() WHERE id=$1`, [u.id]);
    await audit(db, { id: u.id, label: `${u.email} (${u.role})` }, 'console.login');
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Strict',
      secure: env.mode === 'production',
      path: '/',
      maxAge: SESSION_HOURS * 3600,
    });
    return c.json({ user: { id: u.id, email: u.email, name: u.name, role: u.role, tenantId: u.tenant_id } });
  });

  app.use('*', async (c, next) => {
    const token = getCookie(c, COOKIE);
    if (!token) throw unauthorized();
    const [u] = await db.query<ConsoleUser>(
      `SELECT u.id, u.email, u.name, u.role, u.tenant_id FROM console_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash=$1 AND s.expires_at > NOW() AND NOT u.disabled`,
      [sha256Hex(token)],
    );
    if (!u) throw unauthorized('Session expired. Please sign in again.');
    if (c.req.method !== 'GET' && c.req.header('x-noosguard-console') !== '1') {
      throw forbidden('Missing console request header.');
    }
    c.set('user', u);
    await next();
  });

  app.post('/auth/logout', async (c) => {
    const token = getCookie(c, COOKIE);
    if (token) await db.query(`DELETE FROM console_sessions WHERE token_hash=$1`, [sha256Hex(token)]);
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.get('/auth/me', async (c) => {
    const u = c.get('user');
    return c.json({ user: { id: u.id, email: u.email, name: u.name, role: u.role, tenantId: u.tenant_id } });
  });

  app.post('/auth/password', async (c) => {
    const u = c.get('user');
    const body = parse(z.object({ current: z.string(), next: z.string().min(12).max(200) }), await readJson(c));
    const [row] = await db.query<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id=$1`, [u.id]);
    if (!verifyPassword(body.current, row.password_hash)) throw badRequest('Current password is incorrect.');
    await db.query(`UPDATE users SET password_hash=$2 WHERE id=$1`, [u.id, hashPassword(body.next)]);
    await audit(db, actorOf(u), 'console.password_changed');
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ tenants */

  app.get('/tenants', async (c) => {
    const u = c.get('user');
    const rows = await db.query(
      `SELECT t.id, t.slug, t.name, t.kind, t.status, t.publishable_key, t.webhook_url, t.allowed_origins, t.pulse_config, t.created_at,
         (t.webhook_secret_enc IS NOT NULL) AS has_webhook_secret,
         (SELECT COUNT(*) FROM api_keys k WHERE k.tenant_id=t.id AND k.revoked_at IS NULL) AS active_keys,
         (SELECT COUNT(*) FROM devices d WHERE d.tenant_id=t.id AND d.status='ACTIVE') AS active_devices,
         (SELECT COUNT(*) FROM tx_sessions s WHERE s.tenant_id=t.id AND s.created_at > NOW() - interval '24 hours') AS sessions_24h
       FROM tenants t ${u.role === 'MERCHANT_APPROVER' ? 'WHERE t.id = $1' : ''} ORDER BY t.created_at`,
      u.role === 'MERCHANT_APPROVER' ? [u.tenant_id] : [],
    );
    return c.json({ tenants: rows, pulseDefaults: DEFAULT_PULSE });
  });

  app.post('/tenants', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    const body = parse(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
        name: z.string().min(2).max(120),
        allowedOrigins: z.array(z.string().url()).max(10).default([]),
        webhookUrl: z.string().url().nullable().optional(),
      }),
      await readJson(c),
    );
    const id = await db.tx((q) => createTenant(q, actorOf(u), body));
    return c.json({ id }, 201);
  });

  app.patch('/tenants/:id', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    const body = parse(
      z.object({
        webhookUrl: z.string().url().nullable().optional(),
        allowedOrigins: z.array(z.string().url()).max(10).optional(),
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
    const id = c.req.param('id');
    if (body.webhookUrl !== undefined) await db.query(`UPDATE tenants SET webhook_url=$2 WHERE id=$1`, [id, body.webhookUrl]);
    if (body.allowedOrigins) await db.query(`UPDATE tenants SET allowed_origins=$2 WHERE id=$1`, [id, body.allowedOrigins]);
    if (body.pulseConfig) await db.query(`UPDATE tenants SET pulse_config=$2 WHERE id=$1`, [id, JSON.stringify(body.pulseConfig)]);
    await audit(db, actorOf(u), 'tenant.updated', { tenantId: id, detail: body as Record<string, unknown> });
    return c.json({ ok: true });
  });

  app.get('/tenants/:id/keys', async (c) => {
    const u = c.get('user');
    const t = await scopeTenant(u, c.req.param('id'));
    const rows = await db.query(
      `SELECT id, label, prefix, created_at, last_used_at, revoked_at FROM api_keys WHERE tenant_id=$1 ORDER BY created_at DESC`,
      [t.id],
    );
    return c.json({ keys: rows });
  });

  app.post('/tenants/:id/keys', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    const body = parse(z.object({ label: z.string().min(2).max(80) }), await readJson(c));
    const out = await db.tx((q) => issueApiKey(q, actorOf(u), c.req.param('id'), body.label));
    return c.json({ ...out, notice: 'This secret is shown once. Store it in your server-side secret manager.' }, 201);
  });

  app.post('/tenants/:id/keys/:kid/revoke', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    await db.query(`UPDATE api_keys SET revoked_at=NOW() WHERE id=$1 AND tenant_id=$2 AND revoked_at IS NULL`, [
      c.req.param('kid'),
      c.req.param('id'),
    ]);
    await audit(db, actorOf(u), 'api_key.revoked', { tenantId: c.req.param('id'), target: c.req.param('kid') });
    return c.json({ ok: true });
  });

  app.post('/tenants/:id/webhook-secret', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    const secret = await db.tx((q) => rotateWebhookSecret(q, actorOf(u), c.req.param('id')));
    return c.json({ secret, notice: 'Shown once. Configure it as NOOSGUARD_WEBHOOK_SECRET on the merchant server.' });
  });

  app.post('/tenants/:id/webhook-test', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    await enqueueWebhook(db, c.req.param('id'), 'ping', { by: u.email });
    await dispatchWebhooks(db);
    return c.json({ ok: true });
  });

  app.get('/webhooks', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const rows = await db.query(
      `SELECT id, event, status, attempts, last_status_code, last_error, created_at, delivered_at
       FROM webhook_deliveries WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 50`,
      [t.id],
    );
    return c.json({ deliveries: rows });
  });

  /* ----------------------------------------------------------- overview */

  app.get('/overview', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const [s] = await db.query<Record<string, string>>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at > NOW() - interval '24 hours') AS sessions_24h,
         COUNT(*) FILTER (WHERE verdict='ALLOW' AND created_at > NOW() - interval '24 hours') AS allow_24h,
         COUNT(*) FILTER (WHERE verdict='HOLD' AND created_at > NOW() - interval '24 hours') AS hold_24h,
         COUNT(*) FILTER (WHERE verdict='DENY' AND created_at > NOW() - interval '24 hours') AS deny_24h,
         COUNT(*) FILTER (WHERE review_status='PENDING') AS review_pending
       FROM tx_sessions WHERE tenant_id=$1`,
      [t.id],
    );
    const [d] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE status='ACTIVE') AS active FROM devices WHERE tenant_id=$1`,
      [t.id],
    );
    const [sh] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE acknowledged_at IS NULL) AS open_alerts,
              COUNT(*) FILTER (WHERE acknowledged_at IS NULL AND severity='high') AS open_high
       FROM shield_alerts WHERE tenant_id=$1`,
      [t.id],
    );
    const [p] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE verdict='BLOCK') AS blocks, COUNT(*) FILTER (WHERE verdict='CHALLENGE') AS challenges,
              COUNT(*) AS attempts
       FROM pulse_attempts WHERE tenant_id=$1 AND created_at > NOW() - interval '24 hours'`,
      [t.id],
    );
    const [w] = await db.query<{ predicted_class: string | null; prediction: unknown; window_end: string }>(
      `SELECT predicted_class, prediction, window_end FROM ai_windows WHERE tenant_id=$1 ORDER BY window_end DESC LIMIT 1`,
      [t.id],
    );
    const trend = await db.query(
      `SELECT date_trunc('minute', created_at) AS minute,
              COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow,
              COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
              COUNT(*) FILTER (WHERE verdict='DENY') AS deny
       FROM tx_sessions WHERE tenant_id=$1 AND created_at > NOW() - interval '60 minutes'
       GROUP BY 1 ORDER BY 1`,
      [t.id],
    );
    const [policies] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE status='SUBMITTED') AS awaiting_checker,
              COUNT(*) FILTER (WHERE status='DRAFT') AS drafts,
              COUNT(*) FILTER (WHERE status='APPROVED' AND active_until > NOW()) AS active
       FROM policy_proposals WHERE tenant_id=$1`,
      [t.id],
    );
    return c.json({
      tenant: { id: t.id, slug: t.slug, name: t.name },
      sessions: s,
      devices: d,
      shield: sh,
      pulse: p,
      policies,
      ai: w ?? null,
      trend,
    });
  });

  /* ---------------------------------------------- sessions & HITL queue */

  app.get('/sessions', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const review = c.req.query('review');
    const rows = await db.query(
      `SELECT * FROM tx_sessions WHERE tenant_id=$1 ${review ? 'AND review_status = $2' : ''} ORDER BY created_at DESC LIMIT 100`,
      review ? [t.id, review] : [t.id],
    );
    return c.json({ sessions: rows.map((r) => publicSession(r as never, t)) });
  });

  app.post('/sessions/:id/review', async (c) => {
    const u = c.get('user');
    const t = await scopeTenant(u, c.req.query('tenant'));
    assertMerchantApprover(u.role, u.tenant_id, t.id);
    const body = parse(z.object({ decision: z.enum(['release', 'reject']), note: z.string().max(500).optional() }), await readJson(c));
    const out = await db.tx((q) => merchantDecision(q, t, { sessionId: c.req.param('id'), ...body }, actorOf(u)));
    void dispatchWebhooks(db);
    return c.json(out);
  });

  app.get('/devices', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const rows = await db.query(
      `SELECT id, customer_ref, thumbprint, status, user_agent, enrolled_at, unlinked_at, last_signed_at
       FROM devices WHERE tenant_id=$1 ORDER BY enrolled_at DESC LIMIT 100`,
      [t.id],
    );
    return c.json({ devices: rows });
  });

  /* ------------------------------------------------------------ NoosAI */

  app.get('/ai', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const counts = await windowCounts(db, t.id);
    const live = evaluateWindow(counts);
    const windows = await db.query(
      `SELECT id, window_start, window_end, counts, prediction, predicted_class FROM ai_windows
       WHERE tenant_id=$1 ORDER BY window_end DESC LIMIT 60`,
      [t.id],
    );
    const proposals = await db.query(
      `SELECT p.*, su.email AS submitted_by_email, du.email AS decided_by_email,
         CASE WHEN p.status='APPROVED' AND p.active_until <= NOW() THEN 'EXPIRED' ELSE p.status END AS effective_status
       FROM policy_proposals p LEFT JOIN users su ON su.id=p.submitted_by LEFT JOIN users du ON du.id=p.decided_by
       WHERE p.tenant_id=$1 ORDER BY p.created_at DESC LIMIT 50`,
      [t.id],
    );
    return c.json({ live: { counts, prediction: live }, windows, proposals });
  });

  app.post('/policies', async (c) => {
    const u = c.get('user');
    const t = await scopeTenant(u, c.req.query('tenant'));
    const body = parse(
      z.object({
        kind: z.enum(['HOLD_NEW_DEVICES', 'HOLD_ABOVE_AMOUNT']),
        params: z.record(z.union([z.number(), z.string()])),
        rationale: z.string().min(10).max(1000),
      }),
      await readJson(c),
    );
    const id = await db.tx((q) => createManualProposal(q, actorOf(u), { tenantId: t.id, ...body }));
    return c.json({ id }, 201);
  });

  app.post('/policies/:id/submit', async (c) => {
    const u = c.get('user');
    await db.tx((q) => submitProposal(q, actorOf(u), c.req.param('id')));
    return c.json({ ok: true });
  });

  app.post('/policies/:id/decide', async (c) => {
    const u = c.get('user');
    const body = parse(z.object({ decision: z.enum(['approve', 'reject']), note: z.string().max(500).optional() }), await readJson(c));
    await db.tx((q) => decideProposal(q, actorOf(u), c.req.param('id'), body.decision, body.note));
    void dispatchWebhooks(db);
    return c.json({ ok: true });
  });

  /* ----------------------------------------------- NoosShield & Pulse */

  app.get('/shield', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const scripts = await db.query(
      `SELECT * FROM shield_scripts WHERE tenant_id=$1 ORDER BY page, first_seen`,
      [t.id],
    );
    const alerts = await db.query(
      `SELECT * FROM shield_alerts WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100`,
      [t.id],
    );
    return c.json({ scripts, alerts });
  });

  app.post('/shield/scripts/:id', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN', 'MERCHANT_APPROVER');
    const body = parse(
      z.object({ status: z.enum(['AUTHORIZED', 'BLOCKED', 'UNREVIEWED']), justification: z.string().min(3).max(500) }),
      await readJson(c),
    );
    const t = await scopeTenant(u, c.req.query('tenant'));
    const rows = await db.query<{ src: string }>(
      `UPDATE shield_scripts SET status=$3, justification=$4, reviewed_by=$5 WHERE id=$1 AND tenant_id=$2 RETURNING src`,
      [c.req.param('id'), t.id, body.status, body.justification, u.id],
    );
    if (!rows[0]) throw notFound('Script not found.');
    await audit(db, actorOf(u), `shield.script.${body.status.toLowerCase()}`, { tenantId: t.id, target: rows[0].src, detail: body });
    return c.json({ ok: true });
  });

  app.post('/shield/alerts/:id/ack', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN', 'MERCHANT_APPROVER', 'FRAUD_ANALYST');
    const t = await scopeTenant(u, c.req.query('tenant'));
    await db.query(
      `UPDATE shield_alerts SET acknowledged_by=$3, acknowledged_at=NOW() WHERE id=$1 AND tenant_id=$2`,
      [c.req.param('id'), t.id, u.id],
    );
    await audit(db, actorOf(u), 'shield.alert.acknowledged', { tenantId: t.id, target: c.req.param('id') });
    return c.json({ ok: true });
  });

  app.get('/pulse', async (c) => {
    const t = await scopeTenant(c.get('user'), c.req.query('tenant'));
    const attempts = await db.query(
      `SELECT id, card_bin, device_ref, verdict, reasons, created_at FROM pulse_attempts
       WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100`,
      [t.id],
    );
    return c.json({ attempts, config: { ...DEFAULT_PULSE, ...(t.pulse_config ?? {}) } });
  });

  /* ------------------------------------------------------ users & audit */

  app.get('/users', async (c) => {
    requireRole(c.get('user'), 'PLATFORM_ADMIN', 'AUDITOR');
    const rows = await db.query(
      `SELECT u.id, u.email, u.name, u.role, u.tenant_id, t.name AS tenant_name, u.disabled, u.created_at, u.last_login_at
       FROM users u LEFT JOIN tenants t ON t.id=u.tenant_id ORDER BY u.created_at`,
    );
    return c.json({ users: rows });
  });

  app.post('/users', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    const body = parse(
      z.object({
        email: z.string().email(),
        name: z.string().min(2).max(120),
        role: z.enum(['PLATFORM_ADMIN', 'FRAUD_ANALYST', 'MERCHANT_APPROVER', 'AUDITOR']),
        tenantId: z.string().uuid().nullable().optional(),
        password: z.string().min(12).max(200),
      }),
      await readJson(c),
    );
    if (body.role === 'MERCHANT_APPROVER' && !body.tenantId) throw badRequest('Merchant approvers must belong to a tenant.');
    const id = uuid();
    await db.query(
      `INSERT INTO users (id, email, name, password_hash, role, tenant_id) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, body.email.toLowerCase(), body.name, hashPassword(body.password), body.role, body.tenantId ?? null],
    );
    await audit(db, actorOf(u), 'user.created', { target: body.email, detail: { role: body.role } });
    return c.json({ id }, 201);
  });

  app.post('/users/:id/disable', async (c) => {
    const u = c.get('user');
    requireRole(u, 'PLATFORM_ADMIN');
    if (c.req.param('id') === u.id) throw badRequest('You cannot disable your own account.');
    await db.query(`UPDATE users SET disabled=TRUE WHERE id=$1`, [c.req.param('id')]);
    await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [c.req.param('id')]);
    await audit(db, actorOf(u), 'user.disabled', { target: c.req.param('id') });
    return c.json({ ok: true });
  });

  app.get('/audit', async (c) => {
    requireRole(c.get('user'), 'PLATFORM_ADMIN', 'AUDITOR');
    const rows = await db.query(`SELECT * FROM audit_events ORDER BY created_at DESC LIMIT 200`);
    return c.json({ events: rows });
  });

  return app;
}

export type { Context };
