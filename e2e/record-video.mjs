/* Usage: OUTDIR=dir OWNER_PW=… STAFF_EMAIL=… STAFF_PW=… CHROME=<chromium> node e2e/record-video.mjs (then trim/convert to MP4 with ffmpeg).
   Records the NoosGuard product video on the live addresses: one tab, one
   continuous take, Vietnamese captions and a visible cursor. */
import { chromium } from 'playwright';

const SITE = 'https://site.noosguard.workers.dev';
const DASH = 'https://dash.noosguard.workers.dev';
const ADMIN = 'https://admin.noosguard.workers.dev';
const SHOP = 'https://amazoo.noosguard.workers.dev';
const { OWNER_PW, STAFF_EMAIL, STAFF_PW, CHROME, OUTDIR } = process.env;

const b = await chromium.launch({ executablePath: CHROME, args: ['--hide-scrollbars'] });
const ctx = await b.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  locale: 'vi-VN',
  recordVideo: { dir: OUTDIR, size: { width: 1280, height: 720 } },
});

/* Caption bar, title card and cursor, drawn in every top-level page. */
await ctx.addInitScript(() => {
  if (window.top !== window) return;
  const css = `
    #ngv-cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483646;max-width:1040px;
      padding:12px 22px;border-radius:12px;background:rgba(9,14,26,.86);color:#fff;font:600 21px/1.4 'Segoe UI',Roboto,Arial,sans-serif;
      text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.25);transition:opacity .35s;pointer-events:none;opacity:0}
    #ngv-cap small{display:block;font-weight:500;font-size:15px;color:#9fc2ff;margin-top:2px}
    #ngv-card{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;
      background:#070b14;color:#fff;font-family:'Segoe UI',Roboto,Arial,sans-serif;transition:opacity .6s;pointer-events:none}
    #ngv-card h1{margin:0;font-size:64px;font-weight:800;letter-spacing:.02em}
    #ngv-card p{margin:14px 0 0;font-size:24px;color:#9fc2ff;font-weight:600;letter-spacing:.06em}
    #ngv-card span{margin-top:26px;font-size:17px;color:#8792a6}
    #ngv-cur{position:fixed;z-index:2147483647;width:20px;height:20px;margin:-10px 0 0 -10px;pointer-events:none;border-radius:50%;background:rgba(10,92,255,.35);border:2px solid #fff;box-shadow:0 0 0 1.5px rgba(10,20,40,.7),0 2px 8px rgba(0,0,0,.35);transition:transform .08s}
    #ngv-cur.down{transform:scale(.82)}`;
  const boot = () => {
    if (document.getElementById('ngv-cap')) return;
    const rules = {};
    css.replace(/#(ngv-[a-z]+)(?:\s+([a-z0-9]+))?\{([^}]*)\}/g, (_, id, sub, body) => {
      rules[id + (sub ? ' ' + sub : '')] = body;
      return '';
    });
    window.__ngvRules = rules;
    const cap = document.createElement('div');
    cap.id = 'ngv-cap';
    cap.style.cssText = rules['ngv-cap'];
    document.documentElement.appendChild(cap);
    const cur = document.createElement('div');
    cur.id = 'ngv-cur';
    cur.style.cssText = rules['ngv-cur'];
    const pos = JSON.parse(sessionStorage.getItem('ngv-pos') || '[640,360]');
    cur.style.left = pos[0] + 'px';
    cur.style.top = pos[1] + 'px';
    document.documentElement.appendChild(cur);
    addEventListener('mousemove', (e) => {
      cur.style.left = e.clientX + 'px';
      cur.style.top = e.clientY + 'px';
      sessionStorage.setItem('ngv-pos', JSON.stringify([e.clientX, e.clientY]));
    }, true);
    addEventListener('mousedown', () => (cur.style.transform = 'scale(.82)'), true);
    addEventListener('mouseup', () => (cur.style.transform = ''), true);
  };
  window.__cap = (html, instant) => {
    const el = document.getElementById('ngv-cap');
    if (!el) return;
    sessionStorage.setItem('ngv-cap', html || '');
    if (!html) {
      el.style.opacity = '0';
      return;
    }
    const [main, small] = String(html).split('|');
    el.replaceChildren(document.createTextNode(main));
    if (small) {
      const sm = document.createElement('small');
      sm.style.cssText = window.__ngvRules['ngv-cap small'];
      sm.textContent = small;
      el.appendChild(sm);
    }
    el.style.opacity = instant ? '1' : '0';
    if (!instant) requestAnimationFrame(() => (el.style.opacity = '1'));
  };
  window.__card = (h, p, s) => {
    let c = document.getElementById('ngv-card');
    if (!h) {
      if (c) c.style.opacity = '0';
      setTimeout(() => c && c.remove(), 700);
      return;
    }
    if (!c) {
      c = document.createElement('div');
      c.id = 'ngv-card';
      c.style.cssText = window.__ngvRules['ngv-card'];
      document.documentElement.appendChild(c);
    }
    const h1 = document.createElement('h1');
    h1.textContent = h;
    const pp = document.createElement('p');
    pp.textContent = p || '';
    const sp = document.createElement('span');
    sp.textContent = s || '';
    h1.style.cssText = window.__ngvRules['ngv-card h1'];
    pp.style.cssText = window.__ngvRules['ngv-card p'];
    sp.style.cssText = window.__ngvRules['ngv-card span'];
    c.replaceChildren(h1, pp, sp);
    c.style.opacity = '1';
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
});

