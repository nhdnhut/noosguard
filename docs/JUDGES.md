# Hướng dẫn cho Ban giám khảo · Judge guide

Bản in 1 trang: `docs/submission/NoosGuard-HuongDan.pdf` (nguồn: `docs/submission/guide.html`).

| Ứng dụng | Địa chỉ | Tài khoản (mật khẩu chung do ban tổ chức nhận trong hướng dẫn) |
|---|---|---|
| Website | https://site.noosguard.workers.dev | — |
| Dashboard doanh nghiệp | https://dash.noosguard.workers.dev/admin | `momotech-admin-dash` (chủ Amazoo, NoosForge Store, WP Test Shop) — hoặc tự tạo tài khoản |
| Quản trị nền tảng | https://admin.noosguard.workers.dev/ops | `momotech-admin-site` |
| NoosID | https://id.noosguard.workers.dev | `momotech-admin-noosid` (“Đăng nhập dành cho giám khảo”) — hoặc tạo bằng passkey |
| Amazoo | https://amazoo.noosguard.workers.dev | mua: `momotech-user-amazoo` · quản trị: `momotech-admin-amazoo` |
| NoosForge Merch | https://merch.noosguard.workers.dev | quản trị: `momotech-admin-merch` |

Tài khoản giám khảo được tạo từ biến môi trường khi khởi động (`NG_JUDGE_*`, `AMAZOO_JUDGE_*`,
`STORE_JUDGE_*`); trang đăng nhập không công khai tài khoản hay mật khẩu nào.

## Lộ trình gợi ý (10 phút)
1. Mua ở Amazoo hoặc Merch (Stripe test `4242 4242 4242 4242`, hoặc PayPal sandbox) → xem quyết định ở Dashboard → Giao dịch.
2. Liên kết NoosID (Amazoo → Account → Security) và duyệt đơn bằng passkey trên điện thoại.
3. Dashboard (chế độ Test) → Sandbox Lab: chạy skimmer, card checker, chiếm tài khoản.
4. NoosAI: Mạng lưới giao dịch, NoosAI & rà soát, Mô hình & huấn luyện, Bản đồ.
5. Trợ lý AI: hỏi phân tích, rồi “Mở hồ sơ cho đơn này và giao cho tôi” → **Đồng ý**.

## Lưu ý trung thực
- Môi trường **sandbox**: không có tiền thật (Stripe test mode, PayPal sandbox).
- Chỉ số AI đo trên dữ liệu mô phỏng của Sandbox Lab.
- Đơn đầu tiên từ thiết bị mới có thể bị giữ để duyệt — đó là tính năng (NoosAI & rà soát).
- Passkey gắn với tên miền triển khai.
