import type { AdminMessages } from '../../../types/i18n';

export const adminVi: AdminMessages = {
  meta: {
    title: 'Admin Console (Demo) — NoosGuard | Noosforge',
    description:
      'Bảng điều hành quản trị doanh nghiệp ban đầu của NoosGuard: tổ chức, sản phẩm, tích hợp, an ninh, đánh giá mô hình AI và cấu trúc RBAC.',
  },
  shell: {
    consoleLabel: 'CONSOLE QUẢN TRỊ',
    orgContextLabel: 'Ngữ cảnh Tổ chức',
    orgContextValue: 'Noosforge Lab (Preview)',
    operatorLabel: 'Phiên Demo Chỉ đọc',
    operatorRole: 'Kiểm tra Kiến trúc · Chưa nối Auth Backend',
    quickSearchPlaceholder: 'Tìm nhanh trang quản trị hoặc từ khóa (⌘K)...',
    quickSearchHint: 'Lọc nhanh mục',
    noQuickResults: 'Không tìm thấy mục phù hợp.',
    notificationsTitle: 'Thông báo Hệ thống (Demo)',
    notificationsEmpty: 'Không có thông báo mới.',
    notifications: [
      {
        id: 'n1',
        title: '[DEMO] ng-window-v1 ghi nhận 1 cửa sổ Review mới trên kịch bản mẫu.',
        time: '5 phút trước',
        tag: 'AI',
      },
      {
        id: 'n2',
        title: '[DEMO] Chính sách rà soát 15 phút của Amazoo (Sandbox) đã hết hiệu lực tự nhiên.',
        time: '22 phút trước',
        tag: 'Policy',
      },
      {
        id: 'n3',
        title: '[INFO] Ranh giới phân quyền RBAC hiện ở chế độ xem cấu trúc giao diện.',
        time: 'Hệ thống',
        tag: 'Security',
      },
    ],
    backToSite: 'Về Website Doanh nghiệp',
    demoBannerTitle: 'MÔI TRƯỜNG MINH HỌA QUẢN TRỊ (CLIENT-ONLY DEMO SHELL)',
    demoBannerBody:
      'Bảng điều hành này trình diễn cấu trúc vận hành tương lai của NoosGuard. Mọi dữ liệu gắn nhãn DEMO không phải số liệu khách hàng thật; phân quyền thực thi cần tích hợp máy chủ xác thực backend.',
    navItems: {
      overview: 'Tổng quan Vận hành',
      organizations: 'Quản lý Tổ chức',
      products: 'Danh mục Sản phẩm',
      integrations: 'Tích hợp & API',
      security: 'Giám sát An ninh',
      ai: 'Mô hình & AI Ops',
      access: 'Người dùng & RBAC',
      settings: 'Cài đặt Hệ thống',
    },
  },
  dashboard: {
    title: 'Tổng quan Nền tảng NoosGuard',
    subtitle:
      'Theo dõi danh mục mô-đun, cấu trúc tổ chức hệ sinh thái và dữ liệu cửa sổ minh họa từ bộ suy luận ng-window-v1.',
    kpis: {
      orgs: 'Tổ chức Hệ sinh thái',
      integrations: 'Kênh Tích hợp (Mẫu)',
      products: 'Sản phẩm Kết nối',
      events: 'Sự kiện Bảo mật [Demo]',
      pendingReviews: 'Cửa sổ Chờ rà soát [Demo]',
      deployment: 'Trạng thái Mốc 1',
    },
    chartTitle: 'Phân bố Cửa sổ Hoạt động 5 phút (Dữ liệu Minh họa)',
    chartSubtitle: 'Minh họa phân loại 3 lớp Normal / Review / Technical qua các khung giờ 5 phút liên tiếp.',
    chartModeGraphic: 'Biểu đồ Trực quan',
    chartModeTable: 'Bảng Dữ liệu (A11y)',
    chartFreezeToggle: 'Chế độ Ảnh tĩnh',
    recentEventsTitle: 'Nhật ký Sự kiện Minh họa Gần đây',
    moduleReadinessTitle: 'Mức độ Sẵn sàng Theo Mô-đun',
  },
  organizations: {
    title: 'Quản lý Tổ chức & Đối tác Hệ sinh thái',
    subtitle:
      'Quản lý đa tenant dự kiến: bao gồm Noosforge Lab, điểm bán tham chiếu Amazoo (Sandbox) và các hồ sơ mẫu minh họa.',
    searchPlaceholder: 'Tìm theo tên hoặc mã tổ chức...',
    allTypesFilter: 'Tất cả loại quan hệ',
    columns: {
      name: 'Tên Tổ chức',
      identifier: 'Mã Định danh',
      type: 'Loại Quan hệ',
      status: 'Trạng thái Tích hợp',
      modules: 'Mô-đun Kích hoạt',
      created: 'Ngày Tạo',
    },
    emptyState: 'Không có tổ chức nào khớp với bộ lọc hiện tại.',
    detailTitle: 'Chi tiết Phạm vi Tổ chức',
  },
  products: {
    title: 'Quản lý Danh mục Sản phẩm',
    subtitle: 'Trạng thái phát triển, phiên bản phát hành và ranh giới sẵn sàng của từng mô-đun NoosGuard.',
    filterAll: 'Tất cả trạng thái',
    versionLabel: 'Phiên bản / Giai đoạn',
    assignedOrgsLabel: 'Tổ chức gán mẫu',
    configStatusLabel: 'Ranh giới hiện hành',
  },
  integrations: {
    title: 'Quản lý Tích hợp & Kênh Kết nối',
    subtitle: 'Giám sát cấu hình REST API, Web SDK, Webhook và lộ trình Mobile SDK.',
    securityBoundaryNotice:
      'Nguyên tắc An ninh Bắt buộc: Giao diện frontend tuyệt đối không hiển thị bí mật API sản xuất và không cung cấp nút "tạo API key giả" phía trình duyệt. Mọi bí mật webhook/HMAC phải được cấp phát và quản lý trong KMS/HSM phía máy chủ.',
    environmentAll: 'Tất cả môi trường',
    endpointLabel: 'Mẫu Giao thức / Endpoint',
    authLabel: 'Cơ chế Xác thực',
    healthLabel: 'Trạng thái Kết nối',
  },
  security: {
    title: 'Giám sát An ninh & Chuỗi Niềm tin (Mô phỏng)',
    subtitle: 'Cấu trúc theo dõi khóa thiết bị NoosID, quyết định ký giao dịch, bản chụp chính sách và nhật ký kiểm toán.',
    demoRecordNote:
      'Mọi bản ghi sự kiện dưới đây đều là dữ liệu minh họa (DEMO) thể hiện lược đồ dữ liệu thực tế của kiến trúc NoosGuard.',
    tabs: {
      all: 'Tất cả sự kiện',
      identity: 'Định danh Thiết bị',
      decisions: 'Ký Giao dịch',
      policies: 'Bản chụp Chính sách',
      audit: 'Lược đồ Kiểm toán',
    },
  },
  ai: {
    title: 'Quản trị Mô hình AI & Bàn thử ng-window-v1',
    subtitle: 'Theo dõi thông số phiên bản ng-window-v1, giới hạn tập kiểm định tổng hợp và thử nghiệm suy luận trực tiếp.',
    registryTitle: 'Thông tin Phiên bản Mô hình Khả dụng',
    evaluationTitle: 'Ma trận Kiểm định trên 600 Cửa sổ Tổng hợp Độc lập',
    evaluationDisclaimer:
      'Minh bạch giới hạn: Tập kiểm định 180 nhóm (600 cửa sổ) được sinh tổng hợp có tách nhóm chống rò rỉ. Chỉ số Accuracy 87,17% và Recall 79,43% chưa phải hiệu năng thực địa tại ngân hàng.',
    hitlConfigTitle: 'Rào chắn Human-in-the-Loop & Quản trị Rủi ro',
    hitlRules: [
      {
        rule: 'Ngưỡng mẫu nhỏ (Small-sample Gate)',
        value: '< 5 đơn đã ký',
        reason: 'Khóa nút gửi đề xuất chính sách nhằm ngăn khuyến nghị thiếu căn cứ thống kê.',
      },
      {
        rule: 'Thời hạn hiệu lực Chính sách Rà soát',
        value: '15 phút (TTL)',
        reason: 'Tự động hết hạn hoặc thu hồi thủ công; tránh đóng băng trải nghiệm người mua dài hạn.',
      },
      {
        rule: 'Bản chụp Chính sách Đơn hàng',
        value: 'Bất biến lúc tạo đơn',
        reason: 'Đơn đã tạo trước khi bật chính sách vẫn giữ luồng xử lý ban đầu.',
      },
      {
        rule: 'Tính lại Phía Máy chủ',
        value: 'Bắt buộc trước khi lưu',
        reason: 'Không tin cậy kết quả suy luận từ trình duyệt khi lưu đề xuất chính sách.',
      },
    ],
    workbenchTitle: 'Bàn Thử Nghiệm Tương tác ng-window-v1',
  },
  access: {
    title: 'Quản lý Người dùng & Phân quyền RBAC',
    subtitle: 'Thiết kế 6 vai trò phân quyền tối thiểu cho nền tảng NoosGuard doanh nghiệp.',
    authBoundaryWarningTitle: 'Giới hạn Xác thực Hiện tại (Frontend Boundary Disclosure)',
    authBoundaryWarningBody:
      'Hệ thống web tĩnh hiện tại không mô phỏng đăng nhập giả hay cho phép "chọn vai trò phía trình duyệt để giả lập quyền lực thật". Trong bản vận hành thật, mọi quyền truy cập Admin phải được xác thực qua OIDC/MFA phần cứng và kiểm tra RBAC bắt buộc ở lớp API máy chủ.',
    backendContractsTitle: 'Hợp đồng Bảo mật Máy chủ Yêu cầu Trước Khi Đưa Vào Sản Xuất',
    backendContracts: [
      {
        contract: 'Xác thực Đa nhân tố & Phiên Máy chủ',
        detail: 'Session cookie HttpOnly/SameSite=Strict gắn với OIDC + khóa FIDO2 phần cứng cho vai trò Admin.',
      },
      {
        contract: 'Cô lập Đa Tenant (Tenant Isolation)',
        detail: 'Mọi truy vấn dữ liệu bắt buộc lọc theo tenant_id trích xuất từ token đã ký phía máy chủ, không đọc từ URL.',
      },
      {
        contract: 'Kiểm soát Phân tách Nhiệm vụ (Maker-Checker)',
        detail: 'Người gửi đề xuất chính sách FraudOps không đồng thời phê duyệt thay cho Quản trị Cửa hàng/Ngân hàng.',
      },
      {
        contract: 'Bảng Nhật ký Kiểm toán Bất biến (audit_event)',
        detail: 'Ghi nhận ai thực hiện, thời điểm, snapshot căn cứ và kết quả phê duyệt tách biệt khỏi log kỹ thuật.',
      },
    ],
    matrixColumns: {
      role: 'Vai trò Hệ thống',
      organizations: 'Tổ chức',
      policies: 'Chính sách 15m',
      integrations: 'Tích hợp API',
      aiConsole: 'Mô hình AI',
      auditLogs: 'Kiểm toán',
      accessControl: 'Quản trị RBAC',
    },
  },
  settings: {
    title: 'Cài đặt Giao diện & Tham số Vận hành',
    subtitle: 'Tùy chỉnh ngôn ngữ hiển thị, giao diện Sáng/Tối của Admin Console và chế độ giảm chuyển động.',
    languageLabel: 'Ngôn ngữ Giao diện (i18n)',
    languageHelp: 'Chuyển đổi tức thì toàn bộ website doanh nghiệp và Admin Console giữa Tiếng Việt và English.',
    themeLabel: 'Giao diện Admin Console',
    themeDark: 'Chế độ Tối (Enterprise Dark)',
    themeLight: 'Chế độ Sáng (High-Contrast Light)',
    motionLabel: 'Hỗ trợ Giảm Chuyển động (Reduced Motion)',
    motionReduce: 'Tắt chuyển động trang trí & đồng bộ trạng thái tĩnh ngay lập tức',
    motionHelp: 'Hỗ trợ chuẩn tiếp cận cho người dùng nhạy cảm với chuyển động.',
    orgProfileTitle: 'Hồ sơ Môi trường Đang xem',
    orgProfileFields: [
      { label: 'Tổ chức chủ quản', value: 'Noosforge Security Lab' },
      { label: 'Nền tảng', value: 'NoosGuard (Milestone 1 Foundation)' },
      { label: 'Mô hình AI đính kèm', value: 'ng-window-v1 (Synthetic Sandbox Reference)' },
      { label: 'Chế độ Dữ liệu', value: 'Read-only Corporate & Demo Console' },
    ],
    notificationsTitle: 'Tùy chọn Kênh Cảnh báo (Lưu trạng thái cục bộ)',
    notificationPrefs: [
      { id: 'pref-review', label: 'Thông báo khi cửa sổ 5 phút chuyển sang Cần rà soát (Review)', defaultEnabled: true },
      { id: 'pref-tech', label: 'Cảnh báo đột biến lỗi cổng thanh toán (Technical)', defaultEnabled: true },
      { id: 'pref-policy', label: 'Nhắc hết hạn chính sách rà soát 15 phút', defaultEnabled: false },
    ],
  },
};
