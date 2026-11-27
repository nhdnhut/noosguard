import { serve } from '@hono/node-server';
import { buildApp } from './app';
import { migrate, openDb } from './db';
import { env } from './env';
import { seed } from './seed';
import { runAiCycle } from './services/ai';
import { dispatchWebhooks } from './services/webhooks';
import { recoverInterruptedRuns } from './services/lab/runner';
import { purgeExpired } from './services/retention';
import { track } from './lib/heartbeat';

const db = await openDb();
await migrate(db);
await seed(db);
// NG_ROLE: all (default, single node) · web (serve HTTP only) · worker (loops).
const role = (process.env.NG_ROLE ?? 'all') as 'all' | 'web' | 'worker';
if (role !== 'web') await recoverInterruptedRuns(db);

const app = buildApp(db, { serveSpa: process.env.NG_SERVE_SPA !== 'false' });
serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`[noosguard] ${env.mode} · ${db.driver} · http://localhost:${info.port}`);
});


if (role !== 'web') {
  setInterval(track('noosai-cycle', env.aiIntervalMs, () => runAiCycle(db)), env.aiIntervalMs);
  setInterval(track('webhook-dispatcher', 3000, () => dispatchWebhooks(db)), 3000);
  const purge = track('retention-purge', 3_600_000, () => purgeExpired(db));
  setInterval(purge, 3_600_000);
  setTimeout(purge, 60_000);
}
