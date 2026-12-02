// Word version of docs/submission/guide.html (the 1-page jury guide).
//   NODE_PATH=<dir with node_modules of docx> node scripts/office/build-guide.cjs out.docx [paypal.json]
//   paypal.json = {"buyer":"…","pw":"…"} kept outside git; without it the PayPal buyer stays {{PAYPAL_BUYER}}.
//   Keep in step with docs/submission/guide.html by hand.
const fs = require('fs');
const { Footer, Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, LevelFormat, TabStopType, AlignmentType } = require('docx');
const { inline } = require('./md2docx.cjs');

const [, , OUT, PP] = process.argv;
const pp = PP && fs.existsSync(PP) ? JSON.parse(fs.readFileSync(PP, 'utf8')) : { buyer: '{{PAYPAL_BUYER}}', pw: '{{PAYPAL_BUYER_PW}}' };
const BLUE = '0A5CFF', BLUE_T = '0047D6', INK = '111111', RULE = 'DFE5EE', WASH = 'EBF1FF', AI = '6D4FD0', AIT = 'F1EDFC';
const FONT = 'Arial', S = 19; // 9.5 pt
const PAGE_W = 11906, M = 794; // A4, 1.4 cm
const W = PAGE_W - 2 * M;
const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
const borders = { top: border, bottom: border, left: border, right: border };

const P = (t, o = {}) => new Paragraph({ children: inline(t, { size: S, ...(o.run || {}) }), spacing: { after: o.after ?? 40, line: 252 }, ...(o.p || {}) });
const H = (no, t) => new Paragraph({
  children: [new TextRun({ text: no + '  ', font: 'Courier New', size: 18, color: BLUE_T }), new TextRun({ text: t.toUpperCase(), font: FONT, bold: true, size: 21, color: INK })],
  spacing: { before: 100, after: 50 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: BLUE, space: 2 } },
});
const cell = (w, kids, o = {}) => new TableCell({ width: { size: w, type: WidthType.DXA }, borders, margins: { top: 40, bottom: 40, left: 80, right: 80 }, shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined, children: kids });
const table = (widths, rows, head) => new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: widths,
  rows: rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, ci) => cell(widths[ci], (Array.isArray(c) ? c : [c]).map((t) => P(t, { after: 0, run: head && ri === 0 ? { bold: true, size: 16, color: BLUE_T } : { size: 18 } })), { fill: head && ri === 0 ? WASH : undefined })) })),
});

