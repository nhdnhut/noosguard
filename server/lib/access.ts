import type { Context } from 'hono';
import type { Db } from '../db';
import type { Tenant } from '../services/trust';
import { ApiError, forbidden, notFound } from './http';
import { ACTION_PERMISSION, type BuiltinMemberRole, type LegacyAction, MEMBER_PERMISSIONS, type Permission, STAFF_PERMISSIONS, type StaffRole } from './permissions';

/* Access model
   - Platform roles (NoosGuard staff) are global: PLATFORM_ADMIN, FRAUD_ANALYST, AUDITOR.
   - Merchant users (role MERCHANT) act only through memberships:
     OWNER, ADMIN, ANALYST, APPROVER, VIEWER — per business (tenant).
   Maker-checker: makers (analysts) propose, checkers (owner / approver) decide,
   and the server refuses one person doing both on the same proposal. */

export type PlatformRole = StaffRole;
export type UserRole = PlatformRole | 'MERCHANT' | 'MERCHANT_APPROVER';
export type MemberRole = BuiltinMemberRole | 'CUSTOM';

/** A legacy action name (read, manage, review…) or a permission (customers.pii…). */
export type Action = LegacyAction | Permission;
const toPermission = (a: Action): Permission => (a in ACTION_PERMISSION ? ACTION_PERMISSION[a as LegacyAction] : (a as Permission));

export interface ConsoleUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const isPlatform = (u: ConsoleUser): u is ConsoleUser & { role: PlatformRole } => u.role in STAFF_PERMISSIONS;

export interface TenantContext {
  user: ConsoleUser;
  tenant: Tenant & { webhook_url: string | null };
  memberRole: MemberRole | null;
  /** The custom role's name when memberRole is CUSTOM. */
  customRole: string | null;
  permissions: Set<Permission>;
  livemode: boolean;
  can: (action: Action) => boolean;
  require: (action: Action) => void;
  actor: { id: string; label: string };
}

export async function tenantContext(db: Db, c: Context, user: ConsoleUser, tenantId?: string | null): Promise<TenantContext> {
  const requested =
    tenantId ?? c.req.query('tenant') ?? (/\/tenants\/[^/]+/.test(c.req.path) ? c.req.param('id') : null) ?? null;
  const livemode = (c.req.query('mode') ?? 'test') === 'live';

  let row: (Omit<Tenant, 'livemode'> & { webhook_url: string | null; member_role: MemberRole | null; custom_role_id: string | null; require_2fa: boolean; suspended: boolean }) | undefined;
  if (requested && /^[0-9a-f-]{36}$/i.test(requested)) {
    [row] = await db.query(
      `SELECT t.id, t.slug, t.name, t.pulse_config, t.webhook_url, m.role AS member_role, m.custom_role_id, t.require_2fa, (t.suspended_at IS NOT NULL) AS suspended
       FROM tenants t LEFT JOIN tenant_members m ON m.tenant_id = t.id AND m.user_id = $2 WHERE t.id = $1`,
      [requested, user.id],
    );
  } else if (!requested) {
    // Default tenant: first membership, or the first tenant for platform staff.
    [row] = await db.query(
      isPlatform(user)
        ? `SELECT t.id, t.slug, t.name, t.pulse_config, t.webhook_url, NULL AS member_role, NULL AS custom_role_id, t.require_2fa, (t.suspended_at IS NOT NULL) AS suspended FROM tenants t ORDER BY t.created_at LIMIT 1`
        : `SELECT t.id, t.slug, t.name, t.pulse_config, t.webhook_url, m.role AS member_role, m.custom_role_id, t.require_2fa, (t.suspended_at IS NOT NULL) AS suspended
           FROM tenant_members m JOIN tenants t ON t.id = m.tenant_id WHERE m.user_id = $1 ORDER BY m.created_at LIMIT 1`,
      isPlatform(user) ? [] : [user.id],
    );
  }
  if (!row) throw notFound('Business not found.');
  if (!row.member_role && !isPlatform(user)) throw forbidden('You are not a member of this business.');

  // A business can require two-step sign-in from its members (staff are governed by NoosGuard).
  if (row.require_2fa && row.member_role && !isPlatform(user)) {
    const [mfa] = await db.query(`SELECT 1 FROM users WHERE id=$1 AND totp_enabled_at IS NOT NULL`, [user.id]);
    if (!mfa) throw new ApiError(403, 'two_factor_required', `${row.name} requires two-step sign-in. Turn it on in Account → Security, then come back.`);
  }
  let custom: { name: string; permissions: Permission[] } | null = null;
  if (row.member_role === 'CUSTOM' && row.custom_role_id) {
    [custom] = await db.query<{ name: string; permissions: Permission[] }>(`SELECT name, permissions FROM tenant_roles WHERE id=$1 AND tenant_id=$2`, [row.custom_role_id, row.id]);
  }
  const actions = new Set<Permission>([
    ...(row.member_role === 'CUSTOM' ? (custom?.permissions ?? []) : row.member_role ? MEMBER_PERMISSIONS[row.member_role] : []),
    ...(isPlatform(user) ? STAFF_PERMISSIONS[user.role as PlatformRole] : []),
  ]);
  // A suspended business stays readable to its members, but nothing changes
  // until NoosGuard reactivates it (platform staff keep their actions).
  if (row.suspended && !isPlatform(user)) for (const a of [...actions]) if (a !== 'sessions.read' && a !== 'audit.read' && a !== 'customers.pii') actions.delete(a);
  const can = (a: Action) => actions.has(toPermission(a));
  return {
    user,
    tenant: { id: row.id, slug: row.slug, name: row.name, pulse_config: row.pulse_config, webhook_url: row.webhook_url, livemode },
    memberRole: row.member_role,
    customRole: custom?.name ?? null,
    permissions: actions,
    livemode,
    can,
    require: (a) => {
      if (!can(a) && row!.suspended) throw forbidden('This business is suspended by NoosGuard. Contact support to reactivate it.');
      if (!can(a)) throw forbidden(`Your role cannot perform "${a}" for this business.`);
    },
    actor: { id: user.id, label: `${user.email} (${custom?.name ?? row.member_role ?? user.role})` },
  };
}
