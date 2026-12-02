/* Renders the NoosGuard launch film (promo4) frame by frame at 60 fps from the
   material recorded by record.mjs, on a stage drawn in NoosGuard's own design.
   Every frame is a pure function of time: the recorded screen at that instant,
   the cursor on its logged curve, a camera that leans in where the hand works,
   devices that fly in and out in 3D. Scenes are rendered separately and joined
   with crossfades; screen scenes are stretched evenly so the film lasts exactly
   TARGET seconds. Bilingual text: LANG=vi (default) or en.

   Usage: RAW=dir WORK=dir OUT=file.mp4 FFMPEG=… PYTHON=… CHROME=… JURY_PW=… [LANG=vi|en] [DRY=1] [WORKERS=3]
          node e2e/promo4/compose.mjs */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const { RAW, WORK, OUT, FFMPEG, PYTHON, CHROME, JURY_PW } = process.env;
const LANG = process.env.LANG_FILM === 'en' ? 'en' : 'vi';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const FPS = 60;
const XF = 0.5;
const TARGET = Number(process.env.TARGET ?? 180);
fs.mkdirSync(WORK, { recursive: true });
const L = (o) => (typeof o === 'string' ? o : o[LANG]);

/* ── Material ─────────────────────────────────────────────────────────── */
const clips = {};
for (const name of fs.readdirSync(RAW)) {
  const p = path.join(RAW, name, 'log.json');
  if (!fs.existsSync(p)) continue;
  const log = JSON.parse(fs.readFileSync(p, 'utf8'));
  log.frames.sort((a, b) => a.t - b.t);
  log.ts = log.frames.map((f) => f.t);
  log.dir = path.join(RAW, name);
  const sk = path.join(RAW, name, 'skips.json');
  log.skips = fs.existsSync(sk) ? JSON.parse(fs.readFileSync(sk, 'utf8')) : [];
  clips[name] = log;
}
const frameAt = (c, t) => {
  let lo = 0, hi = c.ts.length - 1;
  if (t <= c.ts[0]) return c.frames[0].f;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c.ts[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  return c.frames[lo].f;
};
const easeIO = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
function cursorAt(c, t) {
  let seg = null;
  for (const m of c.moves) {
    if (m.t0 <= t) seg = m;
    else break;
  }
  if (!seg) return c.moves[0] ? { x: c.moves[0].p0.x, y: c.moves[0].p0.y } : null;
  if (t >= seg.t1) return { ...seg.p1 };
  const e = easeIO((t - seg.t0) / Math.max(0.01, seg.t1 - seg.t0));
  const a = (1 - e) ** 3, b = 3 * (1 - e) ** 2 * e, cc = 3 * (1 - e) * e * e, d = e ** 3;
  return { x: a * seg.p0.x + b * seg.c1.x + cc * seg.c2.x + d * seg.p1.x, y: a * seg.p0.y + b * seg.c1.y + cc * seg.c2.y + d * seg.p1.y };
}
const at = (clip, mark, off = 0) => {
  const v = clips[clip]?.marks?.[mark];
  if (v == null) throw new Error(`missing mark ${clip}.${mark}`);
  return v + off;
};
const has = (clip, mark) => clips[clip]?.marks?.[mark] != null;

/* ── Real numbers (live API, jury dashboard account) ──────────────────── */
async function liveNumbers() {
  const D = 'https://dash.noosguard.workers.dev';
  const r = await fetch(`${D}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'momotech-admin-dash', password: JURY_PW }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const me = await (await fetch(`${D}/api/auth/me`, { headers: { cookie } })).json();
  const T = me.memberships.find((m) => m.slug === 'amazoo').tenantId;
  const get = async (p) => (await fetch(`${D}/api${p}${p.includes('?') ? '&' : '?'}tenant=${T}&mode=test`, { headers: { cookie } })).json();
  const lab = await get('/lab');
  const ml = await get('/ml');
  const latest = (s) => lab.runs.find((x) => x.scenario === s && x.status === 'DONE')?.stats ?? {};
  const ct = latest('card_testing'), ato = latest('ato'), sk = latest('skimmer');
  const withAuc = (ml.models ?? []).filter((m) => m.metrics?.validation?.auc != null);
  const best = withAuc.find((m) => m.status === 'CHAMPION') ?? withAuc[0];
  const v = best?.metrics?.validation ?? {};
  return {
    cardTesting: ct.attempts ? `${ct.attackStopped}/${ct.attempts}` : '—',
    ato: ato.attempts ? `${ato.takeoversStopped ?? ato.denied ?? 0}/${ato.attempts}` : '—',
    shield: sk.shieldAlerts != null ? String(sk.shieldAlerts) : '—',
    auc: v.auc != null ? v.auc.toFixed(3).replace('.', LANG === 'vi' ? ',' : '.') : '—',
    validationN: v.n ?? null,
  };
}

/* ── Storyboard ──────────────────────────────────────────────────────── */
const LOGO = 'https://site.noosguard.workers.dev/noos-mark-sky.png';
const AMZ = 'amazoo.noosguard.workers.dev', MER = 'merch.noosguard.workers.dev', DSH = 'dash.noosguard.workers.dev/admin', ADM = 'admin.noosguard.workers.dev/ops', NID = 'id.noosguard.workers.dev';
const DEPLOY_STEPS = [
  { vi: 'Doanh nghiệp', en: 'Business' }, { vi: 'Site', en: 'Site' }, { vi: 'Khóa API', en: 'API keys' }, { vi: 'Webhook', en: 'Webhook' },
  { vi: 'Gọi API', en: 'API call' }, { vi: 'Gắn vào shop', en: 'Plug in' }, { vi: 'Đơn đầu tiên', en: 'First order' },
];
const WHO = {
  dep: { kind: '', vi: 'Triển khai', en: 'Deployment' },
  ind: { kind: 'ind', vi: 'Cá nhân', en: 'Individual' },
  sell: { kind: '', vi: 'Người bán nhỏ', en: 'Small seller' },
  biz: { kind: '', vi: 'Doanh nghiệp', en: 'Business' },
  ai: { kind: 'ai', vi: 'Trợ lý AI', en: 'AI assistant' },
  ops: { kind: 'ops', vi: 'Đội vận hành', en: 'Operations team' },
};
function storyboard(n) {
  const S = [];
  let chapter = null;
  const card = (id, dur, html, o = {}) => S.push({ id, type: 'card', dur, html, chapter, ...o });
  const scr = (o) => S.push({ type: 'screen', layout: 'wide', zoom: true, chapter, ...o, who: WHO[o.who], what: o.what });
  const chap = (num, who, title, sub) => {
    chapter = { n: num, t: L(WHO[who]) };
    card(`ch${num}`, 2.4, `<div class="num" data-in="0">${num} / 05</div><h2 data-in="0.12">${L(title)}</h2><div class="rule" data-in="0.3"></div><div class="line" data-in="0.42">${L(sub)}</div>`);
  };

  card('intro', 4.6, `<img class="logo" data-in="0" src="${LOGO}" style="height:96px"><div class="k" data-in="0.15">NoosGuard · Imagine the Future Workspace</div><h2 data-in="0.3" style="font-size:96px">${L({ vi: 'Mỗi giao dịch đều được kiểm chứng', en: 'Every payment, verified' })}</h2><div class="rule" data-in="0.55"></div>
    <div class="line" data-in="0.75">${L({ vi: 'AI làm việc — con người quyết định. Đang chạy thật, dùng được ngay hôm nay.', en: 'AI does the work — people decide. Live and usable today.' })}</div>
    <div class="pills" data-in="1.05"><span class="pill on">${L({ vi: 'TRỢ LÝ AI', en: 'AI ASSISTANT' })}</span><span class="pill">${L({ vi: 'AN NINH MẠNG', en: 'CYBERSECURITY' })}</span><span class="pill">${L({ vi: 'CHỐNG LỪA ĐẢO', en: 'ANTI-FRAUD' })}</span></div>`, { hideBrand: true });
  card('problem', 4.6, `<div class="k" data-in="0">${L({ vi: 'Vấn đề', en: 'The problem' })}</div>
    <div class="problem" data-in="0.15">${L({ vi: 'Kẻ gian dò thẻ, chèn mã đánh cắp, chiếm tài khoản — <em>người bán nhỏ</em> và <em>người mua</em> chịu thiệt.', en: 'Fraudsters test cards, skim checkouts and take over accounts — <em>small sellers</em> and <em>shoppers</em> pay for it.' })}</div>
    <div class="rule" data-in="0.55"></div><div class="line" data-in="0.7">${L({ vi: 'Công cụ chống gian lận thường là hộp đen: chặn nhầm khách thật, không giải thích, cần cả đội rủi ro.', en: 'Fraud tools are usually black boxes: they block real customers, explain nothing, and need a risk team.' })}</div>`);
  card('eco', 5.4, `<div class="k" data-in="0">${L({ vi: 'Một hệ sinh thái · bốn vai trò', en: 'One ecosystem · four roles' })}</div><h2 data-in="0.15">${L({ vi: 'Ai cũng được bảo vệ', en: 'Everyone is protected' })}</h2>
    <div class="personas" data-in="0.45">
      <div class="persona"><i>01</i><b>${L(WHO.ind)}</b><span>${L({ vi: 'NoosID: tự duyệt thanh toán bằng passkey, thấy đúng số tiền.', en: 'NoosID: approve payments with a passkey, see the exact amount.' })}</span></div>
      <div class="persona"><i>02</i><b>${L(WHO.sell)}</b><span>${L({ vi: 'Gắn vào shop trong vài bước, được bảo vệ như sàn lớn.', en: 'Plug into a shop in a few steps, protected like a marketplace.' })}</span></div>
      <div class="persona"><i>03</i><b>${L(WHO.biz)}</b><span>${L({ vi: 'NoosShield · NoosPulse · NoosAI: phát hiện, ngăn chặn, phản ứng.', en: 'NoosShield · NoosPulse · NoosAI: detect, prevent, respond.' })}</span></div>
      <div class="persona"><i>04</i><b>${L(WHO.ops)}</b><span>${L({ vi: 'Trợ lý AI làm thao tác khi người bấm Đồng ý.', en: 'An AI assistant that acts when a person clicks Agree.' })}</span></div>
    </div>`);

  card('how', 6.4, `<div class="k" data-in="0">${L({ vi: 'Cách NoosGuard hoạt động', en: 'How NoosGuard works' })}</div><h2 data-in="0.1">${L({ vi: 'Kiểm tra trước khi tiền đi', en: 'Checked before money moves' })}</h2>
    <div class="how" data-in="0.3"><div class="rail"></div><div class="pulse"></div>
      <div class="s"><i>01</i><b>NoosPulse</b><span>${L({ vi: 'botnet, dò thẻ, danh sách chặn', en: 'botnets, card testing, block lists' })}</span></div>
      <div class="s"><i>02</i><b>${L({ vi: 'Ký thiết bị', en: 'Device signature' })}</b><span>${L({ vi: 'khóa P-256 ký đúng đơn', en: 'a P-256 key signs the exact order' })}</span></div>
      <div class="s"><i>03</i><b>NoosID</b><span>${L({ vi: 'chính chủ duyệt bằng passkey', en: 'the owner approves with a passkey' })}</span></div>
      <div class="s"><i>04</i><b>NoosShield</b><span>${L({ vi: 'script lạ trên trang thanh toán', en: 'foreign scripts on the checkout' })}</span></div>
      <div class="s ai"><i>05</i><b>NoosAI</b><span>${L({ vi: 'mô hình + mạng lưới, có giải thích', en: 'models + networks, explained' })}</span></div>
      <div class="s ai"><i>06</i><b>${L({ vi: 'Con người + AI', en: 'People + AI' })}</b><span>${L({ vi: 'trợ lý đề xuất, người bấm Đồng ý', en: 'the assistant proposes, a person agrees' })}</span></div>
    </div>
    <div class="verdicts" data-in="4.5"><span style="color:#0f8a45">${L({ vi: 'CHO QUA', en: 'ALLOW' })}</span><span style="color:#b26e00">${L({ vi: 'GIỮ ĐỂ NGƯỜI DUYỆT', en: 'HOLD FOR A HUMAN' })}</span><span style="color:#d4343a">${L({ vi: 'TỪ CHỐI', en: 'DENY' })}</span></div>`);

  chap('01', 'dep', { vi: 'Triển khai trong vài phút', en: 'Deploy in minutes' }, { vi: 'Doanh nghiệp mới → khóa API → webhook → gọi API thật → shop nối vào → đơn đầu tiên được bảo vệ.', en: 'New business → API keys → webhook → a real API call → the shop plugs in → the first protected order.' });
  scr({ id: 'dep_new', steps: { items: DEPLOY_STEPS, at: [[0, 0], ['site', 1], ['key', 2]] }, clip: 'dep', a: at('dep', 'new', -0.3), b: at('dep', 'key', 1.6), fit: 9, url: `${DSH}/onboarding`, who: 'dep', what: { vi: 'Doanh nghiệp mới · khóa API', en: 'New business · API keys' },
    callouts: [{ at: 'key', tag: 'API KEY', kind: '', text: { vi: 'Khóa bí mật chỉ hiện một lần — NoosGuard chỉ lưu bản băm', en: 'The secret key shows once — NoosGuard stores only a hash' } }],
    subs: [{ vi: 'Giám khảo tạo doanh nghiệp “Lumen Studio”, thêm site của shop…', en: 'The jury creates the business “Lumen Studio” and adds its shop…' }, { vi: '…rồi tạo khóa API test: khóa công khai cho trình duyệt, khóa bí mật cho máy chủ.', en: '…then a test API key pair: a public key for the browser, a secret key for the server.' }] });
  scr({ id: 'dep_hook', steps: { items: DEPLOY_STEPS, at: [[0, 3]] }, clip: 'dep', a: at('dep', 'webhook', -0.3), b: at('dep', 'webhook_done', 0.3), fit: 4.5, url: `${DSH}/integrations`, who: 'dep', what: 'Webhook',
    subs: [{ vi: 'Webhook ký HMAC: mọi quyết định được báo về shop.', en: 'An HMAC-signed webhook reports every decision to the shop.' }] });
  scr({ id: 'dep_api', steps: { items: DEPLOY_STEPS, at: [[0, 4]] }, clip: 'dep', a: at('dep', 'explorer', -0.3), b: at('dep', 'explorer_done', 0), fit: 6, url: `${DSH}/developers`, who: 'dep', what: { vi: 'Gọi API thật', en: 'A real API call' },
    callouts: [{ at: 'explorer_done', tag: 'POST /v1/sessions', kind: 'ok', text: { vi: '201 · phiên kiểm tra được tạo', en: '201 · a checkout session is created' } }],
    subs: [{ vi: 'Nhà phát triển gọi thử POST /v1/sessions — request thật, response thật, kèm mã curl và Node.', en: 'A developer calls POST /v1/sessions — a real request and response, with curl and Node code.' }] });
  scr({ id: 'dep_shop', steps: { items: DEPLOY_STEPS, at: [[0, 5]] }, clip: 'mcon', a: at('mcon', 'ngc', -0.3), b: at('mcon', 'connected', 1.4), fit: 6.5, url: `${MER}/admin/noosguard`, who: 'sell', what: { vi: 'Shop gắn 3 khóa', en: 'The shop adds 3 keys' },
    callouts: [{ at: 'connected', tag: 'NOOSGUARD', kind: 'ok', text: { vi: 'Đã kết nối — không sửa một dòng mã', en: 'Connected — no code changes' } }],
    subs: [{ vi: 'Chủ shop nhỏ dán 3 khóa vào trang quản trị; shop kiểm tra với NoosGuard rồi lưu mã hóa.', en: 'The small-shop owner pastes 3 keys; the shop checks them with NoosGuard and stores them encrypted.' }] });
  scr({ id: 'dep_buy', steps: { items: DEPLOY_STEPS, at: [[0, 6]] }, clip: 'buyer', a: at('buyer', 'home', -0.3), b: at('buyer', 'checked', 1.0), fit: 6, url: MER, who: 'sell', what: { vi: 'Khách mua hàng', en: 'A customer buys' },
    callouts: [{ at: 'checked', tag: 'NOOSGUARD', kind: 'ok', text: { vi: 'CHO QUA · thiết bị đã ký đơn', en: 'ALLOW · signed by the device' } }],
    subs: [{ vi: 'Đơn đầu tiên: trình duyệt ký đơn, NoosGuard kiểm tra trước khi tiền đi.', en: 'The first order: the browser signs it, NoosGuard checks it before money moves.' }] });
  scr({ id: 'dep_pay', steps: { items: DEPLOY_STEPS, at: [[0, 6]] }, clip: 'buyer', a: at('buyer', 'paypal', -0.5), b: at('buyer', 'paid', 3.0), fit: 5.5, url: MER, who: 'sell', what: 'PayPal', chimes: ['paid'],
    callouts: [{ at: 'paid', tag: 'PAYPAL', kind: 'ok', text: { vi: 'Đã thanh toán qua PayPal sandbox', en: 'Paid with PayPal sandbox' } }],
    subs: [{ vi: 'Trả bằng PayPal — tiền về đúng tài khoản doanh nghiệp.', en: 'Paid with PayPal — straight to the business account.' }] });
  scr({ id: 'dep_check', steps: { items: DEPLOY_STEPS, at: [[0, 7]] }, clip: 'dep', a: at('dep', 'check', -1.2), b: at('dep', 'decision', 2.4), fit: 8, url: `${DSH}/integrate`, who: 'dep', what: { vi: 'Kiểm tra tích hợp', en: 'Integration check' },
    subs: [{ vi: 'Trung tâm tích hợp kiểm tra thật từng phần: khóa, máy chủ, trình duyệt, thiết bị…', en: 'The integration center checks each part for real: keys, server, browser, devices…' }, { vi: '…và đơn đầu tiên đã có trong dashboard, kèm từng lớp quyết định.', en: '…and the first order is already in the dashboard, with every decision layer.' }] });

  chap('02', 'ind', { vi: 'Mua sắm & tự bảo vệ', en: 'Shop & protect yourself' }, { vi: 'Chính chủ duyệt mỗi khoản thanh toán bằng passkey — không mật khẩu, không OTP.', en: 'The owner approves each payment with a passkey — no password, no OTP.' });
  scr({ id: 'ind_link', clip: 'shop', a: at('shop', 'security', -0.3), b: at('shop', 'qr', 0.6), fit: 3.5, url: `${AMZ}/account/security`, who: 'ind', what: 'Amazoo · NoosID',
    subs: [{ vi: 'Người mua trên sàn Amazoo liên kết NoosID bằng mã QR.', en: 'A shopper on Amazoo links NoosID with a QR code.' }] });
  scr({ id: 'ind_phone', clip: 'phone', layout: 'phone', zoom: false, a: at('phone', 'welcome', -0.3), b: at('phone', 'linked', 1.0), fit: 6.5, url: '', who: 'ind', what: 'NoosID',
    subs: [{ vi: 'Trên điện thoại: đăng nhập NoosID, thêm passkey, liên kết Amazoo.', en: 'On the phone: sign in to NoosID, add a passkey, link Amazoo.' }] });
  scr({ id: 'ind_buy', clip: 'shop', a: at('shop', 'product', -0.3), b: at('shop', 'waiting', 1.4), fit: 6.5, url: AMZ, who: 'ind', what: { vi: 'Mua hàng', en: 'Checkout' },
    subs: [{ vi: 'Đặt tai nghe 322,92 USD, trả bằng thẻ qua Stripe…', en: 'Headphones for $322.92, paid by card via Stripe…' }, { vi: '…NoosGuard yêu cầu chính chủ duyệt trên NoosID.', en: '…NoosGuard asks the owner to approve in NoosID.' }] });
  scr({ id: 'ind_ok', clip: 'phone', layout: 'phone', zoom: false, a: at('phone', 'request', -0.3), b: at('phone', 'approved', 1.2), fit: 5.5, url: '', who: 'ind', what: { vi: 'Duyệt bằng passkey', en: 'Approve with a passkey' }, chimes: ['approved'],
    callouts: [{ at: 'approved', tag: 'NOOSID', kind: 'ok', text: { vi: 'Passkey ký đúng 322,92 USD · Amazoo', en: 'The passkey signs exactly $322.92 · Amazoo' } }],
    subs: [{ vi: 'Thấy đúng số tiền, cửa hàng, mã đơn — rồi duyệt bằng passkey.', en: 'The exact amount, shop and order — then approve with a passkey.' }] });
  scr({ id: 'ind_pay', clip: 'shop', a: at('shop', 'stripe', -0.4), b: at('shop', 'paid', 4.5), fit: 6.5, url: 'checkout.stripe.com', who: 'ind', what: 'Stripe', chimes: ['paid'],
    callouts: [{ at: 'paid', tag: 'STRIPE', kind: 'ok', text: { vi: 'Đơn PAID · gắn với quyết định NoosGuard', en: 'Order PAID · linked to the NoosGuard decision' } }],
    subs: [{ vi: 'Thanh toán thật trên Stripe (test mode, thẻ 4242) — đơn PAID.', en: 'A real Stripe payment (test mode, card 4242) — the order is PAID.' }] });

  chap('03', 'biz', { vi: 'Phát hiện · Ngăn chặn · Phản ứng', en: 'Detect · Prevent · Respond' }, { vi: 'Mỗi quyết định đều có lý do. AI phân tích — con người nắm quyền.', en: 'Every decision has a reason. AI analyses — people stay in charge.' });
  scr({ id: 'b_dec', clip: 'biz', a: at('biz', 'home', 0.9), b: at('biz', 'decision', 3.6), fit: 7, url: DSH, who: 'biz', what: { vi: 'Dashboard · LIVE', en: 'Dashboard · LIVE' },
    subs: [{ vi: 'Dashboard của sàn Amazoo ở chế độ LIVE: đơn vừa mua có ngay ở đây…', en: 'Amazoo’s dashboard in LIVE mode: the order we just placed…' }, { vi: '…từng lớp kiểm tra giải thích vì sao đơn được cho qua.', en: '…each layer explains why it was allowed.' }] });
  scr({ id: 'b_lab', clip: 'biz', a: at('biz', 'lab_start', -0.3), b: at('biz', 'lab_respond', 0.8), fit: 8.5, url: `${DSH}/lab`, who: 'biz', what: 'Sandbox Lab',
    callouts: [{ at: 'lab_end', tag: 'NOOSPULSE', kind: 'deny', text: { vi: `${n.cardTesting} lượt dò thẻ bị chặn`, en: `${n.cardTesting} card tests stopped` } }],
    subs: [{ vi: 'Mô phỏng: botnet dùng nhiều thiết bị dò thẻ hàng loạt…', en: 'Simulation: a botnet tests stolen cards from many devices…' }, { vi: '…NoosPulse chặn trước khi tới ngân hàng, rồi khóa thiết bị kẻ tấn công.', en: '…NoosPulse stops it before the bank, then blocks the attacker’s devices.' }] });
  scr({ id: 'b_ring', clip: 'biz', a: at('biz', 'network', -0.4), b: at('biz', 'ring', 3.2), fit: 7, url: `${DSH}/network`, who: 'biz', what: { vi: 'NoosAI · mạng lưới', en: 'NoosAI · network' },
    callouts: [{ at: 'ring', tag: 'NOOSAI', kind: 'ai', text: { vi: 'Cụm rủi ro cao — và vì sao', en: 'A high-risk ring — and why' } }],
    subs: [{ vi: 'NoosAI nối khách hàng qua thiết bị và thẻ dùng chung, tìm ra cụm gian lận và giải thích.', en: 'NoosAI links customers through shared devices and cards, finds fraud rings and explains them.' }] });
  scr({ id: 'b_map', clip: 'biz', a: at('biz', 'map', -0.2), b: at('biz', 'map_end', 0), fit: 5, zoom: false, url: `${DSH}/map`, who: 'biz', what: { vi: 'Bản đồ giao dịch', en: 'Payment map' },
    subs: [{ vi: 'Bản đồ giao dịch: cùng một thẻ ở hai nơi — NoosGuard nối chúng lại.', en: 'The payment map: one card in two places — NoosGuard connects them.' }] });

  chap('04', 'ai', { vi: 'Chỉ cần ra lệnh và Đồng ý', en: 'Just ask, then Agree' }, { vi: 'Trợ lý AI đọc dữ liệu thật, phân tích — và làm thao tác khi bạn đồng ý.', en: 'The AI assistant reads real data, analyses — and acts when you agree.' });
  scr({ id: 'a_ask', clip: 'assist', a: at('assist', 'a_open', -0.3), b: at('assist', 'a_ask', 0.8), fit: 3, url: `${DSH}/transactions`, who: 'ai', what: { vi: 'Hỏi', en: 'Ask' },
    subs: [{ vi: 'Hỏi trợ lý về đơn bị giữ gần nhất.', en: 'Ask about the latest held payment.' }] });
  scr({ id: 'a_stream', clip: 'assist', a: at('assist', 'a_ask', 0.8), b: at('assist', 'a_done', 0.3), fit: 3, url: `${DSH}/transactions`, who: 'ai', what: 'Claude',
    subs: [{ vi: 'Claude đọc dữ liệu thật — không email, tên hay số thẻ.', en: 'Claude reads real data — no emails, names or card numbers.' }] });
  scr({ id: 'a_read', clip: 'assist', a: at('assist', 'a_read', -0.2), b: at('assist', 'a_end', 0), fit: 5.5, url: `${DSH}/transactions`, who: 'ai', what: { vi: 'Phân tích', en: 'Analysis' },
    subs: [{ vi: 'Dựng lại quá trình xử lý, hành vi, và khuyên nên làm gì.', en: 'It rebuilds the processing path and behaviour, and advises.' }] });
  scr({ id: 'g_ask', clip: 'assist', a: at('assist', 'g_ask', -0.6), b: at('assist', 'g_card', 0.4), fit: 4, url: `${DSH}/transactions`, who: 'ai', what: { vi: 'Ra lệnh', en: 'Command' },
    subs: [{ vi: '“Mở hồ sơ gian lận cho đơn này và giao cho tôi.”', en: '“Open a fraud case for this order and assign it to me.”' }] });
  scr({ id: 'g_ok', clip: 'assist', a: at('assist', 'g_card', -0.1), b: at('assist', 'g_end', 0), fit: 7.5, url: `${DSH}/cases`, who: 'ai', what: { vi: 'Đồng ý', en: 'Agree' }, chimes: ['g_done'],
    callouts: [{ at: 'g_done', tag: { vi: 'ĐỒNG Ý', en: 'AGREE' }, kind: 'ai', text: { vi: 'Đã thực hiện · ghi nhật ký kiểm toán', en: 'Done · recorded in the audit log' } }],
    subs: [{ vi: 'Bấm Đồng ý: chạy bằng đúng quyền của bạn, ghi nhật ký kiểm toán.', en: 'Click Agree: it runs with your permissions and is audited.' }, { vi: 'Hồ sơ đã mở và giao — AI làm thao tác, con người quyết định.', en: 'The case is open and assigned — AI does the work, people decide.' }] });

  chap('05', 'ops', { vi: 'Vận hành cả nền tảng', en: 'Run the whole platform' }, { vi: 'Một bảng điều khiển và một trợ lý cho đội vận hành NoosGuard.', en: 'One console and one assistant for the NoosGuard operations team.' });
  scr({ id: 'o_ai', clip: 'ops', a: at('ops', 'overview', -0.3), b: at('ops', 'o_end', 0), fit: 7, url: ADM, who: 'ops', what: { vi: 'Trợ lý vận hành', en: 'Ops assistant' },
    callouts: [{ at: 0.55, tag: 'OPS AI', kind: 'ops', text: { vi: 'Đọc sức khỏe toàn nền tảng', en: 'Reads the whole platform’s health' } }],
    subs: [{ vi: 'Tổng quan toàn nền tảng — trợ lý vận hành chỉ ra việc cần chú ý hôm nay.', en: 'The whole platform at a glance — the ops assistant points out what needs attention.' }] });
  scr({ id: 'o_tour', clip: 'ops', a: at('ops', 'accounts', -0.3), b: at('ops', 'end', 0), fit: 9, url: ADM, who: 'ops', what: { vi: 'Quản trị', en: 'Administration' },
    subs: [{ vi: 'Doanh nghiệp · khóa Claude và quota · thống kê…', en: 'Businesses · Claude keys and quota · analytics…' }, { vi: '…sức khỏe máy chủ · kiểm thử E2E · nhật ký kiểm toán.', en: '…server health · E2E tests · the audit log.' }] });

  chapter = null;
  card('stats', 5.4, `<div class="k" data-in="0">${L({ vi: 'NoosAI · số liệu thật từ Sandbox Lab', en: 'NoosAI · real numbers from the Sandbox Lab' })}</div><h2 data-in="0.12">${L({ vi: 'Chặn trước khi tiền đi', en: 'Stopped before money moves' })}</h2><div class="stats" data-in="0.35">
    <div class="stat"><b>${n.cardTesting}</b><span>${L({ vi: 'lượt dò thẻ bị chặn', en: 'card-testing attempts stopped' })}</span><small>${L({ vi: 'botnet, nhiều thiết bị', en: 'botnet, many devices' })}</small></div>
    <div class="stat"><b>${n.ato}</b><span>${L({ vi: 'lần chiếm tài khoản bị chặn', en: 'account takeovers stopped' })}</span><small>${L({ vi: 'mật khẩu đúng, thiết bị sai', en: 'right password, wrong device' })}</small></div>
    <div class="stat"><b>${n.shield}</b><span>${L({ vi: 'cảnh báo NoosShield', en: 'NoosShield alerts' })}</span><small>${L({ vi: 'script đánh cắp thẻ', en: 'card-skimming script' })}</small></div>
    <div class="stat"><b>9/9</b><span>${L({ vi: 'hành trình E2E đạt', en: 'E2E journeys passed' })}</span><small>${L({ vi: 'trên địa chỉ thật', en: 'on the live addresses' })}</small></div></div>`);
  card('outro', 5.5, `<img class="logo" data-in="0" src="${LOGO}" style="height:96px"><h1 data-in="0.15" style="font-size:132px">NoosGuard</h1><div class="rule" data-in="0.35"></div>
    <div class="line" data-in="0.5">${L({ vi: 'Dùng thử ngay: dash.noosguard.workers.dev · tài khoản trong Hướng dẫn sử dụng', en: 'Try it now: dash.noosguard.workers.dev · accounts in the user guide' })}</div>
    <div class="pills" data-in="0.75"><span class="pill on">NoosID</span><span class="pill">NoosShield</span><span class="pill">NoosPulse</span><span class="pill">NoosAI</span><span class="pill">${L(WHO.ai)}</span><span class="pill">API</span></div>`, { hideBrand: true });
  return S;
}

/* ── Promo cut (CUT=promo): a short product film for social posts ─────
   No deployment chapter and no chapter cards: a hook, the six layers, one
   feature per beat on the real recorded product, the real Lab numbers, a CTA.
   Recorded with the English UI (RAW=…/raw-en, LANG_FILM=en, TARGET≈75). */
function promoStoryboard(n) {
  const S = [];
  let chapter = null;
  const card = (id, dur, html, o = {}) => S.push({ id, type: 'card', dur, html, chapter, ...o });
  const scr = (o) => S.push({ type: 'screen', layout: 'wide', zoom: true, chapter, ...o, who: WHO[o.who], what: o.what });
  const beat = (num, t) => (chapter = { n: num, t });

  card('p_hook', 3.6, `<img class="logo" data-in="0" src="${LOGO}" style="height:96px"><h2 data-in="0.15" style="font-size:104px">Fraud moves in milliseconds.</h2><div class="rule" data-in="0.55"></div>
    <div class="line" data-in="0.75" style="font-size:40px">NoosGuard checks every payment <em>before</em> the money moves.</div>`, { hideBrand: true });
  card('p_how', 5.4, `<div class="k" data-in="0">The AI trust layer next to Stripe &amp; PayPal</div><h2 data-in="0.1">Six layers. Every verdict explained.</h2>
    <div class="how" data-in="0.3"><div class="rail"></div><div class="pulse"></div>
      <div class="s"><i>01</i><b>NoosPulse</b><span>botnets, card testing, block lists</span></div>
      <div class="s"><i>02</i><b>Device signature</b><span>a P-256 key signs the exact order</span></div>
      <div class="s"><i>03</i><b>NoosID</b><span>the owner approves with a passkey</span></div>
      <div class="s"><i>04</i><b>NoosShield</b><span>foreign scripts on the checkout</span></div>
      <div class="s ai"><i>05</i><b>NoosAI</b><span>models + networks, explained</span></div>
      <div class="s ai"><i>06</i><b>People + AI</b><span>the assistant proposes, a person agrees</span></div>
    </div>
    <div class="verdicts" data-in="3.6"><span style="color:#0f8a45">ALLOW</span><span style="color:#b26e00">HOLD FOR A HUMAN</span><span style="color:#d4343a">DENY</span></div>`);

  beat('01', 'Shoppers');
  scr({ id: 'p_buy', clip: 'shop', a: at('shop', 'pay', -7), b: at('shop', 'waiting', 1.4), fit: 4.5, url: AMZ, who: 'ind', what: 'Checkout',
    subs: [{ en: 'A $322.92 order on a real shop. NoosGuard asks the owner to confirm.' }] });
  scr({ id: 'p_ok', clip: 'phone', layout: 'phone', zoom: false, a: at('phone', 'request', -0.3), b: at('phone', 'approved', 1.2), fit: 5, url: '', who: 'ind', what: 'NoosID passkey', chimes: ['approved'],
    callouts: [{ at: 'approved', tag: 'NOOSID', kind: 'ok', text: { en: 'Signed: exactly $322.92 · Amazoo' } }],
    subs: [{ en: 'One tap with a passkey. No passwords, no SMS codes to steal.' }] });

  beat('02', 'Businesses');
  scr({ id: 'p_dec', clip: 'biz', a: at('biz', 'tx', -0.5), b: at('biz', 'decision', 0.4), fit: 5, url: `${DSH}/transactions`, who: 'biz', what: 'Every payment scored',
    subs: [{ en: 'Every payment gets a verdict and a risk score, live, before the money moves.' }] });
  scr({ id: 'p_lab', clip: 'biz', a: at('biz', 'lab_start', -0.3), b: at('biz', 'lab_respond', 0.8), fit: 6, url: `${DSH}/lab`, who: 'biz', what: 'Sandbox Lab',
    callouts: [{ at: 'lab_end', tag: 'NOOSPULSE', kind: 'deny', text: { en: `${n.cardTesting} card tests stopped` } }],
    subs: [{ en: 'A botnet tests stolen cards. NoosPulse stops it before the bank and blocks the devices.' }] });

  beat('03', 'NoosAI');
  scr({ id: 'p_ring', clip: 'biz', a: at('biz', 'ring', -9), b: at('biz', 'ring', 3.2), fit: 5.5, url: `${DSH}/network`, who: 'biz', what: 'Fraud rings',
    callouts: [{ at: 'ring', tag: 'NOOSAI', kind: 'ai', text: { en: 'A high-risk ring, and why' } }],
    subs: [{ en: 'NoosAI links shared devices and cards to expose fraud rings, and explains each one.' }] });

  beat('04', 'AI assistant');
  scr({ id: 'p_ask', clip: 'assist', a: at('assist', 'g_ask', -0.6), b: at('assist', 'g_card', 0.4), fit: 3.5, url: `${DSH}/transactions`, who: 'ai', what: 'Just ask',
    subs: [{ en: '“Open a fraud case for this order and assign it to me.”' }] });
  scr({ id: 'p_agree', clip: 'assist', a: at('assist', 'g_card', -0.1), b: at('assist', 'g_end', 0), fit: 6, url: `${DSH}/cases`, who: 'ai', what: 'Then Agree', chimes: ['g_done'],
    callouts: [{ at: 'g_done', tag: 'AGREE', kind: 'ai', text: { en: 'Done · in the audit log' } }],
    subs: [{ en: 'The assistant prepares it. You click Agree. It runs with your permissions.' }] });

  beat('05', 'Operations');
  scr({ id: 'p_ops', clip: 'ops', a: at('ops', 'o_read', -1), b: at('ops', 'o_end', 0), fit: 5.5, url: ADM, who: 'ops', what: 'Ops assistant',
    callouts: [{ at: 0.55, tag: 'OPS AI', kind: 'ops', text: { en: 'Reads the whole platform’s health' } }],
    subs: [{ en: 'One console for the platform team, with an assistant that flags what needs attention.' }] });

  chapter = null;
  card('p_stats', 4.6, `<div class="k" data-in="0">Measured in our Sandbox Lab</div><h2 data-in="0.12">Stopped before money moves</h2><div class="stats" data-in="0.35">
    <div class="stat"><b>${n.cardTesting}</b><span>card-testing attempts stopped</span><small>botnet, many devices</small></div>
    <div class="stat"><b>${n.ato}</b><span>account takeovers stopped</span><small>right password, wrong device</small></div>
    <div class="stat"><b>${n.shield}</b><span>NoosShield alerts</span><small>card-skimming script</small></div>
    <div class="stat"><b>9/9</b><span>end-to-end journeys passed</span><small>on the live product</small></div></div>`);
  card('p_cta', 5.2, `<img class="logo" data-in="0" src="${LOGO}" style="height:96px"><h1 data-in="0.15" style="font-size:132px">NoosGuard</h1><div class="rule" data-in="0.35"></div>
    <div class="line" data-in="0.5" style="font-size:40px">Human centered. AI powered.</div>
    <div class="line" data-in="0.75">Live now · site.noosguard.workers.dev</div>
    <div class="pills" data-in="0.95"><span class="pill on">NoosID</span><span class="pill">NoosShield</span><span class="pill">NoosPulse</span><span class="pill">NoosAI</span><span class="pill">AI assistant</span><span class="pill">API</span></div>`, { hideBrand: true });
  return S;
}

/* ── Loading frames are cut: a scene keeps its intended visible length ── */
function segmentsOf(s) {
  const skips = (clips[s.clip]?.skips ?? []).filter(([x, y]) => y > s.a && x < s.b + 30).sort((p, q) => p[0] - q[0]);
  let b = s.b;
  for (const [x, y] of skips) if (x < b && y > s.a) b += Math.min(y, b) - Math.max(x, s.a);
  const segs = [];
  let cur = s.a;
  for (const [x, y] of skips) {
    if (y <= cur || x >= b) continue;
    if (x > cur) segs.push([cur, x]);
    cur = Math.max(cur, y);
  }
  if (cur < b) segs.push([cur, b]);
  return segs;
}
const rawLen = (s) => segmentsOf(s).reduce((a, [x, y]) => a + (y - x), 0);
/** Film offset (raw seconds of kept material) → raw time. */
function rawAt(s, u) {
  for (const [x, y] of s.segs) {
    if (u <= y - x) return x + u;
    u -= y - x;
  }
  const last = s.segs[s.segs.length - 1];
  return last ? last[1] : s.b;
}
/** Raw time → film offset, or null when it falls in a cut. */
function filmAt(s, T) {
  let acc = 0;
  for (const [x, y] of s.segs) {
    if (T < x) return null;
    if (T <= y) return acc + (T - x);
    acc += y - x;
  }
  return null;
}

/* ── Fit to exactly TARGET seconds ───────────────────────────────────── */
function fitToTarget(S) {
  const cards = S.filter((s) => s.type === 'card');
  const screens = S.filter((s) => s.type === 'screen');
  const fixed = cards.reduce((a, s) => a + s.dur, 0);
  const want = TARGET + (S.length - 1) * XF - fixed;
  const base = screens.reduce((a, s) => a + s.fit, 0);
  const k = want / base;
  for (const s of screens) {
    s.segs = segmentsOf(s);
    const d = Math.round(s.fit * k * FPS) / FPS;
    s.speed = rawLen(s) / d;
    s.dur = d;
  }
  // absorb the frame rounding into the outro
  const total = S.reduce((a, s) => a + s.dur, 0) - (S.length - 1) * XF;
  const outro = S[S.length - 1];
  outro.dur = Math.round((outro.dur + (TARGET - total)) * FPS) / FPS;
  return k;
}

/* ── Per-frame state ─────────────────────────────────────────────────── */
function layoutFor(s, c) {
  const vw = c.viewport.width, vh = c.viewport.height;
  if (s.layout === 'phone') {
    const h = 800, w = Math.round((h * vw) / vh);
    return { kind: 'phone', x: Math.round((1920 - w) / 2), y: 126, w, h, screenW: w, vw };
  }
  // The content window sits between the top band (brand, tag, steps: ≤ 100px) and the
  // subtitle band (≥ 965px), with the right margin kept for callouts: nothing overlaps.
  const w = 1400, sh = Math.round((w * vh) / vw);
  return { kind: 'browser', x: 228, y: 120, w, h: sh + 40, screenW: w, vw, top: 40 };
}
function subAt(lines, lt, dur) {
  if (!lines?.length) return null;
  const t0 = 0.3, t1 = dur - 0.4;
  const w = lines.map((l) => 12 + L(l).length);
  const total = w.reduce((a, b) => a + b, 0);
  let acc = t0;
  for (let i = 0; i < lines.length; i++) {
    const a = acc, b = acc + ((t1 - t0) * w[i]) / total;
    acc = b;
    if (lt >= a && lt < b) return { text: L(lines[i]), o: Math.min(1, (lt - a) / 0.2, (b - lt) / 0.2) };
  }
  return null;
}
function sceneStates(s, start) {
  const common = (lt) => ({ T: start + lt, total: TARGET, chapter: s.chapter });
  if (s.type === 'card') {
    const n = Math.round(s.dur * FPS);
    return {
      states: Array.from({ length: n }, (_, i) => {
        const lt = i / FPS;
        return { ...common(lt), card: { html: s.html, t: lt, out: Math.max(0, (lt - (s.dur - XF)) / XF), cls: s.cls ?? '', hideBrand: s.hideBrand }, chapter: s.chapter };
      }),
      events: [],
    };
  }
  const c = clips[s.clip];
  const dur = s.dur;
  const n = Math.round(dur * FPS);
  const Lo = layoutFor(s, c);
  const sx = Lo.screenW / Lo.vw;
  const events = [...c.clicks.map((e) => ({ ...e, kind: 'click' })), ...c.keys.map((e) => ({ ...e, kind: e.kind }))].filter((e) => e.t >= s.a - 1 && e.t <= (s.segs?.at(-1)?.[1] ?? s.b) + 1);
  const lastClickBefore = (t) => {
    let p = null;
    for (const e of c.clicks) if (e.t <= t) p = e;
    return p;
  };
  let zs = 1, zx = Lo.vw / 2, zy = (Lo.vw * 9) / 32;
  const out = [];
  for (let i = 0; i < n; i++) {
    const lt = i / FPS;
    const T = rawAt(s, lt * s.speed);
    let tz = 1, tx = zx, ty = zy;
    // Spotlight: a recorded focus box, held for `hold` seconds of film time.
    // A focus ends after its hold, or at the next click (the page may change under it).
    const fz = (c.focus ?? [])
      .map((f) => {
        const nextClick = c.clicks.find((k) => k.t > f.t + 0.3);
        const endRaw = nextClick ? filmAt(s, nextClick.t) : null;
        const lt0 = (filmAt(s, f.t) ?? -99) / s.speed;
        const lt1 = Math.min(lt0 + f.hold, endRaw != null ? endRaw / s.speed : Infinity);
        return { ...f, lt0, hold: Math.max(0, lt1 - lt0) };
      })
      .filter((f) => lt >= f.lt0 - 0.15 && lt <= f.lt0 + f.hold).pop();
    const focusState = fz ? { x: fz.x, y: fz.y, w: fz.w, h: fz.h, o: Math.min(1, (lt - fz.lt0 + 0.15) / 0.3, (fz.lt0 + fz.hold - lt) / 0.3) } : null;
    if (fz && Lo.kind !== 'phone') {
      tz = Math.max(1.12, Math.min(1.6, Math.min((Lo.vw * 0.55) / fz.w, (Lo.vw * 0.5625 * 0.55) / fz.h)));
      tx = fz.x + fz.w / 2;
      ty = fz.y + fz.h / 2;
    } else if (s.zoom) {
      const busy = events.some((e) => e.t >= T - 0.9 * Math.max(1, s.speed) && e.t <= T + 0.4 * Math.max(1, s.speed));
      const cl = lastClickBefore(T + 0.4 * Math.max(1, s.speed));
      if (busy && cl) {
        tz = 1.5;
        tx = cl.x;
        ty = cl.y;
      }
    }
    const k1 = 1 - Math.exp(-(1 / FPS) * 3.0), k2 = 1 - Math.exp(-(1 / FPS) * 2.4);
    zs += (tz - zs) * k1;
    zx += (tx - zx) * k2;
    zy += (ty - zy) * k2;
    // 3D: fly in from the left-back, float, fly out to the right-back
    const ein = easeIO(Math.min(1, lt / 0.9));
    const eout = easeIO(Math.max(0, (lt - (dur - 0.65)) / 0.65));
    const flat = Math.min(1, (zs - 1) / 0.35);
    const calm = 1 - flat * 0.85;
    const phone = Lo.kind === 'phone';
    const rx = (10 * (1 - ein) + 1.6 + 0.45 * Math.sin(lt / 2.1)) * calm + 6 * eout;
    const ry = (-34 * (1 - ein) + (phone ? 7 : -3.5) + 1.0 * Math.sin(lt / 2.9)) * calm + 30 * eout;
    const rz = (phone ? -1.0 : 0.3) * calm;
    const tzv = -520 * (1 - ein) - 460 * eout;
    const txv = -260 * (1 - ein) + 300 * eout;
    const tyv = 50 * (1 - ein) + 3 * Math.sin(lt / 1.7);
    const cur = cursorAt(c, T);
    const down = c.clicks.some((k) => T - k.t >= 0 && T - k.t < 0.1);
    const ripples = c.clicks.filter((k) => T - k.t >= 0 && T - k.t < 0.55 * Math.max(1, s.speed)).map((k) => ({ x: k.x, y: k.y, age: (T - k.t) / Math.max(1, s.speed) }));
    const pastes = c.keys.filter((k) => k.kind === 'paste' && T - k.t > -0.15 && T - k.t < 1.0);
    const tagP = Math.min(1, Math.max(0, (lt - 0.35) / 0.5));
    const callouts = (s.callouts ?? []).map((co) => {
      const t0 = typeof co.at === 'number' ? co.at * dur : (filmAt(s, at(s.clip, co.at)) ?? filmAt(s, at(s.clip, co.at) + 0.01) ?? 0) / s.speed;
      return { tag: typeof co.tag === 'string' ? co.tag : L(co.tag), kind: co.kind, text: L(co.text), p: (lt - t0) / 0.45, out: Math.max((lt - (t0 + 3.2)) / 0.4, eout * 2) };
    }).filter((c) => c.p > 0 && c.out < 1);
    out.push({
      ...common(lt),
      dev: { kind: Lo.kind, x: Lo.x, y: Lo.y, w: Lo.w, h: Lo.h, screenW: Lo.screenW, vw: Lo.vw, url: s.url, src: `file://${path.join(c.dir, frameAt(c, T))}`, rx, ry, rz, tz: tzv, tx: txv, ty: tyv, o: ein >= 1 && eout <= 0 ? 1 : 0.98 * Math.min(1, lt / 0.3) * (1 - eout * 0.6) },
      cam: { s: zs, fx: zx, fy: zy },
      cursor: cur ? { x: cur.x, y: cur.y, show: true, down } : null,
      ripples,
      subtitle: subAt(s.subs, lt, dur),
      callouts,
      focus: focusState,
      steps: s.steps ? { items: s.steps.items.map((x) => L(x)), active: s.steps.at.reduce((acc, [m, i]) => ((typeof m === 'number' ? lt >= m * dur : lt >= (filmAt(s, at(s.clip, m)) ?? 0) / s.speed) ? i : acc), s.steps.at[0][1]), o: Math.min(1, lt / 0.4) * (1 - eout) } : null,
      tag: s.who ? { who: L(s.who), kind: s.who.kind, what: L(s.what ?? ''), p: tagP, hide: eout } : null,
      keycap: pastes.length ? { p: (T - pastes[0].t + 0.15) / 0.25, out: (T - pastes[0].t - 0.75) / 0.25 } : null,
    });
  }
  const evs = events.map((ev) => ({ f: filmAt(s, ev.t), type: ev.kind })).filter((ev) => ev.f != null).map((ev) => ({ t: ev.f / s.speed, type: ev.type }));
  for (const m of s.chimes ?? []) if (has(s.clip, m)) {
    const f = filmAt(s, at(s.clip, m));
    if (f != null) evs.push({ t: f / s.speed, type: 'chime' });
  }
  return { states: out, events: evs };
}

