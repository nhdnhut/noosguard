/* Composes the promo from the clips recorded by record-promo.mjs: each scene
   is the real product inside a browser or phone frame on a branded
   background, with a headline; scenes are joined with crossfades.
   Usage: CLIPS=dir OUT=file.mp4 FFMPEG=<ffmpeg> CHROME=<chromium> node e2e/compose-promo.mjs */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const { CLIPS, OUT, FFMPEG, CHROME } = process.env;
const WORK = path.join(CLIPS, 'work');
fs.mkdirSync(WORK, { recursive: true });
const { marks } = JSON.parse(fs.readFileSync(path.join(CLIPS, 'marks.json'), 'utf8'));
const FPS = 30;
const XF = 0.5; // crossfade seconds
const PY = process.env.PYTHON ?? 'python3';

/* Layout boxes (1920×1080) where the recorded screen goes. */
const CROP = { browser: [0, 0, 1280, 720], phone: [0, 0, 390, 844], wide: [0, 0, 1280, 720] };
const BOX = {
  browser: { x: 560, y: 166, w: 1280, h: 720, r: 14 },
  phone: { x: 1205, y: 128, w: 382, h: 826, r: 46 },
  wide: { x: 240, y: 214, w: 1440, h: 810, r: 14 },
};

const css = `
@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=block');
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden}
body{font-family:'Be Vietnam Pro',system-ui,sans-serif;color:#fff;
  background:radial-gradient(1200px 700px at 78% 30%,rgba(59,130,246,.30),transparent 60%),
             radial-gradient(900px 600px at 10% 90%,rgba(56,189,248,.18),transparent 60%),
             linear-gradient(160deg,#050a16 0%,#0a1530 55%,#071026 100%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:48px 48px;mask-image:radial-gradient(ellipse at center,#000 40%,transparent 85%)}
.kicker{font-size:19px;font-weight:700;letter-spacing:.22em;color:#7cc4ff;text-transform:uppercase}
.title{font-size:54px;line-height:1.12;font-weight:800;letter-spacing:-.015em;margin-top:18px}
.sub{font-size:23px;line-height:1.5;color:#b7c5de;margin-top:22px;font-weight:500}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.chip{font-size:16px;font-weight:600;padding:8px 14px;border-radius:999px;background:rgba(124,196,255,.12);border:1px solid rgba(124,196,255,.35);color:#d7ecff}
.left{position:absolute;left:90px;top:0;bottom:0;width:430px;display:flex;flex-direction:column;justify-content:center}
.brand{position:absolute;left:90px;top:56px;display:flex;align-items:center;gap:12px;font-weight:800;letter-spacing:.08em;font-size:18px}
.brand img{height:30px}
.win{position:absolute;border-radius:14px;box-shadow:0 40px 120px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.08);background:#0b1220}
.bar{position:absolute;left:0;right:0;top:0;height:44px;border-radius:14px 14px 0 0;background:#141e33;display:flex;align-items:center;padding:0 16px;gap:8px}
.dot{width:12px;height:12px;border-radius:50%}
.url{margin-left:18px;flex:1;max-width:560px;height:26px;border-radius:8px;background:#0b1424;color:#9fb3d1;font-size:14px;display:flex;align-items:center;padding:0 12px;gap:8px}
.phone{position:absolute;border-radius:64px;background:#0d1322;box-shadow:0 40px 120px rgba(0,0,0,.6),inset 0 0 0 2px #2a3550,0 0 0 1px rgba(255,255,255,.08)}
.notch{position:absolute;left:50%;transform:translateX(-50%);width:120px;height:30px;border-radius:20px;background:#000}
.top{position:absolute;left:240px;right:240px;top:62px;display:flex;align-items:flex-end;justify-content:space-between;gap:40px}
.top .title{font-size:46px;margin-top:10px}
.top .sub{margin-top:0;max-width:640px;text-align:right;font-size:21px}
.card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.card h1{font-size:104px;font-weight:800;letter-spacing:-.02em}
.card .tag{font-size:30px;font-weight:700;letter-spacing:.2em;color:#7cc4ff;margin-top:20px}
.card .line{font-size:28px;color:#b7c5de;margin-top:28px;font-weight:500;max-width:1200px;line-height:1.5}
.card .row{display:flex;gap:18px;margin-top:44px;flex-wrap:wrap;justify-content:center}
.card .pill{font-size:24px;font-weight:700;padding:14px 26px;border-radius:16px;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.45);color:#fecaca}
.card .pill.ok{background:rgba(34,197,94,.12);border-color:rgba(34,197,94,.45);color:#bbf7d0}
.card .small{font-size:22px;color:#8ea3c4;margin-top:40px;letter-spacing:.04em}
`;
const LOGO = 'https://site.noosguard.workers.dev/noos-mark-sky.png';
const brand = `<div class="brand"><img src="${LOGO}"><span>NOOSGUARD</span></div>`;

