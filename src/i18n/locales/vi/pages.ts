import type { PagesMessages } from '../../../types/i18n';

export const pagesVi: PagesMessages = {
  platform: {
    meta: {
      title: 'Tổng quan Nền tảng — NoosGuard | Noosforge',
      description:
        'Kiến trúc 4 trụ cột hợp nhất của NoosGuard: NoosID, NoosAI, NoosGuard API và cặp lá chắn giao dịch NoosShield & NoosPulse.',
    },
    eyebrow: 'TỔNG QUAN NỀN TẢNG NOOSGUARD',
    title: 'Hạ tầng niềm tin thống nhất kết nối danh tính, giao dịch và trí tuệ rủi ro.',
    description:
      'Thay vì ghép nối nhiều công cụ đơn lẻ mất ngữ cảnh, NoosGuard tổ chức các lớp bảo vệ xoay quanh cùng một chuỗi bằng chứng giao dịch có thể kiểm chứng.',
    pillars: [
      {
        id: 'security',
        title: 'An ninh Doanh nghiệp & Ranh giới Kiến trúc',
        status: 'AVAILABLE',
        summary: 'Tách biệt rạch ròi giữa khóa cục bộ phía thiết bị, logic tính giá/xác minh máy chủ và nhật ký vận hành.',
        points: [
          'Khóa riêng không gửi lên máy chủ; thông điệp ký chuẩn hóa cố định thứ tự trường.',
          'Kiểm soát idempotency HTTP 409 chống thay đổi nội dung đơn sau khi phát sinh requestId.',
          'Bản chụp chính sách gắn theo thời điểm tạo đơn bảo vệ tính nhất quán nghiệp vụ.',
        ],
      },
      {
        id: 'identity',
        title: 'Định danh & Niềm tin Thiết bị (NoosID)',
        status: 'AVAILABLE',
        summary: 'Gắn kết tài khoản với khóa mật mã không thể xuất, đặt nền cho lộ trình chứng thực phần cứng gốc.',
        points: [
          'Khả dụng trên Sandbox với cặp khóa P-256 trong IndexedDB (extractable=false).',
          'Chính sách 1 khóa hoạt động / tài khoản, thu hồi tường minh trước khi đổi thiết bị.',
          'Lộ trình StrongBox, Play Integrity, Apple App Attest và FIDO2/SPC.',
        ],
      },
      {
        id: 'ai',
        title: 'Trí tuệ Rủi ro Có Giải thích (NoosAI)',
        status: 'AVAILABLE',
        summary: 'Phân loại cửa sổ 5 phút thành Normal / Review / Technical kèm giải thích và rào chắn mẫu nhỏ.',
        points: [
          'Lõi Softmax 3 lớp ng-window-v1 hiệu chỉnh nhiệt độ T = 1,25.',
          'Chặn gửi đề xuất khi dưới 5 đơn đã ký; máy chủ tự tính lại trước khi lưu.',
          'Lộ trình đồ thị GNN (TRACE) truy vết mạng lưới trung gian và NoosCopilot.',
        ],
      },
      {
        id: 'protection',
        title: 'Bảo vệ Trang Thanh toán & Vận tốc (NoosShield / NoosPulse)',
        status: 'AVAILABLE',
        summary: 'Bảo vệ toàn vẹn trang thanh toán và vận tốc trước ủy quyền ở sandbox, đang chạy trên cửa hàng tham chiếu Amazoo.',
        points: [
          'NoosShield: kiểm kê, cấp phép script và cảnh báo can thiệp / CSP theo tinh thần PCI DSS 6.4.3 / 11.6.1 — không phải chứng nhận.',
          'NoosPulse: cửa sổ trượt theo thiết bị và BIN, chặn dò thẻ hoặc chuyển đột biến sang rà soát của con người.',
          'Mở rộng Redis, phân tích script AST/ML và chấm điểm bot vẫn thuộc Lộ trình.',
        ],
      },
    ],
  },
  solutions: {
    meta: {
      title: 'Giải pháp Theo Ngành — NoosGuard | Noosforge',
      description:
        'Ứng dụng kiến trúc NoosGuard cho Ngân hàng, Fintech, Thương mại điện tử và Đội ngũ An ninh Vận hành.',
    },
    eyebrow: 'GIẢI PHÁP DOANH NGHIỆP',
    title: 'Giải quyết đúng điểm nghẽn vận hành của từng mô hình kinh doanh số.',
    description:
      'Mỗi lĩnh vực đối mặt với hình thái rủi ro và áp lực tuân thủ khác nhau. NoosGuard cho phép triển khai chọn lọc theo bài toán ưu tiên.',
    honestyNote:
      'Ghi chú minh bạch: NoosGuard không bịa đặt các câu chuyện thành công khách hàng hay số liệu tiết kiệm giả định. Các năng lực dưới đây ánh xạ trực tiếp tới kiến trúc thực tế và lộ trình sản phẩm.',
    sectors: [
      {
        id: 'financial',
        title: 'Tổ chức Tài chính & Ngân hàng Số',
        challenges: [
          'SMS OTP dễ bị đánh chặn qua tấn công trung gian AiTM hoặc thao túng tâm lý.',
          'Yêu cầu ngày càng khắt khe về bảo vệ ứng dụng đầu cuối và quản trị hệ thống AI rủi ro cao.',
        ],
        noosguardFit: [
          'NoosID đặt nền cho mô hình một-khóa-một-máy với ký số giao dịch động.',
          'NoosAI đảm bảo nguyên tắc con người giám sát, lưu vết căn cứ và khóa đề xuất mẫu nhỏ.',
        ],
        modules: ['NoosID', 'NoosAI', 'NoosGuard API'],
        regulatoryAlignment:
          'Thiết kế định hướng tương thích Thông tư 77/2025/TT-NHNN và Thông tư 53/2026/TT-NHNN (không tuyên bố chứng nhận sẵn có).',
      },
      {
        id: 'fintech',
        title: 'Fintech & Nền tảng Thanh toán',
        challenges: [
          'Khó phân biệt đột biến lưu lượng hợp lệ với cụm thử thẻ tự động hoặc lỗi kỹ thuật từ PSP.',
          'Đội ngũ FraudOps quá tải cảnh báo thiếu ngữ cảnh dẫn tới xử lý chậm hoặc chặn nhầm.',
        ],
        noosguardFit: [
          'ng-window-v1 phân tách trực quan 3 trạng thái Normal / Review / Technical kèm đặc trưng lý do.',
          'Lộ trình NoosPulse bổ sung lá chắn vận tốc BIN trước bước định tuyến cổng thanh toán.',
        ],
        modules: ['NoosAI', 'NoosGuard API', 'NoosPulse'],
        regulatoryAlignment:
          'Kiến trúc sẵn sàng mở rộng adapter PSP, xác minh webhook raw-body và bảng audit_event phục vụ đối soát.',
      },
      {
        id: 'ecommerce',
        title: 'Thương mại Điện tử & Điểm bán Số',
        challenges: [
          'Rủi ro mã độc JavaScript bên thứ ba đánh cắp dữ liệu thẻ ngay trên DOM trang checkout.',
          'Lợi dụng điểm bán mới làm bàn đạp thử thẻ gây tốn phí cổng và phạt tổ chức thẻ.',
        ],
        noosguardFit: [
          'Cơ chế chính sách rà soát 15 phút có snapshot cho phép quản trị cửa hàng kiểm soát tức thời.',
          'Lộ trình NoosShield giám sát chỉnh sửa DOM và NoosPulse giảm thử thẻ xoay vòng BIN.',
        ],
        modules: ['NoosID', 'NoosShield', 'NoosPulse'],
        regulatoryAlignment:
          'Lộ trình NoosShield thiết kế hỗ trợ quy trình kiểm kê và cảnh báo script theo PCI DSS v4.0.1 mục 6.4.3 & 11.6.1.',
      },
      {
        id: 'secops',
        title: 'Vận hành An ninh Doanh nghiệp (SecOps & FraudOps)',
        challenges: [
          'Thiếu công cụ hợp nhất ngữ cảnh giữa danh tính thiết bị, chính sách và phân tích cửa sổ rủi ro.',
          'Khó giải trình trước kiểm toán vì sao một chính sách kiểm soát được bật hay tắt.',
        ],
        noosguardFit: [
          'Admin Console lưu tách bạch bản chụp quyết định, trạng thái thiết bị và ma trận vai trò RBAC.',
          'Triết lý Human Centered. AI Powered giữ quyền phê duyệt cuối cùng thuộc về nhân sự được ủy quyền.',
        ],
        modules: ['NoosAI', 'NoosID', 'NoosGuard API'],
        regulatoryAlignment:
          'Tách biệt luồng nhật ký kiểm toán audit_event khỏi log ứng dụng thông thường trong thiết kế mục tiêu.',
      },
    ],
  },
  ecosystem: {
    meta: {
      title: 'Hệ sinh thái & Đối tác — NoosGuard | Noosforge',
      description:
        'Kiến trúc hệ sinh thái NoosGuard và vai trò tham chiếu môi trường sandbox của Amazoo.',
    },
    eyebrow: 'HỆ SINH THÁI NOOSGUARD',
    title: 'Kiến trúc đối tác mở kết nối thương mại, thanh toán và an ninh mạng.',
    description:
      'NoosGuard được xây dựng như một hạ tầng trung lập, sẵn sàng kết nối cùng các đơn vị chấp nhận thanh toán, cổng PSP, ngân hàng và đối tác công nghệ.',
    partnerInquiryCta: 'Đăng ký Trao đổi Đối tác Hệ sinh thái',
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
      title: 'Liên hệ Đội ngũ Noosforge — NoosGuard',
      description:
        'Kết nối với đội ngũ kỹ thuật và kiến trúc giải pháp NoosGuard cho doanh nghiệp và đối tác tích hợp.',
    },
    eyebrow: 'KẾT NỐI VỚI NOOSFORGE',
    title: 'Trao đổi Kiến trúc & Lộ trình Tích hợp',
    description:
      'Dù bạn đang đánh giá kiến trúc định danh khóa thiết bị hay tối ưu bàn trực FraudOps, đội ngũ kỹ thuật của chúng tôi sẵn sàng trao đổi thẳng thắn về ranh giới triển khai.',
    channels: [
      {
        title: 'Tư vấn Kiến trúc Doanh nghiệp',
        detail: 'architecture@noosforge.dev',
        note: 'Đánh giá tích hợp NoosID, NoosAI và đặc tả NoosGuard API.',
      },
      {
        title: 'Nghiên cứu & Bảo mật',
        detail: 'security@noosforge.dev',
        note: 'Trao đổi về mô hình mối đe dọa, mật mã học và công bố lỗ hổng có trách nhiệm.',
      },
      {
        title: 'Hệ sinh thái & Đối tác',
        detail: 'ecosystem@noosforge.dev',
        note: 'Kết nối cổng thanh toán, ngân hàng số và đối tác công nghệ.',
      },
    ],
  },
  architecture: {
    meta: {
      title: 'Kiến trúc Kỹ thuật — NoosGuard | Noosforge',
      description:
        'Đặc tả ranh giới dữ liệu, thông điệp ký ECDSA P-256, máy trạng thái đơn hàng và kiến trúc 5 lớp C4 của NoosGuard.',
    },
    eyebrow: 'KIẾN TRÚC KỸ THUẬT',
    title: 'Ranh giới mật mã, luồng dữ liệu và thiết kế phân tầng minh bạch.',
    description:
      'Tổng hợp các hợp đồng kỹ thuật đang chạy trong môi trường tham chiếu Sandbox và kiến trúc mục tiêu chuẩn ngân hàng.',
    boundariesTitle: 'Đối chiếu Ranh giới Sandbox Hiện tại và Kiến trúc Sản xuất',
    boundaries: [
      {
        title: 'Định danh Thiết bị (NoosID)',
        current: 'Cặp khóa ECDSA P-256 (extractable=false) lưu trong IndexedDB; khóa công khai tại bảng ng_devices.',
        target: 'Android StrongBox + Play Integrity API, iOS App Attest, FIDO2/SPC + DBSC và RASP.',
      },
      {
        title: 'Trí tuệ Rủi ro (NoosAI)',
        current: 'ng-window-v1 (Softmax 3 lớp, T = 1,25) trên 5 đặc trưng cửa sổ 5 phút; khóa đề xuất < 5 đơn ký.',
        target: 'XGBoost + Behavioral Biometrics song song GNN (GraphSAGE/CARE-GNN theo TRACE) + NoosCopilot.',
      },
      {
        title: 'Tích hợp & Thanh toán',
        current: 'REST sandbox 6 op, idempotency HTTP 409, bản chụp chính sách 15 phút, chốt paid_demo.',
        target: 'Đa tenant RBAC, bảng payment_attempt / provider_event / audit_event, webhook raw-body & đối soát PSP.',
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
        phrasingNote: 'Kiến trúc lộ trình NoosID & RASP được thiết kế với định hướng hỗ trợ các yêu cầu kỹ thuật của thông tư.',
      },
      {
        framework: 'Thông tư 53/2026/TT-NHNN (Hiệu lực 15/11/2026)',
        scope: 'Quản trị rủi ro hệ thống AI ngành ngân hàng: phân loại AI rủi ro cao, lưu vết giải trình và con người kiểm soát.',
        phrasingNote: 'Mô hình Human-in-the-Loop và rào chắn giải thích của NoosAI phản ánh trực tiếp nguyên tắc giám sát của con người.',
      },
      {
        framework: 'PCI DSS v4.0.1 (Mục 6.4.3 & 11.6.1)',
        scope: 'Kiểm kê, giải trình nghiệp vụ, xác thực toàn vẹn và cảnh báo chỉnh sửa trái phép script trang thanh toán.',
        phrasingNote: 'Mô-đun NoosShield trên Lộ trình được thiết kế theo cấu trúc này — không tuyên bố chứng nhận PCI DSS tự động.',
      },
    ],
  },
  legal: {
    privacyTitle: 'Chính sách Quyền riêng tư & Tối giản Dữ liệu (NoosGuard / Noosforge)',
    privacyUpdated: 'Cập nhật tham chiếu: Tháng 11/2026',
    privacySections: [
      {
        heading: '1. Nguyên tắc Không truyền Khóa bí mật và Sinh trắc học',
        body: 'Trong kiến trúc NoosID, khóa riêng mật mã và dữ liệu mở khóa sinh trắc học cục bộ được thiết kế lưu trữ trên thiết bị người dùng; máy chủ chỉ lưu khóa công khai và xác minh chữ ký giao dịch.',
      },
      {
        heading: '2. Dữ liệu trong Môi trường Giới thiệu Doanh nghiệp này',
        body: 'Website giới thiệu và Admin Console hiện tại lưu trữ tùy chọn ngôn ngữ (ng_locale), giao diện quản trị (ng_admin_theme) và giảm chuyển động (ng_reduced_motion) cục bộ tại trình duyệt. Biểu mẫu tư vấn chỉ kiểm tra hợp lệ cục bộ và không truyền dữ liệu ra máy chủ bên ngoài.',
      },
      {
        heading: '3. Bảo vệ Dữ liệu Nhạy cảm trên Lộ trình Sản xuất',
        body: 'Bản triển khai doanh nghiệp yêu cầu che PII trước mọi tác nhân AI diễn giải, cô lập dữ liệu theo tenant và tách bạch nhật ký kiểm toán audit_event.',
      },
    ],
    termsTitle: 'Điều khoản Sử dụng Môi trường Giới thiệu & Sandbox NoosGuard',
    termsUpdated: 'Cập nhật tham chiếu: Tháng 11/2026',
    termsSections: [
      {
        heading: '1. Phạm vi Giới thiệu Sản phẩm',
        body: 'Các thông tin trên website phản ánh chính xác ranh giới giữa thành phần Khả dụng, Đang phát triển và Lộ trình của NoosGuard dưới hệ sinh thái Noosforge.',
      },
      {
        heading: '2. Không cung cấp Dịch vụ Thanh toán hay Tài chính Trực tiếp',
        body: 'NoosGuard là nền tảng phần mềm bảo mật và điều phối rủi ro bổ trợ. Nền tảng này không thực hiện nhận tiền gửi, phát hành thẻ hay thanh toán tiền thật.',
      },
      {
        heading: '3. Dữ liệu Minh họa & Đánh giá Tổng hợp',
        body: 'Mọi bản ghi gắn nhãn DEMO trong Admin Console và các chỉ số mô hình ng-window-v1 trên 600 cửa sổ tổng hợp chỉ phục vụ minh họa kỹ thuật, không cấu thành cam kết hiệu suất thương mại.',
      },
    ],
  },
};
