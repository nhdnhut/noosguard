/* Renders the NoosGuard film frame by frame from the recorded material.
   Each output frame is a pure function of time: the screen image recorded at
   that instant, the cursor evaluated on its logged curve, the camera eased
   toward what the hand is doing, headlines and callouts placed in time — so
   there is no lag or jitter whatever the speed of the machine. Scenes are
   rendered to their own clips and joined with crossfades; the soundtrack is
   synthesised with the clicks, keys and pastes at their exact frames.

   Usage: RAW=dir WORK=dir OUT=file.mp4 FFMPEG=… PYTHON=… CHROME=… OWNER_PW=… node e2e/promo3/compose.mjs */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const { RAW, WORK, OUT, FFMPEG, PYTHON, CHROME, OWNER_PW } = process.env;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const FPS = 30;
const XF = 0.45;
fs.mkdirSync(WORK, { recursive: true });

/* ── Material ─────────────────────────────────────────────────────────── */
const clips = {};
for (const name of fs.readdirSync(RAW)) {
  const p = path.join(RAW, name, 'log.json');
  if (!fs.existsSync(p)) continue;
  const log = JSON.parse(fs.readFileSync(p, 'utf8'));
  log.frames.sort((a, b) => a.t - b.t);
  log.ts = log.frames.map((f) => f.t);
  log.dir = path.join(RAW, name);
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

/* ── Real numbers for the AI chapter (from the live API) ──────────────── */
async function liveNumbers() {
  const D = 'https://dash.noosguard.workers.dev';
  const T = '7310bc5f-744f-4bed-9f26-27e995d4eab6';
  const r = await fetch(`${D}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: JSON.stringify({ email: 'owner@amazoo.local', password: OWNER_PW }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const get = async (p) => (await fetch(`${D}/api${p}${p.includes('?') ? '&' : '?'}tenant=${T}&mode=test`, { headers: { cookie } })).json();
  const lab = await get('/lab');
  const ml = await get('/ml');
  const latest = (s) => lab.runs.find((x) => x.scenario === s && x.status === 'DONE')?.stats ?? {};
  const ct = latest('card_testing');
  const ato = latest('ato');
  const base = latest('baseline');
  const sk = latest('skimmer');
  // The model actually deciding (champion), else the most recent one with a validation result.
  const withAuc = (ml.models ?? []).filter((m) => m.metrics?.validation?.auc != null);
  const best = withAuc.find((m) => m.status === 'CHAMPION') ?? withAuc[0];
  const v = best?.metrics?.validation ?? {};
  return {
    cardTesting: ct.attempts ? `${ct.attackStopped}/${ct.attempts}` : '—',
    ato: ato.attempts ? `${ato.takeoversStopped ?? ato.denied ?? 0}/${ato.attempts}` : '—',
    shield: sk.shieldAlerts != null ? String(sk.shieldAlerts) : '—',
    exposed: sk.exposedCards != null ? String(sk.exposedCards) : '—',
    friction: base.legitOrders ? `${Math.round((100 * (base.legitHeld ?? 0)) / base.legitOrders)}%` : null,
    auc: v.auc != null ? v.auc.toFixed(3) : '—',
    recall: v.recallAt08 != null ? `${Math.round(v.recallAt08 * 100)}%` : v.recall != null ? `${Math.round(v.recall * 100)}%` : null,
    model: best?.version ?? '',
    validationN: v.n ?? null,
  };
}

/* ── Storyboard ──────────────────────────────────────────────────────── */
const LOGO = 'https://site.noosguard.workers.dev/noos-mark-sky.png';
const at = (clip, mark, off = 0) => clips[clip].marks[mark] + off;
function storyboard(n) {
  const S = [];
  const card = (id, dur, html) => S.push({ id, type: 'card', dur, html });
  const scr = (o) => S.push({ type: 'screen', layout: 'wide', zoom: true, callouts: [], ...o });
  const chapter = (id, num, title, sub) =>
    card(id, 2.6, `<div class="num" data-in="0">${num}</div><div class="ch" data-in="0.15">${title}</div><div class="chsub" data-in="0.35">${sub}</div>`);

  card('intro', 4.6, `<img class="logo" data-in="0" src="${LOGO}"><h1 data-in="0.25">NoosGuard</h1><div class="tag" data-in="0.6">HUMAN CENTERED. AI POWERED.</div><div class="line" data-in="1.0">Hạ tầng niềm tin cho mọi giao dịch số — đang chạy thật.</div>`);
  card('pillars', 5, `<div class="tag" data-in="0" style="margin:0">AN NINH THANH TOÁN TRỌN VÒNG</div><div class="pills"><span class="pill detect" data-in="0.3">PHÁT HIỆN</span><span class="pill prevent" data-in="0.55">NGĂN CHẶN</span><span class="pill respond" data-in="0.8">PHẢN ỨNG &amp; TRUY VẾT</span></div><div class="line" data-in="1.2">Cho doanh nghiệp vừa và nhỏ, sàn thương mại lớn và từng người mua.</div>`);

  chapter('ch1', '01', 'Một cửa hàng gắn NoosGuard', 'Đăng ký → thêm site → tạo khóa → nối cửa hàng. Không sửa một dòng mã.');
  scr({ id: 'signup', clip: 'biz', a: at('biz', 'signup', 0.4), b: at('biz', 'onboarding', 0.8), speed: 2.1, url: 'dash.noosguard.workers.dev/admin/signup',
    kicker: 'Doanh nghiệp · Lumen Merch', title: 'Đăng ký tài khoản doanh nghiệp', callouts: [{ at: 1.0, dur: 4, kind: 'info', tag: 'TEST', text: 'Mở ngay ở chế độ test — chưa có tiền thật nào đi qua.' }] });
  scr({ id: 'onboard', clip: 'biz', a: at('biz', 'onboarding', 0.6), b: at('biz', 'key', 2.0), speed: 1.7, url: 'dash.noosguard.workers.dev/admin/onboarding',
    kicker: 'Thiết lập', title: 'Thêm site và tạo khóa API', callouts: [{ at: 0.6, dur: 3.6, kind: 'info', tag: 'SITE', text: 'Thêm site → địa chỉ cửa hàng tự được phép dùng noosguard.js.' }, { at: 4.6, dur: 4, kind: 'respond', tag: 'BẢO MẬT', text: 'Khóa bí mật chỉ hiện một lần — NoosGuard chỉ lưu bản băm.' }] });
  scr({ id: 'webhook', clip: 'biz', a: at('biz', 'integrations', -0.4), b: at('biz', 'integrations_done', 0.3), speed: 1.9, url: 'dash.noosguard.workers.dev/admin/integrations',
    kicker: 'API & webhook', title: 'Webhook có chữ ký cho cửa hàng', callouts: [{ at: 0.8, dur: 4.4, kind: 'info', tag: 'HMAC', text: 'Mọi quyết định được đẩy về cửa hàng, ký HMAC-SHA256.' }] });
  scr({ id: 'connect', clip: 'merchadmin', a: at('merchadmin', 'ngc', -0.2), b: at('merchadmin', 'connected', 1.8), speed: 1.55, url: 'merch.noosguard.workers.dev/admin/noosguard',
    kicker: 'Quản trị cửa hàng', title: 'Dán khóa — kiểm tra — bảo vệ bật ngay', callouts: [{ at: 1.2, dur: 5, kind: 'prevent', tag: 'KẾT NỐI', text: 'Cửa hàng hỏi NoosGuard trước khi nhận khóa, rồi mã hoá AES-256-GCM.' }] });
  scr({ id: 'traffic', clip: 'biz', a: at('biz', 'traffic', -1.4), b: at('biz', 'traffic', 2.4), speed: 1, url: 'dash.noosguard.workers.dev/admin/onboarding', zoom: false,
    kicker: 'Dashboard NoosGuard', title: 'Đã nhận yêu cầu đầu tiên từ cửa hàng', callouts: [{ at: 0.5, dur: 3, kind: 'info', tag: 'LIVE', text: 'Kết nối xác nhận trong vài giây.' }] });
  scr({ id: 'buy', clip: 'buyer', a: at('buyer', 'home', -0.2), b: at('buyer', 'checked', 1.6), speed: 1.85, url: 'merch.noosguard.workers.dev',
    kicker: 'Người mua · cửa hàng merch', title: 'Mua hàng như mọi ngày', callouts: [{ at: 'end-4.2', dur: 3.8, kind: 'prevent', tag: 'THIẾT BỊ', text: 'Trình duyệt ký đơn hàng bằng khóa P-256 — NoosGuard cho qua.' }] });
  scr({ id: 'pay', clip: 'buyer', a: at('buyer', 'stripe', -0.2), b: at('buyer', 'paid', 1.6), speed: 2.3, url: 'checkout.stripe.com',
    kicker: 'Stripe · chế độ test', title: 'Thanh toán thẻ — sau khi đã an toàn', callouts: [{ at: 0.8, dur: 3.6, kind: 'info', tag: 'TEST', text: 'Thẻ 4242: không trừ tiền thật.' }] });
  scr({ id: 'decision', clip: 'biz', a: at('biz', 'transactions', 0.7), b: at('biz', 'decision', 4.6), speed: 1.45, url: 'dash.noosguard.workers.dev/admin/transactions',
    kicker: 'Dashboard của Lumen Merch', title: 'Đơn vừa mua — và vì sao được cho qua', callouts: [{ at: 'end-4.4', dur: 4, kind: 'ai', tag: 'GIẢI THÍCH', text: 'Từng lớp kiểm tra hiện rõ. Không hộp đen.' }] });
  scr({ id: 'delivered', clip: 'biz', a: at('biz', 'deliveries', -0.6), b: at('biz', 'deliveries', 2.4), speed: 1, url: 'dash.noosguard.workers.dev/admin/integrations', zoom: false,
    kicker: 'Webhook', title: 'Đã giao kết quả về cửa hàng', callouts: [{ at: 0.4, dur: 2.4, kind: 'prevent', tag: '200 OK', text: 'Cửa hàng nhận và xác minh chữ ký.' }] });

  chapter('ch2', '02', 'Người dùng: NoosID', 'Một passkey cho mọi giao dịch — không mật khẩu, không OTP.');
  scr({ id: 'link', clip: 'shop', a: at('shop', 'link', -0.2), b: at('shop', 'qr', 1.2), speed: 1.2, url: 'amazoo.noosguard.workers.dev/account/security',
    kicker: 'Sàn Amazoo', title: 'Liên kết NoosID bằng mã QR', callouts: [{ at: 0.6, dur: 2.4, kind: 'info', tag: 'QR', text: 'Quét bằng điện thoại để liên kết.' }] });
  scr({ id: 'amz', clip: 'shop', a: at('shop', 'product', -0.2), b: at('shop', 'waiting', 1.4), speed: 2.3, url: 'amazoo.noosguard.workers.dev',
    kicker: 'Sàn Amazoo', title: 'Đơn hàng chờ chủ thẻ duyệt', callouts: [{ at: 'end-3.2', dur: 3, kind: 'prevent', tag: 'NOOSID', text: 'Yêu cầu duyệt gửi tới điện thoại của chủ tài khoản.' }] });
  scr({ id: 'phone', clip: 'phone', layout: 'phone', zoom: false, a: at('phone', 'request', -0.3), b: at('phone', 'approved', 1.8), speed: 1.1, url: '',
    kicker: 'NoosID · điện thoại', title: 'Duyệt bằng Face ID', sub: 'Bạn thấy rõ số tiền, cửa hàng, mã đơn — và chính nội dung passkey ký. Khóa bí mật không rời thiết bị.' });

  chapter('ch3', '03', 'Phát hiện · Ngăn chặn · Phản ứng', 'Mô phỏng tấn công thật trên trang thanh toán — và cách NoosGuard xử lý.');
  scr({ id: 'skimmer', clip: 'sec', a: at('sec', 'skimmer_start', 0.6), b: at('sec', 'skimmer_respond', 0.8), speed: 1.25, url: 'dash.noosguard.workers.dev/admin/lab',
    kicker: 'NoosShield', title: 'Script đánh cắp thẻ bị phát hiện', callouts: [{ at: 1.2, dur: 4.2, kind: 'detect', tag: 'PHÁT HIỆN', text: `NoosShield bắt script lạ đọc ô số thẻ — ${n.shield} cảnh báo.` }, { at: 'end-3.4', dur: 3.2, kind: 'respond', tag: 'PHẢN ỨNG', text: `Chặn ngay ${n.exposed} thẻ đã bị lộ.` }] });
  scr({ id: 'checker', clip: 'sec', a: at('sec', 'checker_start', 0.6), b: at('sec', 'checker_respond', 0.8), speed: 1.55, url: 'dash.noosguard.workers.dev/admin/lab',
    kicker: 'NoosPulse', title: 'Botnet dò thẻ bị chặn theo thời gian thực', callouts: [{ at: 1.2, dur: 4.4, kind: 'prevent', tag: 'NGĂN CHẶN', text: `Chặn ${n.cardTesting} lượt dò thẻ trước khi chạm tới ngân hàng.` }, { at: 'end-3.2', dur: 3, kind: 'respond', tag: 'PHẢN ỨNG', text: 'Khóa các thiết bị của kẻ tấn công.' }] });
  scr({ id: 'ato', clip: 'sec', a: at('sec', 'ato_start', 0.6), b: at('sec', 'ato_end', 1.2), speed: 1.6, url: 'dash.noosguard.workers.dev/admin/lab',
    kicker: 'Ràng buộc thiết bị', title: 'Lộ mật khẩu vẫn không chiếm được tài khoản', callouts: [{ at: 0.8, dur: 4, kind: 'prevent', tag: 'NGĂN CHẶN', text: `Chặn ${n.ato} lần chiếm tài khoản: thiết bị lạ không thể ký.` }] });
  scr({ id: 'events', clip: 'sec', a: at('sec', 'events', -0.4), b: at('sec', 'events', 2.6), speed: 1, url: 'dash.noosguard.workers.dev/admin/events', zoom: false,
    kicker: 'Sự kiện bảo mật', title: 'Mọi bất thường trong một dòng thời gian', callouts: [{ at: 0.4, dur: 2.6, kind: 'detect', tag: 'CẢNH BÁO', text: 'Cảnh báo bất thường theo thời gian thực.' }] });
  scr({ id: 'audit', clip: 'ops', a: at('ops', 'audit', -0.4), b: at('ops', 'audit', 3), speed: 1, url: 'admin.noosguard.workers.dev/ops/audit', zoom: false,
    kicker: 'Quản trị nền tảng', title: 'Truy vết: ai đã làm gì, lúc nào', callouts: [{ at: 0.4, dur: 2.8, kind: 'respond', tag: 'TRUY VẾT', text: 'Nhật ký kiểm toán cho mọi hành động — cả khóa, kết nối và chặn.' }] });

  chapter('ch4', '04', 'AI hiệu quả đến đâu?', 'Số liệu thật từ mô hình và các lần mô phỏng tấn công.');
  card('stats', 6.2, `<div class="tag" data-in="0" style="margin:0">NOOSAI · SỐ LIỆU THẬT</div><div class="stats">
    <div class="stat" data-in="0.25"><b>${n.cardTesting}</b><span>lượt dò thẻ bị chặn</span><small>Botnet, nhiều thiết bị</small></div>
    <div class="stat" data-in="0.45"><b>${n.ato}</b><span>lần chiếm tài khoản bị chặn</span><small>Mật khẩu đúng, thiết bị sai</small></div>
    <div class="stat" data-in="0.65"><b>${n.shield}</b><span>cảnh báo NoosShield</span><small>Script đánh cắp thẻ trên trang</small></div>
    <div class="stat" data-in="0.85"><b>${n.auc}</b><span>AUC của mô hình đang chạy</span><small>${n.validationN ? `trên ${n.validationN} phiên kiểm định` : 'trên tập kiểm định'}</small></div></div>`);
  scr({ id: 'models', clip: 'sec', a: at('sec', 'models', -0.4), b: at('sec', 'noosai', 2.6), speed: 1.25, url: 'dash.noosguard.workers.dev/admin/models',
    kicker: 'NoosAI', title: 'Huấn luyện, so sánh, đưa lên có kiểm soát', callouts: [{ at: 0.6, dur: 3.6, kind: 'ai', tag: 'HAI NGƯỜI DUYỆT', text: 'Mô hình mới chạy song song (shadow) trước khi được duyệt.' }] });
  scr({ id: 'map', clip: 'sec', a: at('sec', 'map', -0.2), b: at('sec', 'map_vn', 0.6), speed: 1.45, url: 'dash.noosguard.workers.dev/admin/map', zoom: false,
    kicker: 'Bản đồ giao dịch', title: 'Thấy tấn công trên bản đồ thật', callouts: [{ at: 0.8, dur: 4, kind: 'detect', tag: 'ĐỐI CHIẾU', text: 'Cùng một thẻ ở hai nơi — NoosGuard nối chúng lại.' }] });

  card('outro', 6, `<img class="logo" data-in="0" src="${LOGO}" style="height:100px"><h1 data-in="0.2" style="font-size:104px">NoosGuard</h1><div class="tag" data-in="0.5">HUMAN CENTERED. AI POWERED.</div>
    <div class="pills"><span class="pill ok" data-in="0.8">NoosID</span><span class="pill ok" data-in="0.9">NoosShield</span><span class="pill ok" data-in="1.0">NoosPulse</span><span class="pill ok" data-in="1.1">NoosAI</span><span class="pill ok" data-in="1.2">API</span></div>
    <div class="line" data-in="1.5" style="font-size:22px;color:#8ea3c4">site.noosguard.workers.dev · by Noosforge · mọi cảnh trong phim đang chạy thật</div>`);
  return S;
}

/* ── Per-frame state ─────────────────────────────────────────────────── */
function layoutFor(s, c) {
  const vw = c.viewport.width, vh = c.viewport.height;
  if (s.layout === 'phone') {
    const h = 860, w = Math.round((h * vw) / vh);
    return { kind: 'phone', x: 1220, y: 110, w, h, screenW: w, vw };
  }
  const w = 1440, sh = Math.round((w * vh) / vw);
  return { kind: 'browser', x: 240, y: 172, w, h: sh + 40, screenW: w, vw, top: 40 };
}

function sceneStates(s) {
  if (s.type === 'card') {
    const n = Math.round(s.dur * FPS);
    return Array.from({ length: n }, (_, i) => ({ card: { html: s.html, t: i / FPS } }));
  }
  const c = clips[s.clip];
  const dur = (s.b - s.a) / s.speed;
  const n = Math.round(dur * FPS);
  const L = layoutFor(s, c);
  const sx = L.screenW / L.vw;
  const events = [...c.clicks.map((e) => ({ ...e, kind: 'click' })), ...c.keys.map((e) => ({ ...e, kind: e.kind }))].filter((e) => e.t >= s.a - 1 && e.t <= s.b + 1);
  const lastClickBefore = (t) => {
    let p = null;
    for (const e of c.clicks) if (e.t <= t) p = e;
    return p;
  };
  const resolveAt = (v) => (typeof v === 'string' && v.startsWith('end-') ? dur - Number(v.slice(4)) : v);
  let zs = 1, zx = L.vw / 2, zy = (L.vw * 9) / 32;
  const out = [];
  for (let i = 0; i < n; i++) {
    const lt = i / FPS;
    const T = s.a + lt * s.speed;
    // camera: zoom toward the hand while it works
    let tz = 1, tx = zx, ty = zy;
    if (s.zoom) {
      const busy = events.some((e) => e.t >= T - 0.9 * s.speed && e.t <= T + 0.35 * s.speed);
      const cl = lastClickBefore(T + 0.35 * s.speed);
      if (busy && cl) {
        tz = 1.25;
        tx = cl.x;
        ty = cl.y;
      }
    }
    const k1 = 1 - Math.exp(-(1 / FPS) * 3.2), k2 = 1 - Math.exp(-(1 / FPS) * 2.6);
    zs += (tz - zs) * k1;
    zx += (tx - zx) * k2;
    zy += (ty - zy) * k2;
    // device motion: rises in tilted, settles, floats
    const enter = Math.min(1, lt / 1.0);
    const e = 1 - (1 - enter) ** 3;
    const flat = Math.min(1, (zs - 1) / 0.3);
    const tilt = (1 - flat * 0.85);
    const rx = (12 * (1 - e) + 2.2 + 0.5 * Math.sin(lt / 2.1)) * tilt;
    const ry = ((L.kind === 'phone' ? 16 : -18) * (1 - e) + (L.kind === 'phone' ? 6 : -4.5) + 1.1 * Math.sin(lt / 2.9)) * tilt;
    const rz = (L.kind === 'phone' ? -1.2 : 0.4) * tilt;
    const tzv = -320 * (1 - e);
    const tyv = 70 * (1 - e) + 4 * Math.sin(lt / 1.7);
    const cur = cursorAt(c, T);
    const down = c.clicks.some((k) => T - k.t >= 0 && T - k.t < 0.1);
    const ripples = c.clicks.filter((k) => T - k.t >= 0 && T - k.t < 0.55).map((k) => ({ x: k.x, y: k.y, age: (T - k.t) / 1 }));
    const pastes = c.keys.filter((k) => k.kind === 'paste' && T - k.t > -0.15 && T - k.t < 1.0);
    const callouts = (s.callouts || [])
      .map((co) => {
        const a0 = resolveAt(co.at);
        return { ...co, p: (lt - a0) / 0.45, out: (lt - (a0 + co.dur)) / 0.35 };
      })
      .filter((co) => co.p > 0 && co.out < 1);
    out.push({
      t: lt,
      dev: { kind: L.kind, x: L.x, y: L.y, w: L.w, h: L.h, screenW: L.screenW, vw: L.vw, url: s.url, src: `file://${path.join(c.dir, frameAt(c, T))}`, rx, ry, rz, tz: tzv, ty: tyv, o: Math.min(1, lt / 0.35) },
      cam: { s: zs, ox: L.x + zx * sx, oy: L.y + (L.top ?? 0) + zy * sx },
      cursor: cur ? { x: cur.x, y: cur.y, show: true, down } : null,
      ripples,
      head: { kicker: s.kicker, title: s.title, sub: s.sub ?? '', side: s.layout === 'phone', p: (lt - 0.1) / 0.6, zoomFade: Math.min(1, Math.max(0, (zs - 1.005) / 0.05)) },
      callouts,
      keycap: pastes.length ? { p: (T - pastes[0].t + 0.15) / 0.25, out: (T - pastes[0].t - 0.75) / 0.25 } : null,
    });
  }
  return { states: out, dur: n / FPS, events: events.filter((ev) => ev.t >= s.a && ev.t <= s.b).map((ev) => ({ t: (ev.t - s.a) / s.speed, type: ev.kind })) };
}

