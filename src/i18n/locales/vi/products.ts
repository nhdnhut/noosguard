import type { ProductsMessages } from '../../../types/i18n';

export const productsVi: ProductsMessages = {
  hubMeta: {
    title: 'Hệ sinh thái Sản phẩm NoosGuard | Noosforge',
    description:
      'Khám phá 5 mô-đun thuộc nền tảng NoosGuard: NoosID, NoosAI, NoosGuard API, NoosShield và NoosPulse với trạng thái sẵn sàng minh bạch.',
  },
  hub: {
    eyebrow: 'HỆ SINH THÁI SẢN PHẨM NOOSGUARD',
    title: 'Kiến trúc mô-đun kết nối cho toàn bộ vòng đời niềm tin giao dịch.',
    description:
      'Mọi mô-đun dưới đây đang chạy thật và hiện trong dashboard.',
    filterAll: 'Tất cả sản phẩm',
    statusLegendTitle: 'Quy ước Nhãn Trạng thái Bắt buộc',
    architectureMapTitle: 'Bản đồ Liên kết Kiến trúc Giữa Các Sản phẩm',
    architectureMapDesc:
      'Các mô-đun chia sẻ cùng một chuỗi ngữ cảnh giao dịch thay vì hoạt động rời rạc.',
    viewDetails: 'Xem Chi tiết Kỹ thuật',
    capabilitiesHeading: 'Năng lực & Thành phần Chi tiết',
    boundariesHeading: 'Ranh giới Kỹ thuật & Phạm vi Hiện tại',
    audienceHeading: 'Đối tượng Sử dụng Chính',
    backToEcosystem: 'Quay lại Hệ sinh thái Sản phẩm',
    requestImplementation: 'Thảo luận Triển khai Doanh nghiệp',
    inspectInAdmin: 'Xem trong Admin Console',
  },
  detailWidgets: {
    noosid: {
      modeToggleLabel: 'Chọn góc nhìn triển khai NoosID',
      individualTab: 'Dành cho Cá nhân',
      enterpriseTab: 'Tích hợp Doanh nghiệp',
      individualTitle: 'Cách NoosID bảo vệ chủ tài khoản trên thiết bị cá nhân',
      individualSteps: [
        'Liên kết thiết bị tạo một khóa ECDSA P-256 không xuất được trong trình duyệt.',
        'Người mua thấy shop, đơn hàng và đúng số tiền trước khi duyệt hay từ chối.',
        'Thiết bị khác không có khóa thì không ký được; gỡ liên kết thu hồi khóa cũ trước khi thêm khóa mới.',
      ],
      enterpriseTitle: 'Cách doanh nghiệp tích hợp NoosID vào luồng xác nhận đơn',
      enterpriseSteps: [
        'Lưu khóa công khai đang hoạt động của mỗi khách; NoosGuard giữ một khóa mỗi khách và thu hồi khi gỡ liên kết.',
        'Kiểm chữ ký ECDSA P-256 chuẩn hóa cho cả duyệt và từ chối, với số tiền do server của bạn gửi.',
        'Cung cấp app NoosID với passkey cho khách muốn duyệt trên điện thoại; khôi phục không bao giờ dùng SMS OTP.',
      ],
      canonicalTitle: '10 trường được ký',
      canonicalNote: 'Các trường được ký đúng theo thứ tự này, nên sửa bất kỳ trường nào trên trình duyệt đều làm hỏng chữ ký.',
      canonicalFields: [
        '1. v (ng1)',
        '2. tenant (doanh nghiệp)',
        '3. session (phiên)',
        '4. order (đơn hàng)',
        '5. amount (do server của shop cấp)',
        '6. currency (tiền tệ)',
        '7. customer (khách)',
        '8. nonce',
        '9. expires (thời điểm hết hạn)',
        '10. action (approve | deny)',
      ],
    },
    noosai: {
      pipelineNote: 'Mọi giao dịch đi qua cùng các bước, theo thứ tự này. Mỗi doanh nghiệp thấy các bước này với số liệu thật của mình ở trang “NoosAI quyết định thế nào” trong dashboard. Mô hình chỉ học từ nhãn của chính doanh nghiệp đó; đưa lên champion cần hai người.',
    },
    api: {
      contractTitle: 'API /v1',
      contractNote: 'Mọi endpoint dưới đây đang chạy thật và có test đối chiếu. Khóa bí mật (sk) chỉ nằm trên server của bạn; khóa công khai (pk) dùng được trong trình duyệt. Gọi thử bằng khóa test tạm thời ở Nhà phát triển → Gọi thử API.',
      colEndpoint: 'Endpoint',
      colPurpose: 'Chức năng',
      colKey: 'Khóa',
    },
    shieldPulse: {
      roadmapTitle: 'Đang chạy hôm nay',
      roadmapNotice: 'Cả hai chạy thật cho mọi doanh nghiệp đã kết nối. Cảnh báo và lượt chặn hiện trong dashboard ở mục Shield & Pulse, và bạn tự đặt ngưỡng.',
      layersTitle: 'Các lớp',
    },
  },
};
