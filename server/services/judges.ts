import type { Db } from '../db';
import { hashPassword, uuid, verifyPassword } from '../lib/crypto';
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
  // Judge accounts no longer configured are switched off and signed out.
  const stale = await db.query<{ id: string }>(`UPDATE users SET disabled=TRUE WHERE email LIKE $1 AND NOT (email = ANY($2::text[])) AND NOT disabled RETURNING id`, [`%@${JUDGE_DOMAIN}`, [...wanted]]);
  for (const s of stale) await db.query(`DELETE FROM console_sessions WHERE user_id=$1`, [s.id]);
}
