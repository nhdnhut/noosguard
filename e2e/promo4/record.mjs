/* Records the raw material for the NoosGuard launch film (promo4) on the live
   addresses, with the JURY accounts, pages zoomed out (~68%) so whole screens
   show. Same capture model as promo3: CDP screencast frames + logged cursor
   curves, clicks and keys; compose.mjs draws the cursor, camera and sound.

   Story by persona: individual (Amazoo shopper + NoosID passkey + PayPal),
   small seller (merch store + its admin), business (dashboard: decisions, Lab
   attack, network, map, models), AI (assistant analyses, then acts on Agree),
   operations team (platform admin).

   Usage: OUTDIR=dir JURY_PW=… PP_USER=… PP_PW=… CHROME=<chromium> [ONLY=a,b] node e2e/promo4/record.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DASH = 'https://dash.noosguard.workers.dev';
const ADMIN = 'https://admin.noosguard.workers.dev';
const SHOP = 'https://amazoo.noosguard.workers.dev';
const MERCH = 'https://merch.noosguard.workers.dev';
const { JURY_PW, PP_USER, PP_PW, CHROME, OUTDIR } = process.env;
const ID = 'https://id.noosguard.workers.dev';
// FILM_LANG=en records the whole product in English (UI language preset per site).
const FL = process.env.FILM_LANG === 'en' ? 'en' : 'vi';
const T = (vi, en) => (FL === 'en' ? en : vi);
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);

const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
const now = () => Date.now() / 1000;
const rnd = (a, c) => a + Math.random() * (c - a);
const clips = [];
const shared = {};

async function clip(name, { width = 1920, height = 1080, scale = 1, mobile = false } = {}) {
  const dir = path.join(OUTDIR, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, locale: T('vi-VN', 'en-US') });
  await ctx.addInitScript((l) => {
    try {
      localStorage.setItem('ng_locale', l);
      localStorage.setItem('nf_lang', l);
    } catch {
      /* storage blocked */
    }
  }, FL);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const log = { name, viewport: { width, height, scale, mobile }, frames: [], moves: [], clicks: [], keys: [], marks: {}, focus: [] };
  let n = 0;
  let lastFrame = now();
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const f = `${String(n++).padStart(6, '0')}.jpg`;
    fs.writeFileSync(path.join(dir, f), Buffer.from(data, 'base64'));
    log.frames.push({ t: metadata.timestamp, f });
    lastFrame = Math.max(lastFrame, metadata.timestamp);
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  // The screencast sometimes stops sending frames for seconds (it did while typing the
  // webhook URL, so the film showed an empty field). A watchdog fills any gap with a
  // real screenshot, and typing snaps after each key.
  let snapping = false;
  async function snap() {
    if (snapping) return;
    snapping = true;
    try {
      const t = now();
      const shot = cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      const { data } = await Promise.race([shot, new Promise((_, rej) => setTimeout(() => rej(new Error('snap timeout')), 1200))]);
      const f = `${String(n++).padStart(6, '0')}.jpg`;
      fs.writeFileSync(path.join(dir, f), Buffer.from(data, 'base64'));
      log.frames.push({ t, f, snap: 1 });
      lastFrame = Math.max(lastFrame, t);
    } catch {
      /* page navigating */
    } finally {
      snapping = false;
    }
  }
  // Only while this clip is being worked (a key, click or move in the last 1.5 s).
  const lastAct = () => Math.max(log.keys.at(-1)?.t ?? 0, log.clicks.at(-1)?.t ?? 0, log.moves.at(-1)?.t1 ?? 0, actAt);
  let actAt = 0;
  const watchdog = setInterval(() => {
    if (now() - lastFrame > 0.2 && now() - lastAct() < 1.5) snap();
  }, 100);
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
    /** Where the viewer should look: the camera leans in and a spotlight frames it. */
    async focus(label, locator, hold = 2.6) {
      await locator.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(250);
      const box = await locator.boundingBox().catch(() => null);
      if (box && box.width > 4 && box.height > 4) log.focus.push({ t: now(), label, x: box.x, y: box.y, w: box.width, h: box.height, hold });
    },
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
      actAt = now();
      let p = await h.point(locator, opts);
      if (!p) return locator.click();
      // The page may still shift (late data above the target): re-aim until the pointer is on it.
      for (let k = 0; k < 4; k++) {
        await page.waitForTimeout(160);
        const bb = await locator.boundingBox().catch(() => null);
        if (!bb || (p.x >= bb.x + 2 && p.x <= bb.x + bb.width - 2 && p.y >= bb.y + 2 && p.y <= bb.y + bb.height - 2)) break;
        p = await h.point(locator, opts);
        if (!p) return locator.click();
      }
      await page.waitForTimeout(rnd(90, 170));
      log.clicks.push({ t: now(), x: p.x, y: p.y });
      await page.mouse.down();
      await page.waitForTimeout(rnd(60, 95));
      await page.mouse.up();
    },
    async type(locator, text, speed = 1) {
      await h.click(locator);
      await page.waitForTimeout(120);
      // A pre-filled field (saved address…) is cleared first, visibly, so text is never appended.
      if (((await locator.inputValue({ timeout: 1000 }).catch(() => '')) || '').length) {
        await page.keyboard.press('ControlOrMeta+A');
        await page.waitForTimeout(140);
        await page.keyboard.press('Backspace');
        await page.waitForTimeout(220);
      }
      const isFocused = await locator.evaluate((el) => el === document.activeElement || el.contains(document.activeElement)).catch(() => true);
      if (!isFocused) throw new Error(`click did not focus the field for "${text.slice(0, 30)}"`);
      for (const ch of text) {
        log.keys.push({ t: now(), kind: 'key' });
        await page.keyboard.type(ch);
        await page.waitForTimeout((ch === ' ' ? rnd(120, 220) : rnd(55, 125)) / speed);
        if (now() - lastFrame > 0.07) await snap();
      }
      await page.waitForTimeout(150);
      await snap();
      // Never film a wrong or missing entry: the field must hold what was typed.
      const norm = (v) => String(v).replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
      const v = await locator.inputValue({ timeout: 1500 }).catch(() => null);
      if (v !== null && norm(v) !== norm(text)) throw new Error(`typed "${text}" but the field shows "${v}"`);
    },
    async paste(locator, text) {
      await h.click(locator);
      await page.waitForTimeout(220);
      log.keys.push({ t: now(), kind: 'paste' });
      await page.keyboard.insertText(text);
      await page.waitForTimeout(200);
      await snap();
      const v = await locator.inputValue({ timeout: 1500 }).catch(() => null);
      if (v !== null && v.trim() !== text.trim()) throw new Error(`pasted text missing in field (shows "${v.slice(0, 20)}…")`);
      await page.waitForTimeout(60);
    },
    async scroll(px, ms = 700) {
      actAt = now() + ms / 1000;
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
      clearInterval(watchdog);
      while (snapping) await new Promise((r) => setTimeout(r, 20));
      await cdp.send('Page.stopScreencast').catch(() => {});
      log.frames.sort((a, b) => a.t - b.t);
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
  await h.type(f.getByRole('textbox', { name: /(Expiration|Expiry|Ngày hết hạn|MM)/ }), '12 / 34', 1.3);
  await h.type(f.getByRole('textbox', { name: /^(CVC|Mã bảo mật|CVV|Security code)/ }), '123', 1.3);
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

/* ── helpers for this film ─────────────────────────────────────────────── */
async function dashLogin(h, base, user) {
  const p = h.page;
  await h.go(`${base}/login`);
  await h.type(p.locator('input[autocomplete=username]'), user, 1.6);
  await h.type(p.locator('input[type=password]'), JURY_PW, 2.2);
  await h.click(p.locator('button[type=submit]'));
  await p.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
  await h.settle();
  await h.ready();
}
async function setMode(h, mode) {
  const r = h.page.getByRole('radio', { name: mode, exact: true }).first();
  if ((await r.getAttribute('aria-checked').catch(() => null)) === 'true' || (await r.isChecked().catch(() => false))) return;
  await h.click(r);
  await h.settle();
  await h.ready();
}
/** PayPal sign-in + pay in whatever frame/page shows it (redirect, popup or in-page overlay). */
async function payPal(h) {
  const p = h.page;
  const ctx = h.ctx;
  let F = null;
  for (let i = 0; i < 90 && !F; i++) {
    await p.waitForTimeout(1000);
    for (const pg of ctx.pages()) for (const f of pg.frames()) if (await f.locator('#email').isVisible().catch(() => false)) { F = f; break; }
  }
  if (!F) {
    let i = 0;
    for (const pg of ctx.pages()) await pg.screenshot({ path: `${OUTDIR}/pp-nf-${i++}.png` }).catch(() => {});
    console.log('PP-NF pages', ctx.pages().map((x) => x.url().slice(0, 90)).join(' | '));
    throw new Error('PayPal sign-in not found');
  }
  h.mark('paypal');
  // In a popup window the recorded page only shows PayPal's overlay: act there directly.
  const here = F.page() === p;
  const typeIn = (loc, v, sp) => (here ? h.type(loc, v, sp) : loc.fill(v));
  const press = (loc) => (here ? h.click(loc) : loc.click());
  const cookies = F.locator('#acceptAllButton').or(F.getByRole('button', { name: /Có, tôi chấp nhận|Accept/ })).first();
  if (await cookies.isVisible().catch(() => false)) await press(cookies);
  await typeIn(F.locator('#email'), PP_USER, 2.4);
  for (let attempt = 0; attempt < 3; attempt++) {
    if (await cookies.isVisible().catch(() => false)) await press(cookies);
    if (await F.locator('#btnNext').isVisible().catch(() => false)) await press(F.locator('#btnNext'));
    if (await F.locator('#password').isVisible({ timeout: 6000 }).catch(() => false)) break;
    await F.locator('#password').waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
    if (await F.locator('#password').isVisible().catch(() => false)) break;
  }
  try {
    await F.locator('#password').waitFor({ state: 'visible', timeout: 15_000 });
  } catch (e) {
    await F.page().screenshot({ path: `${OUTDIR}/pp-debug.png` }).catch(() => {});
    console.log('PP-DEBUG', here, (await F.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 600));
    throw e;
  }
  await typeIn(F.locator('#password'), PP_PW, 2.2);
  await press(F.locator('#btnLogin'));
  let pay = null;
  for (let i = 0; i < 60 && !pay; i++) {
    await p.waitForTimeout(1000);
    for (const pg of ctx.pages()) for (const f of pg.frames()) {
      const c = f.locator('[data-testid="submit-button-initial"], #payment-submit-btn').first();
      if (await c.isVisible().catch(() => false)) { pay = c; break; }
    }
  }
  if (!pay) {
    for (const pg of ctx.pages()) for (const f of pg.frames()) {
      const btns = await f.locator('button:visible').allInnerTexts().catch(() => []);
      if (btns.length) console.log('PP-BTNS', f.url().slice(0, 80), JSON.stringify(btns.slice(0, 12)));
    }
    await p.screenshot({ path: `${OUTDIR}/pp-debug.png` }).catch(() => {});
    throw new Error('PayPal pay button not found');
  }
  await h.sleep(1400);
  h.mark('paypal_review');
  if (pay.page() === p) await h.click(pay);
  else await pay.click();
}
async function askAssistant(h, question, prefix, { waitCard = false } = {}) {
  const p = h.page;
  const input = p.locator('#ng-assistant-input');
  if (!(await input.isVisible().catch(() => false))) {
    await h.click(p.getByRole('button', { name: T('Trợ lý AI', 'AI assistant'), exact: true }));
    await input.waitFor({ timeout: 15_000 });
    await h.sleep(700);
  }
  h.mark(`${prefix}_open`);
  await h.type(input, question, 1.7);
  await h.sleep(300);
  h.log.keys.push({ t: now(), kind: 'key' });
  await p.keyboard.press('Enter');
  h.mark(`${prefix}_ask`);
  await p.getByRole('button', { name: T('Dừng', 'Stop') }).waitFor({ timeout: 15_000 });
  await p.getByRole('button', { name: T('Gửi', 'Send') }).waitFor({ timeout: 240_000 });
  h.mark(`${prefix}_done`);
  if (waitCard) return;
  const pane = p.locator('section[role=dialog] .overflow-y-auto').first();
  await pane.evaluate((el) => el.scrollTo({ top: 0 })).catch(() => {});
  await h.point(pane);
  await h.sleep(700);
  h.mark(`${prefix}_read`);
  for (let i = 0; i < 6; i++) {
    await h.scroll(200, 900);
    await h.sleep(600);
  }
  h.mark(`${prefix}_end`);
}

/* ── 1 · An individual: Amazoo shopper + NoosID passkey + PayPal ───────── */
if (want('ind')) {
  const shop = await clip('shop');
  const sp = shop.page;
  await shop.go(SHOP + '/login');
  await shop.ready();
  shop.mark('login');
  await shop.type(sp.getByLabel('Email or user name'), 'momotech-user-amazoo', 1.6);
  await shop.type(sp.getByLabel('Password', { exact: true }), JURY_PW, 2.2);
  await shop.click(sp.getByRole('button', { name: 'Sign In', exact: true }));
  await sp.waitForURL((u) => !/\/login/.test(u.toString()), { timeout: 30_000 });
  await shop.settle();
  await shop.go(SHOP + '/account/security');
  await shop.sleep(600);
  shop.mark('security');
  let linkUrl = null;
  const linkBtn = sp.getByRole('button', { name: 'Link NoosID' });
  if (await linkBtn.count()) {
    await shop.click(linkBtn);
    await sp.getByAltText('QR code to link NoosID').waitFor();
    await shop.sleep(1500);
    linkUrl = await sp.getByRole('link', { name: 'Open NoosID' }).getAttribute('href');
  }
  shop.mark('qr');

  const phone = await clip('phone', { width: 390, height: 844, scale: 2.4, mobile: true });
  const pp = phone.page;
  await passkeys(phone.ctx, pp);
  await phone.go(ID + '/');
  await phone.sleep(900);
  phone.mark('welcome');
  await phone.click(pp.getByRole('button', { name: T('Đăng nhập dành cho giám khảo', 'Jury sign-in') }));
  await phone.type(pp.getByLabel(T('Tên đăng nhập', 'User name')), 'momotech-admin-noosid', 1.5);
  await phone.type(pp.locator('input[type=password]'), JURY_PW, 2);
  await phone.click(pp.getByRole('button', { name: T('Đăng nhập', 'Sign in'), exact: true }));
  await phone.settle();
  await phone.sleep(800);
  phone.mark('in');
  await phone.click(pp.getByRole('link', { name: T('Passkey', 'Passkeys'), exact: true }).first());
  await phone.settle();
  await pp.getByLabel(T('Tên cho passkey mới', 'Name for the new passkey')).waitFor({ timeout: 20_000 });
  await phone.sleep(700);
  await phone.type(pp.getByLabel(T('Tên cho passkey mới', 'Name for the new passkey')), T('Điện thoại giám khảo', 'Jury phone'), 1.5);
  await phone.click(pp.getByRole('button', { name: T('Thêm passkey hoặc khóa bảo mật', 'Add a passkey or security key') }));
  await phone.sleep(2000);
  phone.mark('passkey');
  if (linkUrl) {
    await phone.go(linkUrl);
    await phone.sleep(900);
    phone.mark('link');
    await phone.click(pp.getByRole('button', { name: T(/^Liên kết /, /^Link /) }));
    await pp.getByText(T(/Đã liên kết/, /Linked\. Future payments/)).waitFor({ timeout: 20_000 });
    await phone.sleep(1200);
    phone.mark('linked');
  }

  await shop.go(SHOP + '/products/sony-wh1000xm6-anc-headphones');
  await shop.sleep(700);
  shop.mark('product');
  await shop.click(sp.getByRole('button', { name: 'Add to Cart', exact: true }).first());
  await shop.sleep(800);
  await shop.go(SHOP + '/checkout');
  await shop.click(sp.getByRole('button', { name: /Continue to Delivery Address/i }));
  const addr = sp.getByPlaceholder('123 Le Loi Boulevard, Apt 4B');
  if (await addr.count()) await shop.type(addr, T('68 Nguyễn Huệ, Quận 1', '68 Nguyen Hue, District 1'), 1.8);
  await shop.click(sp.getByRole('button', { name: /Continue to Delivery Method/i }));
  await shop.click(sp.getByRole('button', { name: /Continue to Payment Method/i }));
  await shop.click(sp.locator('label', { has: sp.locator('input[name="paymentMethod"][value="STRIPE"]') }).first());
  await shop.click(sp.getByRole('button', { name: /Review Your Order/i }));
  await shop.sleep(400);
  await shop.click(sp.getByRole('button', { name: /Place Order/i }));
  await sp.waitForURL(/\/checkout\/stripe\//, { timeout: 30_000 });
  await shop.settle();
  shop.mark('pay');
  await shop.click(sp.getByRole('button', { name: /Confirm and pay/i }));
  const waiting = sp.getByText(/in NoosID$/).first();
  const replace = sp.getByRole('button', { name: 'Replace device' });
  const held = sp.getByText('Your order is being reviewed.');
  await waiting.or(replace).or(held).first().waitFor({ timeout: 40_000 }).catch(() => {});
  if (await replace.isVisible().catch(() => false)) {
    await shop.sleep(900);
    await shop.click(replace);
    await waiting.or(held).first().waitFor({ timeout: 40_000 }).catch(() => {});
  }
  if (await waiting.isVisible().catch(() => false)) {
    shop.mark('waiting');
    const approveUrl = await sp.getByRole('link', { name: 'Open on this device' }).getAttribute('href');
    await shop.sleep(1000);
    await phone.go(approveUrl);
    const approve = pp.getByRole('button', { name: T(/Duyệt bằng passkey/, /Approve with passkey/) });
    await approve.waitFor({ timeout: 30_000 });
    await phone.settle();
    phone.mark('request');
    await phone.sleep(2000);
    await phone.click(pp.getByText(T(/Chính xác nội dung passkey của bạn ký/, /Exactly what your passkey signs/))).catch(() => {});
    await phone.sleep(1600);
    await phone.click(approve);
    await pp.getByText(T(/Đã duyệt/, /^Approved/)).first().waitFor({ timeout: 30_000 });
    phone.mark('approved');
    await phone.sleep(1800);
    await stripeCard(shop, 'Giam Khao');
    await sp.waitForURL(/\/checkout\/success/, { timeout: 90_000 });
    await shop.settle();
    await shop.sleep(600);
    shop.mark('paid');
    await shop.focus('paid', sp.getByText('PAID').first(), 2.6);
    await shop.sleep(2600);
  } else {
    shop.mark('held');
    await shop.sleep(2600);
  }
  await phone.save();
  await shop.save();
}

/* ── 2 · A small seller: a guest buys merch with PayPal; the shop's admin ── */
if (want('merch')) {
  const buy = await clip('buyer');
  const yp = buy.page;
  await buy.go(MERCH + '/');
  await buy.sleep(700);
  buy.mark('home');
  await buy.scroll(560, 900);
  await buy.sleep(400);
  await buy.click(yp.locator('a.tile').first());
  await buy.settle();
  await buy.sleep(500);
  const L = yp.getByRole('button', { name: 'L', exact: true });
  if (await L.count()) await buy.click(L);
  await buy.click(yp.getByRole('button', { name: T(/Thêm vào giỏ/, /Add to cart/) }));
  await buy.sleep(600);
  await buy.go(MERCH + '/checkout');
  buy.mark('checkout');
  await buy.type(yp.getByLabel(/^Email/), `promo.${Date.now()}@example.com`, 2.6);
  await buy.type(yp.getByLabel(T('Họ tên', 'Full name')), T('Khánh Vy', 'Khanh Vy'), 1.5);
  await buy.type(yp.getByLabel(T('Địa chỉ', 'Address')), T('12 Lê Lợi, Hải Châu', '12 Le Loi, Hai Chau'), 1.8);
  await buy.type(yp.getByLabel(T(/Thành phố/, /City/)), T('Đà Nẵng', 'Da Nang'), 1.5);
  await buy.click(yp.getByRole('button', { name: T(/Kiểm tra an toàn/, /Safety check/) }));
  await yp.waitForURL(/\/orders\//, { timeout: 30_000 });
  await yp.getByText(T(/Đã qua kiểm tra an toàn/, /Safety check passed/)).first().waitFor({ timeout: 40_000 });
  await buy.sleep(1200);
  buy.mark('checked');
  await buy.focus('checked', yp.getByText(T(/Đã qua kiểm tra an toàn/, /Safety check passed/)).first(), 2.4);
  const ppBtn = yp.frameLocator('iframe[title*="PayPal" i]').first().locator('[data-funding-source="paypal"]').first();
  await ppBtn.waitFor({ timeout: 30_000 });
  await buy.click(ppBtn);
  await payPal(buy);
  await yp.getByText(T(/Đã thanh toán|ĐÃ THANH TOÁN/i, /^Paid/i)).first().waitFor({ timeout: 90_000 });
  await buy.sleep(900);
  buy.mark('paid');
  await buy.focus('paid', yp.getByText(T(/Đã thanh toán|ĐÃ THANH TOÁN/i, /^Paid/i)).first(), 2.4);
  await buy.sleep(2400);
  await buy.save();

  const ma = await clip('madmin');
  const mp = ma.page;
  await ma.go(MERCH + '/admin');
  await ma.sleep(600);
  ma.mark('login');
  await ma.type(mp.getByLabel(T(/Tên đăng nhập/, /User name/)), 'momotech-admin-merch', 1.6);
  await ma.type(mp.locator('#pw'), JURY_PW, 2.2);
  await mp.keyboard.press('Enter');
  ma.log.keys.push({ t: now(), kind: 'key' });
  await mp.getByRole('link', { name: 'NoosGuard' }).waitFor({ timeout: 20_000 });
  await ma.settle();
  await ma.sleep(1200);
  ma.mark('orders');
  await ma.point(mp.getByText(/PayPal/).first()).catch(() => {});
  await ma.sleep(1600);
  const first = mp.locator('a[href*="/admin/orders/"], tbody tr').first();
  if (await first.count()) {
    await ma.click(first);
    await ma.settle();
    await ma.sleep(900);
    ma.mark('order');
    await ma.scroll(420, 900);
    await ma.sleep(2200);
  }
  ma.mark('end');
  await ma.save();
}

/* ── 0 · A business deploys NoosGuard: new business → site → keys → webhook →
   a real API call → the shop pastes its keys → first protected order ─── */
if (want('deploy')) {
  const dep = await clip('dep');
  const dp = dep.page;
  await dashLogin(dep, DASH + '/admin', 'momotech-admin-dash');
  await dep.go(DASH + '/admin/onboarding?new=1');
  await dp.getByLabel(T('Tên doanh nghiệp', 'Business name')).waitFor({ timeout: 20_000 });
  await dep.sleep(700);
  dep.mark('new');
  await dep.type(dp.getByLabel(T('Tên doanh nghiệp', 'Business name')), 'Lumen Studio', 1.5);
  await dep.type(dp.getByLabel(T('Website (không bắt buộc)', 'Website (optional)')), 'merch.noosguard.workers.dev', 2.2);
  await dep.type(dp.getByLabel(T('Ngành hàng (không bắt buộc)', 'Industry (optional)')), T('Thời trang', 'Fashion'), 1.5);
  await dep.click(dp.getByRole('button', { name: T('Tiếp tục', 'Continue') }).first());
  await dp.getByPlaceholder('shop.example.vn').waitFor({ timeout: 20_000 });
  await dep.settle();
  dep.mark('site');
  await dep.type(dp.getByPlaceholder('shop.example.vn'), 'merch.noosguard.workers.dev', 2.2);
  await dep.type(dp.getByLabel(T('Tên site', 'Site name')), 'Lumen Studio Store', 1.6);
  await dep.click(dp.getByRole('button', { name: T('Thêm site', 'Add site') }));
  await dp.getByRole('button', { name: T('Tạo khóa bí mật test', 'Create test secret key') }).waitFor({ timeout: 20_000 });
  await dep.sleep(600);
  await dep.click(dp.getByRole('button', { name: T('Tạo khóa bí mật test', 'Create test secret key') }));
  await dp.getByText(/^ngk_test_/).first().waitFor({ timeout: 20_000 });
  await dep.sleep(900);
  dep.mark('key');
  await dep.focus('key', dp.getByText(/^ngk_test_/).first(), 2.6);
  const secret = (await dp.getByText(/^ngk_test_/).first().innerText()).trim();
  const pk = (await dp.getByText(/^ngp_/).first().innerText()).trim();
  await dep.sleep(1400);
  await dep.nav(T('API & webhook', 'API & webhooks'));
  dep.mark('webhook');
  await dep.type(dp.getByLabel(T('Địa chỉ nhận webhook', 'Webhook endpoint')), `${MERCH}/api/noosguard/webhook`, 2.6);
  await dep.click(dp.getByRole('button', { name: T('Lưu', 'Save') }).first());
  await dep.sleep(900);
  await dep.click(dp.getByRole('button', { name: T('Xoay vòng khóa ký', 'Rotate signing secret') }));
  await dp.getByText(/^whsec_/).first().waitFor({ timeout: 20_000 });
  const whsec = (await dp.getByText(/^whsec_/).first().innerText()).trim();
  await dep.sleep(1300);
  dep.mark('webhook_done');
  await dep.focus('whsec', dp.getByText(/^whsec_/).first(), 2.2);
  await setMode(dep, 'Test');
  await dep.nav(T('Nhà phát triển', 'Developers'));
  await dep.click(dp.getByRole('button', { name: T('Gọi thử API', 'API explorer') }).or(dp.getByRole('tab', { name: T('Gọi thử API', 'API explorer') })).first());
  await dep.settle();
  await dep.sleep(900);
  dep.mark('explorer');
  await dep.click(dp.getByRole('button', { name: T('Gửi request', 'Send request') }));
  await dp.getByText(/HTTP 2\d\d|"sessionId"|"id"/).first().waitFor({ timeout: 30_000 }).catch(() => {});
  await dep.sleep(2200);
  dep.mark('explorer_done');
  await dep.focus('response', dp.locator('pre').filter({ hasText: '"session"' }).first(), 3.0);

  // The shop owner pastes the three keys into the store admin.
  const ma = await clip('mcon');
  const mp = ma.page;
  await ma.go(MERCH + '/admin');
  await ma.type(mp.getByLabel(T(/Tên đăng nhập/, /User name/)), 'momotech-admin-merch', 1.6);
  await ma.type(mp.locator('#pw'), JURY_PW, 2.2);
  await mp.keyboard.press('Enter');
  ma.log.keys.push({ t: now(), kind: 'key' });
  await mp.getByRole('link', { name: 'NoosGuard' }).waitFor({ timeout: 20_000 });
  await ma.sleep(500);
  await ma.click(mp.getByRole('link', { name: 'NoosGuard' }));
  await mp.locator('input[name=apiKey]').waitFor();
  await ma.sleep(600);
  ma.mark('ngc');
  await ma.scroll(560, 800);
  await ma.paste(mp.locator('input[name=apiKey]'), secret);
  await ma.paste(mp.locator('input[name=publishableKey]'), pk);
  await ma.paste(mp.locator('input[name=webhookSecret]'), whsec);
  await ma.sleep(300);
  await ma.click(mp.getByRole('button', { name: T(/Kiểm tra & kết nối/, /Test & connect|Check & connect|connect/i) }).first());
  await mp.getByText(T(/Đã kết nối\. Từ đơn tiếp theo/, /Connected\./)).first().waitFor({ timeout: 30_000 });
  await mp.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await ma.sleep(900);
  ma.mark('connected');
  await ma.focus('connected', mp.getByText(T(/Đã kết nối\. Từ đơn tiếp theo/, /Connected\./)).first(), 2.6);
  await ma.sleep(1800);

  // A customer buys; the order is checked by the new business, paid with PayPal.
  const buy = await clip('buyer');
  const yp = buy.page;
  await buy.go(MERCH + '/');
  await buy.sleep(600);
  buy.mark('home');
  await buy.scroll(560, 900);
  await buy.click(yp.locator('a.tile').first());
  await buy.settle();
  await buy.sleep(400);
  const L = yp.getByRole('button', { name: 'L', exact: true });
  if (await L.count()) await buy.click(L);
  await buy.click(yp.getByRole('button', { name: T(/Thêm vào giỏ/, /Add to cart/) }));
  await yp.waitForTimeout(1200);
  await buy.go(MERCH + '/checkout');
  await yp.getByLabel(/^Email/).waitFor({ timeout: 20_000 });
  // Never film an empty cart: wait until the order summary shows the item.
  await yp.getByText(/\$\d+\.\d\d/).first().waitFor({ timeout: 20_000 });
  await buy.settle();
  await buy.sleep(500);
  buy.mark('checkout');
  await buy.type(yp.getByLabel(/^Email/), `promo.${Date.now()}@example.com`, 2.6);
  await buy.type(yp.getByLabel(T('Họ tên', 'Full name')), T('Khánh Vy', 'Khanh Vy'), 1.5);
  await buy.type(yp.getByLabel(T('Địa chỉ', 'Address')), T('12 Lê Lợi, Hải Châu', '12 Le Loi, Hai Chau'), 1.8);
  await buy.type(yp.getByLabel(T(/Thành phố/, /City/)), T('Đà Nẵng', 'Da Nang'), 1.5);
  await buy.click(yp.getByRole('button', { name: T(/Kiểm tra an toàn/, /Safety check/) }));
  await yp.waitForURL(/\/orders\//, { timeout: 30_000 });
  await yp.getByText(T(/Đã qua kiểm tra an toàn/, /Safety check passed/)).first().waitFor({ timeout: 40_000 });
  await buy.sleep(1200);
  buy.mark('checked');
  const ppBtn = yp.frameLocator('iframe[title*="PayPal" i]').first().locator('[data-funding-source="paypal"]').first();
  await ppBtn.waitFor({ timeout: 30_000 });
  await buy.click(ppBtn);
  await payPal(buy);
  await yp.getByText(T(/Đã thanh toán|ĐÃ THANH TOÁN/i, /^Paid/i)).first().waitFor({ timeout: 90_000 });
  await buy.sleep(900);
  buy.mark('paid');
  await buy.sleep(2400);
  await buy.save();

  // Back in the new business: the integration check and the first protected order.
  await dep.nav(T('Trung tâm tích hợp', 'Integration center'));
  await dep.sleep(600);
  await dep.click(dp.getByRole('button', { name: T('Chạy kiểm tra', 'Run check') }).first()).catch(() => {});
  await dep.sleep(3500);
  dep.mark('check');
  await dep.scroll(500, 900);
  await dep.sleep(1800);
  await dep.nav(T('Giao dịch', 'Transactions'));
  await dep.sleep(900);
  dep.mark('tx');
  await dep.sleep(1200);
  await dep.click(dp.locator('a[href*="/admin/sessions/"]').first());
  await dep.settle();
  await dep.ready();
  dep.mark('decision');
  await dep.focus('decision', dp.getByText(T('Quyết định được đưa ra thế nào', 'How the decision was made'), { exact: false }).first(), 2.6);
  await dep.sleep(2600);
  dep.mark('end');
  await dep.save();

  // The store goes back to its own NoosGuard account (the film's business is temporary).
  await mp.evaluate(() => fetch('/api/admin/noosguard', { method: 'DELETE', credentials: 'same-origin' }));
  await ma.save();
}

/* ── 3 · A business: the dashboard, an attack, the network, the map ────── */
if (want('biz')) {
  const biz = await clip('biz');
  const bp = biz.page;
  await dashLogin(biz, DASH + '/admin', 'momotech-admin-dash');
  await setMode(biz, 'Live');
  await biz.sleep(800);
  biz.mark('home');
  await biz.sleep(2400);
  await biz.nav(T('Giao dịch', 'Transactions'));
  await biz.sleep(900);
  biz.mark('tx');
  await biz.sleep(1400);
  await biz.click(bp.locator('a[href*="/admin/sessions/"]').first());
  await biz.settle();
  await biz.ready();
  biz.mark('decision');
  await biz.focus('decision', bp.getByText(T('Quyết định được đưa ra thế nào', 'How the decision was made'), { exact: false }).first(), 2.6);
  await biz.sleep(2200);
  await biz.scroll(520, 900);
  await biz.sleep(1800);
  await setMode(biz, 'Test');
  await biz.nav('Sandbox Lab');
  const card = bp.locator('li', { hasText: 'Auto card checker' }).first();
  await card.scrollIntoViewIfNeeded();
  await biz.sleep(600);
  biz.mark('lab_start');
  await biz.click(card.getByRole('button', { name: T(/Chạy/, /^Run$/) }));
  const panel = bp.getByText(T(/^Lượt chạy [0-9A-F]{6} ·/, /^Run [0-9A-F]{6} ·/)).first();
  await panel.waitFor({ timeout: 20_000 });
  await panel.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }));
  for (let i = 0; i < 150; i++) {
    await biz.sleep(1000);
    if (!(await bp.getByRole('button', { name: T(/^Dừng$/, /^Stop$/) }).count().catch(() => 0)) && i > 3) break;
  }
  biz.mark('lab_end');
  await biz.focus('lab', bp.getByText(T(/^Lượt chạy [0-9A-F]{6} ·/, /^Run [0-9A-F]{6} ·/)).first(), 2.6);
  await biz.sleep(1200);
  const respond = bp.getByRole('button', { name: T(/Chặn thiết bị kẻ tấn công/, /Block attacker devices/) }).first();
  if (await respond.count()) {
    await biz.click(respond);
    await biz.sleep(1600);
  }
  biz.mark('lab_respond');
  await biz.sleep(1000);
  await biz.nav(T('Mạng lưới giao dịch', 'Transaction network'));
  await bp.locator('svg circle, canvas').first().waitFor({ timeout: 20_000 }).catch(() => {});
  await biz.sleep(1600);
  biz.mark('network');
  const ring = bp.getByRole('button', { name: T(/^#\d+ · \d+ khách/, /^#\d+ · \d+ customers/) }).first();
  await biz.click(ring);
  await biz.sleep(1200);
  const ana = bp.getByText(T('PHÂN TÍCH CỦA NOOSAI', 'NoosAI analysis'), { exact: false }).first();
  await ana.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' })).catch(() => {});
  await biz.sleep(1000);
  biz.mark('ring');
  await biz.focus('ring', bp.getByText(T('PHÂN TÍCH CỦA NOOSAI', 'NoosAI analysis'), { exact: false }).first(), 3.2);
  await biz.sleep(3400);
  await biz.nav(T('Bản đồ giao dịch', 'Transaction map'));
  await bp.locator('canvas').first().waitFor({ timeout: 30_000 }).catch(() => {});
  await biz.sleep(1500);
  biz.mark('map');
  await biz.sleep(2400);
  await biz.click(bp.getByRole('button', { name: T('Việt Nam', 'Vietnam'), exact: true }), { fast: true }).catch(() => {});
  await biz.sleep(4200);
  biz.mark('map_end');
  await biz.nav(T('Mô hình & huấn luyện', 'Models & training'));
  biz.mark('models');
  await biz.sleep(2600);
  await biz.nav(T('Trung tâm tích hợp', 'Integration center'));
  biz.mark('integrate');
  await biz.sleep(2600);
  biz.mark('end');
  await biz.save();
}

/* ── 4 · AI: the assistant analyses, then acts when the owner agrees ──── */
if (want('assist')) {
  const as = await clip('assist');
  const ap = as.page;
  await dashLogin(as, DASH + '/admin', 'momotech-admin-dash');
  await setMode(as, 'Test');
  await as.nav(T('Giao dịch', 'Transactions'));
  await as.sleep(800);
  await askAssistant(as, T('Phân tích quá trình xử lý và hành vi của đơn bị giữ gần nhất. Có đáng ngờ không?', 'Analyse the processing path and behaviour of the latest held payment. Is it suspicious?'), 'a');
  await as.type(ap.locator('#ng-assistant-input'), T('Mở hồ sơ gian lận cho đơn này và giao cho tôi.', 'Open a fraud case for this payment and assign it to me.'), 1.7);
  await as.sleep(300);
  as.log.keys.push({ t: now(), kind: 'key' });
  await ap.keyboard.press('Enter');
  as.mark('g_ask');
  const proposal = ap.getByRole('group', { name: T('Đề xuất thao tác', 'Proposed action') }).last();
  await proposal.waitFor({ timeout: 240_000 });
  await ap.getByRole('button', { name: T('Gửi', 'Send') }).waitFor({ timeout: 240_000 });
  await proposal.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await as.sleep(700);
  as.mark('g_card');
  await as.focus('card', proposal, 2.8);
  await as.point(proposal.locator('p').nth(1));
  await as.sleep(2000);
  await as.click(proposal.getByRole('button', { name: T('Đồng ý', 'Agree') }));
  await proposal.getByText(T('Đã thực hiện', 'Done')).waitFor({ timeout: 30_000 });
  await as.sleep(800);
  as.mark('g_done');
  await as.focus('done', proposal, 2.2);
  await as.sleep(1200);
  await as.click(proposal.getByRole('link', { name: T('Mở trang', 'Open page') }));
  await as.settle();
  await as.ready();
  await as.sleep(500);
  as.mark('g_case');
  const assigned = ap.getByText(/momotech-admin-dash/).first();
  if (await assigned.count()) await as.point(assigned);
  await as.sleep(2600);
  as.mark('g_end');
  await as.save();
}

/* ── 5 · The operations team: platform admin and its assistant ─────────── */
if (want('ops')) {
  const ops = await clip('ops');
  const op = ops.page;
  await dashLogin(ops, ADMIN + '/ops', 'momotech-admin-site');
  await ops.sleep(800);
  ops.mark('overview');
  await ops.sleep(2400);
  await askAssistant(ops, T('Hôm nay nền tảng có gì cần chú ý?', 'What needs attention on the platform today?'), 'o');
  await ops.click(op.locator('section[role=dialog]').getByRole('button', { name: T('Đóng', 'Close') }));
  await ops.sleep(400);
  await ops.nav(T('Tài khoản', 'Accounts'));
  ops.mark('accounts');
  await ops.sleep(2200);
  await ops.nav(T('Cài đặt nền tảng', 'Platform settings'));
  const prov = op.getByText(T('Nhà cung cấp AI', 'AI providers'), { exact: true }).first();
  await prov.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' })).catch(() => {});
  await op.getByText(T(/Còn .* token/, /tokens left/)).first().waitFor({ timeout: 30_000 }).catch(() => {});
  await ops.sleep(1000);
  ops.mark('quota');
  await ops.focus('quota', op.getByText(T(/Còn .* token/, /tokens left/)).first(), 2.4);
  await ops.point(op.getByText(T(/Còn .* token/, /tokens left/)).first()).catch(() => {});
  await ops.sleep(2000);
  await ops.nav(T('Thống kê', 'Analytics'));
  await op.getByText(T('Quyết định mỗi ngày', 'Decisions per day')).first().waitFor({ timeout: 20_000 }).catch(() => {});
  await ops.sleep(900);
  ops.mark('analytics');
  await ops.sleep(2000);
  await ops.nav(T('Sức khỏe hệ thống', 'System health'));
  await op.getByText(T('Tài nguyên máy chủ', 'Server resources')).first().waitFor({ timeout: 20_000 }).catch(() => {});
  await ops.sleep(900);
  ops.mark('system');
  await ops.sleep(2000);
  await ops.nav(T('Kiểm thử E2E', 'E2E tests'));
  ops.mark('tests');
  await ops.sleep(2000);
  await ops.nav(T('Nhật ký kiểm toán', 'Audit log'));
  ops.mark('audit');
  await ops.sleep(2600);
  ops.mark('end');
  await ops.save();
}

fs.writeFileSync(path.join(OUTDIR, 'clips.json'), JSON.stringify({ clips, recordedAt: new Date().toISOString() }));
await b.close();
console.log('DONE', clips.join(','));
