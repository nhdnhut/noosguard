# NoosGuard Platform v2 — Định vị & Lộ trình xây dựng

> Human Centered. AI Powered. — AI làm việc nặng, con người giữ quyền quyết định.

## 1. Định vị lại

**NoosGuard là "Cloudflare cho thanh toán thẻ"**: một lớp tin cậy mà mọi doanh nghiệp có nhận thẻ credit/debit
(sàn TMĐT, shop nhỏ, ví, ngân hàng) bật lên trong vài phút, không thay cổng thanh toán, và vận hành được bằng một
dashboard duy nhất.

| Đề bài | NoosGuard trả lời bằng sản phẩm chạy thật |
| --- | --- |
| Trợ lý AI | AI FraudOps tự phân loại cửa sổ giao dịch, giải thích lý do, soạn đề xuất chính sách và playbook; người mua có app NoosID duyệt giao dịch thay cho OTP. |
| An ninh mạng | Khóa phần cứng (passkey/WebAuthn trong Secure Enclave/StrongBox/TPM), NoosShield chống skimmer trang thanh toán, nhật ký kiểm toán, RBAC. |
| Chống lừa đảo | Ký số đúng đơn (chống AiTM/OTP relay), NoosPulse chặn dò thẻ, AI phát hiện cụm bất thường, người dùng thấy rõ "ai đang đòi tiền mình bao nhiêu". |

**Ba nhóm người dùng trên cùng một nền tảng (B2B2C)**

1. **Người mua / chủ thẻ** — tài khoản NoosID, passkey trên điện thoại, duyệt hoặc từ chối giao dịch bằng sinh trắc học, quản lý thiết bị và thẻ đã định danh.
2. **Doanh nghiệp** — tự đăng ký, thêm site, lấy khóa, dán snippet, thấy kết nối chạy thời gian thực; SMB dùng dashboard, doanh nghiệp lớn tích hợp API/B2B.
3. **Đội vận hành (FraudOps của doanh nghiệp và của NoosGuard)** — Future Workspace: AI đề xuất, con người duyệt; dữ liệu huấn luyện đến từ chính quyết định của con người.

**Nguyên tắc "Human Centered. AI Powered." được hiện thực hóa trong code**

- AI không tự chặn khách hàng ở mức chính sách: mọi chính sách đi qua maker-checker; mọi mô hình mới đi qua duyệt phát hành.
- Mỗi quyết định của con người (giải phóng / từ chối / xác nhận cảnh báo) trở thành **nhãn huấn luyện**.
- Sự cố kỹ thuật không bao giờ bị nhầm thành gian lận (lớp `technical` không sinh lệnh giữ đơn).
- Test mode / Live mode như Stripe: mọi giả lập chạy qua đúng luồng thật nhưng không lẫn vào số liệu live.

## 2. Lộ trình theo đợt (mỗi đợt chạy được hoàn chỉnh, push lên GitHub)

| Đợt | Nội dung | Trạng thái |
| --- | --- | --- |
| 0 | Dịch vụ NoosGuard, console thật, tích hợp Amazoo (sandbox) | ✅ `platform-v2` |
| 1 | **Dashboard kiểu Cloudflare + onboarding**: doanh nghiệp tự đăng ký, site, khóa test/live, snippet theo nền tảng, kiểm tra kết nối real-time (SSE), biểu đồ giao dịch, nhật ký sự kiện bảo mật, sổ đăng ký thẻ/ngân hàng/khách hàng/thiết bị, thành viên & phân quyền theo doanh nghiệp, Test/Live mode. Amazoo demo dùng khóa **live**; dữ liệu giả lập dùng khóa test | ✅ |
| 2 | **NoosID cho người dùng**: tài khoản, passkey phần cứng (WebAuthn), app NoosID (PWA) duyệt giao dịch qua QR/đẩy, liên kết động số tiền + người nhận, quản lý thẻ & thiết bị, khôi phục không hạ cấp về SMS OTP | ✅ |
| 3 | **Sandbox Lab (cửa sổ config test)**: sinh 10.000 thẻ, người dùng & điện thoại ảo, kịch bản tấn công (skimmer, auto card checker, auto order bot, ATO), xem hệ thống chặn; dữ liệu chảy vào Test mode của cả NoosGuard và Amazoo | ✅ NoosGuard · Amazoo admin ở đợt 5 |
| 4 | **AI training & tự động hóa**: nhãn từ quyết định của con người, huấn luyện lại mô hình, model registry, shadow mode, duyệt phát hành mô hình, playbook tự động xử lý bất thường | ✅ |
| 5 | **Admin Amazoo + triển khai VPS**: bảng rủi ro trong admin Amazoo, Caddy HTTPS + docker compose trên VPS, tài khoản dùng thử cho BGK | ⏳ |

