# NoosGuard — Hạ tầng niềm tin cho mọi giao dịch số

> **Imagine the Future Workspace · Human Centered. AI Powered.**
> Chủ đề: **Trợ lý AI · An ninh mạng · Chống lừa đảo** (sản phẩm thuộc cả ba).
> Noosforge → **NoosGuard** (nền tảng) → **NoosID · NoosShield · NoosPulse · NoosAI · Trợ lý AI · API/SDK**

NoosGuard là lớp chống gian lận chạy **cạnh** cổng thanh toán (Stripe, PayPal…) của cửa hàng online.
Mỗi đơn hàng được kiểm tra **trước khi tiền đi**, rồi được **cho qua**, **giữ để người duyệt** hoặc
**từ chối**, luôn kèm lý do. Các lớp kiểm tra:

| Lớp | Việc nó làm |
|---|---|
| **NoosPulse** | Chặn botnet dò thẻ theo tốc độ và danh sách chặn |
| **Ký thiết bị** | Khóa P-256 không xuất được của trình duyệt ký đúng 10 trường của đơn hàng |
| **NoosID** | Chính chủ duyệt bằng passkey trên điện thoại, thấy đúng số tiền và cửa hàng |
| **NoosShield** | Phát hiện script lạ đọc ô số thẻ trên trang thanh toán (Magecart) |
| **NoosAI** | Mô hình học máy và mạng lưới gian lận; mọi điểm số đều có giải thích |

**Trợ lý AI (Claude)** đọc dữ liệu thật của doanh nghiệp (không định danh), phân tích và hướng dẫn
tích hợp. Người dùng chỉ cần ra lệnh; mỗi thao tác chỉ chạy **sau khi người dùng bấm “Đồng ý”**, bằng
đúng quyền của họ, và được ghi nhật ký kiểm toán.

### Ai dùng NoosGuard
| Đối tượng | Dùng để |
|---|---|
| **Cá nhân (người mua)** | Tự bảo vệ: duyệt thanh toán bằng passkey trong NoosID; không mật khẩu, không OTP để bị lừa lấy mất |
| **Người bán nhỏ** | Gắn vào shop trong vài bước (SDK, plugin WooCommerce, trang thanh toán dựng sẵn); được bảo vệ như sàn lớn mà không cần đội rủi ro |
| **Doanh nghiệp** | Dashboard: giao dịch, quyết định có giải thích, Sandbox Lab tấn công thử, mạng lưới gian lận, bản đồ, mô hình, hồ sơ vụ việc, phân quyền chi tiết |
| **Đội vận hành fintech** | Trang quản trị nền tảng: doanh nghiệp, người dùng, nhà cung cấp AI và quota, thống kê, sức khỏe hệ thống, kiểm thử E2E, kiểm toán, trợ lý AI riêng |

Hướng dẫn sử dụng 1 trang (link và tài khoản dùng thử), slide và sơ đồ hệ thống nằm trong
`docs/submission/` (bản PDF có trong bộ nộp). Tài liệu bàn giao kỹ thuật đầy đủ:
[`docs/HANDOFF.md`](docs/HANDOFF.md).

---

## 1. Dùng thử ngay (đang chạy thật)

| Thành phần | Địa chỉ | Thanh toán thử |
|---|---|---|
| Website | https://site.noosguard.workers.dev | — |
| Dashboard doanh nghiệp | https://dash.noosguard.workers.dev/admin | — |
| Quản trị nền tảng | https://admin.noosguard.workers.dev/ops | — |
| NoosID (mở trên điện thoại) | https://id.noosguard.workers.dev | — |
| **Amazoo** (sàn lớn) | https://amazoo.noosguard.workers.dev | **Stripe** (test mode): thẻ `4242 4242 4242 4242` |
| **NoosForge Merch** (shop nhỏ) | https://merch.noosguard.workers.dev | **PayPal** (sandbox): tài khoản người mua trong hướng dẫn sử dụng |

- **Tài khoản giám khảo** (đủ quyền, mật khẩu chung trong hướng dẫn sử dụng):
  `momotech-admin-dash`, `momotech-admin-site`, `momotech-admin-noosid`, `momotech-admin-amazoo`,
  `momotech-user-amazoo`, `momotech-admin-merch`.
