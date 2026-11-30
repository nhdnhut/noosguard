import type { Db } from '../db';
import crypto from 'node:crypto';
import { hashPassword, uuid, verifyPassword } from '../lib/crypto';
import { newHandle } from './noosid';
import { audit, SYSTEM } from './audit';

/* Judge accounts: shared sign-ins for a competition jury, set only through the
   deployment's environment (never in code):
     NG_JUDGE_SITE_USER  — platform admin site (PLATFORM_ADMIN)
     NG_JUDGE_DASH_USER  — business dashboard (OWNER of the demo businesses)
     NG_JUDGE_PASSWORD   — their password
   They sign in with the user name (no @); it is stored as <name>@judges.local,
   a reserved address that never receives email. Removing the variables and
   restarting disables them. Account-takeover actions are locked for them
   (see JUDGE_LOCKED in routes/console.ts). */

export const JUDGE_DOMAIN = 'judges.local';
export const isJudge = (email: string) => email.toLowerCase().endsWith(`@${JUDGE_DOMAIN}`);
/** "momotech-admin-dash" → "momotech-admin-dash@judges.local"; emails pass through. */
export const loginKey = (id: string) => {
  const v = id.trim().toLowerCase();
  return v.includes('@') ? v : `${v}@${JUDGE_DOMAIN}`;
};

const DEMO_TENANT_SLUGS = ['amazoo', 'noosforge-store', 'wp-test-shop'];

export async function ensureJudges(db: Db) {
  const password = process.env.NG_JUDGE_PASSWORD ?? '';
  const specs = [
    { user: process.env.NG_JUDGE_SITE_USER, role: 'PLATFORM_ADMIN', name: 'Giám khảo · Admin site' },
    { user: process.env.NG_JUDGE_DASH_USER, role: 'MERCHANT', name: 'Giám khảo · Dashboard' },
  ];
  const wanted = new Set<string>();
  for (const s of specs) {
    if (!s.user || !password || !/^[a-z0-9._-]{3,60}$/i.test(s.user)) continue;
    const email = loginKey(s.user);
    wanted.add(email);
    const [u] = await db.query<{ id: string; password_hash: string; disabled: boolean }>(`SELECT id, password_hash, disabled FROM users WHERE email=$1`, [email]);
    let id = u?.id;
    if (!u) {
      id = uuid();
      await db.query(`INSERT INTO users (id, email, name, password_hash, role, locale, email_verified_at) VALUES ($1,$2,$3,$4,$5,'vi',NOW())`, [id, email, s.name, hashPassword(password), s.role]);
      await audit(db, SYSTEM, 'judges.account_created', { target: email, detail: { role: s.role } });
    } else if (u.disabled || !verifyPassword(password, u.password_hash)) {
      await db.query(`UPDATE users SET password_hash=$2, disabled=FALSE, role=$3 WHERE id=$1`, [u.id, hashPassword(password), s.role]);
    }
    if (s.role === 'MERCHANT' && id) {
      const tenants = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE slug = ANY($1::text[])`, [DEMO_TENANT_SLUGS]);
      for (const t of tenants) {
        await db.query(`INSERT INTO tenant_members (tenant_id, user_id, role) VALUES ($1,$2,'OWNER') ON CONFLICT (tenant_id, user_id) DO UPDATE SET role='OWNER'`, [t.id, id]);
      }
    }
  }
  await ensureNoosidJudge(db);
  // Judge accounts no longer configured are switched off and signed out.
  const stale = await db.query<{ id: string }>(`UPDATE users SET disabled=TRUE WHERE email LIKE $1 AND NOT (email = ANY($2::text[])) AND NOT disabled RETURNING id`, [`%@${JUDGE_DOMAIN}`, [...wanted]]);
  for (const s of stale) await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [s.id]);
}

/** NoosID is passwordless; a jury gets a separate sign-in with
    NG_JUDGE_NOOSID_USER + NG_JUDGE_PASSWORD (then adds its own passkey to
    approve payments — approvals always need a passkey). */
export const noosidJudge = () => {
  const user = (process.env.NG_JUDGE_NOOSID_USER ?? '').trim().toLowerCase();
  const password = process.env.NG_JUDGE_PASSWORD ?? '';
  return user && password && /^[a-z0-9._-]{3,60}$/.test(user) ? { user, password, email: `${user}@${JUDGE_DOMAIN}` } : null;
};

async function ensureNoosidJudge(db: Db) {
  const j = noosidJudge();
  if (j) {
    const [u] = await db.query<{ id: string }>(`SELECT id FROM noosid_users WHERE email=$1`, [j.email]);
    if (!u) {
      await db.query(`INSERT INTO noosid_users (id, email, display_name, webauthn_user_id, handle) VALUES ($1,$2,$3,$4,$5)`, [
        uuid(),
        j.email,
        'Giám khảo NoosID',
        crypto.randomBytes(32).toString('base64url'),
        newHandle(),
      ]);
    } else await db.query(`UPDATE noosid_users SET status='ACTIVE' WHERE id=$1`, [u.id]);
  }
  const stale = await db.query<{ id: string }>(
    `UPDATE noosid_users SET status='LOCKED' WHERE email LIKE $1 AND email <> $2 AND status='ACTIVE' RETURNING id`,
    [`%@${JUDGE_DOMAIN}`, j?.email ?? ''],
  );
  for (const s of stale) await db.query(`DELETE FROM noosid_sessions WHERE user_id=$1`, [s.id]);
}

/** Checks the NoosID jury sign-in; returns the NoosID user id. */
export async function noosidJudgeLogin(db: Db, user: string, password: string) {
  const j = noosidJudge();
  if (!j) return null;
  const a = Buffer.from(crypto.createHash('sha256').update(user.trim().toLowerCase()).digest('hex'));
  const b = Buffer.from(crypto.createHash('sha256').update(j.user).digest('hex'));
  const p1 = Buffer.from(crypto.createHash('sha256').update(password).digest('hex'));
  const p2 = Buffer.from(crypto.createHash('sha256').update(j.password).digest('hex'));
  if (!(crypto.timingSafeEqual(a, b) && crypto.timingSafeEqual(p1, p2))) return null;
  const [u] = await db.query<{ id: string }>(`SELECT id FROM noosid_users WHERE email=$1 AND status='ACTIVE'`, [j.email]);
  return u?.id ?? null;
}
