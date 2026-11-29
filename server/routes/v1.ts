import { createPage } from '../services/pages';
import { sessionDetail } from '../services/insight';
import { explain } from '../services/copilot';
import { getProtection } from '../services/protection';
import { edgeGeo } from '../lib/geo';
import { applyPendingOutcomes } from '../services/connectors';
import { clientIp, limiter } from '../lib/clientIp';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db, Queryable } from '../db';
import { sha256Hex, uuid } from '../lib/crypto';
import { conflict, notFound, parse, readJson } from '../lib/http';
import { activePolicies, POLICY_SNAPSHOT_MINUTES } from '../services/policy';
import { publish } from '../lib/bus';
import { recordCard } from '../services/cards';
import { DEFAULT_PULSE, pulseCheck } from '../services/pulse';
import { ingestBeacon, ingestCspReport } from '../services/shield';
import { LAB_ORIGIN } from '../services/lab/dataset';
import { attachApproval, createLinkCode, linkedUser } from '../services/noosid';
import { onPaymentOutcome } from '../services/ml/playbooks';
import { labelByOrderRef } from '../services/ml/registry';
import { tenantFromApiKey, tenantFromPublishableKey } from '../services/tenants';
import {
  createSession,
  decide,
  enrollDevice,
  getSession,
  merchantDecision,
  unlinkDevice,
  type Tenant,
} from '../services/trust';

/* The merchant-facing contract. Server-to-server calls authenticate with a
   secret API key (Authorization: Bearer ngk_...). Mutating calls accept an
   Idempotency-Key: a replay returns the stored response; a different body under
   the same key is rejected with HTTP 409. */

type Vars = { Variables: { tenant: Tenant & { keyId: string } } };

