import { ROUTES } from '../../../config/brand';
import type { HomeMessages } from '../../../types/i18n';

export const homeVi: HomeMessages = {
  meta: {
    title: 'NoosGuard — Kiến tạo niềm tin cho mọi giao dịch số | Noosforge',
    description:
      'NoosGuard hợp nhất định danh thiết bị mật mã (NoosID), trí tuệ quản trị rủi ro có giải thích (NoosAI) và hạ tầng tích hợp doanh nghiệp (NoosGuard API).',
  },
  hero: {
    eyebrow: 'NOOSFORGE · HẠ TẦNG NIỀM TIN SỐ',
    headline: 'Kiến tạo niềm tin cho mọi giao dịch số.',
    subheadline:
      'NoosGuard hợp nhất định danh thiết bị, bảo vệ giao dịch và trí tuệ quản trị rủi ro, giúp doanh nghiệp xây dựng môi trường giao dịch số an toàn và đáng tin cậy hơn.',
    primaryCta: 'Triển khai NoosGuard',
    secondaryCta: 'Khám phá Nền tảng',
    boundaryPill: 'Lớp bảo mật bổ trợ · Không thay thế cổng thanh toán hay lõi ngân hàng',
    trustPoints: [
      {
        label: 'ĐỊNH DANH MẬT MÃ',
        value: 'ECDSA P-256 · 10-Field Sign',
        detail: 'Khóa bất đối xứng cục bộ (extractable=false trong Sandbox); lộ trình StrongBox & App Attest.',
      },
      {
        label: 'TRÍ TUỆ RỦI RO',
        value: 'ng-window-v1 · 3-Class Softmax',
        detail: 'Tách biệt Normal / Review / Technical kèm đóng góp đặc trưng và khóa đề xuất khi < 5 đơn ký.',
      },
      {
        label: 'KIỂM SOÁT CON NGƯỜI',
        value: 'Human-in-the-Loop · TT 53/2026',
        detail: 'Thiết kế hướng tới sự giám sát và quyết định có trách nhiệm giải trình của con người.',
      },
    ],
    diagram: {
      title: 'Cấu trúc Mạng lưới Niềm tin NoosGuard',
      subtitle: 'Chọn từng nút để xem vai trò kỹ thuật và ranh giới sẵn sàng thực tế.',
      centralLabel: 'Tầng Niềm tin NoosGuard',
      centralSub: 'Identity · AI · Policy Boundary',
      hint: 'Nhấn vào từng nút thành phần để kiểm tra hợp đồng & trạng thái',
      nodes: [
        {
          id: 'devices',
          label: 'Thiết bị & Khóa NoosID',
          role: 'Client Cryptographic Anchor',
          status: 'AVAILABLE',
          summary: 'Tạo cặp khóa P-256 cục bộ, ký xác nhận cả lệnh approve và deny theo thông điệp chuẩn hóa.',
          boundary: 'Khả dụng ở cấp khóa trình duyệt Sandbox; chứng thực phần cứng gốc thuộc Lộ trình.',
        },
        {
          id: 'enterprise-app',
          label: 'Ứng dụng Doanh nghiệp',
          role: 'Web / Mobile / E-commerce',
          status: 'AVAILABLE',
          summary: 'Tích hợp xác minh đơn hàng và ngữ cảnh rủi ro qua NoosGuard API mà không viết lại lõi thanh toán — đang chạy sandbox cùng cửa hàng tham chiếu Amazoo.',
          boundary: 'Hợp đồng REST sandbox với idempotency HTTP 409 và webhook ký HMAC; adapter PSP tiền thật thuộc Lộ trình.',
        },
        {
          id: 'protection',
          label: 'NoosShield & NoosPulse',
          role: 'Checkout & Velocity Guard',
          status: 'AVAILABLE',
          summary: 'Kiểm kê script và cảnh báo can thiệp trang thanh toán (NoosShield) cùng chốt chặn vận tốc thiết bị/BIN chống dò thẻ (NoosPulse).',
          boundary: 'Sandbox trên trang thẻ của Amazoo; không phải chứng nhận PCI DSS. Mở rộng Redis và chấm điểm bot thuộc Lộ trình.',
        },
        {
          id: 'fraudops',
          label: 'NoosAI & FraudOps',
          role: 'Explainable Window Triage',
          status: 'AVAILABLE',
          summary: 'Phân loại cửa sổ 5 phút thành Normal, Review hoặc Technical để người trực xem bằng chứng và đề xuất.',
          boundary: 'ng-window-v1 chạy đồng nhất trên tập tổng hợp kiểm định; GNN & Copilot thuộc Lộ trình.',
        },
        {
          id: 'psp',
          label: 'PSP & Hệ thống Ngân hàng',
          role: 'External Settlement Infrastructure',
          status: 'ROADMAP',
          summary: 'Tầng thực thi thanh toán hiện hữu của doanh nghiệp được NoosGuard bảo vệ và bổ trợ ngữ cảnh.',
          boundary: 'NoosGuard không thay thế PSP; adapter tiền thật + đối soát webhook nằm trong lộ trình thí điểm.',
        },
      ],
    },
  },
  problem: {
    eyebrow: 'BÀI TOÁN VẬN HÀNH THỰC TẾ',
    title: 'Giao dịch số cần nhiều hơn những công cụ bảo mật rời rạc.',
    description:
      'Doanh nghiệp thường vận hành hàng loạt lớp kiểm tra tách rời giữa xác thực, nhận diện thiết bị, cổng thanh toán và phát hiện gian lận. Sự phân mảnh ngữ cảnh khiến đội trực dễ phán đoán sai khi tỷ lệ từ chối tăng đột biến.',
    toggleLabel: 'Chế độ so sánh kiến trúc',
    fragmentedLabel: 'Phân mảnh hiện tại',
    unifiedLabel: 'Hợp nhất qua NoosGuard',
    fragmentedSummary:
      'Tín hiệu thiết bị, lỗi cổng PSP và cảnh báo gian lận nằm ở các màn hình riêng biệt — người trực mất thời gian đối chiếu thủ công giữa lúc lưu lượng đang tăng vọt.',
    unifiedSummary:
      'NoosGuard nối chuỗi bằng chứng từ chữ ký khóa thiết bị tới cửa sổ hoạt động 5 phút, trình bày rõ lý do để người trực và quản trị phối hợp chính xác.',
    siloTools: [
      'Xác thực phiên & SMS OTP',
      'Nhận diện thiết bị tĩnh',
      'Cổng thanh toán & PSP',
      'Bộ luật chống gian lận',
      'Giám sát hạ tầng (APM)',
      'Xử lý sự cố thủ công',
    ],
    situationsTitle: 'Ba tình huống bắt buộc phải tách bạch khi đơn từ chối tăng vọt',
    situations: [
      {
        key: 'normal',
        title: 'Hoạt động Bình thường (Normal Activity)',
        description:
          'Lưu lượng truy cập và số lượt đặt hàng tăng mạnh từ nhu cầu mua sắm hợp lệ (mở bán, khuyến mãi) trên tập thiết bị phân tán tự nhiên.',
        riskIfConfused: 'Chặn nhầm làm sụt doanh thu và gây gián đoạn trải nghiệm khách hàng thật.',
      },
      {
        key: 'review',
        title: 'Hoạt động Bất thường (Suspicious Activity)',
        description:
          'Xuất hiện cụm từ chối tập trung trên ít thiết bị lặp lại hoặc lan sang nhiều điểm checkout, có dấu hiệu lạm dụng tự động hoặc thử thẻ.',
        riskIfConfused: 'Bỏ lọt để kẻ tấn công dò thẻ, chiếm đoạt tài khoản hoặc rút tiền qua tài khoản trung gian.',
      },
      {
        key: 'technical',
        title: 'Sự cố Kỹ thuật (Technical Incident)',
        description:
          'Giao dịch thất bại hàng loạt do nghẽn kết nối, lỗi cấu hình hoặc gián đoạn từ phía cổng thanh toán hay đối tác hạ tầng.',
        riskIfConfused: 'Kích hoạt nhầm chính sách khóa tài khoản hoặc rà soát thủ công khi đáng lẽ cần xử lý hạ tầng.',
      },
    ],
  },
  approach: {
    eyebrow: 'CÁCH TIẾP CẬN CỦA NOOSGUARD',
    title: 'Một tầng niềm tin. Đa dạng năng lực bảo vệ.',
    description:
      'Bốn năng lực liên kết chặt chẽ trên cùng chuỗi ngữ cảnh giao dịch — phân tách rõ những gì đã chạy thực nghiệm và những mô-đun đang trên lộ trình phát triển.',
    cards: [
      {
        id: 'noosid',
        name: 'NoosID — Định danh Thiết bị & Ký Giao dịch',
        valueProp: 'Gắn chặt tài khoản số với khóa mật mã cục bộ để xác nhận ý chí từng đơn hàng.',
        capabilities: [
          'Cặp khóa ECDSA P-256 (extractable=false) trong IndexedDB',
          'Ký thông điệp chuẩn hóa 10 trường cho cả duyệt & từ chối',
          'Chính sách 1 khóa công khai hoạt động / tài khoản sandbox',
          'Lộ trình StrongBox, Apple App Attest & FIDO2/SPC',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Chi tiết NoosID',
        to: ROUTES.productNoosId,
      },
      {
        id: 'noosai',
        name: 'NoosAI — Trí tuệ Rủi ro Có Giải thích',
        valueProp: 'Chuyển hóa tín hiệu cửa sổ 5 phút thành phân loại kèm lý do minh bạch cho đội ngũ FraudOps.',
        capabilities: [
          'Mô hình ng-window-v1 Softmax 3 lớp (T = 1,25)',
          'Trích xuất đặc trưng đóng góp biên giữa 2 lớp dẫn đầu',
          'Khóa đề xuất khi dưới 5 đơn đã ký (chống mẫu nhỏ)',
          'Lộ trình đồ thị GNN (TRACE) & trợ lý NoosCopilot',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Chi tiết NoosAI',
        to: ROUTES.productNoosAi,
      },
      {
        id: 'api',
        name: 'NoosGuard API — Tích hợp Doanh nghiệp',
        valueProp: 'Kết nối ứng dụng hiện có vào tầng xác minh chữ ký, chính sách snapshot và rủi ro.',
        capabilities: [
          'Hợp đồng REST sandbox 6 thao tác chuẩn hóa',
          'Kiểm soát trùng lặp requestId & xung đột HTTP 409',
          'Bản chụp chính sách bất biến theo từng đơn hàng',
          'Khóa API theo tenant và webhook merchant ký HMAC',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Chi tiết API',
        to: ROUTES.productApi,
      },
      {
        id: 'protection',
        name: 'NoosShield & NoosPulse — Bảo vệ Giao dịch',
        valueProp: 'Bảo vệ sandbox cho trang thanh toán và form thẻ: can thiệp script và dò thẻ tự động bị phát hiện trước khi ủy quyền.',
        capabilities: [
          'NoosShield: cảm biến MutationObserver trên trang thẻ',
          'NoosShield: kiểm kê, cấp phép script và cảnh báo đổi hash (theo tinh thần PCI DSS 6.4.3 / 11.6.1)',
          'NoosPulse: cửa sổ trượt theo thiết bị & BIN trên PostgreSQL',
          'NoosPulse: chặn thiết bị dò thẻ, chuyển đột biến BIN sang rà soát của con người',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Chi tiết NoosShield',
        to: ROUTES.productNoosShield,
      },
    ],
  },
  deployment: {
    eyebrow: 'TRIỂN KHAI DOANH NGHIỆP',
    title: 'Thiết kế để tích hợp vào chính hệ thống doanh nghiệp đang vận hành.',
    description:
      'Doanh nghiệp không cần xây lại cổng thanh toán hay lõi ngân hàng để tiếp cận NoosGuard. Lớp niềm tin NoosGuard gắn kết trực tiếp phía trước và song hành cùng hạ tầng hiện hữu.',
    nonReplacementNote:
      'Cam kết kiến trúc: NoosGuard bổ trợ cho PSP, ngân hàng và hệ thống thương mại — không thay thế cổng thanh toán.',
    flowSteps: [
      {
        layer: 'Người dùng / Khách hàng số',
        detail: 'Khởi tạo thao tác đặt đơn và xác nhận bằng khóa thiết bị NoosID.',
      },
      {
        layer: 'Ứng dụng Doanh nghiệp / TMĐT',
        detail: 'Trang web, ứng dụng di động hoặc hệ thống đặt hàng gửi ngữ cảnh giao dịch.',
      },
      {
        layer: 'Tầng Tích hợp NoosGuard',
        detail: 'NoosGuard API kiểm tra idempotency, đối chiếu khóa công khai và chính sách.',
      },
      {
        layer: 'Xác minh Danh tính + Trí tuệ Rủi ro + Bảo vệ',
        detail: 'NoosID, NoosAI và các mô-đun bảo vệ phân tích cửa sổ và tín hiệu toàn vẹn.',
      },
      {
        layer: 'Vận hành Doanh nghiệp / FraudOps',
        detail: 'Người trực đọc bằng chứng, quản trị cửa hàng duyệt áp dụng chính sách 15 phút.',
      },
      {
        layer: 'PSP / Hạ tầng Ngân hàng Hiện hữu',
        detail: 'Cổng thanh toán và hệ thống ngân hàng xử lý hạch toán theo quy trình hiện tại.',
      },
    ],
    integrationTargetsLabel: 'Điểm kết nối hỗ trợ trong kiến trúc:',
    integrationTargets: [
      'Ứng dụng Web',
      'Ứng dụng Di động',
      'API Doanh nghiệp',
      'Cổng thanh toán hiện hữu',
      'Hệ thống giám sát an ninh',
      'Quy trình vận hành nội bộ',
    ],
    stagesTitle: 'Quy trình 5 giai đoạn tiếp nhận và triển khai có kiểm soát',
    stages: [
      {
        step: '01',
        title: 'Đánh giá Kiến trúc (Assessment)',
        description:
          'Khảo sát hạ tầng hiện tại, mô hình mối đe dọa, luồng thanh toán và yêu cầu vận hành của đội ngũ.',
        requirements: 'Sơ đồ luồng checkout/xác thực hiện hữu, phân loại vai trò vận hành và ngưỡng rủi ro.',
        outputs: 'Báo cáo ranh giới tích hợp và lựa chọn mô-đun NoosGuard phù hợp.',
        modules: ['NoosGuard Enterprise', 'NoosID', 'NoosAI'],
      },
      {
        step: '02',
        title: 'Thiết kế Tích hợp (Integration Design)',
        description:
          'Xác định các mô-đun liên quan, luồng dữ liệu tối giản, cơ chế xác thực và ranh giới triển khai.',
        requirements: 'Định nghĩa schema ngữ cảnh đơn hàng, cơ chế idempotency và quyền phê duyệt chính sách.',
        outputs: 'Đặc tả hợp đồng API, chính sách snapshot và ma trận phân quyền RBAC.',
        modules: ['NoosGuard API', 'NoosID'],
      },
      {
        step: '03',
        title: 'Tích hợp Kỹ thuật (Technical Integration)',
        description:
          'Kết nối API, dịch vụ định danh khóa thiết bị, luồng sự kiện cửa sổ và các hệ thống doanh nghiệp.',
        requirements: 'Triển khai SDK ký số phía client (sandbox/chuẩn hóa) và endpoint nhận sự kiện máy chủ.',
        outputs: 'Môi trường tích hợp thử nghiệm hoàn chỉnh luồng ký đơn & đọc cửa sổ AI.',
        modules: ['NoosGuard API', 'NoosID', 'NoosAI'],
      },
      {
        step: '04',
        title: 'Kiểm định & Thử nghiệm (Validation & Testing)',
        description:
          'Xác minh thao tác mật mã, độ tin cậy tích hợp, hành vi mô hình rủi ro và kiểm soát bảo mật.',
        requirements: 'Kiểm thử sai chữ ký, hết hạn đơn 5 phút, trùng requestId HTTP 409 và hiệu chuẩn mô hình.',
        outputs: 'Biên bản kiểm định ranh giới kỹ thuật và chỉ số baseline trước thí điểm.',
        modules: ['NoosID', 'NoosAI', 'NoosGuard API'],
      },
      {
        step: '05',
        title: 'Vận hành & Giám sát (Deployment & Monitoring)',
        description:
          'Triển khai theo từng bước với kiểm soát truy cập chặt chẽ, nhật ký kiểm toán và cải tiến liên tục.',
        requirements: 'Tách bạch vai trò phê duyệt con người, theo dõi cảnh báo sai và kế hoạch phản ứng sự cố.',
        outputs: 'Quy trình FraudOps ổn định có lưu vết phục vụ kiểm toán định kỳ.',
        modules: ['NoosAI', 'NoosShield (Roadmap)', 'NoosPulse (Roadmap)'],
      },
    ],
    cta: 'Bắt đầu Triển khai Doanh nghiệp',
  },
  aiSection: {
    eyebrow: 'NOOSGUARD AI · TRÍ TUỆ CÓ GIẢI THÍCH',
    title: 'Từ tín hiệu bảo mật tới quyết định có giải thích.',
    description:
      'AI không chỉ sinh ra một con số điểm rủi ro khó hiểu. NoosAI giúp đội ngũ vận hành thấy rõ chuyện gì đang xảy ra trong cửa sổ 5 phút, vì sao mô hình phân loại như vậy và hành động nào nên cân nhắc.',
    centralMessage:
      'AI không tự động kết tội cá nhân; AI tổng hợp bằng chứng để người trực đưa ra quyết định kịp thời và có căn cứ.',
    accountabilityStatement: 'AI hỗ trợ quyết định. Con người giữ quyền kiểm soát và trách nhiệm giải trình.',
    illustrativeBadge: 'Dữ liệu minh họa · Kiểm thử tương tác ng-window-v1',
    inspector: {
      presetsLabel: 'Chọn kịch bản cửa sổ 5 phút minh họa',
      presets: [
        {
          id: 'flash_sale_normal',
          label: 'Mở bán đông khách',
          caption: 'Lưu lượng tăng cao trên nhiều thiết bị khác nhau, tỷ lệ từ chối thấp.',
        },
        {
          id: 'decline_cluster_review',
          label: 'Cụm từ chối liên cửa hàng',
          caption: 'Kịch bản mẫu 32 yêu cầu / 12 từ chối / 1 lỗi cổng trên 3 thiết bị & 3 điểm checkout.',
        },
        {
          id: 'gateway_outage_technical',
          label: 'Sự cố cổng thanh toán',
          caption: 'Tỷ lệ lỗi cổng tăng vọt dù lưu lượng trải đều trên nhiều thiết bị bình thường.',
        },
        {
          id: 'small_sample_guard',
          label: 'Rào chắn mẫu nhỏ (< 5 đơn)',
          caption: 'Kiểm chứng cơ chế khóa đề xuất chính sách khi chưa đủ 5 đơn đã ký.',
        },
      ],
      controlsTitle: 'Tham số đầu vào cửa sổ trượt 5 phút',
      fields: {
        requests: 'Tổng yêu cầu',
        rejected: 'Lượt bị từ chối',
        gatewayErrors: 'Lỗi cổng thanh toán',
        distinctDevices: 'Thiết bị khác nhau',
        checkoutEndpoints: 'Số điểm checkout',
        signedOrders: 'Đơn đã ký xác nhận',
      },
      outputTitle: 'Kết quả Suy luận & Bằng chứng Giải thích',
      modelVersionTag: 'Mô hình ng-window-v1 · Nhiệt độ hiệu chỉnh T = 1,25',
      emptyWarning:
        'Cửa sổ trống (0 yêu cầu): hệ thống không đưa ra kết luận phân loại khi chưa có dữ liệu quan sát.',
      smallSampleLock:
        'Gắn nhãn MẪU NHỎ (< 5 đơn đã ký): nút gửi đề xuất chính sách tự động bị khóa nhằm tránh khuyến nghị thiếu căn cứ thống kê.',
      probabilitiesLabel: 'Phân phối xác suất 3 lớp (Softmax đã hiệu chỉnh)',
      topSignalsLabel: 'Đặc trưng đóng góp dương vào khoảng cách giữa 2 lớp dẫn đầu',
      policyActionTitle: 'Trạng thái Vòng Đề xuất Chính sách 15 phút',
      policyActionEligible:
        'Đủ điều kiện gửi đề xuất sang Quản trị cửa hàng: lưu snapshot số đếm và chờ phê duyệt thủ công.',
      policyActionBlocked:
        'Chưa kích hoạt đề xuất chính sách (chỉ đề xuất khi phân loại là Cần rà soát và có >= 5 đơn đã ký).',
      datasetBoundaryNote:
        'Lưu ý minh bạch: Tham số ng-window-v1 trong trình mô phỏng này phản ánh hành vi 3 lớp của mô hình thử nghiệm trên tập dữ liệu tổng hợp, không phải tỷ lệ gian lận ngân hàng thực tế.',
    },
    hitlTitle: 'Quy trình Human-in-the-Loop (Định hướng tương thích Thông tư 53/2026/TT-NHNN)',
    hitlSteps: [
      {
        step: '01',
        title: 'AI phân tích hoạt động',
        actor: 'NoosAI (ng-window-v1)',
        detail: 'Tổng hợp 5 đặc trưng từ cửa sổ 5 phút và tính xác suất 3 lớp.',
      },
      {
        step: '02',
        title: 'AI trình bày bằng chứng & giải thích',
        actor: 'Bản đồ Bằng chứng',
        detail: 'Hiển thị đóng góp đặc trưng và giữ nguyên số liệu nguồn để kiểm tra chéo.',
      },
      {
        step: '03',
        title: 'FraudOps rà soát tình huống',
        actor: 'Người trực Fintech',
        detail: 'Đối chiếu dấu hiệu mở bán, cụm bất thường hoặc sự cố cổng; chỉ gửi đề xuất khi đủ ngưỡng.',
      },
      {
        step: '04',
        title: 'Nhân sự có thẩm quyền quyết định',
        actor: 'Quản trị Cửa hàng / Tổ chức',
        detail: 'Tự chủ phê duyệt chính sách rà soát 15 phút hoặc từ chối giữ nguyên luồng mặc định.',
      },
      {
        step: '05',
        title: 'Áp dụng chính sách & Lưu vết',
        actor: 'Policy Snapshot & Audit',
        detail: 'Gắn bản chụp chính sách vào đơn tạo mới mà không làm thay đổi các đơn cũ trước đó.',
      },
    ],
  },
  productsSection: {
    eyebrow: 'HỆ SINH THÁI SẢN PHẨM NOOSGUARD',
    title: 'Hệ sinh thái kết nối cho niềm tin giao dịch số.',
    description:
      'Mỗi mô-đun giữ một trách nhiệm kỹ thuật rõ ràng và hiển thị trung thực trạng thái phát triển hiện tại.',
    audienceLabel: 'Đối tượng phục vụ',
    learnMore: 'Tìm hiểu thêm',
  },
  whoWeServe: {
    eyebrow: 'ĐỐI TƯỢNG PHỤC VỤ',
    title: 'Thiết kế cho các hạ tầng giao dịch đòi hỏi độ tin cậy cao.',
    description:
      'Từ ngân hàng số, nền tảng thanh toán đến thương mại điện tử — kiến trúc mô-đun thích ứng theo mức độ trưởng thành hạ tầng của từng tổ chức.',
    industries: [
      {
        id: 'financial',
        title: 'Tổ chức Tài chính & Ngân hàng',
        summary: 'Tăng cường định danh thiết bị mật mã, xác thực giao dịch và quản trị rủi ro AI theo khung giám sát con người.',
        focusAreas: [
          'Liên kết khóa thiết bị (NoosID) thay dần phụ thuộc SMS OTP',
          'Kiến trúc sẵn sàng cho yêu cầu lưu vết & kiểm soát AI (TT 53/2026)',
          'Lộ trình chứng thực phần cứng gốc theo định hướng TT 77/2025',
        ],
        relevantModules: ['NoosID', 'NoosAI', 'NoosGuard API'],
      },
      {
        id: 'fintech',
        title: 'Fintech & Nền tảng Thanh toán',
        summary: 'Cung cấp không gian điều phối rủi ro giúp phân tách nhanh lưu lượng tăng tự nhiên, cụm bất thường và lỗi kỹ thuật.',
        focusAreas: [
          'Giảm báo động giả bằng phân loại cửa sổ 5 phút có giải thích',
          'Chính sách snapshot 15 phút linh hoạt không gây gián đoạn diện rộng',
          'Lộ trình bảo vệ vận tốc BIN trước cổng thanh toán (NoosPulse)',
        ],
        relevantModules: ['NoosAI', 'NoosGuard API', 'NoosPulse'],
      },
      {
        id: 'ecommerce',
        title: 'Thương mại Điện tử',
        summary: 'Bảo vệ quy trình xác nhận đơn hàng của người mua và bảo vệ tính toàn vẹn trang thanh toán trước mã độc skimming.',
        focusAreas: [
          'Ký xác nhận đơn hàng chống giả mạo thao tác duyệt/hủy đơn',
          'Áp dụng bước cửa hàng rà soát có thời hạn khi phát hiện cụm bất thường',
          'Lộ trình giám sát script & DOM phía trình duyệt (NoosShield)',
        ],
        relevantModules: ['NoosID', 'NoosShield', 'NoosPulse'],
      },
      {
        id: 'digital',
        title: 'Doanh nghiệp & Nền tảng Số',
        summary: 'Bảo vệ danh tính trực tuyến, quản lý thu hồi khóa thiết bị tức thời và chuẩn hóa quy trình phê duyệt nhạy cảm.',
        focusAreas: [
          'Đăng ký và thu hồi khóa trình duyệt không trích xuất',
          'Ngăn chặn thiết bị lạ hoặc khóa không khớp ký thay giao dịch',
          'Tích hợp từng phần qua hợp đồng API rõ ranh giới dữ liệu',
        ],
        relevantModules: ['NoosID', 'NoosGuard API', 'NoosAI'],
      },
    ],
  },
  ecosystem: {
    eyebrow: 'HỆ SINH THÁI & ĐỐI TÁC',
    title: 'Xây dựng hệ sinh thái niềm tin số liên kết mở.',
    description:
      'NoosGuard được thiết kế để kết nối đa dạng tổ chức từ điểm bán thương mại điện tử, cổng thanh toán tới ngân hàng và đối tác công nghệ.',
    amazooCard: {
      name: 'Amazoo',
      badge: 'Điểm bán Tham chiếu Hệ sinh thái · Môi trường Sandbox',
      role: 'Connected Ecosystem Reference Merchant',
      description:
        'Amazoo là đơn vị thương mại điện tử tham chiếu gắn kết với NoosGuard trong phòng thí nghiệm thực nghiệm Noosforge để kiểm chứng vòng khép kín: người mua ký đơn -> người trực đọc Bản đồ AI -> quản trị Amazoo phê duyệt chính sách rà soát 15 phút.',
      scopeBoundary:
        'Phạm vi mốc hiện tại: Giao diện cửa hàng, giỏ hàng và thanh toán của Amazoo không thuộc website doanh nghiệp này; không có xử lý thanh toán tiền thật tại đây.',
    },
    taxonomyTitle: 'Cấu trúc Mở rộng Đối tác Hệ sinh thái',
    taxonomy: [
      {
        type: 'Đơn vị Chấp nhận Thanh toán (Merchants)',
        description: 'Tích hợp luồng xác nhận đơn NoosID và chính sách rà soát theo cửa sổ hoạt động.',
        readiness: 'Sandbox tham chiếu (Amazoo)',
      },
      {
        type: 'Cổng Thanh toán (PSPs)',
        description: 'Tiếp nhận adapter xác minh webhook raw-body, đối soát trạng thái và lá chắn NoosPulse.',
        readiness: 'Đặc tả Đang phát triển / Lộ trình',
      },
      {
        type: 'Tổ chức Tài chính & Ngân hàng',
        description: 'Triển khai chứng thực khóa phần cứng, kiểm toán AI và cô lập đa tenant.',
        readiness: 'Lộ trình Chuẩn Doanh nghiệp',
      },
      {
        type: 'Đối tác Công nghệ & Tích hợp',
        description: 'Kết nối tín hiệu bảo mật đầu cuối, RASP di động và hạ tầng giám sát SOC.',
        readiness: 'Mở hợp tác Kiến trúc',
      },
    ],
  },
  securityPrinciples: {
    eyebrow: 'KIẾN TRÚC AN TOÀN & NGUYÊN TẮC NIỀM TIN',
    title: 'Bảo mật là một quyết định kiến trúc ngay từ dòng thiết kế đầu tiên.',
    description:
      'Chín nguyên tắc bất biến dẫn dắt mọi lớp kỹ thuật trong hệ sinh thái Noosforge và nền tảng NoosGuard.',
    principles: [
      {
        title: 'Định danh Mật mã (Cryptographic Identity)',
        detail: 'Ưu tiên khóa bất đối xứng cục bộ thay thế chuỗi định danh phần mềm dễ bị sao chép.',
      },
      {
        title: 'Ủy quyền Giao dịch An toàn',
        detail: 'Thông điệp ký chuẩn hóa bao phủ tên điểm bán, mã đơn, số tiền, nonce và quyết định.',
      },
      {
        title: 'Tối giản Dữ liệu (Data Minimization)',
        detail: 'Khóa riêng và sinh trắc học không rời thiết bị; đường dẫn không rò rỉ thông tin chủ sở hữu.',
      },
      {
        title: 'Đặc quyền Tối thiểu (Least-Privilege)',
        detail: 'Phân tách rõ vai trò quản trị nền tảng, doanh nghiệp, FraudOps, kỹ sư và kiểm toán viên.',
      },
      {
        title: 'AI Có Giải thích (Explainable AI)',
        detail: 'Công khai phân phối xác suất, đặc trưng đóng góp và rào chắn mẫu nhỏ thay vì hộp đen.',
      },
      {
        title: 'Giám sát Con người (Human Oversight)',
        detail: 'Mọi chính sách ảnh hưởng đến luồng khách hàng đều cần quyết định phê duyệt của con người.',
      },
      {
        title: 'Khả năng Kiểm toán (Auditability)',
        detail: 'Đề xuất chính sách lưu kèm bản chụp số đếm nguồn, phiên bản mô hình và dấu thời gian.',
      },
      {
        title: 'Ranh giới Tích hợp Rõ ràng',
        detail: 'NoosGuard không phơi bày bí mật sản xuất ra trình duyệt và tách biệt môi trường Sandbox.',
      },
      {
        title: 'Kiến trúc Tôn trọng Quyền riêng tư',
        detail: 'Thiết kế hướng tới bảo vệ dữ liệu nhạy cảm và che PII trước mọi tác nhân trợ lý AI mở rộng.',
      },
    ],
    regulatoryNoteTitle: 'Định hướng Tuân thủ & Tính Minh bạch Pháp lý',
    regulatoryNote:
      'NoosGuard được thiết kế với định hướng tương thích các yêu cầu của Thông tư 77/2025/TT-NHNN (an toàn thiết bị đầu cuối), Thông tư 53/2026/TT-NHNN (quản trị rủi ro AI có con người kiểm soát) và chuẩn PCI DSS v4.0.1 (mục 6.4.3 & 11.6.1). Tài liệu này không tuyên bố NoosGuard đã được cơ quan quản lý phê duyệt hay cấp chứng nhận chính thức.',
    architectureLink: 'Xem Đặc tả Kiến trúc',
    securityLink: 'Xem Nguyên tắc Bảo mật',
  },
  finalCta: {
    title: 'Xây dựng môi trường giao dịch số đáng tin cậy hơn.',
    description:
      'Kết nối hạ tầng doanh nghiệp với nền tảng bảo mật được kiến tạo xoay quanh định danh mật mã, trí tuệ giải thích và vận hành rủi ro lấy con người làm trung tâm.',
    primaryCta: 'Triển khai NoosGuard',
    secondaryCta: 'Liên hệ Noosforge',
  },
};
