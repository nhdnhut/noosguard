import type { Db } from '../db';
import { mailConfigured } from './mail';
import { sendTemplate } from './mailer';
import { sendTelegram } from './notify';

/* Alerts for the people running NoosGuard. Sent to the operators' own
   Telegram chat (NG_OPS_TELEGRAM_TOKEN + NG_OPS_TELEGRAM_CHAT) and/or email
   (NG_OPS_EMAIL, needs SMTP). Without either, alerts are only shown in /ops,
   and the page says so. */

export function opsChannels() {
  const telegram = Boolean(process.env.NG_OPS_TELEGRAM_TOKEN && process.env.NG_OPS_TELEGRAM_CHAT);
  const email = Boolean(process.env.NG_OPS_EMAIL && mailConfigured());
  return { telegram, email };
}

export async function raiseOpsAlert(db: Db, a: { source: string; target: string; state: 'down' | 'recovered' | 'info'; detail?: Record<string, unknown>; text: string }) {
  const ch = opsChannels();
  const sent: string[] = [];
  if (ch.telegram) {
    try {
      await sendTelegram(process.env.NG_OPS_TELEGRAM_TOKEN!, process.env.NG_OPS_TELEGRAM_CHAT!, a.text);
      sent.push('telegram');
    } catch {
      /* recorded below as not delivered there */
    }
  }
  if (ch.email && (await sendTemplate(db, 'alert', process.env.NG_OPS_EMAIL!, { subject: a.text.split('\n')[0].slice(0, 120), text: a.text }, { locale: 'en' }).catch(() => false))) sent.push('email');
  await db.query(`INSERT INTO ops_alerts (source, target, state, detail, delivered) VALUES ($1,$2,$3,$4,$5)`, [
    a.source,
    a.target,
    a.state,
    JSON.stringify(a.detail ?? {}),
    sent.length ? sent.join(',') : null,
  ]);
}

/** After each monitor round: two failed checks in a row open an alert; the first good check after it closes it. */
export async function evaluateUptime(db: Db) {
  const rows = await db.query<{ target: string; url: string; last2: boolean[]; errors: Array<string | null>; codes: Array<number | null> }>(
    `SELECT target, MAX(url) AS url,
            (ARRAY_AGG(ok ORDER BY checked_at DESC))[1:2] AS last2,
            (ARRAY_AGG(error ORDER BY checked_at DESC))[1:1] AS errors,
            (ARRAY_AGG(status_code ORDER BY checked_at DESC))[1:1] AS codes
     FROM uptime_checks WHERE checked_at > NOW() - interval '2 hours' GROUP BY target`,
  );
  for (const r of rows) {
    const [open] = await db.query<{ state: string }>(
      `SELECT state FROM ops_alerts WHERE source='monitor' AND target=$1 ORDER BY created_at DESC LIMIT 1`,
      [r.target],
    );
    const isDown = open?.state === 'down';
    if (!isDown && r.last2.length === 2 && r.last2.every((ok) => !ok)) {
      await raiseOpsAlert(db, {
        source: 'monitor',
        target: r.target,
        state: 'down',
        detail: { url: r.url, status: r.codes[0], error: r.errors[0] },
        text: `NoosGuard ops: ${r.target} is DOWN\n${r.url}\n${r.codes[0] ? `HTTP ${r.codes[0]}` : r.errors[0] ?? ''}`,
      });
    } else if (isDown && r.last2[0] === true) {
      await raiseOpsAlert(db, { source: 'monitor', target: r.target, state: 'recovered', detail: { url: r.url }, text: `NoosGuard ops: ${r.target} recovered\n${r.url}` });
    }
  }
}

export async function opsHealth(db: Db) {
  const backups = await db.query(
    `SELECT DISTINCT ON (kind) kind, ok, detail, created_at FROM ops_backups ORDER BY kind, created_at DESC`,
  );
  const [lastGood] = await db.query<{ created_at: string }>(`SELECT created_at FROM ops_backups WHERE kind='restore_check' AND ok ORDER BY created_at DESC LIMIT 1`);
  const alerts = await db.query(`SELECT id, source, target, state, detail, delivered, created_at FROM ops_alerts ORDER BY created_at DESC LIMIT 30`);
  const open = await db.query(
    `SELECT DISTINCT ON (source, target) source, target, state, created_at FROM ops_alerts WHERE source IN ('monitor','watchdog') ORDER BY source, target, created_at DESC`,
  );
  return {
    backups,
    lastVerifiedBackup: lastGood?.created_at ?? null,
    alerts,
    openAlerts: open.filter((o) => (o as { state: string }).state === 'down'),
    channels: opsChannels(),
  };
}
