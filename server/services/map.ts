import type { Queryable } from '../db';

/* Transaction map: where shoppers paid from (edge location), where their
   cards were issued, and what NoosGuard decided. Aggregated server-side;
   points are city-level clusters, never individual addresses. */

export const MAP_RANGES: Record<string, string> = { '24h': '24 hours', '7d': '7 days', '30d': '30 days' };

export interface MapScope {
  tenantId: string | null; // null = all businesses (platform staff)
  livemode: boolean | null; // null = both
  range: string;
  verdict: string | null;
}

function where(s: MapScope) {
  const params: unknown[] = [MAP_RANGES[s.range] ?? MAP_RANGES['7d']];
  const parts = ['s.created_at > NOW() - $1::interval'];
  if (s.tenantId) parts.push(`s.tenant_id = $${params.push(s.tenantId)}`);
  if (s.livemode !== null) parts.push(`s.livemode = $${params.push(s.livemode)}`);
  if (s.verdict === 'REVIEW') parts.push('s.review_status IS NOT NULL');
  else if (s.verdict) parts.push(`s.verdict = $${params.push(s.verdict)}`);
  return { sql: parts.join(' AND '), params };
}

const counts = `COUNT(*)::int AS sessions,
  COUNT(*) FILTER (WHERE s.verdict='ALLOW')::int AS allow,
  COUNT(*) FILTER (WHERE s.verdict='HOLD')::int AS hold,
  COUNT(*) FILTER (WHERE s.verdict='DENY')::int AS deny`;

export async function mapData(q: Queryable, s: MapScope) {
  const w = where(s);
  const [countries, points, arcs, totalsRows] = await Promise.all([
    q.query(`SELECT s.geo_country AS country, ${counts} FROM tx_sessions s WHERE ${w.sql} AND s.geo_country IS NOT NULL GROUP BY s.geo_country ORDER BY sessions DESC`, w.params),
    q.query(
      `SELECT s.geo_country AS country, s.geo_city AS city, ROUND(AVG(s.geo_lat)::numeric, 2)::float AS lat, ROUND(AVG(s.geo_lon)::numeric, 2)::float AS lon, ${counts}
       FROM tx_sessions s WHERE ${w.sql} AND s.geo_lat IS NOT NULL
       GROUP BY s.geo_country, s.geo_city, ROUND(s.geo_lat::numeric, 1), ROUND(s.geo_lon::numeric, 1) ORDER BY sessions DESC LIMIT 5000`,
      w.params,
    ),
    q.query(
      `SELECT s.geo_country AS "from", s.card_country AS "to", ${counts} FROM tx_sessions s
       WHERE ${w.sql} AND s.geo_country IS NOT NULL AND s.card_country IS NOT NULL AND s.geo_country <> s.card_country
       GROUP BY s.geo_country, s.card_country ORDER BY sessions DESC LIMIT 200`,
      w.params,
    ),
    q.query<{ sessions: number; located: number; mismatch: number }>(
      `SELECT COUNT(*)::int AS sessions, COUNT(*) FILTER (WHERE s.geo_country IS NOT NULL)::int AS located,
         COUNT(*) FILTER (WHERE s.geo_country IS NOT NULL AND s.card_country IS NOT NULL AND s.geo_country <> s.card_country)::int AS mismatch
       FROM tx_sessions s WHERE ${w.sql}`,
      w.params,
    ),
  ]);
  // Matching: places tied together by the same card or the same account seen
  // in both within the window — the network view, drawn on the map.
  const links = await q.query<{ from_country: string; from_city: string; to_country: string; to_city: string; kind: string; shared: number; sessions: number; deny: number; hold: number }>(
    `WITH x AS (
       SELECT s.geo_country AS gc, COALESCE(s.geo_city, '') AS city, s.verdict, s.review_status,
              CASE WHEN s.card_bin IS NOT NULL AND s.card_last4 IS NOT NULL THEN s.card_bin || '·' || s.card_last4 END AS card,
              s.customer_ref AS acct
       FROM tx_sessions s WHERE ${w.sql} AND s.geo_lat IS NOT NULL),
     e AS (
       SELECT gc, city, 'card' AS kind, card AS ent, verdict, review_status FROM x WHERE card IS NOT NULL
       UNION ALL SELECT gc, city, 'account', acct, verdict, review_status FROM x WHERE acct IS NOT NULL AND acct NOT LIKE 'guest:%'),
     pl AS (SELECT DISTINCT kind, ent, gc, city FROM e),
     risk AS (
       SELECT kind, ent, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE verdict='DENY')::int AS deny,
              COUNT(*) FILTER (WHERE verdict='HOLD' OR review_status IS NOT NULL)::int AS hold
       FROM e GROUP BY kind, ent)
     SELECT a.gc AS from_country, a.city AS from_city, b.gc AS to_country, b.city AS to_city, a.kind,
            COUNT(DISTINCT a.ent)::int AS shared, SUM(r.n)::int AS sessions, SUM(r.deny)::int AS deny, SUM(r.hold)::int AS hold
     FROM pl a JOIN pl b ON a.kind = b.kind AND a.ent = b.ent AND (a.gc, a.city) < (b.gc, b.city)
     JOIN risk r ON r.kind = a.kind AND r.ent = a.ent
     GROUP BY a.gc, a.city, b.gc, b.city, a.kind ORDER BY shared DESC LIMIT 300`,
    w.params,
  );
  return { range: s.range in MAP_RANGES ? s.range : '7d', totals: totalsRows[0], countries, points, arcs, links };
}

/** Sessions from one shopper country (optionally one city), newest first. */
export async function mapSessions(q: Queryable, s: MapScope, country: string, city: string | null) {
  const w = where(s);
  const params = [...w.params, country.toUpperCase()];
  let extra = ` AND s.geo_country = $${params.length}`;
  if (city) extra += ` AND s.geo_city = $${params.push(city)}`;
  return q.query(
    `SELECT s.id, s.tenant_id, t.name AS tenant, s.order_ref, s.amount_cents, s.currency, s.verdict, s.review_status, s.livemode,
       s.geo_city, s.card_country, s.card_brand, s.card_last4, s.created_at
     FROM tx_sessions s JOIN tenants t ON t.id = s.tenant_id WHERE ${w.sql}${extra} ORDER BY s.created_at DESC LIMIT 100`,
    params,
  );
}
