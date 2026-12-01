/* Display audit on the live addresses, at phone (390) and desktop (1440)
   width: horizontal overflow, broken images, elements spilling out of the
   viewport, unfilled template text and console errors. Read-only.
   Usage: OWNER_PW=… STAFF_EMAIL=… STAFF_PW=… CHROME=<chromium> node e2e/display-audit.mjs */
import { chromium } from 'playwright';

const SITE = 'https://site.noosguard.workers.dev';
const DASH = 'https://dash.noosguard.workers.dev';
const ADMIN = 'https://admin.noosguard.workers.dev';
const ID = 'https://id.noosguard.workers.dev';
const SHOP = 'https://amazoo.noosguard.workers.dev';
const MERCH = 'https://merch.noosguard.workers.dev';
const { OWNER_PW, STAFF_EMAIL, STAFF_PW, CHROME } = process.env;

const PUBLIC = ['/', '/platform', '/enterprise', '/products', '/products/noosid', '/products/noosai', '/products/api', '/products/noosshield', '/products/noospulse', '/solutions', '/ecosystem', '/about', '/contact', '/architecture', '/security', '/privacy', '/terms'].map((p) => SITE + p);
const SHOPS = [SHOP + '/', SHOP + '/products/sony-wh1000xm6-anc-headphones', SHOP + '/search', SHOP + '/cart', SHOP + '/login', MERCH + '/', MERCH + '/cart'];
const ANON = [DASH + '/admin/login', DASH + '/admin/signup', DASH + '/admin/forgot-password', ADMIN + '/ops/login', ID + '/id'];

const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const found = [];

async function check(page, url, width) {
  const errors = [];
  const onConsole = (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text().slice(0, 140));
  const onError = (e) => errors.push(e.message.slice(0, 140));
  page.on('console', onConsole);
  page.on('pageerror', onError);
  try {
    if (url) await page.goto(url, { waitUntil: 'networkidle', timeout: 45_000 });
    await page.waitForTimeout(900);
    const r = await page.evaluate((vw) => {
      const out = { overflow: 0, spill: [], broken: [], template: [] };
      out.overflow = Math.max(0, document.documentElement.scrollWidth - vw);
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        // Something sticking out past the right edge (and not inside a scroll box).
        if (rect.right > vw + 2 && !el.closest('[class*="overflow-x-auto"],[class*="overflow-auto"],[class*="overflow-x-scroll"],.maplibregl-map,svg,canvas,table')) {
          if (out.spill.length < 4) out.spill.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} → ${Math.round(rect.right - vw)}px`);
        }
      }
      for (const img of document.images) if (img.complete && img.naturalWidth === 0 && img.src) out.broken.push(img.src.slice(0, 90));
      const text = document.body.innerText;
      for (const re of [/\bundefined\b/, /\bNaN\b/, /\[object Object\]/, /\{[a-z][a-zA-Z]{1,20}\}/, /\[email protected\]/]) {
        const m = text.match(re);
        if (m) out.template.push(m[0]);
      }
      return out;
    }, width);
    const issues = [];
    if (r.overflow > 2) issues.push(`page scrolls sideways by ${r.overflow}px`);
    if (r.spill.length) issues.push(`spills: ${r.spill.join(', ')}`);
    if (r.broken.length) issues.push(`broken images: ${r.broken.join(', ')}`);
    if (r.template.length) issues.push(`template text: ${r.template.join(', ')}`);
    if (errors.length) issues.push(`console: ${[...new Set(errors)].slice(0, 2).join(' | ')}`);
    if (issues.length) found.push({ width, url: page.url(), issues });
  } finally {
    page.off('console', onConsole);
    page.off('pageerror', onError);
  }
}

async function run(width, signIn) {
  const ctx = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, isMobile: width < 600, hasTouch: width < 600, locale: 'vi-VN' });
  const page = await ctx.newPage();
  if (!signIn) {
    for (const u of [...PUBLIC, ...SHOPS, ...ANON]) await check(page, u, width);
  } else if (signIn === 'owner') {
    await page.goto(DASH + '/admin/login', { waitUntil: 'networkidle' });
    await page.fill('input[autocomplete=username]', 'owner@amazoo.local');
    await page.fill('input[type=password]', OWNER_PW);
    await page.click('button[type=submit]');
    await page.waitForURL((u) => !/login/.test(u.toString()));
    await page.waitForTimeout(1500);
    const links = [...new Set(await page.$$eval('a[href^="/admin"]', (as) => as.map((a) => a.getAttribute('href'))))].filter((h) => !/login|signup/.test(h));
    for (const h of links) await check(page, DASH + h, width);
  } else {
    await page.goto(ADMIN + '/ops/login', { waitUntil: 'networkidle' });
    await page.fill('input[autocomplete=username]', STAFF_EMAIL);
    await page.fill('input[type=password]', STAFF_PW);
    await page.click('button[type=submit]');
    await page.waitForURL((u) => !/login/.test(u.toString()));
    await page.waitForTimeout(1500);
    const links = [...new Set(await page.$$eval('a[href^="/ops"]', (as) => as.map((a) => a.getAttribute('href'))))].filter((h) => !/login/.test(h));
    for (const h of links) await check(page, ADMIN + h, width);
  }
  await ctx.close();
}

for (const w of [390, 1440]) {
  await run(w, null);
  await run(w, 'owner');
  await run(w, 'staff');
}
await b.close();
console.log(`${found.length} page(s) with display issues`);
for (const f of found) console.log(`[${f.width}] ${f.url}\n   - ${f.issues.join('\n   - ')}`);
