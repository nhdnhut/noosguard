/* Records the raw material for the NoosGuard film on the live addresses.
   Each scene is a browser context whose screen is captured with the CDP
   screencast (timestamped JPEG frames, crisp, nothing dropped), while every
   mouse path is logged as a curve with times, and every click, key and paste
   as an event. The cursor, zooms and sounds are drawn later from these logs
   (compose.mjs), so motion is smooth whatever the page is doing.

   Story: a small shop (Lumen Merch) signs up to NoosGuard, adds its site,
   creates keys and a webhook, connects its store from the store admin; a
   shopper buys; the business sees the decision and the webhook. A shopper
   approves a payment with NoosID on her phone. Then security — detect
   (NoosShield), prevent (NoosPulse, device binding), respond (block, case,
   audit) — and the AI's own numbers.

   Usage: OUTDIR=dir OWNER_PW=… STAFF_EMAIL=… STAFF_PW=… STORE_PW=… CHROME=<chromium> node e2e/promo3/record.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DASH = 'https://dash.noosguard.workers.dev';
const ADMIN = 'https://admin.noosguard.workers.dev';
const SHOP = 'https://amazoo.noosguard.workers.dev';
const MERCH = 'https://merch.noosguard.workers.dev';
const { OWNER_PW, STAFF_EMAIL, STAFF_PW, STORE_PW, CHROME, OUTDIR } = process.env;
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);

const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
const now = () => Date.now() / 1000;
const rnd = (a, c) => a + Math.random() * (c - a);
const clips = [];
const shared = {};

async function clip(name, { width = 1600, height = 900, scale = 1.2, mobile = false } = {}) {
  const dir = path.join(OUTDIR, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, locale: 'vi-VN' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const log = { name, viewport: { width, height, scale, mobile }, frames: [], moves: [], clicks: [], keys: [], marks: {} };
  let n = 0;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const f = `${String(n++).padStart(6, '0')}.jpg`;
    fs.writeFileSync(path.join(dir, f), Buffer.from(data, 'base64'));
    log.frames.push({ t: metadata.timestamp, f });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  const start = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1, maxWidth: Math.round(width * scale), maxHeight: Math.round(height * scale) }).catch(() => {});
  await start();
  page.on('framenavigated', (f) => f === page.mainFrame() && start());
  const pos = { x: width * 0.5, y: height * 0.62 };

  /** A hand-like move: one smooth curve (logged exactly), slow-fast-slow. */
  async function glide(x, y, { fast = false } = {}) {
    const dx = x - pos.x, dy = y - pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.5) return;
    const dur = Math.min(0.95, Math.max(0.32, 0.26 + dist / 1500));
    const bend = rnd(-0.16, 0.16) * dist;
    const nx = -dy / dist, ny = dx / dist;
    const seg = {
      t0: now(),
      t1: 0,
      p0: { ...pos },
      c1: { x: pos.x + dx * 0.28 + nx * bend, y: pos.y + dy * 0.28 + ny * bend },
      c2: { x: pos.x + dx * 0.78 + nx * bend * 0.35, y: pos.y + dy * 0.78 + ny * bend * 0.35 },
      p1: { x, y },
    };
    const steps = fast ? 5 : Math.max(6, Math.round(dur * 30));
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      const a = (1 - e) ** 3, bb = 3 * (1 - e) ** 2 * e, c = 3 * (1 - e) * e * e, d = e ** 3;
      await page.mouse.move(a * seg.p0.x + bb * seg.c1.x + c * seg.c2.x + d * x, a * seg.p0.y + bb * seg.c1.y + c * seg.c2.y + d * y).catch(() => {});
      await page.waitForTimeout(Math.max(4, (dur * 1000) / steps - 6));
    }
    seg.t1 = now();
    log.moves.push(seg);
    pos.x = x;
    pos.y = y;
  }
  const h = {
    page,
    ctx,
    log,
    sleep: (ms) => page.waitForTimeout(ms),
    mark(label) {
      log.marks[label] = now();
      console.log(`${name} ${label}`);
    },
    async settle() {
      await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
      await page.waitForTimeout(350);
    },
    async ready() {
      await page
        .waitForFunction(() => {
          const t = document.querySelector('main')?.innerText ?? document.body.innerText;
          return t.length > 150 && !/Đang tải/.test(t);
        }, null, { timeout: 15_000 })
        .catch(() => {});
      await page.waitForTimeout(300);
    },
    async go(url) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await h.settle();
    },
    async point(locator, opts = {}) {
      await locator.scrollIntoViewIfNeeded().catch(() => {});
      const box = await locator.boundingBox();
      if (!box) return null;
      const x = box.x + box.width * rnd(0.4, 0.6);
      const y = box.y + box.height * rnd(0.42, 0.58);
      await glide(x, y, opts);
      return { x, y };
    },
    async click(locator, opts = {}) {
      const p = await h.point(locator, opts);
      if (!p) return locator.click();
      await page.waitForTimeout(rnd(90, 170));
      log.clicks.push({ t: now(), x: p.x, y: p.y });
      await page.mouse.down();
      await page.waitForTimeout(rnd(60, 95));
      await page.mouse.up();
    },
    async type(locator, text, speed = 1) {
      await h.click(locator);
      await page.waitForTimeout(120);
      for (const ch of text) {
        log.keys.push({ t: now(), kind: 'key' });
        await page.keyboard.type(ch);
        await page.waitForTimeout((ch === ' ' ? rnd(120, 220) : rnd(55, 125)) / speed);
      }
    },
    async paste(locator, text) {
      await h.click(locator);
      await page.waitForTimeout(220);
      log.keys.push({ t: now(), kind: 'paste' });
      await page.keyboard.insertText(text);
      await page.waitForTimeout(260);
    },
    async scroll(px, ms = 700) {
      const steps = Math.round(ms / 16);
      let done = 0;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const target = px * (1 - (1 - u) ** 3);
        await page.mouse.wheel(0, target - done);
        done = target;
        await page.waitForTimeout(14);
      }
    },
    async nav(label, opts = {}) {
      const link = page.locator('aside, nav').getByRole('link', { name: label, exact: true }).first();
      if (!(await link.count())) {
        await link.waitFor({ timeout: 8_000 }).catch(() => {});
        if (!(await link.count())) throw new Error(`sidebar link not found: ${label} at ${page.url()} — ${(await page.locator('body').innerText()).slice(0, 160)}`);
      }
      await h.click(link, opts);
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
      await h.ready();
    },
    async save() {
      await cdp.send('Page.stopScreencast').catch(() => {});
      fs.writeFileSync(path.join(dir, 'log.json'), JSON.stringify(log));
      clips.push(name);
    },
  };
  return h;
}

