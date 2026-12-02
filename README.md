<a id="top"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/noos-mark-sky.png">
  <img src="public/noos-mark-sky-deep.png" alt="NoosGuard" width="96">
</picture>

<h1>NoosGuard</h1>

<p><b>Hạ tầng niềm tin cho mọi giao dịch số</b></p>

<p>Chặn gian lận thanh toán <b>trước khi tiền rời ví</b>: sáu lớp kiểm tra có giải thích,<br>passkey của chính chủ, và trợ lý AI chỉ hành động khi bạn bấm <b>Đồng ý</b>.</p>

<p>
<a href="https://site.noosguard.workers.dev"><img src="https://img.shields.io/website?url=https%3A%2F%2Fsite.noosguard.workers.dev&style=for-the-badge&label=live%20demo&up_message=online&down_message=offline" alt="Live demo"></a>
<a href="#7c-kiểm-thử"><img src="https://img.shields.io/badge/E2E-9%2F9%20passed-2EAD33?style=for-the-badge" alt="E2E 9/9 passed"></a>
<a href="#7c-kiểm-thử"><img src="https://img.shields.io/badge/tests-227%20passed-2EAD33?style=for-the-badge&logo=vitest&logoColor=white" alt="227 unit and API tests passed"></a>
<img src="https://img.shields.io/badge/payments-sandbox%20only-F5A623?style=for-the-badge" alt="Sandbox payments only">
</p>

<p>
<img src="https://img.shields.io/badge/Node.js-22-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22">
<img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Hono-4-E36002?style=flat-square&logo=hono&logoColor=white" alt="Hono">
<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19">
<img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
<img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
<img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16">
<img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15 (Amazoo)">
<br>
<img src="https://img.shields.io/badge/Passkeys-WebAuthn-3423A6?style=flat-square&logo=webauthn&logoColor=white" alt="Passkeys / WebAuthn">
<img src="https://img.shields.io/badge/Claude-AI_assistant-D97757?style=flat-square&logo=claude&logoColor=white" alt="Claude AI assistant">
<img src="https://img.shields.io/badge/Stripe-test_mode-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe test mode">
<img src="https://img.shields.io/badge/PayPal-sandbox-003087?style=flat-square&logo=paypal&logoColor=white" alt="PayPal sandbox">
<img src="https://img.shields.io/badge/Docker_Compose-deploy-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose">
<img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white" alt="Cloudflare Workers">
<a href="https://www.conventionalcommits.org"><img src="https://img.shields.io/badge/Conventional_Commits-1.0-FE5196?style=flat-square&logo=conventionalcommits&logoColor=white" alt="Conventional Commits"></a>
</p>

<p>
<a href="#1-dùng-thử-ngay"><b>Dùng thử</b></a> · <a href="#4-cách-ứng-dụng-api---ví-dụ-thật-từ-shop-merch"><b>Tích hợp API</b></a> · <a href="#5-tham-khảo-api-v1"><b>Tham khảo API</b></a> · <a href="#7-cách-chạy-và-deploy"><b>Chạy & deploy</b></a> · <a href="docs/TAI-LIEU-KY-THUAT.md"><b>Tài liệu kỹ thuật</b></a> · <a href="README.en.md"><b>English</b></a>
</p>

</div>

---

> Chủ đề: **Trợ lý AI · An ninh mạng · Chống lừa đảo**  
> Noosforge → **NoosGuard** (nền tảng) → **NoosID · NoosShield · NoosPulse · NoosAI · Trợ lý AI · API/SDK**

