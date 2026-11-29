/* Permissions: what a person may do in one business (or, for NoosGuard staff,
   across businesses). Built-in roles are fixed sets that reproduce the
   behaviour before custom roles existed (checked by a test). Owners can
   compose custom roles from the same catalog, within guard rails:
   - maker ≠ checker: no role may both propose and approve policies/models;
   - only owners create or change roles, and only owners grant the approve
     and review permissions or members.manage. */

export const PERMISSIONS = [
  'sessions.read',
  'sessions.review',
  'customers.pii',
  'data.export',
  'cases.work',
  'alerts.ack',
  'policies.propose',
  'policies.approve',
  'lists.manage',
  'protection.manage',
  'notifications.manage',
  'connectors.manage',
  'keys.manage',
  'webhooks.manage',
  'developers.use',
  'business.manage',
  'shield.manage',
  'lab.run',
  'members.manage',
  'audit.read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Grouping for the permission matrix in the dashboard. */
export const PERMISSION_GROUPS: Record<string, Permission[]> = {
  payments: ['sessions.read', 'sessions.review', 'customers.pii', 'data.export'],
  fraud: ['cases.work', 'alerts.ack', 'policies.propose', 'policies.approve', 'lab.run'],
  settings: ['protection.manage', 'lists.manage', 'notifications.manage', 'connectors.manage', 'shield.manage', 'business.manage'],
  developers: ['keys.manage', 'webhooks.manage', 'developers.use'],
  team: ['members.manage', 'audit.read'],
};

const ALL = [...PERMISSIONS];
const without = (...p: Permission[]) => ALL.filter((x) => !p.includes(x));

export type BuiltinMemberRole = 'OWNER' | 'ADMIN' | 'ANALYST' | 'APPROVER' | 'VIEWER';
export const MEMBER_PERMISSIONS: Record<BuiltinMemberRole, Permission[]> = {
  OWNER: ALL,
  // Admins run the business setup but are not checkers (maker-checker stays with owners/approvers).
  ADMIN: without('policies.approve', 'sessions.review'),
  ANALYST: ['sessions.read', 'customers.pii', 'data.export', 'cases.work', 'alerts.ack', 'policies.propose', 'lab.run'],
  APPROVER: ['sessions.read', 'customers.pii', 'sessions.review', 'policies.approve', 'shield.manage', 'alerts.ack'],
  // Viewers see the numbers, not who the customers are.
  VIEWER: ['sessions.read'],
};

export type StaffRole = 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'AUDITOR' | 'SUPPORT' | 'COMPLIANCE';
export const STAFF_PERMISSIONS: Record<StaffRole, Permission[]> = {
  PLATFORM_ADMIN: without('policies.propose', 'policies.approve', 'sessions.review', 'cases.work'),
  FRAUD_ANALYST: ['sessions.read', 'customers.pii', 'cases.work', 'alerts.ack', 'policies.propose', 'lab.run'],
  AUDITOR: ['sessions.read', 'audit.read'],
  // Helps businesses: reads everything a business sees, without customer identities.
  SUPPORT: ['sessions.read'],
  // Audits and exports, with identities (legal requests, regulator audits).
  COMPLIANCE: ['sessions.read', 'customers.pii', 'audit.read', 'data.export'],
};

/** Legacy action names used across the routes → the permission they need. */
export const ACTION_PERMISSION = {
  read: 'sessions.read',
  manage: 'business.manage',
  members: 'members.manage',
  propose: 'policies.propose',
  approve: 'policies.approve',
  review: 'sessions.review',
  scripts: 'shield.manage',
  ack: 'alerts.ack',
  audit: 'audit.read',
  lab: 'lab.run',
  cases: 'cases.work',
} as const satisfies Record<string, Permission>;
export type LegacyAction = keyof typeof ACTION_PERMISSION;

/** Permissions only an owner may put into a custom role. */
export const OWNER_ONLY: Permission[] = ['members.manage', 'policies.approve', 'sessions.review'];

/** Guard rails for a custom role; returns a reason when it is not allowed. */
export function checkCustomRole(perms: string[]): string | null {
  const unknown = perms.filter((p) => !(PERMISSIONS as readonly string[]).includes(p));
  if (unknown.length) return `Unknown permissions: ${unknown.join(', ')}`;
  if (perms.includes('policies.propose') && perms.includes('policies.approve')) {
    return 'A role cannot both propose and approve policies or models (maker ≠ checker).';
  }
  if (!perms.includes('sessions.read')) return 'Every role needs sessions.read.';
  return null;
}