async function passkeys(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return {
    credentials: async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials,
    add: async (creds) => {
      for (const credential of creds) await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });
    },
  };
}

async function stripeCard(h, name) {
  const p = h.page;
  await p.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
  await h.settle();
  h.mark('stripe');
  let f = null;
  for (let i = 0; i < 60 && !f; i++) {
    for (const fr of p.frames()) if (await fr.getByRole('textbox', { name: /^(Card number|Số thẻ)$/ }).count().catch(() => 0)) f = fr;
    if (!f) {
      for (const fr of p.frames()) {
        const o = fr.getByRole('button', { name: /^(Card|Thẻ)$/ });
        if (await o.count().catch(() => 0)) await o.first().click().catch(() => {});
      }
      await h.sleep(400);
    }
  }
  await h.type(f.getByRole('textbox', { name: /^(Card number|Số thẻ)$/ }), '4242 4242 4242 4242', 1.5);
  await h.type(f.getByRole('textbox', { name: /(Expiration|Ngày hết hạn)/ }), '12 / 34', 1.3);
  await h.type(f.getByRole('textbox', { name: /^(CVC|Mã bảo mật|CVV)/ }), '123', 1.3);
  const holder = f.getByRole('textbox', { name: /(Cardholder name|Name on card|Tên chủ thẻ|Tên trên thẻ)/ });
  if (await holder.count()) await h.type(holder, name, 1.4);
  const zip = f.getByRole('textbox', { name: /(ZIP|Postal|Mã bưu)/ });
  if (await zip.count()) await zip.fill('700000');
  for (const fr of p.frames()) {
    const pay = fr.getByRole('button', { name: /^(Pay|Trả|Thanh toán)/ });
    if (await pay.count().catch(() => 0)) {
      await h.click(pay.first());
      break;
    }
  }
}

