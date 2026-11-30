/* Usage: OUT=report.json OWNER_PW=… STAFF_EMAIL=… STAFF_PW=… CHROME=<chromium> node e2e/link-audit.mjs
   Link and page audit of every public NoosGuard address. Read-only: it only
   follows links (GET), never presses buttons. Writes a JSON report. */
import { chromium } from 'playwright';
import fs from 'node:fs';

const H = {
  site: 'https://site.noosguard.workers.dev',
  dash: 'https://dash.noosguard.workers.dev',
  admin: 'https://admin.noosguard.workers.dev',
  id: 'https://id.noosguard.workers.dev',
  legacy: 'https://noosguard.noosguard.workers.dev',
  amazoo: 'https://amazoo.noosguard.workers.dev',
  merch: 'https://merch.noosguard.workers.dev',
};
const OURS = new Set(Object.values(H).map((u) => new URL(u).host));
const BAD_HOST = /localhost|trycloudflare|noosforge\.dev|127\.0\.0\.1|0\.0\.0\.0|example\.(com|org)/i;
const SKIP = /logout|signout|sign-out|\/api\/auth\/handoff|mailto:|tel:|javascript:/i;
const { OWNER_PW, STAFF_EMAIL, STAFF_PW, CHROME, OUT } = process.env;

const b = await chromium.launch({ executablePath: CHROME });
const pages = []; // {group, url, final, status, ms, errors[], failed[], badLinks[], title, canonical, desc}
const external = new Map(); // url -> [from]
const seen = new Set();

