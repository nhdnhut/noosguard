import type { PagesMessages } from '../../../types/i18n';

export const pagesVi: PagesMessages = {
  platform: {
    meta: {
      title: 'Nền tảng — NoosGuard | Noosforge',
      description: 'NoosID, NoosAI, NoosGuard API, NoosShield và NoosPulse trên cùng một chuỗi giao dịch.',
    },
    eyebrow: 'NỀN TẢNG',
    title: 'Định danh, thanh toán và rủi ro trên một chuỗi bằng chứng.',
    description: 'Mỗi giao dịch mang cùng một hồ sơ từ chữ ký thiết bị tới điểm mô hình, lượt xét duyệt và khiếu nại, nên không ai phải ghép log giữa lúc có sự cố.',
    pillars: [
      {
        id: 'security',
        title: 'Ranh giới bảo mật',
        status: 'AVAILABLE',
        summary: 'Khóa trên thiết bị, số tiền trên server, quyết định trong nhật ký kiểm toán.',
        points: [
          'Khóa riêng không rời thiết bị; chữ ký gắn với đúng đơn hàng.',
          'Idempotency ngăn request gửi lại làm thay đổi giao dịch.',
          'Kiểm quyền trên mọi route, được test dạng ma trận.',
        ],
      },
      {
        id: 'identity',
        title: 'Định danh và thiết bị (NoosID)',
        status: 'AVAILABLE',
        summary: 'Khóa thiết bị không xuất được và passkey thay cho mã SMS.',
        points: [
          'Khóa ECDSA P-256 (extractable=false) ký từng giao dịch.',
          'App NoosID duyệt bằng passkey và thông báo đẩy.',
          'Mã khôi phục dùng một lần, không bao giờ dùng SMS OTP.',
        ],
      },
      {
        id: 'ai',
        title: 'Trí tuệ rủi ro (NoosAI)',
        status: 'AVAILABLE',
        summary: 'Mô hình riêng cho từng doanh nghiệp, giải thích từng giao dịch, học từ nhãn của chính họ.',
        points: [
          'Cây tăng cường gradient hoặc logistic, kèm các yếu tố phía sau mỗi điểm số.',
          'Chấm song song (shadow), giám sát độ lệch và duyệt hai người.',
          'Mạng lưới giao dịch tìm vòng thiết bị và thẻ dùng chung.',
        ],
      },
      {
        id: 'protection',
        title: 'Bảo vệ thanh toán (NoosShield & NoosPulse)',
        status: 'AVAILABLE',
        summary: 'Trang thanh toán và ô nhập thẻ được canh trước khi ủy quyền.',
        points: [
          'NoosShield: kiểm kê script, cảnh báo thay đổi và báo cáo CSP (theo tinh thần PCI DSS 6.4.3 / 11.6.1, không phải chứng nhận).',
          'NoosPulse: cửa sổ theo thiết bị và BIN chặn dò thẻ hoặc yêu cầu xác nhận.',
          'Playbook đã duyệt có thể xử lý lượt chặn; Sandbox Lab giả lập tấn công.',
        ],
      },
    ],
  },
  solutions: {
    meta: {
      title: 'Giải pháp — NoosGuard | Noosforge',
      description: 'Ngân hàng, nền tảng thanh toán, shop và đội bảo mật dùng NoosGuard thế nào.',
    },
    eyebrow: 'GIẢI PHÁP',
    title: 'Bắt đầu từ vấn đề tốn kém nhất của bạn.',
    description: 'Mỗi mô-đun chạy độc lập và bên cạnh cổng thanh toán hiện tại; thêm các mô-đun khác khi cần.',
    honestyNote: 'Không bịa câu chuyện khách hàng hay số liệu ROI: mọi năng lực dưới đây đang chạy, và các shop tham chiếu (Amazoo, cửa hàng merch thử nghiệm, một shop WooCommerce) là của chúng tôi.',
    sectors: [
      {
        id: 'financial',
        title: 'Ngân hàng và ví điện tử',
        challenges: [
          'SMS OTP bị đánh cắp qua proxy ngược và lừa đảo.',
          'Cơ quan quản lý yêu cầu toàn vẹn thiết bị và trách nhiệm con người với AI.',
        ],
        noosguardFit: [
          'NoosID gắn một khóa với một thiết bị và ký từng giao dịch; passkey thay cho SMS.',
          'NoosAI để con người làm chủ: giữ đơn, duyệt hai người, nhật ký kiểm toán xuất được.',
        ],
        modules: [
          'NoosID',
          'NoosAI',
          'NoosGuard API',
        ],
        regulatoryAlignment: 'Thiết kế có tính tới Thông tư 77/2025 và 53/2026 của NHNN; không phải phê duyệt của cơ quan quản lý.',
      },
      {
        id: 'fintech',
        title: 'Nền tảng thanh toán',
        challenges: [
          'Phân biệt đợt bán chạy với dò thẻ hay sự cố của cổng thanh toán.',
          'Chuyên viên mệt mỏi với điểm số không có lý do.',
        ],
        noosguardFit: [
          'NoosPulse chặn dò thẻ theo thiết bị và BIN trước khi ủy quyền.',
          'NoosAI hiện các yếu tố phía sau mỗi điểm số và mạng lưới quanh từng khách.',
        ],
        modules: [
          'NoosAI',
          'NoosGuard API',
          'NoosPulse',
        ],
        regulatoryAlignment: 'Webhook Stripe và PayPal được kiểm trên raw body; khiếu nại thành nhãn và vụ việc.',
      },
      {
        id: 'ecommerce',
        title: 'Shop online',
        challenges: [
          'JavaScript bị chèn đánh cắp số thẻ trong trình duyệt.',
          'Dò thẻ ở shop mới và phí khiếu nại theo sau.',
        ],
        noosguardFit: [
          'NoosShield kiểm kê script trên trang thanh toán và cảnh báo khi thay đổi.',
          'Đơn bị giữ chờ đội của bạn; plugin WooCommerce và trang host sẵn cho shop nhỏ.',
        ],
        modules: [
          'NoosID',
          'NoosShield',
          'NoosPulse',
        ],
        regulatoryAlignment: 'NoosShield theo tinh thần PCI DSS v4.0.1 mục 6.4.3 và 11.6.1; không phải chứng nhận.',
      },
      {
        id: 'secops',
        title: 'Đội bảo mật và xử lý gian lận',
        challenges: [
          'Khóa thiết bị, trạng thái đơn và rủi ro nằm rải rác ở nhiều công cụ.',
          'Không có hồ sơ vì sao một biện pháp kiểm soát được bật.',
        ],
        noosguardFit: [
          'Một dashboard với vụ việc, hồ sơ bằng chứng, mạng lưới và nhật ký kiểm toán.',
          'Vai trò tùy chỉnh, che PII và đăng nhập hai bước cho mọi thành viên.',
        ],
        modules: [
          'NoosAI',
          'NoosID',
          'NoosGuard API',
        ],
        regulatoryAlignment: 'Mọi thay đổi nằm trong nhật ký kiểm toán lọc được và xuất CSV được.',
      },
    ],
  },
  ecosystem: {
    meta: {
      title: 'Hệ sinh thái — NoosGuard | Noosforge',
      description: 'Ai kết nối với NoosGuard: doanh nghiệp lớn, shop nhỏ, cổng thanh toán và người mua.',
    },
    eyebrow: 'HỆ SINH THÁI',
    title: 'Shop, cổng thanh toán và người mua trên cùng một lớp tin cậy.',
    description: 'NoosGuard chạy bên cạnh mạng lưới thanh toán; không bao giờ thay thế chúng.',
    partnerInquiryCta: 'Liên hệ đội ngũ',
  },
  about: {
    meta: {
      title: 'Về Noosforge & NoosGuard',
      description:
        'Cấu trúc tổ chức Noosforge, nền tảng NoosGuard và triết lý phát triển Human Centered. AI Powered.',
    },
    eyebrow: 'TỔ CHỨC & TẦM NHÌN',
    title: 'Noosforge kiến tạo công nghệ. NoosGuard bảo vệ niềm tin số.',
    description:
      'Chúng tôi xây dựng NoosGuard với niềm tin rằng an ninh mạng và AI tài chính chỉ thực sự bền vững khi trao quyền rõ ràng cho con người kiểm chứng và chịu trách nhiệm.',
    hierarchyTitle: 'Cấu trúc Thương hiệu & Nền tảng',
    hierarchy: [
      {
        name: 'Noosforge',
        role: 'Phòng Nghiên cứu & Hệ sinh thái Công nghệ Chủ quản',
        description:
          'Chịu trách nhiệm nghiên cứu an ninh mật mã, thử nghiệm mô hình AI có giải thích và phát triển các nền tảng công nghệ lõi.',
      },
      {
        name: 'NoosGuard',
        role: 'Nền tảng Hạ tầng Niềm tin Giao dịch Trọng tâm',
        description:
          'Sản phẩm chủ lực của Noosforge hợp nhất định danh thiết bị, trí tuệ rủi ro và tích hợp doanh nghiệp.',
      },
      {
        name: 'Các Mô-đun Hệ sinh thái',
        role: 'NoosID · NoosAI · NoosGuard API · NoosShield · NoosPulse',
        description:
          'Từng cấu phần chuyên sâu kết nối trên cùng chuẩn ngữ cảnh giao dịch, triển khai linh hoạt theo từng giai đoạn.',
      },
    ],
    philosophyTitle: 'Human Centered. AI Powered.',
    philosophyBody:
      'Công nghệ không thay thế con người trong những quyết định mang tính trách nhiệm cao. AI tại NoosGuard đóng vai trò lọc nhiễu, tách biệt bối cảnh kỹ thuật với dấu hiệu bất thường và trình bày bằng chứng minh bạch để con người làm chủ quyết định cuối cùng.',
  },
  contact: {
    meta: {
      title: 'Liên hệ — NoosGuard',
      description: 'Liên hệ đội NoosGuard về tích hợp, thí điểm và bảo mật.',
    },
    eyebrow: 'LIÊN HỆ',
    title: 'Trao đổi với đội NoosGuard',
    description: 'Dùng form bên dưới; tin nhắn tới thẳng đội ngũ và bạn nhận mã tham chiếu ngay.',
    channels: [
      {
        title: 'Tích hợp và thí điểm',
        detail: 'Form bên dưới',
        note: 'Mô tả trang thanh toán và cổng thanh toán của bạn; chúng tôi trả lời qua email.',
      },
      {
        title: 'Báo cáo bảo mật',
        detail: 'Form bên dưới, mục “Bảo mật”',
        note: 'Cho biết bạn tìm thấy gì và cách tái hiện; xin đừng thử trên tài khoản của người khác.',
      },
      {
        title: 'Trạng thái dịch vụ',
        detail: '/status',
        note: 'Kiểm tra trực tiếp mọi địa chỉ công khai, mỗi năm phút.',
      },
    ],
  },
  architecture: {
    meta: {
      title: 'Kiến trúc Kỹ thuật — NoosGuard | Noosforge',
      description:
        'Ký mật mã, mô hình riêng từng doanh nghiệp và các lớp của NoosGuard, kèm giới hạn.',
    },
    eyebrow: 'KIẾN TRÚC KỸ THUẬT',
    title: 'Ranh giới mật mã rõ ràng và hệ thống nhiều lớp.',
    description:
      'NoosGuard được xây thế nào: mỗi lớp làm gì hôm nay và giới hạn của nó.',
    boundariesTitle: 'Từng lớp: cách hoạt động và giới hạn',
    todayLabel: 'Cách hoạt động',
    limitLabel: 'Giới hạn',
    boundaries: [
      {
        title: 'Định danh thiết bị (NoosID)',
        current: 'Khóa ECDSA P-256 (extractable=false) trong trình duyệt ký giao dịch chuẩn hóa; passkey (WebAuthn) trong app NoosID duyệt cho khách đã liên kết.',
        target: 'Khóa trình duyệt gắn với hồ sơ trình duyệt, không phải chip phần cứng; xóa dữ liệu trình duyệt thì phải liên kết lại.',
      },
      {
        title: 'Trí tuệ rủi ro (NoosAI)',
        current: 'Mô hình cây tăng cường gradient hoặc logistic riêng cho từng doanh nghiệp, giải thích từng giao dịch; shadow, duyệt hai người, giám sát độ lệch, mạng lưới giao dịch.',
        target: 'Doanh nghiệp chưa có nhãn thì quy tắc và chữ ký quyết định cho tới khi đủ dữ liệu huấn luyện.',
      },
      {
        title: 'Tích hợp & thanh toán',
        current: 'API /v1 với khóa test và live, webhook có chữ ký và xoay vòng khóa, connector Stripe và PayPal kiểm trên raw body, trang host sẵn, nhật ký kiểm toán cho mọi thay đổi.',
        target: 'NoosGuard không chuyển tiền; cổng thanh toán của bạn thu và quyết toán.',
      },
    ],
  },
  security: {
    meta: {
      title: 'An toàn & Nguyên tắc Niềm tin — NoosGuard',
      description:
        'Chín nguyên tắc bảo mật kiến trúc và cách NoosGuard thiết kế hướng tới tuân thủ các quy định ngành tài chính.',
    },
    eyebrow: 'AN TOÀN & QUẢN TRỊ RỦI RO',
    title: 'Minh bạch ranh giới bảo mật và định hướng tuân thủ.',
    description:
      'Chúng tôi tách biệt rõ giữa năng lực kỹ thuật đã triển khai, thiết kế định hướng quy định pháp lý và những chứng nhận chưa thực hiện.',
    alignmentTitle: 'Khung Quy định Tham chiếu trong Thiết kế Kiến trúc',
    alignments: [
      {
        framework: 'Thông tư 77/2025/TT-NHNN (Hiệu lực 01/03/2026)',
        scope: 'An toàn dịch vụ ngân hàng trực tuyến: kiểm soát thiết bị đầu cuối, chống debugger/root/hooking, PAD ISO 30107 L2.',
        phrasingNote: 'NoosID dùng khóa thiết bị và passkey có tính tới các yêu cầu này; chứng thực phần cứng cho app di động gốc không thuộc NoosGuard.',
      },
      {
        framework: 'Thông tư 53/2026/TT-NHNN (Hiệu lực 15/11/2026)',
        scope: 'Quản trị rủi ro hệ thống AI ngành ngân hàng: phân loại AI rủi ro cao, lưu vết giải trình và con người kiểm soát.',
        phrasingNote: 'NoosAI giữ sự giám sát của con người, theo dõi liên tục và dấu vết kiểm toán: giữ đơn, duyệt hai người, kiểm tra độ lệch, nhật ký xuất được.',
      },
      {
        framework: 'PCI DSS v4.0.1 (Mục 6.4.3 & 11.6.1)',
        scope: 'Kiểm kê, giải trình nghiệp vụ, xác thực toàn vẹn và cảnh báo chỉnh sửa trái phép script trang thanh toán.',
        phrasingNote: 'NoosShield kiểm kê script trang thanh toán và cảnh báo thay đổi theo các yêu cầu này, không tuyên bố đạt chứng nhận PCI DSS.',
      },
    ],
  },
  legal: {
    privacyTitle: 'Chính sách Quyền riêng tư & Tối giản Dữ liệu (NoosGuard / Noosforge)',
    privacyUpdated: 'Cập nhật tham chiếu: Tháng 11/2026',
    privacySections: [
      {
        heading: '1. Khóa nằm trên thiết bị',
        body: 'Khóa ký riêng và sinh trắc học mở khóa không bao giờ rời thiết bị của người mua. NoosGuard chỉ nhận khóa công khai và chữ ký.',
      },
      {
        heading: '2. NoosGuard lưu gì',
        body: 'Với mỗi giao dịch: doanh nghiệp, mã đơn, số tiền, mã khách, dấu vân tay khóa thiết bị, BIN và 4 số cuối của thẻ, quốc gia và thành phố người mua từ edge, và kết quả. Số thẻ đầy đủ không bao giờ được gửi tới NoosGuard.',
      },
      {
        heading: '3. Ai được xem',
        body: 'Chỉ doanh nghiệp đã gửi giao dịch, giới hạn theo vai trò; người không có quyền PII chỉ thấy khách đã che. Truy cập của nhân viên nền tảng được ghi nhật ký. Tin nhắn liên hệ từ website chỉ đội NoosGuard đọc.',
      },
    ],
    termsTitle: 'Điều khoản sử dụng — NoosGuard',
    termsUpdated: 'Cập nhật tham chiếu: Tháng 11/2026',
    termsSections: [
      {
        heading: '1. NoosGuard là gì',
        body: 'NoosGuard là phần mềm bảo mật và rủi ro. NoosGuard không giữ tiền, không phát hành thẻ, không quyết toán; cổng thanh toán của bạn làm việc đó.',
      },
      {
        heading: '2. Quyết định của bạn',
        body: 'NoosGuard gợi ý và áp dụng các quy tắc bạn đặt; bạn chịu trách nhiệm cho việc duyệt, hoàn tiền hay chặn giao dịch.',
      },
      {
        heading: '3. Test và live',
        body: 'Chế độ test dùng dữ liệu giả lập và lưu lượng Sandbox Lab; số liệu ở chế độ test không phải kết quả từ người mua thật.',
      },
    ],
  },
};
