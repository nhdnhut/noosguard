import type { Db } from '../db';
import { deliverMail } from './mail';
import { MAIL_KINDS, renderMail, type MailData, type MailKind, type MailLocale } from './mailTemplates';

/* Template sends with a log. Each send is one row in mail_log (kind, address,
   subject, status, error) — never the body, which can hold one-time links.
   Staff can switch off optional kinds; security and reset mail always goes. */

/** Reserved names that can never receive mail (RFC 2606/6761): sending there
    only produces bounces that hurt the sender's reputation. Test accounts use them. */
export const undeliverable = (to: string) =>
  process.env.NG_MAIL_ALLOW_RESERVED !== '1' && /@(?:[^@]*\.)?(?:example\.(?:com|net|org)|[^@.]+\.(?:test|example|invalid|localhost|local)|(?:test|example|invalid|localhost|local))$/i.test(to.trim());

export async function kindEnabled(db: Db, kind: MailKind) {
  if (MAIL_KINDS[kind].required) return true;
  const [row] = await db.query<{ enabled: boolean }>(`SELECT enabled FROM mail_settings WHERE kind=$1`, [kind]);
  return row ? row.enabled : true;
}

export async function sendTemplate<K extends MailKind>(
  db: Db,
  kind: K,
  to: string,
  data: MailData[K],
  opts: { locale?: string | null; userId?: string | null; triggeredBy?: string | null; replyTo?: string; force?: boolean } = {},
): Promise<boolean> {
  const locale: MailLocale = opts.locale === 'en' ? 'en' : 'vi';
  const enabled = opts.force || (await kindEnabled(db, kind));
  const r = await deliverAndLog(db, kind, to, renderMail(kind, data, locale), { ...opts, locale, enabled });
  return r.status === 'SENT';
}

type SendStatus = 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'DISABLED';

/** Send one rendered message (unless switched off or to a reserved address) and log it, without the body. */
export async function deliverAndLog(
  db: Db,
  kind: string,
  to: string,
  m: { subject: string; html: string; text: string },
  opts: { locale: MailLocale; enabled: boolean; userId?: string | null; triggeredBy?: string | null; replyTo?: string; templateId?: string | null },
): Promise<{ status: SendStatus; error: string | null }> {
  let status: SendStatus = 'DISABLED';
  let error: string | null = null;
  let messageId: string | null = null;
  if (undeliverable(to)) {
    error = 'reserved_domain';
  } else if (opts.enabled) {
    const r = await deliverMail({ to, subject: m.subject, text: m.text, html: m.html, replyTo: opts.replyTo });
    status = r.ok ? 'SENT' : r.error === 'not_configured' ? 'NOT_CONFIGURED' : 'FAILED';
    error = r.ok || r.error === 'not_configured' ? null : (r.error ?? 'unknown');
    messageId = r.messageId ?? null;
  }
  await db
    .query(
      `INSERT INTO mail_log (kind, to_email, subject, locale, status, error, message_id, user_id, triggered_by, template_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [kind, to.toLowerCase(), m.subject, opts.locale, status, error, messageId, opts.userId ?? null, opts.triggeredBy ?? null, opts.templateId ?? null],
    )
    .catch((e) => console.error('[noosguard] mail log failed', e instanceof Error ? e.message : e));
  return { status, error };
}

/** Language for a request: the console's chosen language, else the browser's. */
export function requestLocale(header: (name: string) => string | undefined): MailLocale {
  const x = header('x-ng-locale');
  if (x === 'vi' || x === 'en') return x;
  return /^vi\b/i.test(header('accept-language') ?? '') ? 'vi' : 'en';
}

export const fmtWhen = (d = new Date()) => `${d.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
