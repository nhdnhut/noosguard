<a id="top"></a>

# NoosGuard: Tài liệu kỹ thuật

**Tiếng Việt** · [English (HANDOFF.md)](HANDOFF.md) · [README](../README.md)

> Tài liệu này mô tả NoosGuard ở mức kỹ thuật: sản phẩm gồm những mô-đun nào, đang chạy ở đâu,
> cấu hình ra sao, mã nằm ở đâu, tính năng nào đã kiểm chứng, cách kiểm thử và dựng lại từng
> tài liệu nộp bài. Mọi thông tin dưới đây được đối chiếu với mã nguồn và hệ thống đang chạy
> (cập nhật 03/12/2026). Chỗ nào chưa kiểm chứng thì ghi rõ.
>
> Tài liệu không chứa mật khẩu, khóa hay tài khoản cá nhân nào. Mọi bí mật chỉ nằm trong
> `deploy/.env` trên máy chủ.

### Mục lục
0. [Tóm tắt](#0-tóm-tắt)
1. [Sản phẩm và các mô-đun](#1-sản-phẩm-và-các-mô-đun)
2. [Hệ thống đang chạy](#2-hệ-thống-đang-chạy)
3. [Cấu hình và bí mật](#3-cấu-hình-và-bí-mật)
4. [Tài khoản](#4-tài-khoản)
5. [Bản đồ mã nguồn](#5-bản-đồ-mã-nguồn)
6. [Trạng thái tính năng](#6-trạng-thái-tính-năng)
7. [Kiểm thử](#7-kiểm-thử)
8. [Quy trình làm video](#8-quy-trình-làm-video)
9. [Tài liệu nộp bài và cách dựng lại](#9-tài-liệu-nộp-bài-và-cách-dựng-lại)
10. [Vấn đề đã biết](#10-vấn-đề-đã-biết)
11. [Việc nên làm tiếp](#11-việc-nên-làm-tiếp)
12. [Kiểm tra trước khi báo "xong"](#12-kiểm-tra-trước-khi-báo-xong)

---

## 0. Tóm tắt

- **NoosGuard là gì:** lớp chống gian lận chạy **cạnh** cổng thanh toán (Stripe, PayPal) của
  cửa hàng. Mỗi đơn hàng được kiểm tra **trước khi tiền đi**:
  - tốc độ và botnet dò thẻ (NoosPulse);
  - thiết bị ký đúng đơn hàng, hoặc chính chủ duyệt bằng passkey (NoosID);
  - script lạ trên trang thanh toán (NoosShield);
  - mô hình học máy và mạng lưới gian lận (NoosAI).

  Kết quả luôn là **CHO QUA / GIỮ ĐỂ NGƯỜI DUYỆT / TỪ CHỐI**, kèm lý do. Trợ lý AI (Claude)
  phân tích dữ liệu thật của doanh nghiệp và **chỉ thực hiện thao tác sau khi người dùng bấm
  "Đồng ý"**, bằng đúng quyền của người đó, có nhật ký kiểm toán.
- **Cuộc thi:** "Imagine the Future Workspace (Human Centered. AI Powered.)". Chủ đề: Trợ lý
  AI, An ninh mạng, Chống lừa đảo. Sản phẩm phải dùng được trực tuyến và AI phải là lõi.
- **Trạng thái:**
  - Đang chạy thật trên các địa chỉ công khai `*.noosguard.workers.dev`.
  - Kiểm thử đầu-cuối (E2E) **9/9 đạt** trên hệ thống thật (02/12/2026).
  - Kiểm thử máy chủ **213/213**, giao diện **14/14** (02/12/2026); shop Merch 19, Amazoo 6.
  - Quét toàn bộ giao diện ngày 02/12/2026: 124 trang trên 6 địa chỉ, máy tính và điện
    thoại, 0 lỗi JavaScript; các lỗi bố cục tìm thấy đã sửa trong ngày.
  - Thanh toán sandbox thật đã chạy với Stripe (test mode) và PayPal (sandbox) trên cả hai
    shop mẫu.

---

## 1. Sản phẩm và các mô-đun

### Các mô-đun

| Mô-đun | Việc nó làm | Mã nguồn |
|---|---|---|
| **NoosGuard API** | `/v1` cho shop: mở phiên cho từng đơn, gắn thiết bị, quyết định, gắn mã thanh toán, báo sự kiện, kiểm tra Pulse, trang thanh toán dựng sẵn | `server/routes/v1.ts`, `server/services/trust.ts` |
| **NoosPulse** | Tốc độ, dò thẻ, botnet, danh sách chặn, chạy trước ngân hàng | `server/services/pulse.ts` |
| **Ký thiết bị** | Khóa P-256 không xuất được trong trình duyệt ký 10 trường chuẩn hóa của đơn | SDK `noosid.js` trong `public/`, `trust.ts` |
| **NoosID** | Ứng dụng không mật khẩu (passkey/WebAuthn, Web Push): chính chủ duyệt thanh toán khi thấy đúng số tiền, cửa hàng, đơn hàng | `src/app/routes/noosid/`, `server/routes/noosid.ts`, `server/services/noosid.ts` |
| **NoosShield** | Theo dõi script trên trang thanh toán (lắng nghe ô nhập, script mới, báo cáo CSP) | `server/services/shield.ts`, `/v1/shield/*` |
| **NoosAI** | Thu đặc trưng; mô hình hồi quy logistic và GBDT học từ nhãn của con người; shadow, người thứ hai duyệt rồi mới lên champion; playbook; cửa sổ bất thường; mạng lưới giao dịch (union-find, lan truyền rủi ro); phân tích bản đồ; giải thích | `server/services/ml/*`, `noosai.ts`, `graph.ts`, `anomaly.ts`, `insight.ts`, `copilot.ts` |
| **Mô hình nền (tham khảo)** | Mô hình của nền tảng, chỉ học trên dữ liệu Sandbox Lab; chấm điểm cho doanh nghiệp chưa có champion. **Chỉ để tham khảo:** không bao giờ tự giữ, tự miễn, hay một mình gợi ý "từ chối" | `server/services/ml/baseline.ts`, `playbooks.ts`, `copilot.ts` (`ruleSuggestion`) |
| **Trợ lý AI (dashboard)** | Claude với công cụ chỉ đọc trên dữ liệu không định danh, cộng `propose_action` (bấm Đồng ý mới chạy) | `server/services/assistant.ts`, `assistantActions.ts`, `server/routes/assistant.ts`, `src/console/Assistant.tsx` |
| **Trợ lý AI cho nhân viên** | Công cụ đọc toàn nền tảng và đề xuất thao tác cho nhân viên (chỉ quản trị nền tảng) | `server/services/staffAssistant.ts`, `server/routes/opsPlatform.ts` |
| **Vụ việc** | Hồ sơ gian lận thủ công và tự động: giao người, ghi chú, nhắc tên, gói bằng chứng chargeback, kết luận | `server/services/cases.ts`, `server/routes/cases.ts` |
| **Connector** | Webhook tranh chấp của Stripe và PayPal thành nhãn gian lận và vụ việc DISPUTE | `server/routes/connectors.ts`, `server/services/connectors.ts` |
| **Webhook gửi đi** | Ký HMAC-SHA256 (`session.held/released/rejected`, `policy.activated`, `ping`); xoay vòng khóa, gửi lại, gửi thử | `server/services/webhooks.ts` |
| **Sandbox Lab** | Tấn công giả lập ở chế độ Test (baseline, card_testing, skimmer, ato, cashout, auto_order), xem kết quả từng lớp và phản ứng bằng một cú bấm | `server/services/lab/*`, `server/routes/lab.ts` |
| **SDK và plugin** | `@noosguard/node` 1.3.0 (tải dạng tgz từ site), plugin WooCommerce, trang thanh toán dựng sẵn `/pay/:id` | `sdk/node`, `integrations/woocommerce`, `server/routes/pay.ts` |

### Shop mẫu (repo riêng)

- **Amazoo** (`amazoo/`, Next.js 15 + Drizzle): sàn lớn để đối chiếu.
  - Cổng thanh toán: Stripe Checkout, PayPal Orders v2; CARD và PAYQR là giả lập, chỉ dùng
    khi chưa cấu hình Stripe.
  - Có trang quản trị và phân quyền riêng.
  - Dùng NoosGuard ở chế độ **Live** cho đơn thật của shop; dữ liệu Sandbox Lab ở chế độ Test.
- **NoosForge Merch** (`noosforge-store/`, Hono + React/Vite): ví dụ shop nhỏ.
  - Thanh toán: Stripe Checkout và nút PayPal JS SDK.
  - Chủ shop kết nối NoosGuard bằng cách dán khóa ở trang quản trị.
  - Có thanh thông báo rõ đây là cửa hàng thử nghiệm, không bán hàng thật.
- **WP Test Shop** (WordPress + WooCommerce + plugin): dự án compose riêng `deploy/wp-test`,
  dùng cho hành trình E2E số 6.

---

## 2. Hệ thống đang chạy

### Địa chỉ công khai

| Ứng dụng | Địa chỉ |
|---|---|
| Website, SDK, tài liệu | https://site.noosguard.workers.dev |
| Dashboard doanh nghiệp | https://dash.noosguard.workers.dev/admin |
| Quản trị nền tảng (nhân viên) | https://admin.noosguard.workers.dev/ops |
| NoosID | https://id.noosguard.workers.dev |
| Amazoo | https://amazoo.noosguard.workers.dev |
| NoosForge Merch | https://merch.noosguard.workers.dev |
| Connector Stripe/PayPal | `https://site.noosguard.workers.dev/connectors/{stripe,paypal}/<token>` |

Biến cấu hình địa chỉ: `NG_HOST_SITE`, `NG_HOST_DASH`, `NG_HOST_ADMIN`, `NG_HOST_ID`,
`SHOP_DOMAIN`, `MERCH_DOMAIN`.

**Quy tắc đăng nhập theo địa chỉ:**
- Nhân viên chỉ đăng nhập ở địa chỉ `admin.`.
- Doanh nghiệp chỉ đăng nhập ở `dash.`.
- Không tự chuyển phiên đăng nhập giữa các địa chỉ.

### Hạ tầng (một máy, không mở cổng)

```
Người dùng → Cloudflare Worker (*.workers.dev, deploy/edge/worker.js; thêm X-Ng-Edge-Secret + IP khách)
           → Cloudflare Quick Tunnel (container cloudflared: tunnel-guard, tunnel-shop, tunnel-merch)
           → Caddy (Caddyfile.edge: chỉ phục vụ request có NG_EDGE_SECRET)
           → noosguard:8787 | amazoo:3000 | merch:8080
           → postgres:16 (cơ sở dữ liệu: noosguard, amazoo, merch)
```

Sơ đồ chi tiết (các site, nhóm API, luồng thanh toán, cấu trúc mã): xem mục
[Sơ đồ logic trong README](../README.md#sơ-đồ-logic).

- **Container:** `noosguard`, `amazoo`, `merch`, `postgres`, `caddy`, `tunnel-*`, `e2e-runner`.
  Tên dự án compose: `noosguard`.
- **WordPress:** shop thử WooCommerce là dự án riêng `noosguard-wptest`.
- **Địa chỉ Quick Tunnel đổi mỗi khi container tunnel khởi động lại:**
  - `deploy/edge/watchdog.sh` (cron 3 phút) phát hiện và chạy `deploy/edge/deploy-workers.sh`
    để trỏ lại Worker. Script dùng `wrangler`, cần đăng nhập `npx wrangler login` một lần.
  - Sự kiện của watchdog hiện ở trang `/ops/status`.
- **Cron** (`crontab -l`, đánh dấu `# noosguard-ops`):
  - `backup.sh` lúc 03:15 (`pg_dump` mọi cơ sở dữ liệu vào `deploy/backups/`);
  - `restore-check.sh` lúc 03:45 (thử khôi phục);
  - watchdog mỗi 3 phút.

### Lệnh deploy (đúng như đang dùng)

```bash
cd noosguard/deploy
C="docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml -f docker-compose.local.yml --env-file .env"
$C build noosguard && $C up -d noosguard      # tương tự: amazoo, merch, e2e-runner
```

- **Không bao giờ chạy `$C up -d` mà không ghi tên dịch vụ, và không chạy `$C up -d caddy`:**
  - `docker-compose.local.yml` đổi Caddy sang `Caddyfile.local`, vốn chuyển hướng sang https.
  - Khi đó mọi địa chỉ công khai trả 308 về chính nó. Việc này đã xảy ra ngày 02/12/2026,
    khoảng 5 phút.
  - Caddy, tunnel và khởi động lại thông thường chỉ dùng bộ edge:
    `docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env`.
- **Sau khi khởi động lại máy hoặc gặp sự cố:**
  - Chạy `deploy/recover.sh`: cơ sở dữ liệu, rồi từng ứng dụng một, rồi edge, kiểm tra địa chỉ
    công khai, trỏ lại Worker nếu cần.
  - Chạy nhiều lần cũng an toàn: khi hệ thống đang khỏe, nó không tạo lại gì.
  - Hướng dẫn từng bước: [`VAN-HANH-KHAN-CAP.md`](VAN-HANH-KHAN-CAP.md).
- **Máy có khoảng 6 GB RAM:** build **từng dịch vụ một**. Build Next.js của Amazoo tốn nhiều
  nhất.
- **Image NoosGuard:** chạy `node --import tsx server/index.ts`. Dockerfile chép `server/` và
  một số file trong `src/` mà server dùng (`src/modules/ai/windowModel.ts`,
  `src/console/guides.ts`). Test `server/dockerfile.test.ts` báo lỗi nếu server import một file
  trong `src/` mà Dockerfile chưa chép; thiếu một file như vậy từng làm production dừng.
- **Migration** chạy khi khởi động: `server/migrations/NNN_*.sql`, hiện có 001 đến 038.
  - Mỗi file cần một dòng sha256 trong `server/migrations.lock.json`
    (`npm run migrations:lock` hoặc thêm tay); có test kiểm tra.
  - **Không bao giờ sửa migration đã chạy**, kể cả phần chú thích.
- **Khi khởi động, tài khoản giám khảo được đồng bộ** từ biến môi trường: NoosGuard
  (`server/services/judges.ts`), Amazoo (`src/db/judges.ts`), Merch. Amazoo còn **tạm khóa
  các tài khoản mẫu vẫn dùng mật khẩu ghi trong README** trừ khi đặt
  `AMAZOO_PUBLIC_SAMPLE_ACCOUNTS=true`.
- **Kiểm tra sức khỏe:** `/api/health` cần đăng nhập (trả 401 khi chưa đăng nhập là bình
  thường); trang đăng nhập dashboard trả 200.

### Kho mã

| Repo | Thư mục | Nhánh | Remote |
|---|---|---|---|
| NoosGuard | `noosguard/` | `platform-v2` | github.com/nhdnhut/noosguard (`main` là nhánh gốc của PR, chưa gộp) |
| Amazoo | `amazoo/` | `noosguard-integration` | github.com/nhdnhut/amazoo |
| NoosForge Merch | `noosforge-store/` | nhánh cục bộ | chưa có remote; có trong file zip nộp bài |

---

## 3. Cấu hình và bí mật

Mọi bí mật **chỉ** nằm trong `noosguard/deploy/.env`. File này nằm trong `.gitignore` và được
bash đọc trực tiếp, nên giá trị có dấu cách hoặc `|` phải đặt trong ngoặc kép. Không in, ghi
log, commit hay dán bất kỳ giá trị nào trong đó ra ngoài. `deploy/.env.production.example`
liệt kê đủ các biến với giá trị trống.

| Nhóm | Biến |
|---|---|
| **Địa chỉ** | `NG_DOMAIN`, `SHOP_DOMAIN`, `MERCH_DOMAIN`; `NG_HOST_SITE`, `NG_HOST_DASH`, `NG_HOST_ADMIN`, `NG_HOST_ID`; `NG_PUBLIC_URL`, `NG_RP_ID`, `NG_RP_ORIGINS` |
| **Bí mật lõi** | `POSTGRES_PASSWORD`; `NG_SECRETS_KEY` (AES-256-GCM cho bí mật lưu trong DB); `NG_SEED_PASSWORD`, `NG_SEED_ADMIN_PASSWORD`; `NG_EDGE_SECRET`; `NG_RUNNER_TOKEN` (trình chạy E2E gọi `/api/internal`) |
| **Nhân viên** | `NG_STAFF_EMAIL`, `NG_STAFF_PASSWORD` |
| **Amazoo** | Khóa NoosGuard `NG_AMAZOO_*`; bí mật shop `AMAZOO_SESSION_SECRET`, `AMAZOO_SECRETS_KEY`, `AMAZOO_SUPERADMIN_PASSWORD`, `AMAZOO_STAFF_PASSWORD`; Stripe `AMAZOO_STRIPE_SECRET_KEY`, `AMAZOO_STRIPE_PUBLISHABLE_KEY`; PayPal `AMAZOO_PAYPAL_CLIENT_ID`, `AMAZOO_PAYPAL_CLIENT_SECRET`, `AMAZOO_PAYPAL_WEBHOOK_ID` |
| **Merch** | `MERCH_NG_*` (doanh nghiệp, khóa, khóa công khai, khóa webhook trên NoosGuard); `STORE_SECRET`, `STORE_ADMIN_PASSWORD`; Stripe `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`; PayPal `PAYPAL_ENV`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` |
| **Shop WooCommerce thử** | `WP_*` |
| **Email** | `SMTP_URL`, `MAIL_FROM` (mã OTP đăng ký cần hai biến này) |
| **AI** | `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`, `NG_AI_MODEL`: khóa cổng API của nhóm, dùng làm dự phòng. Nhà cung cấp chính nằm trong bảng `ai_providers` (Quản trị → Cài đặt nền tảng → Nhà cung cấp AI), có kiểm tra quota và tự chuyển khi lỗi |
| **Giám khảo** | `NG_JUDGE_SITE_USER`, `NG_JUDGE_DASH_USER`, `NG_JUDGE_NOOSID_USER`, `NG_JUDGE_PASSWORD`; `AMAZOO_JUDGE_USER`, `AMAZOO_JUDGE_SHOPPER_USER`, `AMAZOO_JUDGE_PASSWORD`; `STORE_JUDGE_USER`, `STORE_JUDGE_PASSWORD` |
| **Khác** | `NG_DEMO_MODE`, `NG_MONITOR_EXTRA`, `AMAZOO_DIR` |

Thiếu khóa của tích hợp nào (thanh toán, AI, email) thì tích hợp đó tự tắt rõ ràng, phần còn
lại vẫn chạy.

---

## 4. Tài khoản

### Tài khoản giám khảo

Dùng chung, đủ quyền. Mật khẩu chung nằm trong hướng dẫn sử dụng 1 trang gửi ban tổ chức.

| Tên đăng nhập | Ở đâu | Vai trò |
|---|---|---|
| `momotech-admin-site` | `admin.` → `/ops` | Quản trị nền tảng (PLATFORM_ADMIN) |
| `momotech-admin-dash` | `dash.` → `/admin` | Chủ sở hữu (OWNER) của Amazoo, NoosForge Store, WP Test Shop |
| `momotech-admin-noosid` | NoosID → "Đăng nhập dành cho giám khảo" | Người dùng NoosID; cần tự thêm passkey của mình để duyệt |
| `momotech-admin-amazoo` | Amazoo `/login` → `/admin` | SUPER_ADMIN |
| `momotech-user-amazoo` | Amazoo `/login` | Khách mua hàng |
| `momotech-admin-merch` | Merch `/admin` | Quản trị shop |

- **Cách lưu:** tên đăng nhập được lưu thành `<tên>@judges.local`, một tên miền dành riêng,
  không bao giờ nhận thư. Ô đăng nhập nhận cả email lẫn tên.
- **Bảo vệ tài khoản dùng chung:** tài khoản giám khảo **không đổi được email, mật khẩu hay
  2FA** (lỗi 403 `shared_account`). Trước khi có quy tắc này, một người đã đổi email tài khoản
  dash của giám khảo và khóa ngoài mọi người khác.

### Tài khoản khác

- **Nhân viên:** lấy từ `NG_STAFF_EMAIL` / `NG_STAFF_PASSWORD`; hàng đợi E2E cũng dùng tài
  khoản này. Chưa bắt buộc 2FA cho nhân viên (quyết định của nhóm).
- **Tài khoản console tạo sẵn:** `owner@amazoo.local` (OWNER của Amazoo) và
  `approver@amazoo.local` (APPROVER), dùng `NG_SEED_PASSWORD`; `analyst@noosguard.local` và
  `auditor@noosguard.local` (vai trò nhân viên). Trang đăng nhập không liệt kê tài khoản nào
  (`/api/public/demo` trả `enabled:false` ở production).
- **PayPal sandbox:** có một tài khoản doanh nghiệp (người nhận tiền) và một tài khoản cá nhân
  (người mua). Thông tin đăng nhập chỉ có trong hướng dẫn sử dụng nộp ban tổ chức, không nằm
  trong repo.
  - Trả bằng tài khoản doanh nghiệp sẽ lỗi `CANNOT_PAY_SELF`.
  - Trả bằng thẻ khách vãng lai trong sandbox bị từ chối `INSTRUMENT_DECLINED`.
  - **Hãy dùng tài khoản cá nhân.**
- **Thẻ test Stripe:** `4242 4242 4242 4242` (thành công) và `4000 0000 0000 0259` (tranh
  chấp, tạo vụ việc DISPUTE trong NoosGuard, hành trình E2E 7b).

---

## 5. Bản đồ mã nguồn

```
server/
  index.ts, app.ts        ứng dụng Hono: gắn route, CSP và header bảo mật, giới hạn tốc độ, beacon /api/public/pv
  env.ts, db.ts           đọc biến môi trường; PostgreSQL (pg) hoặc PGlite (NG_DATABASE_URL, mặc định pglite://./.data/noosguard; memory:// khi test)
  lib/                    access.ts (TenantContext, can/require), permissions.ts (20 quyền, quyền thành viên/nhân viên,
                          vai trò tùy chỉnh), crypto.ts (băm, AES-GCM, token), http.ts (lỗi ApiError)
  routes/   (19 file, 274 endpoint)
    v1.ts 20 · noosid.ts 25 · console.ts 62 (+ gắn route) · insights 17 · lab 13 · ml 12 · ops 5 · settings 18
    assistant 4 · cases 11 · developers 7 · team 4 · transactions 3 · platform 39 · opsPlatform 24
    connectors 2 · pay 4 · inquiries 1 · testruns (nội bộ) 3
    gắn tại: /v1, /noosid/api, /connectors, /api/internal, /api/public/{pay,inquiries}, /api (console),
             /api/settings, /api/assistant, /api/cases, /api/dev, /api/team, /api/transactions, /api/ops
  services/  trust, pulse, shield, protection, policy, autodecide, cases, webhooks, connectors, integration,
             assistant, assistantActions, staffAssistant, aiProvider, copilot, insight, noosai, graph, anomaly,
             map, analytics, runtime, monitor, opsAlerts, mail/mailer/mailTemplates, notify, push, profile,
             passwords, platformSettings, judges, pages, sandbox, retention, tenants, noosid, cards, lab/, ml/
  migrations/  001-038 + migrations.lock.json
  *.test.ts    33 file / 213 ca (vitest, DB PGlite trong bộ nhớ; cổng Anthropic giả trong test trợ lý)
src/  React 19 + Vite + Tailwind 4 + React Router 7
  app/routes/  website · admin/ (dashboard) · ops/ (quản trị nền tảng) · noosid/
  app/layouts/ AdminLayout, OpsLayout, PublicLayout
  console/     ui.tsx (thành phần cơ bản), charts.tsx, Assistant.tsx, DecisionDetail, GeoMap (maplibre), guides.ts
  i18n/locales/{vi,en}/*.ts   mọi chuỗi giao diện có đủ hai ngôn ngữ
sdk/node/              @noosguard/node 1.3.0 (không phụ thuộc thư viện ngoài)
integrations/woocommerce/
e2e/  specs/ (hành trình 1-6, amazoo-stripe 7/7b, developers 8), cleanup.mjs, promo3/ promo4/ (video), render-pdf.mjs
deploy/  compose, Caddyfile(.edge/.local), edge/ (worker, watchdog), backup.sh, restore-check.sh, recover.sh, wp-test/
docs/  TAI-LIEU-KY-THUAT.md (file này), HANDOFF.md (bản tiếng Anh), JUDGES.md, ARCHITECTURE.md, submission/*
scripts/office/  dựng bản PowerPoint/Word có thể sửa (build-pptx, build-guide, md2docx, embed-fonts)
DESIGN.md / PRODUCT.md  hệ thống thiết kế và bối cảnh sản phẩm
```

### Các trang dashboard (`/admin/...`)

- **Trang chủ và thiết lập:** tổng quan, hướng dẫn bắt đầu, tích hợp, khóa và webhook, kết nối,
  nhà phát triển (tham khảo API, gọi thử, webhook, trang thanh toán dựng sẵn).
- **Dòng tiền:** giao dịch, `sessions/:id` (chi tiết quyết định), phân tích.
- **An ninh và gian lận:** sự kiện, bản đồ, mạng lưới, NoosAI ("NoosAI quyết định thế nào"),
  NoosAI và hàng chờ rà soát, mô hình, bảo mật (Shield và Pulse), Sandbox Lab, vụ việc,
  `cases/:id`, `cases/:id/evidence`.
- **Dữ liệu và con người:** khách hàng, thẻ, thành viên (vai trò và ma trận quyền).
- **Cài đặt và tài khoản:**
  - các tab cài đặt: bảo vệ, danh sách, thông báo, connector, AI, doanh nghiệp;
  - tài khoản: hồ sơ, ảnh đại diện, đổi email bằng mã OTP, mật khẩu, 2FA, phiên đăng nhập.
- **Ở mọi trang:** menu người dùng góc phải, công tắc Test/Live có dải báo chế độ, tìm kiếm ⌘K.

### Các trang quản trị nền tảng (`/ops/...`)

- **Tổng quan.**
- **Tài khoản và con người:** doanh nghiệp, `accounts/:id` (tạm khóa, gói), người dùng,
  `users/:id`, NoosID, `noosid/:id`.
- **Thanh toán và tích hợp:** giao dịch, `transactions/:id`, kết nối, mạng lưới, bản đồ, nhà
  phát triển (lưu lượng API).
- **Liên lạc:** yêu cầu liên hệ, email (mẫu, nhật ký, gửi thử).
  - `mail/custom` là **email cho khách hàng**: nhân viên viết mẫu (bảng `mail_templates`,
    migration 038) với `{{name}}`, `{{company}}`, `{{email}}`, `{{dashboard}}`, xem trước đúng
    người nhận rồi gửi cho một người.
  - Chỉ quản trị viên được viết và gửi; thư trả lời về người gửi.
  - Ghi vào `mail_log` (loại `custom`, có `template_id`) và nhật ký kiểm toán.
  - Từ trang yêu cầu liên hệ có nút "Viết email" dẫn sang.
- **Giám sát:** nhật ký kiểm toán, phân tích.
- **Sức khỏe và kiểm thử:** hệ thống (CPU, RAM, ổ đĩa, event loop, SQL, sao lưu, tác vụ nền),
  trạng thái (uptime, watchdog), kiểm thử và `tests/:id` (xếp hàng một lượt E2E).
- **Cài đặt:** cài đặt nền tảng và nhà cung cấp AI (nhập khóa của máy chủ, thêm, thử, đặt mặc
  định, ưu tiên, quota, lịch sử gọi, tự chuyển khi lỗi), tài khoản.

### Ứng dụng NoosID

- **Màn hình:** chào mừng (tạo, đăng nhập, đăng nhập giám khảo, khôi phục), `approve/:id`,
  `link/:code`, passkey, thẻ, cửa hàng, tài khoản.

### Khóa cài đặt nền tảng (`server/services/platformSettings.ts`)

| Khóa | Mặc định |
|---|---|
| `signupsOpen`, `signupEmailCode`, `platformAiForBusinesses`, `businessAssistant`, `staffAssistant`, `aiFailover`, `aiQuotaWarnPct`, `staffAssistantDailyCap`, `maxBusinessesPerOwner`, `dashboardNotice`, `devQuickstartMail` | xem trong mã |
| `defaultAiDailyCap` | 200 |
| `assistantPerUserDaily` | **20** câu hỏi / người / ngày |

---

## 6. Trạng thái tính năng

**Đã kiểm chứng** nghĩa là đã chạy trên hệ thống thật hoặc qua E2E (30/11 đến 02/12/2026).
**Có test đơn vị** nghĩa là đã viết và có test, nhưng gần đây chưa chạy đầu-cuối.

| Tính năng | Trạng thái | Ghi chú |
|---|---|---|
| Đăng ký bằng mã OTP 6 số qua email; hướng dẫn bắt đầu (site, khóa, webhook) | Đã kiểm chứng | E2E hành trình 1; trình chạy lấy mã qua `/api/internal/signup-code`, chỉ cho địa chỉ thử dành riêng |
| Đăng nhập bằng email hoặc tên, hiện mật khẩu, quên mật khẩu ở dash/admin/Amazoo; không có tài khoản demo công khai | Đã kiểm chứng | Merch có hiện mật khẩu; Merch không có "quên mật khẩu" (một mật khẩu trong env) |
| Nhân viên tạm khóa / mở lại doanh nghiệp | Đã kiểm chứng | E2E hành trình 2 |
| Thanh toán bị giữ + giải thích của AI (trang chi tiết không chờ AI quá 6 giây) | Đã kiểm chứng | E2E hành trình 3 |
| Amazoo + duyệt bằng passkey NoosID + Stripe | Đã kiểm chứng | E2E 4 |
| Merch: thanh toán có chữ ký thiết bị; chặn tên miền email | Đã kiểm chứng | E2E 5 |
| Plugin WooCommerce: cho qua / chặn / giữ rồi cho qua | Đã kiểm chứng | E2E 6 |
| Amazoo trả bằng Stripe + tranh chấp thành vụ việc | Đã kiểm chứng | E2E 7, 7b |
| Trang thanh toán dựng sẵn từ trình gọi thử API, duyệt trên điện thoại, trả về có chữ ký | Đã kiểm chứng | E2E 8 |
| **PayPal trên Amazoo** (tạo, duyệt, capture, gắn vào NoosGuard) | Đã kiểm chứng | chạy tay 01/12/2026; đơn PAID, capture COMPLETED |
| **PayPal trên Merch** | Đã kiểm chứng | chạy tay 01/12/2026; capture COMPLETED |
| Tranh chấp PayPal về connector NoosGuard | Có test đơn vị | connector đã tạo (Amazoo live, NoosForge Store test); chưa có tranh chấp PayPal thật nào được gửi tới |
| Trợ lý AI: hỏi đáp, từ chối câu ngoài phạm vi, hướng dẫn tích hợp, diễn biến, hành vi | Đã kiểm chứng | Claude thật qua cổng API của nhóm |
| **Thao tác do AI đề xuất** (dashboard): review_payment, open_case (+ người nhận), assign_case, note_case, list_from_payment, set_protection, send_test_webhook | Đã kiểm chứng | chạy thật open_case + assign_case; test đơn vị phủ: thiếu quyền, người khác bấm, hủy, gửi lại |
| Thao tác của nhân viên: set_platform_setting, tạm khóa/mở doanh nghiệp, update_inquiry | Một phần | đề xuất cài đặt + hủy đã chạy thật; tạm khóa và yêu cầu liên hệ mới có test đơn vị |
| Kịch bản Sandbox Lab + phản ứng (chặn thẻ, chặn thiết bị kẻ tấn công) | Đã kiểm chứng | lượt quay video: dò thẻ chặn 59/60, chiếm tài khoản 12/12, Shield 3 cảnh báo |
| Mô hình: huấn luyện, shadow, người thứ hai duyệt; champion AUC 1,000 trên 53 phiên Lab | Đã kiểm chứng | dữ liệu Lab là mô phỏng nên số đo lạc quan (đã ghi trên slide) |
| Mạng lưới, bản đồ (maplibre), trang quy trình NoosAI | Đã kiểm chứng | |
| Mẫu email (OTP, chào mừng, hướng dẫn nhà phát triển, nhắc tên trong vụ việc, đặt lại mật khẩu) | Đã kiểm chứng | SMTP đã cấu hình |
| Phân tích của quản trị, sức khỏe hệ thống, quota/lịch sử/tự chuyển nhà cung cấp AI | Đã kiểm chứng | trình duyệt headless bị lọc như bot (đúng ý) |
| Hồ sơ: tải ảnh đại diện/logo (PNG/JPEG/WebP ≤ 1 MB, kiểm tra nội dung file), đổi email bằng mã | Đã kiểm chứng | khóa với tài khoản giám khảo |
| Vai trò và vai trò tùy chỉnh, che dữ liệu cá nhân, 2FA (TOTP + mã khôi phục), danh sách phiên | Đã kiểm chứng | test ma trận phân quyền kiểm tra các route đã khai báo |
| Sao lưu + thử khôi phục, watchdog | Đã kiểm chứng | cron |

---

## 7. Kiểm thử

```bash
cd noosguard
npx tsc --noEmit -p tsconfig.json && npx tsc --noEmit -p tsconfig.server.json
env -u ANTHROPIC_API_KEY npm run -s test:server     # 33 file, 213 ca (~5 phút)
npx vitest run                                       # giao diện: 5 file, 14 ca
cd ../noosforge-store && npx vitest run && npx tsc --noEmit                 # 19 ca
cd ../amazoo && npx vitest run && npx tsc --noEmit -p tsconfig.json         # 6 ca
```

**E2E trên hệ thống thật.** Xếp hàng bằng tài khoản nhân viên (giá trị lấy từ `deploy/.env`,
không in ra màn hình):

```bash
set -a; . deploy/.env; set +a
ck=$(curl -s -D - -o /dev/null -X POST https://$NG_HOST_ADMIN/api/auth/login -H 'content-type: application/json' \
  -d "{\"email\":\"$NG_STAFF_EMAIL\",\"password\":\"$NG_STAFF_PASSWORD\"}" | grep -i set-cookie | head -1 | sed 's/^[^:]*: //; s/;.*//')
curl -s -X POST https://$NG_HOST_ADMIN/api/ops/tests/run -H "cookie: $ck" -H 'x-noosguard-console: 1' -H 'content-type: application/json' -d '{}'
# theo dõi: SELECT status, summary FROM test_runs WHERE id='<id>'
```

Cách dễ hơn: Quản trị nền tảng → **Kiểm thử E2E** → **Chạy**.

- **Dọn dữ liệu:** trình chạy tự dọn sau mỗi lượt; ảnh chụp và video nằm trong container
  `e2e-runner`, thư mục `/artifacts/<run-id>/`.
- **Chạy Playwright bằng tay** (`docker compose … exec -T -e E2E_RUN=x e2e-runner npx playwright test specs/...`)
  thì **bắt buộc chạy `node cleanup.mjs` sau đó**, nếu không hàng trong kho Amazoo bị giữ lại.
- **Dấu hiệu dữ liệu thử:**
  - email `*@example.com` bắt đầu bằng `e2e-`, `promo.`, `pptest.`, `thuha.`;
  - doanh nghiệp `probe-*` và `lumen-merch*`;
  - NoosID `lab*.…@sandbox.noosid.test`.

---

## 8. Quy trình làm video

**Video nộp bài:** bản "launch" promo4 vi7 (02/12/2026), đúng 3:00, 1080p, **60 khung hình/giây**,
quay trên hệ thống thật bằng **tài khoản giám khảo**. Chương theo người dùng: cá nhân → người bán
nhỏ → doanh nghiệp → trợ lý AI → vận hành.

- **Quay:** `e2e/promo4/record.mjs` (cảnh `ind`, `merch`, `biz`, `assist`, `ops`). Cần mật khẩu
  giám khảo và tài khoản người mua PayPal sandbox qua biến môi trường.
- **Dựng:** `e2e/promo4/compose.mjs` (`LANG_FILM=vi|en`, `TARGET=180`, `DRY=1` để xem độ dài,
  `PREVIEW=cảnh@giây`); âm thanh tự tổng hợp bằng `e2e/promo4/audio.py`. Cảnh đã dựng được lưu
  đệm; **xóa file cảnh khi nội dung cảnh thay đổi**.
- **Hai ngôn ngữ:** `FILM_LANG=en` quay toàn bộ sản phẩm với giao diện tiếng Anh, rồi dựng với
  `LANG_FILM=en`.
- **Video LinkedIn tiếng Anh 75 giây:** `CUT=promo LANG_FILM=en TARGET=75` trên cùng script.
- **Thanh toán trong video:** Amazoo trả bằng thẻ test **Stripe** sau khi duyệt bằng passkey
  NoosID; Merch trả bằng **PayPal** sandbox.
- **Trước mỗi lần quay:** đặt lại NoosID của giám khảo (gỡ liên kết, xóa passkey), nếu không
  bước liên kết sẽ bị bỏ qua. **Sau khi quay:** gỡ passkey ảo và liên kết đã tạo để giám khảo
  bắt đầu từ trạng thái sạch.
- **Phụ đề phải khớp với màn hình:** một số câu trích số liệu từ lượt quay (cỡ cụm, điểm rủi ro);
  quay lại thì kiểm tra lại.
- Kịch bản thuyết trình: [`submission/THUYET-TRINH.md`](submission/THUYET-TRINH.md).

---

## 9. Tài liệu nộp bài và cách dựng lại

| File | Nguồn | Cách dựng lại |
|---|---|---|
| `NoosGuard-Demo.mp4` (3:00, 60 fps) | promo4 vi7 | mục 8 |
| `NoosGuard-HuongDan.pdf` (1 trang A4, địa chỉ và tài khoản dùng thử) | `docs/submission/guide.html` | `node e2e/render-pdf.mjs <html> <pdf>`. Bản HTML trong repo để chỗ trống `{{PAYPAL_BUYER}}`; điền vào bản tạm `guide.local.html` (đã gitignore) chỉ khi xuất PDF nộp bài |
| `NoosGuard-Slides.pdf` (10 slide, 1600×900) | `docs/submission/slides.html` + `img/` | cùng lệnh; số liệu slide 9 lấy từ lượt test/E2E/quét ngày 02/12/2026, chạy lại thì cập nhật |
| `NoosGuard-SoDo.pdf` (6 sơ đồ: kiến trúc, luồng giao dịch, trợ lý AI, bản đồ API, cấu trúc mã, hệ thống thiết kế) | `docs/submission/diagrams.html` | cùng lệnh. Máy đã cài JetBrains Mono nên render lại cả file thì trang 4 rộng hơn; khi chỉ sửa một sơ đồ, thay đúng trang đó (`pdfseparate` + `pdfunite`) |
| Mã nguồn (zip / thư mục) | `scripts/package-submission.sh` | `git archive` 3 repo (chỉ file đã commit, không có `.env`) + README ở thư mục gốc, tự sửa đường dẫn ảnh vào `noosguard/` |

**Bản có thể sửa** (cho nhóm, không nộp): `NoosGuard-Slides.pptx`, `NoosGuard-ThuyetTrinh.docx`,
`NoosGuard-VanHanh-KhanCap.docx`, `NoosGuard-HuongDan.docx`.
- Repo giữ cùng các file đó nhưng không có thông tin PayPal: `docs/submission/*.pptx|docx`,
  `docs/VAN-HANH-KHAN-CAP.docx`.
- Sinh bằng `scripts/office/*.cjs` (cách dùng ở đầu mỗi file; cần `pptxgenjs`, `docx`, `sharp`
  cài trong thư mục tạm). Bản `.pptx`/`.docx` và bản HTML/Markdown được giữ khớp **bằng tay**:
  sửa cả hai rồi dựng lại.
- **Font của slide:** Chakra Petch (tiêu đề, nhãn), Be Vietnam Pro (nội dung), JetBrains Mono
  (số, mã), đều theo giấy phép SIL OFL, được **nhúng** vào `.pptx` (`FONTS=<thư mục TTF>` khi
  chạy `build-pptx.cjs`, qua `scripts/office/embed-fonts.py`). Danh sách tải font:
  `scripts/office/fonts.txt`. Các file `.docx` vẫn dùng Arial.
- Ảnh trong README nằm ở `docs/images/` (vi: ảnh slide và sơ đồ; en: khung hình video tiếng Anh).

**Yêu cầu nộp bài:**
- **Sản phẩm:** hướng dẫn sử dụng PDF 1 trang A4, có liên kết và tài khoản dùng thử.
- **Mã nguồn:** file nén có README nêu cách chạy, công nghệ, tài sản có sẵn, thư viện mã nguồn mở
  và công cụ AI đã dùng.
- **Slide:** tối đa 10 trang, PDF, từ vấn đề đến giải pháp; không sửa được sau khi nộp.
- **Video:** tối đa 3 phút, MP4, quay sản phẩm thật đang chạy.

---

## 10. Vấn đề đã biết

1. **Mô hình nền chấm điểm cao cho đơn đầu tiên từ thiết bị mới.** Đặc trưng `noDevice` được tính
   khi mở phiên, *trước* khi trình duyệt gắn và ký bằng thiết bị.
   - **Ảnh hưởng:** một đơn hợp lệ đầu tiên hiện "rủi ro ~1,00" trong trang quyết định (đơn vẫn
     được CHO QUA).
   - **Đã giảm thiểu:** mô hình nền chỉ để tham khảo, và `ruleSuggestion` không gợi ý "từ chối"
     chỉ dựa vào nó.
   - **Cách sửa gốc:** tính lại đặc trưng và điểm sau khi chữ ký thiết bị được xác minh.
2. **Một tài khoản dash của giám khảo từng bị đổi email** (30/11/2026) thành tài khoản cá nhân và
   vẫn là OWNER của các doanh nghiệp mẫu. Tài khoản `momotech-admin-dash` mới đã được tạo lại;
   cần nhóm quyết định có giữ quyền của tài khoản cũ hay không.
3. **Ứng dụng PayPal chưa có quyền "Transaction Search"**, nên `/v1/reporting/*` trả
   NOT_AUTHORIZED. Bật trong PayPal developer dashboard nếu cần báo cáo.
4. **Chưa có tranh chấp PayPal nào chạy trọn đầu-cuối** (xem mục 6).
5. **Quick Tunnel là tạm thời:** địa chỉ đổi khi container khởi động lại; watchdog tự trỏ lại
   Worker, nhưng phiên đăng nhập `wrangler` hết hạn thì cần người đăng nhập lại.
6. **Một máy, khoảng 6 GB RAM:** phải build lần lượt; chưa có nơi sao lưu ngoài máy.
7. **Shop Merch không có route webhook PayPal riêng:** tranh chấp đi vào connector của NoosGuard;
   trạng thái PayPal của shop chỉ đến từ bước tạo và capture.
8. **Chưa bắt buộc 2FA cho nhân viên** (quyết định của nhóm).
9. **Video nặng khoảng 150 MB:** nén lại nếu biểu mẫu nộp bài giới hạn dung lượng.

---

## 11. Việc nên làm tiếp

1. **Sửa gốc vấn đề 1:** chấm lại điểm sau khi gắn thiết bị; thêm test cho đơn đầu tiên có chữ
   ký thiết bị hợp lệ phải có rủi ro thấp.
2. Ẩn các ô đổi email, mật khẩu, 2FA ở `/admin/account` với tài khoản giám khảo. API đã từ chối;
   giao diện nên ghi "tài khoản giám khảo dùng chung".
3. Chứng minh đường đi tranh chấp PayPal: tạo tranh chấp trong sandbox bằng tài khoản người mua,
   kiểm tra vụ việc DISPUTE xuất hiện.
4. Thêm PayPal (tài khoản người mua sandbox) vào E2E thành hành trình 9, kèm bước dọn dữ liệu.
5. Sao lưu ra ngoài máy (ví dụ object storage) khi nhóm đồng ý nhà cung cấp. **Không dùng tài
   nguyên trả phí khi chưa được duyệt.**
6. Gộp `platform-v2` vào `main` qua PR, **chỉ khi nhóm yêu cầu**.
7. Tùy chọn: Cloudflare Tunnel có tên cố định (cần tài khoản Cloudflare và DNS của nhóm; **không
   đổi DNS khi chưa được duyệt**).

---

## 12. Kiểm tra trước khi báo "xong"

- [ ] Hai lệnh typecheck sạch; test máy chủ, giao diện, Merch và Amazoo đều đạt.
- [ ] Deploy từng dịch vụ đã đổi, lần lượt; các container khỏe.
- [ ] Đã xếp hàng một lượt E2E và **ĐẠT** (hoặc giải thích và sửa lỗi).
- [ ] Đổi gì liên quan đến đăng nhập thì kiểm tra lại cả sáu tài khoản giám khảo (script trong
      `AGENTS.md`).
- [ ] Không có bí mật trong diff (`git diff | grep -iE "sk-|sk_test_|whsec_|BEGIN .*PRIVATE"`) và
      không có giá trị nào từ `deploy/.env`.
- [ ] Đã dọn dữ liệu thử; kho Amazoo không bị giữ hàng.
- [ ] Chuỗi giao diện mới có đủ `vi` và `en`; không có số liệu bịa; mọi khẳng định khớp với
      những gì đã thực sự kiểm chứng.

---

<p align="center"><sub>Xây dựng bởi <b>Noosforge</b> cho cuộc thi <i>Imagine the Future Workspace</i> · <a href="#top">Lên đầu trang ↑</a></sub></p>
