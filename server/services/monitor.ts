import type { Db } from '../db';

/* Synthetic monitoring: every few minutes, each public address is fetched
   from the server and the result is stored. Uptime on the status pages is
   computed from these rows only — never estimated. */

export interface Target {
  name: string;
  url: string;
}

/** NG_MONITOR_TARGETS="Site|https://…,Dashboard|https://…/admin/login,…" */
export function monitorTargets(): Target[] {
  return (process.env.NG_MONITOR_TARGETS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [name, url] = s.split('|');
      return { name: name.trim(), url: (url ?? '').trim() };
    })
    .filter((t) => t.name && /^https:\/\//.test(t.url));
}

export async function runChecks(db: Db, targets = monitorTargets()) {
  for (const t of targets) {
    const started = Date.now();
    let ok = false;
    let status: number | null = null;
    let error: string | null = null;
    try {
      const res = await fetch(t.url, { redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'NoosGuard-Monitor/1.0' } });
      status = res.status;
      ok = res.status >= 200 && res.status < 400;
      await res.arrayBuffer().catch(() => undefined);
    } catch (err) {
      error = err instanceof Error ? err.message.slice(0, 200) : String(err);
    }
    await db.query(`INSERT INTO uptime_checks (target, url, ok, status_code, ms, error) VALUES ($1,$2,$3,$4,$5,$6)`, [
      t.name,
      t.url,
      ok,
      status,
      Date.now() - started,
      error,
    ]);
  }
  await db.query(`DELETE FROM uptime_checks WHERE checked_at < NOW() - interval '30 days'`);
}

/** Per target: current state, uptime over 24 h / 7 d, latency, and the latest checks. */
export async function statusReport(db: Db) {
  const rows = await db.query<{
    target: string;
    url: string;
    up24: string | null;
    up7d: string | null;
    checks24: string;
    avg_ms24: string | null;
    last_ok: boolean | null;
    last_at: string | null;
  }>(
    `SELECT target, MAX(url) AS url,
       AVG(CASE WHEN ok THEN 1 ELSE 0 END) FILTER (WHERE checked_at > NOW() - interval '24 hours') AS up24,
       AVG(CASE WHEN ok THEN 1 ELSE 0 END) FILTER (WHERE checked_at > NOW() - interval '7 days') AS up7d,
       COUNT(*) FILTER (WHERE checked_at > NOW() - interval '24 hours') AS checks24,
       ROUND(AVG(ms) FILTER (WHERE ok AND checked_at > NOW() - interval '24 hours')) AS avg_ms24,
       (ARRAY_AGG(ok ORDER BY checked_at DESC))[1] AS last_ok,
       MAX(checked_at) AS last_at
     FROM uptime_checks GROUP BY target ORDER BY target`,
  );
  const recent = await db.query<{ target: string; ok: boolean; ms: number | null; checked_at: string }>(
    `SELECT target, ok, ms, checked_at FROM (
       SELECT target, ok, ms, checked_at, ROW_NUMBER() OVER (PARTITION BY target ORDER BY checked_at DESC) AS n FROM uptime_checks
     ) x WHERE n <= 48 ORDER BY checked_at`,
  );
  return {
    generatedAt: new Date().toISOString(),
    targets: rows.map((r) => ({
      name: r.target,
      url: r.url,
      up: r.last_ok,
      lastCheckedAt: r.last_at,
      uptime24h: r.up24 === null ? null : Number(r.up24),
      uptime7d: r.up7d === null ? null : Number(r.up7d),
      checks24h: Number(r.checks24),
      avgMs24h: r.avg_ms24 === null ? null : Number(r.avg_ms24),
      recent: recent.filter((x) => x.target === r.target).map((x) => ({ ok: x.ok, ms: x.ms, at: x.checked_at })),
    })),
  };
}
