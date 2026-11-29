import type { HomeMessages } from '../../../types/i18n';

export const homeVi: HomeMessages = {
  deployment: {
    stagesTitle: 'Năm bước từ lần gọi đầu tiên tới giao dịch thật',
    stages: [
      {
        step: '01',
        title: 'Tạo doanh nghiệp',
        description: 'Đăng ký trong dashboard; khóa test được cấp ngay và Sandbox Lab có thể đổ lưu lượng giả lập vào dashboard.',
        requirements: 'Một địa chỉ email và địa chỉ website của shop.',
        outputs: 'Khóa công khai và khóa bí mật test, checklist thiết lập.',
        modules: ['NoosGuard API'],
      },
      {
        step: '02',
        title: 'Nối trang thanh toán',
        description: 'Server của bạn mở phiên trước khi thu tiền; thẻ script trên trình duyệt ký đơn hàng. Hoặc chuyển khách sang trang host sẵn.',
        requirements: 'SDK Node, plugin WooCommerce, hoặc HTTPS từ bất kỳ ngôn ngữ nào.',
        outputs: 'Phiên có chữ ký với ALLOW / HOLD / DENY trong nhật ký tích hợp.',
        modules: ['NoosGuard API', 'NoosID'],
      },
      {
        step: '03',
        title: 'Nối cổng thanh toán',
        description: 'Thêm connector Stripe hoặc PayPal để khiếu nại và hoàn tiền quay về thành nhãn và vụ việc.',
        requirements: 'Webhook secret từ cổng thanh toán của bạn.',
        outputs: 'Mã thanh toán gắn vào phiên; khiếu nại tự mở vụ việc.',
        modules: ['NoosGuard API', 'NoosAI'],
      },
      {
        step: '04',
        title: 'Kiểm tra trọn luồng',
        description: 'Chạy kiểm tra tích hợp, dùng giá trị sandbox để có kết quả cố định, gửi lại webhook từ công cụ xem webhook.',
        requirements: 'Endpoint webhook của bạn trả về 2xx.',
        outputs: 'Checklist thiết lập xanh ở chế độ test.',
        modules: ['NoosGuard API', 'NoosShield', 'NoosPulse'],
      },
      {
        step: '05',
        title: 'Chạy thật',
        description: 'Chuyển sang khóa live; checklist go-live xác nhận webhook live, connector và giao dịch live đầu tiên. Rồi huấn luyện mô hình đầu tiên từ nhãn của bạn.',
        requirements: 'Khóa live nằm trong secret của server, không bao giờ ở trình duyệt.',
        outputs: 'Bảo vệ thật, đội của bạn xét duyệt, mô hình của riêng bạn.',
        modules: ['NoosID', 'NoosAI', 'NoosShield', 'NoosPulse'],
      },
    ],
  },
  ecosystem: {
    amazooCard: {
      name: 'Amazoo',
      badge: 'Merchant tham chiếu · chạy trên Stripe',
      role: 'Ví dụ doanh nghiệp lớn',
      description:
        'Amazoo là một cửa hàng đầy đủ nối với NoosGuard như một doanh nghiệp lớn: đội ngũ với vai trò tùy chỉnh (tài chính, xử lý gian lận, lập trình viên, hỗ trợ), Stripe Checkout sau bước kiểm tra của NoosGuard, hoàn tiền và đối soát trong trang quản trị, và khiếu nại Stripe trở thành vụ việc trên NoosGuard.',
      scopeBoundary: 'Amazoo thu tiền ở chế độ test của Stripe, nên không có thẻ thật nào bị trừ tiền ở đó.',
    },
    taxonomyTitle: 'Ai kết nối với NoosGuard',
    taxonomy: [
      {
        type: 'Doanh nghiệp lớn',
        description: 'Vai trò tùy chỉnh, khóa test và live tách biệt, connector, vụ việc và đối soát.',
        readiness: 'Đang chạy: Amazoo',
      },
      {
        type: 'Shop nhỏ',
        description: 'Plugin WooCommerce hoặc trang host sẵn, với cài đặt mặc định dùng được ngay.',
        readiness: 'Đang chạy: cửa hàng merch thử nghiệm, WooCommerce',
      },
      {
        type: 'Cổng thanh toán',
        description: 'Webhook Stripe và PayPal được kiểm trên raw body; khiếu nại và hoàn tiền thành nhãn.',
        readiness: 'Đang chạy: Stripe, PayPal',
      },
      {
        type: 'Người mua',
        description: 'App NoosID với passkey để tự duyệt thanh toán của mình, ở mọi shop dùng NoosGuard.',
        readiness: 'Đang chạy: NoosID',
      },
    ],
  },
  securityPrinciples: {
    principles: [
      { title: 'Định danh mật mã', detail: 'Khóa thiết bị không xuất được và passkey thay cho định danh sao chép được hay mã SMS.' },
      { title: 'Ký đúng giao dịch', detail: 'Chữ ký phủ doanh nghiệp, đơn hàng, số tiền, tiền tệ, khách, nonce, hạn dùng và quyết định.' },
      { title: 'Tối thiểu dữ liệu', detail: 'Khóa riêng không rời thiết bị; người không có quyền PII chỉ thấy khách đã được che.' },
      { title: 'Quyền tối thiểu', detail: 'Danh mục quyền, vai trò tùy chỉnh cho từng doanh nghiệp, và kiểm quyền trên mọi route, được test dạng ma trận.' },
      { title: 'Rủi ro có giải thích', detail: 'Mỗi điểm số hiện các yếu tố phía sau; mỗi phân tích nói rõ nó được tính từ đâu.' },
      { title: 'Con người quyết định', detail: 'Đơn bị giữ do người duyệt; mô hình và chính sách cần hai người; NoosAI chỉ gợi ý chặn.' },
      { title: 'Kiểm toán được', detail: 'Mọi thay đổi trong dashboard và quản trị nền tảng đều ghi vào nhật ký kiểm toán xuất được.' },
      { title: 'Test và live tách biệt', detail: 'Khóa, dữ liệu, mô hình và webhook riêng cho test và live; secret chỉ nằm trên server.' },
      { title: 'Bảo mật tài khoản', detail: 'Đăng nhập hai bước với TOTP, mã dùng một lần, danh sách phiên và đăng xuất bất kỳ phiên nào.' },
    ],
  },
};