function sceneHtml(s, part = 'all') {
  const hideText = part === 'bg';
  const onlyText = part === 'text';
  const text = `<div class="kicker">${s.kicker}</div><div class="title">${s.title}</div><div class="sub">${s.sub}</div>${
    s.chips ? `<div class="chips">${s.chips.map((c) => `<span class="chip">${c}</span>`).join('')}</div>` : ''
  }`;
  if (s.layout === 'card') return `<div class="grid"></div><div class="card">${s.card}</div>`;
  if (onlyText) {
    if (s.layout === 'wide') return `<div class="top"><div><div class="kicker">${s.kicker}</div><div class="title">${s.title}</div></div><div class="sub">${s.sub}</div></div>`;
    return `<div class="left"${s.layout === 'phone' ? ' style="width:620px"' : ''}>${text}</div>`;
  }
  if (s.layout === 'browser') {
    const b = BOX.browser;
    return `<div class="grid"></div>${brand}${hideText ? '' : `<div class="left">${text}</div>`}
      <div class="win" style="left:${b.x}px;top:${b.y - 44}px;width:${b.w}px;height:${b.h + 44}px">
        <div class="bar"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span>
        <span class="url">🔒 ${s.url}</span></div></div>`;
  }
  if (s.layout === 'phone') {
    const b = BOX.phone;
    return `<div class="grid"></div>${brand}${hideText ? '' : `<div class="left" style="width:620px">${text}</div>`}
      <div class="phone" style="left:${b.x - 16}px;top:${b.y - 16}px;width:${b.w + 32}px;height:${b.h + 32}px"></div>`;
  }
  const b = BOX.wide;
  return `<div class="grid"></div>${hideText ? '' : `<div class="top"><div><div class="kicker">${s.kicker}</div><div class="title">${s.title}</div></div><div class="sub">${s.sub}</div></div>`}
    <div class="win" style="left:${b.x}px;top:${b.y - 44}px;width:${b.w}px;height:${b.h + 44}px">
      <div class="bar"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span>
      <span class="url">🔒 ${s.url}</span></div></div>`;
}

/* Rounded-corner mask for a box (white inside), as a PGM the size of the box. */
function mask(name, w, h, r, topSquare) {
  const file = path.join(WORK, `mask-${name}.pgm`);
  if (fs.existsSync(file)) return file;
  const buf = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let inside = true;
      const corner = (cx, cy) => (x - cx) ** 2 + (y - cy) ** 2 > r * r;
      if (!topSquare && x < r && y < r) inside = !corner(r, r);
      else if (!topSquare && x >= w - r && y < r) inside = !corner(w - r - 1, r);
      if (x < r && y >= h - r) inside = !corner(r, h - r - 1);
      else if (x >= w - r && y >= h - r) inside = !corner(w - r - 1, h - r - 1);
      buf[y * w + x] = inside ? 255 : 0;
    }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`P5 ${w} ${h} 255\n`), buf]));
  return file;
}

const ff = (args) => execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });

