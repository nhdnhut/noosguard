import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import type { Db } from './db';
import { env } from './env';
import { errorResponse } from './lib/http';
import { consoleRoutes } from './routes/console';
import { v1Routes } from './routes/v1';

const SDK_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sdk');

export function buildApp(db: Db, opts: { serveSpa?: boolean } = {}) {
  const app = new Hono();

  app.use('*', async (c, next) => {
    await next();
    c.header('x-content-type-options', 'nosniff');
    c.header('referrer-policy', 'strict-origin-when-cross-origin');
    if (!c.req.path.startsWith('/sdk/')) c.header('x-frame-options', 'DENY');
  });

  app.onError((err, c) => errorResponse(err, c));

  app.get('/healthz', async (c) => {
    await db.query('SELECT 1');
    return c.json({ ok: true, mode: env.mode, driver: db.driver });
  });

  app.get('/sdk/:file{(noosid|shield)\\.js}', (c) => {
    const file = c.req.param('file');
    const body = fs.readFileSync(path.join(SDK_DIR, file), 'utf8');
    c.header('content-type', 'application/javascript; charset=utf-8');
    c.header('cache-control', 'public, max-age=300');
    c.header('access-control-allow-origin', '*');
    c.header('cross-origin-resource-policy', 'cross-origin');
    return c.body(body);
  });

  app.route('/v1', v1Routes(db));
  app.route('/api', consoleRoutes(db));

  if (opts.serveSpa) {
    const root = path.resolve(env.staticDir);
    app.use('/assets/*', serveStatic({ root }));
    app.get('*', async (c, next) => {
      if (c.req.path.startsWith('/api') || c.req.path.startsWith('/v1')) return next();
      const file = path.join(root, c.req.path);
      if (file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return serveStatic({ root })(c, next);
      }
      const index = path.join(root, 'index.html');
      if (!fs.existsSync(index)) return c.text('Console build not found. Run npm run build.', 404);
      return c.html(fs.readFileSync(index, 'utf8'));
    });
  }

  return app;
}
