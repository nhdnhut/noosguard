import type { Queryable } from '../db';
import { env } from '../env';
import { hmacHex } from '../lib/crypto';

/* Platform analytics for the admin site: sign-ups, traffic, payments, API
   and AI use per day, with the previous period for comparison. Traffic comes
   from a cookie-less page beacon: views per path, and unique visitors as an
   HMAC of (day, address, browser) — the address is never stored and the hash
   changes every day. */

export const AREAS = ['site', 'dash', 'id', 'ops'] as const;
export type Area = (typeof AREAS)[number];
const BOT = /bot|crawl|spider|slurp|headless|preview|monitor|curl|wget|python|axios|node-fetch/i;

/** /admin/sessions/3f2a… → /admin/sessions/:id; no query string; at most 120 chars. */
export function normalisePath(p: string) {
  const path = (p.split(/[?#]/)[0] || '/').slice(0, 200);
  return path.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '/:id').replace(/\/[A-Za-z0-9_-]{24,}/g, '/:token').replace(/\/\d{3,}/g, '/:n').slice(0, 120) || '/';
}

export async function recordView(q: Queryable, input: { area: Area; path: string; ip: string; ua: string }) {
  if (BOT.test(input.ua)) return false;
  const day = new Date().toISOString().slice(0, 10);
  const path = normalisePath(input.path);
  await q.query(
    `INSERT INTO page_views (day, area, path, views) VALUES ($1,$2,$3,1) ON CONFLICT (day, area, path) DO UPDATE SET views = page_views.views + 1`,
    [day, input.area, path],
  );
  const visitor = hmacHex(env.secretsKey, `pv:${day}:${input.ip}:${input.ua}`).slice(0, 24);
  await q.query(`INSERT INTO page_visitors (day, area, visitor) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [day, input.area, visitor]);
  return true;
}

const series = async (q: Queryable, sql: string, args: unknown[]) => q.query<Record<string, string | number>>(sql, args);

export async function analytics(q: Queryable, days: number) {
  const d = [days];
  const range = `(SELECT x::date AS g FROM generate_series(CURRENT_DATE - ($1::int - 1), CURRENT_DATE, interval '1 day') x) days`;
  const num = (rows: Array<Record<string, string | number>>) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === 'bucket' ? String(v) : Number(v)])));
  const signups = num(
    await series(
      q,
      `SELECT to_char(g, 'YYYY-MM-DD') AS bucket,
         (SELECT COUNT(*) FROM tenants t WHERE t.created_at::date = g) AS businesses,
         (SELECT COUNT(*) FROM users u WHERE u.role='MERCHANT' AND u.created_at::date = g) AS people,
         (SELECT COUNT(*) FROM noosid_users n WHERE n.created_at::date = g) AS noosid
       FROM ${range} ORDER BY g`,
      d,
    ),
  );
  const traffic = num(
    await series(
      q,
      `SELECT to_char(g, 'YYYY-MM-DD') AS bucket,
         ${AREAS.map((a) => `COALESCE((SELECT SUM(views) FROM page_views v WHERE v.day=g AND v.area='${a}'), 0) AS ${a}`).join(', ')},
         (SELECT COUNT(*) FROM page_visitors p WHERE p.day=g) AS visitors
       FROM ${range} ORDER BY g`,
      d,
    ),
  );
  const payments = num(
    await series(
      q,
      `SELECT to_char(g, 'YYYY-MM-DD') AS bucket,
         COUNT(s.id) FILTER (WHERE s.verdict='ALLOW') AS "ALLOW", COUNT(s.id) FILTER (WHERE s.verdict='HOLD') AS "HOLD", COUNT(s.id) FILTER (WHERE s.verdict='DENY') AS "DENY",
         COUNT(s.id) FILTER (WHERE s.livemode) AS live, COUNT(DISTINCT s.tenant_id) AS businesses
       FROM ${range} LEFT JOIN tx_sessions s ON s.created_at::date = g AND s.verdict IS NOT NULL GROUP BY g ORDER BY g`,
      d,
    ),
  );
  const api = num(
    await series(
      q,
      `SELECT to_char(g, 'YYYY-MM-DD') AS bucket, COUNT(l.id) FILTER (WHERE l.status < 400) AS ok, COUNT(l.id) FILTER (WHERE l.status >= 400) AS errors
       FROM ${range} LEFT JOIN api_request_log l ON l.created_at::date = g GROUP BY g ORDER BY g`,
      d,
    ),
  );
  const ai = num(
    await series(
      q,
      `SELECT to_char(g, 'YYYY-MM-DD') AS bucket,
         (SELECT COUNT(*) FROM ai_chat_log c WHERE c.created_at::date = g) AS questions,
         (SELECT COUNT(*) FROM ai_staff_chat_log c WHERE c.created_at::date = g) AS staff,
         (SELECT COUNT(*) FROM ai_explanations e WHERE e.source='claude' AND e.created_at::date = g) AS explanations
       FROM ${range} ORDER BY g`,
      d,
    ),
  );
  const [cur] = await q.query<Record<string, string>>(
    `SELECT
       (SELECT COUNT(*) FROM tenants WHERE created_at > NOW() - make_interval(days => $1)) AS businesses,
       (SELECT COUNT(*) FROM tenants WHERE created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) AS businesses_prev,
       (SELECT COUNT(*) FROM users WHERE role='MERCHANT' AND created_at > NOW() - make_interval(days => $1)) AS people,
       (SELECT COUNT(*) FROM users WHERE role='MERCHANT' AND created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) AS people_prev,
       (SELECT COALESCE(SUM(views), 0) FROM page_views WHERE day > CURRENT_DATE - $1::int) AS views,
       (SELECT COALESCE(SUM(views), 0) FROM page_views WHERE day <= CURRENT_DATE - $1::int AND day > CURRENT_DATE - $1::int * 2) AS views_prev,
       (SELECT COUNT(*) FROM page_visitors WHERE day > CURRENT_DATE - $1::int) AS visitors,
       (SELECT COUNT(*) FROM page_visitors WHERE day <= CURRENT_DATE - $1::int AND day > CURRENT_DATE - $1::int * 2) AS visitors_prev,
       (SELECT COUNT(*) FROM tx_sessions WHERE verdict IS NOT NULL AND created_at > NOW() - make_interval(days => $1)) AS payments,
       (SELECT COUNT(*) FROM tx_sessions WHERE verdict IS NOT NULL AND created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) AS payments_prev,
       (SELECT COUNT(DISTINCT tenant_id) FROM tx_sessions WHERE created_at > NOW() - make_interval(days => $1)) AS active_businesses,
       (SELECT COUNT(DISTINCT tenant_id) FROM tx_sessions WHERE created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) AS active_businesses_prev,
       (SELECT COUNT(*) FROM api_request_log WHERE created_at > NOW() - make_interval(days => $1)) AS api,
       (SELECT COUNT(*) FROM api_request_log WHERE created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) AS api_prev,
       (SELECT COUNT(*) FROM ai_chat_log WHERE created_at > NOW() - make_interval(days => $1)) + (SELECT COUNT(*) FROM ai_staff_chat_log WHERE created_at > NOW() - make_interval(days => $1)) AS ai,
       (SELECT COUNT(*) FROM ai_chat_log WHERE created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) + (SELECT COUNT(*) FROM ai_staff_chat_log WHERE created_at BETWEEN NOW() - make_interval(days => $1 * 2) AND NOW() - make_interval(days => $1)) AS ai_prev`,
    d,
  );
  const topPages = await q.query<{ area: string; path: string; views: string }>(
    `SELECT area, path, SUM(views) AS views FROM page_views WHERE day > CURRENT_DATE - $1::int GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 12`,
    d,
  );
  const byArea = await q.query<{ area: string; views: string; visitors: string }>(
    `SELECT a.area, COALESCE((SELECT SUM(views) FROM page_views v WHERE v.area=a.area AND v.day > CURRENT_DATE - $1::int), 0) AS views,
       (SELECT COUNT(*) FROM page_visitors p WHERE p.area=a.area AND p.day > CURRENT_DATE - $1::int) AS visitors
     FROM unnest($2::text[]) AS a(area)`,
    [days, [...AREAS]],
  );
  const kpi = (k: string) => ({ value: Number(cur[k]), previous: Number(cur[`${k}_prev`]) });
  return {
    days,
    kpis: { businesses: kpi('businesses'), people: kpi('people'), views: kpi('views'), visitors: kpi('visitors'), payments: kpi('payments'), activeBusinesses: kpi('active_businesses'), api: kpi('api'), ai: kpi('ai') },
    series: { signups, traffic, payments, api, ai },
    topPages: topPages.map((r) => ({ area: r.area, path: r.path, views: Number(r.views) })),
    byArea: byArea.map((r) => ({ area: r.area, views: Number(r.views), visitors: Number(r.visitors) })),
  };
}