/* ── The storyboard ──────────────────────────────────────────────────── */
const m = marks;
const S = [
  {
    id: 'intro', layout: 'card', dur: 4.2,
    card: `<img src="${LOGO}" style="height:120px;margin-bottom:26px"><h1>NoosGuard</h1><div class="tag">HUMAN CENTERED. AI POWERED.</div><div class="line">Hạ tầng niềm tin cho mọi giao dịch số</div>`,
  },
  {
    id: 'problem', layout: 'card', dur: 5,
    card: `<div class="tag" style="margin:0">MỖI NGÀY, CỬA HÀNG ONLINE ĐỐI MẶT VỚI</div>
      <div class="row"><span class="pill">Bot dò thẻ</span><span class="pill">Chiếm tài khoản</span><span class="pill">Script đánh cắp thẻ</span><span class="pill">Bot đặt hàng</span></div>
      <div class="line" style="margin-top:46px">NoosGuard chặn chúng <b style="color:#fff">trước khi tiền bị trừ</b> — và giải thích vì sao.</div>`,
  },
  {
    id: 'shop', layout: 'browser', clip: 'shop', from: m.shop.home, to: m.shop.waiting_noosid + 2, speed: 2,
    url: 'amazoo.noosguard.workers.dev', kicker: 'Người mua · Amazoo',
    title: 'Mua sắm như thường lệ', sub: 'Trước khi trừ tiền, NoosGuard kiểm tra thiết bị, thẻ và hành vi của giao dịch.',
    chips: ['Khóa thiết bị P-256', 'NoosPulse', 'NoosAI'],
  },
  {
    id: 'phone', layout: 'phone', clip: 'phone', from: m.phone.request - 0.3, to: m.phone.approved + 2, speed: 1.05,
    kicker: 'NoosID · Điện thoại của bạn', title: 'Duyệt bằng passkey', sub: 'Không mật khẩu, không OTP qua SMS. Khóa bí mật không bao giờ rời thiết bị — bạn thấy rõ mình đang ký gì.',
    chips: ['Face ID / vân tay', 'Chống chiếm tài khoản'],
  },
  {
    id: 'stripe', layout: 'browser', clip: 'shop', from: m.shop.stripe, to: m.shop.paid + 2.5, speed: 2.2,
    url: 'checkout.stripe.com', kicker: 'Stripe · chế độ test',
    title: 'Được duyệt → thanh toán qua Stripe', sub: 'Thẻ test 4242, không trừ tiền thật. Đơn chuyển sang Đã thanh toán và NoosGuard nhận mã thanh toán.',
  },
  {
    id: 'decision', layout: 'browser', clip: 'dash', from: m.dash.transactions, to: m.dash.decision_end, speed: 1.45,
    url: 'dash.noosguard.workers.dev/admin', kicker: 'Doanh nghiệp · Dashboard',
    title: 'Mỗi quyết định đều có lời giải thích', sub: 'Từng lớp kiểm tra, điểm rủi ro, lý do. AI đề xuất — con người có tiếng nói cuối cùng.',
    chips: ['Live', 'Không hộp đen'],
  },
  {
    id: 'shield', layout: 'browser', clip: 'lab', from: m.lab.shield_start + 1.5, to: m.lab.shield_end + 2.5, speed: 1.15,
    url: 'dash.noosguard.workers.dev/admin/lab', kicker: 'NoosShield',
    title: 'Bắt script đánh cắp thẻ', sub: 'Giả lập tấn công Magecart ngay trên trang thanh toán — NoosShield phát hiện và liệt kê mọi thẻ bị lộ để chặn.',
  },
  {
    id: 'pulse', layout: 'browser', clip: 'lab', from: m.lab.pulse_start + 1.5, to: m.lab.pulse_end + 2.5, speed: 1.35,
    url: 'dash.noosguard.workers.dev/admin/lab', kicker: 'NoosPulse',
    title: 'Chặn bot dò thẻ theo thời gian thực', sub: 'Tốc độ theo thiết bị và theo BIN: botnet bị chặn trước khi chạm tới ngân hàng.',
  },
  {
    id: 'security', layout: 'browser', clip: 'lab', from: m.lab.shield_page, to: m.lab.noosai, speed: 1.45,
    url: 'dash.noosguard.workers.dev/admin/security', kicker: 'Shield & Pulse',
    title: 'Cảnh báo và ngưỡng do bạn đặt', sub: 'Mọi phát hiện của NoosShield và lượt chặn của NoosPulse ở một nơi.',
  },
  {
    id: 'noosai', layout: 'browser', clip: 'lab', from: m.lab.noosai, to: m.lab.models - 2.2, speed: 1.3,
    url: 'dash.noosguard.workers.dev/admin/noosai', kicker: 'NoosAI',
    title: 'AI học từ chính dữ liệu của bạn', sub: 'Quy trình quyết định với số liệu thật, mô hình champion/shadow, đưa lên chính thức cần hai người duyệt.',
  },
  {
    id: 'map', layout: 'wide', clip: 'lab', from: m.lab.map + 3, to: m.lab.map_vn + 1, speed: 1.5, crop: [282, 66, 996, 560],
    url: 'dash.noosguard.workers.dev/admin/map', kicker: 'Bản đồ giao dịch',
    title: 'Thấy gian lận trên bản đồ thật', sub: 'Khách ở đâu, thẻ phát hành ở đâu — và nơi nào dùng chung một thẻ.',
  },
  {
    id: 'network', layout: 'browser', clip: 'lab', from: m.lab.network - 0.3, to: m.lab.network_pick + 4, speed: 1.15,
    url: 'dash.noosguard.workers.dev/admin/network', kicker: 'Mạng lưới giao dịch',
    title: 'Nối các mảnh ghép lại', sub: 'Khách hàng nối với nhau qua thiết bị và thẻ. NoosAI đọc từng cụm và đề xuất hành động — bạn quyết định.',
  },
  {
    id: 'ops', layout: 'browser', clip: 'ops', from: m.ops.overview, to: m.ops.map + 5, speed: 1.5,
    url: 'admin.noosguard.workers.dev/ops', kicker: 'Quản trị nền tảng',
    title: 'Vận hành toàn hệ thống', sub: 'Mọi doanh nghiệp, giao dịch toàn cầu và sức khỏe hệ thống — ở địa chỉ riêng, đăng nhập riêng.',
  },
  {
    id: 'outro', layout: 'card', dur: 5.5,
    card: `<img src="${LOGO}" style="height:96px;margin-bottom:22px"><h1 style="font-size:88px">NoosGuard</h1><div class="tag">HUMAN CENTERED. AI POWERED.</div>
      <div class="row"><span class="pill ok">NoosID</span><span class="pill ok">NoosShield</span><span class="pill ok">NoosPulse</span><span class="pill ok">NoosAI</span><span class="pill ok">API</span></div>
      <div class="small">site.noosguard.workers.dev · by Noosforge · mọi cảnh trong video đang chạy thật</div>`,
  },
];

