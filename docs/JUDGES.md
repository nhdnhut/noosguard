# Hướng dẫn cho Ban giám khảo · Judge guide

> Địa chỉ thật được điền sau khi triển khai (`deploy/bootstrap.sh` in ra đầy đủ).
> Real URLs are filled in after deployment (`deploy/bootstrap.sh` prints them).

| | Địa chỉ | Tài khoản |
|---|---|---|
| Console NoosGuard | `https://<NG_DOMAIN>/admin` | Trang đăng nhập liệt kê sẵn tài khoản demo — bấm để điền. Hoặc **tự tạo doanh nghiệp** ở "Tạo tài khoản doanh nghiệp". |
| App NoosID (điện thoại) | `https://<NG_DOMAIN>/id` | Tự tạo bằng passkey (Face ID / vân tay / khóa bảo mật). |
| Cửa hàng Amazoo | `https://<SHOP_DOMAIN>` | Khách: `alex.customer@amazoo.local` / `AmazooShop!2026` |
| Admin Amazoo | `https://<SHOP_DOMAIN>/admin` | `admin@amazoo.local` (xem), `finance@amazoo.local` (duyệt/từ chối đơn bị giữ) — mật khẩu do ban tổ chức cung cấp |

Dữ liệu demo đã được nạp sẵn: 10.000 thẻ giả lập, 300 khách hàng với điện thoại ảo, các lượt tấn công và một mô hình NoosAI đã huấn luyện, đã qua phê duyệt hai người.

## Kịch bản gợi ý (15 phút)

1. **Bảo vệ thanh toán thật (3')** — Vào Amazoo, mua một món, thanh toán thẻ: NoosPulse kiểm tra, khóa thiết bị ký đúng nội dung giao dịch, NoosGuard trả kết quả.
2. **Duyệt bằng passkey (3')** — Mở `/id` trên điện thoại, tạo NoosID. Trong Amazoo, ở trang thanh toán bấm "Approve payments with the NoosID app", quét QR để liên kết; lần thanh toán sau sẽ chờ bạn duyệt trên điện thoại (thấy đúng số tiền và cửa hàng).
3. **Tấn công thử (4')** — Console → **Sandbox Lab** (chế độ Test): chạy "Auto card checker" với 20 thiết bị bot; xem từng bước, lớp phòng thủ nào chặn. Chạy "Card skimmer" rồi bấm "Chặn thẻ bị lộ" và "Chạy rút tiền".
4. **AI học từ con người (3')** — Console → **Mô hình & huấn luyện**: dữ liệu nhãn, chỉ số kiểm định, mô hình đang vận hành (đề xuất bởi Owner, phê duyệt bởi Approver), playbook tự động.
5. **Hai bảng quản trị (2')** — Admin Amazoo → **Fraud & risk**: hàng đợi rà soát, "Release" một đơn → đơn được thanh toán qua webhook ký số. So sánh với Console NoosGuard.

## Lưu ý trung thực
- Đây là môi trường **sandbox**: không có tiền thật, cổng thanh toán và ngân hàng là giả lập.
- Chỉ số AI đo trên dữ liệu Lab giả lập nên lạc quan; trang Mô hình hiển thị cảnh báo này.
- Passkey gắn với tên miền triển khai; khóa tạo ở môi trường khác không dùng được ở đây.

---

## English summary
Use the demo accounts listed on the console login page, or create your own business. Suggested 15-minute
path: (1) pay at Amazoo and watch NoosGuard decide; (2) create a NoosID with a passkey, link it from Amazoo's
card page, approve the next payment on your phone; (3) Console → Sandbox Lab: run the card-checker botnet,
the skimmer, block exposed cards, run the cash-out; (4) Console → Models & training: labels, validation
metrics, champion approved by a second person, playbooks; (5) Amazoo admin → Fraud & risk: release a held
order and see it settle. Everything is sandbox — no real money moves.