### Đợt 2 — NoosID cho người dùng (đã xong)

- **App NoosID** tại `/id` (PWA cài được): tạo tài khoản chỉ bằng passkey (không mật khẩu, không SMS OTP), thêm nhiều passkey (điện thoại, laptop, khóa bảo mật USB/NFC), không cho gỡ passkey cuối cùng.
- **Khôi phục**: 10 mã khôi phục dùng một lần (băm SHA-256, hiển thị một lần). Phiên khôi phục chỉ được phép thêm passkey mới; chặn thử sai 5 lần/15 phút.
- **Liên kết cửa hàng**: merchant gọi `POST /v1/noosid/link-codes {customerRef}` → mã 8 ký tự + QR (`/sdk/qr.svg`, chỉ render URL NoosID), hiệu lực 10 phút, dùng một lần. Amazoo chỉ cho chủ tài khoản đã đăng nhập tạo mã.
- **Duyệt giao dịch với liên kết động**: khi khách đã liên kết, `POST /v1/sessions` trả `noosid.approvalId/approveUrl/qrUrl`; challenge WebAuthn = SHA-256 của chuỗi chính tắc (số tiền, tiền tệ, cửa hàng, đơn, hành động). Chữ ký cho "từ chối" không thể dùng để "duyệt"; passkey dùng qua trang giả mạo bị từ chối vì sai origin.
- **Chủ thẻ tự khóa thẻ** trong app → NoosPulse chặn thẻ đó ngay (BLOCK) tại cửa hàng.
- Console: chi tiết khách hàng hiển thị trạng thái liên kết NoosID, số passkey/khóa phần cứng, và phương thức duyệt của từng phiên.
- Kiểm thử: `server/noosid.test.ts` (11 ca, dùng `SoftAuthenticator` — authenticator WebAuthn bằng phần mềm, cũng sẽ dùng cho điện thoại ảo trong Sandbox Lab); E2E trên Chrome với virtual authenticator: Amazoo checkout → duyệt trong NoosID → PAID.

### Đợt 3 — Sandbox Lab (đã xong)

- **Console → Sandbox Lab** (`/admin/lab`), chỉ chạy ở chế độ Test, cần quyền `lab`.
- **Thế giới giả lập**: tới 10.000 thẻ hợp lệ Luhn trên BIN của danh mục ngân hàng (Napas chiếm đa số, Visa/MC), loại thẻ ghi nợ/tín dụng, hạn dùng, và "phản hồi ngân hàng" ẩn (hợp lệ / không đủ số dư / báo mất cắp / hết hạn); 300 khách hàng tên Việt, mỗi người một **điện thoại ảo** (khóa P-256 đã đăng ký) và 15% có **NoosID passkey** (SoftAuthenticator) đã liên kết. Như merchant thật, chỉ lưu BIN + 4 số cuối + dấu vân tay. 10.000 thẻ + 300 khách sinh trong ~6 giây.
- **Kịch bản** (mỗi lượt cấp một khóa API test riêng, thu hồi khi xong; mọi bước đi qua API công khai thật):
  khách mua thật · auto card checker (1 thiết bị hoặc botnet phân tán) · card skimmer Magecart (NoosShield phát hiện, liệt kê thẻ bị lộ) · rút tiền bằng thẻ bị skim · bot đặt hàng tự động · chiếm đoạt tài khoản (ATO).
