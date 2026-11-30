import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb } from './db';

/* robots.txt and sitemap.xml name the address they were asked on: the public
   site lists its pages; consoles and NoosID tell crawlers to stay out. */
let app: ReturnType<typeof buildApp>;
beforeAll(async () => {
  const db = await openDb('memory://');
  await migrate(db);
  app = buildApp(db);
  process.env.NG_SITE_URL = 'https://site.ng.test';
});
const get = (p: string, host: string) => app.request(p, { headers: { 'x-forwarded-host': host } });

describe('crawler files', () => {
  it('the public site allows crawling and points at its own sitemap', async () => {
    const r = await (await get('/robots.txt', 'site.ng.test')).text();
    expect(r).toContain('Sitemap: https://site.ng.test/sitemap.xml');
    expect(r).toContain('Disallow: /admin');
    const s = await (await get('/sitemap.xml', 'site.ng.test')).text();
    expect(s).toContain('<loc>https://site.ng.test/products/noosid</loc>');
    expect(s).not.toMatch(/noosforge\.dev|localhost/);
  });
  it('publishes a security contact (RFC 9116)', async () => {
    const t = await (await get('/.well-known/security.txt', 'site.ng.test')).text();
    expect(t).toMatch(/^Contact: mailto:/m);
    expect(t).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T/m);
  });
  it('consoles and NoosID are not indexed', async () => {
    expect(await (await get('/robots.txt', 'dash.ng.test')).text()).toBe('User-agent: *\nDisallow: /\n');
    expect((await get('/sitemap.xml', 'admin.ng.test')).status).toBe(404);
  });
});
