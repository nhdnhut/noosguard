# Kịch bản thuyết trình NoosGuard

**Thời lượng:** khoảng 7 phút cho 10 slide, cộng 3 phút demo trực tiếp (hoặc chiếu video 3:00).

**Người nói:** chia cho 2 người.
- **A:** vấn đề, tầm nhìn, người dùng (slide 1–4, 10).
- **B:** giải pháp, AI, công nghệ, bằng chứng (slide 5–9) và demo.

Có thể đổi vai, nhưng mỗi người nên nói liền một mạch, không chuyển qua lại từng slide.

**Ba câu cần khán giả nhớ:**
1. *Chặn gian lận trước khi tiền rời ví.*
2. *Mỗi quyết định đều nói được lý do.*
3. *AI làm phần nặng, con người giữ quyền quyết định.*

**Nguyên tắc về số liệu:** chỉ nói những con số có trên slide 9. Nếu bị hỏi thêm, nói rõ số nào đo trong Sandbox Lab (tấn công mô phỏng), số nào đo trên hệ thống thật.

---

## Slide 1 — Chặn gian lận trước khi tiền rời ví (A · 40 giây)

> "Mỗi ngày, các shop nhỏ ở Việt Nam nhận thanh toán thẻ qua Stripe, PayPal, ví điện tử. Và mỗi ngày có những đơn hàng mà người trả tiền không phải chủ thẻ.
>
> NoosGuard là lớp niềm tin chạy **cạnh** cổng thanh toán. Trước khi tiền đi, AI kiểm tra đơn, nối các dấu vết gian lận lại với nhau, rồi nói bằng lời vì sao cho qua, giữ lại hay từ chối.
>
> Bên phải là một quyết định thật trên hệ thống: đơn 27.000 đồng bị từ chối, vì thiết bị đã vào danh sách chặn sau 3 lần bị chặn trong 10 phút. Mô hình NoosAI chấm rủi ro 1,00; yếu tố lớn nhất là 20 thẻ được thử trên một thiết bị."

**Chuyển:** "Vì sao cần thứ này?"

---

## Slide 2 — Gian lận chạy bằng máy, phòng thủ vẫn chạy bằng tay (A · 50 giây)

> "Có bốn kiểu tấn công. Bot dò thẻ thử hàng trăm thẻ bị lộ. Script lạ chèn vào trang thanh toán đọc số thẻ. Kẻ gian chiếm tài khoản với mật khẩu đúng. Và một vấn đề ít ai nói: công cụ chống gian lận là hộp đen, chặn nhầm mà không giải thích.
>
> Người chịu thiệt là người mua mất tiền, người bán nhỏ chịu phí và chargeback, và đội vận hành phải lật log bằng tay.
>
> Câu hỏi của chúng tôi: nếu AI làm phần nặng — theo dõi, nối dữ kiện, giải thích — thì con người chỉ còn việc quyết định đúng."

---

## Slide 3 — Không gian làm việc tương lai (A · 40 giây)

Đây là slide trả lời thẳng chủ đề cuộc thi *Imagine the Future Workspace*. Đọc từng hàng theo kiểu "hôm nay → với NoosGuard":

> "Hôm nay quy tắc tĩnh, cập nhật sau khi mất tiền; với NoosGuard, mô hình học từ chính quyết định của người duyệt.
> Hôm nay phải lật log giữa nhiều màn hình; với NoosGuard, AI dựng lại diễn biến.
> Hôm nay phải bấm nhiều nơi; với NoosGuard, bạn ra lệnh bằng lời, AI chuẩn bị, bạn bấm Đồng ý.
> Hôm nay một người sửa chính sách là có hiệu lực; với NoosGuard luôn cần người thứ hai duyệt.
> Và người mua không còn OTP qua SMS bị lừa lấy mất: họ duyệt bằng passkey trên điện thoại."

---

## Slide 4 — Một lớp niềm tin, bốn người dùng (A · 40 giây)

> "Cùng một hệ thống, bốn người thấy đúng phần việc của mình, và cả bốn đang chạy thật:
> **Cá nhân** duyệt thanh toán bằng passkey trên NoosID, thấy đúng số tiền và tên shop.
> **Người bán nhỏ** dán khóa là bật bảo vệ, ba bước, không cần đội rủi ro.
> **Doanh nghiệp** có dashboard: đơn bị giữ kèm lý do, vụ việc, mạng lưới gian lận, trợ lý AI.
> **Đội vận hành** quản cả nền tảng: sức khỏe hệ thống, quota AI, kiểm thử một nút bấm."

**Chuyển (giao cho B):** "Bạn B sẽ cho thấy một giao dịch đi qua NoosGuard như thế nào."

---

## Slide 5 — Sáu lớp kiểm tra (B · 50 giây)

