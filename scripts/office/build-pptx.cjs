// Editable PowerPoint version of docs/submission/slides.html (same content, native text,
// tables and shapes; speaker notes come from docs/submission/THUYET-TRINH.md).
// Coordinates are written in the HTML's 1600×900 px and divided by 120.
//   cd "$(mktemp -d)" && npm i pptxgenjs docx sharp
//   NODE_PATH=$PWD/node_modules node ~/noosguard/scripts/office/build-pptx.cjs $PWD/NoosGuard-Slides.pptx
// Optional: SKILL=<pptx skill dir> also writes the theme colors (scripts/apply_theme.js).
// Optional: FONTS=<dir with the TTFs> embeds Chakra Petch, Be Vietnam Pro and JetBrains Mono
//   (embed-fonts.py; needs fontTools, PYTHON=<python with fontTools>). Font sources: fonts.txt.
// When slides.html changes, change this file the same way: the two decks are kept in step by hand.
const pptxgen = require('pptxgenjs');
const fs = require('fs');
const path = require('path');
const os = require('os');
const sharp = require('sharp');
const applyTheme = process.env.SKILL ? require(process.env.SKILL + '/scripts/apply_theme.js').applyTheme : null;

const HOME = process.env.HOME;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ng-pptx-'));
const SUB = HOME + '/noosguard/docs/submission/';
const OUT = process.argv[2];
const p = (v) => v / 120; // px → inch

const THEME = {
  name: 'NoosGuard',
  headFontFace: 'Chakra Petch',
  bodyFontFace: 'Be Vietnam Pro',
  colors: {
    dk1: '111111', lt1: 'FFFFFF', dk2: '3A4250', lt2: 'F5F7FA',
    accent1: '0A5CFF', accent2: '0F8A45', accent3: 'B26E00', accent4: 'D4343A', accent5: '6D4FD0', accent6: '5B6474',
    hlink: '0047D6', folHlink: '0040C2',
  },
};
// Raw hex (used only where a scheme color is not allowed, or for tints).
const K = {
  blue: '0A5CFF', blueText: '0047D6', ink: '111111', ink2: '3A4250', muted: '5B6474', rule: 'DFE5EE',
  wash: 'EBF1FF', inset: 'F5F7FA', allow: '0F8A45', allowT: 'E8F6EE', hold: 'B26E00', holdT: 'FDF3E0',
  deny: 'D4343A', denyT: 'FDECEC', ai: '6D4FD0', aiT: 'F1EDFC', white: 'FFFFFF',
};
const MONO = 'JetBrains Mono';
const HEAD = '+mj-lt'; // theme heading font (Chakra Petch): titles, labels, badges, bold headings

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.title = 'NoosGuard — Slides';
pres.author = 'Noosforge';
pres.company = 'Noosforge';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ---------- speaker notes from THUYET-TRINH.md ----------
const script = fs.readFileSync(SUB + 'THUYET-TRINH.md', 'utf8');
function notesFor(n) {
  const m = script.split(/\n(?=## )/).find((s) => s.startsWith(`## Slide ${n} `));
  if (!m) return '';
  return m.replace(/^## /, '').replace(/^> ?/gm, '').replace(/\*\*|\*/g, '').replace(/\n{3,}/g, '\n\n').replace(/\n---\s*$/, '').trim();
}

// ---------- images prepared for PowerPoint (crops of the slide's screenshots, QR as PNG) ----------
async function prepare() {
  const I = SUB + 'img/', PUB = HOME + '/noosguard/public/';
  fs.copyFileSync(PUB + 'noos-mark-dark.png', path.join(TMP, 'logo-dark.png'));
  fs.copyFileSync(PUB + 'noos-mark-light.png', path.join(TMP, 'logo-light.png'));
  await sharp(I + 'qr-site.svg', { density: 600 }).resize(600, 600).png().toFile(path.join(TMP, 'qr.png'));
  const W = 736, H = 560;
  const ph = await sharp(I + 'phone.jpg').resize({ height: H }).toBuffer();
  const m = await sharp(ph).metadata();
  await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } }).composite([{ input: ph, left: Math.round((W - m.width) / 2), top: 0 }]).jpeg({ quality: 90 }).toFile(path.join(TMP, 's4-phone.jpg'));
  for (const n of ['merch-admin', 'dash-home', 'ops-overview']) await sharp(I + n + '.jpg').resize(W, H, { fit: 'cover', position: 'top' }).jpeg({ quality: 90 }).toFile(path.join(TMP, 's4-' + n + '.jpg'));
}

