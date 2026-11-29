import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { recentEvents, subscribe } from '../lib/bus';
import { badRequest, notFound, parse, readJson } from '../lib/http';
import { z } from 'zod';
import { uuid } from '../lib/crypto';
import { audit } from '../services/audit';
import { openManualCase } from '../services/cases';
import { publicSession } from '../services/trust';
import { mapData, mapSessions } from '../services/map';
import { buildGraph } from '../services/graph';
import { mapAnalysis, pipeline, riskOverview } from '../services/noosai';

/* Read-side of the dashboard: overview, analytics, the unified security-event
   feed, live stream, connection health and entity registries. Every query is
   scoped to tenant + Test/Live mode. */

type Vars = { Variables: { user: ConsoleUser } };

const RANGES: Record<string, { span: string; bucket: string }> = {
  '1h': { span: '1 hour', bucket: '2 minutes' },
  '24h': { span: '24 hours', bucket: '1 hour' },
  '7d': { span: '7 days', bucket: '6 hours' },
  '30d': { span: '30 days', bucket: '1 day' },
};

const n = (v: unknown) => Number(v ?? 0);

function freshness(last: string | Date | null | undefined) {
  if (!last) return { status: 'never' as const, lastSeen: null };
  const ageMs = Date.now() - new Date(last).getTime();
  return { status: ageMs < 10 * 60_000 ? ('connected' as const) : ('idle' as const), lastSeen: new Date(last).toISOString() };
}