- **Không có tiền thật.** Cả hai shop đều hỗ trợ cả Stripe lẫn PayPal; ở trên ghi cách thử gợi ý cho
  từng shop.

---

## 2. Gắn NoosGuard vào cửa hàng của bạn — ví dụ thật từ shop Merch

Shop `noosforge-store/` (Hono + React) tích hợp **đúng như một người bán nhỏ tự làm từ dashboard**:

- SDK `@noosguard/node` ở server;
- `noosguard.js` ở trình duyệt;
- bốn route cầu nối;
- một webhook có chữ ký.

Toàn bộ mã nằm trong `noosforge-store/server/app.ts` và `src/pages/Order.tsx`.

### Bước 1 — Tạo tài khoản và lấy khóa
Đăng ký tại dashboard (mã OTP 6 số qua email), rồi:
- **Onboarding:** thêm site của shop (origin được phép).
- **Onboarding → Tạo khóa bí mật test:**
  - `ngk_test_…` là khóa bí mật cho server, chỉ hiện một lần;
  - `ngp_…` là khóa công khai cho trình duyệt.
- **API & webhook:** nhập URL webhook của shop (ví dụ `https://shop.example/api/noosguard/webhook`),
  rồi bấm **Xoay vòng khóa ký** để nhận `whsec_…`.

Shop merch có trang **Admin → NoosGuard**: dán 3 khóa vào, bấm **Kiểm tra & kết nối**. Shop sẽ gọi thử
NoosGuard rồi lưu khóa đã mã hóa (AES-256-GCM). Cũng có thể đặt bằng biến môi trường
`NOOSGUARD_API_KEY`, `NOOSGUARD_PK` và `NOOSGUARD_WEBHOOK_SECRET`.

### Bước 2 — Cài SDK
```bash
npm install https://site.noosguard.workers.dev/sdk/noosguard-node-1.3.0.tgz
```
```ts
import { NoosGuard, NoosGuardError, verifyWebhook } from '@noosguard/node';
const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY!, baseUrl: 'https://site.noosguard.workers.dev' });
```

### Bước 3 — Bốn route cầu nối ở server
```ts
// 1) Bắt đầu kiểm tra một đơn (số tiền, khách hàng lấy từ đơn trên server, không tin trình duyệt)
app.post('/api/noosguard/start', async (c) => {
  const o = await loadOrder(db, body.orderId, body.token);
  const start = await ng.checkout.start(
    { orderRef: o.number, amountCents: o.total_cents, currency: 'USD', customerRef, deviceRef: body.deviceRef,
      customerEmail: o.email, merchantLabel: 'NoosForge Store' },
    { idempotencyKey: `start:${o.id}:${body.deviceRef}` },
  );
  if (start.next === 'deny') await setStatus(db, o, 'BLOCKED');   // NoosPulse/danh sách chặn đã từ chối
  return c.json(start);                                           // next: 'sign' | 'noosid' | 'deny'
});
// 2) Đăng ký khóa thiết bị (lần đầu của trình duyệt này)
app.post('/api/noosguard/enroll', async (c) => c.json(await ng.devices.enroll(customerRef, body.publicJwk, ua)));
// 3) Gửi chữ ký của thiết bị → quyết định ALLOW / HOLD / DENY
app.post('/api/noosguard/decide', async (c) => c.json(await ng.checkout.complete(body.sessionId, body.action, body.signature)));
// 4) Hỏi trạng thái (khi chờ NoosID hoặc chờ người duyệt)
app.post('/api/noosguard/status', async (c) => c.json(await ng.checkout.status(body.sessionId)));
```
Nếu NoosGuard tạm không trả lời (`NoosGuardError.unavailable`), shop áp dụng **fail mode** đã chọn trong
dashboard: `open` thì cho qua, `closed` thì giữ đơn.