> "Mỗi đơn đi qua sáu lớp. NoosPulse chặn bot và tốc độ bất thường trước khi tới ngân hàng. Khóa P-256 trên thiết bị ký đúng 10 trường của đơn, nên đổi số tiền là chữ ký hỏng. NoosID cho chính chủ duyệt bằng passkey khi cần. Rồi tới chính sách của shop, mô hình NoosAI, và cuối cùng là con người.
>
> Kết quả chỉ có ba: **ALLOW** cho qua, **HOLD** giữ cho người duyệt, **DENY** từ chối. Mỗi lớp ghi rõ nó đã làm gì. Ảnh bên trái là màn hình thật: lớp nào chặn, Claude giải thích bằng tiếng Việt, mô hình cân nhắc những yếu tố nào.
>
> Kết quả gửi về shop qua webhook có chữ ký HMAC."

---

## Slide 6 — NoosAI học từ quyết định của con người (B · 50 giây)

> "AI là lõi, nhưng không phải hộp đen. Nhãn đến từ người duyệt, ngân hàng và tranh chấp Stripe, PayPal. Mô hình huấn luyện ngay trong hệ thống, dữ liệu không rời nền tảng.
>
> Mô hình mới chạy **shadow** song song trước, và phải có **người thứ hai duyệt** mới được lên chính thức. Mỗi điểm rủi ro kèm từng yếu tố làm tăng hay giảm.
>
> Ảnh là mạng lưới thật: NoosAI nối khách qua thiết bị và thẻ dùng chung, tìm ra một cụm 33 khách, 33 thiết bị, 879 thẻ, và đề xuất chặn. Chỉ là đề xuất: không có gì bị chặn cho tới khi một người bấm."

---

## Slide 7 — Ra lệnh bằng lời, AI chuẩn bị, bạn bấm Đồng ý (B · 50 giây)

> "Trợ lý AI dùng Claude. Bạn gõ: *'Mở hồ sơ gian lận cho đơn này và giao cho tôi.'* Trợ lý đọc dữ liệu thật bằng công cụ chỉ-đọc, không gửi email, tên, số thẻ hay IP cho AI, rồi tạo **thẻ đề xuất**: làm gì, cho ai, vì sao.
>
> Bạn bấm **Đồng ý** thì hành động chạy bằng đúng quyền của bạn, quyền được kiểm tra lại lúc chạy, và ghi vào nhật ký kiểm toán. Bạn bấm **Hủy** thì không có gì xảy ra.
>
> Trợ lý từ chối câu hỏi ngoài NoosGuard và có quota theo người mỗi ngày. Đội vận hành có trợ lý riêng đọc sức khỏe toàn nền tảng."

---

## Slide 8 — Chạy cạnh cổng thanh toán, không thay thế nó (B · 40 giây)

> "Về kiến trúc: NoosGuard không giữ tiền. Shop gọi `POST /v1/sessions`, thiết bị người mua ký đơn, NoosID xác nhận khi cần, NoosGuard trả quyết định, rồi Stripe hay PayPal thu tiền như bình thường. Tranh chấp từ cổng thanh toán quay về làm nhãn để mô hình học lại.
>
> Bảo mật: khóa API chỉ lưu bản băm, bí mật mã hóa AES-256-GCM, webhook ký HMAC, passkey, chống CSRF, giới hạn tốc độ, che dữ liệu cá nhân theo quyền. Máy chủ không mở cổng nào: mọi truy cập đi qua Cloudflare."

---

## Slide 9 — Không phải bản mẫu: chạy thật, đo được (B · 50 giây)

Đọc chậm, chỉ vào từng ô:

> "Trong Sandbox Lab, một botnet thử 60 lần: **59 lần bị chặn** (57 lần ở NoosPulse, 2 lần do mô hình giữ lại). **12 trên 12** lần chiếm tài khoản bị chặn. Script đánh cắp thẻ bị NoosShield phát hiện, **3 cảnh báo**.
>
> Mô hình champion đạt AUC 1.000, nhưng chúng tôi nói thẳng: con số đó tính trên 53 phiên từ dữ liệu mô phỏng, nên lạc quan.
>
> Còn đây là phần đo trên hệ thống thật hôm 02/12: **9/9** hành trình E2E đạt trên địa chỉ công khai, **250** bài kiểm thử tự động đạt, **124** trang giao diện được quét trên cả máy tính và điện thoại. Và **2** shop mẫu thanh toán thật bằng Stripe test mode và PayPal sandbox."

---

## Slide 10 — Human centered. AI powered. (A · 30 giây)

