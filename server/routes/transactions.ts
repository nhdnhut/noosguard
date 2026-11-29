import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { ApiError, parse, readJson } from '../lib/http';
import { audit } from '../services/audit';
import { merchantDecision, type Tenant } from '../services/trust';

/* Transactions of one business: faceted search, CSV export (data.export,
   audited) and bulk review of held payments (sessions.review). */

type Vars = { Variables: { user: ConsoleUser } };

const filters = z.object({
  verdict: z.enum(['ALLOW', 'HOLD', 'DENY', 'NONE']).optional(),
  review: z.enum(['PENDING', 'RELEASED', 'REJECTED']).optional(),
  min: z.coerce.number().int().min(0).optional(),
  max: z.coerce.number().int().min(0).optional(),
  country: z.string().regex(/^[A-Za-z]{2}$/).optional(),
  bin: z.string().regex(/^\d{6,8}$/).optional(),
  customer: z.string().trim().max(120).optional(),
  order: z.string().trim().max(120).optional(),
  minRisk: z.coerce.number().min(0).max(1).optional(),
  method: z.enum(['device_key', 'passkey', 'none']).optional(),
  hasCase: z.enum(['1', '0']).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(5000).default(100),
});

function where(f: z.infer<typeof filters>, tenantId: string, livemode: boolean) {
  const w = ['s.tenant_id=$1', 's.livemode=$2'];
  const a: unknown[] = [tenantId, livemode];
  const p = (v: unknown) => `$${a.push(v)}`;
  if (f.verdict === 'NONE') w.push('s.verdict IS NULL');
  else if (f.verdict) w.push(`s.verdict=${p(f.verdict)}`);
  if (f.review) w.push(`s.review_status=${p(f.review)}`);
  if (f.min != null) w.push(`s.amount_cents>=${p(f.min)}`);
  if (f.max != null) w.push(`s.amount_cents<=${p(f.max)}`);
  if (f.country) {
    const c = p(f.country.toUpperCase());
    w.push(`(s.geo_country=${c} OR s.card_country=${c})`);
  }
  if (f.bin) w.push(`s.card_bin=${p(f.bin)}`);
  if (f.customer) w.push(`s.customer_ref=${p(f.customer)}`);
  if (f.order) w.push(`s.order_ref ILIKE ${p(`%${f.order.replace(/[%_]/g, '')}%`)}`);
  if (f.minRisk != null) w.push(`(f.scores->'champion'->>'p')::float >= ${p(f.minRisk)}`);
  if (f.method === 'none') w.push('s.approval_method IS NULL');
  else if (f.method) w.push(`s.approval_method=${p(f.method)}`);
  if (f.hasCase === '1') w.push('EXISTS (SELECT 1 FROM cases c WHERE c.session_id=s.id)');
  if (f.hasCase === '0') w.push('NOT EXISTS (SELECT 1 FROM cases c WHERE c.session_id=s.id)');
  if (f.from) w.push(`s.created_at>=${p(f.from)}`);
  if (f.to) w.push(`s.created_at<=${p(f.to)}`);
  return { sql: w.join(' AND '), args: a };
}

const COLS = `s.id, s.created_at, s.order_ref, s.payment_ref, s.amount_cents, s.currency, s.customer_ref, s.verdict, s.review_status,
  s.approval_method, s.card_brand, s.card_bin, s.card_last4, s.card_country, s.geo_country, s.geo_city, s.reasons,
  ROUND(((f.scores->'champion'->>'p')::float)::numeric, 3) AS risk,
  (SELECT c.id FROM cases c WHERE c.session_id=s.id ORDER BY c.created_at DESC LIMIT 1) AS case_id`;

export function transactionRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));

  app.get('/', async (c) => {
    const t = await ctx(c);
    const f = parse(filters, c.req.query());
    const { sql, args } = where(f, t.tenant.id, t.livemode);
    const rows = await db.query(
      `SELECT ${COLS} FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id WHERE ${sql} ORDER BY s.created_at DESC LIMIT ${Math.min(f.limit, 500)}`,
      args,
    );
    const [agg] = await db.query<Record<string, string>>(
      `SELECT COUNT(*) AS n, COALESCE(SUM(s.amount_cents),0) AS amount,
         COUNT(*) FILTER (WHERE s.verdict='ALLOW') AS allow, COUNT(*) FILTER (WHERE s.verdict='HOLD') AS hold, COUNT(*) FILTER (WHERE s.verdict='DENY') AS deny
       FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id WHERE ${sql}`,
      args,
    );
    return c.json({
      rows,
      totals: Object.fromEntries(Object.entries(agg).map(([k, v]) => [k, Number(v)])),
      can: { export: t.can('data.export'), review: t.can('review') },
    });
  });

  /** CSV of the current filter (up to 5000 rows). Needs data.export; every export is audited. */
  app.get('/export.csv', async (c) => {
    const t = await ctx(c);
    t.require('data.export');
    const f = parse(filters, c.req.query());
    const { sql, args } = where(f, t.tenant.id, t.livemode);
    const rows = await db.query<Record<string, unknown>>(
      `SELECT ${COLS} FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id=s.id WHERE ${sql} ORDER BY s.created_at DESC LIMIT ${f.limit}`,
      args,
    );
    const pii = t.can('customers.pii');
    const cols = [
      'created_at', 'order_ref', 'payment_ref', 'amount_cents', 'currency', 'verdict', 'review_status', 'approval_method', 'risk',
      'card_brand', 'card_last4', 'card_country', 'geo_country', ...(pii ? ['customer_ref', 'card_bin', 'geo_city'] : []), 'reasons',
    ];
    const cell = (v: unknown) => {
      let s = v == null ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    await audit(db, t.actor, 'data.exported', { tenantId: t.tenant.id, target: 'transactions', detail: { rows: rows.length, filters: f, withIdentities: pii } });
    return new Response([cols.join(','), ...rows.map((r) => cols.map((k) => cell(r[k])).join(','))].join('\r\n'), {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="noosguard-transactions.csv"', 'cache-control': 'no-store' },
    });
  });

  /** Release or reject several held payments at once (each goes through the normal decision). */
  app.post('/bulk-review', async (c) => {
    const t = await ctx(c);
    t.require('review');
    const b = parse(
      z.object({ ids: z.array(z.string().uuid()).min(1).max(100), decision: z.enum(['release', 'reject']), note: z.string().trim().max(500).optional() }),
      await readJson(c),
    );
    const results: Array<{ id: string; ok: boolean; error?: string }> = [];
    for (const id of b.ids) {
      try {
        await db.tx((q) => merchantDecision(q, t.tenant as Tenant, { sessionId: id, decision: b.decision, note: b.note }, t.actor));
        results.push({ id, ok: true });
      } catch (err) {
        results.push({ id, ok: false, error: err instanceof ApiError ? err.message : 'failed' });
      }
    }
    return c.json({ results, done: results.filter((r) => r.ok).length });
  });

  return app;
}