### Bước 4 — Trình duyệt: `noosguard.js`
```html
<script src="https://site.noosguard.workers.dev/sdk/noosguard.js" data-key="ngp_…" async></script>
```
```ts
await window.NoosGuard.checkout({
  start:  (b) => api.post('/api/noosguard/start', { ...b, orderId, token }),
  enroll: (b) => api.post('/api/noosguard/enroll', b),
  decide: (b) => api.post('/api/noosguard/decide', b),
  status: (b) => api.post('/api/noosguard/status', b),
});
// Tạo khóa P-256 không xuất được, ký đúng đơn hàng; nếu cần thì hiện mã QR để chính chủ duyệt trong NoosID.
```

### Bước 5 — Chỉ thanh toán khi được cho qua, rồi báo lại NoosGuard
- **Trước khi gọi PayPal hoặc Stripe**, server kiểm tra lại: chỉ đơn `APPROVED` (ALLOW) hoặc `RELEASED`
  (đã được người duyệt cho qua) mới được thanh toán.
- **Sau khi thanh toán thành công:**
```ts
await ng.sessions.attachPayment(order.ng_session_id, captureId);   // tranh chấp về sau sẽ thành nhãn gian lận
await ng.events.report({ outcome: 'approved', orderRef, customerRef, amountCents, checkoutEndpoint: 'paypal', signed: true });
```

### Bước 6 — Webhook NoosGuard (đơn bị giữ được duyệt hoặc từ chối)
```ts
app.post('/api/noosguard/webhook', async (c) => {
  const event = verifyWebhook(await c.req.text(), c.req.header('x-noosguard-signature'), WEBHOOK_SECRET); // HMAC-SHA256
  if (event.event === 'session.released') /* cho thanh toán tiếp */;
  if (event.event === 'session.rejected') /* hủy đơn, không trừ tiền */;
  return c.json({ ok: true });
});
```

### Tranh chấp từ Stripe/PayPal
Trong dashboard, vào **Cài đặt → Payment providers**, thêm connector Stripe hoặc PayPal. Webhook tranh
chấp của PSP sẽ đi thẳng vào `https://site.noosguard.workers.dev/connectors/{stripe|paypal}/<token>`;
NoosGuard gắn nhãn gian lận cho giao dịch và tự mở hồ sơ tranh chấp.

### Cách khác
- **Plugin WooCommerce:** `integrations/woocommerce`.
- **Trang thanh toán dựng sẵn:** `POST /v1/checkout/pages`.
- **Tham khảo API:** Dashboard → Nhà phát triển (API reference và API explorer). Trợ lý AI trong
  dashboard cũng hướng dẫn tích hợp theo từng ngôn ngữ, với khóa thật của bạn.

---

## 3. Cấu trúc mã nguồn (file zip)

```
noosguard/                 nền tảng NoosGuard
  server/                  API Node.js (Hono): /v1 cho shop, /api cho dashboard & quản trị, NoosID (WebAuthn),
                           NoosAI (mô hình, mạng lưới), trợ lý AI + thao tác có xác nhận, webhook, email
  server/migrations/       lược đồ PostgreSQL (SQL thuần, có khóa băm chống sửa)
  src/                     giao diện React: website, dashboard, quản trị, NoosID
  sdk/node/                SDK @noosguard/node (TypeScript, không phụ thuộc)
  integrations/woocommerce plugin WordPress/WooCommerce
  e2e/                     kiểm thử đầu-cuối Playwright trên địa chỉ thật + kịch bản quay phim
  deploy/                  Docker Compose, Caddy, Cloudflare Worker, sao lưu, giám sát
  docs/                    HANDOFF (bàn giao), sơ đồ, hướng dẫn, slide
amazoo/                    sàn mẫu Next.js 15 (Stripe Checkout + PayPal Orders v2)
noosforge-store/           shop mẫu Hono + React (Stripe Checkout + PayPal JS SDK)
```

## 4. Cách chạy

### 4a. Như bản đang triển khai (Docker Compose)
Yêu cầu: Docker Engine + Compose v2, ~6 GB RAM. Đặt ba thư mục cạnh nhau như trên.
```bash
cd noosguard/deploy
cp .env.production.example .env      # điền mật khẩu và khóa; KHÔNG commit file này
C="docker compose -p noosguard -f docker-compose.prod.yml --env-file .env"
$C build noosguard && $C build amazoo && $C build merch   # build từng dịch vụ một
$C up -d
```