/* ── Render ──────────────────────────────────────────────────────────── */
const ff = (args) => execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const numbers = await liveNumbers();
console.log('numbers', numbers);
const S = storyboard(numbers);
const b = await chromium.launch({ executablePath: CHROME, args: ['--allow-file-access-from-files', '--disable-web-security'] });
const WORKERS = 3;
const pages = [];
for (let i = 0; i < WORKERS; i++) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`file://${path.join(HERE, 'stage.html')}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  pages.push(p);
}
if (process.env.PREVIEW) {
  // PREVIEW="sceneId@seconds,…": render just those frames to check the layout.
  for (const item of process.env.PREVIEW.split(',')) {
    const [id, sec] = item.split('@');
    const s = S.find((x) => x.id === id);
    const st = s.type === 'card' ? sceneStates(s) : sceneStates(s).states;
    const i = Math.min(st.length - 1, Math.round(Number(sec) * FPS));
    await pages[0].evaluate((x) => window.render(x), st[i]);
    await pages[0].screenshot({ path: path.join(WORK, `preview-${id}-${sec}.jpg`), type: 'jpeg', quality: 90 });
    console.log('preview', id, sec, `${(st.length / FPS).toFixed(1)}s`);
  }
  await b.close();
  process.exit(0);
}
const parts = [];
const timeline = [];
for (const s of S) {
  const mp4 = path.join(WORK, `scene-${s.id}.mp4`);
  const { states, dur, events } = s.type === 'card' ? { states: sceneStates(s), dur: s.dur, events: [] } : sceneStates(s);
  if (!fs.existsSync(mp4) || process.env.REBUILD) {
    const dir = path.join(WORK, `f-${s.id}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir);
    // Split frames across workers; each renders a contiguous range in order.
    const per = Math.ceil(states.length / WORKERS);
    await Promise.all(
      pages.map(async (p, w) => {
        for (let i = w * per; i < Math.min(states.length, (w + 1) * per); i++) {
          await p.evaluate((st) => window.render(st), states[i]);
          await p.screenshot({ path: path.join(dir, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 93 });
        }
      }),
    );
    ff(['-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', mp4]);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  parts.push({ file: mp4, dur });
  timeline.push({ id: s.id, dur, events });
  console.log(`scene ${s.id} ${dur.toFixed(1)}s`);
}
await b.close();