/* ── 1 · A small shop joins NoosGuard ──────────────────────────────────── */
let biz;
if (want('merch')) {
  biz = await clip('biz');
  const bp = biz.page;
  await biz.go(DASH + '/admin/signup');
  await biz.ready();
  biz.mark('signup');
  await biz.sleep(900);
  await biz.click(bp.locator('label', { has: bp.locator('input[name=kind][value=BUSINESS]') }).first());
  await biz.type(bp.locator('input[name=company]'), 'Lumen Merch', 1.3);
  await biz.type(bp.locator('input[name=name]'), 'Thu Hà', 1.3);
  await biz.type(bp.locator('input[name=email]'), `thuha.${Date.now()}@example.com`, 2.2);
  await biz.type(bp.locator('input[name=password]'), 'Lumen-merch-2026', 2.2);
  await biz.sleep(400);
  const answer = bp.waitForResponse((r) => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST');
  await biz.click(bp.locator('button[type=submit]'));
  const res = await answer;
  if (res.status() === 202) {
    // Email confirmation: the 6-digit code (reserved test address → fetched with the runner token).
    const { verificationId } = await res.json();
    await bp.locator('#signup-code').waitFor({ timeout: 15_000 });
    biz.mark('otp');
    await biz.sleep(1200);
    const r = await fetch(`${DASH}/api/internal/signup-code`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ng-runner-token': process.env.NG_RUNNER_TOKEN }, body: JSON.stringify({ verificationId }) });
    const { code } = await r.json();
    await biz.type(bp.locator('#signup-code'), code, 1.2);
    await biz.sleep(500);
    await biz.click(bp.locator('button[type=submit]'));
  }
  await bp.waitForURL(/onboarding/, { timeout: 30_000 });
  await biz.ready();
  biz.mark('onboarding');
  await biz.sleep(1400);
  await biz.type(bp.getByPlaceholder('shop.example.vn'), 'merch.noosguard.workers.dev', 2);
  await biz.type(bp.getByLabel('Tên site'), 'Lumen Merch Store', 1.6);
  await biz.sleep(300);
  await biz.click(bp.getByRole('button', { name: 'Thêm site' }));
  await bp.getByRole('button', { name: 'Tạo khóa bí mật test' }).waitFor({ timeout: 20_000 });
  await biz.sleep(700);
  biz.mark('connect');
  await biz.click(bp.getByRole('button', { name: 'Tạo khóa bí mật test' }));
  await bp.getByText(/^ngk_test_/).first().waitFor({ timeout: 20_000 });
  await biz.sleep(900);
  biz.mark('key');
  shared.secret = (await bp.getByText(/^ngk_test_/).first().innerText()).trim();
  shared.pk = (await bp.getByText(/^ngp_/).first().innerText()).trim();
  const copy = bp.getByRole('button', { name: /Sao chép/ }).last();
  if (await copy.count()) await biz.click(copy);
  await biz.sleep(1600);
  // Webhook + signing secret on API & webhook.
  await biz.nav('API & webhook');
  biz.mark('integrations');
  await biz.sleep(600);
  await biz.type(bp.getByLabel('Địa chỉ nhận webhook'), `${MERCH}/api/noosguard/webhook`, 2.4);
  await biz.click(bp.getByRole('button', { name: 'Lưu' }).first());
  await biz.sleep(900);
  await biz.click(bp.getByRole('button', { name: 'Xoay vòng khóa ký' }));
  await bp.getByText(/^whsec_/).first().waitFor({ timeout: 20_000 });
  shared.whsec = (await bp.getByText(/^whsec_/).first().innerText()).trim();
  await biz.sleep(1400);
  biz.mark('integrations_done');

  /* ── 2 · The store admin connects NoosGuard ─────────────────────────── */
  const ma = await clip('merchadmin');
  const mp = ma.page;
  await ma.go(MERCH + '/admin');
  await ma.type(mp.locator('input[type=password]'), STORE_PW, 3);
  await mp.keyboard.press('Enter');
  ma.log.keys.push({ t: now(), kind: 'key' });
  await mp.getByRole('link', { name: 'NoosGuard' }).waitFor({ timeout: 20_000 });
  await ma.sleep(500);
  await ma.click(mp.getByRole('link', { name: 'NoosGuard' }));
  await mp.locator('input[name=apiKey]').waitFor();
  await ma.sleep(700);
  ma.mark('ngc');
  await ma.scroll(560, 800);
  await ma.sleep(500);
  await ma.paste(mp.locator('input[name=apiKey]'), shared.secret);
  await ma.paste(mp.locator('input[name=publishableKey]'), shared.pk);
  await ma.paste(mp.locator('input[name=webhookSecret]'), shared.whsec);
  await ma.sleep(300);
  await ma.click(mp.getByRole('button', { name: /Kiểm tra & kết nối/ }));
  await mp.getByText(/Đã kết nối\. Từ đơn tiếp theo/).waitFor({ timeout: 30_000 });
  await mp.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await ma.sleep(900);
  ma.mark('connected');
  await ma.sleep(2200);

  // Back on the dashboard: NoosGuard saw the store's first call.
  await biz.nav('Hoàn tất thiết lập');
  await bp.getByText(/nhận yêu cầu đầu tiên/).first().waitFor({ timeout: 30_000 }).catch(() => {});
  await biz.sleep(900);
  biz.mark('traffic');
  await biz.sleep(2200);

  /* ── 3 · A shopper buys at the store ───────────────────────────────── */
  const buy = await clip('buyer');
  const yp = buy.page;
  await buy.go(MERCH + '/');
  await buy.sleep(600);
  buy.mark('home');
  await buy.sleep(900);
  await buy.scroll(520, 900);
  await buy.sleep(500);
  await buy.click(yp.locator('a.tile').first());
  await buy.settle();
  await buy.sleep(600);
  await buy.click(yp.getByRole('button', { name: 'L', exact: true }));
  await buy.click(yp.getByRole('button', { name: /Thêm vào giỏ/ }));
  await buy.sleep(700);
  await buy.go(MERCH + '/checkout');
  buy.mark('checkout');
  await buy.type(yp.getByLabel(/^Email/), 'khanh.vy@example.com', 2.4);
  await buy.type(yp.getByLabel('Họ tên'), 'Khánh Vy', 1.5);
  await buy.type(yp.getByLabel('Địa chỉ'), '12 Lê Lợi, Hải Châu', 1.8);
  await buy.type(yp.getByLabel(/Thành phố/), 'Đà Nẵng', 1.5);
  await buy.sleep(300);
  await buy.click(yp.getByRole('button', { name: /Kiểm tra an toàn/ }));
  await yp.waitForURL(/\/orders\//, { timeout: 30_000 });
  await yp.getByText(/Đã qua kiểm tra an toàn/).first().waitFor({ timeout: 40_000 });
  await buy.sleep(800);
  buy.mark('checked');
  await buy.sleep(1600);
  await buy.click(yp.getByRole('button', { name: /Thanh toán bằng thẻ/ }).first());
  await stripeCard(buy, 'Khanh Vy');
  await yp.waitForURL(/merch\.noosguard\.workers\.dev\/orders\//, { timeout: 90_000 });
  await yp.getByText(/Đã thanh toán|ĐÃ THANH TOÁN/i).first().waitFor({ timeout: 40_000 }).catch(() => {});
  await buy.sleep(900);
  buy.mark('paid');
  await buy.sleep(2500);
  await buy.save();

  /* ── 4 · The business sees the decision and its webhook ────────────── */
  await biz.nav('Giao dịch');
  await biz.sleep(800);
  biz.mark('transactions');
  await biz.sleep(1200);
  await biz.click(bp.locator('a[href*="/admin/sessions/"]').first());
  await biz.settle();
  await biz.ready();
  biz.mark('decision');
  await biz.sleep(1800);
  await biz.scroll(620, 900);
  await biz.sleep(2200);
  await biz.nav('API & webhook');
  await biz.scroll(900, 900);
  await biz.sleep(800);
  biz.mark('deliveries');
  await biz.sleep(2600);
  await biz.save();

  // Put the store back on its own NoosGuard account (the film's shop was a fresh sign-up).
  await mp.evaluate(() => fetch('/api/admin/noosguard', { method: 'DELETE', credentials: 'same-origin' }));
  await ma.save();
}

/* ── 5 · A shopper approves with NoosID on her phone ───────────────────── */
if (want('noosid')) {
  const shop = await clip('shop');
  const sp = shop.page;
  const keys = await passkeys(shop.ctx, sp);
  const who = { name: 'Minh Anh', email: `promo.${Date.now()}@example.com`, password: 'Promo-pass-2026' };
  await shop.go(SHOP + '/register');
  const form = sp.locator('form').filter({ has: sp.getByRole('button', { name: 'Create Your Amazoo Account' }) }).first();
  await form.getByLabel('Full Name').fill(who.name);
  await form.getByLabel('Email Address').fill(who.email);
  await form.getByLabel('Phone Number').fill('+84 901 000 222');
  await form.getByLabel(/^Password/).fill(who.password);
  await form.getByLabel('Confirm Password').fill(who.password);
  await form.getByRole('button', { name: 'Create Your Amazoo Account' }).click();
  await sp.waitForURL((u) => !/\/register/.test(u.toString()), { timeout: 30_000 });
  await shop.go(SHOP + '/account/security');
  await shop.sleep(500);
  shop.mark('link');
  await shop.click(sp.getByRole('button', { name: 'Link NoosID' }));
  await sp.getByAltText('QR code to link NoosID').waitFor();
  await shop.sleep(1800);
  shop.mark('qr');
  const linkUrl = await sp.getByRole('link', { name: 'Open NoosID' }).getAttribute('href');
  await shop.go(linkUrl);
  await sp.getByRole('button', { name: /Tạo NoosID/i }).click();
  await sp.getByLabel(/Họ tên/).fill(who.name);
  await sp.getByRole('button', { name: /Tạo bằng passkey/i }).click();
  await sp.getByRole('button', { name: /Tôi đã lưu mã/ }).click();
  await sp.getByRole('button', { name: /^Liên kết / }).click();
  await sp.getByText(/Đã liên kết/).waitFor();
  await shop.go(SHOP + '/products/sony-wh1000xm6-anc-headphones');
  shop.mark('product');
  await shop.sleep(900);
  await shop.click(sp.getByRole('button', { name: 'Add to Cart', exact: true }).first());
  await shop.sleep(800);
  await shop.go(SHOP + '/checkout');
  await shop.click(sp.getByRole('button', { name: /Continue to Delivery Address/i }));
  await shop.type(sp.getByPlaceholder('123 Le Loi Boulevard, Apt 4B'), '68 Nguyễn Huệ, Quận 1', 1.6);
  await shop.click(sp.getByRole('button', { name: /Continue to Delivery Method/i }));
  await shop.click(sp.getByRole('button', { name: /Continue to Payment Method/i }));
  await shop.click(sp.locator('label', { has: sp.locator('input[name="paymentMethod"][value="STRIPE"]') }).first());
  await shop.click(sp.getByRole('button', { name: /Review Your Order/i }));
  await shop.sleep(500);
  await shop.click(sp.getByRole('button', { name: /Place Order/i }));
  await sp.waitForURL(/\/checkout\/stripe\//, { timeout: 30_000 });
  await shop.settle();
  await shop.click(sp.getByRole('button', { name: /Confirm and pay/i }));
  await sp.getByText(/in NoosID$/).first().waitFor({ timeout: 30_000 });
  shop.mark('waiting');
  const approveUrl = await sp.getByRole('link', { name: 'Open on this device' }).getAttribute('href');
  await shop.sleep(1200);

  const phone = await clip('phone', { width: 390, height: 844, scale: 2.4, mobile: true });
  const pp = phone.page;
  const pk = await passkeys(phone.ctx, pp);
  await pk.add(await keys.credentials());
  await phone.go(approveUrl);
  const approve = pp.getByRole('button', { name: /Duyệt bằng passkey/ });
  const signIn = pp.getByRole('button', { name: /Đăng nhập bằng passkey/i });
  await approve.or(signIn).first().waitFor({ timeout: 30_000 });
  if (await signIn.isVisible()) {
    await phone.sleep(800);
    await phone.click(signIn);
    await approve.waitFor({ timeout: 30_000 });
  }
  await phone.settle();
  phone.mark('request');
  await phone.sleep(2200);
  await phone.click(pp.getByText(/Chính xác nội dung passkey của bạn ký/)).catch(() => {});
  await phone.sleep(2000);
  await phone.click(approve);
  await pp.getByText(/Đã duyệt/).first().waitFor({ timeout: 30_000 });
  phone.mark('approved');
  await phone.sleep(2200);
  await phone.save();

  await stripeCard(shop, who.name);
  await sp.waitForURL(/\/checkout\/success/, { timeout: 90_000 });
  await shop.settle();
  shop.mark('paid');
  await shop.sleep(2600);
  await shop.save();
}

/* ── 6 · Security: detect, prevent, respond — and the AI's numbers ─────── */
if (want('security')) {
  const sec = await clip('sec');
  const xp = sec.page;
  await sec.go(DASH + '/admin/login');
  await xp.locator('input[autocomplete=username]').fill('owner@amazoo.local');
  await xp.locator('input[type=password]').fill(OWNER_PW);
  await xp.locator('button[type=submit]').click();
  await xp.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
  await sec.settle();
  await sec.nav('Sandbox Lab');
  const run = async (scenario, label, respond) => {
    const card = xp.locator('li', { hasText: scenario }).first();
    await card.scrollIntoViewIfNeeded();
    await sec.sleep(600);
    sec.mark(`${label}_start`);
    await sec.click(card.getByRole('button', { name: /Chạy/ }));
    const panel = xp.getByText(/^Lượt chạy [0-9A-F]{6} ·/).first();
    await panel.waitFor({ timeout: 20_000 });
    await panel.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }));
    for (let i = 0; i < 150; i++) {
      await sec.sleep(1000);
      if (!(await xp.getByRole('button', { name: /^Dừng$/ }).count().catch(() => 0)) && i > 3) break;
    }
    sec.mark(`${label}_end`);
    await sec.sleep(1500);
    if (respond) {
      const btn = xp.getByRole('button', { name: respond }).first();
      if (await btn.count()) {
        await sec.click(btn);
        await sec.sleep(1800);
        sec.mark(`${label}_respond`);
        await sec.sleep(1200);
      }
    }
  };
  await run('Card skimmer (Magecart)', 'skimmer', /^Chặn \d+ thẻ bị lộ$/);
  await run('Auto card checker', 'checker', /Chặn thiết bị kẻ tấn công/);
  await run('Chiếm đoạt tài khoản', 'ato', null);
  await sec.nav('Sự kiện bảo mật');
  sec.mark('events');
  await sec.sleep(2600);
  await sec.nav('Vụ việc');
  sec.mark('cases');
  await sec.sleep(1200);
  const firstCase = xp.locator('a[href*="/admin/cases/"]').first();
  if (await firstCase.count()) {
    await sec.click(firstCase);
    await sec.settle();
    await sec.ready();
    sec.mark('case');
    await sec.sleep(2600);
  }
  await sec.nav('Mô hình & huấn luyện');
  sec.mark('models');
  await sec.sleep(2800);
  await sec.nav('NoosAI quyết định thế nào');
  sec.mark('noosai');
  await sec.sleep(2600);
  await sec.nav('Bản đồ giao dịch');
  await xp.locator('canvas').first().waitFor({ timeout: 30_000 }).catch(() => {});
  await xp.locator('canvas').first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'instant' })).catch(() => {});
  await sec.sleep(1500);
  sec.mark('map');
  await sec.sleep(3000);
  await sec.click(xp.getByRole('button', { name: 'Việt Nam', exact: true }), { fast: true });
  await sec.sleep(5000);
  sec.mark('map_vn');
  await sec.save();
}

