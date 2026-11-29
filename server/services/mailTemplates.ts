/* Email templates. Every message is rendered from one layout into HTML (tables
   and inline styles, so Gmail, Outlook and Apple Mail show the same thing) and
   a plain-text twin. All values are escaped; links are absolute https URLs
   built by the server. Vietnamese and English. */

export type MailLocale = 'vi' | 'en';
export type MailKind =
  | 'welcome'
  | 'password_reset'
  | 'password_changed'
  | 'new_signin'
  | 'twofa_on'
  | 'twofa_off'
  | 'twofa_reset'
  | 'inquiry_receipt'
  | 'inquiry_staff'
  | 'case_overdue'
  | 'case_mention'
  | 'alert'
  | 'test';

type Fact = [string, string];
type Tone = 'info' | 'ok' | 'warn' | 'danger';
interface Block {
  tone: Tone;
  preheader: string;
  eyebrow: string;
  title: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
  facts?: Fact[];
  quote?: string;
  /** Shown in a tinted box under the button: what to do if this was not you. */
  callout?: string;
  /** Why this person got the message (footer). */
  reason: string;
}

/** What each message is for, who gets it, and whether staff may switch it off. */
export const MAIL_KINDS: Record<MailKind, { audience: 'account' | 'staff' | 'requester' | 'channel'; required: boolean }> = {
  welcome: { audience: 'account', required: false },
  password_reset: { audience: 'account', required: true },
  password_changed: { audience: 'account', required: true },
  new_signin: { audience: 'account', required: false },
  twofa_on: { audience: 'account', required: true },
  twofa_off: { audience: 'account', required: true },
  twofa_reset: { audience: 'account', required: true },
  inquiry_receipt: { audience: 'requester', required: false },
  inquiry_staff: { audience: 'staff', required: false },
  case_overdue: { audience: 'account', required: false },
  case_mention: { audience: 'account', required: false },
  alert: { audience: 'channel', required: true },
  test: { audience: 'staff', required: true },
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeUrl = (u: string) => (/^https?:\/\//.test(u) ? u : '#');

const TONE: Record<Tone, { bar: string; soft: string; ink: string }> = {
  info: { bar: '#0a5cff', soft: '#eef3ff', ink: '#0a3fb0' },
  ok: { bar: '#0f9d58', soft: '#e9f7ef', ink: '#0b6b3c' },
  warn: { bar: '#c77700', soft: '#fff5e5', ink: '#7a4a00' },
  danger: { bar: '#d93025', soft: '#fdecea', ink: '#9b1c14' },
};

const FOOT: Record<MailLocale, { tagline: string; sent: string; help: string }> = {
  vi: { tagline: 'Human centered. AI powered.', sent: 'Thư tự động từ NoosGuard — vui lòng không chia sẻ link trong thư.', help: 'Cần hỗ trợ? Trả lời thư này.' },
  en: { tagline: 'Human centered. AI powered.', sent: 'Automated message from NoosGuard — do not share the links in it.', help: 'Need help? Reply to this email.' },
};

function layout(b: Block, locale: MailLocale, logoSrc: string): string {
  const t = TONE[b.tone];
  const f = FOOT[locale];
  const font = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif`;
  const p = (s: string) => `<p style="margin:0 0 14px;font:15px/1.6 ${font};color:#2b3340;">${esc(s)}</p>`;
  const facts = b.facts?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border:1px solid #e3e8ef;border-radius:8px;border-collapse:separate;">
${b.facts
  .map(
    ([k, v], i) => `<tr><td style="padding:10px 14px;${i ? 'border-top:1px solid #e3e8ef;' : ''}font:600 12px/1.4 ${font};color:#5b6573;text-transform:uppercase;letter-spacing:.04em;width:38%;vertical-align:top;">${esc(k)}</td>
<td style="padding:10px 14px;${i ? 'border-top:1px solid #e3e8ef;' : ''}font:14px/1.5 ${font};color:#111827;word-break:break-word;">${esc(v)}</td></tr>`,
  )
  .join('\n')}
</table>`
    : '';
  const quote = b.quote
    ? `<div style="margin:4px 0 18px;padding:12px 16px;border-left:3px solid #c9d2de;background:#f7f9fc;font:14px/1.6 ${font};color:#2b3340;white-space:pre-wrap;">${esc(b.quote)}</div>`
    : '';
  const cta = b.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 22px;"><tr><td style="border-radius:8px;background:${t.bar};">
<a href="${esc(safeUrl(b.cta.url))}" style="display:inline-block;padding:13px 26px;font:600 15px/1 ${font};color:#ffffff;text-decoration:none;border-radius:8px;">${esc(b.cta.label)}</a>
</td></tr></table>
<p style="margin:0 0 18px;font:12px/1.5 ${font};color:#6b7480;">${locale === 'vi' ? 'Nút không mở được? Dán link này vào trình duyệt:' : 'Button not working? Paste this link into your browser:'}<br><a href="${esc(safeUrl(b.cta.url))}" style="color:${t.ink};word-break:break-all;">${esc(safeUrl(b.cta.url))}</a></p>`
    : '';
  const callout = b.callout
    ? `<div style="margin:0 0 18px;padding:12px 16px;border-radius:8px;background:${t.soft};font:14px/1.55 ${font};color:${t.ink};">${esc(b.callout)}</div>`
    : '';
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(b.title)}</title></head>
<body style="margin:0;padding:0;background:#f2f4f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(b.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f8;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;">
<tr><td style="padding:0 4px 14px;">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:middle;"><img src="${esc(logoSrc)}" width="38" height="32" alt="NoosGuard" style="display:block;width:38px;height:32px;border:0;outline:none;"></td>
    <td style="padding-left:10px;vertical-align:middle;">
      <div style="font:800 16px/1 ${font};letter-spacing:.08em;color:#0b1220;">NOOSGUARD</div>
      <div style="margin-top:4px;font:600 9.5px/1 ${font};letter-spacing:.16em;color:#5b6573;">BY NOOSFORGE</div>
    </td>
  </tr></table>
</td></tr>
<tr><td style="background:#ffffff;border-radius:12px;border:1px solid #e3e8ef;overflow:hidden;">
  <div style="height:4px;background:${t.bar};font-size:0;line-height:0;">&nbsp;</div>
  <div style="padding:30px 30px 14px;">
    <p style="margin:0 0 8px;font:700 11px/1.4 ${font};letter-spacing:.12em;text-transform:uppercase;color:${t.ink};">${esc(b.eyebrow)}</p>
    <h1 style="margin:0 0 18px;font:700 23px/1.3 ${font};color:#0b1220;">${esc(b.title)}</h1>
    ${b.paragraphs.map(p).join('\n    ')}
    ${quote}
    ${facts}
    ${cta}
    ${callout}
  </div>
</td></tr>
<tr><td style="padding:18px 6px 0;font:12px/1.6 ${font};color:#7a8391;">
  <p style="margin:0 0 6px;">${esc(b.reason)}</p>
  <p style="margin:0 0 6px;">${esc(f.sent)} ${esc(f.help)}</p>
  <p style="margin:0;font-weight:700;letter-spacing:.04em;color:#0a5cff;">${esc(f.tagline)}</p>
</td></tr>
</table></td></tr></table></body></html>`;
}

function plain(b: Block, locale: MailLocale): string {
  const lines = [b.title.toUpperCase(), '', ...b.paragraphs.flatMap((x) => [x, ''])];
  if (b.quote) lines.push(b.quote.split('\n').map((l) => `> ${l}`).join('\n'), '');
  if (b.facts?.length) lines.push(...b.facts.map(([k, v]) => `${k}: ${v}`), '');
  if (b.cta) lines.push(`${b.cta.label}: ${safeUrl(b.cta.url)}`, '');
  if (b.callout) lines.push(b.callout, '');
  lines.push('—', b.reason, FOOT[locale].sent, FOOT[locale].tagline);
  return lines.join('\n');
}

/* --------------------------------------------------------------- data */

export interface MailData {
  welcome: { name: string; company: string; loginUrl: string; accountType?: 'BUSINESS' | 'INDIVIDUAL' };
  password_reset: { name: string; resetUrl: string; ip?: string; requestedAt: string };
  password_changed: { name: string; when: string; ip?: string; how: 'settings' | 'reset_link'; accountUrl: string; forgotUrl: string };
  new_signin: { name: string; when: string; ip: string; device: string; country?: string; accountUrl: string; forgotUrl: string };
  twofa_on: { name: string; when: string; accountUrl: string };
  twofa_off: { name: string; when: string; accountUrl: string; forgotUrl: string };
  twofa_reset: { name: string; when: string; by: string; accountUrl: string };
  inquiry_receipt: { company: string; reference: string; message: string };
  inquiry_staff: { company: string; email: string; role: string; industry: string; volume: string; modules: string; focus: string; message: string; reference: string; opsUrl: string };
  case_overdue: { number: string; title: string; caseUrl: string };
  case_mention: { number: string; author: string; body: string; caseUrl: string };
  alert: { subject: string; text: string };
  test: { to: string; when: string; host: string };
}

type Rendered = { subject: string; html: string; text: string };

const T = {
  vi: {
    welcome: (d: MailData['welcome']): Block => ({
      tone: 'info',
      preheader: `Tài khoản NoosGuard cho ${d.company} đã sẵn sàng ở chế độ test.`,
      eyebrow: 'Chào mừng',
      title: `Chào ${d.name}, NoosGuard đã sẵn sàng`,
      paragraphs: [
        `Tài khoản cho ${d.company} đã được tạo và đang ở chế độ test: bạn có thể thử mọi tính năng mà không ảnh hưởng tới giao dịch thật.`,
        'Ba bước đầu tiên: lấy khóa API test, gắn noosguard.js vào trang thanh toán, rồi chạy kiểm tra tích hợp. Trang hướng dẫn trong dashboard sẽ đánh dấu từng bước khi bạn làm xong.',
      ],
      facts: [
        ['Doanh nghiệp', d.company],
        ['Chế độ', 'Test — không có giao dịch thật'],
      ],
      cta: { label: 'Mở dashboard', url: d.loginUrl },
      callout: 'Không phải bạn tạo tài khoản này? Trả lời thư này, chúng tôi sẽ khóa tài khoản ngay.',
      reason: 'Bạn nhận thư này vì email của bạn vừa được dùng để đăng ký NoosGuard.',
    }),
    password_reset: (d: MailData['password_reset']): Block => ({
      tone: 'info',
      preheader: 'Link đặt lại mật khẩu NoosGuard, dùng được một lần trong 24 giờ.',
      eyebrow: 'Đặt lại mật khẩu',
      title: 'Chọn mật khẩu mới',
      paragraphs: [`Chào ${d.name}, ai đó (hy vọng là bạn) vừa yêu cầu đặt lại mật khẩu NoosGuard.`, 'Link dưới đây dùng được một lần và hết hạn sau 24 giờ. Sau khi đổi, mọi phiên đăng nhập khác sẽ bị đăng xuất.'],
      facts: [['Thời gian yêu cầu', d.requestedAt], ...(d.ip ? ([['Địa chỉ IP', d.ip]] as Fact[]) : [])],
      cta: { label: 'Đặt mật khẩu mới', url: d.resetUrl },
      callout: 'Không yêu cầu? Bỏ qua thư này — mật khẩu của bạn vẫn giữ nguyên.',
      reason: 'Bạn nhận thư này vì có yêu cầu đặt lại mật khẩu cho tài khoản dùng email này.',
    }),
    password_changed: (d: MailData['password_changed']): Block => ({
      tone: 'warn',
      preheader: 'Mật khẩu NoosGuard của bạn vừa được đổi.',
      eyebrow: 'Cảnh báo bảo mật',
      title: 'Mật khẩu của bạn vừa được đổi',
      paragraphs: [`Chào ${d.name}, mật khẩu tài khoản NoosGuard vừa được đổi ${d.how === 'reset_link' ? 'bằng link đặt lại mật khẩu' : 'trong phần cài đặt tài khoản'}. Các phiên đăng nhập khác đã bị đăng xuất.`],
      facts: [['Thời gian', d.when], ...(d.ip ? ([['Địa chỉ IP', d.ip]] as Fact[]) : [])],
      cta: { label: 'Xem phiên đăng nhập', url: d.accountUrl },
      callout: `Không phải bạn? Đặt lại mật khẩu ngay tại ${d.forgotUrl} và trả lời thư này để chúng tôi hỗ trợ.`,
      reason: 'Thư bảo mật bắt buộc: gửi mỗi khi mật khẩu tài khoản thay đổi.',
    }),
    new_signin: (d: MailData['new_signin']): Block => ({
      tone: 'warn',
      preheader: `Đăng nhập NoosGuard mới từ ${d.device}.`,
      eyebrow: 'Cảnh báo bảo mật',
      title: 'Đăng nhập mới vào tài khoản của bạn',
      paragraphs: [`Chào ${d.name}, tài khoản NoosGuard vừa được đăng nhập từ một thiết bị hoặc mạng chưa dùng gần đây.`],
      facts: [['Thời gian', d.when], ['Thiết bị', d.device], ['Địa chỉ IP', d.ip], ...(d.country ? ([['Quốc gia', d.country]] as Fact[]) : [])],
      cta: { label: 'Xem và thu hồi phiên', url: d.accountUrl },
      callout: `Là bạn? Không cần làm gì. Không phải bạn? Thu hồi phiên đó, đổi mật khẩu (${d.forgotUrl}) và bật xác thực hai bước.`,
      reason: 'Bạn nhận thư này vì NoosGuard báo mỗi lần đăng nhập từ thiết bị hoặc mạng mới.',
    }),
    twofa_on: (d: MailData['twofa_on']): Block => ({
      tone: 'ok',
      preheader: 'Xác thực hai bước đã bật cho tài khoản NoosGuard.',
      eyebrow: 'Bảo mật tài khoản',
      title: 'Xác thực hai bước đã bật',
      paragraphs: [`Chào ${d.name}, từ giờ mỗi lần đăng nhập NoosGuard sẽ hỏi thêm mã từ ứng dụng xác thực. Hãy cất 10 mã khôi phục ở nơi an toàn — mỗi mã dùng một lần khi bạn mất điện thoại.`],
      facts: [['Thời gian', d.when]],
      cta: { label: 'Mở cài đặt tài khoản', url: d.accountUrl },
      callout: 'Không phải bạn bật? Trả lời thư này ngay.',
      reason: 'Thư bảo mật bắt buộc: gửi khi cài đặt đăng nhập thay đổi.',
    }),
    twofa_off: (d: MailData['twofa_off']): Block => ({
      tone: 'danger',
      preheader: 'Xác thực hai bước đã tắt cho tài khoản NoosGuard.',
      eyebrow: 'Cảnh báo bảo mật',
      title: 'Xác thực hai bước đã tắt',
      paragraphs: [`Chào ${d.name}, tài khoản NoosGuard giờ chỉ cần mật khẩu để đăng nhập. Chúng tôi khuyên bật lại càng sớm càng tốt.`],
      facts: [['Thời gian', d.when]],
      cta: { label: 'Bật lại xác thực hai bước', url: d.accountUrl },
      callout: `Không phải bạn? Đổi mật khẩu ngay (${d.forgotUrl}) và trả lời thư này.`,
      reason: 'Thư bảo mật bắt buộc: gửi khi cài đặt đăng nhập thay đổi.',
    }),
    twofa_reset: (d: MailData['twofa_reset']): Block => ({
      tone: 'danger',
      preheader: 'Nhân viên NoosGuard đã đặt lại xác thực hai bước của bạn.',
      eyebrow: 'Cảnh báo bảo mật',
      title: 'Xác thực hai bước đã được đặt lại',
      paragraphs: [`Chào ${d.name}, theo yêu cầu hỗ trợ, nhân viên NoosGuard đã tắt xác thực hai bước của tài khoản. Lần đăng nhập tới chỉ cần mật khẩu; hãy bật lại ngay sau đó.`],
      facts: [['Thời gian', d.when], ['Người thực hiện', d.by]],
      cta: { label: 'Bật lại xác thực hai bước', url: d.accountUrl },
      callout: 'Bạn không yêu cầu việc này? Trả lời thư này ngay để chúng tôi khóa tài khoản.',
      reason: 'Thư bảo mật bắt buộc: gửi khi nhân viên thay đổi cài đặt đăng nhập của bạn.',
    }),
    inquiry_receipt: (d: MailData['inquiry_receipt']): Block => ({
      tone: 'info',
      preheader: `NoosGuard đã nhận yêu cầu ${d.reference}.`,
      eyebrow: 'Đã nhận yêu cầu',
      title: 'Cảm ơn, chúng tôi đã nhận được yêu cầu',
      paragraphs: [`Yêu cầu của ${d.company} đã được ghi nhận. Một người trong đội NoosGuard sẽ đọc và trả lời từ địa chỉ này, thường trong 1–2 ngày làm việc.`],
      facts: [['Mã yêu cầu', d.reference]],
      quote: d.message,
      reason: 'Bạn nhận thư này vì đã gửi form liên hệ trên trang NoosGuard. Trả lời thư này để bổ sung thông tin.',
    }),
    inquiry_staff: (d: MailData['inquiry_staff']): Block => ({
      tone: 'info',
      preheader: `${d.company} vừa gửi yêu cầu ${d.reference}.`,
      eyebrow: `Yêu cầu mới · ${d.reference}`,
      title: `${d.company} muốn liên hệ`,
      paragraphs: ['Một yêu cầu mới từ form liên hệ trên site. Trả lời trực tiếp cho người gửi, rồi đánh dấu đã liên hệ trong Ops.'],
      facts: [['Người gửi', `${d.email} · ${d.role}`], ['Ngành', d.industry], ['Khối lượng', d.volume], ['Quan tâm', d.modules], ['Mục tiêu', d.focus]],
      quote: d.message,
      cta: { label: 'Mở trong Ops', url: d.opsUrl },
      reason: 'Bạn nhận thư này vì là email nhân viên nhận yêu cầu liên hệ của NoosGuard.',
    }),
    case_overdue: (d: MailData['case_overdue']): Block => ({
      tone: 'warn',
      preheader: `Hồ sơ #${d.number} đã quá hạn.`,
      eyebrow: 'Hồ sơ quá hạn',
      title: `Hồ sơ #${d.number} đã quá hạn xử lý`,
      paragraphs: ['Hồ sơ được giao cho bạn đã qua hạn xử lý. Mở hồ sơ để kết luận hoặc chuyển cho người khác.'],
      facts: [['Hồ sơ', `#${d.number} — ${d.title}`]],
      cta: { label: 'Mở hồ sơ', url: d.caseUrl },
      reason: 'Bạn nhận thư này vì hồ sơ được giao cho bạn.',
    }),
    case_mention: (d: MailData['case_mention']): Block => ({
      tone: 'info',
      preheader: `${d.author} nhắc tới bạn trong hồ sơ #${d.number}.`,
      eyebrow: `Hồ sơ #${d.number}`,
      title: `${d.author} nhắc tới bạn`,
      paragraphs: ['Có ghi chú mới cần bạn xem:'],
      quote: d.body,
      cta: { label: 'Mở hồ sơ', url: d.caseUrl },
      reason: 'Bạn nhận thư này vì được nhắc tên trong một hồ sơ.',
    }),
    alert: (d: MailData['alert']): Block => ({
      tone: 'warn',
      preheader: d.subject,
      eyebrow: 'Cảnh báo NoosGuard',
      title: d.subject,
      paragraphs: [],
      quote: d.text,
      reason: 'Bạn nhận thư này vì email này được thêm làm kênh nhận cảnh báo trong NoosGuard.',
    }),
    test: (d: MailData['test']): Block => ({
      tone: 'ok',
      preheader: 'Thư thử từ NoosGuard: email đang hoạt động.',
      eyebrow: 'Thư thử',
      title: 'Email của NoosGuard đang hoạt động',
      paragraphs: ['Thư này được gửi từ trang quản lý email trong Ops để kiểm tra cấu hình SMTP.'],
      facts: [['Gửi tới', d.to], ['Thời gian', d.when], ['Máy chủ SMTP', d.host]],
      reason: 'Bạn nhận thư này vì đã bấm "Gửi thư thử" trong NoosGuard Ops.',
    }),
  },
  en: {
    welcome: (d: MailData['welcome']): Block => ({
      tone: 'info',
      preheader: `Your NoosGuard account for ${d.company} is ready in test mode.`,
      eyebrow: 'Welcome',
      title: `Hi ${d.name}, NoosGuard is ready`,
      paragraphs: [
        `The account for ${d.company} is set up in test mode: try every feature without touching real payments.`,
        'Three first steps: copy a test API key, add noosguard.js to your checkout page, then run the integration check. The setup page in the dashboard ticks each one off as you go.',
      ],
      facts: [
        ['Business', d.company],
        ['Mode', 'Test — no real payments'],
      ],
      cta: { label: 'Open the dashboard', url: d.loginUrl },
      callout: 'Didn’t create this account? Reply to this email and we will lock it right away.',
      reason: 'You got this email because it was just used to sign up for NoosGuard.',
    }),
    password_reset: (d: MailData['password_reset']): Block => ({
      tone: 'info',
      preheader: 'Your NoosGuard password reset link, valid once for 24 hours.',
      eyebrow: 'Password reset',
      title: 'Choose a new password',
      paragraphs: [`Hi ${d.name}, someone (hopefully you) asked to reset your NoosGuard password.`, 'The link below works once and expires in 24 hours. After the change, every other session is signed out.'],
      facts: [['Requested', d.requestedAt], ...(d.ip ? ([['IP address', d.ip]] as Fact[]) : [])],
      cta: { label: 'Set a new password', url: d.resetUrl },
      callout: 'Didn’t ask for this? Ignore this email — your password stays the same.',
      reason: 'You got this email because a password reset was requested for the account with this address.',
    }),
    password_changed: (d: MailData['password_changed']): Block => ({
      tone: 'warn',
      preheader: 'Your NoosGuard password was just changed.',
      eyebrow: 'Security alert',
      title: 'Your password was changed',
      paragraphs: [`Hi ${d.name}, your NoosGuard password was just changed ${d.how === 'reset_link' ? 'with a password reset link' : 'in account settings'}. Other sessions were signed out.`],
      facts: [['When', d.when], ...(d.ip ? ([['IP address', d.ip]] as Fact[]) : [])],
      cta: { label: 'Review sessions', url: d.accountUrl },
      callout: `Not you? Reset your password now at ${d.forgotUrl} and reply to this email for help.`,
      reason: 'Required security email: sent whenever the account password changes.',
    }),
    new_signin: (d: MailData['new_signin']): Block => ({
      tone: 'warn',
      preheader: `New NoosGuard sign-in from ${d.device}.`,
      eyebrow: 'Security alert',
      title: 'New sign-in to your account',
      paragraphs: [`Hi ${d.name}, your NoosGuard account was signed in to from a device or network not used recently.`],
      facts: [['When', d.when], ['Device', d.device], ['IP address', d.ip], ...(d.country ? ([['Country', d.country]] as Fact[]) : [])],
      cta: { label: 'Review and revoke sessions', url: d.accountUrl },
      callout: `Was it you? Nothing to do. Not you? Revoke that session, change your password (${d.forgotUrl}) and turn on two-step sign-in.`,
      reason: 'You got this email because NoosGuard reports every sign-in from a new device or network.',
    }),
    twofa_on: (d: MailData['twofa_on']): Block => ({
      tone: 'ok',
      preheader: 'Two-step sign-in is on for your NoosGuard account.',
      eyebrow: 'Account security',
      title: 'Two-step sign-in is on',
      paragraphs: [`Hi ${d.name}, from now on NoosGuard asks for a code from your authenticator app at every sign-in. Keep the 10 recovery codes somewhere safe — each works once if you lose your phone.`],
      facts: [['When', d.when]],
      cta: { label: 'Open account settings', url: d.accountUrl },
      callout: 'Didn’t turn this on? Reply to this email right away.',
      reason: 'Required security email: sent when sign-in settings change.',
    }),
    twofa_off: (d: MailData['twofa_off']): Block => ({
      tone: 'danger',
      preheader: 'Two-step sign-in was turned off for your NoosGuard account.',
      eyebrow: 'Security alert',
      title: 'Two-step sign-in is off',
      paragraphs: [`Hi ${d.name}, your NoosGuard account now needs only a password to sign in. We recommend turning it back on soon.`],
      facts: [['When', d.when]],
      cta: { label: 'Turn two-step sign-in back on', url: d.accountUrl },
      callout: `Not you? Change your password now (${d.forgotUrl}) and reply to this email.`,
      reason: 'Required security email: sent when sign-in settings change.',
    }),
    twofa_reset: (d: MailData['twofa_reset']): Block => ({
      tone: 'danger',
      preheader: 'NoosGuard staff reset your two-step sign-in.',
      eyebrow: 'Security alert',
      title: 'Two-step sign-in was reset',
      paragraphs: [`Hi ${d.name}, following a support request, NoosGuard staff turned off two-step sign-in on your account. Your next sign-in needs only the password; turn it back on right after.`],
      facts: [['When', d.when], ['Done by', d.by]],
      cta: { label: 'Turn two-step sign-in back on', url: d.accountUrl },
      callout: 'You didn’t ask for this? Reply to this email right away and we will lock the account.',
      reason: 'Required security email: sent when staff change your sign-in settings.',
    }),
    inquiry_receipt: (d: MailData['inquiry_receipt']): Block => ({
      tone: 'info',
      preheader: `NoosGuard received request ${d.reference}.`,
      eyebrow: 'Request received',
      title: 'Thanks, we have your request',
      paragraphs: [`The request from ${d.company} is in. Someone on the NoosGuard team will read it and reply from this address, usually within 1–2 business days.`],
      facts: [['Reference', d.reference]],
      quote: d.message,
      reason: 'You got this email because you used the contact form on the NoosGuard site. Reply to add details.',
    }),
    inquiry_staff: (d: MailData['inquiry_staff']): Block => ({
      tone: 'info',
      preheader: `${d.company} sent request ${d.reference}.`,
      eyebrow: `New request · ${d.reference}`,
      title: `${d.company} wants to talk`,
      paragraphs: ['A new request from the site’s contact form. Reply to the sender directly, then mark it contacted in Ops.'],
      facts: [['From', `${d.email} · ${d.role}`], ['Industry', d.industry], ['Volume', d.volume], ['Interested in', d.modules], ['Focus', d.focus]],
      quote: d.message,
      cta: { label: 'Open in Ops', url: d.opsUrl },
      reason: 'You got this email because it is NoosGuard’s staff inbox for contact requests.',
    }),
    case_overdue: (d: MailData['case_overdue']): Block => ({
      tone: 'warn',
      preheader: `Case #${d.number} is overdue.`,
      eyebrow: 'Case overdue',
      title: `Case #${d.number} is past its due time`,
      paragraphs: ['A case assigned to you is past its due time. Open it to resolve it or hand it to someone else.'],
      facts: [['Case', `#${d.number} — ${d.title}`]],
      cta: { label: 'Open the case', url: d.caseUrl },
      reason: 'You got this email because the case is assigned to you.',
    }),
    case_mention: (d: MailData['case_mention']): Block => ({
      tone: 'info',
      preheader: `${d.author} mentioned you on case #${d.number}.`,
      eyebrow: `Case #${d.number}`,
      title: `${d.author} mentioned you`,
      paragraphs: ['A new note needs your eyes:'],
      quote: d.body,
      cta: { label: 'Open the case', url: d.caseUrl },
      reason: 'You got this email because you were mentioned on a case.',
    }),
    alert: (d: MailData['alert']): Block => ({
      tone: 'warn',
      preheader: d.subject,
      eyebrow: 'NoosGuard alert',
      title: d.subject,
      paragraphs: [],
      quote: d.text,
      reason: 'You got this email because this address is an alert channel in NoosGuard.',
    }),
    test: (d: MailData['test']): Block => ({
      tone: 'ok',
      preheader: 'Test from NoosGuard: email works.',
      eyebrow: 'Test message',
      title: 'NoosGuard email is working',
      paragraphs: ['This message was sent from the email page in Ops to check the SMTP setup.'],
      facts: [['Sent to', d.to], ['When', d.when], ['SMTP server', d.host]],
      reason: 'You got this email because someone pressed “Send a test” in NoosGuard Ops.',
    }),
  },
} satisfies Record<MailLocale, { [K in MailKind]: (d: MailData[K]) => Block }>;

const SUBJECT: Record<MailLocale, { [K in MailKind]: (d: MailData[K]) => string }> = {
  vi: {
    welcome: (d) => `Chào mừng tới NoosGuard, ${d.name}`,
    password_reset: () => 'Đặt lại mật khẩu NoosGuard',
    password_changed: () => 'Cảnh báo: mật khẩu NoosGuard vừa được đổi',
    new_signin: (d) => `Cảnh báo: đăng nhập NoosGuard mới từ ${d.device}`,
    twofa_on: () => 'Xác thực hai bước đã bật',
    twofa_off: () => 'Cảnh báo: xác thực hai bước đã tắt',
    twofa_reset: () => 'Cảnh báo: xác thực hai bước đã được đặt lại',
    inquiry_receipt: (d) => `NoosGuard đã nhận yêu cầu ${d.reference}`,
    inquiry_staff: (d) => `[NoosGuard] Yêu cầu ${d.reference} từ ${d.company}`,
    case_overdue: (d) => `Hồ sơ #${d.number} đã quá hạn`,
    case_mention: (d) => `${d.author} nhắc tới bạn trong hồ sơ #${d.number}`,
    alert: (d) => d.subject,
    test: () => 'Thư thử từ NoosGuard',
  },
  en: {
    welcome: (d) => `Welcome to NoosGuard, ${d.name}`,
    password_reset: () => 'Reset your NoosGuard password',
    password_changed: () => 'Security alert: your NoosGuard password was changed',
    new_signin: (d) => `Security alert: new NoosGuard sign-in from ${d.device}`,
    twofa_on: () => 'Two-step sign-in is on',
    twofa_off: () => 'Security alert: two-step sign-in is off',
    twofa_reset: () => 'Security alert: two-step sign-in was reset',
    inquiry_receipt: (d) => `NoosGuard received request ${d.reference}`,
    inquiry_staff: (d) => `[NoosGuard] Request ${d.reference} from ${d.company}`,
    case_overdue: (d) => `Case #${d.number} is overdue`,
    case_mention: (d) => `${d.author} mentioned you on case #${d.number}`,
    alert: (d) => d.subject,
    test: () => 'Test message from NoosGuard',
  },
};

/** The logo travels inside each email as an inline attachment (cid), so it
    shows even when the mail app blocks remote images. Previews pass a data URI. */
export const LOGO_CID = 'ng-logo@noosguard';
export const LOGO_PATH = new URL('../assets/email-logo.png', import.meta.url).pathname;

export function renderMail<K extends MailKind>(kind: K, data: MailData[K], locale: MailLocale = 'vi', logoSrc = `cid:${LOGO_CID}`): Rendered {
  const block = (T[locale][kind] as (d: MailData[K]) => Block)(data);
  const subject = (SUBJECT[locale][kind] as (d: MailData[K]) => string)(data).replace(/[\r\n]+/g, ' ').slice(0, 200);
  return { subject, html: layout(block, locale, logoSrc), text: plain(block, locale) };
}

/** Example data for previews and test sends (clearly fictional). */
export function sampleData(kind: MailKind, base: string): MailData[MailKind] {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const S: { [K in MailKind]: MailData[K] } = {
    welcome: { name: 'Lan', company: 'Lan Shop', loginUrl: `${base}/admin/login` },
    password_reset: { name: 'Lan', resetUrl: `${base}/reset-password?token=example-only`, ip: '203.0.113.7', requestedAt: now },
    password_changed: { name: 'Lan', when: now, ip: '203.0.113.7', how: 'settings', accountUrl: `${base}/admin/account`, forgotUrl: `${base}/admin/forgot-password` },
    new_signin: { name: 'Lan', when: now, ip: '203.0.113.7', device: 'Chrome · Windows', country: 'VN', accountUrl: `${base}/admin/account`, forgotUrl: `${base}/admin/forgot-password` },
    twofa_on: { name: 'Lan', when: now, accountUrl: `${base}/admin/account` },
    twofa_off: { name: 'Lan', when: now, accountUrl: `${base}/admin/account`, forgotUrl: `${base}/admin/forgot-password` },
    twofa_reset: { name: 'Lan', when: now, by: 'staff@noosguard.example', accountUrl: `${base}/admin/account` },
    inquiry_receipt: { company: 'Pacific Shop', reference: 'NG-261129-ABC123', message: 'We want signed checkout next to Stripe for our shop.' },
    inquiry_staff: { company: 'Pacific Shop', email: 'cto@pacific.example', role: 'CTO', industry: 'ecommerce', volume: '10k–100k / month', modules: 'noosid, shield', focus: 'api_sandbox', message: 'We want signed checkout next to Stripe for our shop.', reference: 'NG-261129-ABC123', opsUrl: `${base}/ops/inquiries` },
    case_overdue: { number: '42', title: 'Card testing burst on BIN 411111', caseUrl: `${base}/admin/cases` },
    case_mention: { number: '42', author: 'minh@shop.example', body: '@lan can you confirm the refund on this one?', caseUrl: `${base}/admin/cases` },
    alert: { subject: 'Decline rate above 20% in the last hour', text: 'Declines: 31 of 120 sessions (26%).\nTop reason: pulse:CHALLENGE on BIN 411111.\nOpen the dashboard to review.' },
    test: { to: 'you@example.com', when: now, host: 'smtp.example.com' },
  };
  return S[kind];
}

/** "Chrome · Windows" from a user agent, without fingerprinting detail. */
export function deviceLabel(ua: string): string {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /curl|node|python|axios/i.test(ua) ? 'Script' : 'Browser';
  const o = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return o ? `${b} · ${o}` : b;
}