/* ── Join, score, mux ─────────────────────────────────────────────────── */
const starts = [];
let acc = 0;
for (const p of parts) {
  starts.push(acc);
  acc += p.dur - XF;
}
const total = acc + XF;
const sounds = [];
timeline.forEach((sc, i) => {
  if (i > 0) sounds.push({ t: Math.max(0, starts[i] - 0.25), type: 'whoosh' });
  for (const e of sc.events) {
    const t = starts[i] + e.t;
    if (e.t > sc.dur - XF * 0.7) continue;
    if (e.type === 'paste') {
      sounds.push({ t, type: 'key' }, { t: t + 0.07, type: 'key' });
    } else sounds.push({ t, type: e.type === 'click' ? 'click' : 'key' });
  }
});
fs.writeFileSync(path.join(WORK, 'events.json'), JSON.stringify(sounds));
let chain = '';
let last = '[0:v]';
let off = 0;
for (let i = 1; i < parts.length; i++) {
  off += parts[i - 1].dur - XF;
  const lab = i === parts.length - 1 ? '[vx]' : `[x${i}]`;
  chain += `${last}[${i}:v]xfade=transition=fade:duration=${XF}:offset=${off.toFixed(3)}${lab};`;
  last = lab;
}
chain += `[vx]fade=t=in:st=0:d=0.5,fade=t=out:st=${(total - 0.8).toFixed(2)}:d=0.8,format=yuv420p[v]`;
const silent = path.join(WORK, 'video.mp4');
ff([...parts.flatMap((p) => ['-i', p.file]), '-filter_complex', chain, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-r', String(FPS), '-movflags', '+faststart', silent]);
const wav = path.join(WORK, 'soundtrack.wav');
execFileSync(PYTHON, ['-I', path.join(HERE, '..', 'promo-audio.py'), total.toFixed(2), path.join(WORK, 'events.json'), wav], { stdio: 'inherit' });
ff(['-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', '-metadata', 'title=NoosGuard — Human centered. AI powered.', OUT]);
console.log(`total ${total.toFixed(1)}s, ${sounds.filter((x) => x.type === 'click').length} clicks, ${sounds.filter((x) => x.type === 'key').length} keys → ${OUT}`);
