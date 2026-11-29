import type { Context } from 'hono';
import type { Db } from '../db';
import type { Tenant } from '../services/trust';
import { forbidden, notFound } from './http';

/* Access model
   - Platform roles (NoosGuard staff) are global: PLATFORM_ADMIN, FRAUD_ANALYST, AUDITOR.
   - Merchant users (role MERCHANT) act only through memberships:
     OWNER, ADMIN, ANALYST, APPROVER, VIEWER — per business (tenant).
   Maker-checker: makers (analysts) propose, checkers (owner / approver) decide,
   and the server refuses one person doing both on the same proposal. */

export type PlatformRole = 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'AUDITOR';
export type UserRole = PlatformRole | 'MERCHANT' | 'MERCHANT_APPROVER';
export type MemberRole = 'OWNER' | 'ADMIN' | 'ANALYST' | 'APPROVER' | 'VIEWER';

export type Action =
  | 'read'
  | 'manage' // keys, webhooks, sites, settings, card statuses
  | 'members'
  | 'propose' // maker
  | 'approve' // checker for policies
  | 'review' // release / reject held sessions
  | 'scripts' // NoosShield script authorization
  | 'ack'
  | 'audit'
  | 'lab' // run Sandbox Lab simulations (test mode only)
  | 'cases'; // work fraud cases: assign, notes, evidence, confirm fraud / legit

const MEMBER_ACTIONS: Record<MemberRole, Action[]> = {
  OWNER: ['read', 'manage', 'members', 'propose', 'approve', 'review', 'scripts', 'ack', 'audit', 'lab', 'cases'],
  ADMIN: ['read', 'manage', 'members', 'propose', 'scripts', 'ack', 'audit', 'lab', 'cases'],
  ANALYST: ['read', 'propose', 'ack', 'lab', 'cases'],
  APPROVER: ['read', 'approve', 'review', 'scripts', 'ack'],
  VIEWER: ['read'],
};

const PLATFORM_ACTIONS: Record<PlatformRole, Action[]> = {
  PLATFORM_ADMIN: ['read', 'manage', 'members', 'scripts', 'ack', 'audit', 'lab'],
  FRAUD_ANALYST: ['read', 'propose', 'ack', 'lab', 'cases'],
  AUDITOR: ['read', 'audit'],
};

export interface ConsoleUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const isPlatform = (u: ConsoleUser): u is ConsoleUser & { role: PlatformRole } =>
  u.role === 'PLATFORM_ADMIN' || u.role === 'FRAUD_ANALYST' || u.role === 'AUDITOR';

export interface TenantContext {
  user: ConsoleUser;
  tenant: Tenant & { webhook_url: string | null };
  memberRole: MemberRole | null;
  livemode: boolean;
  can: (action: Action) => boolean;
  require: (action: Action) => void;
  actor: { id: string; label: string };
}

export async function tenantContext(db: Db, c: Context, user: ConsoleUser, tenantId?: string | null): Promise<TenantContext> {
  const requested =
    tenantId ?? c.req.query('tenant') ?? (/\/tenants\/[^/]+/.test(c.req.path) ? c.req.param('id') : null) ?? null;
  const livemode = (c.req.query('mode') ?? 'test') === 'live';

  let row: (Omit<Tenant, 'livemode'> & { webhook_url: string | null; member_role: MemberRole | null; suspended: boolean }) | undefined;
  if (requested && /^[0-9a-f-]{36}$/i.test(requested)) {
    [row] = await db.query(
      `SELECT t.id, t.slug, t.name, t.pulse_config, t.webhook_url, m.role AS member_role, (t.suspended_at IS NOT NULL) AS suspended
       FROM tenants t LEFT JOIN tenant_members m ON m.tenant_id = t.id AND m.user_id = $2 WHERE t.id = $1`,
      [requested, user.id],
    );
  } else if (!requested) {
    // Default tenant: first membership, or the first tenant for platform staff.
    [row] = await db.query(
      isPlatform(user)
        ? `SELECT t.id, t.slug, t.name, t.pulse_config, t.webhook_url, NULL AS member_role, (t.suspended_at IS NOT NULL) AS suspended FROM tenants t ORDER BY t.created_at LIMIT 1`
        : `SELECT t.id, t.slug, t.name, t.pulse_config, t.webhook_url, m.role AS member_role, (t.suspended_at IS NOT NULL) AS suspended
           FROM tenant_members m JOIN tenants t ON t.id = m.tenant_id WHERE m.user_id = $1 ORDER BY m.created_at LIMIT 1`,
      isPlatform(user) ? [] : [user.id],
    );
  }
  if (!row) throw notFound('Business not found.');
  if (!row.member_role && !isPlatform(user)) throw forbidden('You are not a member of this business.');

  const actions = new Set<Action>([
    ...(row.member_role ? MEMBER_ACTIONS[row.member_role] : []),
    ...(isPlatform(user) ? PLATFORM_ACTIONS[user.role as PlatformRole] : []),
  ]);
  // A suspended business stays readable to its members, but nothing changes
  // until NoosGuard reactivates it (platform staff keep their actions).
  if (row.suspended && !isPlatform(user)) for (const a of [...actions]) if (a !== 'read' && a !== 'audit') actions.delete(a);
  const can = (a: Action) => actions.has(a);
  return {
    user,
    tenant: { id: row.id, slug: row.slug, name: row.name, pulse_config: row.pulse_config, webhook_url: row.webhook_url, livemode },
    memberRole: row.member_role,
    livemode,
    can,
    require: (a) => {
      if (!can(a) && row!.suspended) throw forbidden('This business is suspended by NoosGuard. Contact support to reactivate it.');
      if (!can(a)) throw forbidden(`Your role cannot perform "${a}" for this business.`);
    },
    actor: { id: user.id, label: `${user.email} (${row.member_role ?? user.role})` },
  };
}
