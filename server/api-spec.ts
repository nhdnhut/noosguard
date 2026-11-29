/* The /v1 API, described once. Used by the API reference and the explorer in
   the dashboard (Developers), and checked by a contract test against the real
   routes: every route is documented and every documented route exists. */

export type Auth = 'secret' | 'publishable';
export interface Endpoint {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  auth: Auth;
  group: 'checkout' | 'sessions' | 'devices' | 'noosid' | 'risk' | 'events' | 'browser';
  summary: { en: string; vi: string };
  body?: Record<string, unknown>;
  query?: Record<string, string>;
  response: Record<string, unknown>;
  errors: string[];
  /** Safe to try from the explorer (test mode only, no browser-only flow). */
  explorer: boolean;
}

const SESSION = {
  id: '3f6c1e7a-…',
  orderRef: 'A-1001',
  amountCents: 450000,
  currency: 'VND',
  customerRef: 'user:42',
  status: 'CREATED',
  verdict: null,
  reasons: [],
  canonical: { approve: 'noosguard:v1|approve|…', deny: 'noosguard:v1|deny|…' },
  expiresAt: '2026-12-01T10:15:00.000Z',
  livemode: false,
};

export const API: Endpoint[] = [
  {
    id: 'pages.create',
    method: 'POST',
    path: '/v1/checkout/pages',
    auth: 'secret',
    group: 'checkout',
    summary: {
      en: 'Create a hosted protected checkout page. Send the shopper to `url`; they come back to returnUrl (or cancelUrl) with a signed result you verify before charging.',
      vi: 'Tạo trang thanh toán được bảo vệ do NoosGuard host. Chuyển khách tới `url`; khách quay lại returnUrl (hoặc cancelUrl) kèm kết quả có chữ ký để bạn kiểm tra trước khi trừ tiền.',
    },
    body: { orderRef: 'A-1001', amountCents: 450000, currency: 'VND', customerRef: 'user:42', returnUrl: 'https://shop.example/checkout/done', cancelUrl: 'https://shop.example/cart', locale: 'vi' },
    response: { id: 'pg_…', url: 'https://site.noosguard.workers.dev/pay/pg_…', sessionId: '3f6c1e7a-…', expiresAt: '…' },
    errors: ['invalid_request', 'return_url_not_allowed', 'webhook_secret_missing', 'unauthorized'],
    explorer: true,
  },
  {
    id: 'sessions.create',
    method: 'POST',
    path: '/v1/sessions',
    auth: 'secret',
    group: 'sessions',
    summary: {
      en: 'Open a protected session before charging. Amount and customer come from your server. In test mode, customerRef test_deny_* / test_hold_* / test_allow_* and amount 1337 force outcomes.',
      vi: 'Mở phiên bảo vệ trước khi trừ tiền. Số tiền và khách hàng do server của bạn cung cấp. Ở chế độ test, customerRef test_deny_* / test_hold_* / test_allow_* và số tiền 1337 ép ra kết quả tương ứng.',
    },
    body: { orderRef: 'A-1001', amountCents: 450000, currency: 'VND', customerRef: 'user:42', deviceRef: 'dev_…', customerEmail: 'lan@example.com' },
    response: { session: SESSION, device: { enrolled: false }, pulse: null, risk: { score: 0.04, model: 'ng-txn-…' }, noosid: { linked: false } },
    errors: ['invalid_request', 'idempotency_conflict', 'unauthorized', 'rate_limited'],
    explorer: true,
  },
  {
    id: 'sessions.get',
    method: 'GET',
    path: '/v1/sessions/:id',
    auth: 'secret',
    group: 'sessions',
    summary: { en: 'Read a session: verdict, reasons, review status.', vi: 'Đọc một phiên: kết quả, lý do, trạng thái xét duyệt.' },
    response: { ...SESSION, status: 'DECIDED', verdict: 'ALLOW', reasons: ['signature_valid'], review: null },
    errors: ['not_found', 'unauthorized'],
    explorer: true,
  },
  {
    id: 'sessions.explain',
    method: 'GET',
    path: '/v1/sessions/:id/explain',
    auth: 'secret',
    group: 'sessions',
    summary: { en: 'Why this decision: each layer, the model’s top factors and a plain-language explanation (advice only).', vi: 'Vì sao có quyết định này: từng lớp, các yếu tố chính của mô hình và lời giải thích dễ hiểu (chỉ để tham khảo).' },
    query: { locale: 'vi | en' },
    response: { sessionId: '…', verdict: 'HOLD', layers: [{ layer: 'device', state: 'pass' }], model: { version: 'ng-txn-…', risk: 0.91, threshold: 0.8, factors: [{ feature: 'deviceCards10m', contribution: 2.1 }] }, explanation: { source: 'model', summary: '…' } },
    errors: ['not_found', 'unauthorized'],
    explorer: true,
  },
  {
    id: 'sessions.decide',
    method: 'POST',
    path: '/v1/sessions/:id/decide',
    auth: 'secret',
    group: 'sessions',
    summary: { en: 'Submit the shopper’s device signature over canonical.approve (or deny). noosguard.js produces it in the browser.', vi: 'Gửi chữ ký thiết bị của khách trên canonical.approve (hoặc deny). noosguard.js tạo chữ ký này trong trình duyệt.' },
    body: { action: 'approve', signature: 'base64url P-256 signature' },
    response: { ...SESSION, status: 'DECIDED', verdict: 'ALLOW', reasons: ['signature_valid'] },
    errors: ['invalid_request', 'conflict', 'noosid_required', 'not_found'],
    explorer: false,
  },
  {
    id: 'sessions.review',
    method: 'POST',
    path: '/v1/sessions/:id/merchant-decision',
    auth: 'secret',
    group: 'sessions',
    summary: { en: 'Release or reject a held session from your own back office (same effect as the dashboard).', vi: 'Cho đi tiếp hoặc từ chối một phiên đang giữ từ hệ thống quản trị của bạn (giống thao tác trên dashboard).' },
    body: { decision: 'release', note: 'Customer confirmed by phone' },
    response: { ...SESSION, status: 'DECIDED', verdict: 'HOLD', review: { status: 'RELEASED' } },
    errors: ['conflict', 'not_found'],
    explorer: true,
  },
  {
    id: 'sessions.payment',
    method: 'POST',
    path: '/v1/sessions/:id/payment',
    auth: 'secret',
    group: 'sessions',
    summary: { en: 'Link your payment provider’s id (pi_…, capture id) so disputes reach the right session.', vi: 'Gắn mã giao dịch của nhà cung cấp thanh toán (pi_…, capture id) để khiếu nại tìm đúng phiên.' },
    body: { paymentRef: 'pi_3Q…' },
    response: { ok: true, paymentRef: 'pi_3Q…', outcomesApplied: 0 },
    errors: ['invalid_request', 'not_found', 'conflict'],
    explorer: true,
  },
  {
    id: 'devices.enroll',
    method: 'POST',
    path: '/v1/devices/enroll',
    auth: 'secret',
    group: 'devices',
    summary: { en: 'Bind the shopper’s browser key (public JWK from noosguard.js) to a customer.', vi: 'Gắn khóa trình duyệt của khách (public JWK từ noosguard.js) với một khách hàng.' },
    body: { customerRef: 'user:42', publicJwk: { kty: 'EC', crv: 'P-256', x: '…', y: '…' } },
    response: { deviceId: '…', thumbprint: '…', enrolledAt: '…', alreadyEnrolled: false },
    errors: ['invalid_request', 'invalid_key'],
    explorer: false,
  },
  {
    id: 'devices.unlink',
    method: 'POST',
    path: '/v1/devices/unlink',
    auth: 'secret',
    group: 'devices',
    summary: { en: 'Unlink the customer’s device (lost phone). A new device bound within 24 h is held for review.', vi: 'Gỡ thiết bị của khách (mất máy). Thiết bị mới gắn trong 24 giờ sẽ bị giữ để xét duyệt.' },
    body: { customerRef: 'user:42' },
    response: { unlinked: true },
    errors: ['invalid_request'],
    explorer: true,
  },
  {
    id: 'noosid.link',
    method: 'POST',
    path: '/v1/noosid/link-codes',
    auth: 'secret',
    group: 'noosid',
    summary: { en: 'A one-time link/QR the shopper opens to link their NoosID; their payments are then approved with a passkey.', vi: 'Mã/QR dùng một lần để khách liên kết NoosID; từ đó thanh toán được duyệt bằng passkey.' },
    body: { customerRef: 'user:42' },
    response: { code: '…', url: 'https://id.noosguard.workers.dev/id/link/…', qrUrl: '…', expiresAt: '…' },
    errors: ['invalid_request'],
    explorer: true,
  },
  {
    id: 'noosid.status',
    method: 'GET',
    path: '/v1/noosid/customers/:customerRef',
    auth: 'secret',
    group: 'noosid',
    summary: { en: 'Whether this customer has linked NoosID.', vi: 'Khách hàng này đã liên kết NoosID chưa.' },
    response: { linked: false },
    errors: [],
    explorer: true,
  },
  {
    id: 'customers.risk',
    method: 'GET',
    path: '/v1/customers/:ref/risk',
    auth: 'secret',
    group: 'risk',
    summary: { en: 'A customer’s history: devices, cards, recent decisions and labels.', vi: 'Lịch sử của một khách hàng: thiết bị, thẻ, quyết định gần đây và nhãn.' },
    response: { customerRef: 'user:42', devices: 1, cards: 2, sessions: [] },
    errors: ['unauthorized'],
    explorer: true,
  },
  {
    id: 'risk.overview',
    method: 'GET',
    path: '/v1/risk/overview',
    auth: 'secret',
    group: 'risk',
    summary: { en: 'Totals for your business: sessions by verdict, holds waiting, blocked devices.', vi: 'Số liệu tổng của doanh nghiệp: phiên theo kết quả, đơn đang giữ, thiết bị bị chặn.' },
    response: { sessions: 120, allow: 100, hold: 12, deny: 8, pendingReview: 3, blocked_devices: 2 },
    errors: [],
    explorer: true,
  },
  {
    id: 'protection.get',
    method: 'GET',
    path: '/v1/protection',
    auth: 'secret',
    group: 'risk',
    summary: { en: 'Your protection settings, including the fail mode to apply when NoosGuard is unreachable.', vi: 'Cài đặt bảo vệ, gồm fail mode áp dụng khi không kết nối được NoosGuard.' },
    response: { failMode: 'open', preset: 'balanced', livemode: false },
    errors: [],
    explorer: true,
  },
  {
    id: 'policy.get',
    method: 'GET',
    path: '/v1/policy',
    auth: 'secret',
    group: 'risk',
    summary: { en: 'Active policies (approved by your team) and velocity settings, for an offline snapshot.', vi: 'Các chính sách đang áp dụng (đã được nhóm bạn duyệt) và cấu hình tốc độ, để lưu bản chụp khi offline.' },
    response: { livemode: false, snapshotMinutes: 15, policies: [], pulse: {} },
    errors: [],
    explorer: true,
  },
  {
    id: 'events.report',
    method: 'POST',
    path: '/v1/events',
    auth: 'secret',
    group: 'events',
    summary: { en: 'Tell NoosGuard what the bank said (approved / declined). Declines teach the velocity rules and the model.', vi: 'Báo cho NoosGuard kết quả từ ngân hàng (chấp nhận / từ chối). Các lần từ chối giúp quy tắc tốc độ và mô hình học.' },
    body: { outcome: 'declined', orderRef: 'A-1001', deviceRef: 'dev_…', cardBin: '411111', cardLast4: '1111', declineCode: 'do_not_honor', amountCents: 450000 },
    response: { ok: true },
    errors: ['invalid_request'],
    explorer: true,
  },
  {
    id: 'pulse.check',
    method: 'POST',
    path: '/v1/pulse/check',
    auth: 'secret',
    group: 'events',
    summary: { en: 'Velocity check for a card on a device before you even create the session.', vi: 'Kiểm tra tốc độ của một thẻ trên một thiết bị, trước cả khi tạo phiên.' },
    body: { cardBin: '411111', cardFingerprint: 'fp_0123456789', deviceRef: 'dev_…' },
    response: { verdict: 'PASS', reasons: [] },
    errors: ['invalid_request'],
    explorer: true,
  },
  {
    id: 'shield.beacon',
    method: 'POST',
    path: '/v1/shield/beacon',
    auth: 'publishable',
    group: 'browser',
    summary: { en: 'Page-integrity telemetry from shield.js (browser; publishable key + allowed origin).', vi: 'Dữ liệu toàn vẹn trang từ shield.js (trình duyệt; khóa công khai + origin được phép).' },
    response: { ok: true },
    errors: ['forbidden'],
    explorer: false,
  },
  {
    id: 'shield.device',
    method: 'POST',
    path: '/v1/shield/device',
    auth: 'publishable',
    group: 'browser',
    summary: { en: 'Device location ping from noosguard.js (country/city from the edge, never page contents).', vi: 'Tín hiệu vị trí thiết bị từ noosguard.js (quốc gia/thành phố từ edge, không bao giờ đọc nội dung trang).' },
    response: {},
    errors: ['forbidden', 'rate_limited'],
    explorer: false,
  },
  {
    id: 'shield.csp',
    method: 'POST',
    path: '/v1/shield/csp',
    auth: 'publishable',
    group: 'browser',
    summary: { en: 'CSP violation reports from your checkout page.', vi: 'Báo cáo vi phạm CSP từ trang thanh toán của bạn.' },
    response: {},
    errors: ['forbidden'],
    explorer: false,
  },
];

/** "/v1/sessions/:id" → matcher for a concrete path. */
export function endpointFor(method: string, path: string) {
  return API.find((e) => {
    if (e.method !== method) return false;
    const re = new RegExp(`^${e.path.replace(/:[A-Za-z]+/g, '[^/]+')}$`);
    return re.test(path);
  });
}

export const WEBHOOK_EVENTS = [
  { event: 'session.held', data: { sessionId: '…', orderRef: 'A-1001', paymentRef: null, reasons: ['settings:hold above 10000000 (amount 12000000)'] } },
  { event: 'session.released', data: { sessionId: '…', orderRef: 'A-1001', paymentRef: null, note: null, reviewedBy: '…' } },
  { event: 'session.rejected', data: { sessionId: '…', orderRef: 'A-1001', paymentRef: null, note: null, reviewedBy: '…' } },
  { event: 'policy.activated', data: { proposalId: '…', kind: 'HOLD_ABOVE_AMOUNT', minutes: 15 } },
  { event: 'ping', data: { by: 'owner@shop.example' } },
] as const;
export type WebhookEventName = (typeof WEBHOOK_EVENTS)[number]['event'];