> **Tên nhóm:** Noosforge - TD26-9V3ZPC
> 
> **Tác giả:** Nguyễn Huỳnh Đăng Nhựt ([@nhdnhut](https://github.com/nhdnhut)), AI - UIT · Hoàng Lê Khiêm ([@hoanglekhiem1-lab](https://github.com/hoanglekhiem1-lab)), APCS - HCMUS

> **Lý do và động lực thực hiện dự án**
>
> NoosGuard được hình thành từ quá trình học tập, nghiên cứu và tìm hiểu thực tế của nhóm về các cơ chế bảo mật trong hệ sinh thái thanh toán trực tuyến, đặc biệt là những hệ thống có mức độ phổ biến và khả năng tích hợp rộng như Stripe, PayPal và các mạng lưới thanh toán VISA, Mastercard, NAPAS.
>
> Thanh toán bằng thẻ trực tuyến mang lại khả năng tiếp cận rộng rãi cho cả người dùng và doanh nghiệp. Tuy nhiên, đi cùng với đó là những rủi ro liên quan đến việc đánh cắp thông tin thanh toán, lạm dụng giao dịch và tự động hóa các hoạt động gian lận.
>
> Trong quá trình tìm hiểu, nhóm tập trung vào một số nhóm hành vi đe dọa:
>
> - **Card Testing / Card Enumeration:** Sử dụng thông tin thẻ bị chiếm đoạt để thực hiện nhiều lần thử giao dịch hoặc xác thực, nhằm xác định những thông tin thanh toán còn hiệu lực.
> - **Online Card Skimming:** Khai thác website hoặc thành phần thanh toán bị xâm nhập để thu thập trái phép thông tin thanh toán mà người dùng nhập vào.
> - **Phishing & Fake Checkout:** Xây dựng giao diện thanh toán giả mạo để đánh lừa người dùng cung cấp thông tin cá nhân và dữ liệu thanh toán.
> - **Automated Fraud & Device Abuse:** Sử dụng các công cụ tự động hóa, thiết bị hoặc phiên truy cập phân tán để thực hiện các hoạt động bất thường và gây khó khăn cho việc nhận diện gian lận.
>
> Sự phát triển của các công nghệ tự động hóa và AI cũng khiến việc nhận diện, phân tích và ứng phó với các hành vi này trở nên phức tạp hơn. Đây không chỉ là vấn đề của những nền tảng thanh toán lớn mà còn ảnh hưởng trực tiếp đến các doanh nghiệp vừa và nhỏ, vốn thường thiếu nguồn lực để xây dựng một hệ thống giám sát và phòng chống gian lận chuyên biệt.
>
> Từ những quan sát đó, nhóm phát triển **NoosGuard** với định hướng xây dựng một lớp bảo mật bổ sung, kết hợp nhận diện thiết bị, xác thực chính chủ, phân tích hành vi, phát hiện bất thường và hỗ trợ ra quyết định bằng AI.
>
> Dự án không hướng đến việc thay thế các cổng thanh toán hiện hữu, mà tập trung nghiên cứu cách một lớp bảo mật độc lập có thể phối hợp cùng chúng để giảm thiểu rủi ro trước khi giao dịch được thực hiện.

### NOOSGUARD - Landing Page

![NoosGuard: chặn gian lận trước khi tiền rời ví. Bên phải là một quyết định thật trong Sandbox Lab](docs/images/vi-slide-01.jpg)

### Demo

<p align="center"><a href="https://github.com/nhdnhut/noosguard/releases/download/demo-video/NoosGuard-Demo-vi.mp4"><img src="docs/images/vi-demo.gif" alt="Trích đoạn video demo: thanh toán Amazoo, duyệt bằng passkey NoosID, NoosPulse chặn dò thẻ, mạng lưới NoosAI, trợ lý AI, quản trị nền tảng" width="100%"></a></p>
<p align="center"><sub>Trích đoạn 15 giây. <b><a href="https://github.com/nhdnhut/noosguard/releases/download/demo-video/NoosGuard-Demo-vi.mp4">Xem video đầy đủ (tiếng Việt, MP4 1080p, 158 MB)</a></b> · <a href="https://github.com/nhdnhut/noosguard/releases/download/demo-video/NoosGuard-Demo-en.mp4">English version</a> · <a href="https://github.com/nhdnhut/noosguard/releases/tag/demo-video">Trang phát hành</a><br>Quay trên hệ thống thật đang chạy bằng tài khoản giám khảo; thanh toán là Stripe test mode và PayPal sandbox.</sub></p>

NoosGuard là lớp chống gian lận chạy **cạnh** cổng thanh toán (Stripe, PayPal…) của cửa hàng online.
Mỗi đơn hàng được kiểm tra **trước khi tiền đi**, rồi được **cho qua**, **giữ để người duyệt** hoặc
**từ chối**, luôn kèm lý do. **Trợ lý AI (Claude)** đọc dữ liệu thật của doanh nghiệp, phân tích, và
**làm thao tác thay người dùng khi họ bấm “Đồng ý”**, bằng đúng quyền của họ, có nhật ký kiểm toán.

| Lớp | Việc nó làm | Chủ đề |
|---|---|---|
| **NoosPulse** | Chặn botnet dò thẻ theo tốc độ và danh sách chặn | An ninh mạng |
| **Ký thiết bị** | Khóa P-256 không xuất được của trình duyệt ký đúng 10 trường của đơn | Chống lừa đảo |
| **NoosID** | Chính chủ duyệt bằng passkey, thấy đúng số tiền và cửa hàng; không mật khẩu, không OTP để bị lừa lấy | Chống lừa đảo |
| **NoosShield** | Phát hiện script lạ đọc ô số thẻ trên trang thanh toán (Magecart) | An ninh mạng |
| **NoosAI** | Mô hình học máy và mạng lưới gian lận, mọi điểm số có giải thích; người thứ hai duyệt mô hình mới | An ninh mạng |
| **Trợ lý AI** | Hiểu yêu cầu, phân tích, đề xuất thao tác, thực hiện khi người dùng Đồng ý | Trợ lý AI |


## Các vấn đề thực tế

### Minh chứng và quá trình tìm hiểu

Bên cạnh việc nghiên cứu các tài liệu kỹ thuật và báo cáo công khai, nhóm tiến hành tổng hợp, quan sát và phân loại các tư liệu liên quan đến hoạt động gian lận trong hệ sinh thái thanh toán trực tuyến.

Một phần tư liệu được tham khảo từ các cộng đồng trực tuyến có hoạt động quảng bá, trao đổi hoặc thảo luận về các dịch vụ và hành vi có dấu hiệu liên quan đến gian lận thanh toán.

Mục tiêu của phần này không phải là tái hiện những hoạt động đó, mà là ghi nhận bối cảnh đe dọa thực tế, xác định các nhóm hành vi và tìm kiếm những tín hiệu có thể ứng dụng vào quá trình nghiên cứu, thiết kế và kiểm thử NoosGuard.

### 1. Các hoạt động ngầm

Những hình ảnh dưới đây là tư liệu minh họa cho các hoạt động được quan sát và phân loại trong quá trình nghiên cứu.

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/images/evidence/card-checker.png" alt="Card Testing tools and scripts" width="100%">
  <br>
  <sub><b>01 - Card Testing & Payment Card Abuse</b><br>
  Các ứng dụng, công cụ và script được chia sẻ hoặc quảng bá trong các cộng đồng trực tuyến, có dấu hiệu liên quan đến hoạt động thử nghiệm thông tin thẻ thông qua các cổng thanh toán như Stripe/Braintree.</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/images/evidence/card-skimmer.png" alt="Phishing and card skimming evidence" width="100%">
  <br>
  <sub><b>02 - Phishing & Fake Payment Interfaces</b><br>
  Các dấu hiệu liên quan đến việc xây dựng, phân phối hoặc quảng bá giao diện thanh toán giả mạo nhằm thu thập thông tin người dùng và dữ liệu thanh toán.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/images/evidence/chat-data.png" alt="Underground fraud-related discussions" width="100%">
  <br>
  <sub><b>03 - Underground Fraud-related Services</b><br>
  Các nội dung trao đổi, quảng bá dịch vụ hoặc dấu hiệu liên quan đến việc mua bán dữ liệu bị chiếm đoạt và các hoạt động gian lận thanh toán.</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/images/evidence/amazon-check.png" alt="Automated fraud and suspicious account activities" width="100%">
  <br>
  <sub><b>04 - Automated Activities & Device Abuse</b><br>
  Các dấu hiệu liên quan đến tự động hóa, hoạt động kiểm tra tài khoản và hành vi truy cập bất thường trên các nền tảng thương mại điện tử.</sub>
</td>
</tr>
</table>

<p align="center">
  <sub><i>Evidence collected for research and threat-intelligence purposes. Sensitive information and identifying details have been redacted.</i></sub>
</p>

> **Research Note:** Các tư liệu trên được tổng hợp từ những hoạt động và nội dung quan sát thực tế. Do nguồn gốc tư liệu có thể xuất phát từ các cộng đồng không sử dụng ngôn ngữ chuẩn mực, một số hình ảnh có thể chứa từ ngữ, thuật ngữ hoặc cách diễn đạt không phù hợp với văn phong học thuật. Nhóm giữ nguyên ngữ cảnh cần thiết để đảm bảo tính trung thực của tư liệu, đồng thời loại bỏ các thông tin nhạy cảm và nội dung không cần thiết trước khi công bố.

### 2. Các báo cáo và tư liệu liên quan

Bên cạnh tư liệu quan sát, nhóm tham khảo các tài liệu công khai từ những tổ chức hoạt động trực tiếp trong lĩnh vực thanh toán và bán lẻ.

| Nguồn | Nội dung |
|---|---|
| [Stripe - How Stripe Responded to a Wave of Card Testing Attacks](https://stripe.com/newsroom/news/card-testing-surge) | Báo cáo về làn sóng card testing được Stripe ghi nhận, bao gồm các lượt thử giao dịch giá trị nhỏ hoặc bằng 0 và những thách thức trong việc phát hiện hoạt động bất thường. |
| [Stripe - What Is Card Testing Fraud?](https://stripe.com/resources/more/what-is-card-testing-fraud-heres-how-you-can-protect-your-business) | Cơ chế hoạt động, dấu hiệu nhận diện và các biện pháp phòng chống card testing. |
| [Walmart - Annual Report 2026](https://stock.walmart.com/sec-filings/all-sec-filings/content/0000104169-26-000055/wmt-20260131.htm) | Tài liệu công bố liên quan đến hoạt động kinh doanh, các rủi ro an ninh mạng, bảo vệ thông tin và dữ liệu trong hệ sinh thái bán lẻ quy mô lớn. |

Các tài liệu trên cung cấp góc nhìn về những rủi ro an ninh và yêu cầu bảo vệ trong hệ sinh thái thanh toán, thương mại điện tử và bán lẻ. Đây cũng là cơ sở để nhóm tiếp tục nghiên cứu khả năng ứng dụng các lớp bảo vệ độc lập cho những hệ thống có nguồn lực hạn chế. Các báo cáo ngành được sử dụng làm tài liệu tham khảo về bối cảnh và rủi ro an ninh, không mặc định là bằng chứng xác nhận một tổ chức cụ thể đã gặp tất cả các hình thức gian lận được đề cập trong phần này.

### 3. Định hướng giải quyết từ các bằng chứng nhóm đã thu thập

Các nhóm hành vi được quan sát được sử dụng làm cơ sở định hướng cho việc nghiên cứu và xây dựng các thành phần tương ứng trong NoosGuard. Từ đó, nhóm đề xuất các giải pháp như sau:

| Tác nhân | Định hướng xử lý | Giải pháp liên quan |
|---|---|---|
| Card Testing | Phân tích tần suất và hành vi giao dịch bất thường | NoosPulse |
| Device Abuse | Nhận diện và xác thực tín hiệu thiết bị | Device Signing / NoosID |
| Phishing & Fake Checkout | Xác thực chính chủ và giám sát thành phần thanh toán | NoosID / NoosShield |
| Suspicious Scripts | Phát hiện script không được phép trên trang thanh toán | NoosShield |
| Fraud Networks | Phân tích quan hệ và lan truyền tín hiệu rủi ro | NoosAI |
| Complex Security Events | Hỗ trợ phân tích, giải thích và xử lý cảnh báo | AI Assistant |

Để kiểm chứng định hướng trên, nhóm dựng lại các hành vi này thành kịch bản tấn công giả lập trong **Sandbox Lab** (chế độ Test, không dùng dữ liệu thẻ thật) và đo kết quả trên hệ thống đang chạy (lượt chạy dùng để quay video demo):

| Kịch bản giả lập | Hành vi tương ứng | Kết quả đo được |
|---|---|---|
| `card_testing` | Botnet thử 60 thẻ qua một cổng thanh toán | **59/60** lượt bị chặn trước khi tới ngân hàng (57 ở NoosPulse, 2 do mô hình giữ lại) |
| `ato` | Đúng mật khẩu nhưng sai thiết bị | **12/12** lần chiếm tài khoản bị chặn |
| `skimmer` | Script lạ nghe ô số thẻ trên trang thanh toán | NoosShield ghi **3 cảnh báo** (`DOM_INPUT_LISTENER`, `NEW_SCRIPT`, `DOM_SCRIPT_ADDED`) |

> Chính vì vậy, nhóm lấy những vấn đề trên làm gợi ý và mục tiêu chung để hoàn thành dự án. Quá trình thực hiện và thực nghiệm giải pháp được trình bày ở các phần sau.

### Minh họa các giải pháp

<table>
<tr>
<td width="50%"><img src="docs/images/vi-slide-05.jpg" alt="Sáu lớp kiểm tra, mỗi lớp nói được lý do"><br><sub><b>Sáu lớp kiểm tra</b>, mỗi quyết định ALLOW · HOLD · DENY đều kèm lý do</sub></td>
<td width="50%"><img src="docs/images/vi-slide-06.jpg" alt="NoosAI học từ quyết định của con người"><br><sub><b>NoosAI</b>: mạng lưới gian lận, mô hình có giải thích, người thứ hai duyệt</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/vi-slide-07.jpg" alt="Trợ lý AI: ra lệnh bằng lời, bấm Đồng ý"><br><sub><b>Trợ lý AI</b> chuẩn bị thao tác, người dùng bấm <b>Đồng ý</b> mới chạy</sub></td>
<td width="50%"><img src="docs/images/vi-slide-09.jpg" alt="Số liệu đo trên hệ thống đang chạy"><br><sub><b>Số liệu thật</b> từ Sandbox Lab và lần kiểm thử ngày 02/12/2026</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/vi-noosid.jpg" alt="Ứng dụng NoosID trên điện thoại: màn hình chào, yêu cầu duyệt thanh toán, lịch sử duyệt"><br><sub><b>NoosID</b>: chính chủ thấy đúng số tiền, cửa hàng và mã đơn rồi mới <b>Duyệt bằng passkey</b> hoặc bấm <b>Không phải tôi</b>. Không mật khẩu, không mã SMS để bị lừa lấy.</sub></td>
<td width="50%"><img src="docs/images/vi-noosshield.jpg" alt="Trang Giám sát an ninh, tab NoosShield, danh sách cảnh báo trang thanh toán"><br><sub><b>NoosShield</b> script lạ lắng nghe ô số thẻ (<code>DOM_INPUT_LISTENER</code>) hoặc chưa có trong danh sách script được phép (<code>NEW_SCRIPT</code>) trên trang thanh toán đều thành cảnh báo.</sub></td>
</tr>
</table>

### Kiến trúc và luồng một giao dịch

<p align="center"><img src="docs/images/vi-architecture.jpg" alt="Sơ đồ kiến trúc NoosGuard" width="100%"></p>
<p align="center"><sub><b>Kiến trúc:</b> NoosGuard chạy cạnh cổng thanh toán. Cửa hàng gọi API <code>/v1</code>, tiền vẫn đi qua Stripe/PayPal, và chỉ đi khi NoosGuard cho qua.</sub></p>

<p align="center"><img src="docs/images/vi-transaction-flow.jpg" alt="Luồng một giao dịch qua năm lớp kiểm tra" width="100%"></p>
<p align="center"><sub><b>Một giao dịch:</b> năm lớp lần lượt ghi lý do, kết quả là CHO QUA, GIỮ ĐỂ DUYỆT hoặc TỪ CHỐI; quyết định của người duyệt thành nhãn huấn luyện NoosAI.</sub></p>

### Sơ đồ logic

#### 1. Hạ tầng: các site, địa chỉ và máy chủ

```mermaid
flowchart LR
  subgraph U["Người dùng"]
    buyer["Người mua<br/>trình duyệt · điện thoại"]
    merchant["Doanh nghiệp · người bán"]
    staff["Nhân viên NoosGuard"]
    dev["Nhà phát triển · giám khảo"]
  end

  subgraph CF["Cloudflare · *.noosguard.workers.dev"]
    site["site.<br/>website · SDK · tài liệu"]
    dash["dash.<br/>dashboard doanh nghiệp"]
    admin["admin.<br/>quản trị nền tảng"]
    idw["id.<br/>NoosID (PWA)"]
    amz["amazoo.<br/>sàn mẫu"]
    mer["merch.<br/>shop mẫu"]
  end

  subgraph HOST["Một máy chủ · Docker Compose"]
    direction TB
    tg["tunnel-guard"]
    ts["tunnel-shop"]
    tm["tunnel-merch"]
    caddy["Caddy<br/>chỉ nhận request có secret của Worker"]
    ng["noosguard :8787<br/>API · console · NoosID · tác vụ nền"]
    amzapp["amazoo :3000<br/>Next.js 15"]
    merapp["merch :8080<br/>Hono + React"]
    pg[("PostgreSQL 16<br/>noosguard · amazoo · merch")]
    e2e["e2e-runner<br/>Playwright · 9 hành trình"]
    wp["wp-test<br/>WooCommerce (tùy chọn)"]
  end

  subgraph EXT["Dịch vụ ngoài (chế độ thử)"]
    stripe["Stripe test mode"]
    paypal["PayPal sandbox"]
    claude["Claude · Anthropic API<br/>qua cổng của nhóm"]
    smtp["SMTP · email"]
  end

  buyer --> amz & mer & idw
  merchant --> dash
  staff --> admin
  dev --> site
  site & dash & admin & idw --> tg
  amz --> ts
  mer --> tm
  tg & ts & tm --> caddy
  caddy --> ng & amzapp & merapp
  ng & amzapp & merapp --> pg
  amzapp -- "SDK · /v1" --> ng
  merapp -- "SDK · /v1" --> ng
  wp -- "plugin · /v1" --> ng
  e2e -- "chạy trên địa chỉ thật" --> CF
  amzapp & merapp --> stripe & paypal
  ng --> claude & smtp
```

<sub>Bốn địa chỉ <code>site.</code> <code>dash.</code> <code>admin.</code> <code>id.</code> là bốn Worker cùng trỏ về một ứng dụng NoosGuard; Worker chuyển trang về đúng địa chỉ của nó. Địa chỉ Quick Tunnel đổi sau mỗi lần khởi động lại, <code>watchdog.sh</code> (cron 3 phút) tự trỏ lại Worker.</sub>

#### 2. Các nhóm API và ai được gọi

```mermaid
flowchart LR
  shopsrv["Máy chủ shop<br/>SDK @noosguard/node"] -- "khóa bí mật ngk_" --> v1
  browser["Trình duyệt<br/>noosguard.js"] -- "khóa công khai ngp_ + origin" --> shield
  phone["Ứng dụng NoosID"] -- "passkey WebAuthn" --> nid
  console["Dashboard · Quản trị"] -- "phiên đăng nhập + CSRF" --> capi
  psp["Stripe · PayPal"] -- "webhook có chữ ký" --> conn
  runner["e2e-runner"] -- "token nội bộ" --> internal
  public["Ai cũng gọi được"] --> pub

  subgraph NG["NoosGuard server · Hono"]
    v1["/v1/*<br/>sessions · devices · events<br/>checkout pages · pulse · risk"]
    shield["/v1/shield/* · /sdk/*"]
    nid["/noosid/api/*"]
    capi["/api/*<br/>giao dịch · rà soát · vụ việc · NoosAI<br/>trợ lý AI · thành viên · cài đặt"]
    ops["/api/ops/*<br/>doanh nghiệp · người dùng · AI · E2E"]
    conn["/connectors/*"]
    internal["/api/internal/*"]
    pub["/api/public/*<br/>pay · inquiries · status"]
    engine{{"Bộ quyết định<br/>NoosPulse → thiết bị → NoosID<br/>→ chính sách → NoosAI"}}
    jobs["Tác vụ nền<br/>webhook 3 giây · NoosAI · bất thường<br/>giám sát · E2E 6 giờ/lần"]
    db[("PostgreSQL")]
  end

  capi --> ops
  v1 & shield & nid --> engine
  capi & ops & conn & internal & pub & engine --> db
  jobs --> db
  jobs -- "webhook ký HMAC" --> shopsrv
```

#### 3. Một lần thanh toán, từ nút "Thanh toán" đến tiền

```mermaid
sequenceDiagram
  autonumber
  actor B as Người mua
  participant JS as noosguard.js
  participant S as Máy chủ shop (SDK)
  participant NG as NoosGuard /v1
  participant ID as NoosID (điện thoại)
  participant R as Người duyệt
  participant P as Stripe / PayPal

  B->>JS: Bấm "Thanh toán"
  JS->>S: start (đơn hàng, thiết bị)
  S->>NG: POST /v1/sessions (số tiền lấy từ server)
  NG-->>S: next = sign · noosid · deny
  alt Lần đầu của thiết bị
    JS->>S: enroll (khóa công khai P-256)
    S->>NG: POST /v1/devices/enroll
  end
  JS->>JS: Ký đúng 10 trường của đơn bằng khóa không xuất được
  JS->>S: decide (chữ ký)
  S->>NG: POST /v1/sessions/:id/decide
  opt Cần chính chủ xác nhận
    NG->>ID: Web Push: có thanh toán chờ duyệt
    ID->>NG: Xem số tiền + cửa hàng, duyệt bằng passkey
  end
  NG-->>S: ALLOW · HOLD · DENY kèm lý do
  alt HOLD
    NG->>R: Vào hàng chờ rà soát
    R->>NG: Cho qua / Từ chối
    NG-->>S: Webhook session.released / rejected
  end
  S->>P: Chỉ trừ tiền khi ALLOW hoặc RELEASED
  S->>NG: POST /v1/sessions/:id/payment + /v1/events
  Note over NG: Tranh chấp về sau thành nhãn để huấn luyện lại NoosAI
```

#### 4. Cấu trúc mã nguồn

```mermaid
flowchart TB
  subgraph REPO1["noosguard/ · nền tảng"]
    direction TB
    subgraph FE["src/ · React 19 + Vite"]
      fe1["Website"]
      fe2["Dashboard doanh nghiệp"]
      fe3["Quản trị nền tảng"]
      fe4["NoosID (PWA)"]
    end
    subgraph BE["server/ · Node.js 22 + Hono"]
      routes["routes/<br/>v1 · console · ops · noosid · lab<br/>assistant · connectors · pay"]
      services["services/<br/>policy · pulse · shield · noosid · noosai<br/>graph · ml · assistant · webhooks · mail"]
      lib["lib/<br/>crypto · permissions · pii · totp"]
      mig[("migrations/<br/>SQL + khóa băm")]
    end
    sdk["sdk/<br/>@noosguard/node · noosguard.js"]
    woo["integrations/woocommerce"]
    e2edir["e2e/<br/>Playwright · kịch bản video"]
    deploy["deploy/<br/>Compose · Caddy · Worker · sao lưu"]
  end
  REPO2["amazoo/<br/>Next.js 15 · Drizzle · Stripe · PayPal"]
  REPO3["noosforge-store/<br/>Hono + React · Stripe · PayPal"]

  FE -- "/api · /noosid/api" --> routes
  routes --> services --> lib
  services --> mig
  sdk -- "/v1" --> routes
  woo --> sdk
  REPO2 --> sdk
  REPO3 --> sdk
  e2edir -.->|"kiểm thử"| FE & REPO2 & REPO3
```

### Tài liệu kèm theo

| Tài liệu | Nội dung |
|---|---|
| [Sơ đồ hệ thống](docs/submission/NoosGuard-SoDo.pdf) · [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Kiến trúc, luồng giao dịch, dữ liệu, bảo mật |
| [Tài liệu kỹ thuật](docs/TAI-LIEU-KY-THUAT.md) ([English](docs/HANDOFF.md)) | Mô-đun, hệ thống đang chạy, cấu hình, bản đồ mã, trạng thái tính năng, kiểm thử, việc tiếp theo |
| [Vận hành khẩn cấp](docs/VAN-HANH-KHAN-CAP.md) | Khôi phục hệ thống sau khi khởi động lại hoặc gặp sự cố |
| [JUDGES.md](docs/JUDGES.md) | Ghi chú cho giám khảo |

### Mục lục
- [Video demo](#demo) · [Minh họa các giải pháp](#minh-họa-các-giải-pháp) · [Kiến trúc và sơ đồ logic](#sơ-đồ-logic): hạ tầng và các site, nhóm API, luồng thanh toán, cấu trúc mã
- [Các vấn đề thực tế](#các-vấn-đề-thực-tế): hoạt động ngầm, báo cáo liên quan, định hướng giải quyết của nhóm
1. [Dùng thử ngay](#1-dùng-thử-ngay)
2. [Các cá nhân và tổ chức trong giải pháp](#2-các-cá-nhân-và-tổ-chức-trong-giải-pháp)
3. [Doanh nghiệp triển khai NoosGuard: quy trình](#3-doanh-nghiệp-triển-khai-noosguard-quy-trình)
4. [Cách ứng dụng API - ví dụ thật từ shop Merch](#4-cách-ứng-dụng-api---ví-dụ-thật-từ-shop-merch)
5. [Tham khảo API `/v1`](#5-tham-khảo-api-v1)
6. [Vận hành hằng ngày trong doanh nghiệp](#6-vận-hành-hằng-ngày-trong-doanh-nghiệp)
7. [Cách chạy và deploy](#7-cách-chạy-và-deploy)
8. [Cấu trúc mã nguồn](#8-cấu-trúc-mã-nguồn)
9. [Công nghệ](#9-công-nghệ)
10. [Tài sản có sẵn và thư viện mã nguồn mở](#10-tài-sản-có-sẵn-và-thư-viện-mã-nguồn-mở)
11. [Công cụ AI đã dùng](#11-công-cụ-ai-đã-dùng)
12. [Bảo mật và quyền riêng tư](#12-bảo-mật-và-quyền-riêng-tư)

---

## 1. Dùng thử ngay

Mọi thứ đang chạy thật. Thanh toán ở chế độ thử (sandbox), không có tiền thật.

| Ứng dụng | Địa chỉ | Tài khoản giám khảo (mật khẩu chung trong hướng dẫn sử dụng) |
|---|---|---|
| Dashboard doanh nghiệp | https://dash.noosguard.workers.dev/admin | `momotech-admin-dash`, chủ của Amazoo, NoosForge Store, WP Test Shop |
| Quản trị nền tảng | https://admin.noosguard.workers.dev/ops | `momotech-admin-site` |
| NoosID (điện thoại) | https://id.noosguard.workers.dev | `momotech-admin-noosid` (nút “Đăng nhập dành cho giám khảo”) |
| **Amazoo**, sàn lớn, trả bằng **Stripe** | https://amazoo.noosguard.workers.dev | Mua: `momotech-user-amazoo`; quản trị: `momotech-admin-amazoo`. Thẻ test: `4242 4242 4242 4242` |
| **NoosForge Merch**, shop nhỏ, trả bằng **PayPal** | https://merch.noosguard.workers.dev | Quản trị: `momotech-admin-merch`. Tài khoản người mua PayPal sandbox có trong hướng dẫn |
| Website, SDK, tài liệu | https://site.noosguard.workers.dev | - |

Đăng nhập bằng **tên** (không cần `@…`). Tài khoản giám khảo dùng chung nên không đổi được email,
mật khẩu hay 2FA.

## 2. Các cá nhân và tổ chức trong giải pháp

| Đối tượng | NoosGuard |
|---|---|
| **Cá nhân (người mua)** | Liên kết NoosID một lần. Từ đó, đơn quan trọng chờ họ duyệt bằng passkey trên điện thoại, thấy đúng số tiền và cửa hàng. Kẻ gian có mật khẩu cũng không trả tiền được. |
| **Người bán nhỏ** | Dán 3 khóa vào shop (hoặc cài plugin WooCommerce). Mỗi đơn được ký trên thiết bị và kiểm tra trước khi trừ tiền. Không cần đội rủi ro. |
| **Doanh nghiệp** | Dashboard: giao dịch có giải thích, hàng chờ duyệt, Sandbox Lab tấn công thử, mạng lưới và bản đồ gian lận, mô hình, hồ sơ vụ việc, phân quyền chi tiết, trợ lý AI. |
| **Đội vận hành fintech** | Trang quản trị nền tảng: doanh nghiệp, người dùng, nhà cung cấp AI và quota, thống kê, sức khỏe hệ thống, kiểm thử E2E, kiểm toán, trợ lý AI cho nhân viên. |
| **Nhà phát triển** | REST API `/v1`, SDK Node, `noosguard.js`, webhook có chữ ký, API explorer gọi thật, giá trị sandbox, Trung tâm tích hợp tự kiểm tra. |

## 3. Doanh nghiệp triển khai NoosGuard: quy trình

Đây đúng là quy trình được quay trong video (chương “Triển khai”):

```
Tạo doanh nghiệp  →  Thêm site  →  Tạo khóa API  →  Webhook  →  Gọi API thử  →  Gắn vào shop  →  Kiểm tra & Go-live
```

| Bước | Ở đâu | Kết quả |
|---|---|---|
| Tạo doanh nghiệp | Dashboard → **Đăng ký** (mã OTP qua email), hoặc **+ Thêm doanh nghiệp** | Doanh nghiệp mới, bạn là chủ sở hữu (OWNER) |
| Thêm site | **Hoàn tất thiết lập** → Tên miền, Tên site | Origin được phép gọi `noosguard.js` và nhận kết quả trang thanh toán |
| Tạo khóa | **Tạo khóa bí mật test** | `ngp_…` (công khai, cho trình duyệt) và `ngk_test_…` (bí mật, cho máy chủ, chỉ hiện một lần, NoosGuard chỉ lưu bản băm) |
| Webhook | **API & webhook** → URL webhook → **Lưu** → **Xoay vòng khóa ký** | `whsec_…` để kiểm chữ ký HMAC-SHA256 |
| Gọi thử | **Nhà phát triển → Gọi thử API** → `POST /v1/sessions` → **Gửi request** | Request/response thật (201), kèm đúng lệnh `curl` và Node để chép |
| Gắn vào shop | Code (mục 4), plugin WooCommerce, hoặc trang Admin của shop (dán 3 khóa) | Từ đơn tiếp theo, mọi thanh toán đều được kiểm tra |
| Kiểm tra | **Trung tâm tích hợp → Chạy kiểm tra**; **Giao dịch** | Từng phần được kiểm tra thật (khóa, máy chủ, trình duyệt, thiết bị, origin, webhook); đơn đầu tiên hiện với đủ các lớp quyết định |

**Go-live:**
1. Tạo **khóa live** (`ngk_live_…`) và webhook live.
2. Thêm **connector Stripe/PayPal** (Cài đặt → Payment providers) để tranh chấp tự thành nhãn gian lận.
3. Chọn **mức bảo vệ** (thận trọng 0,6 / cân bằng 0,8 / thoải mái 0,92) và **fail mode** (open/closed).
4. Mời thành viên với vai trò phù hợp.
5. Chuyển công tắc dashboard sang **Live**.

## 4. Cách ứng dụng API - ví dụ thật từ shop Merch

Shop `noosforge-store/` (Hono + React) tích hợp **đúng như một người bán tự làm từ dashboard**:

- SDK `@noosguard/node` ở máy chủ;
- `noosguard.js` ở trình duyệt;
- bốn route cầu nối;
- một webhook có chữ ký.

Mã đầy đủ nằm trong `noosforge-store/server/app.ts` và `src/pages/Order.tsx`.

```
Trình duyệt (noosguard.js)  ⇄  Máy chủ shop (4 route + SDK)  ⇄  NoosGuard /v1
         │ ký đơn bằng khóa P-256 / NoosID                         │ webhook ký HMAC
         └────────── chỉ khi ALLOW/RELEASED → Stripe / PayPal ◄────┘
```

**Bước 1 - Cài SDK và khởi tạo**
```bash
npm install https://site.noosguard.workers.dev/sdk/noosguard-node-1.3.0.tgz
```
```ts
import { NoosGuard, NoosGuardError, verifyWebhook } from '@noosguard/node';
const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY!, baseUrl: 'https://site.noosguard.workers.dev' });
```
Shop merch còn cho phép dán khóa ở **Admin → NoosGuard**: shop gọi thử NoosGuard rồi lưu khóa đã mã hóa
(AES-256-GCM). Cũng có thể dùng biến môi trường `NOOSGUARD_API_KEY`, `NOOSGUARD_PK`,
`NOOSGUARD_WEBHOOK_SECRET`.

**Bước 2 - Bốn route cầu nối ở máy chủ**
```ts
// 1) Mở phiên kiểm tra. Số tiền và khách hàng lấy từ đơn trên server, không tin trình duyệt.
app.post('/api/noosguard/start', async (c) => {
  const o = await loadOrder(db, body.orderId, body.token);
  const start = await ng.checkout.start(
    { orderRef: o.number, amountCents: o.total_cents, currency: 'USD', customerRef, deviceRef: body.deviceRef,
      customerEmail: o.email, merchantLabel: 'NoosForge Store' },
    { idempotencyKey: `start:${o.id}:${body.deviceRef}` },
  );
  if (start.next === 'deny') await setStatus(db, o, 'BLOCKED');   // NoosPulse hoặc danh sách chặn đã từ chối
  return c.json(start);                                           // next: 'sign' | 'noosid' | 'deny'
});
// 2) Gắn khóa thiết bị (lần đầu của trình duyệt này)
app.post('/api/noosguard/enroll', async (c) => c.json(await ng.devices.enroll(customerRef, body.publicJwk, ua)));
// 3) Chữ ký của thiết bị → quyết định ALLOW / HOLD / DENY
app.post('/api/noosguard/decide', async (c) => c.json(await ng.checkout.complete(body.sessionId, body.action, body.signature)));
// 4) Trạng thái (khi chờ NoosID hoặc chờ người duyệt)
app.post('/api/noosguard/status', async (c) => c.json(await ng.checkout.status(body.sessionId)));
```
Nếu NoosGuard tạm không trả lời (`NoosGuardError.unavailable`), shop áp dụng **fail mode** đã chọn:
`open` thì cho qua, `closed` thì giữ đơn.

**Bước 3 - Trình duyệt**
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
// Tạo khóa P-256 không xuất được, ký đúng đơn; nếu cần thì hiện QR để chính chủ duyệt trong NoosID.
```

**Bước 4 - Chỉ thanh toán khi được cho qua, rồi báo lại**
```ts
if (!['APPROVED', 'RELEASED'].includes(order.status)) throw new Error('not cleared');   // trước khi gọi Stripe/PayPal
// … thanh toán thành công:
await ng.sessions.attachPayment(order.ng_session_id, captureId);   // tranh chấp về sau sẽ thành nhãn gian lận
await ng.events.report({ outcome: 'approved', orderRef, customerRef, amountCents, checkoutEndpoint: 'paypal', signed: true });
```

**Bước 5 - Webhook NoosGuard**
```ts
app.post('/api/noosguard/webhook', async (c) => {
  const event = verifyWebhook(await c.req.text(), c.req.header('x-noosguard-signature'), WEBHOOK_SECRET); // HMAC-SHA256
  if (event.event === 'session.released') { /* người duyệt cho qua → cho thanh toán tiếp */ }
  if (event.event === 'session.rejected') { /* hủy đơn, không trừ tiền */ }
  return c.json({ ok: true });
});
```

**Cùng lệnh gọi bằng `curl`** (bất kỳ ngôn ngữ nào cũng làm được):
```bash
curl -X POST https://site.noosguard.workers.dev/v1/sessions \
  -H "Authorization: Bearer $NOOSGUARD_API_KEY" -H "Content-Type: application/json" -H "Idempotency-Key: $(uuidgen)" \
  -d '{"orderRef":"A-1001","amountCents":450000,"currency":"VND","customerRef":"user:42","customerEmail":"lan@example.com"}'
```

**Thử mọi kết quả ở chế độ test:**
- `customerRef` bắt đầu bằng `test_allow_` sẽ được cho qua;
- bắt đầu bằng `test_hold_` sẽ bị giữ để duyệt;
- bắt đầu bằng `test_deny_` sẽ bị từ chối;
- số tiền `1337` sẽ bị giữ.

Các giá trị này không có tác dụng ở chế độ live.

**Cách khác:**
- **Plugin WooCommerce:** `integrations/woocommerce`.
- **Trang thanh toán dựng sẵn:** `POST /v1/checkout/pages`.
- **Trợ lý AI trong dashboard:** hướng dẫn tích hợp theo ngôn ngữ của bạn, với khóa thật của bạn.

## 5. Tham khảo API `/v1`

- **Xác thực:** `Authorization: Bearer <khóa bí mật>`.
- **Định dạng:** JSON vào, JSON ra.
- **Idempotency:** các lệnh ghi nhận header `Idempotency-Key`.
- **Chế độ:** khóa `ngk_test_…` là test, `ngk_live_…` là live.
- **Đầy đủ:** API reference và explorer trong Dashboard → Nhà phát triển.

| Endpoint | Dùng để |
|---|---|
| `POST /v1/sessions` | Mở phiên bảo vệ trước khi trừ tiền |
| `POST /v1/sessions/:id/decide` | Gửi chữ ký của thiết bị (approve/deny) → quyết định |
| `GET /v1/sessions/:id` · `/explain` | Đọc quyết định; giải thích từng lớp và yếu tố của mô hình |
| `POST /v1/sessions/:id/merchant-decision` | Cho qua hoặc từ chối đơn bị giữ từ hệ thống của bạn |
| `POST /v1/sessions/:id/payment` | Gắn mã thanh toán của PSP (pi_…, capture id) để tranh chấp về đúng phiên |
| `POST /v1/devices/enroll` · `/unlink` | Gắn hoặc gỡ khóa thiết bị của khách |
| `POST /v1/noosid/link-codes` · `GET /v1/noosid/customers/:ref` | Liên kết NoosID cho khách; kiểm tra đã liên kết chưa |
| `POST /v1/checkout/pages` | Trang thanh toán dựng sẵn có bảo vệ |
| `POST /v1/pulse/check` | Kiểm tra tốc độ thẻ trên thiết bị trước cả khi mở phiên |
| `POST /v1/events` | Báo kết quả của ngân hàng (approved/declined) |
| `GET /v1/customers/:ref/risk` · `/v1/risk/overview` | Lịch sử rủi ro của khách; tổng quan doanh nghiệp |
| `GET /v1/protection` · `/v1/policy` | Cài đặt bảo vệ, fail mode, chính sách đang chạy |
| `POST /v1/shield/*` | Telemetry của NoosShield từ trình duyệt (khóa công khai + origin được phép) |

**Webhook gửi đi** (ký `x-noosguard-signature`): `session.held`, `session.released`, `session.rejected`,
`policy.activated`, `ping`. Có xoay vòng khóa ký, gửi lại và gửi thử ở Nhà phát triển → Webhook.

## 6. Vận hành hằng ngày trong doanh nghiệp

- **Test / Live:** công tắc trên cùng của dashboard. Sandbox Lab và khóa test ghi vào Test, đơn thật ở Live.
- **Rà soát:**
  - **NoosAI & rà soát** liệt kê đơn bị giữ kèm điểm rủi ro, giải thích và gợi ý của AI;
  - người có quyền `sessions.review` bấm cho qua hoặc từ chối, và quyết định đó thành nhãn huấn luyện.
- **Vụ việc:** mở, giao người xử lý, ghi chú và nhắc tên, đính kèm bằng chứng, xuất hồ sơ chargeback, kết luận.
- **Bảo vệ:** mức bảo vệ, giữ đơn trên số tiền X, giữ thiết bị mới; danh sách cho phép/chặn (khách
  hàng, tên miền email, BIN thẻ, quốc gia thẻ).
- **Mô hình:**
  - huấn luyện trên nhãn thật;
  - mô hình mới chạy shadow;
  - **người thứ hai** phải duyệt mới được ra quyết định (maker-checker).
- **Sandbox Lab:** tấn công thử (dò thẻ, skimmer, chiếm tài khoản, rút tiền…) và xem lớp nào chặn.
- **Trợ lý AI:**
  - hỏi bằng lời, ví dụ “Phân tích đơn bị giữ gần nhất”, “Mở hồ sơ và giao cho tôi”;
  - mỗi thao tác hiện thành thẻ đề xuất, chỉ chạy khi bấm **Đồng ý**;
  - giới hạn 20 câu/người/ngày.
- **Thành viên và quyền:**
  - vai trò có sẵn: OWNER, ADMIN, ANALYST, APPROVER, VIEWER;
  - có thể tạo **vai trò tùy chỉnh** từ 20 quyền;
  - email và số thẻ được che với người không có quyền `customers.pii`;
  - có thể bắt buộc 2FA cho cả doanh nghiệp.
- **Nhật ký kiểm toán:** ghi mọi thay đổi, kể cả thao tác do AI thực hiện.

## 7. Cách chạy và deploy

### 7a. Phát triển trên máy (không cần Docker)
```bash
npm install
npm run dev:server        # API :8787 (PostgreSQL nhúng PGlite trong .data/ nếu không đặt NG_DATABASE_URL)
npm run dev               # giao diện Vite, proxy /api về :8787
```

### 7b. Deploy production (Docker Compose, cách bản đang chạy)
Yêu cầu: máy Linux có Docker Engine + Compose v2 và khoảng 6 GB RAM. Đặt ba repo cạnh nhau:
`noosguard/`, `amazoo/`, `noosforge-store/`.
```bash
cd noosguard/deploy
cp .env.production.example .env        # điền giá trị; KHÔNG commit file này (đã gitignore)
C="docker compose -p noosguard -f docker-compose.prod.yml --env-file .env"
$C build noosguard && $C build amazoo && $C build merch   # build từng dịch vụ một nếu ít RAM
$C up -d
```
- **Dịch vụ:**
  - `postgres` (3 cơ sở dữ liệu: noosguard, amazoo, merch);
  - `noosguard` (API, console, NoosID; tự chạy migration khi khởi động);
  - `amazoo`, `merch`;
  - `caddy` (HTTPS và header bảo mật).
- **Truy cập công khai không mở cổng** (như bản đang chạy): thêm `-f docker-compose.edge.yml`, gồm
  Cloudflare Quick Tunnel và Cloudflare Worker trên `*.workers.dev`, có secret riêng giữa Worker và
  Caddy. `deploy/edge/deploy-workers.sh` trỏ Worker vào tunnel; `deploy/edge/watchdog.sh` (cron 3 phút)
  tự sửa khi tunnel đổi địa chỉ.
- **Cập nhật một dịch vụ:** `$C build <dịch vụ> && $C up -d <dịch vụ>`.
- **Sao lưu:** `deploy/backup.sh` (cron hằng đêm, `pg_dump`) và `deploy/restore-check.sh` (thử khôi
  phục). Rollback bằng `deploy/rollback.sh`.
- **Biến tùy chọn** (thiếu biến nào thì tính năng đó tự tắt rõ ràng):

| Biến | Dùng cho |
|---|---|
| `STRIPE_SECRET_KEY`, `AMAZOO_STRIPE_SECRET_KEY` | Stripe (test mode) |
| `PAYPAL_CLIENT_ID/SECRET`, `AMAZOO_PAYPAL_*` | PayPal (sandbox) |
| `ANTHROPIC_API_KEY` + `ANTHROPIC_BASE_URL` | Claude cho trợ lý AI; cũng thêm được ở Quản trị → Nhà cung cấp AI |
| `SMTP_URL` | Email OTP và thông báo |
| `NG_JUDGE_*` | Tài khoản giám khảo |

Chi tiết vận hành: `deploy/README.md` và [`docs/TAI-LIEU-KY-THUAT.md`](docs/TAI-LIEU-KY-THUAT.md).

### 7c. Kiểm thử
```bash
npm run typecheck
npm test                                        # giao diện: 5 bộ, 14 ca
env -u ANTHROPIC_API_KEY npm run test:server    # 33 bộ, 213 ca: API, phân quyền, NoosID, AI, webhook, migration…
```
Kiểm thử đầu-cuối gồm 9 hành trình (Playwright) chạy trên địa chỉ thật, khởi chạy từ Quản trị → Kiểm
thử E2E, rồi tự dọn dữ liệu. Lần chạy gần nhất (02/12/2026): **9/9 đạt**.

## 8. Cấu trúc mã nguồn

```
noosguard/                 nền tảng NoosGuard
  server/                  API Node.js (Hono): /v1 cho shop, /api cho dashboard & quản trị, NoosID (WebAuthn),
                           NoosAI (mô hình, mạng lưới), trợ lý AI + thao tác có xác nhận, webhook, email
  server/migrations/       lược đồ PostgreSQL (SQL thuần, có khóa băm chống sửa)
  src/                     giao diện React: website, dashboard, quản trị, NoosID
  sdk/node/                SDK @noosguard/node (TypeScript, không phụ thuộc)
  integrations/woocommerce plugin WordPress/WooCommerce
  e2e/                     kiểm thử đầu-cuối + kịch bản quay video (promo4)
  deploy/                  Docker Compose, Caddy, Cloudflare Worker, sao lưu, giám sát
  docs/                    tài liệu kỹ thuật (vi/en), sơ đồ, hướng dẫn, slide
amazoo/                    sàn mẫu Next.js 15 (Stripe Checkout + PayPal Orders v2)
noosforge-store/           shop mẫu Hono + React (Stripe Checkout + PayPal JS SDK)
```

## 9. Công nghệ

- **Backend:** Node.js 22, TypeScript, Hono, PostgreSQL 16 (PGlite khi phát triển), Zod, WebAuthn
  (SimpleWebAuthn), Web Push, Nodemailer.
- **Frontend:** React 19, React Router 7, Vite, Tailwind CSS 4, MapLibre GL, d3-force/d3-geo,
  Framer Motion.
- **AI trong sản phẩm:**
  - **NoosAI** do nhóm tự xây, chạy trong hệ thống, dữ liệu không rời nền tảng:
    - hồi quy logistic + cây tăng cường (GBDT) huấn luyện trên nhãn do con người gán;
    - shadow + maker-checker;
    - phát hiện bất thường;
    - mạng lưới gian lận (union-find, lan truyền rủi ro).
  - **Trợ lý AI:** Claude (Anthropic Messages API qua `@anthropic-ai/sdk`), công cụ chỉ đọc trên dữ liệu
    không định danh, và công cụ đề xuất thao tác chỉ chạy khi người dùng Đồng ý.
- **Thanh toán:** Stripe Checkout (test mode), PayPal Orders v2 (sandbox), connector tranh chấp có kiểm
  tra chữ ký.
- **Hạ tầng:** Docker Compose, Caddy, Cloudflare Workers + Tunnel, sao lưu có kiểm tra khôi phục,
  watchdog.

## 10. Tài sản có sẵn và thư viện mã nguồn mở

**Thư viện mã nguồn mở** (MIT/ISC/BSD/Apache-2.0; đầy đủ trong `package.json` của từng repo):
- **NoosGuard:**
  - server: hono, @hono/node-server, pg, @electric-sql/pglite, zod, @simplewebauthn/server và
    browser, web-push, nodemailer, qrcode, @anthropic-ai/sdk;
  - giao diện: react, react-dom, react-router-dom, vite, tailwindcss, maplibre-gl, d3-force, d3-geo,
    topojson-client, world-atlas, framer-motion, @phosphor-icons/react;
  - công cụ và kiểm thử: tsx, vitest, Testing Library, Playwright.
- **Amazoo:** next, drizzle-orm, stripe, recharts, lucide-react, class-variance-authority, clsx,
  tailwind-merge.
- **Merch:** hono, stripe, react, PayPal JS SDK (tải từ paypal.com).

**Tài sản khác:**
- **Phông chữ:** Be Vietnam Pro, Chakra Petch, JetBrains Mono (SIL Open Font License), tự host.
- **Bản đồ:** Natural Earth qua `world-atlas` (public domain), vẽ bằng MapLibre; không dùng dịch vụ
  tile bên ngoài.
- **Biểu tượng:** Phosphor Icons (MIT), Lucide (ISC).
- **Logo NoosGuard/Noosforge:** do nhóm tự thiết kế.
- **Ảnh sản phẩm** trong hai shop mẫu: chỉ để minh họa. Shop merch ghi rõ là cửa hàng thử nghiệm,
  không bán hàng thật.
- **Nhạc và hiệu ứng âm thanh** của video: tự tổng hợp bằng mã (`e2e/promo4/audio.py`), không dùng bản
  ghi có bản quyền.
- **Dịch vụ bên thứ ba ở chế độ thử:** Stripe test mode, PayPal sandbox, Anthropic Claude (qua cổng API
  của nhóm), Cloudflare.

## 11. Công cụ AI đã dùng

| Công cụ | Vai trò |
|---|---|
| **Antigravity** | Dựng khung dự án ban đầu: cấu trúc repo, giao diện và các trang nền |
| **Claude Code** (Anthropic, model Claude Opus) | Xây các tính năng hệ thống: API và bộ quyết định, NoosID, NoosAI, trợ lý AI có xác nhận, Stripe/PayPal, dashboard và quản trị, bảo mật, kiểm thử, triển khai, tài liệu, video demo. Các commit có dòng `Co-Authored-By: Claude` |
| **Codex** (OpenAI) | Kiểm tra: rà soát mã, kiểm thử lại, tìm lỗi |
| **Paradev** | Điều phối agent và task: chia việc, chạy song song, theo dõi tiến độ |

![Phân phối tài nguyên AI mà nhóm đã sử dụng (thống kê từ Paradev)](docs/images/token-usage.png)

> Trong quá trình thực hiện, nhóm phân bổ lượng token đã sử dụng cho nhiều quy trình khác nhau, như hình trên (04/11 đến 03/12/2026). Chi phí trong hình là ước tính theo giá API từ nhật ký phiên làm việc trên máy, không phải hóa đơn.

> **Ghi chú về nguồn lực và hạ tầng:** Do thời gian chuẩn bị ý tưởng và thực hiện dự án khá ngắn, nhóm sử dụng một lượng lớn quota của các công cụ AI để rút ngắn thời gian phát triển, kiểm thử và hoàn thiện tài liệu. Để tối ưu chi phí, toàn bộ hệ thống hiện chạy trên máy cá nhân của nhóm và được công bố qua Cloudflare Workers (`*.noosguard.workers.dev`) cùng Cloudflare Tunnel, thay vì thuê máy chủ đám mây. Vì vậy, ở một số thời điểm tốc độ phản hồi có thể chậm hơn, và các địa chỉ có thể tạm gián đoạn vài phút khi máy khởi động lại (hệ thống tự kết nối lại sau khoảng 3 phút). Nhóm rất mong ban giám khảo và người đọc thông cảm. Nếu một trang không mở được, vui lòng thử lại sau ít phút, hoặc xem [video demo](https://github.com/nhdnhut/noosguard/releases/tag/demo-video) và mã nguồn trên [GitHub](https://github.com/nhdnhut/noosguard/tree/platform-v2).

Mọi thay đổi do nhóm xem xét, chạy kiểm thử (unit + E2E trên địa chỉ thật) trước khi triển khai.
**Claude cũng là một phần của sản phẩm:** đó là trợ lý AI trong dashboard và trang quản trị.

## 12. Bảo mật và quyền riêng tư

- Khóa API chỉ lưu bản băm; bí mật mã hóa AES-256-GCM; webhook ký HMAC, có xoay vòng khóa.
- Passkey (WebAuthn); 2FA (TOTP); phân quyền chi tiết và vai trò tùy chỉnh; che dữ liệu cá nhân theo
  quyền.
- Maker-checker cho chính sách và mô hình.
- CSP, chống CSRF, giới hạn tốc độ.
- Nhật ký kiểm toán cho mọi thao tác, kể cả thao tác do AI đề xuất.
- Tài khoản giám khảo dùng chung không đổi được email, mật khẩu hay 2FA.
- Trợ lý AI không bao giờ nhận email, tên, số thẻ hay IP của khách hàng.

---

<p align="center"><sub>Xây dựng bởi <b>Noosforge</b> cho cuộc thi <i>Imagine the Future Workspace</i> · <a href="#top">Lên đầu trang ↑</a></sub></p>