export function insightsRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));

  /* ----------------------------------------------------------------- map */

  const mapScope = (c: Parameters<typeof tenantContext>[1], t: { tenant: { id: string }; livemode: boolean }) => ({
    tenantId: t.tenant.id,
    livemode: t.livemode,
    range: c.req.query('range') ?? '7d',
    verdict: ['ALLOW', 'HOLD', 'DENY', 'REVIEW'].includes(c.req.query('verdict') ?? '') ? (c.req.query('verdict') as string) : null,
  });
  app.get('/anomalies', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT id, kind, detail, created_at FROM anomaly_alerts WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 50`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ alerts: rows });
  });

  const days = (v: string | undefined, def = 7) => Math.min(90, Math.max(1, Number(v) || def));

  /** The transaction network: clusters of customers linked by devices and cards, with NoosAI's reading. */
  app.get('/network', async (c) => {
    const t = await ctx(c);
    const g = await buildGraph(db, t.tenant, days(c.req.query('days'), 30), { includeLab: c.req.query('lab') !== '0' });
    const minSize = Math.max(1, Number(c.req.query('min')) || 2);
    const onlyRings = c.req.query('rings') === '1';
    const clusters = g.clusters.filter((k) => k.nodes >= minSize && (!onlyRings || k.ring)).slice(0, 200);
    const keep = new Set(clusters.map((k) => k.id));
    const nodes = g.nodes.filter((n) => keep.has(n.cluster)).slice(0, 1500);
    const ids = new Set(nodes.map((n) => n.id));
    return c.json({
      sessions: g.sessions,
      totals: { clusters: g.clusters.length, rings: g.clusters.filter((k) => k.ring).length, highRisk: g.clusters.filter((k) => k.analysis.level === 'high').length },
      clusters,
      nodes,
      edges: g.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
    });
  });

  /** Act on a cluster: block its customers (lists.manage) or open a case on its latest payment (cases). */
  app.post('/network/actions', async (c) => {
    const t = await ctx(c);
    const b = parse(
      z.object({ action: z.enum(['block_customers', 'open_case']), customers: z.array(z.string().min(1).max(120)).min(1).max(50), note: z.string().trim().max(500) }),
      await readJson(c),
    );
    // Only references that really are this business's customers (pseudonyms and made-up values are refused).
    const known = (
      await db.query<{ customer_ref: string }>(
        `SELECT DISTINCT customer_ref FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref = ANY($3)`,
        [t.tenant.id, t.livemode, b.customers],
      )
    ).map((r) => r.customer_ref);
    if (!known.length) throw badRequest('None of these customers belong to this business.');
    if (b.action === 'block_customers') {
      t.require('lists.manage');
      let added = 0;
      for (const ref of known) {
        const r = await db.query(
          `INSERT INTO tenant_lists (id, tenant_id, livemode, list, kind, value, note, created_by) VALUES ($1,$2,$3,'block','customer',$4,$5,$6)
           ON CONFLICT (tenant_id, livemode, kind, value) DO NOTHING RETURNING id`,
          [uuid(), t.tenant.id, t.livemode, ref, b.note.slice(0, 200), t.actor.label],
        );
        added += r.length;
      }
      await audit(db, t.actor, 'network.customers_blocked', { tenantId: t.tenant.id, detail: { customers: known.length, added, note: b.note } });
      return c.json({ blocked: added, alreadyListed: known.length - added });
    }
    t.require('cases');
    const [latest] = await db.query<{ id: string }>(
      `SELECT id FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref = ANY($3) ORDER BY created_at DESC LIMIT 1`,
      [t.tenant.id, t.livemode, known],
    );
    const out = await openManualCase(db, t, latest.id, `Network cluster (${known.length} customers): ${b.note}`);
    return c.json(out, 201);
  });

  app.get('/noosai/map', async (c) => {
    const t = await ctx(c);
    return c.json(await mapAnalysis(db, t.tenant, days(c.req.query('days'))));
  });
  app.get('/noosai/risk', async (c) => {
    const t = await ctx(c);
    return c.json(await riskOverview(db, t.tenant, days(c.req.query('days'))));
  });
  app.get('/noosai/pipeline', async (c) => {
    const t = await ctx(c);
    return c.json(await pipeline(db, t.tenant, days(c.req.query('days'))));
  });

  app.get('/map', async (c) => {
    const t = await ctx(c);
    return c.json(await mapData(db, mapScope(c, t)));
  });
  app.get('/map/sessions', async (c) => {
    const t = await ctx(c);
    const country = c.req.query('country') ?? '';
    if (!/^[A-Za-z]{2}$/.test(country)) return c.json({ sessions: [] });
    return c.json({ sessions: await mapSessions(db, mapScope(c, t), country, c.req.query('city') || null) });
  });

  /* ------------------------------------------------------------ overview */

  app.get('/overview', async (c) => {
    const t = await ctx(c);
    const p = [t.tenant.id, t.livemode];
    const [s] = await db.query<Record<string, string>>(
      `SELECT
         COUNT(*) FILTER (WHERE created_at > NOW() - interval '24 hours') AS sessions_24h,
         COUNT(*) FILTER (WHERE verdict='ALLOW' AND created_at > NOW() - interval '24 hours') AS allow_24h,
         COUNT(*) FILTER (WHERE verdict='HOLD' AND created_at > NOW() - interval '24 hours') AS hold_24h,
         COUNT(*) FILTER (WHERE verdict='DENY' AND created_at > NOW() - interval '24 hours') AS deny_24h,
         COUNT(*) FILTER (WHERE review_status='PENDING') AS review_pending
       FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const [d] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE status='ACTIVE') AS active FROM devices WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const [sh] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE acknowledged_at IS NULL) AS open_alerts,
              COUNT(*) FILTER (WHERE acknowledged_at IS NULL AND severity='high') AS open_high
       FROM shield_alerts WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const [pu] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE verdict='BLOCK') AS blocks, COUNT(*) FILTER (WHERE verdict='CHALLENGE') AS challenges,
              COUNT(*) AS attempts
       FROM pulse_attempts WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '24 hours'`,
      p,
    );
    const [w] = await db.query(
      `SELECT predicted_class, prediction, window_end FROM ai_windows WHERE tenant_id=$1 AND livemode=$2 ORDER BY window_end DESC LIMIT 1`,
      p,
    );
    const trend = await db.query(
      `SELECT date_trunc('minute', created_at) AS minute,
              COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow,
              COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
              COUNT(*) FILTER (WHERE verdict='DENY') AS deny
       FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - interval '60 minutes'
       GROUP BY 1 ORDER BY 1`,
      p,
    );
    const [policies] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE status='SUBMITTED') AS awaiting_checker,
              COUNT(*) FILTER (WHERE status='DRAFT') AS drafts,
              COUNT(*) FILTER (WHERE status='APPROVED' AND active_until > NOW()) AS active
       FROM policy_proposals WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    return c.json({
      tenant: { id: t.tenant.id, slug: t.tenant.slug, name: t.tenant.name },
      livemode: t.livemode,
      memberRole: t.memberRole,
      sessions: s,
      devices: d,
      shield: sh,
      pulse: pu,
      policies,
      ai: w ?? null,
      trend,
    });
  });

  /* ----------------------------------------------------------- analytics */

  app.get('/analytics', async (c) => {
    const t = await ctx(c);
    const range = RANGES[c.req.query('range') ?? '24h'] ?? RANGES['24h'];
    const p = [t.tenant.id, t.livemode, range.span, range.bucket];
    const bucketed = (table: string, cols: string) =>
      db.query(
        `SELECT date_bin($4::interval, created_at, TIMESTAMPTZ '2000-01-01') AS bucket, ${cols}
         FROM ${table} WHERE tenant_id=$1 AND livemode=$2 AND created_at > NOW() - $3::interval GROUP BY 1 ORDER BY 1`,
        p,
      );

    const [decisions, payments, pulse, shield] = await Promise.all([
      bucketed(
        'tx_sessions',
        `COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
         COUNT(*) FILTER (WHERE verdict='DENY') AS deny, COUNT(*) FILTER (WHERE verdict IS NULL) AS pending,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='ALLOW'), 0) AS allowed_cents`,
      ),
      bucketed(
        'payment_events',
        `COUNT(*) FILTER (WHERE outcome='approved') AS approved, COUNT(*) FILTER (WHERE outcome='declined') AS declined,
         COUNT(*) FILTER (WHERE outcome='gateway_error') AS gateway_error`,
      ),
      bucketed('pulse_attempts', `COUNT(*) FILTER (WHERE verdict='BLOCK') AS block, COUNT(*) FILTER (WHERE verdict='CHALLENGE') AS challenge, COUNT(*) AS total`),
      bucketed('shield_alerts', `COUNT(*) AS alerts, COUNT(*) FILTER (WHERE severity='high') AS high`),
    ]);

    const scoped = `tenant_id=$1 AND livemode=$2 AND created_at > NOW() - $3::interval`;
    const sp = [t.tenant.id, t.livemode, range.span];
    const [totals] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) AS sessions,
         COUNT(*) FILTER (WHERE verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE verdict='HOLD') AS hold,
         COUNT(*) FILTER (WHERE verdict='DENY') AS deny,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='ALLOW'), 0) AS allowed_cents,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='HOLD'), 0) AS held_cents,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='DENY'), 0) AS denied_cents,
         COUNT(DISTINCT customer_ref) AS customers
       FROM tx_sessions WHERE ${scoped}`,
      sp,
    );
    // Amounts are only ever summed within one currency.
    const valueByCurrency = await db.query<{ currency: string; sessions: string; allowed: string; held: string; denied: string }>(
      `SELECT currency, COUNT(*) AS sessions,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='ALLOW'), 0) AS allowed,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='HOLD'), 0) AS held,
         COALESCE(SUM(amount_cents) FILTER (WHERE verdict='DENY'), 0) AS denied
       FROM tx_sessions WHERE ${scoped} GROUP BY currency ORDER BY COUNT(*) DESC`,
      sp,
    );
    const [pay] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) AS events, COUNT(*) FILTER (WHERE outcome='approved') AS approved,
         COUNT(*) FILTER (WHERE outcome='declined') AS declined, COUNT(*) FILTER (WHERE outcome='gateway_error') AS gateway_error,
         COUNT(DISTINCT card_fingerprint) AS cards
       FROM payment_events WHERE ${scoped}`,
      sp,
    );
    const [pul] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) FILTER (WHERE verdict='BLOCK') AS blocks FROM pulse_attempts WHERE ${scoped}`,
      sp,
    );
    // Cards seen in range, from the registry (sessions + payment events both feed it).
    const [crd] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) AS cards FROM cards WHERE tenant_id=$1 AND livemode=$2 AND last_seen > NOW() - $3::interval`,
      sp,
    );
    const byBrand = await db.query(
      `SELECT COALESCE(card_brand,'UNKNOWN') AS key, COUNT(*) AS count,
         COUNT(*) FILTER (WHERE verdict='DENY') AS denied FROM tx_sessions WHERE ${scoped} AND card_bin IS NOT NULL
       GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
      sp,
    );
    const byIssuer = await db.query(
      `SELECT COALESCE(card_issuer,'Unknown issuer') AS key, COUNT(*) AS count,
         COUNT(*) FILTER (WHERE verdict='DENY') AS denied FROM tx_sessions WHERE ${scoped} AND card_bin IS NOT NULL
       GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
      sp,
    );
    const topReasons = await db.query(
      `SELECT split_part(r.value, ' ', 1) AS key, COUNT(*) AS count
       FROM tx_sessions s, jsonb_array_elements_text(s.reasons) r(value)
       WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.created_at > NOW() - $3::interval AND s.verdict IN ('HOLD','DENY')
       GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
      sp,
    );

    return c.json({
      range: c.req.query('range') ?? '24h',
      bucket: range.bucket,
      livemode: t.livemode,
      series: { decisions, payments, pulse, shield },
      totals: {
        sessions: n(totals.sessions),
        allow: n(totals.allow),
        hold: n(totals.hold),
        deny: n(totals.deny),
        allowedCents: n(totals.allowed_cents),
        heldCents: n(totals.held_cents),
        deniedCents: n(totals.denied_cents),
        customers: n(totals.customers),
        paymentEvents: n(pay.events),
        approved: n(pay.approved),
        declined: n(pay.declined),
        gatewayErrors: n(pay.gateway_error),
        cards: n(crd.cards),
        pulseBlocks: n(pul.blocks),
      },
      valueByCurrency: valueByCurrency.map((v) => ({
        currency: v.currency,
        sessions: n(v.sessions),
        allowed: n(v.allowed),
        held: n(v.held),
        denied: n(v.denied),
      })),
      breakdowns: { byBrand, byIssuer, topReasons },
    });
  });

  /* ----------------------------------------------------- security events */

  app.get('/events', async (c) => {
    const t = await ctx(c);
    const p = [t.tenant.id, t.livemode];
    const type = c.req.query('type');
    const want = (k: string) => !type || type === k;
    const out: Array<{ id: string; kind: string; at: string; severity: 'info' | 'low' | 'medium' | 'high'; title: string; detail: Record<string, unknown> }> = [];

    if (want('session')) {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, order_ref, amount_cents, currency, customer_ref, verdict, reasons, card_brand, card_issuer, card_last4,
           COALESCE(decided_at, created_at) AS at
         FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND verdict IS NOT NULL ORDER BY at DESC LIMIT 80`,
        p,
      );
      for (const r of rows) {
        const verdict = String(r.verdict);
        out.push({
          id: `s:${r.id}`,
          kind: 'session',
          at: new Date(r.at as string).toISOString(),
          severity: verdict === 'DENY' ? 'high' : verdict === 'HOLD' ? 'medium' : 'info',
          title: `${verdict} · ${r.order_ref}`,
          detail: r,
        });
      }
    }
    if (want('pulse')) {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, card_bin, device_ref, verdict, reasons, created_at FROM pulse_attempts
         WHERE tenant_id=$1 AND livemode=$2 AND verdict <> 'ALLOW' ORDER BY created_at DESC LIMIT 80`,
        p,
      );
      for (const r of rows) {
        out.push({
          id: `p:${r.id}`,
          kind: 'pulse',
          at: new Date(r.created_at as string).toISOString(),
          severity: r.verdict === 'BLOCK' ? 'high' : 'medium',
          title: `Pulse ${r.verdict} · BIN ${r.card_bin}`,
          detail: r,
        });
      }
    }
    if (want('shield')) {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, page, kind, severity, detail, acknowledged_at, created_at FROM shield_alerts
         WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 80`,
        p,
      );
      for (const r of rows) {
        out.push({
          id: `h:${r.id}`,
          kind: 'shield',
          at: new Date(r.created_at as string).toISOString(),
          severity: r.severity as 'low' | 'medium' | 'high',
          title: `Shield ${r.kind} · ${r.page}`,
          detail: r,
        });
      }
    }
    if (want('payment')) {
      const rows = await db.query<Record<string, unknown>>(
        `SELECT id, outcome, order_ref, card_bin, card_last4, amount_cents, signed, created_at FROM payment_events
         WHERE tenant_id=$1 AND livemode=$2 AND outcome <> 'approved' ORDER BY created_at DESC LIMIT 80`,
        p,
      );
      for (const r of rows) {
        out.push({
          id: `e:${r.id}`,
          kind: 'payment',
          at: new Date(r.created_at as string).toISOString(),
          severity: r.outcome === 'gateway_error' ? 'low' : 'medium',
          title: `Payment ${r.outcome}${r.order_ref ? ` · ${r.order_ref}` : ''}`,
          detail: r,
        });
      }
    }
    out.sort((a, b) => (a.at < b.at ? 1 : -1));
    return c.json({ events: out.slice(0, 150) });
  });

  /* ------------------------------------------------------- live stream */

  app.get('/stream', async (c) => {
    const t = await ctx(c);
    return streamSSE(c, async (stream) => {
      for (const e of recentEvents(t.tenant.id, t.livemode, 25)) {
        await stream.writeSSE({ id: String(e.id), event: 'ng', data: JSON.stringify(e) });
      }
      let open = true;
      const queue: string[] = [];
      const off = subscribe((e) => {
        if (e.tenantId === t.tenant.id && e.livemode === t.livemode) queue.push(JSON.stringify(e));
      });
      stream.onAbort(() => {
        open = false;
        off();
      });
      let beat = 0;
      while (open) {
        while (queue.length) await stream.writeSSE({ event: 'ng', data: queue.shift() as string });
        if (++beat % 30 === 0) await stream.writeSSE({ event: 'ping', data: String(Date.now()) });
        await stream.sleep(500);
      }
    });
  });

  /* ------------------------------------------------------- connections */

  app.get('/connection', async (c) => {
    const t = await ctx(c);
    const p = [t.tenant.id, t.livemode];
    const [api] = await db.query<{ last: string | null; keys: string }>(
      `SELECT MAX(last_used_at) AS last, COUNT(*) FILTER (WHERE revoked_at IS NULL) AS keys FROM api_keys WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const [sdk] = await db.query<{ last: string | null; pages: string; scripts: string }>(
      `SELECT MAX(last_seen) AS last, COUNT(DISTINCT page) AS pages, COUNT(*) AS scripts FROM shield_scripts WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const [noosid] = await db.query<{ last: string | null; active: string }>(
      `SELECT GREATEST(MAX(enrolled_at), MAX(last_signed_at)) AS last, COUNT(*) FILTER (WHERE status='ACTIVE') AS active
       FROM devices WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const [wh] = await db.query<Record<string, string | null>>(
      `SELECT t.webhook_url, (t.webhook_secret_enc IS NOT NULL) AS has_secret,
         (SELECT MAX(created_at) FROM webhook_deliveries d WHERE d.tenant_id=t.id AND d.livemode=$2) AS last,
         (SELECT COUNT(*) FROM webhook_deliveries d WHERE d.tenant_id=t.id AND d.livemode=$2 AND d.created_at > NOW() - interval '24 hours') AS total_24h,
         (SELECT COUNT(*) FROM webhook_deliveries d WHERE d.tenant_id=t.id AND d.livemode=$2 AND d.status='DELIVERED' AND d.created_at > NOW() - interval '24 hours') AS ok_24h,
         (SELECT ROUND(AVG(duration_ms)) FROM webhook_deliveries d WHERE d.tenant_id=t.id AND d.livemode=$2 AND d.duration_ms IS NOT NULL AND d.created_at > NOW() - interval '24 hours') AS avg_ms
       FROM tenants t WHERE t.id=$1`,
      p,
    );
    const [lastDelivery] = await db.query(
      `SELECT event, status, last_status_code, last_error, duration_ms, created_at FROM webhook_deliveries
       WHERE tenant_id=$1 AND livemode=$2 ORDER BY created_at DESC LIMIT 1`,
      p,
    );
    const [ai] = await db.query<{ last: string | null }>(`SELECT MAX(window_end) AS last FROM ai_windows WHERE tenant_id=$1 AND livemode=$2`, p);
    const [events] = await db.query<{ last: string | null; n24: string }>(
      `SELECT MAX(created_at) AS last, COUNT(*) FILTER (WHERE created_at > NOW() - interval '24 hours') AS n24
       FROM payment_events WHERE tenant_id=$1 AND livemode=$2`,
      p,
    );
    const sites = await db.query(`SELECT id, name, domain, platform, created_at FROM sites WHERE tenant_id=$1 ORDER BY created_at`, [t.tenant.id]);
    const total = n(wh.total_24h);
    return c.json({
      livemode: t.livemode,
      checks: {
        api: { ...freshness(api.last), activeKeys: n(api.keys) },
        events: { ...freshness(events.last), last24h: n(events.n24) },
        sdk: { ...freshness(sdk.last), pages: n(sdk.pages), scripts: n(sdk.scripts) },
        noosid: { ...freshness(noosid.last), activeDevices: n(noosid.active) },
        webhooks: {
          ...freshness(wh.last),
          endpoint: wh.webhook_url,
          hasSecret: Boolean(wh.has_secret),
          successRate24h: total ? n(wh.ok_24h) / total : null,
          avgMs: wh.avg_ms === null ? null : n(wh.avg_ms),
          lastDelivery: lastDelivery ?? null,
        },
        ai: freshness(ai.last),
      },
      sites,
    });
  });

  /* ----------------------------------------------------------- entities */

  app.get('/customers', async (c) => {
    const t = await ctx(c);
    const q = (c.req.query('q') ?? '').trim();
    const rows = await db.query(
      `SELECT s.customer_ref, COUNT(*) AS sessions, MAX(s.created_at) AS last_seen, MIN(s.created_at) AS first_seen,
         COUNT(*) FILTER (WHERE s.verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE s.verdict='HOLD') AS hold,
         COUNT(*) FILTER (WHERE s.verdict='DENY') AS deny,
         -- value only when the customer used a single currency (never add VND to USD)
         CASE WHEN COUNT(DISTINCT s.currency) = 1 THEN COALESCE(SUM(s.amount_cents) FILTER (WHERE s.verdict='ALLOW'),0) END AS allowed_cents,
         MIN(s.currency) AS currency, COUNT(DISTINCT s.currency) AS currencies,
         (SELECT COUNT(*) FROM devices d WHERE d.tenant_id=$1 AND d.livemode=$2 AND d.customer_ref=s.customer_ref AND d.status='ACTIVE') AS devices,
         (SELECT COUNT(*) FROM card_customers cc JOIN cards k ON k.id=cc.card_id WHERE k.tenant_id=$1 AND k.livemode=$2 AND cc.customer_ref=s.customer_ref) AS cards
       FROM tx_sessions s WHERE s.tenant_id=$1 AND s.livemode=$2 ${q ? 'AND s.customer_ref ILIKE $3' : ''}
       GROUP BY s.customer_ref ORDER BY last_seen DESC LIMIT 200`,
      q ? [t.tenant.id, t.livemode, `%${q}%`] : [t.tenant.id, t.livemode],
    );
    return c.json({ customers: rows });
  });

  app.get('/customers/:ref', async (c) => {
    const t = await ctx(c);
    const ref = c.req.param('ref');
    const p = [t.tenant.id, t.livemode, ref];
    const sessions = await db.query(
      `SELECT * FROM tx_sessions WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 ORDER BY created_at DESC LIMIT 50`,
      p,
    );
    if (sessions.length === 0) throw notFound('Customer not found.');
    const devices = await db.query(
      `SELECT id, thumbprint, status, user_agent, enrolled_at, unlinked_at, last_signed_at FROM devices
       WHERE tenant_id=$1 AND livemode=$2 AND customer_ref=$3 ORDER BY enrolled_at DESC`,
      p,
    );
    const cards = await db.query(
      `SELECT k.* FROM cards k JOIN card_customers cc ON cc.card_id=k.id
       WHERE k.tenant_id=$1 AND k.livemode=$2 AND cc.customer_ref=$3 ORDER BY k.last_seen DESC`,
      p,
    );
    // NoosID link: whether this customer approves payments with passkeys. The
    // merchant sees the link and passkey count, never the person's identity.
    const [noosid] = await db.query<{ created_at: string; passkeys: string; security_keys: string }>(
      `SELECT l.created_at,
         (SELECT COUNT(*) FROM noosid_credentials c WHERE c.user_id=l.user_id AND c.status='ACTIVE') AS passkeys,
         (SELECT COUNT(*) FROM noosid_credentials c WHERE c.user_id=l.user_id AND c.status='ACTIVE' AND c.kind='security_key') AS security_keys
       FROM noosid_links l WHERE l.tenant_id=$1 AND l.livemode=$2 AND l.customer_ref=$3 AND l.status='ACTIVE'`,
      p,
    );
    return c.json({
      customerRef: ref,
      sessions: sessions.map((s) => publicSession(s as never, t.tenant)),
      devices,
      cards,
      noosid: noosid
        ? { linked: true, since: noosid.created_at, passkeys: Number(noosid.passkeys), securityKeys: Number(noosid.security_keys) }
        : { linked: false },
    });
  });

  app.get('/cards', async (c) => {
    const t = await ctx(c);
    const q = (c.req.query('q') ?? '').trim();
    const status = c.req.query('status');
    const params: unknown[] = [t.tenant.id, t.livemode];
    let where = 'k.tenant_id=$1 AND k.livemode=$2';
    if (status) {
      params.push(status);
      where += ` AND k.status=$${params.length}`;
    }
    if (q) {
      params.push(`%${q}%`);
      where += ` AND (k.bin LIKE $${params.length} OR k.last4 LIKE $${params.length} OR k.issuer ILIKE $${params.length} OR k.brand ILIKE $${params.length})`;
    }
    const rows = await db.query(
      `SELECT k.*, (SELECT COUNT(*) FROM card_customers cc WHERE cc.card_id=k.id) AS customers
       FROM cards k WHERE ${where} ORDER BY k.last_seen DESC LIMIT 300`,
      params,
    );
    const [summary] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status='BLOCKED') AS blocked, COUNT(*) FILTER (WHERE status='WATCH') AS watch
       FROM cards WHERE tenant_id=$1 AND livemode=$2`,
      [t.tenant.id, t.livemode],
    );
    return c.json({ cards: rows, summary });
  });

  app.get('/banks', async (c) => {
    const t = await ctx(c);
    const rows = await db.query(
      `SELECT issuer, brand, issuer_country, COUNT(*) AS cards, SUM(attempts) AS attempts, SUM(declines) AS declines,
         COUNT(*) FILTER (WHERE status='BLOCKED') AS blocked, MAX(last_seen) AS last_seen
       FROM cards WHERE tenant_id=$1 AND livemode=$2 GROUP BY issuer, brand, issuer_country ORDER BY cards DESC LIMIT 100`,
      [t.tenant.id, t.livemode],
    );
    const directory = await db.query(`SELECT prefix, brand, issuer, country FROM bin_directory ORDER BY brand, issuer`);
    return c.json({ banks: rows, directory });
  });

  return app;
}
