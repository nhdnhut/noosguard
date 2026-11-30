import type { Context } from 'hono';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { serveStatic } from '@hono/node-server/serve-static';
import type { Db } from './db';
import { env } from './env';
import { errorResponse } from './lib/http';
import { consoleRoutes } from './routes/console';
import { v1Routes } from './routes/v1';
import { noosidRoutes } from './routes/noosid';
import { qrSvg } from './lib/qr';
import { setLabTransport } from './services/lab/runner';
import { setApprovalNotifier } from './services/noosid';
import { statusReport } from './services/monitor';
import { internalRoutes } from './routes/testruns';
import { AREAS, recordView, type Area } from './services/analytics';
import { clientIp, limiter } from './lib/clientIp';
import { inquiryRoutes } from './routes/inquiries';
import { payRoutes } from './routes/pay';
import { connectorRoutes } from './routes/connectors';
import { holdMessage, notifyTenant } from './services/notify';
import { setHoldNotifier } from './services/trust';
import { openHoldCase } from './services/cases';
import { notifyUser } from './services/push';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const SDK_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sdk');

export function buildApp(db: Db, opts: { serveSpa?: boolean } = {}) {
  const app = new Hono();

  app.use('*', async (c, next) => {
    await next();
    c.header('x-content-type-options', 'nosniff');
    if (c.req.path.startsWith('/api/') && !c.res.headers.get('cache-control')) c.header('cache-control', 'no-store');
    c.header('referrer-policy', 'strict-origin-when-cross-origin');
    if (!c.req.path.startsWith('/sdk/') && !c.res.headers.get('x-frame-options')) c.header('x-frame-options', 'DENY');
    // The console, site and NoosID pages load only our own bundles (plus Google
    // Fonts CSS). Inline styles stay allowed for React style props; inline
    // scripts never are. Responses that set their own policy keep it.
    if ((c.res.headers.get('content-type') ?? '').includes('text/html') && !c.res.headers.get('content-security-policy')) {
      c.header('content-security-policy', CSP);
    }
  });

  app.onError((err, c) => errorResponse(err, c));

  // Every JSON API takes small bodies; cap them so oversized payloads never
  // reach parsing or validation (memory exhaustion, e.g. zod < 4.6.6 advisory).
  const limit = bodyLimit({
    maxSize: 256 * 1024,
    onError: (c) => c.json({ error: { code: 'payload_too_large', message: 'Request body is too large (max 256 KB).' } }, 413),
  });
  // Case evidence may carry one small file (≤ 2 MB, base64 in JSON).
  const evidenceLimit = bodyLimit({
    maxSize: 3 * 1024 * 1024,
    onError: (c) => c.json({ error: { code: 'payload_too_large', message: 'Request body is too large (max 2 MB file).' } }, 413),
  });
  app.use('/api/*', (c, next) => (/^\/api\/cases\/[0-9a-f-]{36}\/evidence$/.test(c.req.path) ? evidenceLimit(c, next) : limit(c, next)));
  app.use('/v1/*', limit);
  app.use('/noosid/api/*', limit);
  app.use('/connectors/*', limit);

  app.get('/healthz', async (c) => {
    await db.query('SELECT 1');
    return c.json({ ok: true, mode: env.mode, driver: db.driver });
  });

  const servePackage = (c: Context) => {
    const file = path.join(SDK_DIR, path.basename(c.req.param('file') ?? ''));
    if (!fs.existsSync(file)) return c.text('SDK package not built on this deployment.', 404);
    c.header('content-type', file.endsWith('.zip') ? 'application/zip' : 'application/gzip');
    c.header('cache-control', 'public, max-age=3600');
    c.header('content-disposition', `attachment; filename="${path.basename(file)}"`);
    return c.body(fs.readFileSync(file));
  };
  app.get('/sdk/:file{noosguard-node-[0-9.]+\\.tgz}', servePackage);
  app.get('/sdk/:file{noosguard-woocommerce-[0-9.]+\\.zip}', servePackage);

  app.get('/sdk/:file{(noosid|shield|noosguard)\\.js}', (c) => {
    const file = c.req.param('file');
    const body = fs.readFileSync(path.join(SDK_DIR, file), 'utf8');
    c.header('content-type', 'application/javascript; charset=utf-8');
    c.header('cache-control', 'public, max-age=300');
    c.header('access-control-allow-origin', '*');
    c.header('cross-origin-resource-policy', 'cross-origin');
    return c.body(body);
  });

  // QR codes for NoosID links/approvals. Only URLs of this NoosID origin are
  // rendered, so this is not an open QR generator.
  app.get('/sdk/qr.svg', async (c) => {
    const u = c.req.query('u') ?? '';
    if (!u.startsWith(`${env.publicUrl}/id/`) || u.length > 300) return c.text('Unsupported QR payload.', 400);
    const svg = qrSvg(u);
    c.header('content-type', 'image/svg+xml');
    c.header('cache-control', 'public, max-age=600');
    c.header('cross-origin-resource-policy', 'cross-origin');
    return c.body(svg);
  });

  app.route('/noosid/api', noosidRoutes(db));
  setHoldNotifier((e) => {
    // After the decision commits: only notify if the payment is really still held.
    setTimeout(() => {
      void db
        .query(`SELECT 1 FROM tx_sessions WHERE id=$1 AND review_status='PENDING'`, [e.sessionId])
        .then((rows) => {
          if (!rows.length) return;
          const m = holdMessage(e);
          return Promise.all([notifyTenant(db, e.tenantId, 'session.held', m.subject, m.text), openHoldCase(db, e)]);
        })
        .catch(() => undefined);
    }, 1500);
  });
  setApprovalNotifier(({ userId, approvalId, sessionId, tenantName }) => {
    void (async () => {
      const [s] = await db.query<{ amount_cents: number; currency: string }>(`SELECT amount_cents, currency FROM tx_sessions WHERE id=$1`, [sessionId]);
      if (!s) return;
      const f = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: s.currency });
      const amount = f.format(s.amount_cents / 10 ** (f.resolvedOptions().maximumFractionDigits ?? 2));
      await notifyUser(db, userId, {
        title: `${tenantName}: ${amount}`,
        body: 'Duyệt hoặc từ chối thanh toán này bằng passkey · Approve or deny with your passkey',
        url: `/id/approve/${approvalId}`,
        tag: `approval-${approvalId}`,
      });
    })();
  });
  // Sandbox Lab drives the public API in-process, through this same app.
  setLabTransport((req) => Promise.resolve(app.fetch(req)));
  app.route('/v1', v1Routes(db));
  // Payment-provider webhooks (Stripe/PayPal signatures), labels from real disputes.
  app.route('/connectors', connectorRoutes(db));
  // Runner-to-server API (shared token), before the console's session check.
  app.route('/api/internal', internalRoutes(db));
  // Public status: uptime from stored checks, nothing estimated.
  app.get('/api/public/status', async (c) => {
    c.header('cache-control', 'public, max-age=60');
    const r = await statusReport(db);
    const [b] = await db.query<{ at: string }>(`SELECT MAX(created_at) AS at FROM ops_backups WHERE kind='restore_check' AND ok`);
    return c.json({ generatedAt: r.generatedAt, targets: r.targets.map(({ url: _u, ...t }) => t), lastVerifiedBackup: b?.at ?? null });
  });
  // Hosted checkout pages (public, by unguessable page id).
  app.route('/api/public/pay', payRoutes(db));
  app.route('/api/public/inquiries', inquiryRoutes(db));
  // Page-view beacon for the admin analytics (no cookies, no stored address).
  const pvByIp = limiter(240, 10 * 60_000);
  app.post('/api/public/pv', async (c) => {
    const ip = clientIp(c);
    if (pvByIp.blocked(ip)) return c.body(null, 204);
    pvByIp.hit(ip);
    const b = (await c.req.json().catch(() => ({}))) as { area?: string; path?: string };
    if (!AREAS.includes(b.area as Area) || typeof b.path !== 'string' || !b.path.startsWith('/')) return c.body(null, 204);
    await recordView(db, { area: b.area as Area, path: b.path, ip, ua: c.req.header('user-agent') ?? '' }).catch(() => undefined);
    return c.body(null, 204);
  });
  app.route('/api', consoleRoutes(db));

  /* Crawlers: the public site is indexable and lists its pages; the consoles,
     NoosID and the API are not. Built from the address the request came to. */
  const SITE_PAGES = ['/', '/platform', '/enterprise', '/products', '/products/noosid', '/products/noosai', '/products/api', '/products/noosshield', '/products/noospulse', '/solutions', '/ecosystem', '/about', '/contact', '/architecture', '/security', '/privacy', '/terms'];
  const siteHost = () => {
    try {
      return new URL(process.env.NG_SITE_URL ?? '').host;
    } catch {
      return '';
    }
  };
  const requestHost = (c: { req: { header: (n: string) => string | undefined } }) => (c.req.header('x-forwarded-host') ?? c.req.header('host') ?? '').split(',')[0].trim();
  app.get('/robots.txt', (c) => {
    const host = requestHost(c);
    const isSite = !siteHost() || host === siteHost();
    c.header('cache-control', 'public, max-age=3600');
    return c.text(
      isSite
        ? `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /ops\nDisallow: /id\nDisallow: /api/\nDisallow: /pay/\n\nSitemap: https://${host}/sitemap.xml\n`
        : 'User-agent: *\nDisallow: /\n',
    );
  });
  /** RFC 9116: where to report a security problem. */
  app.get('/.well-known/security.txt', (c) => {
    const site = process.env.NG_SITE_URL ?? `https://${requestHost(c)}`;
    const expires = new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10);
    return c.text(
      `Contact: mailto:${process.env.NG_STAFF_EMAIL || 'contact.noosforgelab@gmail.com'}\nExpires: ${expires}T00:00:00.000Z\nPreferred-Languages: vi, en\nCanonical: ${site}/.well-known/security.txt\nPolicy: ${site}/security\n`,
    );
  });
  app.get('/sitemap.xml', (c) => {
    const host = requestHost(c);
    if (siteHost() && host !== siteHost()) return c.text('Not found', 404);
    c.header('content-type', 'application/xml; charset=utf-8');
    c.header('cache-control', 'public, max-age=3600');
    return c.body(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${SITE_PAGES.map((p) => `  <url><loc>https://${host}${p}</loc></url>`).join('\n')}\n</urlset>\n`,
    );
  });

  if (opts.serveSpa) {
    const root = path.resolve(env.staticDir);
    app.use('/assets/*', serveStatic({ root }));
    app.get('*', async (c, next) => {
      if (c.req.path.startsWith('/api') || c.req.path.startsWith('/v1') || c.req.path.startsWith('/noosid/api')) return next();
      const file = path.join(root, c.req.path);
      if (file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return serveStatic({ root })(c, next);
      }
      // A missing file (a path with an extension) is a real 404, not the app page.
      if (/\.[a-z0-9]{2,5}$/i.test(c.req.path)) return c.text('Not found', 404);
      const index = path.join(root, 'index.html');
      if (!fs.existsSync(index)) return c.text('Console build not found. Run npm run build.', 404);
      return c.html(fs.readFileSync(index, 'utf8'));
    });
  }

  return app;
}