Các biến tùy chọn; thiếu biến nào thì tính năng đó tự tắt, phần còn lại vẫn chạy:

| Biến | Dùng cho |
|---|---|
| `STRIPE_SECRET_KEY`, `AMAZOO_STRIPE_SECRET_KEY` | Khóa test của Stripe |
| `PAYPAL_CLIENT_ID`/`PAYPAL_CLIENT_SECRET`, `AMAZOO_PAYPAL_*` | PayPal sandbox |
| `ANTHROPIC_API_KEY` + `ANTHROPIC_BASE_URL` | Claude cho trợ lý AI (cũng thêm được ở Quản trị → Nhà cung cấp AI) |
| `SMTP_URL` | Gửi mã OTP và email |

Truy cập công khai qua Cloudflare dùng thêm `docker-compose.edge.yml` và `deploy/edge/`. Xem
`deploy/README.md` và `docs/HANDOFF.md`.

### 4b. Phát triển trên máy (không cần Docker)
```bash
npm install
npm run dev:server        # API :8787 (PostgreSQL nhúng PGlite trong .data/ nếu không đặt NG_DATABASE_URL)
npm run dev               # giao diện Vite, proxy /api về :8787
```

### 4c. Kiểm thử
```bash
npm run typecheck
npm test                                   # giao diện
env -u ANTHROPIC_API_KEY npm run test:server   # 33 bộ, 208 ca: API, phân quyền, NoosID, AI, webhook, migration…
```
Kiểm thử đầu-cuối gồm 9 hành trình (Playwright) chạy trên địa chỉ thật, khởi chạy từ trang
Quản trị → Kiểm thử E2E, rồi tự dọn dữ liệu.

---

## 5. Công nghệ

- **Backend:** Node.js 22, TypeScript, Hono, PostgreSQL 16 (PGlite khi phát triển), Zod, WebAuthn
  (SimpleWebAuthn), Web Push, Nodemailer.
- **Frontend:** React 19, React Router 7, Vite, Tailwind CSS 4, MapLibre GL, d3-force/d3-geo,
  Framer Motion.
- **AI trong sản phẩm:**
  - **NoosAI** do nhóm tự xây, chạy trong hệ thống, dữ liệu không rời nền tảng:
    - hồi quy logistic + cây tăng cường (GBDT), huấn luyện trên nhãn do con người gán;
    - mô hình mới chạy shadow, cần người thứ hai duyệt mới được ra quyết định;
    - phát hiện bất thường theo cửa sổ thời gian;
    - mạng lưới gian lận (union-find, lan truyền rủi ro).
  - **Trợ lý AI:** Claude (Anthropic Messages API qua `@anthropic-ai/sdk`).
    - Công cụ chỉ đọc trên dữ liệu không định danh.
    - Công cụ **đề xuất thao tác**, chỉ chạy sau khi người dùng bấm Đồng ý.
    - Giới hạn 20 câu/người/ngày; chỉ trả lời trong phạm vi NoosGuard.
    - Có trợ lý riêng cho đội vận hành.
- **Thanh toán:** Stripe Checkout (test mode), PayPal Orders v2 (sandbox), connector tranh chấp có
  kiểm tra chữ ký.
- **Hạ tầng:** Docker Compose, Caddy, Cloudflare Workers + Tunnel, sao lưu `pg_dump` hằng đêm có
  kiểm tra khôi phục, watchdog.

## 6. Tài sản có sẵn và thư viện mã nguồn mở

**Thư viện mã nguồn mở** (giấy phép MIT/ISC/BSD/Apache-2.0; danh sách đầy đủ trong `package.json` của
từng repo):
- **Nền tảng NoosGuard:**
  - server: hono, @hono/node-server, pg, @electric-sql/pglite, zod, @simplewebauthn/server và
    browser, web-push, nodemailer, qrcode, @anthropic-ai/sdk;
  - giao diện: react, react-dom, react-router-dom, vite, tailwindcss, maplibre-gl, d3-force, d3-geo,
    topojson-client, world-atlas, framer-motion, @phosphor-icons/react;
  - công cụ và kiểm thử: tsx, vitest, Testing Library, Playwright.
