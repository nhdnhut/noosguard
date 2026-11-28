import * as webpush from 'web-push';
import type { Db, Queryable } from '../db';
import { decryptSecret, encryptSecret } from '../lib/crypto';

/* Web Push for NoosID approvals. A shopper who allows notifications gets a
   push the moment a shop asks them to approve a payment; tapping it opens
   the approval. In-app polling stays as the fallback.

   VAPID keys come from NG_VAPID_PUBLIC_KEY / NG_VAPID_PRIVATE_KEY, or are
   generated once and stored (private key encrypted) in platform_kv. Only
   known browser push services are contacted (no arbitrary egress). */

const PUSH_HOSTS = [
  /(^|\.)fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)web\.push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
  /(^|\.)push\.apple\.com$/,
];

export function isPushEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((r) => r.test(u.hostname));
  } catch {
    return false;
  }
}

let keys: { publicKey: string; privateKey: string } | null = null;

export async function vapidKeys(q: Queryable) {
  if (keys) return keys;
  if (process.env.NG_VAPID_PUBLIC_KEY && process.env.NG_VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.NG_VAPID_PUBLIC_KEY, privateKey: process.env.NG_VAPID_PRIVATE_KEY };
  } else {
    const rows = await q.query<{ key: string; value: string }>(`SELECT key, value FROM platform_kv WHERE key IN ('vapid_public','vapid_private')`);
    const pub = rows.find((r) => r.key === 'vapid_public')?.value;
    const priv = rows.find((r) => r.key === 'vapid_private')?.value;
    if (pub && priv) keys = { publicKey: pub, privateKey: decryptSecret(priv) };
    else {
      const k = webpush.generateVAPIDKeys();
      await q.query(`INSERT INTO platform_kv (key, value) VALUES ('vapid_public',$1), ('vapid_private',$2) ON CONFLICT (key) DO NOTHING`, [
        k.publicKey,
        encryptSecret(k.privateKey),
      ]);
      // Another node may have won the race: re-read what is stored.
      keys = null;
      return vapidKeys(q);
    }
  }
  return keys;
}

export async function subscribe(q: Queryable, userId: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent?: string) {
  await q.query(
    `INSERT INTO noosid_push_subscriptions (endpoint, user_id, p256dh, auth, user_agent) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (endpoint) DO UPDATE SET user_id=$2, p256dh=$3, auth=$4, user_agent=$5, failures=0`,
    [sub.endpoint, userId, sub.keys.p256dh, sub.keys.auth, userAgent?.slice(0, 200) ?? null],
  );
}

export async function unsubscribe(q: Queryable, userId: string, endpoint: string) {
  await q.query(`DELETE FROM noosid_push_subscriptions WHERE endpoint=$1 AND user_id=$2`, [endpoint, userId]);
}

/** Fire-and-forget: notify every device of a NoosID user. Never throws. */
export async function notifyUser(db: Db, userId: string, payload: { title: string; body: string; url: string; tag?: string }) {
  try {
    const subs = await db.query<{ endpoint: string; p256dh: string; auth: string }>(
      `SELECT endpoint, p256dh, auth FROM noosid_push_subscriptions WHERE user_id=$1 AND failures < 5`,
      [userId],
    );
    if (!subs.length) return { sent: 0 };
    const k = await vapidKeys(db);
    const subject = process.env.NG_PUBLIC_URL?.startsWith('https://') ? process.env.NG_PUBLIC_URL : 'mailto:security@noosforge.invalid';
    let sent = 0;
    for (const s of subs) {
      if (!isPushEndpoint(s.endpoint)) continue;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
          vapidDetails: { subject, publicKey: k.publicKey, privateKey: k.privateKey },
          TTL: 600,
          urgency: 'high',
          timeout: 8000,
        });
        sent++;
        await db.query(`UPDATE noosid_push_subscriptions SET last_success_at=NOW(), failures=0 WHERE endpoint=$1`, [s.endpoint]);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.query(`DELETE FROM noosid_push_subscriptions WHERE endpoint=$1`, [s.endpoint]);
        else await db.query(`UPDATE noosid_push_subscriptions SET failures=failures+1 WHERE endpoint=$1`, [s.endpoint]);
      }
    }
    return { sent };
  } catch (err) {
    console.warn('[push] failed:', err instanceof Error ? err.message : err);
    return { sent: 0 };
  }
}