const children = [
  new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: W }],
    children: [new TextRun({ text: 'NOOSGUARD', font: FONT, bold: true, size: 30, color: INK }), new TextRun({ text: '\tHƯỚNG DẪN SỬ DỤNG · TRỢ LÝ AI · AN NINH MẠNG · CHỐNG LỪA ĐẢO', font: FONT, bold: true, size: 16, color: BLUE_T })],
    spacing: { after: 40 },
  }),
  P('NoosGuard đứng giữa trang thanh toán và cổng thanh toán (Stripe, PayPal): mỗi đơn hàng được kiểm tra **trước khi tiền đi** rồi **CHO QUA**, **GIỮ ĐỂ NGƯỜI DUYỆT** hoặc **TỪ CHỐI**, luôn có lý do. **Trợ lý AI** đọc dữ liệu thật, phân tích và làm thao tác thay bạn — chỉ sau khi bạn bấm **Đồng ý**. Mọi thứ dưới đây đang chạy thật, dùng ngay trên trình duyệt; thanh toán ở chế độ thử, không có tiền thật.', { after: 60 }),

  H('01', 'Một giao dịch đi qua NoosGuard'),
  table([2050, 1500, 1500, 1500, 1500, W - 8050], [[
    ['**BẮT ĐẦU**', 'Người mua bấm thanh toán: Amazoo · Merch · WooCommerce'],
    ['**LỚP 1 · NoosPulse**', 'botnet, dò thẻ, danh sách chặn'],
    ['**LỚP 2 · Ký thiết bị**', 'khóa P-256 ký đúng đơn'],
    ['**LỚP 3 · NoosID**', 'chính chủ duyệt bằng passkey'],
    ['**LỚP 4 · NoosAI**', 'mô hình + mạng lưới, có giải thích'],
    ['**KẾT QUẢ**', 'Cho qua → Stripe/PayPal', 'Giữ → người duyệt / trợ lý AI', 'Từ chối → không trừ tiền'],
  ]]),

  H('02', 'Link sản phẩm & tài khoản dùng thử — mật khẩu chung momo-tech'),
  table([2350, 3050, W - 5400], [
    ['Ứng dụng · người dùng', 'Địa chỉ', 'Đăng nhập (nhập tên, không cần @…)'],
    ['**Dashboard doanh nghiệp**', '[dash.noosguard.workers.dev/admin](https://dash.noosguard.workers.dev/admin)', '`momotech-admin-dash` — chủ Amazoo, NoosForge Store, WP Test Shop. Hoặc tự **Tạo tài khoản** (mã OTP qua email)'],
    ['**Quản trị nền tảng** · đội vận hành', '[admin.noosguard.workers.dev/ops](https://admin.noosguard.workers.dev/ops)', '`momotech-admin-site` — quản trị viên nền tảng'],
    ['**NoosID** · cá nhân (điện thoại)', '[id.noosguard.workers.dev](https://id.noosguard.workers.dev)', '`momotech-admin-noosid` (nút “Đăng nhập dành cho giám khảo”), rồi thêm passkey của máy bạn'],
    ['**Amazoo** · sàn lớn · STRIPE', '[amazoo.noosguard.workers.dev](https://amazoo.noosguard.workers.dev)', ['Mua: `momotech-user-amazoo` · Quản trị **/admin**: `momotech-admin-amazoo`', 'Thẻ Stripe test: **4242 4242 4242 4242**, hạn bất kỳ trong tương lai, CVC bất kỳ']],
    ['**NoosForge Merch** · shop nhỏ · PAYPAL', '[merch.noosguard.workers.dev](https://merch.noosguard.workers.dev)', ['Mua không cần tài khoản · Quản trị **/admin**: `momotech-admin-merch`', `PayPal sandbox người mua: \`${pp.buyer}\` / \`${pp.pw}\``]],
    ['**Website**', '[site.noosguard.workers.dev](https://site.noosguard.workers.dev)', 'Giới thiệu, tài liệu API, SDK · không cần đăng nhập'],
  ], true),

  H('03', 'Bốn hành trình thử — mỗi hành trình 2–3 phút'),
  table([W / 2, W / 2], [
    [
      ['**CÁ NHÂN · Mua sắm & tự bảo vệ**',
        '1. Điện thoại: mở **NoosID**, đăng nhập giám khảo, tab **Passkey** → thêm passkey.',
        '2. Máy tính: Amazoo → đăng nhập `momotech-user-amazoo` → **Account → Security → Link NoosID**, quét QR bằng điện thoại.',
        '3. Mua một món → chọn thẻ Visa/Mastercard (Stripe) → **Confirm and pay** → điện thoại hiện đúng số tiền & cửa hàng → **Duyệt bằng passkey**.',
        '4. Nhập thẻ 4242 trên trang Stripe → đơn **PAID**.'],
      ['**NGƯỜI BÁN NHỎ · Shop merch + PayPal**',
        '1. Merch: chọn áo → **Thanh toán** → điền email, địa chỉ → **Kiểm tra an toàn** (trình duyệt ký đơn, NoosGuard cho qua).',
        '2. Bấm **PayPal** → đăng nhập tài khoản người mua sandbox ở bảng trên → trả tiền → **Đã thanh toán**.',
        '3. **/admin** với `momotech-admin-merch`: thấy đơn, quyết định NoosGuard, mã PayPal; trang **NoosGuard** cho thấy cách gắn API bằng 3 khóa.'],
    ],
    [
      ['**DOANH NGHIỆP · Dashboard Amazoo**',
        '1. Đăng nhập `momotech-admin-dash`. Công tắc trên cùng: **Live** = đơn thật của shop, **Test** = dữ liệu Sandbox Lab.',
        '2. **Giao dịch** → mở một đơn: từng lớp kiểm tra và giải thích của NoosAI.',
        '3. (Test) **Sandbox Lab** → chạy Auto card checker / Card skimmer / Chiếm đoạt tài khoản → bấm phản ứng (chặn thiết bị, chặn thẻ lộ).',
        '4. **Mạng lưới giao dịch** (cụm gian lận), **Bản đồ**, **NoosAI & rà soát** (duyệt đơn giữ), **Mô hình**, **Vụ việc**.'],
      ['**ĐỘI VẬN HÀNH · Quản trị nền tảng**',
        '1. Đăng nhập `momotech-admin-site` ở admin.noosguard.workers.dev/ops.',
        '2. **Tài khoản** (doanh nghiệp, tạm ngưng), **Giao dịch** toàn nền tảng, **Mạng lưới đa doanh nghiệp**.',
        '3. **Cài đặt nền tảng**: nhà cung cấp AI, quota token, nhật ký request; **Thống kê**; **Sức khỏe hệ thống**.',
        '4. **Kiểm thử E2E** (chạy 9 hành trình trên địa chỉ thật), **Nhật ký kiểm toán**.'],
    ],
  ]),

  H('AI', 'Trợ lý AI — ra lệnh bằng lời, bấm Đồng ý (nút “Trợ lý AI” góc phải dưới)'),
  new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W / 2, W / 2],
    rows: [new TableRow({ children: [
      cell(W / 2, ['**Dashboard (doanh nghiệp)**', '“Phân tích quá trình xử lý và hành vi của đơn bị giữ gần nhất.”', '“Mở hồ sơ gian lận cho đơn này và giao cho tôi.” → thẻ đề xuất → **Đồng ý**', '“Hướng dẫn tôi tích hợp NoosGuard vào backend Node.js.”'].map((t) => P(t, { after: 0, run: { size: 18 } })), { fill: AIT }),
      cell(W / 2, ['**Quản trị (đội vận hành)**', '“Hôm nay nền tảng có gì cần chú ý?”', '“Doanh nghiệp nào có tỷ lệ từ chối hoặc lỗi API cao bất thường?”'].map((t) => P(t, { after: 0, run: { size: 18 } })), { fill: AIT }),
    ] })],
  }),
  P('AI chỉ thấy số liệu không định danh (không email, tên, số thẻ, IP). Mọi thao tác chạy bằng quyền của bạn và vào nhật ký kiểm toán. Giới hạn 20 câu/người/ngày.', { run: { color: AI, size: 18 }, p: { spacing: { before: 40, after: 40 } } }),
  P('**Lưu ý.** Đơn đầu tiên từ một thiết bị mới có thể bị giữ để duyệt — đó là tính năng: vào Dashboard → **NoosAI & rà soát** (Live) để cho qua hoặc từ chối, hoặc nhờ trợ lý AI. Tài khoản giám khảo dùng chung không đổi được email/mật khẩu. Chỉ số AI đo trên dữ liệu mô phỏng của Sandbox Lab.', { run: { size: 18 }, p: { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F5F7FA' }, spacing: { after: 40 } } }),
];

// "1. …" lines inside cells become plain paragraphs with a hanging indent (kept short and editable)
const doc = new Document({
  creator: 'Noosforge', title: 'NoosGuard — Hướng dẫn sử dụng',
  styles: { default: { document: { run: { font: FONT, size: S, color: '3A4250' } } } },
  sections: [{ properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: 567, bottom: 700, left: M, right: M, footer: 340 } } }, footers: { default: new Footer({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: W }], border: { top: { style: BorderStyle.SINGLE, size: 4, color: BLUE, space: 4 } }, children: [new TextRun({ text: 'NoosGuard · by Noosforge · Imagine the Future Workspace', font: FONT, size: 16, color: '5B6474' }), new TextRun({ text: '\tMã nguồn, cách chạy, cách gắn API: README.md trong file zip', font: FONT, size: 16, color: '5B6474' })] })] }) }, children }],
});
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log('wrote', OUT); });