- **Ngân hàng giả lập** trả lời ủy quyền theo trạng thái ẩn của thẻ; kết quả được báo qua `/v1/events` nên NoosAI thấy cụm từ chối và soạn chính sách (đã kiểm chứng: botnet → cửa sổ `review` → bản nháp `HOLD_NEW_DEVICES`).
- **Năng lực chặn thật**: chặn hàng loạt thẻ bị lộ, chặn thiết bị kẻ tấn công (danh sách `blocked_devices`, NoosPulse BLOCK), luật mới **tốc độ thiết bị** (8 lần/60s → CHALLENGE, 16 → BLOCK). Tab "Thiết bị bị chặn" ở Thẻ & ngân hàng.
- Theo dõi trực tiếp qua SSE (`lab.step`, `lab.progress`), nhật ký từng bước, kết quả theo lớp phòng thủ, chỉ số thiệt hại/ngăn chặn.
- Kiểm thử: `server/lab.test.ts` (9 ca) + E2E trình duyệt.
- **Chưa làm**: Admin Amazoo hiển thị dữ liệu Lab/rủi ro — thuộc đợt 5.

### Đợt 4 — NoosAI học từ con người (đã xong)

- **Mô hình rủi ro giao dịch `ng-txn`** (theo từng doanh nghiệp, tách Test/Live): hồi quy logistic softmax, SGD mini-batch + L2 + trọng số lớp, **hiệu chuẩn nhiệt độ** trên tập kiểm định; tập kiểm định là **25% phiên mới nhất** (chia theo thời gian, không xáo trộn). Không phụ thuộc thư viện, có seed — tái lập được.
- **Đặc trưng tại thời điểm tạo phiên** (`tx_features`, không rò rỉ tương lai): số tiền, thiết bị đã đăng ký/tuổi thiết bị, số thẻ & lần thử trên thiết bị, thẻ lần đầu thấy, tỷ lệ bị từ chối, lịch sử khách, thiết bị quen của khách, liên kết NoosID. Cố ý **loại** tốc độ BIN và verdict NoosPulse: đó là bối cảnh cuộc tấn công, không phải hành vi của khách — giữ lại sẽ khiến mọi khách thật cùng BIN bị coi là rủi ro (đã đo được và sửa).
- **Nhãn** tự động: rà soát cho qua/từ chối, khách bấm "Không phải tôi", ngân hàng trả mã 41/43, sự thật từ Sandbox Lab; analyst gán nhãn trong mục Khách hàng. Ưu tiên: analyst > rà soát > khách > ngân hàng > Lab.
- **Kho mô hình**: Ứng viên → Shadow (chấm điểm song song, không tác động) → đề nghị (maker) → phê duyệt bởi **người khác** (checker) → Vận hành; từ chối, khôi phục bản cũ, quay về không dùng mô hình. Báo cáo shadow so với mô hình đang vận hành. Cảnh báo khi phần lớn nhãn đến từ Lab (chỉ số lạc quan).
- **Playbook tự động** (giải thích được, không bao giờ tự duyệt thanh toán): tạm giữ giao dịch rủi ro cao · miễn thử thách BIN cho khách rủi ro thấp đã ký bằng thiết bị của mình · chặn thẻ bị báo mất cắp · theo dõi thẻ bị từ chối liên tục (NoosPulse thử thách) · tự chặn thiết bị bot dai dẳng (có hạn).
- **Kết quả đo trên trình duyệt** (cùng botnet 20 thiết bị, 10.000 thẻ): thẻ sống bị kẻ gian xác nhận **42 → 5**, khách thật bị giữ/chặn **4 → 0**.
- Kiểm thử: `server/ml.test.ts` (9 ca).
- **Chưa làm**: huấn luyện lại mô hình cửa sổ `ng-window-v1` (vẫn là mô hình tham chiếu cố định).

## 3. Ranh giới trung thực

- Passkey dùng khóa phần cứng của chính thiết bị; chứng thực attestation chuỗi Apple/Google đầy đủ và RASP cần app native (lộ trình).
- Không có PSP tiền thật; Live mode chạy hạ tầng thật nhưng thanh toán của Amazoo vẫn là sandbox cho tới khi có adapter PSP.
- Số liệu mô hình chỉ công bố trên tập đánh giá đã nêu rõ nguồn; dữ liệu Sandbox Lab luôn gắn nhãn giả lập.
