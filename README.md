# NoosGuard — Hạ tầng niềm tin cho mọi giao dịch số

> **Human Centered. AI Powered.** · Chủ đề: Trợ lý AI · An ninh mạng · Chống gian lận
> Noosforge → **NoosGuard** (nền tảng) → **NoosID · NoosShield · NoosPulse · NoosAI · Trợ lý AI · API**

NoosGuard là lớp chống gian lận chạy **bên cạnh** cổng thanh toán (Stripe, PayPal…) của cửa hàng online.
Mỗi đơn hàng được kiểm tra trước khi tiền đi: tốc độ và botnet (NoosPulse), chữ ký của đúng thiết bị
hoặc duyệt bằng passkey (NoosID), script lạ trên trang thanh toán (NoosShield), mô hình học máy và
mạng lưới gian lận (NoosAI). Kết quả: **cho qua / giữ lại để người duyệt / từ chối**, kèm giải thích.
Trợ lý AI (Claude) đọc dữ liệu thật của doanh nghiệp, phân tích, hướng dẫn tích hợp — và **làm thay thao tác
khi người dùng bấm “Đồng ý”**, bằng đúng quyền của họ, có nhật ký kiểm toán.

Hướng dẫn sử dụng 1 trang (link + tài khoản dùng thử), slide và **sơ đồ hệ thống** (kiến trúc, luồng giao dịch, trợ lý AI, bản đồ API, cấu trúc mã, hệ thống thiết kế — `docs/submission/NoosGuard-SoDo.pdf`) nằm trong `docs/submission/`.

Tài liệu bàn giao đầy đủ cho người/agent tiếp quản (triển khai, tính năng, tài khoản, kiểm thử, vấn đề còn mở, bước tiếp): [`docs/HANDOFF.md`](docs/HANDOFF.md); quy tắc cho agent: [`AGENTS.md`](AGENTS.md).

---

## 1. Sản phẩm đang chạy

| Thành phần | Địa chỉ |
|---|---|
| Website giới thiệu | https://site.noosguard.workers.dev |
| Dashboard doanh nghiệp | https://dash.noosguard.workers.dev/admin |
| Quản trị nền tảng (nhân viên) | https://admin.noosguard.workers.dev/ops |
| NoosID (ứng dụng passkey, mở trên điện thoại) | https://id.noosguard.workers.dev |
| Amazoo — sàn mẫu lớn (Stripe + PayPal sandbox) | https://amazoo.noosguard.workers.dev |
| NoosForge Merch — shop nhỏ mẫu (Stripe + PayPal sandbox) | https://merch.noosguard.workers.dev |

Tài khoản dùng thử cho giám khảo: xem hướng dẫn sử dụng (PDF). Tất cả thanh toán là **sandbox**
(thẻ test 4242 4242 4242 4242 của Stripe, PayPal sandbox) — không có tiền thật.

## 2. Cấu trúc mã nguồn

```
noosguard/                 nền tảng NoosGuard (repo này)
  server/                  API Node.js (Hono): /v1 cho cửa hàng, /api cho dashboard & quản trị,
                           NoosID (WebAuthn), NoosAI (mô hình, mạng lưới), trợ lý AI, webhook, email
  server/migrations/       lược đồ PostgreSQL (SQL thuần, có khóa băm chống sửa)
  src/                     giao diện React: website, dashboard, quản trị, NoosID
  sdk/node/                SDK @noosguard/node (TypeScript, không phụ thuộc)
  integrations/woocommerce plugin WordPress/WooCommerce
  e2e/                     kiểm thử đầu-cuối Playwright trên địa chỉ thật + kịch bản quay phim
  deploy/                  Docker Compose, Caddy, sao lưu, giám sát
amazoo/                    sàn mẫu Next.js 15 (repo riêng, đi kèm trong file zip)
noosforge-store/           shop mẫu Hono + React (repo riêng, đi kèm trong file zip)
```

## 3. Chạy

### 3a. Như bản đang triển khai (Docker Compose, đã dùng thật)

Yêu cầu: Docker Engine + Compose v2, 4 GB RAM. Đặt ba thư mục cạnh nhau như trên.

```bash
cd noosguard/deploy
cp .env.production.example .env      # điền mật khẩu, khóa; KHÔNG commit file này
C="docker compose -p noosguard -f docker-compose.prod.yml --env-file .env"
$C build postgres noosguard          # build từng dịch vụ một nếu máy ít RAM
$C build amazoo && $C build merch
$C up -d
```

Biến tùy chọn trong `.env`: `STRIPE_SECRET_KEY`/`AMAZOO_STRIPE_SECRET_KEY` (khóa test Stripe),
`PAYPAL_CLIENT_ID`/`PAYPAL_CLIENT_SECRET` và `AMAZOO_PAYPAL_*` (PayPal sandbox),
`ANTHROPIC_API_KEY` + `ANTHROPIC_BASE_URL` (Claude cho trợ lý AI; cũng có thể thêm trong
Quản trị → Cài đặt nền tảng → Nhà cung cấp AI), `SMTP_URL` (gửi mã OTP, email chào mừng).
Thiếu khóa nào thì tính năng đó tắt rõ ràng, phần còn lại vẫn chạy.
Chi tiết vận hành (HTTPS, sao lưu, rollback): `deploy/README.md`.

### 3b. Phát triển trên máy (không cần Docker)

```bash
npm install
npm run dev:server        # API trên :8787 (PostgreSQL nhúng PGlite trong .data/ nếu không đặt NG_DATABASE_URL)
npm run dev               # giao diện Vite, proxy /api về :8787
```