- **Amazoo:** next, drizzle-orm, stripe, recharts, lucide-react, class-variance-authority, clsx,
  tailwind-merge.
- **Shop merch:** hono, stripe, react, PayPal JS SDK (tải từ paypal.com).

**Tài sản khác:**
- **Phông chữ:** Be Vietnam Pro, Chakra Petch, JetBrains Mono (SIL Open Font License), tự host.
- **Bản đồ:** ranh giới quốc gia từ Natural Earth qua `world-atlas` (public domain), vẽ bằng
  MapLibre; không dùng dịch vụ tile bên ngoài.
- **Biểu tượng:** Phosphor Icons (MIT), Lucide (ISC).
- **Logo NoosGuard/Noosforge:** do nhóm tự thiết kế.
- **Ảnh sản phẩm** trong hai shop mẫu: chỉ để minh họa. Shop merch ghi rõ là cửa hàng thử nghiệm,
  không bán hàng thật.
- **Nhạc nền và hiệu ứng âm thanh** của video: tự tổng hợp bằng mã (`e2e/promo4/audio.py`), không dùng
  bản ghi có bản quyền.
- **Dịch vụ bên thứ ba ở chế độ thử:** Stripe test mode, PayPal sandbox, Anthropic Claude (qua cổng API
  của nhóm), Cloudflare.

## 7. Công cụ AI đã dùng khi phát triển

| Công cụ | Vai trò |
|---|---|
| **Antigravity** | Dựng khung dự án ban đầu: cấu trúc repo, giao diện và các trang nền |
| **Claude Code** (Anthropic, model Claude Opus) | Xây các tính năng hệ thống: API và bộ quyết định, NoosID, NoosAI, trợ lý AI có xác nhận, thanh toán Stripe/PayPal, dashboard và trang quản trị, bảo mật, kiểm thử, triển khai, tài liệu, video demo. Các commit do Claude Code hỗ trợ có dòng `Co-Authored-By: Claude` |
| **Codex** (OpenAI) | Kiểm tra: rà soát mã, kiểm thử lại, tìm lỗi |
| **Paradev** | Điều phối agent và task: chia việc, chạy song song, theo dõi tiến độ giữa các agent |

Mọi thay đổi do nhóm xem xét, chạy kiểm thử (unit + E2E trên địa chỉ thật) trước khi triển khai.

**Claude (Anthropic API) cũng là một phần của sản phẩm:** đó là trợ lý AI trong dashboard và trang
quản trị.

## 8. Bảo mật và quyền riêng tư (tóm tắt)

- Khóa API chỉ lưu bản băm; bí mật mã hóa AES-256-GCM; webhook ký HMAC, có xoay vòng khóa.
- Passkey (WebAuthn); 2FA (TOTP) tùy chọn; phân quyền chi tiết và vai trò tùy chỉnh; che dữ liệu
  cá nhân theo quyền.
- Maker-checker cho chính sách và mô hình.
- CSP, chống CSRF, giới hạn tốc độ.
- Nhật ký kiểm toán cho mọi thao tác, kể cả thao tác do trợ lý AI đề xuất.
- Tài khoản giám khảo dùng chung không đổi được email, mật khẩu hay 2FA.
- Trợ lý AI không bao giờ nhận email, tên, số thẻ hay IP của khách hàng.

---

### English summary

NoosGuard is an anti-fraud trust layer that runs next to a shop's payment provider. Every order is
checked before money moves:
- velocity and botnets;
- the device signing the exact order, or the owner approving with a passkey (NoosID);
- checkout-page script monitoring;
- ML models and fraud-ring graphs.

Each order is allowed, held for a human, or denied, always with an explanation. A Claude assistant
analyses the business's real data and **performs actions only after the user clicks Agree**.

- **Try it live:** §1. Amazoo pays with Stripe test cards, Merch with PayPal sandbox; jury accounts
  are in the user guide.
- **Integrate:** §2, the real Merch code.
- **Run:** §4.
- **Tech, assets and libraries:** §5–6.
- **AI tools used to build it:** Antigravity (scaffold), Claude Code (system features), Codex (review
  and testing), Paradev (agent and task orchestration), §7.
