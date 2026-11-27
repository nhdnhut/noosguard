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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(method === 'GET' ? {} : { 'x-noosguard-console': '1' }),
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
};

export type Role = 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'MERCHANT_APPROVER' | 'AUDITOR';

export interface ConsoleUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
}

export interface TenantRow {
  id: string;
  slug: string;
  name: string;
  kind: string;
  status: string;
  publishable_key: string;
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
  review: { status: 'PENDING' | 'RELEASED' | 'REJECTED'; at: string | null; note: string | null } | null;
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
