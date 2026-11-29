import type { Db } from '../db';
import { decryptSecret } from '../lib/crypto';
import { dashUrl, mailConfigured } from './mail';
import { sendTemplate } from './mailer';

/* Merchant notifications. Telegram uses the merchant's own bot (token stored
   encrypted); email needs SMTP on this deployment. Failures are recorded on
   the channel and shown in Settings, never retried silently forever. */

export const NOTIFY_EVENTS = ['session.held', 'session.auto_decided', 'anomaly', 'case.overdue'] as const;
export type NotifyEvent = (typeof NOTIFY_EVENTS)[number];

interface Channel {
  id: string;
  kind: 'telegram' | 'email';
  target: string;
  secret_enc: string | null;
  events: string[];
}

export async function sendTelegram(token: string, chatId: string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(8000),
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!res.ok || !body.ok) throw new Error(body.description ? `Telegram: ${body.description}` : `Telegram HTTP ${res.status}`);
}

export async function deliver(db: Db, ch: Channel, subject: string, text: string) {
  try {
    if (ch.kind === 'telegram') await sendTelegram(decryptSecret(ch.secret_enc ?? ''), ch.target, `${subject}\n\n${text}`);
    else if (!mailConfigured()) throw new Error('Email is not configured on this deployment.');
    else if (!(await sendTemplate(db, 'alert', ch.target, { subject, text }))) throw new Error('Email could not be sent.');
    await db.query(`UPDATE notification_channels SET last_ok_at=NOW(), last_error=NULL WHERE id=$1`, [ch.id]);
    return { ok: true as const };
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err)).slice(0, 200);
    await db.query(`UPDATE notification_channels SET last_error=$2 WHERE id=$1`, [ch.id, msg]);
    return { ok: false as const, error: msg };
  }
}

export async function notifyTenant(db: Db, tenantId: string, event: NotifyEvent, subject: string, text: string) {
  const channels = await db.query<Channel>(
    `SELECT id, kind, target, secret_enc, events FROM notification_channels WHERE tenant_id=$1 AND enabled AND $2 = ANY(events)`,
    [tenantId, event],
  );
  await Promise.all(channels.map((ch) => deliver(db, ch, subject, text)));
}

const money = (cents: number, currency: string) =>
  currency === 'VND' ? `${cents.toLocaleString('vi-VN')} ₫` : `${(cents / 100).toFixed(2)} ${currency}`;

export function holdMessage(e: { orderRef: string; amountCents: number; currency: string; reasons: string[]; sessionId: string; livemode: boolean }) {
  return {
    subject: `NoosGuard: payment ${e.orderRef} held for review${e.livemode ? '' : ' (test)'}`,
    text: `${money(e.amountCents, e.currency)} · ${e.reasons.slice(0, 2).join('; ')}\nReview: ${dashUrl(`/admin/sessions/${e.sessionId}`)}`,
  };
}
