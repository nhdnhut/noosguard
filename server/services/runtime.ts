import fs from 'node:fs';
import os from 'node:os';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import type { Db } from '../db';

/* Runtime health for the admin site: CPU, memory (container limit when the
   process runs under cgroups), disk, event-loop delay, and the database's own
   numbers (size, connections, cache hit ratio, long queries, deadlocks,
   biggest tables). Each value comes with a status against a fixed threshold. */

const loop = monitorEventLoopDelay({ resolution: 20 });
loop.enable();
let lastCpu = { at: process.hrtime.bigint(), usage: process.cpuUsage() };

type Level = 'ok' | 'warn' | 'bad';
const level = (v: number | null, warn: number, bad: number): Level => (v == null ? 'ok' : v >= bad ? 'bad' : v >= warn ? 'warn' : 'ok');

function readNum(p: string) {
  try {
    const v = fs.readFileSync(p, 'utf8').trim();
    return v === 'max' ? null : Number(v);
  } catch {
    return null;
  }
}

export async function runtimeHealth(db: Db) {
  // CPU: share of one core used by this process since the last call, and of all cores.
  const now = process.hrtime.bigint();
  const usage = process.cpuUsage();
  const elapsedUs = Number(now - lastCpu.at) / 1000;
  const usedUs = usage.user - lastCpu.usage.user + (usage.system - lastCpu.usage.system);
  lastCpu = { at: now, usage };
  const cpus = os.cpus().length;
  const processCpuPct = elapsedUs > 0 ? Math.round((usedUs / elapsedUs) * 1000) / 10 : 0;
  const hostLoadPct = Math.round((os.loadavg()[0] / cpus) * 1000) / 10;

  // Memory: the container's limit if any (cgroup v2), else the host.
  const cgMax = readNum('/sys/fs/cgroup/memory.max');
  const cgCur = readNum('/sys/fs/cgroup/memory.current');
  const mem = process.memoryUsage();
  const memory = cgMax && cgCur
    ? { scope: 'container', usedMb: Math.round(cgCur / 1048576), totalMb: Math.round(cgMax / 1048576) }
    : { scope: 'host', usedMb: Math.round((os.totalmem() - os.freemem()) / 1048576), totalMb: Math.round(os.totalmem() / 1048576) };
  const memPct = Math.round((memory.usedMb / Math.max(1, memory.totalMb)) * 1000) / 10;

  let disk: { totalGb: number; freeGb: number; usedPct: number } | null = null;
  try {
    const s = fs.statfsSync('/');
    const total = s.blocks * s.bsize;
    const free = s.bavail * s.bsize;
    disk = { totalGb: Math.round((total / 1073741824) * 10) / 10, freeGb: Math.round((free / 1073741824) * 10) / 10, usedPct: Math.round((1 - free / total) * 1000) / 10 };
  } catch {
    disk = null;
  }

  const loopMs = { p50: Math.round(loop.percentile(50) / 1e5) / 10, p99: Math.round(loop.percentile(99) / 1e5) / 10, max: Math.round(loop.max / 1e5) / 10 };
  loop.reset();

  const t0 = performance.now();
  await db.query('SELECT 1');
  const pingMs = Math.round((performance.now() - t0) * 10) / 10;

  let sql: Record<string, unknown> | null = null;
  if (db.driver === 'pg') {
    const [s] = await db.query<Record<string, string | null>>(
      `SELECT pg_database_size(current_database()) AS size,
         (SELECT setting::int FROM pg_settings WHERE name='max_connections') AS max_connections,
         (SELECT COUNT(*) FROM pg_stat_activity WHERE datname=current_database()) AS connections,
         (SELECT COUNT(*) FROM pg_stat_activity WHERE datname=current_database() AND state='active') AS active,
         (SELECT COALESCE(EXTRACT(EPOCH FROM MAX(NOW() - query_start)), 0) FROM pg_stat_activity WHERE datname=current_database() AND state='active' AND pid <> pg_backend_pid()) AS longest_query_s,
         d.blks_hit, d.blks_read, d.deadlocks, d.xact_commit, d.xact_rollback, d.temp_bytes
       FROM pg_stat_database d WHERE d.datname=current_database()`,
    );
    const tables = await db.query<{ name: string; bytes: string; rows: string }>(
      `SELECT relname AS name, pg_total_relation_size(relid) AS bytes, n_live_tup AS rows FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 6`,
    );
    const hit = Number(s.blks_hit), read = Number(s.blks_read);
    const cacheHitPct = hit + read ? Math.round((hit / (hit + read)) * 1000) / 10 : 100;
    const connPct = Math.round((Number(s.connections) / Math.max(1, Number(s.max_connections))) * 1000) / 10;
    sql = {
      sizeMb: Math.round(Number(s.size) / 1048576),
      connections: Number(s.connections),
      active: Number(s.active),
      maxConnections: Number(s.max_connections),
      connectionsPct: connPct,
      cacheHitPct,
      longestQuerySeconds: Math.round(Number(s.longest_query_s) * 10) / 10,
      deadlocks: Number(s.deadlocks),
      rollbackPct: Number(s.xact_commit) ? Math.round((Number(s.xact_rollback) / (Number(s.xact_commit) + Number(s.xact_rollback))) * 1000) / 10 : 0,
      tempMb: Math.round(Number(s.temp_bytes) / 1048576),
      tables: tables.map((t) => ({ name: t.name, mb: Math.round((Number(t.bytes) / 1048576) * 10) / 10, rows: Number(t.rows) })),
      status: {
        connections: level(connPct, 70, 90),
        cacheHit: cacheHitPct < 90 ? 'bad' : cacheHitPct < 97 ? 'warn' : 'ok',
        longestQuery: level(Number(s.longest_query_s), 10, 60),
      },
    };
  }

  const status = {
    cpu: level(hostLoadPct, 80, 100),
    memory: level(memPct, 85, 95),
    disk: level(disk?.usedPct ?? null, 85, 95),
    loop: level(loopMs.p99, 100, 500),
    db: level(pingMs, 50, 250),
  };
  const all = [...Object.values(status), ...Object.values((sql?.status as Record<string, Level>) ?? {})];
  return {
    overall: all.includes('bad') ? 'bad' : all.includes('warn') ? 'warn' : 'ok',
    cpu: { cores: cpus, processPct: processCpuPct, hostLoadPct, loadAverage: os.loadavg().map((l) => Math.round(l * 100) / 100) },
    memory: { ...memory, usedPct: memPct, processRssMb: Math.round(mem.rss / 1048576), heapUsedMb: Math.round(mem.heapUsed / 1048576) },
    disk,
    eventLoopMs: loopMs,
    db: { driver: db.driver, pingMs },
    sql,
    status,
    hostUptimeHours: Math.round(os.uptime() / 360) / 10,
  };
}
