import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { decryptSecret, encryptSecret, randomToken, uuid } from '../lib/crypto';
import { ApiError, badRequest, notFound, parse, readJson } from '../lib/http';
import { ANTHROPIC_URL, checkBaseUrl, checkQuota, clearAiSettings, listAiModels, loadAiSettings, platformAi, publicAiSettings, recordAiResult, resolveAi, safeError, saveAiSettings, testAi, type AiTarget } from '../services/aiProvider';
import { audit } from '../services/audit';
import { paypalToken } from '../services/connectors';
import { mailConfigured } from '../services/mail';
import { deliver, NOTIFY_EVENTS } from '../services/notify';
import { getProtection, PRESETS, setProtection } from '../services/protection';

/* Settings for small sellers: protection, allow/block lists, notifications,
   payment-provider connectors, the AI provider. Reads need membership;
   writes need the matching permission. */

type Vars = { Variables: { user: ConsoleUser } };

const listValue = {
  customer: z.string().trim().min(1).max(120),
  email_domain: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'Enter a domain like example.com'),
  bin: z.string().trim().regex(/^\d{6,8}$/, 'A BIN has 6 to 8 digits'),
  card_country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Use a 2-letter country code, e.g. VN'),
} as const;

export function settingsRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));

  /* ------------------------------------------------------- protection */

  app.get('/protection', async (c) => {
    const t = await ctx(c);
    return c.json({ protection: await getProtection(db, t.tenant), presets: PRESETS });
  });

  app.put('/protection', async (c) => {
    const t = await ctx(c);
    t.require('protection.manage');
    const body = parse(
      z.object({
        preset: z.enum(['cautious', 'balanced', 'relaxed', 'custom']).optional(),
        threshold: z.number().min(0.5).max(0.99).optional(),
        holdAboveCents: z.number().int().positive().max(1e12).nullable().optional(),
        holdNewDeviceMinutes: z.number().int().min(1).max(10_080).nullable().optional(),
        autoAfterHours: z.number().int().min(1).max(720).nullable().optional(),
        autoAction: z.enum(['release', 'reject']).nullable().optional(),
        failMode: z.enum(['open', 'closed']).optional(),
      }),
      await readJson(c),
    );
    if (body.autoAfterHours && !body.autoAction) throw badRequest('Choose whether held payments are released or rejected automatically.');
    const out = await setProtection(db, t.tenant, body, t.actor);
    await audit(db, t.actor, 'settings.protection_updated', { tenantId: t.tenant.id, detail: { ...body, livemode: t.livemode } });
    return c.json({ protection: out });
  });

  /* ------------------------------------------------------------ lists */

  app.get('/lists', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, list, kind, value, note, created_by, created_at FROM tenant_lists WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 500`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ entries: rows });
  });

  app.post('/lists', async (c) => {
    const t = await ctx(c);
    t.require('lists.manage');
    const base = parse(
      z.object({ list: z.enum(['allow', 'block']), kind: z.enum(['customer', 'email_domain', 'bin', 'card_country']), value: z.string(), note: z.string().trim().max(200).optional() }),
      await readJson(c),
    );
    const checked = listValue[base.kind].safeParse(base.value);
    if (!checked.success) throw new ApiError(400, 'list_invalid', checked.error.issues[0]?.message ?? 'Invalid value.');
    const value = checked.data;
    const id = uuid();
    const rows = await db.query(
      `INSERT INTO tenant_lists (id, tenant_id, livemode, list, kind, value, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (tenant_id, livemode, kind, value) DO NOTHING RETURNING id`,
      [id, t.tenant.id, t.livemode, base.list, base.kind, value, base.note ?? null, t.actor.label],
    );
    if (!rows.length) throw new ApiError(409, 'list_duplicate', 'This value is already on a list. Remove it first to move it.');
    await audit(db, t.actor, `settings.list_${base.list}_added`, { tenantId: t.tenant.id, target: `${base.kind}:${value}`, detail: { livemode: t.livemode } });
    return c.json({ id }, 201);
  });

  app.delete('/lists/:entry', async (c) => {
    const t = await ctx(c);
    t.require('lists.manage');
    const rows = await db.query<{ kind: string; value: string; list: string }>(
      `DELETE FROM tenant_lists WHERE id=$1 AND tenant_id=$2 RETURNING kind, value, list`,
      [c.req.param('entry'), t.tenant.id],
    );
    if (!rows.length) throw notFound('Entry not found.');
    await audit(db, t.actor, `settings.list_${rows[0].list}_removed`, { tenantId: t.tenant.id, target: `${rows[0].kind}:${rows[0].value}` });
    return c.json({ ok: true });
  });

  /* ---------------------------------------------------- notifications */

  app.get('/notifications', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, kind, target, events, enabled, last_ok_at, last_error, created_at FROM notification_channels WHERE tenant_id=$1 ORDER BY created_at`,
      [t.tenant.id],
    );
    return c.json({ channels: rows, emailAvailable: mailConfigured(), events: NOTIFY_EVENTS });
  });

  app.post('/notifications', async (c) => {
    const t = await ctx(c);
    t.require('notifications.manage');
    const body = parse(
      z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('telegram'), botToken: z.string().trim().regex(/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/, 'That does not look like a Telegram bot token.'), chatId: z.string().trim().regex(/^-?\d{3,20}$|^@[A-Za-z0-9_]{5,64}$/, 'Enter a numeric chat id or @channel.'), events: z.array(z.enum(NOTIFY_EVENTS)).min(1) }),
        z.object({ kind: z.literal('email'), email: z.string().trim().email().max(200), events: z.array(z.enum(NOTIFY_EVENTS)).min(1) }),
      ]),
      await readJson(c),
    );
    if (body.kind === 'email' && !mailConfigured()) throw new ApiError(400, 'mail_unavailable', 'Email is not configured on this deployment yet. Use Telegram for now.');
    const [{ n }] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM notification_channels WHERE tenant_id=$1`, [t.tenant.id]);
    if (Number(n) >= 10) throw badRequest('Up to 10 channels per business.');
    const id = uuid();
    await db.query(
      `INSERT INTO notification_channels (id, tenant_id, kind, target, secret_enc, events, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, t.tenant.id, body.kind, body.kind === 'telegram' ? body.chatId : body.email, body.kind === 'telegram' ? encryptSecret(body.botToken) : null, body.events, t.actor.label],
    );
    await audit(db, t.actor, 'settings.notification_added', { tenantId: t.tenant.id, target: body.kind });
    return c.json({ id }, 201);
  });

  app.post('/notifications/:ch/test', async (c) => {
    const t = await ctx(c);
    t.require('notifications.manage');
    const [ch] = await db.query<{ id: string; kind: 'telegram' | 'email'; target: string; secret_enc: string | null; events: string[] }>(
      `SELECT id, kind, target, secret_enc, events FROM notification_channels WHERE id=$1 AND tenant_id=$2`,
      [c.req.param('ch'), t.tenant.id],
    );
    if (!ch) throw notFound('Channel not found.');
    const r = await deliver(db, ch, 'NoosGuard test notification', `Notifications for ${t.tenant.name} reach this ${ch.kind === 'telegram' ? 'chat' : 'inbox'}.`);
    return c.json(r);
  });

  app.delete('/notifications/:ch', async (c) => {
    const t = await ctx(c);
    t.require('notifications.manage');
    const rows = await db.query(`DELETE FROM notification_channels WHERE id=$1 AND tenant_id=$2 RETURNING id`, [c.req.param('ch'), t.tenant.id]);
    if (!rows.length) throw notFound('Channel not found.');
    await audit(db, t.actor, 'settings.notification_removed', { tenantId: t.tenant.id, target: c.req.param('ch') });
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------- connectors */

  app.get('/connectors', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, provider, token, config_enc, events_received, labels_applied, last_event_at, last_error, created_at FROM payment_connectors WHERE tenant_id=$1 AND livemode=$2`,
      [t.tenant.id, t.livemode],
    );
    return c.json({
      connectors: rows.map(({ config_enc, ...r }) => {
        const cfg = JSON.parse(decryptSecret(String(config_enc))) as { signingSecret?: string };
        return { ...r, secretSet: r.provider !== 'stripe' || Boolean(cfg.signingSecret) };
      }),
    });
  });

  app.post('/connectors', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    const body = parse(
      z.discriminatedUnion('provider', [
        z.object({ provider: z.literal('stripe'), signingSecret: z.string().trim().regex(/^whsec_[A-Za-z0-9]{20,}$/, 'Paste the Stripe webhook signing secret (whsec_…).').optional() }),
        z.object({
          provider: z.literal('paypal'),
          env: z.enum(['sandbox', 'live']),
          clientId: z.string().trim().min(20).max(200),
          clientSecret: z.string().trim().min(20).max(200),
          webhookId: z.string().trim().regex(/^[A-Z0-9]{10,40}$/, 'Paste the PayPal webhook ID.'),
        }),
      ]),
      await readJson(c),
    );
    if (body.provider === 'paypal') {
      // Check the credentials now, not at the first dispute.
      try {
        await paypalToken(body);
      } catch {
        throw new ApiError(400, 'paypal_auth', 'PayPal refused these credentials. Check client ID, secret and sandbox/live.');
      }
    }
    const { provider, ...config } = body;
    const token = randomToken(24).replace(/[^A-Za-z0-9_-]/g, 'x');
    await db.query(
      `INSERT INTO payment_connectors (id, tenant_id, livemode, provider, token, config_enc, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (tenant_id, livemode, provider) DO UPDATE SET config_enc=$6, created_by=$7, last_error=NULL`,
      [uuid(), t.tenant.id, t.livemode, provider, token, encryptSecret(JSON.stringify(config)), t.actor.label],
    );
    // Updating the secret keeps the URL already configured at the provider.
    const [{ token: kept }] = await db.query<{ token: string }>(`SELECT token FROM payment_connectors WHERE tenant_id=$1 AND livemode=$2 AND provider=$3`, [t.tenant.id, t.livemode, provider]);
    await audit(db, t.actor, 'settings.connector_saved', { tenantId: t.tenant.id, target: provider, detail: { livemode: t.livemode } });
    return c.json({ provider, path: `/connectors/${provider}/${kept}`, secretSet: provider !== 'stripe' || Boolean((config as { signingSecret?: string }).signingSecret) }, 201);
  });

  app.delete('/connectors/:provider', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    await db.query(`DELETE FROM payment_connectors WHERE tenant_id=$1 AND livemode=$2 AND provider=$3`, [t.tenant.id, t.livemode, c.req.param('provider')]);
    await audit(db, t.actor, 'settings.connector_removed', { tenantId: t.tenant.id, target: c.req.param('provider') });
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ AI */

  const aiInput = z.object({
    mode: z.enum(['noosai', 'platform', 'own']),
    baseUrl: z.string().trim().max(300).optional(),
    apiKey: z.string().trim().min(8).max(400).regex(/^\S+$/, 'The key has no spaces.').optional(),
    model: z.string().trim().min(2).max(120).regex(/^[A-Za-z0-9._:/@\[\]-]+$/, 'Model names use letters, digits and . _ - / : [ ]').optional(),
    dailyCap: z.number().int().min(1).max(5000).optional(),
  });

  /** The target a form would use: typed values first, then what is stored. */
  async function draftTarget(tenantId: string, b: { mode: string; baseUrl?: string; apiKey?: string; model?: string }): Promise<AiTarget | null> {
    if (b.mode === 'platform') {
      const p = await platformAi(db, { forBusinesses: true });
      return p ? { mode: 'platform', baseURL: p.baseURL, apiKey: p.apiKey, model: p.model, dailyCap: 1 } : null;
    }
    if (b.mode !== 'own') return null;
    const cur = await loadAiSettings(db, tenantId);
    const baseURL = checkBaseUrl(b.baseUrl || cur.base_url || ANTHROPIC_URL);
    const sameUrl = cur.base_url === baseURL;
    const apiKey = b.apiKey || (sameUrl && cur.api_key_enc ? decryptSecret(cur.api_key_enc) : '');
    if (!apiKey) throw new ApiError(400, 'ai_key_required', 'Enter the API key.');
    return { mode: 'own', baseURL, apiKey, model: b.model || cur.model || 'claude-opus-5-5', dailyCap: 1 };
  }

  app.get('/ai', async (c) => {
    const t = await ctx(c);
    const [{ n }] = await db.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM ai_explanations WHERE tenant_id=$1 AND source='claude' AND created_at > NOW() - interval '1 day'`,
      [t.tenant.id],
    );
    return c.json({ ai: await publicAiSettings(db, await loadAiSettings(db, t.tenant.id)), usedToday: Number(n) });
  });

  app.put('/ai', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    const body = parse(aiInput, await readJson(c));
    if (body.mode === 'platform' && !(await platformAi(db, { forBusinesses: true }))) throw new ApiError(400, 'ai_platform_off', 'NoosGuard has no Claude access configured. Use your own key instead.');
    // Prove the address, key and model work before anything is saved.
    const target = await draftTarget(t.tenant.id, body);
    let check: Awaited<ReturnType<typeof testAi>> | null = null;
    if (target) {
      try {
        check = await testAi(target);
      } catch (err) {
        throw new ApiError(400, 'ai_rejected', `The AI provider did not accept this: ${safeError(err, target.apiKey)}`);
      }
    }
    await saveAiSettings(db, t.tenant.id, t.actor.label, body);
    if (check) await recordAiResult(db, t.tenant.id, null);
    await audit(db, t.actor, 'settings.ai_saved', {
      tenantId: t.tenant.id,
      target: body.mode,
      detail: { baseUrl: target?.mode === 'own' ? target.baseURL : undefined, model: target?.model, keyChanged: Boolean(body.apiKey), dailyCap: body.dailyCap },
    });
    return c.json({ ai: await publicAiSettings(db, await loadAiSettings(db, t.tenant.id)), check });
  });

  app.post('/ai/test', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    const target = await resolveAi(db, t.tenant.id);
    if (!target) return c.json({ ok: false, error: 'NoosAI uses only its built-in model; nothing to test.' });
    try {
      const r = await testAi(target);
      await recordAiResult(db, t.tenant.id, null);
      return c.json(r);
    } catch (err) {
      const error = safeError(err, target.apiKey);
      await recordAiResult(db, t.tenant.id, error);
      return c.json({ ok: false, error });
    }
  });

  /** The own key's quota, when the gateway publishes one. */
  app.post('/ai/quota', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    const target = await resolveAi(db, t.tenant.id);
    if (!target || target.mode !== 'own') return c.json({ quota: null });
    return c.json({ quota: await checkQuota(target) });
  });

  /** Models the provider offers, for the picker. Uses typed values or the stored key. */
  app.post('/ai/models', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    const body = parse(aiInput.pick({ mode: true, baseUrl: true, apiKey: true }), await readJson(c));
    const target = await draftTarget(t.tenant.id, body);
    if (!target) return c.json({ models: [] });
    try {
      return c.json({ models: await listAiModels(target) });
    } catch (err) {
      throw new ApiError(400, 'ai_rejected', `Could not list models: ${safeError(err, target.apiKey)}`);
    }
  });

  app.delete('/ai', async (c) => {
    const t = await ctx(c);
    t.require('connectors.manage');
    await clearAiSettings(db, t.tenant.id, t.actor.label);
    await audit(db, t.actor, 'settings.ai_removed', { tenantId: t.tenant.id });
    return c.json({ ai: await publicAiSettings(db, await loadAiSettings(db, t.tenant.id)) });
  });

  return app;
}