### 3c. Kiểm thử

```bash
npm run typecheck
npm test                  # giao diện
npm run test:server       # 32 bộ, 200+ ca: API, phân quyền, NoosID, AI, webhook, migration…
```

Kiểm thử đầu-cuối (`e2e/`, Playwright) chạy 9 hành trình trên địa chỉ thật, từ trang Quản trị →
Kiểm thử, rồi tự dọn dữ liệu.

## 4. Công nghệ

- **Backend:** Node.js 22, TypeScript, Hono, PostgreSQL 16 (PGlite khi phát triển), Zod, WebAuthn
  (SimpleWebAuthn), Web Push, Nodemailer.
- **Frontend:** React 19, React Router 7, Vite, Tailwind CSS 4, MapLibre GL (bản đồ), d3-force/d3-geo
  (mạng lưới), Framer Motion.
- **AI:**
  - NoosAI (tự xây, chạy trong hệ thống, không gửi dữ liệu ra ngoài): hồi quy logistic + cây tăng cường
    (GBDT) huấn luyện trên nhãn do người duyệt gán; mô hình mới chạy shadow và cần người thứ hai phê duyệt;
    phát hiện bất thường theo cửa sổ thời gian; phân tích mạng lưới (union-find, lan truyền rủi ro).
  - Trợ lý AI: Claude (Anthropic Messages API, gọi qua `@anthropic-ai/sdk`) với công cụ chỉ-đọc trên dữ liệu
    của doanh nghiệp (không gửi email, tên, số thẻ, IP) và công cụ **đề xuất thao tác** chỉ chạy sau khi
    người dùng bấm Đồng ý. Giới hạn 20 câu hỏi/người/ngày; chỉ trả lời trong phạm vi NoosGuard.
- **Thanh toán:** Stripe Checkout (test mode), PayPal Orders v2 (sandbox); tranh chấp từ Stripe/PayPal về
  NoosGuard qua webhook có kiểm chữ ký.
- **Hạ tầng:** Docker Compose, Caddy, Cloudflare (workers.dev) phía trước; sao lưu `pg_dump` hằng đêm có
  kiểm tra khôi phục.

## 5. Tài sản & thư viện có sẵn đã dùng

**Thư viện mã nguồn mở** (đều theo giấy phép MIT/ISC/BSD/Apache-2.0, xem `package.json` từng repo):
hono, @hono/node-server, pg, @electric-sql/pglite, zod, @simplewebauthn/server & browser, web-push,
nodemailer, qrcode, @anthropic-ai/sdk, react, react-dom, react-router-dom, vite, tailwindcss,
maplibre-gl, d3-force, d3-geo, topojson-client, world-atlas, framer-motion, @phosphor-icons/react, tsx,
vitest, Testing Library, Playwright; Amazoo: next, drizzle-orm, stripe, recharts, lucide-react,
class-variance-authority, clsx, tailwind-merge; shop mẫu: stripe, hono, react.

**Tài sản khác:**
- Phông chữ Be Vietnam Pro, Chakra Petch, JetBrains Mono (SIL Open Font License, Google Fonts) — tự host.
- Ranh giới quốc gia: Natural Earth qua gói `world-atlas` (public domain). Bản đồ vẽ bằng MapLibre,
  không dùng dịch vụ tile bên ngoài.
- Biểu tượng: Phosphor Icons (MIT), Lucide (ISC).
- Logo NoosGuard/Noosforge: do nhóm tự thiết kế.
- Ảnh sản phẩm trong hai shop mẫu chỉ để minh họa.
- Dịch vụ bên thứ ba ở chế độ thử: Stripe test mode, PayPal sandbox, Anthropic Claude (qua cổng API của
  nhóm), Cloudflare.

## 6. Công cụ AI đã dùng khi phát triển

- **Claude Code** (Anthropic, model Claude Opus): hỗ trợ viết mã, kiểm thử, rà soát bảo mật, viết tài liệu
  và dựng phim demo — các commit có dòng `Co-Authored-By: Claude`. Mọi thay đổi do nhóm xem xét và chạy
  kiểm thử trước khi triển khai.
- **Claude (Anthropic API)** là một phần của sản phẩm: trợ lý AI trong dashboard và trang quản trị.

## 7. Bảo mật & quyền riêng tư (tóm tắt)

Khóa API chỉ lưu bản băm; bí mật lưu mã hóa (AES-256-GCM); webhook ký HMAC; WebAuthn/passkey; 2FA (TOTP)
tùy chọn; phân quyền chi tiết theo vai trò + vai trò tùy chỉnh; maker-checker cho chính sách và mô hình;
CSP, chống CSRF, giới hạn tốc độ; nhật ký kiểm toán cho mọi thao tác (kể cả thao tác do trợ lý AI đề xuất).
Trợ lý AI không bao giờ nhận email, tên, số thẻ hay IP của khách hàng.

---

### English summary

NoosGuard is an anti-fraud trust layer that runs next to a shop's payment provider. Every order is checked
before money moves (velocity/botnets, device signature or passkey approval, checkout-page script monitoring,
ML models and fraud-ring graphs) and is allowed, held for a human, or denied — with an explanation. A Claude
assistant analyses the business's real data and **performs actions only after the user clicks Agree**, with
that user's permissions, audited. Run it with Docker Compose (§3a) or locally (§3b); tests in §3c.
Live links in §1; trial accounts are in the one-page user guide.
