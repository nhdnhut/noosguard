/* Email templates. Every message is rendered from one layout into HTML (tables
   and inline styles, so Gmail, Outlook and Apple Mail show the same thing) and
   a plain-text twin. All values are escaped; links are absolute https URLs
   built by the server. Vietnamese and English. */

export type MailLocale = 'vi' | 'en';
export type MailKind =
  | 'signup_code'
  | 'email_change_code'
  | 'email_changed'
  | 'dev_quickstart'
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
  /** A one-time code, shown large in separate cells. */
  code?: string;
  /** Numbered steps, each optionally linked. */
  steps?: Array<{ title: string; body: string; url?: string; link?: string }>;
  /** A short code sample (monospace box). */
  snippet?: string;
  /** Outline buttons next to the main one. */
  secondary?: Array<{ label: string; url: string }>;
  /** Why this person got the message (footer). */
  reason: string;
  /** Written and sent by a person on the team (custom email): not "automated". */
  personal?: boolean;
}

/** What each message is for, who gets it, and whether staff may switch it off. */
export const MAIL_KINDS: Record<MailKind, { audience: 'account' | 'staff' | 'requester' | 'channel'; required: boolean }> = {
  signup_code: { audience: 'requester', required: true },
  email_change_code: { audience: 'account', required: true },
  email_changed: { audience: 'account', required: true },
  dev_quickstart: { audience: 'account', required: false },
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

/* The product's own look ("Gridded Specimen"): white paper on a light grid,
   1px ink borders, square corners, one Crouwel blue, Chakra Petch display type
   in capitals for labels and buttons, Be Vietnam Pro for text. Web fonts load
   where the mail app allows; the fallbacks keep the same shapes. */
const TONE: Record<Tone, { bar: string; soft: string; ink: string }> = {
  info: { bar: '#0a5cff', soft: '#ecf2ff', ink: '#0047d6' },
  ok: { bar: '#0f8a45', soft: '#e8f6ee', ink: '#0b6b36' },
  warn: { bar: '#b26e00', soft: '#fdf3e0', ink: '#7a4a00' },
  danger: { bar: '#d4343a', soft: '#fdecec', ink: '#b0262c' },
};
const INK = '#111111';
const LINE = '#dfe5ee';
const MUTED = '#5b6474';
const BLUE = '#0a5cff';
const DISPLAY = `'Chakra Petch','Arial Narrow',Arial,Helvetica,sans-serif`;
const SANS = `'Be Vietnam Pro',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif`;
const MONO = `'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;

export interface MailLinks {
  site: string;
  dash: string;
  docs: string;
  support: string;
}

const FOOT: Record<MailLocale, { tagline: string; sent: string; personal: string; help: string; site: string; dash: string; docs: string; support: string; open: string; paste: string; by: string }> = {
  vi: {
    tagline: 'Human centered. AI powered.',
    sent: 'Thư tự động từ NoosGuard. Không chia sẻ link hay mã trong thư.',
    personal: 'Thư do đội NoosGuard gửi riêng cho bạn.',
    help: 'Cần hỗ trợ? Trả lời thư này.',
    site: 'Website',
    dash: 'Dashboard',
    docs: 'Tài liệu API',
    support: 'Liên hệ',
    open: 'Mở dashboard',
    paste: 'Nút không mở được? Dán link này vào trình duyệt:',
    by: 'NoosGuard · bởi NoosForge Lab',
  },
  en: {
    tagline: 'Human centered. AI powered.',
    sent: 'Automated message from NoosGuard. Do not share the links or codes in it.',
    personal: 'Sent to you personally by the NoosGuard team.',
    help: 'Need help? Reply to this email.',
    site: 'Website',
    dash: 'Dashboard',
    docs: 'API docs',
    support: 'Contact',
    open: 'Open dashboard',
    paste: 'Button not working? Paste this link into your browser:',
    by: 'NoosGuard · by NoosForge Lab',
  },
};

const btn = (label: string, url: string, kind: 'primary' | 'outline', color = BLUE) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:0 8px 8px 0;"><tr><td style="background:${kind === 'primary' ? color : '#ffffff'};border:1px solid ${color};">
<a href="${esc(safeUrl(url))}" style="display:inline-block;padding:12px 20px;font:600 13px/1 ${DISPLAY};letter-spacing:.06em;text-transform:uppercase;color:${kind === 'primary' ? '#ffffff' : color};text-decoration:none;">${esc(label)}</a>
</td></tr></table>`;

function layout(b: Block, locale: MailLocale, logoSrc: string, links: MailLinks): string {
  const t = TONE[b.tone];
  const f = FOOT[locale];
  const p = (s: string) => `<p style="margin:0 0 14px;font:15px/1.65 ${SANS};color:#2a313c;${b.personal ? 'white-space:pre-line;' : ''}">${esc(s)}</p>`;
  const label = (_s: string, color = MUTED) => `font:600 11px/1.3 ${DISPLAY};letter-spacing:.1em;text-transform:uppercase;color:${color};`;
  const code = b.code
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;"><tr>
${b.code
  .split('')
  .map((ch) => `<td style="width:44px;height:54px;border:1px solid ${INK};text-align:center;vertical-align:middle;font:700 28px/1 ${MONO};color:${INK};">${esc(ch)}</td><td style="width:6px;font-size:0;">&nbsp;</td>`)
  .join('')}
</tr></table>`
    : '';
  const facts = b.facts?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border:1px solid ${LINE};border-collapse:collapse;">
${b.facts
  .map(
    ([k, v]) => `<tr><td style="padding:10px 14px;border-top:1px solid ${LINE};${label(k)}width:36%;vertical-align:top;background:#f5f7fa;">${esc(k)}</td>
<td style="padding:10px 14px;border-top:1px solid ${LINE};font:14px/1.5 ${SANS};color:${INK};word-break:break-word;">${esc(v)}</td></tr>`,
  )
  .join('\n')}
</table>`
    : '';
  const steps = b.steps?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border-collapse:collapse;">
${b.steps
  .map(
    (st, i) => `<tr><td style="width:44px;padding:12px 0;border-top:1px solid ${LINE};vertical-align:top;">
<div style="width:30px;height:30px;background:${BLUE};color:#ffffff;text-align:center;font:700 13px/30px ${DISPLAY};">${String(i + 1).padStart(2, '0')}</div></td>
<td style="padding:12px 0;border-top:1px solid ${LINE};vertical-align:top;">
<div style="font:600 14px/1.4 ${SANS};color:${INK};">${esc(st.title)}</div>
<div style="margin-top:3px;font:13.5px/1.55 ${SANS};color:${MUTED};">${esc(st.body)}</div>
${st.url ? `<a href="${esc(safeUrl(st.url))}" style="display:inline-block;margin-top:6px;font:600 12px/1 ${DISPLAY};letter-spacing:.06em;text-transform:uppercase;color:${BLUE};text-decoration:none;">${esc(st.link ?? f.open)} &rarr;</a>` : ''}
</td></tr>`,
  )
  .join('\n')}
</table>`
    : '';
  const snippet = b.snippet
    ? `<div style="margin:4px 0 20px;padding:14px 16px;background:#0b1020;border-left:3px solid ${BLUE};font:12.5px/1.6 ${MONO};color:#e6edf7;white-space:pre-wrap;word-break:break-word;">${esc(b.snippet)}</div>`
    : '';
  const quote = b.quote
    ? `<div style="margin:4px 0 18px;padding:12px 16px;border-left:3px solid ${INK};background:#f5f7fa;font:14px/1.6 ${SANS};color:#2a313c;white-space:pre-wrap;">${esc(b.quote)}</div>`
    : '';
  const buttons =
    b.cta || b.secondary?.length
      ? `<div style="margin:10px 0 14px;">${b.cta ? btn(b.cta.label, b.cta.url, 'primary', t.bar === BLUE ? BLUE : t.bar) : ''}${(b.secondary ?? []).map((x) => btn(x.label, x.url, 'outline')).join('')}</div>`
      : '';
  const paste = b.cta
    ? `<p style="margin:0 0 18px;font:12px/1.5 ${SANS};color:${MUTED};">${esc(f.paste)}<br><a href="${esc(safeUrl(b.cta.url))}" style="color:${BLUE};word-break:break-all;">${esc(safeUrl(b.cta.url))}</a></p>`
    : '';
  const callout = b.callout
    ? `<div style="margin:0 0 18px;padding:12px 16px;border:1px solid ${t.bar};background:${t.soft};font:14px/1.55 ${SANS};color:${t.ink};">${esc(b.callout)}</div>`
    : '';
  const footLink = (lbl: string, url: string) => `<a href="${esc(safeUrl(url))}" style="${label(lbl, BLUE)}text-decoration:none;">${esc(lbl)}</a>`;
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(b.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600&family=Chakra+Petch:wght@600;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#eef2f7;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(b.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;background-image:linear-gradient(#e3e9f1 1px,transparent 1px),linear-gradient(90deg,#e3e9f1 1px,transparent 1px);background-size:24px 24px;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td style="padding:0 0 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:middle;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle;"><a href="${esc(safeUrl(links.site))}"><img src="${esc(logoSrc)}" width="39" height="32" alt="NoosGuard" style="display:block;width:39px;height:32px;border:0;outline:none;"></a></td>
        <td style="padding-left:10px;vertical-align:middle;">
          <div style="font:700 17px/1 ${DISPLAY};letter-spacing:.1em;color:${INK};">NOOSGUARD</div>
          <div style="margin-top:4px;font:600 9px/1 ${DISPLAY};letter-spacing:.2em;color:${MUTED};">BY NOOSFORGE LAB</div>
        </td>
      </tr></table>
    </td>
    <td align="right" style="vertical-align:middle;"><a href="${esc(safeUrl(links.dash))}" style="display:inline-block;padding:7px 10px;border:1px solid ${INK};background:#ffffff;font:600 10.5px/1 ${DISPLAY};letter-spacing:.08em;text-transform:uppercase;color:${INK};text-decoration:none;">${esc(f.dash)}</a></td>
  </tr></table>
</td></tr>
<tr><td style="background:#ffffff;border:1px solid ${INK};">
  <div style="height:4px;background:${t.bar};font-size:0;line-height:0;">&nbsp;</div>
  <div style="padding:28px 30px 12px;">
    <p style="margin:0 0 10px;${label(b.eyebrow, t.ink)}"><span style="display:inline-block;width:8px;height:8px;background:${t.bar};margin-right:8px;vertical-align:1px;"></span>${esc(b.eyebrow)}</p>
    <h1 style="margin:0 0 18px;font:700 24px/1.25 ${DISPLAY};color:${INK};">${esc(b.title)}</h1>
    ${b.paragraphs.map(p).join('\n    ')}
    ${code}
    ${quote}
    ${facts}
    ${steps}
    ${snippet}
    ${buttons}
    ${paste}
    ${callout}
  </div>
</td></tr>
<tr><td style="padding:16px 2px 0;">
  <p style="margin:0 0 12px;">${footLink(f.site, links.site)}<span style="color:#9aa4b2;"> &nbsp;/&nbsp; </span>${footLink(f.dash, links.dash)}<span style="color:#9aa4b2;"> &nbsp;/&nbsp; </span>${footLink(f.docs, links.docs)}<span style="color:#9aa4b2;"> &nbsp;/&nbsp; </span>${footLink(f.support, links.support)}</p>
  <p style="margin:0 0 6px;font:12px/1.6 ${SANS};color:${MUTED};">${esc(b.reason)}</p>
  <p style="margin:0 0 10px;font:12px/1.6 ${SANS};color:${MUTED};">${esc(b.personal ? f.personal : f.sent)} ${esc(f.help)}</p>
  <p style="margin:0;${label(f.tagline, BLUE)}">${esc(f.tagline)} <span style="color:#9aa4b2;">&middot; ${esc(f.by)}</span></p>
</td></tr>
</table></td></tr></table></body></html>`;
}

function plain(b: Block, locale: MailLocale, links: MailLinks): string {
  const f = FOOT[locale];
  const lines = [b.title.toUpperCase(), '', ...b.paragraphs.flatMap((x) => [x, ''])];
  if (b.code) lines.push(`    ${b.code}`, '');
  if (b.quote) lines.push(b.quote.split('\n').map((l) => `> ${l}`).join('\n'), '');
  if (b.facts?.length) lines.push(...b.facts.map(([k, v]) => `${k}: ${v}`), '');
  if (b.steps?.length) lines.push(...b.steps.flatMap((st, i) => [`${i + 1}. ${st.title} — ${st.body}${st.url ? `\n   ${safeUrl(st.url)}` : ''}`]), '');
  if (b.snippet) lines.push(b.snippet, '');
  if (b.cta) lines.push(`${b.cta.label}: ${safeUrl(b.cta.url)}`, '');
  for (const x of b.secondary ?? []) lines.push(`${x.label}: ${safeUrl(x.url)}`);
  if (b.secondary?.length) lines.push('');
  if (b.callout) lines.push(b.callout, '');
  lines.push('—', b.reason, b.personal ? f.personal : f.sent, `${f.site}: ${links.site} · ${f.dash}: ${links.dash} · ${f.docs}: ${links.docs}`, f.tagline);
  return lines.join('\n');
}

/** Matches the integration guide: the SDK installs from this NoosGuard's own address. */
const devSnippet = (sdkUrl: string) => `npm i ${sdkUrl}

import { NoosGuard } from '@noosguard/node';
const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY, baseUrl: process.env.NOOSGUARD_URL });

const s = await ng.checkout.start({
  orderRef: 'ORDER-1001', amountCents: 250000,
  currency: 'VND', customerRef: 'user:42',
});`;

/* --------------------------------------------------------------- data */

export interface MailData {
  signup_code: { name: string; code: string; minutes: number };
  email_change_code: { name: string; code: string; minutes: number; newEmail: string };
  email_changed: { name: string; oldEmail: string; newEmail: string; when: string; accountUrl: string };
  dev_quickstart: { name: string; company: string; sdkUrl: string; docsUrl: string; explorerUrl: string; integrateUrl: string; keysUrl: string; sandboxUrl: string; webhooksUrl: string };
  welcome: { name: string; company: string; loginUrl: string; accountType?: 'BUSINESS' | 'INDIVIDUAL'; integrateUrl?: string; docsUrl?: string; settingsUrl?: string };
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
    signup_code: (d: MailData['signup_code']): Block => ({
      tone: 'info',
      preheader: `Mã xác nhận NoosGuard của bạn: ${d.code}. Hết hạn sau ${d.minutes} phút.`,
      eyebrow: 'Xác nhận email',
      title: 'Mã xác nhận đăng ký',
      paragraphs: [`Chào ${d.name}, nhập mã dưới đây vào trang đăng ký để tạo tài khoản NoosGuard. Mã dùng một lần và hết hạn sau ${d.minutes} phút.`],
      code: d.code,
      callout: 'Không phải bạn đăng ký? Bỏ qua thư này: không có tài khoản nào được tạo nếu không nhập mã.',
      reason: 'Bạn nhận thư này vì email của bạn vừa được dùng để đăng ký NoosGuard.',
    }),
    email_change_code: (d: MailData['email_change_code']): Block => ({
      tone: 'info',
      preheader: `Mã xác nhận đổi email NoosGuard: ${d.code}.`,
      eyebrow: 'Đổi email đăng nhập',
      title: 'Xác nhận email mới',
      paragraphs: [`Chào ${d.name}, nhập mã dưới đây trong trang Tài khoản để dùng ${d.newEmail} làm email đăng nhập NoosGuard. Mã hết hạn sau ${d.minutes} phút.`],
      code: d.code,
      callout: 'Không phải bạn yêu cầu? Bỏ qua thư này: email sẽ không đổi nếu không nhập mã.',
      reason: 'Bạn nhận thư này vì địa chỉ này vừa được nhập làm email mới cho một tài khoản NoosGuard.',
    }),
    email_changed: (d: MailData['email_changed']): Block => ({
      tone: 'warn',
      preheader: `Email đăng nhập NoosGuard đã đổi sang ${d.newEmail}.`,
      eyebrow: 'Cảnh báo bảo mật',
      title: 'Email đăng nhập đã được đổi',
      paragraphs: [`Chào ${d.name}, email đăng nhập NoosGuard của bạn vừa được đổi. Từ giờ hãy đăng nhập bằng địa chỉ mới; thư bảo mật cũng sẽ gửi tới đó.`],
      facts: [['Email cũ', d.oldEmail], ['Email mới', d.newEmail], ['Thời gian', d.when]],
      cta: { label: 'Xem tài khoản', url: d.accountUrl },
      callout: 'Không phải bạn đổi? Trả lời thư này ngay để chúng tôi khóa tài khoản và khôi phục email.',
      reason: 'Thư bảo mật bắt buộc: gửi tới email cũ mỗi khi email đăng nhập thay đổi.',
    }),
    dev_quickstart: (d: MailData['dev_quickstart']): Block => ({
      tone: 'info',
      preheader: `Tài liệu API và các bước tích hợp NoosGuard cho ${d.company}.`,
      eyebrow: 'Dành cho nhà phát triển',
      title: 'Tích hợp NoosGuard trong 4 bước',
      paragraphs: [`Chào ${d.name}, đây là đường đi ngắn nhất để ${d.company} bảo vệ trang thanh toán bằng NoosGuard. Mọi bước đều chạy được ở chế độ test, không ảnh hưởng tới tiền thật.`],
      steps: [
        { title: 'Lấy khóa API test', body: 'Khóa bí mật ngk_test_… chỉ hiện một lần; giữ nó trên server của bạn.', url: d.keysUrl, link: 'API & webhook' },
        { title: 'Gọi checkout.start từ server', body: 'Tạo phiên trước khi thu tiền; NoosGuard trả về ALLOW, HOLD hoặc DENY.', url: d.docsUrl, link: 'Tài liệu API' },
        { title: 'Nhận webhook', body: 'Xác minh chữ ký X-NoosGuard-Signature bằng ng.webhooks.verify, rồi trả 2xx thật nhanh.', url: d.webhooksUrl, link: 'Gửi sự kiện thử' },
        { title: 'Thử với dữ liệu sandbox', body: 'customerRef test_hold_* / test_deny_*, hoặc số tiền 1337 để thấy mọi kết quả.', url: d.sandboxUrl, link: 'Giá trị sandbox' },
      ],
      snippet: devSnippet(d.sdkUrl),
      cta: { label: 'Mở trung tâm tích hợp', url: d.integrateUrl },
      secondary: [{ label: 'Gọi thử API', url: d.explorerUrl }],
      reason: 'Bạn nhận thư này vì doanh nghiệp của bạn vừa tạo khóa API đầu tiên hoặc bạn yêu cầu tài liệu API.',
    }),
    welcome: (d: MailData['welcome']): Block => ({
      tone: 'info',
      preheader: `Tài khoản NoosGuard cho ${d.company} đã sẵn sàng ở chế độ test.`,
      eyebrow: 'Chào mừng',
      title: `Chào ${d.name}, NoosGuard đã sẵn sàng`,
      paragraphs: [
        `Tài khoản cho ${d.company} đã được tạo và đang ở chế độ test: bạn có thể thử mọi tính năng mà không ảnh hưởng tới giao dịch thật.`,
        'Ba bước đầu tiên ở dưới; dashboard đánh dấu từng bước khi bạn làm xong.',
      ],
      facts: [
        ['Doanh nghiệp', d.company],
        ['Chế độ', 'Test — không có giao dịch thật'],
      ],
      steps: [
        { title: 'Lấy khóa API test', body: 'Trong API & webhook; khóa bí mật chỉ hiện một lần.', url: d.settingsUrl, link: 'API & webhook' },
        { title: 'Tích hợp theo nền tảng của bạn', body: 'Node, Next.js, PHP, Python, WooCommerce hoặc trang thanh toán host.', url: d.integrateUrl, link: 'Trung tâm tích hợp' },
        { title: 'Chạy kiểm tra tích hợp', body: 'NoosGuard kiểm tra thật từng phần và đánh dấu khi xong.', url: d.docsUrl, link: 'Tài liệu API' },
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
    signup_code: (d: MailData['signup_code']): Block => ({
      tone: 'info',
      preheader: `Your NoosGuard confirmation code: ${d.code}. Expires in ${d.minutes} minutes.`,
      eyebrow: 'Confirm your email',
      title: 'Your sign-up code',
      paragraphs: [`Hi ${d.name}, enter this code on the sign-up page to create your NoosGuard account. It works once and expires in ${d.minutes} minutes.`],
      code: d.code,
      callout: 'Did not sign up? Ignore this email: no account is created without the code.',
      reason: 'You got this email because this address was just used to sign up for NoosGuard.',
    }),
    email_change_code: (d: MailData['email_change_code']): Block => ({
      tone: 'info',
      preheader: `NoosGuard email change code: ${d.code}.`,
      eyebrow: 'Change sign-in email',
      title: 'Confirm your new email',
      paragraphs: [`Hi ${d.name}, enter this code on the Account page to use ${d.newEmail} as your NoosGuard sign-in email. It expires in ${d.minutes} minutes.`],
      code: d.code,
      callout: 'Did not ask for this? Ignore this email: nothing changes without the code.',
      reason: 'You got this email because this address was entered as the new email of a NoosGuard account.',
    }),
    email_changed: (d: MailData['email_changed']): Block => ({
      tone: 'warn',
      preheader: `Your NoosGuard sign-in email is now ${d.newEmail}.`,
      eyebrow: 'Security alert',
      title: 'Your sign-in email was changed',
      paragraphs: [`Hi ${d.name}, the sign-in email of your NoosGuard account was just changed. Sign in with the new address from now on; security emails go there too.`],
      facts: [['Old email', d.oldEmail], ['New email', d.newEmail], ['When', d.when]],
      cta: { label: 'View account', url: d.accountUrl },
      callout: 'Not you? Reply to this email now so we can lock the account and restore your email.',
      reason: 'Required security email: sent to the old address whenever the sign-in email changes.',
    }),
    dev_quickstart: (d: MailData['dev_quickstart']): Block => ({
      tone: 'info',
      preheader: `API docs and integration steps for ${d.company}.`,
      eyebrow: 'For developers',
      title: 'Integrate NoosGuard in 4 steps',
      paragraphs: [`Hi ${d.name}, here is the shortest path for ${d.company} to protect its checkout with NoosGuard. Every step runs in test mode, with no real money.`],
      steps: [
        { title: 'Get a test API key', body: 'The secret key ngk_test_… is shown once; keep it on your server.', url: d.keysUrl, link: 'API & webhook' },
        { title: 'Call checkout.start from your server', body: 'Create a session before charging; NoosGuard answers ALLOW, HOLD or DENY.', url: d.docsUrl, link: 'API docs' },
        { title: 'Receive webhooks', body: 'Verify X-NoosGuard-Signature with ng.webhooks.verify, then answer 2xx quickly.', url: d.webhooksUrl, link: 'Send a test event' },
        { title: 'Try sandbox values', body: 'customerRef test_hold_* / test_deny_*, or amount 1337, to see every outcome.', url: d.sandboxUrl, link: 'Sandbox values' },
      ],
      snippet: devSnippet(d.sdkUrl),
      cta: { label: 'Open the integration hub', url: d.integrateUrl },
      secondary: [{ label: 'Try the API', url: d.explorerUrl }],
      reason: 'You got this email because your business created its first API key or you asked for the API docs.',
    }),
    welcome: (d: MailData['welcome']): Block => ({
      tone: 'info',
      preheader: `Your NoosGuard account for ${d.company} is ready in test mode.`,
      eyebrow: 'Welcome',
      title: `Hi ${d.name}, NoosGuard is ready`,
      paragraphs: [
        `The account for ${d.company} is set up in test mode: try every feature without touching real payments.`,
        'Three first steps below; the dashboard ticks each one off as you go.',
      ],
      facts: [
        ['Business', d.company],
        ['Mode', 'Test — no real payments'],
      ],
      steps: [
        { title: 'Get a test API key', body: 'In API & webhook; the secret key is shown once.', url: d.settingsUrl, link: 'API & webhook' },
        { title: 'Integrate on your stack', body: 'Node, Next.js, PHP, Python, WooCommerce or the hosted checkout page.', url: d.integrateUrl, link: 'Integration hub' },
        { title: 'Run the integration check', body: 'NoosGuard checks each part for real and ticks it off.', url: d.docsUrl, link: 'API docs' },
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
    signup_code: (d) => `${d.code} là mã xác nhận NoosGuard của bạn`,
    email_change_code: (d) => `${d.code} là mã xác nhận email mới`,
    email_changed: () => 'Cảnh báo: email đăng nhập NoosGuard đã đổi',
    dev_quickstart: (d) => `Tài liệu API NoosGuard cho ${d.company}`,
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
    signup_code: (d) => `${d.code} is your NoosGuard confirmation code`,
    email_change_code: (d) => `${d.code} is your new-email confirmation code`,
    email_changed: () => 'Security alert: your NoosGuard sign-in email changed',
    dev_quickstart: (d) => `NoosGuard API docs for ${d.company}`,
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

/** The same logo file, for previews in the admin site (as a data URI). */
export const LOGO_PATH = new URL('../assets/email-logo.png', import.meta.url).pathname;

/** Footer and header links, on the deployment's own addresses. */
export function mailLinks(): MailLinks {
  const trim = (u: string | undefined) => (u ?? '').replace(/\/$/, '');
  const dash = trim(process.env.NG_DASH_URL || process.env.NG_PUBLIC_URL) || 'http://localhost:8787';
  const site = trim(process.env.NG_SITE_URL || process.env.NG_PUBLIC_URL) || dash;
  return { site, dash: `${dash}/admin`, docs: `${dash}/admin/developers`, support: `${site}/contact` };
}

/** The logo is a normal https image on the site: every mail app shows it the
    same way (inline cid attachments render differently across Gmail, Outlook
    and Apple Mail). Previews pass a data URI instead. */
export const logoUrl = (links: MailLinks) => `${links.site}/email/noosguard-mark.png`;

export function renderMail<K extends MailKind>(kind: K, data: MailData[K], locale: MailLocale = 'vi', logoSrc?: string, links: MailLinks = mailLinks()): Rendered {
  logoSrc ??= logoUrl(links);
  const block = (T[locale][kind] as (d: MailData[K]) => Block)(data);
  const subject = (SUBJECT[locale][kind] as (d: MailData[K]) => string)(data).replace(/[\r\n]+/g, ' ').slice(0, 200);
  return { subject, html: layout(block, locale, logoSrc, links), text: plain(block, locale, links) };
}

/** Example data for previews and test sends (clearly fictional). */
export function sampleData(kind: MailKind, base: string): MailData[MailKind] {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const S: { [K in MailKind]: MailData[K] } = {
    signup_code: { name: 'Lan', code: '482913', minutes: 15 },
    email_change_code: { name: 'Lan', code: '482913', minutes: 15, newEmail: 'lan.new@example.com' },
    email_changed: { name: 'Lan', oldEmail: 'lan@example.com', newEmail: 'lan.new@example.com', when: now, accountUrl: `${base}/admin/account` },
    dev_quickstart: { name: 'Lan', company: 'Lan Shop', sdkUrl: `${base}/sdk/noosguard-node-1.3.0.tgz`, docsUrl: `${base}/admin/developers?tab=api`, explorerUrl: `${base}/admin/developers?tab=explorer`, integrateUrl: `${base}/admin/integrate`, keysUrl: `${base}/admin/integrations`, sandboxUrl: `${base}/admin/developers?tab=sandbox`, webhooksUrl: `${base}/admin/developers?tab=webhooks` },
    welcome: { name: 'Lan', company: 'Lan Shop', loginUrl: `${base}/admin/login`, integrateUrl: `${base}/admin/integrate`, docsUrl: `${base}/admin/developers`, settingsUrl: `${base}/admin/integrations` },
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

/* ------------------------------------------------------------ custom email */

/** A template staff write in the console and send to one customer at a time. */
export interface CustomTemplate {
  locale: MailLocale;
  tone: Tone;
  subject: string;
  heading: string;
  body: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
}
/** What the placeholders are filled with for one recipient. */
export interface CustomVars {
  name: string;
  email: string;
  company: string;
  /** The person on the team who sends it, signed under the body. */
  sender?: string | null;
}
export const CUSTOM_TONES = ['info', 'ok', 'warn', 'danger'] as const;
export const CUSTOM_PLACEHOLDERS = ['name', 'company', 'email', 'dashboard'] as const;

/** {{name}} etc. → the recipient's values. Unknown placeholders are left as typed so a typo shows in the preview. */
export function fillPlaceholders(text: string, vars: CustomVars, links: MailLinks): string {
  const v: Record<string, string> = { name: vars.name, company: vars.company, email: vars.email, dashboard: links.dash };
  return text.replace(/\{\{\s*([a-z]+)\s*\}\}/gi, (m, k: string) => v[k.toLowerCase()] ?? m);
}

/** Placeholders in a text that the renderer does not know (shown as a warning in the editor). */
export const unknownPlaceholders = (text: string) =>
  [...text.matchAll(/\{\{\s*([a-z]+)\s*\}\}/gi)].map((m) => m[1].toLowerCase()).filter((k) => !(CUSTOM_PLACEHOLDERS as readonly string[]).includes(k));

const CUSTOM_COPY: Record<MailLocale, { eyebrow: string; reason: (company: string) => string; sign: (who: string) => string }> = {
  vi: {
    eyebrow: 'Từ đội NoosGuard',
    reason: (company) => (company ? `Bạn nhận thư này vì ${company} dùng hoặc đang tìm hiểu NoosGuard.` : 'Bạn nhận thư này vì bạn dùng hoặc đang tìm hiểu NoosGuard.'),
    sign: (who) => `${who}\nĐội NoosGuard`,
  },
  en: {
    eyebrow: 'From the NoosGuard team',
    reason: (company) => (company ? `You are receiving this because ${company} uses or is evaluating NoosGuard.` : 'You are receiving this because you use or are evaluating NoosGuard.'),
    sign: (who) => `${who}\nThe NoosGuard team`,
  },
};

export function renderCustom(t: CustomTemplate, vars: CustomVars, logoSrc?: string, links: MailLinks = mailLinks()): Rendered {
  logoSrc ??= logoUrl(links);
  const c = CUSTOM_COPY[t.locale];
  const f = (s: string) => fillPlaceholders(s, vars, links);
  const paragraphs = f(t.body.replace(/\r\n/g, '\n'))
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (vars.sender?.trim()) paragraphs.push(c.sign(vars.sender.trim()));
  const url = t.ctaUrl ? f(t.ctaUrl).trim() : '';
  const block: Block = {
    tone: t.tone,
    preheader: f(t.heading),
    eyebrow: c.eyebrow,
    title: f(t.heading),
    paragraphs,
    cta: t.ctaLabel?.trim() && /^https?:\/\//.test(url) ? { label: f(t.ctaLabel.trim()), url } : undefined,
    reason: c.reason(vars.company),
    personal: true,
  };
  const subject = f(t.subject).replace(/[\r\n]+/g, ' ').slice(0, 200);
  return { subject, html: layout(block, t.locale, logoSrc, links), text: plain(block, t.locale, links) };
}
