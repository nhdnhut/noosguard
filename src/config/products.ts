import type { ProductSpec } from '../types/product';

/* The five NoosGuard modules as they run today. Every capability listed here
   is live in production and visible in the dashboard; limits are stated as
   limits, not as plans. */

export const PRODUCT_CATALOG: ProductSpec[] = [
  {
    id: 'noosid',
    slug: 'noosid',
    name: 'NoosID',
    tagline: { vi: 'Khách tự xác nhận giao dịch của mình', en: 'Shoppers confirm their own payments' },
    shortDescription: {
      vi: 'Mỗi thanh toán được ký bằng khóa thiết bị của khách, hoặc duyệt bằng passkey trong app NoosID. Không SMS OTP.',
      en: 'Each payment is signed by the shopper’s device key, or approved with a passkey in the NoosID app. No SMS OTP.',
    },
    fullDescription: {
      vi: 'Trình duyệt của khách tạo khóa ECDSA P-256 không thể xuất ra và ký đúng đơn hàng, số tiền và tiền tệ do server của shop gửi; NoosGuard kiểm chữ ký trước khi cho phép. Khách đã liên kết NoosID duyệt trên điện thoại bằng passkey (WebAuthn), với thông báo đẩy và mã khôi phục dùng một lần.',
      en: 'The shopper’s browser creates a non-extractable ECDSA P-256 key and signs exactly the order, amount and currency the shop’s server sent; NoosGuard checks the signature before allowing. Shoppers who linked NoosID approve on their phone with a passkey (WebAuthn), with push notifications and single-use recovery codes.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Đang chạy cho mọi doanh nghiệp: khóa thiết bị, app NoosID với passkey, thông báo đẩy và mã liên kết.',
      en: 'Live for every business: device keys, the NoosID app with passkeys, push notifications and link codes.',
    },
    releaseStage: 'SDK 1.3.0 · NoosID app',
    intendedAudience: [
      { vi: 'Shop online và sàn thương mại', en: 'Online shops and marketplaces' },
      { vi: 'Ví điện tử và tổ chức tài chính', en: 'Wallets and financial institutions' },
      { vi: 'Người mua muốn tự kiểm soát thanh toán', en: 'Shoppers who want control of their payments' },
    ],
    capabilities: [
      {
        id: 'device-keys',
        title: { vi: 'Khóa thiết bị không xuất được', en: 'Non-extractable device keys' },
        detail: {
          vi: 'Khóa riêng nằm trong IndexedDB với extractable=false; mỗi khách có một khóa hoạt động, gỡ liên kết thì khóa bị thu hồi.',
          en: 'The private key lives in IndexedDB with extractable=false; each customer has one active key, and unlinking revokes it.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'canonical-signing',
        title: { vi: 'Ký đúng nội dung giao dịch', en: 'Signs the exact transaction' },
        detail: {
          vi: 'Chữ ký phủ phiên bản, doanh nghiệp, phiên, mã đơn, số tiền, tiền tệ, khách, nonce, hạn dùng và quyết định. Số tiền do server của shop cấp; trình duyệt không sửa được.',
          en: 'The signature covers version, business, session, order, amount, currency, customer, nonce, expiry and decision. The amount comes from the shop’s server; the browser cannot change it.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'passkeys',
        title: { vi: 'App NoosID với passkey', en: 'The NoosID app with passkeys' },
        detail: {
          vi: 'Tài khoản chỉ dùng passkey (điện thoại, laptop, khóa bảo mật); challenge là băm của nội dung giao dịch; thông báo đẩy; mã khôi phục dùng một lần.',
          en: 'Passkey-only accounts (phone, laptop, security key); the challenge is the hash of the transaction text; push notifications; single-use recovery codes.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'hosted',
        title: { vi: 'Trang xác nhận do NoosGuard host', en: 'Hosted confirmation page' },
        detail: {
          vi: 'Shop không muốn tự làm phần trình duyệt có thể chuyển khách sang /pay/:id; khách quay về kèm kết quả có chữ ký, kiểm bằng verifyReturn trong SDK.',
          en: 'Shops that don’t want to build the browser part send the shopper to /pay/:id; the shopper returns with a signed result, checked with verifyReturn in the SDK.',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'Khóa trình duyệt gắn với hồ sơ trình duyệt, không phải một con chip phần cứng; xóa dữ liệu trình duyệt thì khách liên kết lại.',
        en: 'A browser key is bound to the browser profile, not a hardware chip; clearing browser data means the shopper links again.',
      },
      {
        vi: 'Khôi phục khi mất thiết bị dùng mã khôi phục hoặc passkey khác, không bao giờ dùng SMS OTP.',
        en: 'Lost-device recovery uses a recovery code or another passkey, never SMS OTP.',
      },
    ],
    route: '/products/noosid',
  },
  {
    id: 'noosai',
    slug: 'noosai',
    name: 'NoosAI',
    tagline: { vi: 'Rủi ro có giải thích, con người quyết định', en: 'Explained risk, people decide' },
    shortDescription: {
      vi: 'Mô hình riêng cho từng doanh nghiệp, học từ nhãn của chính họ, kèm lý do cho mỗi điểm số và mạng lưới giao dịch.',
      en: 'A model per business, trained on that business’s own labels, with reasons for every score and a transaction network.',
    },
    fullDescription: {
      vi: 'NoosAI chấm điểm mỗi giao dịch bằng mô hình champion của doanh nghiệp (cây tăng cường gradient hoặc logistic), giữ lại đơn vượt ngưỡng cho người xét và chỉ ra các yếu tố đẩy điểm lên. Mô hình mới học từ xét duyệt, khiếu nại và hoàn tiền, chạy song song (shadow) và chỉ thành champion khi hai người đồng ý. Đồ thị khách–thiết bị–thẻ tìm các vòng gian lận; mọi phân tích là thống kê có thể kiểm lại, không có LLM, không dữ liệu nào rời hệ thống.',
      en: 'NoosAI scores every payment with the business’s champion model (gradient-boosted trees or logistic), holds those above the threshold for a person, and shows what pushed the score up. New models learn from reviews, disputes and refunds, run in shadow, and become champion only when two people agree. A customer–device–card graph finds fraud rings; every analysis is checkable statistics, with no LLM and no data leaving the system.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Đang chạy: chấm điểm, giải thích, huấn luyện lại, shadow, duyệt hai người, giám sát độ lệch, mạng lưới giao dịch và Sandbox Lab.',
      en: 'Live: scoring, explanations, retraining, shadow, two-person promotion, drift monitoring, the transaction network and Sandbox Lab.',
    },
    releaseStage: 'GBDT + logistic · per business',
    intendedAudience: [
      { vi: 'Đội xử lý gian lận', en: 'Fraud operations teams' },
      { vi: 'Chủ shop cần biết vì sao một đơn bị giữ', en: 'Shop owners who need to know why an order was held' },
      { vi: 'Kiểm toán và tuân thủ', en: 'Audit and compliance' },
    ],
    capabilities: [
      {
        id: 'per-business',
        title: { vi: 'Mô hình riêng, nhãn riêng', en: 'Own model, own labels' },
        detail: {
          vi: 'Mỗi doanh nghiệp có mô hình test và live riêng; nhãn đến từ người xét duyệt, khiếu nại của ngân hàng, hoàn tiền và chính khách hàng.',
          en: 'Each business has its own test and live models; labels come from reviewers, issuer disputes, refunds and shoppers themselves.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'explain',
        title: { vi: 'Lý do cho mỗi điểm số', en: 'Reasons for every score' },
        detail: {
          vi: 'Mỗi giao dịch hiện các yếu tố đóng góp lớn nhất và các bước quyết định; trang “NoosAI quyết định thế nào” cộng dồn theo tuần.',
          en: 'Each payment shows its largest contributing factors and decision steps; “How NoosAI decides” sums them by week.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'governance',
        title: { vi: 'Shadow và duyệt hai người', en: 'Shadow and two-person promotion' },
        detail: {
          vi: 'Mô hình mới chấm song song với champion trên giao dịch thật; người đề xuất không thể tự duyệt. Độ lệch dữ liệu được theo dõi.',
          en: 'New models score alongside the champion on real traffic; the proposer cannot approve their own model. Data drift is monitored.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'network',
        title: { vi: 'Mạng lưới giao dịch', en: 'Transaction network' },
        detail: {
          vi: 'Khách nối qua thiết bị và thẻ dùng chung; tìm cụm, vòng gian lận và lan truyền rủi ro từ khách bị gắn nhãn (personalised PageRank).',
          en: 'Customers linked by shared devices and cards; clusters, fraud rings and risk spreading from labelled customers (personalised PageRank).',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'Doanh nghiệp mới chưa có nhãn thì quy tắc và chữ ký quyết định cho tới khi đủ dữ liệu huấn luyện.',
        en: 'A new business with no labels is decided by rules and signatures until there is enough data to train.',
      },
      {
        vi: 'NoosAI gợi ý; chặn khách hay mở vụ việc từ một cụm luôn cần một người bấm.',
        en: 'NoosAI suggests; blocking customers or opening a case from a cluster always needs a person to click.',
      },
    ],
    route: '/products/noosai',
  },
  {
    id: 'api',
    slug: 'api',
    name: 'NoosGuard API',
    tagline: { vi: 'Nối vào cổng thanh toán bạn đang dùng', en: 'Works with the payment provider you already use' },
    shortDescription: {
      vi: 'API /v1, SDK Node, plugin WooCommerce, webhook có chữ ký và trang thanh toán host sẵn. Không thay cổng thanh toán.',
      en: 'The /v1 API, a Node SDK, a WooCommerce plugin, signed webhooks and hosted pages. It does not replace your payment provider.',
    },
    fullDescription: {
      vi: 'Server của shop mở phiên NoosGuard trước khi thu tiền, nhận ALLOW / HOLD / DENY, rồi gắn mã thanh toán của Stripe hay PayPal vào phiên. Khiếu nại và hoàn tiền từ cổng thanh toán quay về NoosGuard qua connector có chữ ký, thành nhãn và vụ việc. Webhook ký HMAC với xoay vòng khóa có thời gian ân hạn.',
      en: 'The shop’s server opens a NoosGuard session before charging, gets ALLOW / HOLD / DENY, then attaches the Stripe or PayPal payment id. Disputes and refunds from the payment provider come back through signed connectors and become labels and cases. Webhooks are HMAC-signed with key rotation and a grace period.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Đang chạy với Amazoo (Stripe), cửa hàng merch (Stripe) và một shop WooCommerce.',
      en: 'Running with Amazoo (Stripe), the merch store (Stripe) and a WooCommerce shop.',
    },
    releaseStage: '/v1 · SDK 1.3.0 · WooCommerce',
    intendedAudience: [
      { vi: 'Lập trình viên của shop', en: 'Shop developers' },
      { vi: 'Nền tảng thương mại và PSP', en: 'Commerce platforms and PSPs' },
      { vi: 'Shop nhỏ dùng WooCommerce', en: 'Small shops on WooCommerce' },
    ],
    capabilities: [
      {
        id: 'keys',
        title: { vi: 'Khóa test và live tách biệt', en: 'Separate test and live keys' },
        detail: {
          vi: 'Khóa bí mật chỉ hiện một lần và lưu dưới dạng hash; đổi khóa không làm gián đoạn; giới hạn tốc độ theo khóa.',
          en: 'Secret keys are shown once and stored hashed; rolling a key causes no downtime; rate limits per key.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'connectors',
        title: { vi: 'Connector Stripe và PayPal', en: 'Stripe and PayPal connectors' },
        detail: {
          vi: 'Webhook của cổng thanh toán được kiểm chữ ký trên raw body; khiếu nại thành nhãn gian lận và mở vụ việc.',
          en: 'Payment-provider webhooks are verified on the raw body; disputes become fraud labels and open cases.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'developers',
        title: { vi: 'Công cụ cho lập trình viên', en: 'Developer tools' },
        detail: {
          vi: 'Gọi thử API bằng khóa test 10 phút, xem và gửi lại webhook, giá trị sandbox cho kết quả cố định, checklist go-live.',
          en: 'An API explorer with a 10-minute test key, webhook inspection and replay, sandbox values for fixed outcomes, a go-live checklist.',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'NoosGuard không giữ hay chuyển tiền; thu tiền vẫn do cổng thanh toán của bạn.',
        en: 'NoosGuard never holds or moves money; your payment provider still charges the card.',
      },
      {
        vi: 'Plugin WooCommerce hỗ trợ trang thanh toán cổ điển (shortcode), chưa hỗ trợ checkout dạng block.',
        en: 'The WooCommerce plugin supports the classic (shortcode) checkout, not the block checkout.',
      },
    ],
    route: '/products/api',
  },
  {
    id: 'noosshield',
    slug: 'noosshield',
    name: 'NoosShield',
    tagline: { vi: 'Canh trang thanh toán khỏi script lạ', en: 'Watches the payment page for foreign scripts' },
    shortDescription: {
      vi: 'Kiểm kê mọi script trên trang thanh toán, báo động khi có script, iframe hay form action mới, và nhận báo cáo CSP.',
      en: 'Inventories every script on the payment page, alerts on new scripts, iframes or form actions, and receives CSP reports.',
    },
    fullDescription: {
      vi: 'Tường lửa trên server không thấy được JavaScript của bên thứ ba đọc số thẻ trong trình duyệt. Cảm biến NoosShield chạy trên trang thanh toán, gửi danh sách script (kèm hash và SRI) và theo dõi thay đổi DOM bằng MutationObserver; script chưa được cấp phép hoặc đổi hash sinh cảnh báo. Báo cáo CSP của trình duyệt cũng về cùng một chỗ.',
      en: 'A server firewall cannot see third-party JavaScript reading card numbers in the browser. The NoosShield sensor runs on the payment page, reports its scripts (with hash and SRI) and watches DOM changes with a MutationObserver; unauthorised or changed scripts raise alerts. Browser CSP reports land in the same place.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Đang chạy trên trang thanh toán của Amazoo, với CSP nonce bắt buộc báo vi phạm về NoosShield.',
      en: 'Running on Amazoo’s payment pages, with an enforced nonce CSP reporting violations to NoosShield.',
    },
    releaseStage: 'Sensor + CSP reports',
    intendedAudience: [
      { vi: 'Shop có trang nhập thẻ', en: 'Shops with a card entry page' },
      { vi: 'Đội bảo mật và tuân thủ PCI', en: 'Security and PCI compliance teams' },
    ],
    capabilities: [
      {
        id: 'inventory',
        title: { vi: 'Kiểm kê và cấp phép script', en: 'Script inventory and authorisation' },
        detail: {
          vi: 'Mọi script trên trang thanh toán được ghi lại với nguồn và hash; bạn cấp phép từng script trong dashboard.',
          en: 'Every script on the payment page is recorded with its source and hash; you authorise each one in the dashboard.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'tamper',
        title: { vi: 'Phát hiện thay đổi', en: 'Tamper detection' },
        detail: {
          vi: 'Script mới, script đổi hash, iframe mới, form action bị đổi và listener lạ trên ô nhập đều sinh cảnh báo có mức độ.',
          en: 'New scripts, changed hashes, new iframes, changed form actions and unexpected input listeners each raise a graded alert.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'csp',
        title: { vi: 'Nhận báo cáo CSP', en: 'CSP report intake' },
        detail: {
          vi: 'Trình duyệt gửi vi phạm Content-Security-Policy về NoosShield theo khóa công khai của shop.',
          en: 'Browsers send Content-Security-Policy violations to NoosShield under the shop’s publishable key.',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'Ánh xạ theo tinh thần PCI DSS 6.4.3 và 11.6.1; NoosShield không phải chứng nhận PCI DSS.',
        en: 'Mapped to the intent of PCI DSS 6.4.3 and 11.6.1; NoosShield is not a PCI DSS certification.',
      },
      {
        vi: 'Cảm biến cần được nạp trên trang thanh toán; trang không có cảm biến thì không được giám sát.',
        en: 'The sensor must be loaded on the payment page; pages without it are not watched.',
      },
    ],
    route: '/products/noosshield',
  },
  {
    id: 'noospulse',
    slug: 'noospulse',
    name: 'NoosPulse',
    tagline: { vi: 'Chặn dò thẻ trước khi thu tiền', en: 'Stops card testing before the charge' },
    shortDescription: {
      vi: 'Đếm theo thiết bị và dải BIN trong cửa sổ trượt; chặn hoặc yêu cầu xác nhận trước khi thẻ được gửi đi ủy quyền.',
      en: 'Counts by device and BIN range in sliding windows; blocks or asks for confirmation before the card goes for authorisation.',
    },
    fullDescription: {
      vi: 'Bot dò thẻ né quy tắc theo từng số thẻ bằng cách xoay hàng trăm thẻ trong cùng dải BIN. NoosPulse đếm số thẻ khác nhau trên một thiết bị, số lần thử trên một BIN và số lần thanh toán của một thiết bị; vượt ngưỡng thì BLOCK hoặc CHALLENGE (khách xác nhận qua NoosID). Mỗi lần chặn có thể kích hoạt playbook đã duyệt.',
      en: 'Card-testing bots dodge per-card rules by rotating hundreds of cards across one BIN range. NoosPulse counts distinct cards per device, attempts per BIN and payment attempts per device; above the limit it answers BLOCK or CHALLENGE (the shopper confirms via NoosID). Each block can trigger an approved playbook.',
    },
    status: 'AVAILABLE',
    statusNote: {
      vi: 'Đang chạy cho mọi doanh nghiệp; ngưỡng chỉnh được ở Shield & Pulse; thử tấn công giả lập bằng Sandbox Lab.',
      en: 'Live for every business; limits are adjustable in Shield & Pulse; try simulated attacks with Sandbox Lab.',
    },
    releaseStage: 'Device + BIN windows',
    intendedAudience: [
      { vi: 'Shop bị dò thẻ', en: 'Shops hit by card testing' },
      { vi: 'Đội vận hành thanh toán', en: 'Payment operations teams' },
    ],
    capabilities: [
      {
        id: 'windows',
        title: { vi: 'Cửa sổ trượt theo thiết bị và BIN', en: 'Device and BIN sliding windows' },
        detail: {
          vi: 'Mặc định: 4 thẻ khác nhau trên một thiết bị trong 10 phút thì chặn; 12 lần thử trên một BIN trong 1 phút thì yêu cầu xác nhận. Bạn tự đặt ngưỡng.',
          en: 'Defaults: 4 distinct cards on one device in 10 minutes blocks; 12 attempts on one BIN in 1 minute asks for confirmation. You set the limits.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'bots',
        title: { vi: 'Tốc độ thanh toán của thiết bị', en: 'Device payment velocity' },
        detail: {
          vi: 'Một thiết bị thanh toán quá nhiều lần trong một phút bị yêu cầu xác nhận; gấp đôi giới hạn thì bị chặn.',
          en: 'A device paying too often within a minute is asked to confirm; twice the limit is blocked.',
        },
        status: 'AVAILABLE',
      },
      {
        id: 'lab',
        title: { vi: 'Playbook và Sandbox Lab', en: 'Playbooks and Sandbox Lab' },
        detail: {
          vi: 'Lượt chặn có thể tự thêm thiết bị vào danh sách chặn qua playbook đã duyệt; Sandbox Lab giả lập botnet để xem ngưỡng hoạt động ra sao.',
          en: 'Blocks can add the device to the block list through an approved playbook; Sandbox Lab simulates botnets so you can see how the limits behave.',
        },
        status: 'AVAILABLE',
      },
    ],
    boundaries: [
      {
        vi: 'Khi bot và khách thật dùng chung một dải BIN, một phần khách thật có thể bị yêu cầu xác nhận trong lúc bị tấn công.',
        en: 'When bots and real shoppers share one BIN range, some real shoppers may be asked to confirm during an attack.',
      },
    ],
    route: '/products/noospulse',
  },
];

export function getProductById(id: ProductSpec['id']): ProductSpec {
  const found = PRODUCT_CATALOG.find((item) => item.id === id);
  if (!found) throw new Error(`Unknown product id: ${id}`);
  return found;
}
