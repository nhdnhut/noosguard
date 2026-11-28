import nodemailer from 'nodemailer';

/* Outgoing email. Real SMTP only (SMTP_URL, e.g. smtps://user:app-password@smtp.gmail.com:465,
   and MAIL_FROM). Without it, nothing pretends to send: callers get `false`
   and the UI says email is not configured. */

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

export const mailConfigured = () => Boolean(process.env.SMTP_URL && process.env.MAIL_FROM);

export async function sendMail(msg: { to: string; subject: string; text: string }): Promise<boolean> {
  if (!mailConfigured()) return false;
  transport ??= nodemailer.createTransport(process.env.SMTP_URL!);
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM, ...msg });
    return true;
  } catch (err) {
    console.error('[noosguard] mail failed', err instanceof Error ? err.message : err);
    return false;
  }
}

/** Absolute URL on the business dashboard host (for links in emails). */
export function dashUrl(path: string) {
  const base = (process.env.NG_DASH_URL || process.env.NG_PUBLIC_URL || 'http://localhost:8787').replace(/\/$/, '');
  return `${base}${path}`;
}