> "Tiếp theo: kết nối cổng và ví Việt Nam, chia sẻ tín hiệu gian lận giữa nhiều cửa hàng chỉ bằng mã băm, và một trợ lý làm được nhiều việc hơn, vẫn theo nguyên tắc người bấm Đồng ý.
>
> Mọi thứ bạn vừa thấy đang chạy ở các địa chỉ trên màn hình. Tài khoản giám khảo có trong Hướng dẫn sử dụng. Quét mã QR là mở được ngay.
>
> NoosGuard: Human centered. AI powered. Cảm ơn ban giám khảo."

---

## Demo trực tiếp (B · 3 phút)

**Chuẩn bị 10 phút trước:**
- Chạy kiểm tra nhanh trong `docs/VAN-HANH-KHAN-CAP.md` §1: 6 địa chỉ phải trả 200.
- Đăng nhập sẵn các tab:
  1. `dash.noosguard.workers.dev/admin` bằng tài khoản giám khảo dashboard.
  2. `amazoo.noosguard.workers.dev`.
  3. `admin.noosguard.workers.dev/ops`.
- Mở sẵn video 3:00 ở một tab khác để dự phòng.

**Thứ tự demo:**

1. **Sandbox Lab** (dashboard → Sandbox Lab):
   - Chạy kịch bản *Card testing*.
   - Nói: "60 lượt dò thẻ từ nhiều thiết bị — xem cột chặn tăng lên."
   - Đợi tới khi kết quả hiện.
2. **Mở một đơn bị DENY:**
   - Chỉ vào các ô **lớp 1/6 → 6/6** và phần **Giải thích** do Claude viết.
   - Nói: "Mỗi lớp nói được nó đã làm gì."
3. **Trợ lý AI:**
   - Gõ: `Mở hồ sơ gian lận cho đơn này và giao cho tôi.`
   - Chỉ vào thẻ đề xuất, bấm **Đồng ý**, rồi bấm link mở hồ sơ.
   - Nói: "AI chuẩn bị, tôi quyết định, mọi thứ vào nhật ký kiểm toán."
4. **Mạng lưới gian lận:**
   - Mở trang mạng lưới, bấm cụm lớn nhất.
   - Nói: "Một thẻ được 8 khách khác nhau dùng — đây là cụm gian lận."
5. **(Nếu còn thời gian) Admin:**
   - Trang **Kiểm thử E2E**, nút *Chạy ngay*.
   - Nói: "Kiểm thử trình duyệt thật chạy trên hệ thống đang chạy, mỗi 6 giờ."

**Nếu mạng hoặc máy chủ lỗi giữa chừng:** không sửa trên sân khấu. Nói "Chúng tôi chuyển sang bản ghi hình của chính hệ thống này" và mở video.

---

## Câu hỏi thường gặp — trả lời ngắn, trung thực

**AUC 1.000 có thật không?**
> Có, nhưng đo trên 53 phiên dữ liệu mô phỏng nên lạc quan; slide đã ghi rõ. Với dữ liệu thật, mô hình phải chạy shadow và được người thứ hai duyệt mới lên chính thức.

**AI có thấy dữ liệu cá nhân của khách không?**
> Không. Claude chỉ nhận dữ kiện đã ghi nhận (lớp, lý do, điểm, số tiền đã định dạng). Công cụ của trợ lý là chỉ-đọc và che email, tên, số thẻ, IP.

**AI có tự chặn hay tự hoàn tiền không?**
> Không bao giờ. Trợ lý chỉ đề xuất. Hành động chỉ chạy khi chính người đó bấm Đồng ý, với quyền của người đó, và được ghi nhật ký. Chính sách và mô hình cần người thứ hai duyệt (maker-checker).

**Khác gì Stripe Radar?**
> NoosGuard chạy cạnh **mọi** cổng: Stripe, PayPal, WooCommerce, và sau này là ví Việt Nam. Mỗi quyết định có lý do đọc được. Người mua có NoosID duyệt bằng passkey. Và có trợ lý AI cho đội vận hành.

**Nếu NoosGuard sập thì shop có mất đơn không?**
> Mỗi shop chọn chế độ dự phòng: cho qua hoặc giữ lại. Shop mẫu Merch đang chạy chế độ "fail open": NoosGuard không phản hồi thì vẫn cho thanh toán.

**Đang chạy ở đâu? Có tốn tiền hạ tầng không?**
> Một máy của đội, phía trước là Cloudflare Workers miễn phí. Máy không mở cổng nào ra Internet. Có sao lưu mỗi đêm và tự kiểm tra khôi phục.

**Người dùng đã có thật chưa?**
> Chưa có khách trả tiền. Hai shop mẫu thanh toán thật ở chế độ sandbox/test. Số liệu tấn công đến từ Sandbox Lab. Chúng tôi không đưa số liệu thị trường nào chưa đo.

**Dùng những công cụ AI nào để làm sản phẩm?**
> README trong mã nguồn ghi rõ phần "AI tools used".
