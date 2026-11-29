import nodemailer from 'nodemailer';

/* Outgoing email. Real SMTP only (SMTP_URL, e.g. smtps://user:app-password@smtp.gmail.com:465,
   and MAIL_FROM). Without it, nothing pretends to send: callers get `false`
   and the UI says email is not configured. Templates and the send log live in
   mailer.ts. */

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

export const mailConfigured = () => Boolean(process.env.SMTP_URL && process.env.MAIL_FROM);

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; path: string; cid: string }>;
}

/** Sends one message; never throws. */
export async function deliverMail(msg: MailMessage): Promise<{ ok: boolean; error?: string; messageId?: string }> {
  if (!mailConfigured()) return { ok: false, error: 'not_configured' };
  transport ??= nodemailer.createTransport(process.env.SMTP_URL!);
  try {
    const info = await transport.sendMail({ from: process.env.MAIL_FROM, ...msg });
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    const error = (err instanceof Error ? err.message : String(err)).slice(0, 300);
    console.error('[noosguard] mail failed', error);
    return { ok: false, error };
  }
}

export async function sendMail(msg: MailMessage): Promise<boolean> {
  return (await deliverMail(msg)).ok;
}

/** SMTP host and sender for the status page (never the credentials). */
export function mailStatus() {
  let host: string | null = null;
  try {
    host = process.env.SMTP_URL ? new URL(process.env.SMTP_URL).host : null;
  } catch {
    host = null;
  }
  return { configured: mailConfigured(), host, from: process.env.MAIL_FROM ?? null, staffInbox: process.env.NG_STAFF_EMAIL ?? null };
}

/** Absolute URL on the business dashboard host (for links in emails). */
export function dashUrl(path: string) {
  const base = (process.env.NG_DASH_URL || process.env.NG_PUBLIC_URL || 'http://localhost:8787').replace(/\/$/, '');
  return `${base}${path}`;
}

/** Absolute URL on the platform admin host (staff links). */
export function opsUrl(path: string) {
  const base = (process.env.NG_ADMIN_URL || process.env.NG_DASH_URL || process.env.NG_PUBLIC_URL || 'http://localhost:8787').replace(/\/$/, '');
  return `${base}${path}`;
}
