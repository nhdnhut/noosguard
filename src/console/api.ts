import { whenGuarded } from '../lib/closedSiteGuard';
/* Thin client for the NoosGuard console API. Cookies carry the session; every
   mutation sends the console header the server requires for CSRF defence. */

export class ConsoleApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function currentLocale() {
  try {
    return window.localStorage.getItem('ng_locale') === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  // Nothing goes out before the closed-site check has ended any stale session,
  // or a fast sign-in could be undone by that check's logout.
  if (path !== '/auth/logout') await whenGuarded('console');
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(method === 'GET' ? {} : { 'x-noosguard-console': '1' }),
      // Lets the server write email in the language this person uses.
      'x-ng-locale': currentLocale(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } }).error;
    throw new ConsoleApiError(res.status, err?.code ?? 'error', err?.message ?? `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown = {}) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

export type Role = 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'AUDITOR' | 'SUPPORT' | 'COMPLIANCE' | 'MERCHANT' | 'MERCHANT_APPROVER';
export type MemberRole = 'OWNER' | 'ADMIN' | 'ANALYST' | 'APPROVER' | 'VIEWER';
export type Mode = 'test' | 'live';

export interface ConsoleUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  platform: boolean;
  avatarUrl?: string | null;
  locale?: 'vi' | 'en' | null;
  emailVerified?: boolean;
  createdAt?: string | null;
  twoFactor?: boolean;
}

export interface Membership {
  tenantId: string;
  role: MemberRole;
  name: string;
  slug: string;
}

export interface MePayload {
  user: ConsoleUser;
  memberships: Membership[];
  /** Banner staff set for every dashboard (empty = none). */
  notice?: string;
}

export interface SignupPending {
  verify: true;
  verificationId: string;
  email: string;
  minutes: number;
}

export type Permission =
  | 'sessions.read' | 'sessions.review' | 'customers.pii' | 'data.export' | 'cases.work' | 'alerts.ack'
  | 'policies.propose' | 'policies.approve' | 'lists.manage' | 'protection.manage' | 'notifications.manage'
  | 'connectors.manage' | 'keys.manage' | 'webhooks.manage' | 'developers.use' | 'business.manage'
  | 'shield.manage' | 'lab.run' | 'members.manage' | 'audit.read';
export type Action = 'read' | 'manage' | 'members' | 'propose' | 'approve' | 'review' | 'scripts' | 'ack' | 'audit' | 'lab' | 'cases' | Permission;

/* The legacy action names the screens use, mapped to the permission the server checks.
   Only for hiding controls; the server is the authority on every request. */
const ACTION_PERMISSION: Record<string, Permission> = {
  read: 'sessions.read', manage: 'business.manage', members: 'members.manage', propose: 'policies.propose',
  approve: 'policies.approve', review: 'sessions.review', scripts: 'shield.manage', ack: 'alerts.ack',
  audit: 'audit.read', lab: 'lab.run', cases: 'cases.work',
};
export function allowedActions(permissions: string[] | undefined): Set<Action> {
  const have = new Set(permissions ?? []);
  const out = new Set<Action>([...have] as Action[]);
  for (const [a, p] of Object.entries(ACTION_PERMISSION)) if (have.has(p)) out.add(a as Action);
  return out;
}

export interface TenantRow {
  permissions?: string[];
  custom_role?: string | null;
  require_2fa?: boolean;
  id: string;
  slug: string;
  name: string;
  kind: string;
  status: 'ONBOARDING' | 'SANDBOX' | 'LIVE' | string;
  plan: string;
  industry: string | null;
  website: string | null;
  country: string;
  monthly_volume: string | null;
  onboarding: Partial<Record<'shop' | 'connect' | 'try' | 'profile' | 'site' | 'keys' | 'install' | 'verify' | 'protect', boolean>>;
  account_type?: 'BUSINESS' | 'INDIVIDUAL';
  logo_url?: string | null;
  legal_name?: string | null;
  tax_id?: string | null;
  address?: string | null;
  phone?: string | null;
  support_email?: string | null;
  suspended_at?: string | null;
  suspended_reason?: string | null;
  modules: { noosid: boolean; pulse: boolean; shield: boolean; ai: boolean };
  member_role: MemberRole | null;
  sites: string | number;
  publishable_key: string;
  publishable_key_live: string | null;
  webhook_url: string | null;
  allowed_origins: string[];
  pulse_config: Record<string, number>;
  has_webhook_secret: boolean;
  active_keys: string | number;
  active_devices: string | number;
  sessions_24h: string | number;
  created_at: string;
}

export interface TrustSession {
  id: string;
  orderRef: string;
  paymentRef: string | null;
  amountCents: number;
  currency: string;
  customerRef: string;
  status: string;
  verdict: 'ALLOW' | 'HOLD' | 'DENY' | null;
  reasons: string[];
  pulseVerdict: string | null;
  cardBrand?: string | null;
  cardIssuer?: string | null;
  cardLast4?: string | null;
  review: { status: 'PENDING' | 'RELEASED' | 'REJECTED'; at: string | null; note: string | null } | null;
  approvalMethod?: string | null;
  aiSuggestion?: 'release' | 'reject' | 'verify' | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface WindowPrediction {
  predictedClass: 'normal' | 'review' | 'technical' | null;
  probabilities: Record<'normal' | 'review' | 'technical', number>;
  isSmallSample: boolean;
  isEmpty: boolean;
  canProposePolicy: boolean;
  topContributors: Array<{ feature: string; featureValue: number; marginContribution: number }>;
}

export interface WindowCounts {
  requests: number;
  rejected: number;
  gatewayErrors: number;
  distinctDevices: number;
  checkoutEndpoints: number;
  signedOrders: number;
}

export interface Proposal {
  id: string;
  kind: 'HOLD_NEW_DEVICES' | 'HOLD_ABOVE_AMOUNT' | 'OPS_INCIDENT';
  params: Record<string, number | string>;
  rationale: string;
  effective_status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  submitted_by_email: string | null;
  decided_by_email: string | null;
  active_until: string | null;
  created_at: string;
}
