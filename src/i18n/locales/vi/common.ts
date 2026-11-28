import { ROUTES } from '../../../config/brand';
import type { CommonMessages } from '../../../types/i18n';

export const commonVi: CommonMessages = {
  brand: {
    parentOrg: 'Noosforge',
    platformName: 'NoosGuard',
    tagline: 'Human Centered. AI Powered.',
    positioning:
      'NoosGuard là nền tảng hạ tầng niềm tin số, hợp nhất định danh thiết bị, bảo mật giao dịch và trí tuệ quản trị rủi ro cho doanh nghiệp.',
    parentAttribution: 'Phát triển bởi hệ sinh thái công nghệ Noosforge',
  },
  skipToContent: 'Chuyển tới nội dung chính',
  languageLabel: 'Ngôn ngữ',
  statuses: {
    AVAILABLE: 'Khả dụng',
    IN_DEVELOPMENT: 'Đang phát triển',
    ROADMAP: 'Lộ trình',
    DEMO: 'DEMO',
    normal: 'Bình thường',
    review: 'Cần rà soát',
    technical: 'Lỗi kỹ thuật',
  },
  nav: {
    groups: [
      {
        id: 'platform',
        label: 'Nền tảng',
        to: ROUTES.platform,
        items: [
          {
            label: 'Tổng quan Nền tảng',
            description: 'Kiến trúc hợp nhất 4 lớp niềm tin của NoosGuard.',
            to: ROUTES.platform,
          },
          {
            label: 'Triển khai Doanh nghiệp',
            description: 'Tích hợp vào hệ thống hiện hữu không cần thay lõi thanh toán.',
            to: ROUTES.enterprise,
          },
          {
            label: 'Định danh & Niềm tin Thiết bị',
            description: 'Khóa mật mã bất đối xứng NoosID và ký số đơn hàng.',
            to: `${ROUTES.platform}#identity`,
          },
          {
            label: 'Trí tuệ Rủi ro AI',
            description: 'Phân loại cửa sổ có giải thích và vòng Human-in-the-Loop.',
            to: `${ROUTES.platform}#ai`,
          },
          {
            label: 'Bảo vệ Giao dịch',
            description: 'Lộ trình NoosShield và NoosPulse bổ trợ trang thanh toán.',
            to: `${ROUTES.platform}#protection`,
          },
        ],
      },
      {
        id: 'products',
        label: 'Sản phẩm',
        to: ROUTES.products,
        items: [
          {
            label: 'NoosID',
            description: 'Định danh mật mã & gắn kết khóa thiết bị (Khả dụng Sandbox).',
            to: ROUTES.productNoosId,
          },
          {
            label: 'NoosAI',
            description: 'Phân loại cửa sổ ng-window-v1 & FraudOps (Khả dụng Sandbox).',
            to: ROUTES.productNoosAi,
          },
          {
            label: 'NoosGuard API',
            description: 'Hợp đồng tích hợp REST & chính sách snapshot (Đang phát triển).',
            to: ROUTES.productApi,
          },
          {
            label: 'NoosShield',
            description: 'Giám sát toàn vẹn DOM/JS chống Card Skimmer (Lộ trình).',
            to: ROUTES.productNoosShield,
          },
          {
            label: 'NoosPulse',
            description: 'Chắn vận tốc theo dãy BIN chống dò thẻ (Lộ trình).',
            to: ROUTES.productNoosPulse,
          },
        ],
      },
      {
        id: 'solutions',
        label: 'Giải pháp',
        to: ROUTES.solutions,
        items: [
          {
            label: 'Tổ chức Tài chính & Ngân hàng',
            description: 'Định danh khóa thiết bị, ký giao dịch và quản trị rủi ro AI.',
            to: `${ROUTES.solutions}#financial`,
          },
          {
            label: 'Fintech & Nền tảng Thanh toán',
            description: 'Phân tách đột biến hợp lệ, cụm bất thường và lỗi kỹ thuật.',
            to: `${ROUTES.solutions}#fintech`,
          },
          {
            label: 'Thương mại Điện tử',
            description: 'Bảo vệ luồng đặt hàng, lộ trình chống skimming và thử thẻ.',
            to: `${ROUTES.solutions}#ecommerce`,
          },
          {
            label: 'Vận hành An ninh Doanh nghiệp',
            description: 'Không gian FraudOps/SecOps lưu vết đầy đủ cho kiểm toán.',
            to: `${ROUTES.solutions}#secops`,
          },
        ],
      },
      {
        id: 'resources',
        label: 'Tài nguyên',
        to: ROUTES.architecture,
        items: [
          {
            label: 'Kiến trúc Hệ thống',
            description: 'Mô hình C4 5 lớp, ranh giới dữ liệu và đặc tả ký số.',
            to: ROUTES.architecture,
          },
          {
            label: 'An toàn & Nguyên tắc Niềm tin',
            description: '9 nguyên tắc kiến trúc và định hướng khung pháp lý 2026.',
            to: ROUTES.security,
          },
          {
            label: 'Bảng điều hành Admin (Demo)',
            description: 'Giao diện quản trị nội bộ và bàn thử mô hình ng-window-v1.',
            to: ROUTES.admin,
          },
        ],
      },
      {
        id: 'company',
        label: 'Tổ chức',
        to: ROUTES.about,
        items: [
          {
            label: 'Về Noosforge & NoosGuard',
            description: 'Cấu trúc phòng nghiên cứu Noosforge và triết lý phát triển.',
            to: ROUTES.about,
          },
          {
            label: 'Hệ sinh thái & Đối tác',
            description: 'Mô hình kết nối đối tác và điểm bán tham chiếu Amazoo (Sandbox).',
            to: ROUTES.ecosystem,
          },
          {
            label: 'Liên hệ Đội ngũ',
            description: 'Trao đổi kiến trúc tích hợp và lộ trình thí điểm doanh nghiệp.',
            to: ROUTES.contact,
          },
        ],
      },
    ],
    talkToTeam: 'Trao đổi với Đội ngũ',
    deployCta: 'Tạo tài khoản',
    explorePlatform: 'Khám phá Nền tảng',
    adminConsole: 'Đăng nhập',
    openMenu: 'Mở menu điều hướng',
    closeMenu: 'Đóng menu điều hướng',
  },
  footer: {
    description:
      'Nền tảng hạ tầng niềm tin số thuộc phòng nghiên cứu Noosforge — kết nối định danh thiết bị mật mã, bảo mật giao dịch và trí tuệ quản trị rủi ro có giải thích.',
    columns: {
      platform: 'Nền tảng',
      products: 'Sản phẩm',
      solutions: 'Giải pháp & Tài nguyên',
      company: 'Noosforge',
    },
    links: {
      platformOverview: 'Tổng quan Nền tảng',
      enterpriseDeployment: 'Triển khai Doanh nghiệp',
      architecture: 'Kiến trúc Kỹ thuật',
      securityPrinciples: 'Nguyên tắc An toàn & Pháp lý',
      solutionsHub: 'Giải pháp Theo Ngành',
      ecosystem: 'Hệ sinh thái & Amazoo (Sandbox)',
      aboutNoosforge: 'Về Noosforge',
      contactTeam: 'Liên hệ & Tư vấn',
      adminConsole: 'Admin Console (Demo)',
      privacy: 'Chính sách Quyền riêng tư',
      terms: 'Điều khoản Sử dụng',
      status: 'Trạng thái hệ thống',
    },
    copyright: '© 2026 Noosforge. NoosGuard — Human Centered. AI Powered.',
    boundaryDisclaimer:
      'NoosGuard là lớp hạ tầng bảo mật và trí tuệ rủi ro bổ trợ — không phải ngân hàng, ví điện tử hay cổng thanh toán. Các số liệu kiểm định công bố trên tập tổng hợp được ghi chú rõ phạm vi.',
  },
  errors: {
    boundaryTitle: 'Đã xảy ra sự cố hiển thị ngoài dự kiến',
    boundaryDescription:
      'Giao diện gặp lỗi kết xuất cục bộ. Không có dữ liệu nhạy cảm nào bị truyền ra ngoài.',
    reloadPage: 'Tải lại trang',
    notFoundCode: '404 · KHÔNG TÌM THẤY ĐƯỜNG DẪN',
    notFoundTitle: 'Trang yêu cầu không tồn tại trong hệ thống NoosGuard',
    notFoundDescription:
      'Đường dẫn bạn truy cập có thể đã thay đổi hoặc chưa được cấu hình. Hãy quay lại trang chủ hoặc khu vực sản phẩm.',
    backHome: 'Quay về Trang chủ',
  },
};
