import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { clientIp, limiter } from '../lib/clientIp';
import { ApiError, parse, readJson } from '../lib/http';
import { pageDecide, pageEnroll, pageFinish, pageView } from '../services/pages';

/* Public routes used by the hosted checkout page (site host, /pay/:id).
   The page id is an unguessable token handed to the shopper by the shop;
   nothing here reveals more than the shopper already knows (shop name,
   order number, amount). */

const perIp = limiter(120, 60_000);

export function payRoutes(db: Db) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    const ip = clientIp(c);
    if (perIp.blocked(ip)) throw new ApiError(429, 'rate_limited', 'Too many requests.');
    perIp.hit(ip);
    c.header('cache-control', 'no-store');
    await next();
  });

  app.get('/:id', async (c) => c.json(await pageView(db, c.req.param('id'))));

  app.post('/:id/enroll', async (c) => {
    const body = parse(z.object({ publicJwk: z.record(z.string(), z.unknown()) }), await readJson(c));
    return c.json(await pageEnroll(db, c.req.param('id'), body.publicJwk, c.req.header('user-agent')?.slice(0, 300)), 201);
  });

  app.post('/:id/decide', async (c) => {
    const body = parse(z.object({ action: z.enum(['approve', 'deny']), signature: z.string().min(40).max(200) }), await readJson(c));
    return c.json(await pageDecide(db, c.req.param('id'), body.action, body.signature));
  });

  app.post('/:id/finish', async (c) => {
    const body = parse(z.object({ cancel: z.boolean().default(false) }), await readJson(c).catch(() => ({})));
    return c.json(await pageFinish(db, c.req.param('id'), body.cancel));
  });

  return app;
}
