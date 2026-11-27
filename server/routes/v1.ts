import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db, Queryable } from '../db';
import { sha256Hex, uuid } from '../lib/crypto';
import { conflict, parse, readJson } from '../lib/http';
import { activePolicies, POLICY_SNAPSHOT_MINUTES } from '../services/policy';
import { publish } from '../lib/bus';
import { recordCard } from '../services/cards';
import { DEFAULT_PULSE, pulseCheck } from '../services/pulse';
import { ingestBeacon, ingestCspReport } from '../services/shield';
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
      `SELECT request_hash, status_code, response FROM idempotency_records WHERE tenant_id=$1 AND op=$2 AND key=$3`,
      [tenant.id, op, key],
    );
    if (prev) {
      if (prev.request_hash !== reqHash) {
        throw conflict('Idempotency-Key reused with a different request body.', { op });
      }
      return { replay: true, status: prev.status_code, body: prev.response };
    }
    const out = await fn(q);
    await q.query(
      `INSERT INTO idempotency_records (tenant_id, op, key, request_hash, status_code, response) VALUES ($1,$2,$3,$4,$5,$6)`,
      [tenant.id, op, key, reqHash, status, JSON.stringify(out)],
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
  card: z
    .object({
      bin: z.string().regex(/^\d{6,8}$/),
      last4: z.string().regex(/^\d{4}$/),
      fingerprint: z.string().min(8).max(128),
    })
    .optional(),
});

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

  app.options('/shield/*', async (c) => {
    await corsFor(c, c.req.query('pk'));
    c.header('access-control-allow-methods', 'POST');
    c.header('access-control-allow-headers', 'content-type');
    return c.body(null, 204);
  });

  app.post('/shield/beacon', async (c) => {
    const tenant = await corsFor(c, c.req.query('pk'));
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

  app.post('/shield/csp', async (c) => {
    const tenant = await corsFor(c, c.req.query('pk'));
    const raw = await c.req.text();
    let report: Record<string, unknown> = {};
    try {
      report = JSON.parse(raw);
    } catch {
      return c.body(null, 204);
    }
    const list = Array.isArray(report) ? report.map((r) => (r as { body?: Record<string, unknown> }).body ?? r) : [report];
    for (const r of list.slice(0, 10)) await ingestCspReport(db, tenant, r as Record<string, unknown>);
    return c.body(null, 204);
  });

  /* --------------------------------------------- secret-key (server) ---- */

  app.use('*', async (c, next) => {
    const auth = c.req.header('authorization') ?? '';
    const tenant = await tenantFromApiKey(db, auth.replace(/^Bearer\s+/i, ''));
    c.set('tenant', tenant);
    c.header('noosguard-mode', tenant.livemode ? 'live' : 'test');
    publish(tenant, 'api.request', { method: c.req.method, path: c.req.path });
    await next();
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

  app.post('/devices/enroll', async (c) => {
    const tenant = c.get('tenant');
    const body = parse(
      z.object({ customerRef: ref, publicJwk: z.record(z.unknown()), userAgent: z.string().max(300).optional() }),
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
