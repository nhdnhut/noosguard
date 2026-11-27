import type { EnterpriseMessages } from '../../../types/i18n';

export const enterpriseVi: EnterpriseMessages = {
  meta: {
    title: 'Triển khai Doanh nghiệp — NoosGuard | Noosforge',
    description:
      'Kiến trúc 5 lớp C4, mô hình tích hợp và quy trình 5 bước tiếp nhận NoosGuard vào hạ tầng thanh toán và ứng dụng doanh nghiệp.',
  },
  hero: {
    eyebrow: 'TRIỂN KHAI DOANH NGHIỆP',
    title: 'Hạ tầng bảo mật vận hành hài hòa cùng doanh nghiệp của bạn.',
    description:
      'NoosGuard cung cấp các năng lực mô-đun có thể tích hợp từng phần theo nhu cầu thực tế của ngân hàng, Fintech hoặc nền tảng thương mại điện tử — không yêu cầu thay thế hệ thống lõi.',
    primaryCta: 'Đặt lịch Tư vấn Kiến trúc',
    secondaryCta: 'Xem Quy trình Triển khai',
    nonReplacementBadge: 'Kiến trúc Bổ trợ · Tách bạch rõ phần Khả dụng và Lộ trình',
  },
  architecture: {
    eyebrow: 'SƠ ĐỒ KIẾN TRÚC 5 LỚP (MÔ HÌNH MỤC TIÊU C4)',
    title: 'Vị trí của NoosGuard trong hệ thống doanh nghiệp',
    description:
      'Chọn từng lớp hoặc nhấp vào từng khối thành phần để kiểm tra trách nhiệm và mức độ sẵn sàng hiện tại.',
    targetBoundaryNotice:
      'Lưu ý minh bạch: Sơ đồ dưới đây thể hiện kiến trúc mục tiêu chuẩn doanh nghiệp; mức độ sẵn sàng của từng thành phần phụ thuộc vào trạng thái triển khai thực tế.',
    allLayersTab: 'Toàn bộ 5 lớp',
    legendTitle: 'Chú giải Trạng thái Thành phần',
    inspectorPlaceholder: 'Chọn một thành phần trên sơ đồ C4 để xem ranh giới kỹ thuật và hợp đồng tích hợp.',
    layers: [
      {
        id: 'layer-1',
        code: 'LỚP 1',
        name: 'Ứng dụng Doanh nghiệp',
        description: 'Các điểm tiếp xúc nơi khách hàng thực hiện đăng nhập, xác nhận giỏ hàng và giao dịch.',
        nodes: [
          {
            id: 'c4-web',
            name: 'Ứng dụng Web & Checkout',
            role: 'Enterprise Frontend',
            status: 'AVAILABLE',
            description: 'Tích hợp luồng ký xác nhận đơn NoosID và cảm biến trang thanh toán trong tương lai.',
            boundary: 'Đã tích hợp ở sandbox: trang thẻ của Amazoo chạy ký NoosID và telemetry NoosShield.',
          },
          {
            id: 'c4-mobile',
            name: 'Ứng dụng Di động & Ngân hàng',
            role: 'iOS / Android Native',
            status: 'ROADMAP',
            description: 'Tích hợp khóa StrongBox / Secure Enclave và kiểm tra môi trường chạy RASP.',
            boundary: 'SDK di động gốc nằm trên Lộ trình chuẩn hóa theo định hướng TT 77/2025.',
          },
          {
            id: 'c4-internal',
            name: 'Dịch vụ Nội bộ Doanh nghiệp',
            role: 'Order & Session Backend',
            status: 'IN_DEVELOPMENT',
            description: 'Tính giá SKU phía máy chủ, tạo đơn và phát sinh ngữ cảnh yêu cầu tới NoosGuard.',
            boundary: 'Đòi hỏi xác thực phiên tin cậy phía máy chủ doanh nghiệp.',
          },
        ],
      },
      {
        id: 'layer-2',
        code: 'LỚP 2',
        name: 'Tầng Tích hợp (Integration)',
        description: 'Cổng giao tiếp chuẩn hóa truyền nhận ngữ cảnh giao dịch, chữ ký và chính sách.',
        nodes: [
          {
            id: 'c4-rest',
            name: 'REST API & Idempotency',
            role: 'NoosGuard API Core',
            status: 'AVAILABLE',
            description: 'Hợp đồng 6 thao tác chuẩn hóa với kiểm soát trùng requestId (HTTP 409) và snapshot chính sách.',
            boundary: 'Đang chạy sandbox với khóa theo tenant; endpoint production đa vùng thuộc Lộ trình.',
          },
          {
            id: 'c4-webhooks',
            name: 'Webhooks & Event Ingestion',
            role: 'Async Event Bus',
            status: 'AVAILABLE',
            description: 'Thu nhận sự kiện thanh toán cho cửa sổ NoosAI và gửi webhook merchant ký HMAC có thử lại.',
            boundary: 'Webhook merchant đang chạy sandbox; callback PSP raw-body và đối soát vẫn thuộc Lộ trình.',
          },
          {
            id: 'c4-auth',
            name: 'Xác thực Giữa Hệ thống',
            role: 'Service-to-Service Auth',
            status: 'AVAILABLE',
            description: 'Ranh giới tách bạch giữa phiên người dùng cuối và khóa dịch vụ phía máy chủ.',
            boundary: 'Khóa API bí mật chỉ hiển thị một lần và lưu dạng hash; trình duyệt chỉ giữ publishable key.',
          },
        ],
      },
      {
        id: 'layer-3',
        code: 'LỚP 3',
        name: 'Hạ tầng Niềm tin NoosGuard',
        description: 'Lõi xử lý định danh mật mã, suy luận rủi ro giải thích và các lớp bảo vệ mở rộng.',
        nodes: [
          {
            id: 'c4-noosid',
            name: 'NoosID Engine',
            role: 'Cryptographic Verification',
            status: 'AVAILABLE',
            description: 'Lưu khóa công khai hoạt động và xác minh chữ ký ECDSA P-256 trên thông điệp chuẩn hóa 10 trường.',
            boundary: 'Khả dụng cho khóa trình duyệt Sandbox; Hardware Attestation thuộc Lộ trình.',
          },
          {
            id: 'c4-noosai',
            name: 'NoosAI (ng-window-v1)',
            role: 'Window Risk Intelligence',
            status: 'AVAILABLE',
            description: 'Phân loại cửa sổ 5 phút thành Normal / Review / Technical kèm đóng góp đặc trưng và khóa < 5 đơn.',
            boundary: 'Đang kiểm định trên tập tổng hợp 600 cửa sổ; GNN & NoosCopilot thuộc Lộ trình.',
          },
          {
            id: 'c4-shield-pulse',
            name: 'NoosShield & NoosPulse',
            role: 'Skimmer & BIN Shield',
            status: 'AVAILABLE',
            description: 'Kiểm kê script trang thanh toán, cảnh báo can thiệp và bảo vệ vận tốc thiết bị / BIN.',
            boundary: 'Sandbox trên trang thẻ Amazoo; không phải chứng nhận PCI DSS; mở rộng Redis thuộc Lộ trình.',
          },
        ],
      },
      {
        id: 'layer-4',
        code: 'LỚP 4',
        name: 'Vận hành Doanh nghiệp (Human-Centered)',
        description: 'Không gian làm việc cho FraudOps, SecOps, quản trị cửa hàng và kiểm toán viên.',
        nodes: [
          {
            id: 'c4-fraudops',
            name: 'Bàn trực FraudOps & SecOps',
            role: 'Evidence & Triage',
            status: 'AVAILABLE',
            description: 'Đọc bản đồ bằng chứng cửa sổ, đối chiếu lý do và gửi đề xuất chính sách.',
            boundary: 'Giao diện Admin Console mô phỏng cấu trúc quản trị và bàn thử ng-window-v1.',
          },
          {
            id: 'c4-merchant-admin',
            name: 'Quản trị Cửa hàng / Tổ chức',
            role: 'Policy Approval (15m TTL)',
            status: 'AVAILABLE',
            description: 'Quyết định duyệt hoặc từ chối chính sách rà soát và giải phóng đơn hàng chờ.',
            boundary: 'Tác động qua bản chụp chính sách cho đơn mới; không sửa đơn cũ.',
          },
          {
            id: 'c4-audit',
            name: 'Kiểm toán & Quản trị Truy cập',
            role: 'RBAC & Audit Logs',
            status: 'AVAILABLE',
            description: '4 vai trò console với maker-checker được máy chủ thực thi và kho audit_event tách biệt.',
            boundary: 'Phiên mật khẩu ở sandbox; đăng nhập quản trị OIDC + MFA phần cứng vẫn thuộc Lộ trình.',
          },
        ],
      },
      {
        id: 'layer-5',
        code: 'LỚP 5',
        name: 'Hạ tầng Bên ngoài Hiện hữu',
        description: 'Các hệ thống thanh toán, định danh và giám sát sẵn có mà NoosGuard bổ trợ.',
        nodes: [
          {
            id: 'c4-psp',
            name: 'Cổng Thanh toán & Ngân hàng',
            role: 'Payment Service Providers',
            status: 'ROADMAP',
            description: 'Xử lý ủy quyền thẻ, chuyển khoản và hạch toán tiền thật.',
            boundary: 'NoosGuard không thay thế PSP; đối soát thanh toán thật thuộc lộ trình.',
          },
          {
            id: 'c4-idp',
            name: 'Hệ thống Định danh & SIEM',
            role: 'External Identity / SOC',
            status: 'ROADMAP',
            description: 'Tích hợp SSO OIDC doanh nghiệp và đẩy nhật ký bảo mật về SIEM hiện có.',
            boundary: 'Phục vụ giai đoạn triển khai phân quyền doanh nghiệp.',
          },
        ],
      },
    ],
  },
  models: {
    eyebrow: 'CÁC MÔ HÌNH TRIỂN KHAI KHÁI NIỆM',
    title: 'Linh hoạt theo giai đoạn trưởng thành của doanh nghiệp',
    description:
      'Lựa chọn cách tiếp cận phù hợp nhất với kiến trúc hiện có và lộ trình phát triển sản phẩm.',
    items: [
      {
        title: 'Tích hợp dựa trên API (API-Based Integration)',
        status: 'AVAILABLE',
        description:
          'Kết nối trực tiếp máy chủ doanh nghiệp với NoosGuard API để tạo ngữ cảnh đơn, xác minh chữ ký và truy vấn phân loại cửa sổ.',
        fitFor: 'Phù hợp với đội ngũ backend đã có luồng checkout riêng.',
      },
      {
        title: 'Tích hợp Web & Mobile SDK',
        status: 'AVAILABLE',
        description:
          'Bắt đầu với mô-đun khóa trình duyệt NoosID trên web; lộ trình mở rộng sang SDK Android StrongBox và iOS App Attest.',
        fitFor: 'Phù hợp cho doanh nghiệp muốn thay thế dần SMS OTP trên thiết bị liên kết.',
      },
      {
        title: 'Triển khai theo Mô-đun (Modular Deployment)',
        status: 'AVAILABLE',
        description:
          'Áp dụng trước NoosAI cho đội ngũ FraudOps hoặc NoosID cho luồng xác nhận đơn mà không bắt buộc kích hoạt toàn bộ bộ sản phẩm.',
        fitFor: 'Phù hợp cho giai đoạn thí điểm có đo lường baseline.',
      },
      {
        title: 'Môi trường Cô lập Theo Tenant (Dedicated / Isolated Tenant)',
        status: 'ROADMAP',
        description:
          'Kiến trúc phân tách kho dữ liệu, khóa ký và vùng suy luận riêng cho ngân hàng hoặc tổ chức tài chính quy mô lớn.',
        fitFor: 'Đang thiết kế trong lộ trình thương mại — chưa cung cấp hạ tầng chuyên biệt tự động.',
      },
    ],
  },
  workflow: {
    eyebrow: 'QUY TRÌNH TÍCH HỢP TƯƠNG TÁC',
    title: 'Năm bước đưa NoosGuard vào vận hành có kiểm soát',
    description: 'Nhấp chọn từng giai đoạn để xem yêu cầu kỹ thuật, đầu ra kỳ vọng và mô-đun tham gia.',
    requirementsLabel: 'Yêu cầu Kỹ thuật',
    outputsLabel: 'Đầu ra Bàn giao',
    modulesLabel: 'Mô-đun Liên quan',
  },
  inquiry: {
    eyebrow: 'TRAO ĐỔI KIẾN TRÚC & THÍ ĐIỂM',
    title: 'Yêu cầu Tư vấn Triển khai Doanh nghiệp',
    description:
      'Chia sẻ bối cảnh hệ thống để đội ngũ Noosforge cùng đánh giá ranh giới tích hợp và đề xuất lộ trình thí điểm phù hợp.',
    demoBanner:
      'Thông báo minh bạch: Môi trường web doanh nghiệp hiện tại chưa kết nối máy chủ gửi email/CRM. Biểu mẫu thực hiện kiểm tra hợp lệ đầy đủ và tạo biên nhận mô phỏng cục bộ thay vì giả mạo gửi thành công.',
    errorSummaryTitle: 'Vui lòng kiểm tra các thông tin còn thiếu hoặc chưa hợp lệ:',
    submitLabel: 'Tạo Hồ sơ Yêu cầu (Demo)',
    resetLabel: 'Nhập yêu cầu khác',
    fields: {
      companyName: {
        label: 'Tên Doanh nghiệp / Tổ chức *',
        placeholder: 'Ví dụ: Công ty Cổ phần Công nghệ Thanh toán...',
        requiredError: 'Vui lòng nhập tên doanh nghiệp (tối thiểu 2 ký tự).',
      },
      businessEmail: {
        label: 'Email Doanh nghiệp *',
        placeholder: 'ten.ban@doanhnghiep.vn',
        invalidError: 'Vui lòng nhập địa chỉ email doanh nghiệp hợp lệ.',
      },
      industry: {
        label: 'Lĩnh vực Hoạt động *',
        placeholder: 'Chọn lĩnh vực...',
        requiredError: 'Vui lòng chọn lĩnh vực hoạt động.',
        options: [
          { value: 'banking', label: 'Ngân hàng & Tổ chức Tín dụng' },
          { value: 'fintech', label: 'Fintech & Trung gian Thanh toán' },
          { value: 'ecommerce', label: 'Thương mại Điện tử & Bán lẻ số' },
          { value: 'digital_platform', label: 'Nền tảng Số & SaaS' },
          { value: 'other', label: 'Khác' },
        ],
      },
      role: {
        label: 'Vai trò / Chức danh *',
        placeholder: 'Ví dụ: CTO, CISO, Trưởng phòng FraudOps...',
        requiredError: 'Vui lòng nhập vai trò hoặc chức danh của bạn.',
      },
      transactionVolume: {
        label: 'Quy mô Giao dịch Ước tính',
        optionalTag: 'Không bắt buộc',
        placeholder: 'Chọn quy mô tham chiếu...',
        options: [
          { value: 'under_50k', label: 'Dưới 50.000 giao dịch / tháng' },
          { value: '50k_500k', label: '50.000 – 500.000 giao dịch / tháng' },
          { value: '500k_5m', label: '500.000 – 5 triệu giao dịch / tháng' },
          { value: 'above_5m', label: 'Trên 5 triệu giao dịch / tháng' },
        ],
      },
      integrationInterests: {
        label: 'Mô-đun Quan tâm Tích hợp *',
        requiredError: 'Vui lòng chọn ít nhất một mô-đun quan tâm.',
      },
      deploymentRequirements: {
        label: 'Nhu cầu Triển khai Trọng tâm *',
        placeholder: 'Chọn mục tiêu ưu tiên...',
        requiredError: 'Vui lòng chọn nhu cầu triển khai trọng tâm.',
        options: [
          { value: 'api_sandbox', label: 'Đánh giá Hợp đồng API & Sandbox' },
          { value: 'identity_pilot', label: 'Thí điểm Định danh Khóa Thiết bị (NoosID)' },
          { value: 'fraudops_ai', label: 'Phân tích Cửa sổ Rủi ro & FraudOps (NoosAI)' },
          { value: 'architecture_review', label: 'Tư vấn Kiến trúc Bảo mật Tổng thể' },
        ],
      },
      message: {
        label: 'Bối cảnh Hệ thống & Câu hỏi Kiến trúc *',
        placeholder:
          'Mô tả ngắn gọn kiến trúc thanh toán/xác thực hiện tại, bài toán đang gặp phải hoặc mục tiêu thí điểm...',
        minError: 'Vui lòng mô tả bối cảnh tối thiểu 20 ký tự để đội ngũ tư vấn chính xác.',
      },
    },
    receipt: {
      badge: 'BIÊN NHẬN MÔ PHỎNG CỤC BỘ · KHÔNG TRUYỀN MÁY CHỦ',
      title: 'Hồ sơ Yêu cầu Tư vấn đã được kiểm tra hợp lệ (Chế độ Demo)',
      notice:
        'Dữ liệu biểu mẫu đã vượt qua kiểm tra Zod ở trình duyệt. Không có email hay yêu cầu CRM nào được gửi đi trong phiên bản tĩnh này; vui lòng liên hệ trực tiếp architecture@noosforge.dev cho trao đổi thực tế.',
      referenceLabel: 'Mã tham chiếu cục bộ',
      timestampLabel: 'Thời điểm ghi nhận',
      summaryLabel: 'Tóm tắt nội dung đã điền',
    },
  },
};
