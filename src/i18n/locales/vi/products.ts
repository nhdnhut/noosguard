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
      'Mỗi sản phẩm giải quyết một nút thắt cụ thể trong chuỗi xác thực, giám sát cửa sổ rủi ro và bảo vệ trang thanh toán — được gắn nhãn minh bạch giữa Khả dụng, Đang phát triển và Lộ trình.',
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
        'Liên kết thiết bị lần đầu tạo cặp khóa ECDSA P-256 (extractable=false) lưu ngay trong vùng lưu trữ an toàn cục bộ.',
        'Đối chiếu rõ tên đơn vị bán, mã đơn hàng và số tiền trước khi bấm ký xác nhận hoặc ký từ chối.',
        'Thiết bị thứ hai không có khóa khớp sẽ bị từ chối mọi thao tác ký; thu hồi khóa cũ tức thì khi đổi máy.',
      ],
      enterpriseTitle: 'Cách doanh nghiệp tích hợp NoosID vào luồng xác nhận đơn',
      enterpriseSteps: [
        'Lưu duy nhất khóa công khai hoạt động theo tài khoản tại bảng ng_devices (hoặc kho định danh doanh nghiệp).',
        'Yêu cầu chữ ký số trên thông điệp chuẩn hóa cố định cho cả quyết định duyệt và hủy giao dịch.',
        'Nâng cấp lộ trình lên chứng thực phần cứng Android StrongBox, Apple App Attest và FIDO2/SPC không hạ cấp về SMS OTP.',
      ],
      canonicalTitle: 'Thông điệp Ký Chuẩn hóa 10 Trường (Canonical Payload)',
      canonicalNote: 'Cố định thứ tự trường để đảm bảo chữ ký ECDSA SHA-256 không thể bị sửa đổi tham số trên đường truyền.',
      canonicalFields: [
        '1. Phiên bản (v1)',
        '2. Tên điểm bán (Amazoo / Tenant)',
        '3. ID đơn hàng',
        '4. Mã SKU sản phẩm',
        '5. Số lượng',
        '6. Số tiền (Server-computed)',
        '7. Đơn vị tiền tệ (VND)',
        '8. Nonce ngẫu nhiên',
        '9. Thời hạn hiệu lực (5 phút)',
        '10. Quyết định (approve | deny)',
      ],
    },
    noosai: {
      benchmarkTitle: 'Hồ sơ Kiểm định Mô hình ng-window-v1 (Tập Tổng hợp Độc lập)',
      benchmarkDisclaimer:
        'Lưu ý bắt buộc: Kết quả dưới đây đo trên 600 cửa sổ tổng hợp thuộc 180 nhóm sự cố tách riêng để chống rò rỉ dữ liệu. Đây không phải tỷ lệ bắt gian lận ngoài thực tế ngân hàng và không phải cam kết thiệt hại tránh được.',
      metricsLabels: {
        accuracy: 'Độ chính xác tổng thể (Accuracy)',
        baseline: 'Baseline lớp phổ biến nhất',
        macroF1: 'Chỉ số Macro-F1 (3 lớp)',
        precision: 'Precision lớp Review',
        recall: 'Recall lớp Review (112/141)',
        missedBreakdown: 'Phân rã 29 cửa sổ Review bỏ sót',
      },
    },
    api: {
      contractTitle: 'Đặc tả Hợp đồng Sandbox (/api/sandbox)',
      contractNote:
        'Tài liệu tham khảo cấu trúc điều phối 6 thao tác phía máy chủ; không cung cấp endpoint sản xuất hay sinh khóa API giả mạo trên trình duyệt.',
      operations: [
        {
          op: 'create',
          purpose: 'Khởi tạo đơn hàng, tra giá SKU phía máy chủ, gắn policy snapshot và kiểm tra idempotency HTTP 409.',
          status: 'IN_DEVELOPMENT',
        },
        {
          op: 'enroll',
          purpose: 'Đăng ký khóa công khai ECDSA P-256 duy nhất đang hoạt động cho tài khoản phiên.',
          status: 'AVAILABLE',
        },
        {
          op: 'decide',
          purpose: 'Xác minh chữ ký SHA-256/ECDSA trên canonical payload cho quyết định approve hoặc deny trong hạn 5 phút.',
          status: 'AVAILABLE',
        },
        {
          op: 'unlink',
          purpose: 'Gỡ liên kết khóa công khai đang hoạt động trước khi thiết lập thiết bị thay thế.',
          status: 'AVAILABLE',
        },
        {
          op: 'policy',
          purpose: 'Người trực gửi đề xuất (máy chủ tự tính lại), Quản trị duyệt chính sách 15 phút hoặc thu hồi.',
          status: 'AVAILABLE',
        },
        {
          op: 'merchantDecision',
          purpose: 'Quản trị cửa hàng giải phóng hoặc từ chối đơn hàng đang dừng ở trạng thái rà soát.',
          status: 'IN_DEVELOPMENT',
        },
      ],
    },
    shieldPulse: {
      roadmapTitle: 'Kiến trúc Mục tiêu Đang thuộc Lộ trình Mở rộng',
      roadmapNotice:
        'Mô-đun này hiện ở trạng thái LỘ TRÌNH (ROADMAP). Thông tin dưới đây mô tả thiết kế kỹ thuật dự kiến và chưa có cảm biến hay bộ đếm sản xuất đang chạy.',
      layersTitle: 'Ba lớp Phòng thủ Dự kiến',
    },
  },
};
