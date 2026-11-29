/* Records the raw clips for the NoosGuard promo on the live addresses, one
   context per scene, plus marks.json with the moments to cut on. Compose them
   with e2e/compose-promo.py.
   Usage: OUTDIR=dir OWNER_PW=… STAFF_EMAIL=… STAFF_PW=… CHROME=<chromium> node e2e/record-promo.mjs */
import fs from 'node:fs';
import { chromium } from 'playwright';

const DASH = 'https://dash.noosguard.workers.dev';
const ADMIN = 'https://admin.noosguard.workers.dev';
const SHOP = 'https://amazoo.noosguard.workers.dev';
const { OWNER_PW, STAFF_EMAIL, STAFF_PW, CHROME, OUTDIR } = process.env;
const TENANT = '7310bc5f-744f-4bed-9f26-27e995d4eab6';

const b = await chromium.launch({ executablePath: CHROME, args: ['--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const want = (n) => !ONLY.length || ONLY.includes(n);
const marksFile = `${OUTDIR}/marks.json`;
const marks = ONLY.length && fs.existsSync(marksFile) ? JSON.parse(fs.readFileSync(marksFile, 'utf8')).marks : {};

const cursor = () => {
  if (window.top !== window) return;
  const boot = () => {
    if (document.getElementById('ngv-cur')) return;
    const cur = document.createElement('div');
    cur.id = 'ngv-cur';
    cur.style.cssText =
      'position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none;border-radius:50%;background:rgba(59,130,246,.35);border:2px solid #fff;box-shadow:0 0 0 1.5px rgba(10,20,40,.7),0 2px 10px rgba(0,0,0,.35);transition:transform .1s;left:-50px;top:-50px';
    document.documentElement.appendChild(cur);
    addEventListener('mousemove', (e) => {
      cur.style.left = e.clientX + 'px';
      cur.style.top = e.clientY + 'px';
    }, true);
    addEventListener('mousedown', () => (cur.style.transform = 'scale(.75)'), true);
    addEventListener('mouseup', () => (cur.style.transform = ''), true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
};

async function clip(name, { width = 1280, height = 720, scale = 1.5, mobile = false } = {}) {
  const ctx = await b.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'vi-VN',
    recordVideo: { dir: `${OUTDIR}/${name}`, size: { width: Math.round(width * scale), height: Math.round(height * scale) } },
  });
  await ctx.addInitScript(cursor);
  const page = await ctx.newPage();
  const t0 = Date.now();
  marks[name] = {};
  const h = {
    ctx,
    page,
    mark: (label) => {
      marks[name][label] = (Date.now() - t0) / 1000;
      console.log(`${name} ${label} ${marks[name][label].toFixed(1)}s`);
    },
    sleep: (ms) => page.waitForTimeout(ms),
    async settle() {
      await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
      await page.waitForTimeout(400);
    },
    async ready() {
      await page
        .waitForFunction(() => {
          const t = document.querySelector('main')?.innerText ?? '';
          return t.length > 200 && !/Đang tải/.test(t);
        }, null, { timeout: 15_000 })
        .catch(() => {});
      await page.waitForTimeout(300);
    },
    async go(url) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await h.settle();
    },
    async click(locator, pause = 250) {
      await locator.scrollIntoViewIfNeeded().catch(() => {});
      const box = await locator.boundingBox();
      if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
      await page.waitForTimeout(pause);
      await locator.click();
    },
    async scroll(px, steps = 14, wait = 40) {
      for (let i = 0; i < steps; i++) {
        await page.mouse.wheel(0, px / steps);
        await page.waitForTimeout(wait);
      }
    },
    async done() {
      const v = page.video();
      await ctx.close();
      marks[name].file = await v.path();
    },
  };
  return h;
}

async function webauthn(ctx, page) {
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

/* ── 1 · Shopper on Amazoo (desktop) + NoosID approval (phone) ─────────── */
if (want('shop')) {
const shop = await clip('shop');
const sp = shop.page;
const passkey = await webauthn(shop.ctx, sp);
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
// Link NoosID (cut from the final video).
await shop.go(SHOP + '/account/security');
await sp.getByRole('button', { name: 'Link NoosID' }).click();
await sp.getByAltText('QR code to link NoosID').waitFor();
const linkUrl = await sp.getByRole('link', { name: 'Open NoosID' }).getAttribute('href');
await shop.go(linkUrl);
await sp.getByRole('button', { name: /Tạo NoosID/i }).click();
await sp.getByLabel(/Họ tên/).fill(who.name);
await sp.getByRole('button', { name: /Tạo bằng passkey/i }).click();
await sp.getByRole('button', { name: /Tôi đã lưu mã/ }).click();
await sp.getByRole('button', { name: /^Liên kết / }).click();
await sp.getByText(/Đã liên kết/).waitFor();
// The part that is shown.
await shop.go(SHOP + '/');
shop.mark('home');
await shop.sleep(1800);
await shop.scroll(500, 10, 50);
await shop.sleep(800);
await shop.go(SHOP + '/products/sony-wh1000xm6-anc-headphones');
shop.mark('product');
await shop.sleep(1500);
await shop.click(sp.getByRole('button', { name: 'Add to Cart', exact: true }).first());
await shop.sleep(1000);
await shop.go(SHOP + '/checkout');
shop.mark('checkout');
await shop.click(sp.getByRole('button', { name: /Continue to Delivery Address/i }));
await sp.getByPlaceholder('123 Le Loi Boulevard, Apt 4B').fill('68 Nguyễn Huệ, Quận 1');
await shop.click(sp.getByRole('button', { name: /Continue to Delivery Method/i }));
await shop.click(sp.getByRole('button', { name: /Continue to Payment Method/i }));
await shop.click(sp.locator('input[name="paymentMethod"][value="STRIPE"]'));
await shop.click(sp.getByRole('button', { name: /Review Your Order/i }));
await shop.sleep(700);
await shop.click(sp.getByRole('button', { name: /Place Order/i }));
await sp.waitForURL(/\/checkout\/stripe\//, { timeout: 30_000 });
await shop.settle();
shop.mark('noosguard');
await shop.sleep(1500);
await shop.click(sp.getByRole('button', { name: /Confirm and pay/i }));
await sp.getByText(/in NoosID$/).first().waitFor({ timeout: 30_000 });
shop.mark('waiting_noosid');
const approveUrl = await sp.getByRole('link', { name: 'Open on this device' }).getAttribute('href');
await shop.sleep(1500);

// Phone: NoosID approves with the same passkey.
const phone = await clip('phone', { width: 390, height: 844, scale: 2, mobile: true });
const pp = phone.page;
const phoneKey = await webauthn(phone.ctx, pp);
await phoneKey.add(await passkey.credentials());
await phone.go(approveUrl);
const approve = pp.getByRole('button', { name: /Duyệt bằng passkey/ });
const signIn = pp.getByRole('button', { name: /Đăng nhập bằng passkey/i });
await approve.or(signIn).first().waitFor({ timeout: 30_000 });
if (await signIn.isVisible()) {
  phone.mark('signin');
  await phone.sleep(1200);
  await phone.click(signIn, 500);
  await approve.waitFor({ timeout: 30_000 });
}
await phone.settle();
phone.mark('request');
await phone.sleep(2500);
await pp.getByText(/Chính xác nội dung passkey của bạn ký/).click().catch(() => {});
await phone.sleep(2200);
await phone.click(approve, 700);
await pp.getByText(/Đã duyệt/).first().waitFor({ timeout: 30_000 });
phone.mark('approved');
await phone.sleep(2500);
await phone.done();

// Back on the desktop: Stripe takes the card.
await sp.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
await shop.settle();
shop.mark('stripe');
let cardFrame = null;
for (let i = 0; i < 60 && !cardFrame; i++) {
  for (const f of sp.frames()) if (await f.getByRole('textbox', { name: /^(Card number|Số thẻ)$/ }).count().catch(() => 0)) cardFrame = f;
  if (!cardFrame) {
    for (const f of sp.frames()) {
      const o = f.getByRole('button', { name: /^(Card|Thẻ)$/ });
      if (await o.count().catch(() => 0)) await o.first().click().catch(() => {});
    }
    await shop.sleep(400);
  }
}
const typeIn = async (loc, text, delay = 30) => {
  await shop.click(loc, 120);
  await loc.pressSequentially(text, { delay });
};
await typeIn(cardFrame.getByRole('textbox', { name: /^(Card number|Số thẻ)$/ }), '4242 4242 4242 4242');
await typeIn(cardFrame.getByRole('textbox', { name: /(Expiration|Ngày hết hạn)/ }), '12 / 34', 50);
await typeIn(cardFrame.getByRole('textbox', { name: /^(CVC|Mã bảo mật|CVV)/ }), '123', 50);
const holder = cardFrame.getByRole('textbox', { name: /(Cardholder name|Name on card|Tên chủ thẻ|Tên trên thẻ)/ });
if (await holder.count()) await typeIn(holder, who.name, 25);
for (const fr of sp.frames()) {
  const pay = fr.getByRole('button', { name: /^(Pay|Trả|Thanh toán)/ });
  if (await pay.count().catch(() => 0)) {
    await shop.click(pay.first(), 500);
    break;
  }
}
await sp.waitForURL(/\/checkout\/success/, { timeout: 90_000 });
await shop.settle();
shop.mark('paid');
await shop.sleep(3500);
await shop.done();
}

/* ── 2 · The merchant (live data) ──────────────────────────────────────── */
if (want('dash')) {
const dash = await clip('dash');
const dp = dash.page;
await dash.go(DASH + '/admin/login');
await dp.locator('input[type=email]').fill('owner@amazoo.local');
await dp.locator('input[type=password]').fill(OWNER_PW);
await dp.locator('button[type=submit]').click();
await dp.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
await dash.settle();
await dp.getByRole('radio', { name: 'Live' }).click();
await dash.settle();
await dash.ready();
dash.mark('overview');
await dash.sleep(3000);
await dash.go(DASH + '/admin/transactions');
await dash.ready();
dash.mark('transactions');
await dash.sleep(2000);
await dash.click(dp.locator('a[href*="/admin/sessions/"]').first(), 500);
await dash.settle();
await dash.ready();
dash.mark('decision');
await dash.sleep(2500);
await dash.scroll(650, 14, 55);
await dash.sleep(2500);
await dash.scroll(650, 14, 55);
await dash.sleep(2000);
dash.mark('decision_end');
await dash.done();
}

/* ── 3 · Lab on test data: NoosShield and NoosPulse at work ─────────────── */
if (want('lab')) {
const lab = await clip('lab');
const lp = lab.page;
await lab.go(DASH + '/admin/login');
await lp.locator('input[type=email]').fill('owner@amazoo.local');
await lp.locator('input[type=password]').fill(OWNER_PW);
await lp.locator('button[type=submit]').click();
await lp.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
await lab.go(DASH + '/admin/lab');
await lab.ready();
const runScenario = async (name, label) => {
  const card = lp.locator('li', { hasText: name }).first();
  await card.scrollIntoViewIfNeeded();
  await lab.sleep(800);
  lab.mark(`${label}_start`);
  await lab.click(card.getByRole('button', { name: /Chạy/ }), 600);
  // Bring the live run panel to the top of the screen and watch it.
  const panel = lp.getByText(/^Lượt chạy [0-9A-F]{6} ·/).first();
  await panel.waitFor({ timeout: 20_000 });
  await panel.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }));
  await lab.sleep(900);
  for (let i = 0; i < 120; i++) {
    await lab.sleep(1000);
    const busy = await lp.getByRole('button', { name: /Dừng/ }).count().catch(() => 0);
    if (!busy && i > 3) break;
  }
  await lp.mouse.move(900, 420, { steps: 10 });
  lab.mark(`${label}_end`);
  await lab.sleep(2500);
};
await runScenario('Card skimmer (Magecart)', 'shield');
await runScenario('Auto card checker', 'pulse');
await lab.go(DASH + '/admin/security');
await lab.ready();
lab.mark('shield_page');
await lab.sleep(3000);
await lab.scroll(500, 10, 50);
await lab.sleep(2000);
await lab.go(DASH + '/admin/noosai');
await lab.ready();
lab.mark('noosai');
await lab.sleep(3000);
await lab.scroll(600, 12, 55);
await lab.sleep(2500);
await lab.go(DASH + '/admin/models');
await lab.ready();
lab.mark('models');
await lab.sleep(3500);
await lab.go(DASH + '/admin/map');
await lab.ready();
await lp.locator('canvas').first().waitFor({ timeout: 30_000 }).catch(() => {});
// Map panel to the top of the screen (the console scrolls inside its own container).
await lp.locator('canvas').first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'instant' }));
await lab.sleep(1500);
marks.lab.mapBox = await lp.locator('canvas').first().boundingBox();
lab.mark('map');
await lab.sleep(7000);
await lab.click(lp.getByRole('button', { name: 'Việt Nam', exact: true }), 400);
await lab.sleep(6000);
lab.mark('map_vn');
await lab.go(DASH + '/admin/network');
await lab.ready();
const graph = lp.getByText('Đồ thị', { exact: true }).first();
await graph.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: 'instant' })).catch(() => {});
marks.lab.graphBox = await graph.boundingBox();
await lab.sleep(2500);
lab.mark('network');
await lab.sleep(3500);
const cl = lp.getByRole('button', { name: /^#\d+ ·/ }).first();
if (await cl.count()) {
  await lab.click(cl, 500);
  await lab.sleep(500);
  await lp.getByText(/Phân tích của NoosAI/i).first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'instant' })).catch(() => {});
}
lab.mark('network_pick');
await lab.sleep(5500);
await lab.done();
}

/* ── 4 · Platform administration ───────────────────────────────────────── */
if (want('ops')) {
const ops = await clip('ops');
const op = ops.page;
await ops.go(ADMIN + '/ops/login');
await op.locator('input[type=email]').fill(STAFF_EMAIL);
await op.locator('input[type=password]').fill(STAFF_PW);
await op.locator('button[type=submit]').click();
await op.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
await ops.settle();
ops.mark('overview');
await ops.sleep(3500);
await ops.go(ADMIN + '/ops/map');
await op.locator('canvas').first().waitFor({ timeout: 30_000 }).catch(() => {});
await ops.sleep(1500);
ops.mark('map');
await ops.sleep(5000);
await ops.go(ADMIN + '/ops/mail');
await ops.ready();
const prev = op.locator('li', { hasText: 'Đăng nhập mới' }).getByRole('button', { name: 'Xem trước' });
if (await prev.count()) await ops.click(prev, 300);
ops.mark('mail');
await ops.sleep(4000);
await ops.done();
}

fs.writeFileSync(marksFile, JSON.stringify({ marks, tenant: TENANT }, null, 1));
await b.close();
console.log('DONE');
