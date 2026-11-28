import type { SiteMessages } from '../en/site';

export const siteVi: SiteMessages = {
  meta: {
    title: 'NoosGuard — Bảo vệ từng giao dịch thẻ cho người bán',
    description:
      'NoosGuard kiểm tra từng lần thanh toán thẻ trên cửa hàng của bạn: chặn thẻ đánh cắp, bot dò thẻ, chiếm đoạt tài khoản, giải thích từng quyết định và để khách tự duyệt bằng passkey.',
  },
  hero: {
    lines: ['Mỗi giao dịch', 'đều được', 'kiểm chứng'],
    sub: 'NoosGuard đứng giữa trang thanh toán và ngân hàng của bạn. Mỗi lần quẹt thẻ được kiểm qua bốn lớp, có lý do rõ ràng, và khoản lớn do chính khách duyệt bằng passkey.',
    primary: 'Tạo tài khoản miễn phí',
    secondary: 'Xem demo trên Amazoo',
    boundary: 'Lớp bảo vệ bổ trợ. NoosGuard không phải cổng thanh toán hay ngân hàng.',
  },
  specimen: {
    title: 'Mẫu quyết định',
    synthetic: 'Dữ liệu mô phỏng từ Sandbox Lab',
    layer: 'Lớp',
    reason: 'Lý do',
    verdicts: { ALLOW: 'Cho phép', HOLD: 'Tạm giữ', DENY: 'Từ chối' },
    cases: [
      { who: 'Khách quen · điện thoại của họ', card: 'NAPAS 970436••4412', amount: '1.250.000 ₫', verdict: 'ALLOW', layer: 'Thiết bị đã gắn', reason: 'Chữ ký P-256 hợp lệ · thiết bị quen 214 ngày' },
      { who: 'Thẻ đã báo mất · máy lạ', card: 'VISA 422751••0938', amount: '6.900.000 ₫', verdict: 'DENY', layer: 'NoosPulse', reason: 'Thẻ nằm trong danh sách chặn sau khi ngân hàng báo mất' },
      { who: 'Đăng nhập lạ · đơn lớn', card: 'NAPAS 970405••1621', amount: '14.200.000 ₫', verdict: 'HOLD', layer: 'NoosID', reason: 'Chủ tài khoản đã liên kết NoosID → cần duyệt bằng passkey' },
      { who: 'Bot dò thẻ · lần thứ 7', card: 'MC 535210••7781', amount: '19.000 ₫', verdict: 'DENY', layer: 'NoosPulse', reason: '7 thẻ khác nhau từ một thiết bị trong 10 phút' },
      { who: 'Khách mới · thiết bị mới', card: 'NAPAS 970418••2290', amount: '3.400.000 ₫', verdict: 'HOLD', layer: 'NoosAI', reason: 'Điểm rủi ro 0,86 ≥ 0,80 · thiết bị 0 ngày, thẻ lần đầu' },
    ],
  },
  facts: [
    { figure: '4', label: 'lớp kiểm tra tự động mỗi giao dịch' },
    { figure: 'P-256', label: 'chữ ký thiết bị, không gửi SMS' },
    { figure: '2', label: 'người duyệt trước khi đổi mô hình AI' },
    { figure: '0 ₫', label: 'để dùng thử ở chế độ Test' },
  ],
  pipeline: {
    title: 'Một giao dịch đi qua những gì',
    sub: 'Bốn lớp kiểm tra tự động, rồi đến con người. Lớp nào dừng giao dịch, bảng điều khiển ghi đúng lớp đó cùng lý do.',
    human: 'Con người',
    steps: [
      { name: 'NoosPulse', ask: 'Có ai đang dò thẻ không?', stops: 'Bot thử nhiều thẻ, thẻ trong danh sách chặn, BIN bị dồn dập.' },
      { name: 'Gắn thiết bị', ask: 'Có đúng điện thoại của khách?', stops: 'Kẻ gian dùng tài khoản bị lộ trên máy khác.' },
      { name: 'NoosID', ask: 'Chính khách có đồng ý?', stops: 'Đơn lớn khi chủ tài khoản đã bật duyệt bằng passkey.' },
      { name: 'NoosAI', ask: 'Giao dịch này có giống gian lận?', stops: 'Mẫu rủi ro cao: tạm giữ để người xem, không tự ý từ chối.' },
      { name: 'Rà soát', ask: 'Người của bạn quyết định', stops: 'Đơn tạm giữ chờ bạn duyệt hoặc từ chối, webhook báo về cửa hàng.' },
    ],
  },
  sellers: {
    title: 'Cho người bán nhỏ, chỉ ba bước',
    sub: 'Bán trên website riêng, Haravan, Sapo hay qua mạng xã hội đều dùng được. Bắt đầu ở chế độ Test, không cần hợp đồng hay dữ liệu thẻ thật.',
    steps: [
      { title: 'Bạn bán ở đâu', body: 'Nhập tên miền, hoặc bỏ qua nếu chưa có website.' },
      { title: 'Kết nối', body: 'Dán một đoạn mã vào trang thanh toán, hoặc làm sau.' },
      { title: 'Thử ngay', body: 'Chạy một giao dịch thẻ đánh cắp thật trong chế độ Test và xem NoosGuard chặn nó.' },
    ],
    cta: 'Bắt đầu trong 2 phút',
  },
  ai: {
    title: 'AI giải thích, con người quyết định',
    sub: 'NoosAI chấm điểm từng giao dịch và nói rõ đặc trưng nào đẩy điểm lên. Mô hình chỉ có quyền tạm giữ; muốn đưa mô hình mới vào chạy, cần một người đề xuất và một người khác phê duyệt.',
    sample: 'Ví dụ giải thích · dữ liệu mô phỏng',
    score: 'Điểm rủi ro',
    features: [
      { name: 'Thiết bị mới (0 ngày)', value: 0.31 },
      { name: 'Thẻ xuất hiện lần đầu', value: 0.22 },
      { name: 'Số tiền cao so với khách', value: 0.17 },
      { name: '3 thẻ trên thiết bị / 10 phút', value: 0.12 },
      { name: 'Khách chưa liên kết NoosID', value: 0.04 },
    ],
    outcome: 'Kết quả: tạm giữ chờ rà soát (ngưỡng 0,80)',
  },
  developers: {
    title: 'Một lời gọi API từ máy chủ của bạn',
    sub: 'REST, khóa test và live tách biệt, idempotency, webhook ký HMAC. SDK trình duyệt ký đơn bằng khóa thiết bị.',
    copy: 'Sao chép',
    copied: 'Đã chép',
    docs: 'Xem tài liệu API',
  },
  modules: {
    title: 'Năm mô-đun, trạng thái nói thật',
  },
  statusPage: {
    title: 'Trạng thái NoosGuard',
    subtitle: 'Kiểm tra trực tiếp mọi địa chỉ công khai, mỗi 10 phút từ máy chủ. Số liệu chỉ đến từ các lần kiểm tra đó.',
    up: 'Hoạt động bình thường',
    down: 'Gián đoạn',
    noData: 'Chưa có dữ liệu',
    uptime: '{p} uptime · 24 giờ',
    uptime7: '{p} · 7 ngày',
    latency: 'TB {ms} ms',
    updated: 'Cập nhật {when}',
    note: 'Trong giai đoạn demo, NoosGuard chạy trên một máy duy nhất; gián đoạn hiển thị ở đây là thật.',
  },
  close: {
    title: 'Bảo vệ cửa hàng của bạn ngay hôm nay',
    sub: 'Tài khoản Test miễn phí. Khi sẵn sàng, chuyển sang Live với khóa riêng.',
    primary: 'Tạo tài khoản miễn phí',
    secondary: 'Đăng nhập',
  },
};