const page = await ctx.newPage();
const sleep = (ms) => page.waitForTimeout(ms);
const settle = async () => {
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
  // Console panels show "Đang tải…" until their data arrives.
  await sleep(500);
};
/** Dashboard panels: wait until their data has arrived. */
const ready = async () => {
  await page
    .waitForFunction(() => {
      const t = document.querySelector('main')?.innerText ?? '';
      return t.length > 200 && !/Đang tải/.test(t);
    }, null, { timeout: 15_000 })
    .catch(() => {});
  await sleep(400);
};
const cap = async (text, sub) => {
  await page.evaluate(([t, s]) => window.__cap?.(t ? `${t}${s ? `|${s}` : ''}` : ''), [text, sub]).catch(() => {});
};
const go = async (url) => {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await settle();
};
async function moveTo(locator) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
}
async function click(locator, pause = 350) {
  await moveTo(locator);
  await sleep(pause);
  await locator.click();
}
async function type(locator, text, delay = 45) {
  await click(locator, 150);
  await locator.pressSequentially(text, { delay });
}
async function scroll(px, steps = 12, wait = 45) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px / steps);
    await sleep(wait);
  }
}
const t0 = Date.now();
const mark = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${s}`);

/* 1 · Opening */
await go(SITE + '/');
await page.evaluate(() => window.__card('NoosGuard', 'HUMAN CENTERED. AI POWERED.', 'Hạ tầng niềm tin cho mọi giao dịch số · bản demo chạy thật'));
await sleep(3800);
await page.evaluate(() => window.__card());
await sleep(700);
mark('site');
await cap('NoosGuard bảo vệ thanh toán online trước khi tiền bị trừ', 'Mọi thứ trong video đang chạy thật trên internet');
await page.mouse.move(640, 300, { steps: 10 });
await sleep(3200);
await scroll(900, 16, 60);
await sleep(1600);

/* 2 · A shopper on Amazoo */
mark('amazoo');
await go(SHOP + '/register');
await cap('Một người mua thật trên Amazoo — cửa hàng thử nghiệm dùng NoosGuard', 'Đăng ký tài khoản mua sắm');
const who = { name: 'Minh Anh', email: `video.${Date.now()}@example.com`, password: 'Video-demo-pass-2026' };
const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Create Your Amazoo Account' }) }).first();
await type(form.getByLabel('Full Name'), who.name);
await form.getByLabel('Email Address').fill(who.email);
await form.getByLabel('Phone Number').fill('+84 901 000 222');
await form.getByLabel(/^Password/).fill(who.password);
await form.getByLabel('Confirm Password').fill(who.password);
await sleep(500);
await click(form.getByRole('button', { name: 'Create Your Amazoo Account' }));
await page.waitForURL((u) => !/\/register/.test(u.toString()), { timeout: 30_000 });
await go(SHOP + '/products/sony-wh1000xm6-anc-headphones');
await cap('Chọn sản phẩm và cho vào giỏ');
await sleep(1500);
await click(page.getByRole('button', { name: 'Add to Cart', exact: true }).first());
await sleep(1200);
await go(SHOP + '/checkout');
await cap('Thanh toán: địa chỉ, giao hàng, rồi chọn thẻ qua Stripe');
await click(page.getByRole('button', { name: /Continue to Delivery Address/i }));
await type(page.getByPlaceholder('123 Le Loi Boulevard, Apt 4B'), '68 Nguyễn Huệ, Quận 1', 30);
await click(page.getByRole('button', { name: /Continue to Delivery Method/i }));
await click(page.getByRole('button', { name: /Continue to Payment Method/i }));
await click(page.locator('input[name="paymentMethod"][value="STRIPE"]'));
await click(page.getByRole('button', { name: /Review Your Order/i }));
await sleep(900);
await click(page.getByRole('button', { name: /Place Order/i }));
await page.waitForURL(/\/checkout\/stripe\//, { timeout: 30_000 });
await settle();
mark('noosguard check');
await cap('Trước khi trừ tiền, NoosGuard kiểm tra giao dịch', 'Khóa thiết bị ký đơn hàng · AI chấm rủi ro · luật của cửa hàng');
await sleep(2200);
await click(page.getByRole('button', { name: /Confirm and pay/i }));
await sleep(1500);
await cap('Thiết bị của người mua ký xác nhận — không cần mật khẩu, không cần OTP');
await click(page.getByRole('button', { name: 'Approve with this device' }), 900);
await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 });
await settle();
mark('stripe');
await cap('NoosGuard cho qua → Stripe nhận thẻ', 'Chế độ test: thẻ 4242 không bị trừ tiền thật');
let cardFrame = null;
for (let i = 0; i < 60 && !cardFrame; i++) {
  for (const f of page.frames()) {
    if (await f.getByRole('textbox', { name: /^(Card number|Số thẻ)$/ }).count().catch(() => 0)) cardFrame = f;
  }
  if (!cardFrame) {
    for (const f of page.frames()) {
      const option = f.getByRole('button', { name: /^(Card|Thẻ)$/ });
      if (await option.count().catch(() => 0)) await option.first().click().catch(() => {});
    }
    await sleep(500);
  }
}
const cardNo = cardFrame.getByRole('textbox', { name: /^(Card number|Số thẻ)$/ });
await type(cardNo, '4242 4242 4242 4242', 35);
await type(cardFrame.getByRole('textbox', { name: /(Expiration|Ngày hết hạn)/ }), '12 / 34', 60);
await type(cardFrame.getByRole('textbox', { name: /^(CVC|Mã bảo mật|CVV)/ }), '123', 60);
const holder = cardFrame.getByRole('textbox', { name: /(Cardholder name|Name on card|Tên chủ thẻ|Tên trên thẻ)/ });
if (await holder.count()) await type(holder, who.name, 30);
const zip = cardFrame.getByRole('textbox', { name: /(ZIP|Postal|Mã bưu)/ });
if (await zip.count()) await zip.fill('700000');
for (const fr of page.frames()) {
  const pay = fr.getByRole('button', { name: /^(Pay|Trả|Thanh toán)/ });
  if (await pay.count().catch(() => 0)) {
    await click(pay.first(), 600);
    break;
  }
}
await page.waitForURL(/\/checkout\/success/, { timeout: 90_000 });
await settle();
await cap('Đã thanh toán ✓', 'Amazoo xác nhận lại với Stripe và gửi mã thanh toán cho NoosGuard');
await sleep(3500);
mark('dash');

/* 3 · The merchant's dashboard */
await go(DASH + '/admin/login');
await cap('Phía cửa hàng: dashboard NoosGuard', 'Chủ cửa hàng Amazoo đăng nhập');
await type(page.locator('input[type=email]'), 'owner@amazoo.local', 30);
await page.locator('input[type=password]').fill(OWNER_PW);
await click(page.locator('button[type=submit]'));
await page.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
await settle();
await ready();
await cap('Toàn cảnh: giao dịch, tỉ lệ chặn, mô hình AI đang chạy');
await sleep(2600);
await cap('Chuyển sang dữ liệu Live — nơi đơn hàng thật của Amazoo đi qua');
await click(page.getByRole('radio', { name: 'Live' }), 500);
await settle();
await ready();
await sleep(1600);
await go(DASH + '/admin/transactions');
await ready();
await cap('Đơn hàng vừa rồi đã ở đây — bấm vào để xem NoosGuard quyết định ra sao');
await sleep(1800);
const firstSession = page.locator('a[href*="/admin/sessions/"]').first();
if (await firstSession.count()) {
  await click(firstSession, 600);
  await settle();
  await sleep(600);
  await cap('AI giải thích từng bước — con người luôn là người quyết định cuối cùng', 'Không có hộp đen: mọi lý do đều hiện ra');
  await sleep(2200);
  await scroll(700, 14, 60);
  await sleep(2200);
  await scroll(700, 14, 60);
  await sleep(2000);
}
await go(DASH + '/admin/noosai');
await ready();
await cap('NoosAI: quy trình quyết định với số liệu thật', 'Thiết bị → NoosID → luật → mô hình → con người duyệt → học lại');
await sleep(3200);
await scroll(600, 12, 50);
await sleep(2000);
await go(DASH + '/admin/network');
await ready();
await cap('Mạng lưới: khách hàng nối với nhau qua thiết bị và thẻ', 'Phát hiện nhóm gian lận và lan truyền rủi ro');
await sleep(4500);
await go(DASH + '/admin/lab');
await ready();
await cap('Lab: mô phỏng tấn công dò thẻ, chiếm tài khoản — đo AI trước khi dùng thật');
await sleep(3000);
mark('admin');

/* 4 · Platform administration (its own address, its own sign-in) */
await go(ADMIN + '/ops/login');
await cap('Quản trị nền tảng NoosGuard — địa chỉ riêng, đăng nhập riêng');
await page.locator('input[type=email]').fill(STAFF_EMAIL);
await page.locator('input[type=password]').fill(STAFF_PW);
await sleep(900);
await click(page.locator('button[type=submit]'));
await page.waitForURL((u) => !/login/.test(u.toString()), { timeout: 30_000 });
await settle();
await cap('Nhân viên theo dõi mọi doanh nghiệp, giao dịch và sức khỏe hệ thống');
await sleep(3500);
await go(ADMIN + '/ops/mail');
await ready();
await cap('Email bảo mật song ngữ: cảnh báo đăng nhập mới, đổi mật khẩu, xác thực hai bước');
await sleep(1500);
const prev = page.locator('li', { hasText: 'Đăng nhập mới' }).getByRole('button', { name: 'Xem trước' });
if (await prev.count()) await click(prev, 500);
await sleep(4000);
mark('end');

/* 5 · Close */
await go(SITE + '/');
await cap('');
await page.evaluate(() => window.__card('NoosGuard', 'HUMAN CENTERED. AI POWERED.', 'site.noosguard.workers.dev · by Noosforge'));
await sleep(4500);
mark('done');
const video = page.video();
await ctx.close();
console.log('VIDEO', await video.path());
await b.close();