/* ── Render ──────────────────────────────────────────────────────────── */
const ff = (args) => execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const numbers = await liveNumbers();
console.log('numbers', numbers);
const S = process.env.CUT === 'promo' ? promoStoryboard(numbers) : storyboard(numbers);
const k = fitToTarget(S);
const starts = [];
{
  let acc = 0;
  for (const s of S) {
    starts.push(acc);
    acc += s.dur - XF;
  }
}
if (process.env.DRY) {
  for (const s of S) console.log(`${s.id.padEnd(12)} ${s.dur.toFixed(2)}s${s.type === 'screen' ? `  speed ${s.speed.toFixed(2)}  raw ${rawLen(s).toFixed(1)}s` : ''}`);
  console.log(`stretch ${k.toFixed(3)}  TOTAL ${(S.reduce((a, s) => a + s.dur, 0) - (S.length - 1) * XF).toFixed(3)}s`);
  process.exit(0);
}
const b = await chromium.launch({ executablePath: CHROME, args: ['--allow-file-access-from-files', '--disable-web-security'] });
const WORKERS = Number(process.env.WORKERS ?? 3);
const pages = [];
for (let i = 0; i < WORKERS; i++) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`file://${path.join(HERE, 'stage.html')}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  pages.push(p);
}
if (process.env.PREVIEW) {
  for (const item of process.env.PREVIEW.split(',')) {
    const [id, sec] = item.split('@');
    const i = S.findIndex((x) => x.id === id);
    const { states } = sceneStates(S[i], starts[i]);
    const st = states[Math.min(states.length - 1, Math.round(Number(sec) * FPS))];
    await pages[0].evaluate((x) => window.render(x), st);
    await pages[0].screenshot({ path: path.join(WORK, `preview-${id}-${sec}.png`) });
    console.log('preview', id, sec);
  }
  await b.close();
  process.exit(0);
}
const parts = [];
const timeline = [];
const overlaps = [];
for (let si = 0; si < S.length; si++) {
  const s = S[si];
  const mp4 = path.join(WORK, `${LANG}-scene-${s.id}.mp4`);
  const { states, events } = sceneStates(s, starts[si]);
  if (!fs.existsSync(mp4) || process.env.REBUILD) {
    const dir = path.join(WORK, `f-${s.id}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir);
    const per = Math.ceil(states.length / WORKERS);
    await Promise.all(
      pages.map(async (p, w) => {
        for (let i = w * per; i < Math.min(states.length, (w + 1) * per); i++) {
          const hits = await p.evaluate((st) => window.render(st), states[i]);
          if (hits?.length) overlaps.push(`${s.id}@${(i / FPS).toFixed(2)}: ${hits.join(',')}`);
          await p.screenshot({ path: path.join(dir, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
        }
      }),
    );
    ff(['-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', mp4]);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  parts.push({ file: mp4, dur: states.length / FPS });
  timeline.push({ id: s.id, dur: states.length / FPS, events });
  console.log(`scene ${s.id} ${(states.length / FPS).toFixed(2)}s`);
}
await b.close();
if (overlaps.length) {
  console.error(`OVERLAP: ${overlaps.length} frames, e.g.`, overlaps.slice(0, 12));
  if (!process.env.ALLOW_OVERLAP) process.exit(3);
}

/* ── Join, score, mux ─────────────────────────────────────────────────── */
const total = parts.reduce((a, p) => a + p.dur, 0) - (parts.length - 1) * XF;
const sounds = [];
let acc = 0;
timeline.forEach((sc, i) => {
  if (i > 0) sounds.push({ t: Math.max(0, acc - 0.3), type: 'whoosh' });
  for (const e of sc.events) {
    if (e.t > sc.dur - XF * 0.7) continue;
    const t = acc + e.t;
    if (e.type === 'paste') sounds.push({ t, type: 'key' }, { t: t + 0.07, type: 'key' });
    else sounds.push({ t, type: e.type === 'click' ? 'click' : e.type === 'chime' ? 'chime' : 'key' });
  }
  acc += sc.dur - XF;
});
fs.writeFileSync(path.join(WORK, `${LANG}-events.json`), JSON.stringify(sounds));
let chain = '';
let last = '[0:v]';
let off = 0;
for (let i = 1; i < parts.length; i++) {
  off += parts[i - 1].dur - XF;
  const lab = i === parts.length - 1 ? '[vx]' : `[x${i}]`;
  chain += `${last}[${i}:v]xfade=transition=fade:duration=${XF}:offset=${off.toFixed(4)}${lab};`;
  last = lab;
}
chain += `[vx]fade=t=in:st=0:d=0.4,fade=t=out:st=${(total - 0.7).toFixed(3)}:d=0.7,format=yuv420p[v]`;
const silent = path.join(WORK, `${LANG}-video.mp4`);
ff([...parts.flatMap((p) => ['-i', p.file]), '-filter_complex', chain, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-r', String(FPS), '-movflags', '+faststart', silent]);
const wav = path.join(WORK, `${LANG}-soundtrack.wav`);
execFileSync(PYTHON, ['-I', path.join(HERE, 'audio2.py'), total.toFixed(3), path.join(WORK, `${LANG}-events.json`), wav], { stdio: 'inherit' });
ff(['-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(3), '-movflags', '+faststart', '-metadata', `title=${process.env.CUT === 'promo' ? 'NoosGuard — the AI trust layer for payments' : 'NoosGuard — Imagine the Future Workspace'}`, OUT]);
console.log(`total ${total.toFixed(3)}s, ${sounds.filter((x) => x.type === 'click').length} clicks, ${sounds.filter((x) => x.type === 'chime').length} chimes → ${OUT}`);
