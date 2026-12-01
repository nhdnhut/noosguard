import { serve } from '@hono/node-server';
import { buildApp } from './app';
import { migrate, openDb } from './db';
import { env } from './env';
import { seed } from './seed';
import { runAiCycle } from './services/ai';
import { dispatchWebhooks } from './services/webhooks';
import { recoverInterruptedRuns } from './services/lab/runner';
import { autoTrain } from './services/ml/autotrain';
import { monitorTargets, runChecks } from './services/monitor';
import { autoDecideHeld } from './services/autodecide';
import { detectAnomalies } from './services/anomaly';
import { syncCases } from './services/cases';
import { evaluateUptime } from './services/opsAlerts';
import { expireStaleRuns, queueRun } from './routes/testruns';
import { purgeExpired } from './services/retention';
import { track } from './lib/heartbeat';
import { ensureJudges } from './services/judges';
import { ensureBaseline } from './services/ml/baseline';

const db = await openDb();
await migrate(db);
await seed(db);
await ensureBaseline(db).catch((err) => console.error('[noosai] baseline', err instanceof Error ? err.message : err));
await ensureJudges(db).catch((err) => console.error('[noosguard] judge accounts', err instanceof Error ? err.message : err));
// NG_ROLE: all (default, single node) · web (serve HTTP only) · worker (loops).
const role = (process.env.NG_ROLE ?? 'all') as 'all' | 'web' | 'worker';
if (role !== 'web') await recoverInterruptedRuns(db);

const app = buildApp(db, { serveSpa: process.env.NG_SERVE_SPA !== 'false' });
const server = serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`[noosguard] ${env.mode} · ${db.driver} · ${role} · http://localhost:${info.port}`);
});

const timers: NodeJS.Timeout[] = [];
if (role !== 'web') {
  timers.push(setInterval(track('noosai-cycle', env.aiIntervalMs, () => runAiCycle(db)), env.aiIntervalMs));
  timers.push(setInterval(track('webhook-dispatcher', 3000, () => dispatchWebhooks(db)), 3000));
  const purge = track('retention-purge', 3_600_000, () => purgeExpired(db));
  timers.push(setInterval(purge, 3_600_000));
  timers.push(setTimeout(purge, 60_000));
  const learn = track('noosai-autotrain', 3_600_000, () => autoTrain(db));
  timers.push(setInterval(learn, 3_600_000));
  const anomalies = track('anomaly-watch', 900_000, () => detectAnomalies(db));
  timers.push(setInterval(anomalies, 900_000));
  const cases = track('case-upkeep', 120_000, () => syncCases(db));
  timers.push(setInterval(cases, 120_000));
  timers.push(setTimeout(cases, 20_000));
  const auto = track('auto-decide', 300_000, () => autoDecideHeld(db));
  timers.push(setInterval(auto, 300_000));
  if (monitorTargets().length) {
    // Every 5 minutes; two failed checks in a row alert the operators.
    const monitor = track('uptime-monitor', 300_000, async () => {
      await runChecks(db);
      await evaluateUptime(db);
    });
    timers.push(setInterval(monitor, 300_000));
    timers.push(setTimeout(monitor, 15_000));
  }
  if (process.env.NG_RUNNER_TOKEN) {
    // Scheduled end-to-end run every 6 hours (skipped when one is queued or running).
    const e2e = track('e2e-schedule', 6 * 3_600_000, async () => {
      await expireStaleRuns(db);
      await queueRun(db, 'schedule', 'scheduler');
    });
    timers.push(setInterval(e2e, 6 * 3_600_000));
    timers.push(setInterval(() => void expireStaleRuns(db), 300_000));
  }
}

// Graceful shutdown (docker stop sends SIGTERM): stop accepting requests and
// background jobs, let in-flight work finish briefly, then close the database.
let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[noosguard] ${signal} received — shutting down`);
  timers.forEach((t) => clearInterval(t));
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.close().catch(() => undefined);
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