function slides() {
// ---------- layouts ----------
const header = (dark) => [
  { image: { x: p(30), y: p(18), w: p(33), h: p(27.5), path: path.join(TMP, dark ? 'logo-light.png' : 'logo-dark.png') } },
  { text: { text: 'NOOSGUARD', options: { x: p(72), y: 0, w: p(220), h: p(64), fontFace: HEAD, fontSize: 11, bold: true, charSpacing: 1.5, color: dark ? C.background1 : C.text1, valign: 'middle', margin: 0 } } },
  { line: { x: p(300), y: 0, w: 0, h: p(64), line: { color: dark ? '4D86FF' : K.rule, width: 0.75 } } },
  { line: { x: p(1440), y: 0, w: 0, h: p(64), line: { color: dark ? '4D86FF' : K.rule, width: 0.75 } } },
  { line: { x: 0, y: p(64), w: p(1600), h: 0, line: { color: dark ? '4D86FF' : K.blue, width: 0.75 } } },
];
const secPh = (dark) => ({ placeholder: { options: { name: 'sec', type: 'body', x: p(332), y: 0, w: p(1080), h: p(64), fontFace: HEAD, fontSize: 9.5, bold: true, charSpacing: 1.2, color: dark ? C.background1 : C.accent1, valign: 'middle', margin: 0 }, text: 'MỤC' } });
const num = (dark) => ({ x: p(1452), y: p(22), w: p(118), h: p(20), fontSize: 9.5, fontFace: MONO, color: dark ? 'FFFFFF' : K.muted, align: 'right' });

pres.defineSlideMaster({
  title: 'NG Content', background: { color: K.white },
  objects: [...header(false), secPh(false),
    { placeholder: { options: { name: 'title', type: 'title', x: p(64), y: p(96), w: p(1440), h: p(130), align: 'left', fontSize: 30, bold: true, color: C.text1, valign: 'top', margin: 0, lineSpacingMultiple: 0.95 }, text: 'TIÊU ĐỀ' } }],
  slideNumber: num(false),
});
pres.defineSlideMaster({
  title: 'NG Cover', background: { color: K.white },
  objects: [...header(false), secPh(false),
    { line: { x: p(800), y: p(64), w: 0, h: p(836), line: { color: K.blue, width: 0.75 } } },
    { placeholder: { options: { name: 'title', type: 'title', x: p(64), y: p(110), w: p(660), h: p(300), align: 'left', fontSize: 42, bold: true, color: C.text1, valign: 'top', margin: 0, lineSpacingMultiple: 0.92 }, text: 'TIÊU ĐỀ' } }],
  slideNumber: num(false),
});
pres.defineSlideMaster({
  title: 'NG Closing', background: { color: K.blue },
  objects: [...header(true), secPh(true),
    { line: { x: p(1056), y: p(64), w: 0, h: p(836), line: { color: '4D86FF', width: 0.75 } } },
    { placeholder: { options: { name: 'title', type: 'title', x: p(64), y: p(120), w: p(900), h: p(200), align: 'left', fontSize: 44, bold: true, color: C.background1, valign: 'top', margin: 0, lineSpacingMultiple: 0.92 }, text: 'TIÊU ĐỀ' } }],
  slideNumber: num(true),
});

// ---------- helpers ----------
let slide;
const box = (x, y, w, h, o = {}) => slide.addShape(pres.shapes.RECTANGLE, { x: p(x), y: p(y), w: p(w), h: p(h), fill: { color: o.fill || K.white }, line: { color: o.line || K.rule, width: o.lw || 0.75 }, objectName: o.name });
const hline = (x, y, w, color = K.rule) => slide.addShape(pres.shapes.LINE, { x: p(x), y: p(y), w: p(w), h: 0, line: { color, width: 0.75 } });
const vline = (x, y, h, color = K.rule) => slide.addShape(pres.shapes.LINE, { x: p(x), y: p(y), w: 0, h: p(h), line: { color, width: 0.75 } });
const txt = (t, x, y, w, h, o = {}) => slide.addText(t, { isTextBox: true, x: p(x), y: p(y), w: p(w), h: p(h), margin: 0, valign: 'top', fontSize: 12, color: K.ink2, ...(o.bold && !o.fontFace ? { fontFace: HEAD } : {}), ...o });
const lbl = (t, x, y, w, o = {}) => txt(t, x, y, w, 18, { fontSize: 8.5, bold: true, charSpacing: 1, color: K.blueText, ...o });
const badge = (t, x, y, kind) => {
  const m = { allow: [K.allow, K.allowT], hold: [K.hold, K.holdT], deny: [K.deny, K.denyT], ai: [K.ai, K.aiT], blue: [K.blueText, K.wash], ink: [K.ink, K.white] }[kind];
  const w = 24 + t.length * 9.6;
  slide.addText(t, { shape: pres.shapes.RECTANGLE, x: p(x), y: p(y), w: p(w), h: p(26), fontFace: HEAD, fontSize: 8, bold: true, charSpacing: 1, color: m[0], fill: { color: m[1] }, line: { color: m[0], width: 0.75 }, align: 'center', valign: 'middle', margin: 0 });
  return w;
};
// one cell: number label, heading, paragraph
const cell = (x, y, w, h, no, head, body, o = {}) => {
  if (no) lbl(no, x + 22, y + 18, w - 44, { color: o.noColor || K.blueText });
  txt(head, x + 22, y + (no ? 40 : 18), w - 44, 28, { fontSize: 13.5, bold: true, color: o.headColor || K.ink });
  txt(body, x + 22, y + (no ? 70 : 48), w - 44, h - (no ? 80 : 58), { fontSize: 11.5, color: K.ink2, lineSpacingMultiple: 1.15 });
};
const framed = (file, x, y, w, h, cap) => {
  slide.addImage({ path: file, x: p(x), y: p(y), w: p(w), h: p(h), altText: cap || path.basename(file) });
  slide.addShape(pres.shapes.RECTANGLE, { x: p(x), y: p(y), w: p(w), h: p(h), fill: { type: 'none' }, line: { color: K.blue, width: 0.75 } });
  if (cap) slide.addText(cap, { shape: pres.shapes.RECTANGLE, x: p(x), y: p(y + h - 26), w: p(Math.min(w, 28 + cap.length * 9.4)), h: p(26), fontFace: HEAD, fontSize: 8, bold: true, charSpacing: 0.5, color: K.blueText, fill: { color: K.white }, line: { color: K.blue, width: 0.75 }, margin: [0, 6, 0, 6], valign: 'middle' });
};
const big = (t, x, y, w, color, size = 40) => txt(t, x, y, w, 70, { fontFace: MONO, bold: true, fontSize: size, color, charSpacing: -1 });
const add = (master, sec, title, n) => {
  slide = pres.addSlide({ masterName: master, sectionTitle: sectionOf(n) });
  slide.addText(sec, { placeholder: 'sec' });
  slide.addText(title, { placeholder: 'title' });
  slide.addNotes(notesFor(n));
};
const sectionOf = (n) => (n <= 3 ? 'Vấn đề' : n <= 5 ? 'Giải pháp' : n <= 7 ? 'AI là lõi' : n === 8 ? 'Công nghệ' : 'Bằng chứng & Tiếp theo');
const sections = new Set();
const origAdd = pres.addSlide.bind(pres);
pres.addSlide = (o) => { if (!sections.has(o.sectionTitle)) { sections.add(o.sectionTitle); pres.addSection({ title: o.sectionTitle }); } return origAdd(o); };
const I = (n) => SUB + 'img/' + n;
const L = (n) => path.join(TMP, n);

// ============ 1. Cover ============
add('NG Cover', 'IMAGINE THE FUTURE WORKSPACE · HUMAN CENTERED. AI POWERED.', 'CHẶN GIAN LẬN TRƯỚC KHI TIỀN RỜI VÍ', 1);
txt([
  { text: 'NoosGuard', options: { bold: true, color: K.ink } },
  { text: ' là lớp niềm tin chạy cạnh cổng thanh toán. AI kiểm tra mỗi đơn hàng, nối các dấu vết gian lận và giải thích bằng lời — ' },
  { text: 'con người', options: { bold: true, color: K.ink } },
  { text: ' giữ quyền quyết định.' },
], 64, 420, 680, 100, { fontSize: 14, lineSpacingMultiple: 1.2 });
let bx = 64; for (const [t, k] of [['TRỢ LÝ AI', 'ai'], ['AN NINH MẠNG', 'blue'], ['CHỐNG LỪA ĐẢO', 'blue']]) bx += badge(t, bx, 540, k) + 8;
box(64, 592, 680, 80, { line: K.ink, name: 'Luồng' });
[['CỬA HÀNG', 'tạo phiên cho đơn'], ['NOOSGUARD · 6 LỚP', 'kiểm tra trước khi trả tiền'], ['QUYẾT ĐỊNH', null], ['THANH TOÁN', 'Stripe · PayPal']].forEach(([h, b], i) => {
  const x = 64 + i * 170; if (i) vline(x, 592, 80);
  lbl(h, x + 12, 604, 156, { charSpacing: 0, fontSize: 8 });
  if (b) txt(b, x + 12, 628, 156, 40, { fontSize: 10.5 });
  else txt([{ text: 'ALLOW', options: { color: K.allow, bold: true } }, { text: ' · ' }, { text: 'HOLD', options: { color: K.hold, bold: true } }, { text: ' · ' }, { text: 'DENY', options: { color: K.deny, bold: true } }], x + 12, 628, 156, 40, { fontSize: 10.5 });
});
lbl('ĐANG CHẠY', 64, 790, 120); txt('site · dash · admin · id .noosguard.workers.dev', 184, 788, 560, 20, { fontFace: MONO, fontSize: 10.5 });
lbl('ĐỘI', 64, 818, 120); txt('Noosforge · tháng 12/2026', 184, 816, 560, 20, { fontSize: 10.5 });
// right: one real decision
const R = 840, RW = 696;
box(R, 96, RW, 676, { line: K.blue, name: 'Một quyết định thật' });
lbl('MỘT QUYẾT ĐỊNH THẬT', R + 22, 112, 300); badge('TEST · SANDBOX LAB', R + RW - 222, 106, 'blue');
hline(R, 142, RW, K.blue);
txt('LAB-F7FD46-60', R + 22, 160, 300, 22, { fontFace: MONO, fontSize: 11, color: K.ink });
txt('27.000 ₫', R + RW - 222, 160, 200, 22, { fontFace: MONO, fontSize: 11, color: K.ink, align: 'right' });
big('DENY', R + 22, 190, 400, K.deny, 48);
hline(R, 272, RW);
[['LỚP', '1/6 · NoosPulse chặn trước ngân hàng', K.ink2], ['LÝ DO', 'thiết bị vào danh sách chặn sau 3 lần bị chặn trong 10 phút', K.ink2], ['NOOSAI', 'rủi ro 1,00 — yếu tố lớn nhất: 20 thẻ trên một thiết bị trong 10 phút', K.ai]].forEach(([k, v, c], i) => {
  lbl(k, R + 22, 290 + i * 44, 100); txt(v, R + 130, 287 + i * 44, RW - 152, 40, { fontSize: 11, color: c });
});
hline(R, 424, RW);
[['Bot dò thẻ, 60 lượt', 'DENY', K.deny], ['Đúng mật khẩu, sai thiết bị', 'DENY', K.deny], ['Đơn lớn, mô hình nghi ngờ', 'HOLD', K.hold], ['Chính chủ duyệt bằng passkey', 'ALLOW', K.allow], ['Script lạ đọc ô số thẻ', 'ALERT', K.deny]].forEach(([t, v, c], i) => {
  const y = 424 + i * 69.6; if (i) hline(R, y, RW);
  txt('0' + (i + 1), R + 22, y + 24, 40, 22, { fontFace: MONO, fontSize: 10.5, color: K.blueText });
  txt(t, R + 70, y + 22, 450, 24, { fontSize: 12, color: K.ink });
  txt(v, R + RW - 122, y + 22, 100, 24, { fontSize: 11, bold: true, color: c, align: 'right', charSpacing: 1 });
});
txt('Các dòng 01–05: kết quả thật của các kịch bản tấn công trong Sandbox Lab (chế độ Test).', R, 784, RW, 34, { fontSize: 9.5, color: K.muted });

// ============ 2. Problem ============
add('NG Content', 'VẤN ĐỀ', 'GIAN LẬN CHẠY BẰNG MÁY.\nPHÒNG THỦ VẪN CHẠY BẰNG TAY.', 2);
box(64, 244, 1472, 450, { line: K.ink, name: 'Bốn vấn đề' });
const probs = [
  ['01', 'BOT DÒ THẺ', 'Hàng trăm lượt thanh toán thử với thẻ bị lộ, từ nhiều thiết bị. Shop trả phí từng lượt và bị cổng thanh toán đánh dấu rủi ro.'],
  ['02', 'SCRIPT ĐÁNH CẮP THẺ', 'Mã độc chèn vào trang thanh toán đọc số thẻ khi khách gõ. Chủ shop thường không hề biết.'],
  ['03', 'CHIẾM TÀI KHOẢN', 'Kẻ gian có mật khẩu đúng, mua bằng thẻ đã lưu. OTP qua SMS bị lừa lấy mất. Khách thật biết khi tiền đã đi.'],
  ['04', 'HỘP ĐEN CHẶN NHẦM', 'Công cụ chống gian lận không nói vì sao chặn. Không có đội rà soát, shop nhỏ hoặc mất tiền, hoặc mất khách thật.'],
];
probs.forEach(([n, h, b], i) => cell(64 + (i % 2) * 460, 244 + Math.floor(i / 2) * 225, 460, 225, n, h, b));
vline(524, 244, 450); vline(984, 244, 450, K.ink); hline(64, 469, 920);
lbl('AI ĐANG CHỊU THIỆT', 1006, 262, 500);
[['NGƯỜI MUA', 'Mất tiền, lộ thẻ, khó chứng minh “không phải tôi”.'], ['NGƯỜI BÁN NHỎ', 'Chịu phí, chargeback và hàng mất — không có người, không có công cụ.'], ['ĐỘI VẬN HÀNH FINTECH', 'Lật log, đối chiếu tay giữa nhiều màn hình; cảnh báo không kèm lý do.']].forEach(([h, b], i) => {
  const y = 290 + i * 135; if (i) hline(984, y, 552);
  cell(984, y, 552, 135, null, h, b);
});
txt([{ text: 'Câu hỏi của chúng tôi: ' }, { text: 'nếu AI làm phần nặng — theo dõi, nối dữ kiện, giải thích — con người chỉ còn việc quyết định đúng.', options: { bold: true, color: K.ink } }], 64, 724, 1472, 40, { fontSize: 14 });

// ============ 3. Vision (native table) ============
add('NG Content', 'TẦM NHÌN · KHÔNG GIAN LÀM VIỆC TƯƠNG LAI', 'ĐỘI FINTECH NGÀY MAI:\nAI LÀM PHẦN NẶNG, CON NGƯỜI GIỮ QUYỀN QUYẾT', 3);
const rows3 = [
  ['PHÁT HIỆN', 'Quy tắc tĩnh, cập nhật thủ công sau khi đã mất tiền.', 'Mô hình học từ chính quyết định của người duyệt; mạng lưới nối thiết bị và thẻ dùng chung.'],
  ['ĐIỀU TRA', 'Lật log, đối chiếu giữa cổng thanh toán, shop và bảng tính.', 'AI dựng lại diễn biến, nói rõ dựa trên bao nhiêu dữ liệu, giải thích từng yếu tố.'],
  ['HÀNH ĐỘNG', 'Nhiều màn hình, nhiều cú bấm, dễ sai.', [{ text: 'Ra lệnh bằng lời → thẻ đề xuất → bấm ' }, { text: 'Đồng ý', options: { bold: true, color: K.ink } }, { text: '. Chạy bằng đúng quyền của bạn.' }]],
  ['KIỂM SOÁT', 'Một người sửa chính sách là có hiệu lực ngay.', 'Hai người cho mọi chính sách và mô hình (maker-checker); mọi thao tác, kể cả của AI, vào nhật ký kiểm toán.'],
  ['NGƯỜI MUA', 'OTP qua SMS — đọc được thì bị lừa lấy được.', 'Passkey trên điện thoại: thấy đúng số tiền, đúng shop; khóa không rời thiết bị.'],
];
const bd = { type: 'solid', pt: 0.75, color: K.rule };
const hd = (t, fill) => ({ text: t, options: { bold: true, fontSize: 8.5, charSpacing: 1, color: K.blueText, fill: { color: fill }, border: bd } });
slide.addTable([
  [hd('', K.white), hd('HÔM NAY', K.white), hd('VỚI NOOSGUARD', K.wash)],
  ...rows3.map(([a, b, c]) => [
    { text: a, options: { bold: true, fontSize: 12, color: K.ink, border: bd } },
    { text: b, options: { fontSize: 12, color: K.muted, border: bd } },
    { text: c, options: { fontSize: 12, color: K.ink2, fill: { color: K.wash }, border: bd } },
  ]),
], { x: p(64), y: p(244), w: p(1472), colW: [p(260), p(560), p(652)], rowH: [p(44), p(92), p(92), p(92), p(92), p(92)], valign: 'middle', margin: [0.06, 0.14, 0.06, 0.14], fontFace: 'Be Vietnam Pro', objectName: 'Hôm nay vs Với NoosGuard' });

// ============ 4. Users ============
add('NG Content', 'GIẢI PHÁP · NGƯỜI DÙNG', 'MỘT LỚP NIỀM TIN, BỐN NGƯỜI DÙNG', 4);
slide.addText('Cùng một hệ thống, mỗi người thấy đúng phần việc của mình — tất cả đang chạy thật và dùng thử được.', { isTextBox: true, x: p(64), y: p(160), w: p(1300), h: p(36), margin: 0, fontSize: 14, color: K.ink2 });
const users = [
  ['s4-phone.jpg', '01 · NoosID', 'CÁ NHÂN', 'Duyệt thanh toán bằng passkey, thấy số tiền và tên shop. Chặn “không phải tôi” ngay trên điện thoại.'],
  ['s4-merch-admin.jpg', '02 · Plugin / SDK', 'NGƯỜI BÁN NHỎ', 'Dán khóa là bật bảo vệ: Stripe, PayPal, WooCommerce. Ba bước, không cần đội rủi ro.'],
  ['s4-dash-home.jpg', '03 · Dashboard + NoosAI', 'DOANH NGHIỆP', 'Đơn giữ kèm lý do, vụ việc, mạng lưới gian lận, mô hình riêng, trợ lý AI làm thay thao tác.'],
  ['s4-ops-overview.jpg', '04 · Quản trị nền tảng', 'ĐỘI VẬN HÀNH', 'Sức khỏe hệ thống, quota AI, kiểm thử E2E bằng một nút, trợ lý AI cho nhân viên.'],
];
box(64, 220, 1472, 560, { line: K.ink, name: 'Bốn người dùng' });
users.forEach(([f, no, h, b], i) => {
  const x = 64 + i * 368;
  slide.addImage({ path: L(f), x: p(x + 1), y: p(221), w: p(366), h: p(279), altText: h });
  if (i) vline(x, 220, 560);
  cell(x, 500, 368, 280, no, h, b);
});
hline(64, 500, 1472);

// ============ 5. Six layers ============
add('NG Content', 'GIẢI PHÁP · MỘT GIAO DỊCH ĐI QUA NOOSGUARD', 'SÁU LỚP KIỂM TRA, MỖI LỚP NÓI ĐƯỢC LÝ DO', 5);
box(64, 176, 1472, 124, { line: K.blue, name: 'Sáu lớp' });
[['1/6', 'NOOSPULSE', 'tốc độ, botnet, danh sách chặn — trước ngân hàng'], ['2/6', 'RÀNG BUỘC THIẾT BỊ', 'khóa P-256 không xuất được ký đúng 10 trường của đơn'], ['3/6', 'NOOSID', 'chính chủ duyệt bằng passkey khi cần'], ['4/6', 'CHÍNH SÁCH', 'ngưỡng, đơn lớn, thiết bị mới, tên miền email'], ['5/6', 'MÔ HÌNH NOOSAI', 'điểm rủi ro + yếu tố đóng góp'], ['6/6', 'RÀ SOÁT', 'người duyệt đơn giữ → nhãn → học lại']].forEach(([n, h, b], i) => {
  const x = 64 + i * 245.33; if (i) vline(x, 176, 124);
  lbl(n, x + 14, 188, 220, { color: i === 4 ? K.ai : K.blueText });
  txt(h, x + 14, 208, 220, 22, { fontSize: 11, bold: true, color: i === 4 ? K.ai : K.ink });
  txt(b, x + 14, 232, 222, 64, { fontSize: 10, color: K.ink2 });
});
framed(I('decision.jpg'), 64, 316, 860, 457, 'DASHBOARD · CHI TIẾT MỘT QUYẾT ĐỊNH');
box(952, 316, 584, 457, { line: K.ink, name: 'Ba kết quả' });
[['ALLOW', K.allow, 'Cho qua — shop chuyển khách sang Stripe / PayPal như bình thường.'], ['HOLD', K.hold, 'Giữ cho người duyệt, kèm gợi ý của NoosAI. Không tự từ chối khách thật.'], ['DENY', K.deny, 'Từ chối trước khi tiền đi, ghi rõ lớp nào chặn và vì sao.']].forEach(([t, c, b], i) => {
  const y = 316 + i * 122; if (i) hline(952, y, 584);
  big(t, 972, y + 30, 230, c, 30); txt(b, 1210, y + 26, 306, 80, { fontSize: 12, valign: 'middle' });
});
hline(952, 682, 584);
txt([{ text: 'Kết quả về shop qua ' }, { text: 'webhook ký HMAC-SHA256', options: { bold: true, color: K.ink } }, { text: ' · SDK Node · plugin WooCommerce · trang thanh toán dựng sẵn' }], 972, 696, 548, 66, { fontSize: 11 });

// ============ 6. NoosAI ============
add('NG Content', 'AI LÀ LÕI · NOOSAI', 'NOOSAI HỌC TỪ QUYẾT ĐỊNH CỦA CON NGƯỜI', 6);
slide.addText('Không phải hộp đen: mô hình chạy ngay trong hệ thống, dữ liệu không rời nền tảng, mỗi điểm số kèm các yếu tố đóng góp.', { isTextBox: true, x: p(64), y: p(160), w: p(1000), h: p(60), margin: 0, fontSize: 14, color: K.ink2 });
framed(I('ring.jpg'), 64, 250, 900, 506, 'MẠNG LƯỚI GIAO DỊCH · CỤM #1: 33 KHÁCH · 33 THIẾT BỊ · 879 THẺ');
box(1000, 250, 536, 506, { line: K.ink, name: 'Vòng học' });
[['NHÃN TỪ CON NGƯỜI', 'người duyệt, ngân hàng, tranh chấp Stripe/PayPal'], ['HUẤN LUYỆN', 'GBDT + hồi quy logistic, viết sẵn trong hệ thống'], ['SHADOW', 'chạy song song, so sánh, chưa được quyết'], ['NGƯỜI THỨ HAI DUYỆT', 'maker-checker mới được lên champion'], ['GIẢI THÍCH', 'từng yếu tố tăng/giảm rủi ro; Claude viết lời giải thích'], ['MẠNG LƯỚI & BẤT THƯỜNG', 'union-find nối thiết bị và thẻ, lan truyền rủi ro (PageRank cá nhân hóa), cửa sổ bất thường']].forEach(([h, b], i) => {
  const y = 250 + i * 84.33; if (i) hline(1000, y, 536);
  vline(1056, y, 84.33);
  txt('0' + (i + 1), 1012, y + 14, 36, 20, { fontFace: MONO, fontSize: 10, color: K.blueText });
  const ai = [1, 2, 4, 5].includes(i);
  txt(h, 1072, y + 12, 446, 20, { fontSize: 11, bold: true, color: ai ? K.ai : K.ink });
  txt(b, 1072, y + 34, 446, 46, { fontSize: 10, color: K.ink2 });
});

// ============ 7. Agent ============
add('NG Content', 'AI LÀ LÕI · TRỢ LÝ AI LÀM THAY THAO TÁC', 'RA LỆNH BẰNG LỜI.\nAI CHUẨN BỊ, BẠN BẤM ĐỒNG Ý.', 7);
framed(I('agent.jpg'), 64, 250, 400, 393, 'DASHBOARD DOANH NGHIỆP');
box(492, 250, 760, 260, { line: K.blue, name: 'Sáu bước' });
[['1', 'HỎI', '“Mở hồ sơ cho đơn này và giao cho tôi.”'], ['2', 'ĐỌC DỮ LIỆU THẬT', 'công cụ chỉ-đọc, không email, tên, số thẻ, IP'], ['3', 'ĐỀ XUẤT', 'thẻ thao tác: làm gì, cho ai, vì sao'], ['4', 'ĐỒNG Ý', 'người dùng bấm — hoặc Hủy'], ['5', 'CHẠY BẰNG QUYỀN CỦA BẠN', 'kiểm tra lại quyền lúc chạy'], ['6', 'NHẬT KÝ KIỂM TOÁN', 'ai đồng ý, lúc nào, kết quả']].forEach(([n, h, b], i) => {
  const x = 492 + (i % 3) * 253.33, y = 250 + Math.floor(i / 3) * 130;
  if (i % 3) vline(x, y, 130);
  const ai = n === '3';
  lbl(n, x + 16, y + 14, 40);
  txt(h, x + 16, y + 34, 232, 40, { fontSize: 10, bold: true, color: ai ? K.ai : K.ink });
  txt(b, x + 16, y + 78, 222, 48, { fontSize: 10, color: K.ink2 });
});
hline(492, 380, 760);
[['Làm thay được: ', 'duyệt/từ chối đơn giữ, mở và giao vụ việc, ghi chú, chặn từ một đơn, đổi mức bảo vệ, gửi webhook thử.'], ['Không tự chạy: ', 'AI chỉ đề xuất; chỉ người có quyền bấm Đồng ý mới thực thi.'], ['Biết giới hạn: ', 'từ chối câu hỏi ngoài NoosGuard; quota câu hỏi theo người mỗi ngày.']].forEach(([b, t], i) => {
  const y = 530 + i * 76; if (i) hline(492, y - 8, 760);
  txt([{ text: b, options: { bold: true, color: K.ink } }, { text: t }], 492, y, 760, 64, { fontSize: 12, bullet: { indent: 14 } });
});
framed(I('ops-assist.jpg'), 1280, 250, 256, 444, 'TRỢ LÝ CHO NHÂN VIÊN');

// ============ 8. Architecture ============
add('NG Content', 'CÔNG NGHỆ · KIẾN TRÚC', 'CHẠY CẠNH CỔNG THANH TOÁN, KHÔNG THAY THẾ NÓ', 8);
const col = (x, w, title, items, color) => {
  box(x, 172, w, 300, { line: K.ink, name: title });
  lbl(title, x + 14, 184, w - 28, { color: color || K.blueText }); hline(x, 210, w);
  items.forEach(([h, b, c], i) => {
    const y = 210 + i * 87.3; if (i) hline(x, y, w);
    txt(h, x + 14, y + 10, w - 28, 20, { fontSize: 10.5, bold: true, color: c || K.ink });
    txt(b, x + 14, y + 32, w - 28, 52, { fontSize: 9.5, color: K.ink2 });
  });
};
col(64, 380, 'PHÍA NGƯỜI DÙNG', [['TRÌNH DUYỆT NGƯỜI MUA', 'SDK noosid.js · Web Crypto P-256, khóa không xuất được'], ['ĐIỆN THOẠI · NOOSID', 'Passkey (WebAuthn) · Web Push'], ['CỬA HÀNG', 'SDK Node · plugin WooCommerce · trang /pay dựng sẵn']]);
col(1156, 380, 'DỊCH VỤ', [['CLAUDE (ANTHROPIC SDK)', 'giải thích, trợ lý; công cụ chỉ-đọc + propose_action; tự dự phòng nhà cung cấp', K.ai], ['STRIPE · PAYPAL', 'thanh toán sandbox thật; webhook tranh chấp → nhãn + vụ việc'], ['POSTGRESQL 16', 'migration khóa sha256 · sao lưu hằng đêm + kiểm tra khôi phục']]);
// middle
box(480, 172, 640, 300, { line: K.blue, fill: K.wash, name: 'NoosGuard API' });
lbl('EDGE', 494, 184, 80); txt('Cloudflare Workers → Tunnel → Caddy · không mở cổng nào', 570, 182, 536, 20, { fontSize: 9.5, align: 'right' });
hline(480, 210, 640, K.blue);
lbl('NOOSGUARD API', 494, 222, 200); txt('Hono · TypeScript · /v1', 800, 220, 306, 20, { fontFace: MONO, fontSize: 9.5, align: 'right' });
['NOOSPULSE', 'RÀNG BUỘC THIẾT BỊ', 'NOOSID', 'NOOSSHIELD', 'CHÍNH SÁCH', 'NOOSAI'].forEach((m, i) => {
  const x = 496 + (i % 3) * 204, y = 256 + Math.floor(i / 3) * 76;
  slide.addText(m, { shape: pres.shapes.RECTANGLE, x: p(x), y: p(y), w: p(196), h: p(64), fill: { color: K.white }, line: { color: K.rule, width: 0.75 }, fontSize: 10, bold: true, color: m === 'NOOSAI' ? K.ai : K.ink, align: 'center', valign: 'middle', margin: 0 });
});
hline(480, 420, 640, K.blue);
lbl('GIAO DIỆN', 494, 438, 120); txt('React · Vite · Tailwind · MapLibre · d3-force', 640, 436, 466, 20, { fontSize: 9.5, align: 'right' });
for (const [x1, x2] of [[444, 480], [1120, 1156]]) slide.addShape(pres.shapes.LINE, { x: p(x1), y: p(322), w: p(x2 - x1), h: 0, line: { color: K.blue, width: 1, beginArrowType: 'triangle', endArrowType: 'triangle' } });
// security row
box(64, 496, 1472, 130, { line: K.ink, name: 'Bảo mật' });
[['BÍ MẬT', 'Khóa API chỉ lưu bản băm; bí mật mã hóa AES-256-GCM; webhook ký HMAC, xoay khóa.'], ['DANH TÍNH', 'Passkey, 2FA TOTP, phân quyền chi tiết + vai trò tùy chỉnh, che dữ liệu cá nhân theo quyền.'], ['WEB', 'CSP, chống CSRF, giới hạn tốc độ, idempotency cho API thanh toán.'], ['VẬN HÀNH', 'Docker Compose, watchdog tự triển khai lại edge, nhật ký kiểm toán cho mọi thao tác.']].forEach(([h, b], i) => {
  const x = 64 + i * 368; if (i) vline(x, 496, 130);
  lbl(h, x + 14, 510, 340); txt(b, x + 14, 534, 340, 86, { fontSize: 10.5 });
});
lbl('VÒNG ĐỜI MỘT ĐƠN HÀNG — VÀ VÒNG HỌC CỦA AI', 64, 648, 800);
box(64, 674, 1472, 96, { line: K.blue, name: 'Vòng đời đơn hàng' });
[['POST /v1/sessions', 'Shop tạo phiên cho đơn'], ['sign(10 trường)', 'Thiết bị người mua ký đúng đơn đó'], ['passkey', 'NoosID khi cần chính chủ'], ['ALLOW · HOLD · DENY', 'kèm lý do, webhook về shop'], ['Stripe · PayPal', 'trả tiền; tranh chấp quay về NoosGuard'], ['nhãn → mô hình', 'NoosAI học lại từ kết quả thật']].forEach(([h, b], i) => {
  const x = 64 + i * 245.33; if (i) vline(x, 674, 96);
  if (i === 5) box(x, 674, 245.33, 96, { fill: K.aiT, line: K.blue });
  txt(h, x + 12, 686, 222, 20, { fontFace: MONO, fontSize: 9.5, color: i === 5 ? K.ai : K.blueText });
  txt(b, x + 12, 710, 222, 54, { fontSize: 10 });
});

// ============ 9. Evidence ============
add('NG Content', 'BẰNG CHỨNG · ĐANG CHẠY THẬT', 'KHÔNG PHẢI BẢN MẪU: CHẠY THẬT, ĐO ĐƯỢC', 9);
const stats = [
  ['59/60', K.blue, 'LƯỢT BOT DÒ THẺ BỊ CHẶN', '57 chặn ở NoosPulse, 2 giữ bởi mô hình · Sandbox Lab'],
  ['12/12', K.blue, 'LẦN CHIẾM TÀI KHOẢN BỊ CHẶN', 'đúng mật khẩu, sai thiết bị · Sandbox Lab'],
  ['3', K.blue, 'CẢNH BÁO NOOSSHIELD', 'khi mô phỏng script đánh cắp thẻ trên trang thanh toán'],
  ['1.000', K.ai, 'AUC MÔ HÌNH CHAMPION', 'trên 53 phiên kiểm định từ dữ liệu Lab mô phỏng — vì vậy lạc quan'],
  ['9/9', K.allow, 'HÀNH TRÌNH E2E ĐẠT', 'Playwright trên địa chỉ thật, chạy từ trang quản trị · 02/12/2026'],
  ['250', K.allow, 'BÀI KIỂM THỬ TỰ ĐỘNG ĐẠT', 'API, phân quyền, NoosID, AI, webhook, giao diện, 2 shop mẫu'],
  ['124', K.allow, 'TRANG GIAO DIỆN ĐÃ QUÉT', '6 địa chỉ, cả máy tính và điện thoại · 0 lỗi JavaScript, 0 API lỗi; lỗi bố cục tìm thấy đã sửa · 02/12/2026'],
  ['2', K.ink, 'SHOP MẪU THANH TOÁN THẬT', 'Amazoo + NoosForge Merch · Stripe test mode + PayPal sandbox; tranh chấp Stripe tự mở vụ việc'],
];
box(64, 176, 1472, 600, { line: K.ink, name: 'Số liệu' });
stats.forEach(([n, c, h, b], i) => {
  const x = 64 + (i % 4) * 368, y = 176 + Math.floor(i / 4) * 300;
  if (i % 4) vline(x, y, 300);
  big(n, x + 22, y + 26, 330, c, 44);
  txt(h, x + 22, y + 116, 330, 40, { fontSize: 11.5, bold: true, color: c === K.ai ? K.ai : K.ink });
  txt(b, x + 22, y + 160, 326, 120, { fontSize: 10.5 });
});
hline(64, 476, 1472);
txt('Số liệu Lab đo trên tấn công mô phỏng trong chế độ Test của chính hệ thống, không phải số liệu thị trường. Các con số khác lấy từ lần chạy kiểm thử ngày 02/12/2026.', 64, 796, 1472, 40, { fontSize: 9.5, color: K.muted });

// ============ 10. Closing ============
add('NG Closing', 'DÙNG THỬ · TIẾP THEO', 'HUMAN CENTERED.\nAI POWERED.', 10);
const W = 'FFFFFF', W2 = 'D6E3FF';
slide.addShape(pres.shapes.RECTANGLE, { x: p(64), y: p(360), w: p(900), h: p(290), fill: { type: 'none' }, line: { color: W, width: 0.75 }, objectName: 'Địa chỉ' });
[['Trang giới thiệu', 'site.noosguard.workers.dev'], ['Dashboard doanh nghiệp', 'dash.noosguard.workers.dev/admin'], ['Quản trị nền tảng', 'admin.noosguard.workers.dev/ops'], ['NoosID', 'id.noosguard.workers.dev'], ['Shop mẫu', 'amazoo · merch .noosguard.workers.dev']].forEach(([k, v], i) => {
  const y = 360 + i * 58; if (i) slide.addShape(pres.shapes.LINE, { x: p(64), y: p(y), w: p(900), h: 0, line: { color: '4D86FF', width: 0.75 } });
  txt(k, 84, y + 18, 280, 24, { fontSize: 12, color: W2 });
  const url = v.includes('·') ? null : 'https://' + v;
  txt(url ? [{ text: v, options: { hyperlink: { url }, color: W } }] : v, 380, y + 18, 570, 24, { fontFace: MONO, fontSize: 12, color: W });
});
txt('Tài khoản dùng thử cho Ban giám khảo nằm trong Hướng dẫn sử dụng (PDF, 1 trang).', 64, 670, 900, 30, { fontSize: 12, color: W2 });
lbl('TIẾP THEO', 1088, 104, 400, { color: W });
slide.addShape(pres.shapes.RECTANGLE, { x: p(1088), y: p(132), w: p(448), h: p(390), fill: { type: 'none' }, line: { color: W, width: 0.75 }, objectName: 'Tiếp theo' });
[['CỔNG THANH TOÁN NỘI ĐỊA', 'Connector cho ví và cổng Việt Nam; khóa live Stripe/PayPal không cần đổi mã.'], ['MẠNG LƯỚI NHIỀU CỬA HÀNG', 'Thiết bị và thẻ gian lận phát hiện ở một shop cảnh báo cho shop khác — chỉ bằng mã băm.'], ['TRỢ LÝ LÀM ĐƯỢC NHIỀU HƠN', 'Tích hợp, cấu hình, báo cáo định kỳ — vẫn theo nguyên tắc người bấm Đồng ý.']].forEach(([h, b], i) => {
  const y = 132 + i * 130; if (i) slide.addShape(pres.shapes.LINE, { x: p(1088), y: p(y), w: p(448), h: 0, line: { color: '4D86FF', width: 0.75 } });
  txt('0' + (i + 1), 1104, y + 18, 40, 20, { fontFace: MONO, fontSize: 10, color: W2 });
  txt(h, 1150, y + 16, 370, 22, { fontSize: 11.5, bold: true, color: W });
  txt(b, 1150, y + 42, 370, 80, { fontSize: 10.5, color: W2 });
});
slide.addShape(pres.shapes.RECTANGLE, { x: p(1088), y: p(640), w: p(448), h: p(180), fill: { color: W }, line: { color: W, width: 0.75 }, objectName: 'QR' });
slide.addImage({ path: L('qr.png'), x: p(1104), y: p(656), w: p(148), h: p(148), altText: 'QR site.noosguard.workers.dev' });
txt('QUÉT ĐỂ MỞ NOOSGUARD', 1270, 668, 250, 44, { fontSize: 11.5, bold: true, color: K.blueText });
txt('Sản phẩm chạy trên địa chỉ công khai, không phụ thuộc máy của đội.', 1270, 722, 250, 80, { fontSize: 10.5 });

}

(async () => {
  await prepare();
  slides();
  await pres.writeFile({ fileName: OUT });
  if (applyTheme) await applyTheme(OUT, THEME);
  if (process.env.FONTS) require('child_process').execFileSync(process.env.PYTHON || 'python3', [path.join(__dirname, 'embed-fonts.py'), OUT, process.env.FONTS], { stdio: 'inherit' });
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('wrote', OUT);
})();