async function idempotent<T>(
  db: Db,
  c: Context,
  tenant: Tenant,
  op: string,
  body: unknown,
  fn: (q: Queryable) => Promise<T>,
  status = 200,
) {
  const key = c.req.header('idempotency-key');
  if (!key) {
    const out = await db.tx(fn);
    return c.json(out as object, status as 200);
  }
  if (key.length > 128) throw conflict('Idempotency-Key too long.');
  const reqHash = sha256Hex(JSON.stringify(body ?? null));
  const result = await db.tx(async (q) => {
    const [prev] = await q.query<{ request_hash: string; status_code: number; response: unknown }>(
      `SELECT request_hash, status_code, response FROM idempotency_records WHERE tenant_id=$1 AND op=$2 AND key=$3 AND livemode=$4`,
      [tenant.id, op, key, tenant.livemode],
    );
    if (prev) {
      if (prev.request_hash !== reqHash) {
        throw conflict('Idempotency-Key reused with a different request body.', { op });
      }
      return { replay: true, status: prev.status_code, body: prev.response };
    }
    const out = await fn(q);
    await q.query(
      `INSERT INTO idempotency_records (tenant_id, op, key, request_hash, status_code, response, livemode) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [tenant.id, op, key, reqHash, status, JSON.stringify(out), tenant.livemode],
    );
    return { replay: false, status, body: out };
  });
  c.header('idempotent-replayed', String(result.replay));
  return c.json(result.body as object, result.status as 200);
}

const money = z.number().int().positive().max(2_000_000_000);
const ref = z.string().trim().min(1).max(120);

const createSchema = z.object({
  orderRef: ref,
  paymentRef: ref.optional(),
  amountCents: money,
  currency: z.string().regex(/^[A-Za-z]{3}$/),
  customerRef: ref,
  merchantLabel: z.string().max(120).optional(),
  deviceRef: ref.optional(),
  customerEmail: z.string().trim().email().max(200).optional(),
  /** Optional, when the merchant knows it (e.g. from its own edge): ISO country of the shopper. */
  shopperCountry: z.string().trim().regex(/^[A-Za-z]{2}$/).optional(),
  card: z
    .object({
      bin: z.string().regex(/^\d{6,8}$/),
      last4: z.string().regex(/^\d{4}$/),
      fingerprint: z.string().min(8).max(128),
    })
    .optional(),
});

/** "/v1/sessions/6f1…/decide" → "/v1/sessions/:id/decide"; customer refs are hidden too. */
export function routeShape(p: string) {
  return p
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replace(/\/(customers)\/[^/]+/, '/$1/:ref')
    .slice(0, 120);
}

const deviceLimit = limiter(120, 60_000);
const perKey = limiter(1200, 60_000);
const badKeyByIp = limiter(60, 10 * 60_000);

export function v1Routes(db: Db) {
  const app = new Hono<Vars>();

  /* ------------------------------------------- publishable-key (browser) */

  const corsFor = async (c: Context, pk: string | undefined) => {
    const tenant = await tenantFromPublishableKey(db, pk);
    const origin = c.req.header('origin');
    if (origin && tenant.allowed_origins.includes(origin)) {
      c.header('access-control-allow-origin', origin);
      c.header('vary', 'origin');
    }
    return tenant;
  };
  /** Telemetry writes need an Origin from the merchant's own sites (security review E-10):
      a script without one, or from elsewhere, cannot plant alerts with the public key. */
  const telemetryAllowed = (c: Context, tenant: { allowed_origins: string[]; livemode: boolean }, origin = c.req.header('origin')) =>
    Boolean(origin && (tenant.allowed_origins.includes(origin) || (!tenant.livemode && origin === LAB_ORIGIN)));

  app.options('/shield/*', async (c) => {
    await corsFor(c, c.req.query('pk'));
    c.header('access-control-allow-methods', 'POST');
    c.header('access-control-allow-headers', 'content-type');
    return c.body(null, 204);
  });

  app.post('/shield/beacon', async (c) => {
    const tenant = await corsFor(c, c.req.query('pk'));
    if (!telemetryAllowed(c, tenant)) return c.body(null, 403);
    const raw = await c.req.text();
    if (raw.length > 64_000) return c.body(null, 413);
    const body = parse(
      z.object({
        page: z.string().max(300),
        origin: z.string().max(200),
        kind: z.enum(['inventory', 'mutation']),
        scripts: z.array(z.object({ src: z.string(), integrity: z.string().nullish(), hash: z.string().nullish() })).optional(),
        forms: z.array(z.object({ action: z.string() })).optional(),
        iframes: z.array(z.string()).optional(),
        mutation: z
          .object({ type: z.enum(['script_added', 'form_action_changed', 'iframe_added', 'input_listener']), detail: z.string() })
          .optional(),
      }),
      JSON.parse(raw || '{}'),
    );
    await db.tx((q) => ingestBeacon(q, tenant, body));
    return c.body(null, 204);
  });

  /** noosguard.js reports the device once per page: its location (from the edge) for this deviceRef. */
  app.post('/shield/device', async (c) => {
    const tenant = await corsFor(c, c.req.query('pk'));
    if (!telemetryAllowed(c, tenant)) return c.body(null, 403);
    const ip = clientIp(c);
    if (deviceLimit.blocked(ip)) return c.body(null, 429);
    deviceLimit.hit(ip);
    const raw = await c.req.text();
    if (raw.length > 2000) return c.body(null, 413);
    const body = parse(z.object({ deviceRef: ref }), JSON.parse(raw || '{}'));
    const geo = edgeGeo(c);
    if (geo) {
      await db.query(
        `INSERT INTO device_geo (tenant_id, livemode, device_ref, country, city, lat, lon) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (tenant_id, livemode, device_ref) DO UPDATE SET country=$4, city=$5, lat=$6, lon=$7, seen_at=NOW()`,
        [tenant.id, tenant.livemode, body.deviceRef, geo.country, geo.city, geo.lat, geo.lon],
      );
    }
    return c.body(null, 204);
  });

  app.post('/shield/csp', async (c) => {
    const tenant = await corsFor(c, c.req.query('pk'));
    // Browsers send CSP reports without an Origin header; accept those only
    // when the report's document belongs to an allowed site.
    const raw = await c.req.text();
    let report: Record<string, unknown> = {};
    try {
      report = JSON.parse(raw);
    } catch {
      return c.body(null, 204);
    }
    const list = Array.isArray(report) ? report.map((r) => (r as { body?: Record<string, unknown> }).body ?? r) : [report];
    for (const r of list.slice(0, 10)) {
      const doc = String((r as Record<string, unknown>)['document-uri'] ?? (r as Record<string, unknown>).documentURL ?? '');
      let docOrigin: string | undefined;
      try {
        docOrigin = new URL(doc).origin;
      } catch {
        docOrigin = undefined;
      }
      if (!telemetryAllowed(c, tenant, docOrigin)) continue;
      await ingestCspReport(db, tenant, r as Record<string, unknown>);
    }
    return c.body(null, 204);
  });

  /* --------------------------------------------- secret-key (server) ---- */

  app.use('*', async (c, next) => {
    const auth = c.req.header('authorization') ?? '';
    const ip = clientIp(c);
    if (badKeyByIp.blocked(ip)) return c.json({ error: { code: 'rate_limited', message: 'Too many requests with an invalid API key.' } }, 429);
    let tenant: Awaited<ReturnType<typeof tenantFromApiKey>>;
    try {
      tenant = await tenantFromApiKey(db, auth.replace(/^Bearer\s+/i, ''));
    } catch (err) {
      badKeyByIp.hit(ip);
      throw err;
    }
    // Per key: generous for a real shop, a ceiling for a leaked key or a runaway loop.
    if (perKey.blocked(tenant.keyId)) {
      c.header('retry-after', '60');
      return c.json({ error: { code: 'rate_limited', message: 'Too many requests for this API key (1200 per minute). Slow down and retry.' } }, 429);
    }
    perKey.hit(tenant.keyId);
    c.set('tenant', tenant);
    c.header('noosguard-mode', tenant.livemode ? 'live' : 'test');
    publish(tenant, 'api.request', { method: c.req.method, path: c.req.path });
    const started = Date.now();
    await next();
    // Integration log for the merchant: route shape, status, latency, error code. No bodies.
    const status = c.res.status;
    const errorCode = status >= 400 ? await c.res.clone().json().then((b: { error?: { code?: string } }) => b.error?.code ?? null).catch(() => null) : null;
    void db
      .query(
        `INSERT INTO api_request_log (tenant_id, livemode, method, path, status, ms, error_code, key_prefix, sdk) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          tenant.id,
          tenant.livemode,
          c.req.method,
          routeShape(c.req.path),
          status,
          Date.now() - started,
          errorCode,
          auth.replace(/^Bearer\s+/i, '').slice(0, 13),
          (c.req.header('user-agent') ?? '').match(/^noosguard-[a-z]+\/[\d.]+/)?.[0] ?? null,
        ],
      )
      .catch(() => undefined);
  });

  /** Hosted protected checkout page: the shopper signs / approves on NoosGuard's page and comes back signed. */
  app.post('/checkout/pages', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      createSchema.extend({ returnUrl: z.string().url().max(500), cancelUrl: z.string().url().max(500), locale: z.enum(['vi', 'en']).optional() }),
      await readJson(c),
    );
    return c.json(await createPage(db, tenant, body), 201);
  });

  app.post('/sessions', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(createSchema, await readJson(c));
    return idempotent(
      db,
      c,
      tenant,
      'create',
      body,
      async (q) => {
        const out = await createSession(q, tenant, body);
        // Linked NoosID customers approve in the NoosID app with a passkey.
        const noosid = await attachApproval(q, tenant, out.session.id, body.customerRef, out.session.verdict);
        return { ...out, noosid };
      },
      201,
    );
  });

  /* ------------------------------------------------ NoosID (people) ---- */

  app.post('/noosid/link-codes', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(z.object({ customerRef: ref }), await readJson(c));
    return c.json(await db.tx((q) => createLinkCode(q, tenant, body.customerRef)), 201);
  });

  app.get('/noosid/customers/:customerRef', async (c) => {
    const tenant = c.get('tenant');
    const userId = await linkedUser(db, tenant, c.req.param('customerRef'));
    return c.json({ linked: Boolean(userId) });
  });

  app.get('/sessions/:id', async (c) => c.json(await getSession(db, c.get('tenant'), c.req.param('id'))));

  /** Why this decision was made: layers, model weighing and a plain-language explanation (advice only). */
  app.get('/sessions/:id/explain', async (c) => {
    const tenant = c.get('tenant');
    const d = await sessionDetail(db, { id: tenant.id, livemode: tenant.livemode }, c.req.param('id'));
    if (!d) throw notFound('Session not found.');
    const locale = c.req.query('locale') === 'en' ? 'en' : 'vi';
    const explanation = await explain(db, d, tenant.id, locale);
    return c.json({
      sessionId: d.session.id,
      verdict: d.session.verdict,
      reviewStatus: d.session.review_status,
      layers: d.layers,
      model: d.model ? { version: d.model.version, risk: d.model.p, threshold: d.model.threshold, factors: d.model.contributions.slice(0, 6) } : null,
      explanation,
    });
  });

  /** A customer's recent decisions, bound device and NoosID status (for the merchant's customer page). */
  app.get('/customers/:ref/risk', async (c) => {
    const tenant = c.get('tenant');
    const customerRef = parse(ref, c.req.param('ref'));
    const p = [tenant.id, tenant.livemode, customerRef];
    const [sessions, [counts], [device], [link]] = await Promise.all([
      db.query(
        `SELECT id, order_ref, amount_cents, currency, verdict, review_status, approval_method, created_at FROM tx_sessions
         WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 ORDER BY created_at DESC LIMIT 20`,
        p,
      ),
      db.query<Record<string, string>>(
        `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
           COUNT(*) FILTER (WHERE verdict='DENY') AS deny, COUNT(*) FILTER (WHERE review_status='REJECTED') AS rejected
         FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3`,
        p,
      ),
      db.query(`SELECT status, enrolled_at, last_signed_at FROM devices WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE' LIMIT 1`, p),
      db.query(`SELECT created_at FROM noosid_links WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 AND status='ACTIVE' LIMIT 1`, p),
    ]);
    return c.json({
      customerRef,
      counts: Object.fromEntries(Object.entries(counts ?? {}).map(([k, v]) => [k, Number(v)])),
      device: device ?? null,
      noosid: { linked: Boolean(link), since: (link as { created_at?: string } | undefined)?.created_at ?? null },
      sessions,
    });
  });

  app.post('/devices/enroll', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      z.object({ customerRef: ref, publicJwk: z.record(z.string(), z.unknown()), userAgent: z.string().max(300).optional() }),
      await readJson(c),
    );
    return c.json(await db.tx((q) => enrollDevice(q, tenant, body)), 201);
  });

  app.post('/devices/unlink', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(z.object({ customerRef: ref }), await readJson(c));
    return c.json(await db.tx((q) => unlinkDevice(q, tenant, body, { id: null, label: `tenant:${tenant.slug}` })));
  });

  app.post('/sessions/:id/decide', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      z.object({ action: z.enum(['approve', 'deny']), signature: z.string().min(40).max(200) }),
      await readJson(c),
    );
    const sessionId = c.req.param('id');
    return idempotent(db, c, tenant, `decide:${sessionId}`, body, (q) => decide(q, tenant, { sessionId, ...body }));
  });

  app.post('/sessions/:id/merchant-decision', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      z.object({ decision: z.enum(['release', 'reject']), note: z.string().max(500).optional() }),
      await readJson(c),
    );
    const sessionId = c.req.param('id');
    return idempotent(db, c, tenant, `merchant:${sessionId}`, body, (q) =>
      merchantDecision(q, tenant, { sessionId, ...body }, { id: null, label: `tenant:${tenant.slug}` }),
    );
  });

  /* ------------------------------------------- risk overview (merchant) */

  /** Everything a merchant's own admin needs for a risk panel, in one call. */
  app.get('/risk/overview', async (c) => {
    const tenant = c.get('tenant');
    const p = [tenant.id, tenant.livemode];
    const [totals] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) AS sessions,
         COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
         COUNT(*) FILTER (WHERE verdict='DENY') AS deny,
         COUNT(*) FILTER (WHERE review_status='PENDING') AS pending_review
       FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours'`,
      p,
    );
    const valueByCurrency = await db.query(
      `SELECT currency, COUNT(*)::int AS sessions,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='ALLOW'), 0)::bigint AS allowed,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict IN ('HOLD','DENY')), 0)::bigint AS stopped
       FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours'
       GROUP BY currency ORDER BY COUNT(*) DESC`,
      p,
    );
    const series = await db.query(
      `SELECT date_trunc('hour', created_at) AS bucket,
         COUNT(*) FILTER (WHERE verdict='ALLOW')::int AS allow, COUNT(*) FILTER (WHERE verdict='HOLD')::int AS hold,
         COUNT(*) FILTER (WHERE verdict='DENY')::int AS deny
       FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours'
       GROUP BY 1 ORDER BY 1`,
      p,
    );
    const sessionCols = `s.id, s.order_ref, s.payment_ref, s.amount_cents, s.currency, s.customer_ref, s.verdict, s.reasons,
       s.review_status, s.approval_method, s.card_bin, s.card_last4, s.card_brand, s.card_issuer, s.created_at, s.decided_at,
       (f.scores->'champion'->>'p')::float AS risk`;
    const reviewQueue = await db.query(
      `SELECT ${sessionCols} FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id
       WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.review_status='PENDING' ORDER BY s.decided_at DESC NULLS LAST LIMIT 50`,
      p,
    );
    const recent = await db.query(
      `SELECT ${sessionCols} FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id
       WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.verdict IS NOT NULL ORDER BY s.created_at DESC LIMIT 30`,
      p,
    );
    const [protections] = await db.query<Record<string, string>>(
      `SELECT
         (SELECT COUNT(*) FROM pulse_attempts WHERE tenant_id=$1 AND livemode=$2 AND verdict='BLOCK' AND created_at > NOW() - interval '24 hours') AS pulse_blocks,
         (SELECT COUNT(*) FROM shield_alerts WHERE tenant_id=$1 AND livemode=$2 AND acknowledged_at IS NULL) AS open_alerts,
         (SELECT COUNT(*) FROM cards WHERE tenant_id=$1 AND livemode=$2 AND status='BLOCKED') AS blocked_cards,
         (SELECT COUNT(*) FROM blocked_devices WHERE tenant_id=$1 AND livemode=$2 AND (expires_at IS NULL OR expires_at > NOW())) AS blocked_devices,
         (SELECT COUNT(*) FROM ai_playbook_runs WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours') AS playbook_runs,
         (SELECT COUNT(*) FROM noosid_links WHERE tenant_id=$1 AND livemode=$2 AND status='ACTIVE') AS noosid_customers`,
      p,
    );
    const alerts = await db.query(
      `SELECT id, page, kind, severity, detail, created_at FROM shield_alerts WHERE tenant_id=$1 AND livemode=$2 AND acknowledged_at IS NULL
       ORDER BY created_at DESC LIMIT 8`,
      p,
    );
    const [model] = await db.query(
      `SELECT version, promoted_at, (metrics->'validation'->>'auc')::float AS auc FROM ai_models
       WHERE tenant_id=$1 AND livemode=$2 AND status='CHAMPION'`,
      p,
    );
    const policies = await activePolicies(db, tenant.id, tenant.livemode);
    const labRuns = tenant.livemode
      ? []
      : await db.query(
          `SELECT id, scenario, status, stats - 'byLayer' AS stats, started_at, finished_at FROM lab_runs WHERE tenant_id=$1
           ORDER BY started_at DESC LIMIT 6`,
          [tenant.id],
        );
    return c.json({
      livemode: tenant.livemode,
      generatedAt: new Date().toISOString(),
      totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Number(v)])),
      protections: Object.fromEntries(Object.entries(protections).map(([k, v]) => [k, Number(v)])),
      /** Amounts in minor units, summed per currency only. */
      valueByCurrency: valueByCurrency.map((v) => ({ ...v, allowed: Number(v.allowed), stopped: Number(v.stopped) })),
      series,
      reviewQueue,
      recent,
      alerts,
      model: model ?? null,
      policies,
      labRuns,
    });
  });

  /** The merchant's protection settings an SDK needs at runtime (fail mode). */
  app.get('/protection', async (c) => {
    const tenant = c.get('tenant');
    const p = await getProtection(db, tenant);
    return c.json({ failMode: p.failMode, preset: p.preset, livemode: tenant.livemode });
  });

  /** Attach the gateway's payment id (e.g. PayPal capture id) after charging, so
      disputes reported by payment connectors reach this session. */
  app.post('/sessions/:id/payment', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(z.object({ paymentRef: ref }), await readJson(c));
    const id = c.req.param('id');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Session not found.');
    const rows = await db.query(
      `UPDATE tx_sessions SET payment_ref=$4 WHERE id=$1 AND tenant_id=$2 AND livemode=$3 AND (payment_ref IS NULL OR payment_ref=$4) RETURNING id`,
      [id, tenant.id, tenant.livemode, body.paymentRef],
    );
    if (!rows.length) throw conflict('Session not found or it already has a different payment reference.');
    const labels = await applyPendingOutcomes(db, tenant, id, body.paymentRef);
    return c.json({ ok: true, paymentRef: body.paymentRef, labelsApplied: labels });
  });

  app.get('/policy', async (c) => {
    const tenant = c.get('tenant');
    const policies = await activePolicies(db, tenant.id, tenant.livemode);
    return c.json({
      livemode: tenant.livemode,
      snapshotMinutes: POLICY_SNAPSHOT_MINUTES,
      generatedAt: new Date().toISOString(),
      policies,
      pulse: { ...DEFAULT_PULSE, ...(tenant.pulse_config ?? {}) },
    });
  });

  app.post('/events', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      z.object({
        outcome: z.enum(['approved', 'declined', 'gateway_error']),
        orderRef: ref.optional(),
        deviceRef: ref.optional(),
        customerRef: ref.optional(),
        checkoutEndpoint: z.string().max(80).default('checkout'),
        cardBin: z.string().regex(/^\d{6,8}$/).optional(),
        cardLast4: z.string().regex(/^\d{4}$/).optional(),
        cardFingerprint: z.string().min(8).max(128).optional(),
        signed: z.boolean().default(false),
        amountCents: money.optional(),
        /** Issuer response code, e.g. "51" insufficient funds, "43" stolen card. */
        declineCode: z.string().trim().max(40).optional(),
      }),
      await readJson(c),
    );
    await db.tx(async (q) => {
      await q.query(
        `INSERT INTO payment_events (id, tenant_id, outcome, order_ref, device_ref, checkout_endpoint, card_bin, signed, amount_cents,
           livemode, card_last4, card_fingerprint, customer_ref, decline_code)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          uuid(),
          tenant.id,
          body.outcome,
          body.orderRef ?? null,
          body.deviceRef ?? null,
          body.checkoutEndpoint,
          body.cardBin ?? null,
          body.signed,
          body.amountCents ?? null,
          tenant.livemode,
          body.cardLast4 ?? null,
          body.cardFingerprint ?? null,
          body.customerRef ?? null,
          body.declineCode ?? null,
        ],
      );
      if (body.cardBin && body.cardLast4 && body.cardFingerprint) {
        await recordCard(q, tenant, {
          bin: body.cardBin,
          last4: body.cardLast4,
          fingerprint: body.cardFingerprint,
          customerRef: body.customerRef,
          declined: body.outcome !== 'approved',
        });
      }
      const pb = await onPaymentOutcome(q, tenant, {
        outcome: body.outcome,
        declineCode: body.declineCode,
        fingerprint: body.cardFingerprint,
        orderRef: body.orderRef,
      });
      // An issuer "lost/stolen" answer is a fraud label for the session.
      if (pb.stolen && body.orderRef) await labelByOrderRef(q, tenant, body.orderRef, 'issuer', 'fraud');
    });
    publish(tenant, 'payment.event', { outcome: body.outcome, amountCents: body.amountCents ?? null, bin: body.cardBin ?? null });
    return c.json({ accepted: true, livemode: tenant.livemode }, 202);
  });

  app.post('/pulse/check', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      z.object({ cardBin: z.string().regex(/^\d{6,8}$/), cardFingerprint: z.string().min(8).max(128), deviceRef: ref }),
      await readJson(c),
    );
    return c.json(
      await db.tx(async (q) => {
        const [card] = await q.query<{ status: 'OK' | 'WATCH' | 'BLOCKED' }>(
          `SELECT status FROM cards WHERE tenant_id=$1 AND livemode=$2 AND fingerprint=$3`,
          [tenant.id, tenant.livemode, body.cardFingerprint],
        );
        return pulseCheck(q, tenant, { ...body, cardStatus: card?.status });
      }),
    );
  });

  return app;
}
