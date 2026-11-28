import type { ProductId, ProductSpec } from '../types/product';

export const PRODUCT_CATALOG: ProductSpec[] = [
  {
    id: 'noosid',
    slug: 'noosid',
    name: 'NoosID',
    tagline: {
      vi: 'Định danh mật mã & Gắn kết thiết bị',
      en: 'Cryptographic Identity & Device Binding',
    },
    shortDescription: {
      vi: 'Liên kết tài khoản số với khóa bất đối xứng không thể trích xuất trên thiết bị và ký xác nhận từng giao dịch bằng payload chuẩn hóa.',
      en: 'Binds digital accounts to non-extractable device keys and signs per-transaction decisions with canonical order payloads.',
    },
    fullDescription: {
      vi: 'NoosID thay thế dần sự phụ thuộc vào cookie thiết bị dễ sao chép và SMS OTP dễ bị đánh chặn bằng định danh khóa mật mã. Trong môi trường sandbox hiện tại, trình duyệt tạo cặp khóa ECDSA P-256 (extractable=false trong IndexedDB) để ký cả quyết định duyệt (approve) lẫn từ chối (deny). Trên lộ trình doanh nghiệp, NoosID mở rộng lên chứng thực phần cứng gốc (Android StrongBox, Apple App Attest, FIDO2/SPC & DBSC).',
      en: 'NoosID reduces reliance on spoofable browser fingerprints and interceptable SMS OTPs through cryptographic device binding. Today’s browser sandbox reference generates non-extractable ECDSA P-256 keys in IndexedDB to sign both approve and deny actions. The production roadmap adds native hardware attestation (Android StrongBox, Apple App Attest, FIDO2/SPC & DBSC).',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Khả dụng cho khóa trình duyệt Sandbox (P-256 IndexedDB); chứng thực phần cứng gốc thuộc Lộ trình.',
      en: 'Available for Browser Sandbox keys (P-256 IndexedDB); native hardware attestation is on the Roadmap.',
    },
    releaseStage: 'v1.0-sandbox · Hardware Attestation Roadmap',
    intendedAudience: [
      { vi: 'Tổ chức tài chính & Ví điện tử', en: 'Financial Institutions & Wallets' },
      { vi: 'Kiến trúc sư bảo mật & IAM', en: 'Security & IAM Architects' },
      { vi: 'Người dùng cá nhân cần bảo vệ tài khoản', en: 'Individual Account Holders' },
    ],
    capabilities: [
      {
        id: 'browser-p256',
        title: {
          vi: 'Đăng ký khóa trình duyệt P-256 (extractable=false)',
          en: 'Browser P-256 Key Enrollment (extractable=false)',
        },
        detail: {
          vi: 'Khóa riêng lưu cục bộ trong IndexedDB của trình duyệt; mỗi tài khoản sandbox duy trì tối đa một khóa công khai hoạt động.',
          en: 'Private key remains in browser IndexedDB; each sandbox account maintains a single active public key.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'canonical-signing',
        title: {
          vi: 'Ký số thông điệp đơn hàng chuẩn hóa 10 trường',
          en: '10-Field Canonical Transaction Signing',
        },
        detail: {
          vi: 'Ký ECDSA SHA-256 theo thứ tự cố định gồm phiên bản, tenant, phiên, mã đơn, số tiền, tiền tệ, khách hàng, nonce, hạn dùng và quyết định approve/deny; số tiền do máy chủ merchant cấp, trình duyệt không thể sửa.',
          en: 'ECDSA SHA-256 signatures cover a fixed sequence: version, tenant, session, order, amount, currency, customer, nonce, expiry and approve/deny. The amount comes from the merchant server; the browser cannot change it.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'device-revocation',
        title: {
          vi: 'Gỡ liên kết & Thu hồi khóa thiết bị',
          en: 'Device Unlinking & Key Revocation',
        },
        detail: {
          vi: 'Thu hồi khóa công khai hoạt động trước khi liên kết lại; thiết bị thứ hai không có khóa khớp sẽ bị từ chối ký.',
          en: 'Revokes the active public key prior to re-enrollment; mismatched second devices are rejected on signature check.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'passkeys',
        title: {
          vi: 'Passkey WebAuthn & app NoosID',
          en: 'WebAuthn Passkeys & the NoosID App',
        },
        detail: {
          vi: 'Tài khoản chỉ dùng passkey (điện thoại, laptop, khóa USB/NFC); duyệt thanh toán với challenge là băm của nội dung giao dịch; mã khôi phục dùng một lần thay cho SMS OTP.',
          en: 'Passkey-only accounts (phone, laptop, USB/NFC security key); payment approvals whose challenge is the hash of the transaction text; single-use recovery codes instead of SMS OTP.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'native-attestation',
        title: {
          vi: 'Chứng thực phần cứng Android StrongBox / Apple App Attest / FIDO2-SPC',
          en: 'Android StrongBox, Apple App Attest & FIDO2/SPC Attestation',
        },
        detail: {
          vi: 'Xác minh chuỗi chứng chỉ phần cứng gốc, RASP tự thoát khi phát hiện root/jailbreak/ADB và khôi phục thẩm định không hạ cấp về SMS OTP.',
          en: 'Hardware certificate chain verification, RASP runtime protection, and verified non-SMS-OTP device recovery.',
        },
        status: 'ROADMAP',
      },
    ],
    boundaries: [
      {
        vi: 'Khóa trình duyệt hiện tại hoạt động ở cấp phiên trình duyệt tham chiếu, chưa thay thế chứng thực phần cứng vật lý.',
        en: 'Current browser-level keys operate as a sandbox reference and do not independently prove single physical hardware possession.',
      },
      {
        vi: 'Không hạ cấp luồng khôi phục mất thiết bị về SMS OTP trong thiết kế mục tiêu.',
        en: 'Target architecture prohibits downgrading lost-device recovery workflows back to SMS OTP.',
      },
    ],
    route: '/products/noosid',
  },
  {
    id: 'noosai',
    slug: 'noosai',
    name: 'NoosAI',
    tagline: {
      vi: 'Trí tuệ Rủi ro Có Giải thích & FraudOps',
      en: 'Explainable Risk Intelligence & FraudOps',
    },
    shortDescription: {
      vi: 'Phân loại cửa sổ hoạt động 5 phút thành Normal, Review hoặc Technical kèm đóng góp đặc trưng minh bạch và vòng phê duyệt Con người giám sát.',
      en: 'Classifies 5-minute activity windows into Normal, Review, or Technical with transparent feature attributions and Human-in-the-Loop review.',
    },
    fullDescription: {
      vi: 'NoosAI cung cấp lõi phân loại ng-window-v1 (hồi quy logistic đa lớp Softmax 3 lớp, hiệu chỉnh nhiệt độ T = 1,25) giúp đội ngũ FraudOps phân biệt nhanh lưu lượng mua sắm đông, cụm bất thường và lỗi kỹ thuật cổng thanh toán. Hệ thống chặn đề xuất chính sách khi dưới 5 đơn đã ký và giữ nguyên dữ liệu nguồn cho con người kiểm chứng.',
      en: 'NoosAI powers the ng-window-v1 3-class calibrated Softmax model (T = 1.25) so FraudOps teams can separate legitimate demand spikes, suspicious clusters, and gateway outages. Policy proposals are gated below 5 signed orders and source evidence always remains visible to human operators.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'ng-window-v1 khả dụng trên Sandbox; kiểm định out-of-time đang phát triển; GNN & NoosCopilot thuộc Lộ trình.',
      en: 'ng-window-v1 available in Sandbox; out-of-time validation in development; GNN & NoosCopilot on Roadmap.',
    },
    releaseStage: 'ng-window-v1 · GNN & Copilot Roadmap',
    intendedAudience: [
      { vi: 'Đội ngũ FraudOps & Quản trị rủi ro', en: 'FraudOps & Risk Management Teams' },
      { vi: 'Chuyên viên SOC & Vận hành thanh toán', en: 'SOC & Payment Operations' },
      { vi: 'Giám đốc Công nghệ & Tuân thủ AI', en: 'CTOs & AI Governance Leads' },
    ],
    capabilities: [
      {
        id: 'ng-window-v1',
        title: {
          vi: 'Phân loại cửa sổ 5 phút ng-window-v1 (Softmax 3 lớp)',
          en: 'ng-window-v1 5-Minute Window Classifier (3-Class Softmax)',
        },
        detail: {
          vi: 'Chuyển đổi 5 số đếm cửa sổ thành 5 đặc trưng chuẩn hóa và tính toán đóng góp biên dương giữa hai lớp dẫn đầu.',
          en: 'Extracts 5 normalized window features and computes top positive margin contributions between the leading two classes.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'hitl-governance',
        title: {
          vi: 'Cơ chế Human-in-the-Loop & Rào chắn mẫu nhỏ',
          en: 'Human-in-the-Loop & Small-Sample Guardrails',
        },
        detail: {
          vi: 'Chặn đề xuất khi dưới 5 đơn đã ký; máy chủ tự tính lại trước khi lưu snapshot đề xuất chính sách 15 phút để quản trị cửa hàng phê duyệt.',
          en: 'Locks proposals below 5 signed orders; server recomputes window scores before saving 15-minute policy proposals for merchant approval.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'model-registry',
        title: {
          vi: 'Huấn luyện từ quyết định con người & kho mô hình',
          en: 'Learning from Human Decisions & Model Registry',
        },
        detail: {
          vi: 'Mô hình rủi ro giao dịch học từ nhãn rà soát, khách từ chối, ngân hàng báo mất cắp; kiểm định theo thời gian, hiệu chuẩn nhiệt độ, chế độ shadow và phê duyệt hai người trước khi vận hành.',
          en: 'Transaction-risk model trained on review decisions, customer refusals and issuer lost/stolen answers; time-ordered validation, temperature calibration, shadow mode and two-person approval before promotion.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'out-of-time-eval',
        title: {
          vi: 'Kiểm định theo trục thời gian & Merchant mới',
          en: 'Out-of-Time & Unseen-Merchant Validation',
        },
        detail: {
          vi: 'Đo lường false alerts/1.000 đơn, tỷ lệ bỏ sót và so sánh với rule baseline trên dữ liệu thí điểm hợp pháp.',
          en: 'Measures false alerts per 1,000 orders, miss rate, and baseline rule deltas during structured merchant pilots.',
        },
        status: 'IN_DEVELOPMENT',
      },
      {
        id: 'gnn-copilot',
        title: {
          vi: 'Đồ thị GNN (GraphSAGE / CARE-GNN) & NoosCopilot',
          en: 'Graph Neural Networks (TRACE) & NoosCopilot',
        },
        detail: {
          vi: 'Kiến trúc song song lai phát hiện mạng lưới tài khoản trung gian đa tầng kèm trợ lý AI tóm tắt hồ sơ vụ việc có che PII.',
          en: 'Hybrid parallel GNN architecture for multi-hop mule network discovery plus PII-redacted investigation summarization.',
        },
        status: 'ROADMAP',
      },
    ],
    boundaries: [
      {
        vi: 'Các chỉ số kiểm thử (87,17% accuracy, Macro-F1 0,844) đo trên 600 cửa sổ dữ liệu tổng hợp — không phải tỷ lệ phát hiện gian lận ngân hàng thực.',
        en: 'Published metrics (87.17% accuracy, 0.844 Macro-F1) come from 600 synthetic test windows and do not represent live banking fraud catch rates.',
      },
      {
        vi: 'AI chỉ phân loại trạng thái cửa sổ hoạt động và gợi ý rà soát; tuyệt đối không tự kết luận cá nhân là tội phạm.',
        en: 'AI classifies window regimes and recommends human review; it never autonomously convicts an individual user.',
      },
    ],
    route: '/products/noosai',
  },
  {
    id: 'api',
    slug: 'api',
    name: 'NoosGuard API',
    tagline: {
      vi: 'Hạ tầng Tích hợp Doanh nghiệp',
      en: 'Enterprise Integration Infrastructure',
    },
    shortDescription: {
      vi: 'Hợp đồng REST API, luồng sự kiện bất đồng bộ, quản trị chính sách theo snapshot và kiến trúc webhook tích hợp vào hệ thống hiện hữu.',
      en: 'Structured REST contracts, idempotent event ingestion, immutable policy snapshots, and webhook architecture for existing enterprise stacks.',
    },
    fullDescription: {
      vi: 'NoosGuard API đóng vai trò cầu nối giữa ứng dụng web/mobile, nền tảng thương mại điện tử và tầng tin cậy NoosGuard mà không yêu cầu thay thế cổng thanh toán. Giao thức sandbox hiện định nghĩa hợp đồng 6 thao tác cốt lõi cùng kiểm soát trùng lặp HTTP 409, làm nền cho bộ REST API đa tenant và adapter PSP tiền thật.',
      en: 'NoosGuard API connects web/mobile apps, commerce backends, and enterprise risk workflows to the NoosGuard trust layer without replacing existing PSPs. The current sandbox specification defines a 6-operation REST contract with HTTP 409 idempotency guarantees, establishing the foundation for multi-tenant enterprise endpoints and live PSP adapters.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Khả dụng ở Sandbox: 6 thao tác, HTTP 409 idempotency, khóa API theo tenant (lưu hash), webhook ký HMAC; đang chạy cùng Amazoo. Adapter PSP tiền thật thuộc Lộ trình.',
      en: 'Available in sandbox: 6 operations, HTTP 409 idempotency, tenant-scoped API keys (stored hashed), HMAC-signed webhooks — running with Amazoo. Live-money PSP adapters are on the Roadmap.',
    },
    releaseStage: 'v1.0-sandbox · Live PSP Adapters Roadmap',
    intendedAudience: [
      { vi: 'Kỹ sư Backend & Kiến trúc hệ thống', en: 'Backend & Systems Engineers' },
      { vi: 'Đối tác Tích hợp & Cổng thanh toán', en: 'Integration Partners & PSPs' },
      { vi: 'Đội ngũ An ninh Ứng dụng', en: 'Application Security Teams' },
    ],
    capabilities: [
      {
        id: 'sandbox-contract',
        title: {
          vi: 'Hợp đồng Sandbox 6 thao tác & Chống trùng lặp HTTP 409',
          en: '6-Operation Contract & HTTP 409 Idempotency',
        },
        detail: {
          vi: 'Chuẩn hóa thao tác create, enroll, decide, unlink, policy, merchantDecision; trả HTTP 409 khi trùng requestId nhưng khác nội dung.',
          en: 'Standardizes create, enroll, decide, unlink, policy, and merchantDecision with strict HTTP 409 conflict checks on requestId mismatches.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'policy-snapshot',
        title: {
          vi: 'Gắn bản chụp chính sách bất biến theo đơn',
          en: 'Immutable Order-Level Policy Snapshots',
        },
        detail: {
          vi: 'Đơn đã tạo giữ nguyên chính sách tại thời điểm khởi tạo ngay cả khi quản trị thay đổi trạng thái chính sách 15 phút sau đó.',
          en: 'Orders preserve the policy state active at creation time even when administrators approve or revoke a 15-minute policy later.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'psp-webhooks',
        title: {
          vi: 'Adapter PSP tiền thật, Xác minh Webhook Raw-Body & Đối soát',
          en: 'Live PSP Adapters, Raw-Body Webhooks & Reconciliation',
        },
        detail: {
          vi: 'Bổ sung payment_attempt, provider_event, audit_event, xử lý sự kiện đến sai thứ tự và đối soát tài chính.',
          en: 'Adds payment_attempt, provider_event, audit_event schemas, out-of-order event handling, and settlement reconciliation.',
        },
        status: 'ROADMAP',
      },
    ],
    boundaries: [
      {
        vi: 'API sandbox không chuyển tiền thật; khóa bí mật chỉ hiển thị một lần và chỉ lưu dưới dạng hash.',
        en: 'The sandbox API moves no real money; secret keys are shown once and stored only as hashes.',
      },
      {
        vi: 'Không thay thế cổng thanh toán hoặc lõi Core Banking của doanh nghiệp.',
        en: 'Designed strictly as an adjunct intelligence and trust layer, never as a payment processor replacement.',
      },
    ],
    route: '/products/api',
  },
  {
    id: 'noosshield',
    slug: 'noosshield',
    name: 'NoosShield',
    tagline: {
      vi: 'Bảo vệ Trang Thanh toán Phía Trình duyệt',
      en: 'Client-Side Payment Page Security',
    },
    shortDescription: {
      vi: 'Kiến trúc giám sát toàn vẹn DOM/JavaScript 100% phiên thực, phát hiện mã độc đánh cắp thẻ (Magecart / e-Skimming) và kiểm kê script.',
      en: 'Browser telemetry that inventories payment-page scripts and alerts on injected or changed scripts, foreign form actions and CSP violations (Magecart / e-skimming).',
    },
    fullDescription: {
      vi: 'NoosShield được thiết kế để lấp khoảng trống phía trình duyệt nơi WAF và kiểm tra API máy chủ không thể quan sát hành vi mã JavaScript bên thứ ba. Hệ thống kết hợp cảm biến DOM MutationObserver, phân tích payload phía máy chủ dựa trên Cây Cú pháp Trừu tượng (AST/ML) và tự động hóa kiểm kê script theo định hướng các yêu cầu 6.4.3 và 11.6.1 của PCI DSS v4.0.1.',
      en: 'NoosShield targets the client-side blind spot where server WAFs cannot observe third-party JavaScript stealing card inputs in the DOM. The planned architecture combines zero-sampling MutationObserver telemetry, server-side AST/ML payload inspection, and script inventory workflows aligned with PCI DSS v4.0.1 requirements 6.4.3 and 11.6.1.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Khả dụng ở Sandbox: cảm biến MutationObserver, kiểm kê & cấp phép script, cảnh báo thay đổi hash và CSP report-only trên trang thẻ của Amazoo. Phân tích AST/ML thuộc Lộ trình; không phải chứng nhận PCI DSS.',
      en: 'Available in sandbox: MutationObserver sensor, script inventory & authorization, hash-change and CSP report-only alerts on Amazoo’s card page. AST/ML analysis is on the Roadmap; not a PCI DSS certification.',
    },
    releaseStage: 'v1.0-sandbox · AST/ML Analyzer Roadmap',
    intendedAudience: [
      { vi: 'Doanh nghiệp Thương mại Điện tử & Bán lẻ', en: 'E-Commerce & Retail Engineering' },
      { vi: 'Đội ngũ An ninh Ứng dụng & AppSec', en: 'Application Security Teams' },
      { vi: 'Quản trị Rủi ro Thanh toán Trực tuyến', en: 'Digital Payment Risk Teams' },
    ],
    capabilities: [
      {
        id: 'dom-sensor',
        title: {
          vi: 'Cảm biến Trình duyệt 100% Phiên (MutationObserver)',
          en: 'Zero-Sampling Browser Sensor (MutationObserver)',
        },
        detail: {
          vi: 'Theo dõi chèn thẻ script trái phép, form giả đè iframe và kênh xuất dữ liệu bất thường (fetch, XHR, WebSocket, sendBeacon).',
          en: 'Monitors unauthorized DOM script injections, overlay forms, and outbound exfiltration across fetch, XHR, WebSocket, and sendBeacon.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'ast-analyzer',
        title: {
          vi: 'Phân tích Payload Phía Máy chủ (AST / ML)',
          en: 'Server-Side Payload Analyzer (AST / ML)',
        },
        detail: {
          vi: 'Lưu trữ bản chụp script phục vụ pháp y số và rà quét mã làm rối đọc trường thanh toán.',
          en: 'Captures executed script payloads for forensic review and inspects obfuscated card-reading AST patterns.',
        },
        status: 'ROADMAP',
      },
      {
        id: 'pci-inventory',
        title: {
          vi: 'Kiểm kê & So khớp Hàm băm Script Trang Checkout',
          en: 'Checkout Script Inventory & Hash-Diff Alerts',
        },
        detail: {
          vi: 'Thiết kế hỗ trợ quy trình kiểm kê, giải trình nghiệp vụ và cảnh báo thay đổi header/script theo định hướng PCI DSS 6.4.3 & 11.6.1.',
          en: 'Designed to support script justification inventories and header/script diff alerts aligned with PCI DSS 6.4.3 & 11.6.1 workflows.',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'Telemetry ánh xạ theo tinh thần PCI DSS 6.4.3 & 11.6.1 — NoosShield không tuyên bố đã đạt chứng nhận PCI DSS. Cảm biến hiện theo dõi chèn script, iframe và form action; theo dõi kênh xuất dữ liệu (fetch/XHR/WebSocket) thuộc Lộ trình.',
        en: 'Telemetry mapped to the intent of PCI DSS 6.4.3 & 11.6.1 — NoosGuard makes no claim of PCI DSS certification. The sensor watches script, iframe and form-action changes; exfiltration-channel monitoring (fetch/XHR/WebSocket) is on the Roadmap.',
      },
    ],
    route: '/products/noosshield',
  },
  {
    id: 'noospulse',
    slug: 'noospulse',
    name: 'NoosPulse',
    tagline: {
      vi: 'Chống Dò Thẻ Tự động & Bảo vệ Vận tốc BIN',
      en: 'Card Testing & BIN Velocity Protection',
    },
    shortDescription: {
      vi: 'Lớp chắn tiền cấp phép phát hiện tấn công thử thẻ hàng loạt xoay vòng theo đầu số BIN, phân tích chuỗi hành vi bot và giảm chi phí phí từ chối.',
      en: 'Pre-authorization velocity guard that blocks devices cycling through cards and steps up bursts on a BIN range before the card reaches the PSP.',
    },
    fullDescription: {
      vi: 'Tấn công dò thẻ tự động (Loop Card Checker / Card Testing) né tránh bộ đếm theo từng số thẻ bằng cách xoay vòng hàng trăm thẻ trong cùng một dãy đầu số BIN qua proxy dân cư. NoosPulse đề xuất kiến trúc bộ đếm trượt trên Redis theo dãy BIN và phân bố mã lỗi kết hợp tín hiệu bot để kích hoạt thử thách động hoặc ngắt yêu cầu trước cổng thanh toán.',
      en: 'Automated card-testing loops bypass per-card velocity rules by rotating hundreds of PANs across a shared BIN range behind residential proxies. NoosPulse outlines a pre-authorization Redis sliding-window architecture tracking BIN velocity and decline-code skew alongside bot telemetry to challenge or drop abusive traffic before PSP fees incur.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Khả dụng ở Sandbox: cửa sổ trượt theo thiết bị và BIN trên PostgreSQL, chặn hoặc chuyển rà soát qua NoosID trước khi ủy quyền thẻ trên Amazoo. Redis quy mô lớn và chấm điểm bot thuộc Lộ trình.',
      en: 'Available in sandbox: device and BIN sliding windows on PostgreSQL that block or route to NoosID-backed review before card authorization on Amazoo. Redis at scale and bot scoring are on the Roadmap.',
    },
    releaseStage: 'v1.0-sandbox · Redis & Bot Scoring Roadmap',
    intendedAudience: [
      { vi: 'Cổng Thanh toán & Nền tảng Fintech', en: 'Payment Gateways & Fintech Platforms' },
      { vi: 'Đội ngũ Vận hành Chống Gian lận', en: 'Fraud Operations Teams' },
      { vi: 'Đơn vị Chấp nhận Thanh toán Lưu lượng Lớn', en: 'High-Volume Digital Merchants' },
    ],
    capabilities: [
      {
        id: 'bin-velocity',
        title: {
          vi: 'Cửa sổ trượt theo Thiết bị & Dãy BIN',
          en: 'Device & BIN Sliding-Window Velocity',
        },
        detail: {
          vi: 'Chặn khi một thiết bị thử nhiều thẻ khác nhau trong cửa sổ thiết bị; chuyển rà soát khi một BIN 6–8 chữ số tăng đột biến. Ngưỡng cấu hình theo tenant; phân bố mã lỗi nhà phát hành thuộc Lộ trình.',
          en: 'Blocks a device cycling through distinct cards within its window and routes bursts on a 6–8 digit BIN to review. Thresholds are configurable per tenant; issuer decline-code skew is on the Roadmap.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'device-velocity',
        title: {
          vi: 'Tốc độ thiết bị, danh sách chặn & Sandbox Lab',
          en: 'Device Velocity, Block Lists & Sandbox Lab',
        },
        detail: {
          vi: 'Chặn bot đặt hàng theo tốc độ thiết bị, danh sách chặn thẻ/thiết bị, và phòng thử nghiệm tấn công (card checker, skimmer, ATO) chạy qua API thật ở chế độ Test.',
          en: 'Device-velocity limits for checkout bots, card and device block lists, and an attack lab (card checker, skimmer, ATO) that runs through the real API in Test mode.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'bot-sequence',
        title: {
          vi: 'Chấm điểm Chuỗi & Tín hiệu Bot Tự động',
          en: 'Sequence Entropy & Automated Bot Scoring',
        },
        detail: {
          vi: 'Kết hợp tốc độ điền biểu mẫu, entropy email/dãy số và tương tác thiết bị để tách bot khỏi khách mua đông hợp lệ.',
          en: 'Evaluates form cadence, email/card sequence entropy, and interaction signals to separate automated testers from real rush traffic.',
        },
        status: 'ROADMAP',
      },
      {
        id: 'early-challenge',
        title: {
          vi: 'Thách thức Thích ứng & Ngắt Sớm Tiền Cấp phép',
          en: 'Adaptive Challenge & Pre-Authorization Early Drop',
        },
        detail: {
          vi: 'Yêu cầu xác thực bổ sung bằng khóa NoosID hoặc chặn trước khi đẩy lệnh qua mạng lưới thẻ.',
          en: 'Escalates suspicious traffic to cryptographic NoosID step-up or early drop prior to card-network authorization.',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'Chạy ở Sandbox — chưa có tuyên bố về tỷ lệ chặn trong môi trường thật trước khi có dữ liệu thí điểm chính thức.',
        en: 'Runs in sandbox — no live production interception rates are claimed before official pilot telemetry.',
      },
    ],
    route: '/products/noospulse',
  },
];

export function getProductById(id: ProductId): ProductSpec {
  const found = PRODUCT_CATALOG.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown product id: ${id}`);
  }
  return found;
}
