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
            description: 'NoosShield và NoosPulse bảo vệ trang thanh toán và chặn dò thẻ.',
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
            description: 'Khóa thiết bị và passkey ký từng giao dịch.',
            to: ROUTES.productNoosId,
          },
          {
            label: 'NoosAI',
            description: 'Mô hình riêng từng doanh nghiệp, có giải thích, shadow và duyệt hai người.',
            to: ROUTES.productNoosAi,
          },
          {
            label: 'NoosGuard API',
            description: 'API /v1, SDK, webhook, connector Stripe và PayPal.',
            to: ROUTES.productApi,
          },
          {
            label: 'NoosShield',
            description: 'Kiểm kê script trang thanh toán và cảnh báo thay đổi.',
            to: ROUTES.productNoosShield,
          },
          {
            label: 'NoosPulse',
            description: 'Tốc độ theo thiết bị và BIN chống dò thẻ.',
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
            description: 'Đơn hàng có chữ ký, giữ đơn để xét và bảo vệ trang thanh toán.',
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
            label: 'Dashboard',
            description: 'Xét duyệt, vụ việc, mô hình, mạng lưới và công cụ lập trình cho doanh nghiệp của bạn.',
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
            description: 'Ai kết nối với NoosGuard, với Amazoo là ví dụ doanh nghiệp lớn.',
            to: ROUTES.ecosystem,
          },
          {
            label: 'Liên hệ Đội ngũ',
            description: 'Trao đổi về tích hợp và thí điểm cho doanh nghiệp.',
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
      ecosystem: 'Hệ sinh thái & Amazoo',
      aboutNoosforge: 'Về Noosforge',
      contactTeam: 'Liên hệ & Tư vấn',
      adminConsole: 'Dashboard',
      privacy: 'Chính sách Quyền riêng tư',
      terms: 'Điều khoản Sử dụng',
      status: 'Trạng thái hệ thống',
    },
    copyright: '© 2026 Noosforge. NoosGuard — Human Centered. AI Powered.',
    boundaryDisclaimer:
      'NoosGuard là lớp hạ tầng bảo mật và trí tuệ rủi ro bổ trợ — không phải ngân hàng, ví điện tử hay cổng thanh toán. Mọi con số hiển thị đều nói rõ được tính từ đâu.',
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
