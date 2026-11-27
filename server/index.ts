import { serve } from '@hono/node-server';
import { buildApp } from './app';
import { migrate, openDb } from './db';
import { env } from './env';
import { seed } from './seed';
import { runAiCycle } from './services/ai';
import { dispatchWebhooks } from './services/webhooks';
import { recoverInterruptedRuns } from './services/lab/runner';

const db = await openDb();
await migrate(db);
await seed(db);
await recoverInterruptedRuns(db);

const app = buildApp(db, { serveSpa: process.env.NG_SERVE_SPA !== 'false' });
serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`[noosguard] ${env.mode} · ${db.driver} · http://localhost:${info.port}`);
});

const safe = (name: string, fn: () => Promise<void>) => () =>
  fn().catch((err) => console.error(`[noosguard] ${name} failed`, err));

setInterval(safe('ai', () => runAiCycle(db)), env.aiIntervalMs);
setInterval(safe('webhooks', () => dispatchWebhooks(db)), 3000);