/* Backgrounds. */
const b = await chromium.launch({ executablePath: CHROME });
const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const s of S) {
  await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${sceneHtml(s, s.layout === 'card' ? 'all' : 'bg')}</body></html>`, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: path.join(WORK, `bg-${s.id}.png`) });
  if (s.layout !== 'card') {
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${css} html,body{background:transparent!important}</style></head><body>${sceneHtml(s, 'text')}</body></html>`, { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: path.join(WORK, `txt-${s.id}.png`), omitBackground: true });
  }
}
await b.close();

/* One video per scene. */
const parts = [];
for (const s of S) {
  const out = path.join(WORK, `scene-${s.id}.mp4`);
  const bg = path.join(WORK, `bg-${s.id}.png`);
  if (s.layout === 'card') {
    // Slow push-in on the title card.
    ff(['-i', bg, '-vf',
      `scale=2112:1188,zoompan=z='min(1.0+0.0012*on,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${s.dur * FPS}:s=1920x1080:fps=${FPS},format=yuv420p`,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(FPS), out]);
    parts.push({ file: out, dur: s.dur });
    continue;
  }
  const box = BOX[s.layout];
  const file = marks[s.clip].file;
  const len = (s.to - s.from) / s.speed;
  if (fs.existsSync(out) && !process.env.REBUILD) {
    parts.push({ file: out, dur: len });
    continue;
  }
  const mk = mask(s.layout, box.w, box.h, box.r, s.layout !== 'phone');
  const txt = path.join(WORK, `txt-${s.id}.png`);
  ff(['-loop', '1', '-t', len.toFixed(2), '-i', bg,
    '-ss', s.from.toFixed(2), '-t', (s.to - s.from).toFixed(2), '-i', file,
    '-loop', '1', '-t', len.toFixed(2), '-i', mk,
    '-loop', '1', '-t', len.toFixed(2), '-i', txt,
    '-filter_complex',
    `[1:v]setpts=(PTS-STARTPTS)/${s.speed},fps=${FPS},crop=${(s.crop ?? CROP[s.layout])[2]}:${(s.crop ?? CROP[s.layout])[3]}:${(s.crop ?? CROP[s.layout])[0]}:${(s.crop ?? CROP[s.layout])[1]},scale=${box.w}:${box.h}:flags=lanczos,format=yuva420p[c];` +
      `[2:v]format=gray[m];[c][m]alphamerge,fade=t=in:st=0.15:d=0.45:alpha=1[cm];` +
      `[3:v]format=rgba,fade=t=in:st=0.1:d=0.5:alpha=1[tx];` +
      `[0:v][cm]overlay=${box.x}:${box.y}:shortest=1[b1];` +
      `[b1][tx]overlay=x='-36*max(0,1-t/0.6)':y=0:shortest=1,format=yuv420p[v]`,
    '-map', '[v]', '-t', len.toFixed(2), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-r', String(FPS), out]);
  parts.push({ file: out, dur: len });
}

/* Where each scene starts in the final cut (crossfades overlap). */
const starts = [];
{
  let at = 0;
  for (let i = 0; i < parts.length; i++) {
    starts.push(at);
    at += parts[i].dur - XF;
  }
}
const events = [];
S.forEach((s, i) => {
  if (i > 0) events.push({ t: Math.max(0, starts[i] - 0.3), type: 'whoosh' });
  if (!s.clip) return;
  for (const e of marks[s.clip].events ?? []) {
    if (e.t < s.from || e.t > s.to) continue;
    const t = starts[i] + (e.t - s.from) / s.speed;
    // Skip sounds hidden under the crossfade at the end of a scene.
    if (t > starts[i] + parts[i].dur - XF * 0.6) continue;
    events.push({ t, type: e.type });
  }
});
fs.writeFileSync(path.join(WORK, 'events.json'), JSON.stringify(events));

/* Crossfade everything together. */
const inputs = parts.flatMap((p) => ['-i', p.file]);
let chain = '';
let last = '[0:v]';
let offset = 0;
for (let i = 1; i < parts.length; i++) {
  offset += parts[i - 1].dur - XF;
  const label = i === parts.length - 1 ? '[vx]' : `[x${i}]`;
  chain += `${last}[${i}:v]xfade=transition=fade:duration=${XF}:offset=${offset.toFixed(2)}${label};`;
  last = label;
}
const total = parts.reduce((a, p) => a + p.dur, 0) - XF * (parts.length - 1);
chain += `[vx]fade=t=in:st=0:d=0.6,fade=t=out:st=${(total - 0.9).toFixed(2)}:d=0.9,format=yuv420p[v]`;
const silent = path.join(WORK, 'video.mp4');
ff([...inputs, '-filter_complex', chain, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-r', String(FPS), '-movflags', '+faststart', silent]);
const wav = path.join(WORK, 'soundtrack.wav');
execFileSync(PY, ['-I', path.join(path.dirname(new URL(import.meta.url).pathname), 'promo-audio.py'), total.toFixed(2), path.join(WORK, 'events.json'), wav], { stdio: 'inherit' });
ff(['-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart',
  '-metadata', 'title=NoosGuard — Human centered. AI powered.', OUT]);
console.log('sounds', events.filter((e) => e.type === 'click').length, 'clicks', events.filter((e) => e.type === 'key').length, 'keys');
console.log('scenes', parts.map((p, i) => `${S[i].id}:${p.dur.toFixed(1)}s`).join(' '));
console.log('total', total.toFixed(1), 's →', OUT);