async function crawl(group, ctx, starts, { scope, limit }) {
  const queue = [...starts];
  let n = 0;
  const page = await ctx.newPage();
  let errors = [], failed = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(`console: ${m.text().slice(0, 160)}`));
  page.on('requestfailed', (r) => !/favicon|google-analytics|beacon/.test(r.url()) && r.failure()?.errorText !== 'net::ERR_ABORTED' && failed.push(`${r.failure()?.errorText} ${r.url().slice(0, 140)}`));
  page.on('response', (r) => {
    const u = r.url();
    if (r.status() >= 400 && !/\/api\/auth\/(state|me)|noosid\/api\/state/.test(u)) failed.push(`${r.status()} ${r.request().method()} ${u.slice(0, 140)}`);
  });
  while (queue.length && n < limit) {
    const url = queue.shift();
    const key = `${group}|${url.replace(/#.*$/, '')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    n++;
    errors = [];
    failed = [];
    const t0 = Date.now();
    let status = 0;
    try {
      const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 45_000 });
      status = res?.status() ?? 0;
      await page.waitForTimeout(700);
    } catch (e) {
      errors.push(`goto: ${e.message.split('\n')[0].slice(0, 160)}`);
    }
    const ms = Date.now() - t0;
    const info = await page
      .evaluate(() => ({
        title: document.title,
        canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') ?? null,
        desc: document.querySelector('meta[name=description]')?.getAttribute('content') ?? null,
        links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
        imgs: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src),
        body: document.body?.innerText.slice(0, 20000) ?? '',
      }))
      .catch(() => ({ title: '', canonical: null, desc: null, links: [], imgs: [], body: '' }));
    const badLinks = info.links.filter((l) => BAD_HOST.test(l) || l.startsWith('http://'));
    const badText = [/\bundefined\b/, /\bNaN\b/, /\[object Object\]/, /\{[a-zA-Z]+\}/].filter((r) => r.test(info.body)).map(String);
    pages.push({ group, url, final: page.url(), status, ms, errors: [...new Set(errors)], failed: [...new Set(failed)], brokenImgs: info.imgs, badLinks, badText, title: info.title, canonical: info.canonical, desc: info.desc });
    for (const l of info.links) {
      if (SKIP.test(l)) continue;
      let u;
      try {
        u = new URL(l);
      } catch {
        continue;
      }
      u.hash = '';
      if (OURS.has(u.host)) {
        if (scope(u)) queue.push(u.toString());
        else if (!seen.has(`xhost|${u}`)) {
          seen.add(`xhost|${u}`);
          external.set(u.toString(), [...(external.get(u.toString()) ?? []), url]);
        }
      } else if (/^https?:/.test(u.protocol)) external.set(u.toString(), [...(external.get(u.toString()) ?? []), url]);
    }
  }
  await page.close();
}

const anon = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: 'vi-VN' });
await crawl('site', anon, [H.site + '/'], { scope: (u) => u.host === new URL(H.site).host && !/^\/(admin|ops|id)/.test(u.pathname), limit: 80 });
await crawl('public-console', anon, [H.dash + '/admin/login', H.dash + '/admin/signup', H.dash + '/admin/forgot-password', H.admin + '/ops/login', H.id + '/id', H.legacy + '/', H.dash + '/', H.admin + '/', H.id + '/'], { scope: () => false, limit: 20 });
await crawl('amazoo', anon, [H.amazoo + '/'], { scope: (u) => u.host === new URL(H.amazoo).host && !/\/(api|checkout\/|account|orders\/)/.test(u.pathname), limit: 60 });
await crawl('merch', anon, [H.merch + '/'], { scope: (u) => u.host === new URL(H.merch).host && !/^\/(api|orders)/.test(u.pathname), limit: 30 });

// Signed in: business dashboard (owner) and platform admin (staff).
const own = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: 'vi-VN' });
{
  const p = await own.newPage();
  await p.goto(H.dash + '/admin/login', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', 'owner@amazoo.local');
  await p.fill('input[type=password]', OWNER_PW);
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !/login/.test(u.toString()));
  await p.close();
}
await crawl('dash (owner)', own, [H.dash + '/admin'], { scope: (u) => u.host === new URL(H.dash).host && u.pathname.startsWith('/admin') && !/login|signup/.test(u.pathname), limit: 70 });
const staff = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: 'vi-VN' });
{
  const p = await staff.newPage();
  await p.goto(H.admin + '/ops/login', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', STAFF_EMAIL);
  await p.fill('input[type=password]', STAFF_PW);
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !/login/.test(u.toString()));
  await p.close();
}
await crawl('admin (staff)', staff, [H.admin + '/ops'], { scope: (u) => u.host === new URL(H.admin).host && u.pathname.startsWith('/ops') && !/login/.test(u.pathname), limit: 70 });
await b.close();

// Plain HTTP checks: special files and every external / cross-host link.
const special = [];
for (const [g, base] of Object.entries(H)) {
  for (const p of ['/robots.txt', '/sitemap.xml', '/favicon.svg', '/healthz', '/.well-known/security.txt']) {
    try {
      const r = await fetch(base + p, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
      const body = r.status < 300 ? (await r.text()).slice(0, 4000) : '';
      special.push({ host: g, path: p, status: r.status, type: r.headers.get('content-type'), location: r.headers.get('location'), badHost: BAD_HOST.test(body) ? (body.match(BAD_HOST) ?? [])[0] : null, html: /<html/i.test(body) });
    } catch (e) {
      special.push({ host: g, path: p, status: 0, error: e.message });
    }
  }
}
const ext = [];
await Promise.all(
  [...external.keys()].map(async (u) => {
    let status = 0, err = null;
    try {
      let r = await fetch(u, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 link-check' } });
      if (r.status === 405 || r.status === 403 || r.status === 404) r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 link-check' } });
      status = r.status;
    } catch (e) {
      err = e.cause?.code ?? e.message;
    }
    ext.push({ url: u, status, err, from: [...new Set(external.get(u))].slice(0, 3) });
  }),
);
fs.writeFileSync(OUT, JSON.stringify({ pages, special, ext }, null, 1));
console.log('pages', pages.length, 'links checked', ext.length);