/* ── 7 · Platform staff: trace everything ─────────────────────────────── */
if (want('ops')) {
  const ops = await clip('ops');
  const op = ops.page;
  await ops.go(ADMIN + '/ops/login');
  await op.locator('input[autocomplete=username]').fill(STAFF_EMAIL);
  await op.locator('input[type=password]').fill(STAFF_PW);
  await op.locator('button[type=submit]').click();
  await op.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
  await ops.settle();
  await ops.ready();
  ops.mark('overview');
  await ops.sleep(2600);
  await ops.nav('Nhật ký kiểm toán');
  ops.mark('audit');
  await ops.sleep(3000);
  await ops.save();
}

if (want('ai')) {
  // The AI side of the product, on Amazoo's real (test-mode) data: NoosShield
  // alerts, NoosPulse decisions, NoosAI reading a fraud ring in the network
  // graph, and a person deciding held orders with NoosAI's suggestion.
  const ai = await clip('ai');
  const xp = ai.page;
  await ai.go(DASH + '/admin/login');
  await xp.locator('input[autocomplete=username]').fill('owner@amazoo.local');
  await xp.locator('input[type=password]').fill(OWNER_PW);
  await xp.locator('button[type=submit]').click();
  await xp.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
  await ai.settle();
  await ai.nav('Shield & Pulse');
  ai.mark('shield');
  await ai.sleep(900);
  await ai.point(xp.getByText('DOM_INPUT_LISTENER').first());
  await ai.sleep(2600);
  await ai.click(xp.getByRole('tab', { name: /NoosPulse/i }).or(xp.getByRole('button', { name: /^NoosPulse$/i })).first());
  await ai.settle();
  ai.mark('pulse');
  await ai.sleep(3200);
  await ai.nav('Mạng lưới giao dịch');
  await xp.locator('svg circle, canvas').first().waitFor({ timeout: 20_000 }).catch(() => {});
  await ai.sleep(1800);
  ai.mark('network');
  await ai.sleep(1600);
  const ring = xp.getByRole('button', { name: /^#\d+ · \d+ khách/ }).first();
  await ai.click(ring);
  ai.mark('ring');
  await ai.sleep(1500);
  const panel = xp.getByText('PHÂN TÍCH CỦA NOOSAI', { exact: false }).first();
  await panel.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' })).catch(() => {});
  await ai.sleep(1200);
  ai.mark('ring_read');
  await ai.sleep(4200);
  await ai.nav('NoosAI & rà soát');
  ai.mark('review');
  await ai.sleep(1600);
  const row = xp.locator('tbody tr', { has: xp.getByRole('button', { name: /từ chối đơn/i }) }).first();
  await row.waitFor({ timeout: 15_000 });
  await ai.point(row.getByText(/noosai/i).first(), { fast: false }).catch(() => ai.point(row));
  await ai.sleep(1800);
  ai.mark('decide');
  await ai.click(row.getByRole('button', { name: /từ chối đơn/i }));
  await ai.sleep(700);
  const confirm = xp.getByRole('dialog').getByRole('button', { name: /Từ chối/i });
  if (await confirm.count()) await ai.click(confirm.first());
  await ai.settle();
  ai.mark('decided');
  await ai.sleep(2600);
  await ai.save();
}

/* ── 5 · AI applications: the dashboard assistant and the staff assistant ── */
async function askAssistant(h, question, prefix) {
  const p = h.page;
  await h.click(p.getByRole('button', { name: 'Trợ lý AI', exact: true }));
  await p.locator('#ng-assistant-input').waitFor({ timeout: 15_000 });
  await h.sleep(900);
  h.mark(`${prefix}_open`);
  await h.type(p.locator('#ng-assistant-input'), question, 1.6);
  await h.sleep(350);
  h.log.keys.push({ t: now(), kind: 'key' });
  await p.keyboard.press('Enter');
  h.mark(`${prefix}_ask`);
  await p.getByRole('button', { name: 'Dừng' }).waitFor({ timeout: 15_000 });
  // First tool shown, then the first words of the answer.
  await p.locator('section[role=dialog] p').filter({ hasText: /^Đang / }).first().waitFor({ timeout: 60_000 }).catch(() => {});
  h.mark(`${prefix}_tool`);
  await p.getByRole('button', { name: 'Gửi' }).waitFor({ timeout: 240_000 });
  h.mark(`${prefix}_done`);
  await h.sleep(900);
  // Read it: scroll the answer back to its top, then down slowly.
  const pane = p.locator('section[role=dialog] .overflow-y-auto').first();
  await pane.evaluate((el) => el.scrollTo({ top: 0 })).catch(() => {});
  await h.point(pane);
  await h.sleep(800);
  h.mark(`${prefix}_read`);
  for (let i = 0; i < 6; i++) {
    await h.scroll(170, 900);
    await h.sleep(650);
  }
  h.mark(`${prefix}_end`);
  await h.sleep(800);
}

if (want('assist')) {
  const as = await clip('assist');
  const ap = as.page;
  await as.go(DASH + '/admin/login');
  await ap.locator('input[autocomplete=username]').fill('owner@amazoo.local');
  await ap.locator('input[type=password]').fill(OWNER_PW);
  await ap.locator('button[type=submit]').click();
  await ap.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
  await as.settle();
  await as.ready();
  await as.sleep(1000);
  as.mark('home');
  await as.point(ap.getByText('Chế độ TEST').first());
  await as.sleep(2200);
  await as.nav('Giao dịch');
  await as.sleep(1200);
  as.mark('tx');
  await askAssistant(as, 'Phân tích quá trình xử lý và hành vi của đơn bị giữ gần nhất. Có đáng ngờ không, nên làm gì?', 'a');

  // Agentic: say what to do; the assistant prepares it; the owner agrees.
  await as.type(ap.locator('#ng-assistant-input'), 'Mở hồ sơ gian lận cho đơn này và giao cho tôi.', 1.6);
  await as.sleep(300);
  as.log.keys.push({ t: now(), kind: 'key' });
  await ap.keyboard.press('Enter');
  as.mark('g_ask');
  const proposal = ap.getByRole('group', { name: 'Đề xuất thao tác' }).last();
  await proposal.waitFor({ timeout: 240_000 });
  await ap.getByRole('button', { name: 'Gửi' }).waitFor({ timeout: 240_000 });
  await proposal.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await as.sleep(700);
  as.mark('g_card');
  await as.point(proposal.locator('p').nth(1));
  await as.sleep(2200);
  await as.click(proposal.getByRole('button', { name: 'Đồng ý' }));
  await proposal.getByText('Đã thực hiện').waitFor({ timeout: 30_000 });
  await as.sleep(900);
  as.mark('g_done');
  await as.sleep(1400);
  await as.click(proposal.getByRole('link', { name: 'Mở trang' }));
  await as.settle();
  await as.ready();
  await as.sleep(600);
  as.mark('g_case');
  const assigned = ap.getByText(/momotech|owner@amazoo/).first();
  if (await assigned.count()) await as.point(assigned);
  await as.sleep(2800);
  as.mark('g_end');
  await as.save();
}

if (want('opsai')) {
  const oa = await clip('opsai');
  const op = oa.page;
  await oa.go(ADMIN + '/ops/login');
  await op.locator('input[autocomplete=username]').fill(STAFF_EMAIL);
  await op.locator('input[type=password]').fill(STAFF_PW);
  await op.locator('button[type=submit]').click();
  await op.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
  await oa.settle();
  await oa.ready();
  await oa.sleep(800);
  oa.mark('overview');
  await askAssistant(oa, 'Hôm nay nền tảng có gì cần chú ý? Doanh nghiệp nào rủi ro nhất và nên làm gì?', 'o');
  await oa.click(op.locator('section[role=dialog]').getByRole('button', { name: 'Đóng' }));
  await oa.sleep(500);
  await oa.nav('Cài đặt nền tảng');
  const prov = op.getByText('Nhà cung cấp AI', { exact: true }).first();
  await prov.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' })).catch(() => {});
  await op.getByText(/Còn .* token/).first().waitFor({ timeout: 30_000 }).catch(() => {});
  await oa.sleep(1200);
  oa.mark('quota');
  await oa.point(op.getByText(/Còn .* token/).first());
  await oa.sleep(2200);
  await oa.click(op.getByRole('button', { name: /^Request$/i }).first());
  await op.getByText('Nhật ký request của khóa này', { exact: false }).waitFor({ timeout: 20_000 }).catch(() => {});
  await oa.sleep(900);
  oa.mark('history');
  await oa.scroll(260, 900);
  await oa.sleep(2400);
  oa.mark('history_end');
  await oa.nav('Thống kê');
  await op.getByText('Quyết định mỗi ngày').first().waitFor({ timeout: 20_000 }).catch(() => {});
  await oa.sleep(1200);
  oa.mark('analytics');
  await oa.point(op.getByText('Quyết định mỗi ngày').first());
  await oa.sleep(1400);
  await oa.scroll(520, 1400);
  await oa.sleep(1800);
  oa.mark('analytics_end');
  await oa.nav('Sức khỏe hệ thống');
  await op.getByText('Tài nguyên máy chủ').first().waitFor({ timeout: 20_000 }).catch(() => {});
  await oa.sleep(1200);
  oa.mark('system');
  await oa.point(op.getByText('Tài nguyên máy chủ').first());
  await oa.sleep(1400);
  await oa.scroll(420, 1200);
  await oa.sleep(2200);
  oa.mark('system_end');
  await oa.save();
}

fs.writeFileSync(path.join(OUTDIR, 'clips.json'), JSON.stringify({ clips, recordedAt: new Date().toISOString() }));
await b.close();
console.log('DONE', clips.join(','));
