import { whenGuarded } from '../lib/closedSiteGuard';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

/* NoosID app client: same-origin calls to /noosid/api with the session cookie
   and the anti-CSRF header, plus the WebAuthn ceremonies. */

export class NoosidError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  // Wait for the closed-site check (it may end a stale session) before any sign-in.
  if (path !== '/logout') await whenGuarded('noosid');
  const res = await fetch(`/noosid/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-noosid': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new NoosidError(res.status, data?.error?.code ?? 'error', data?.error?.message ?? `HTTP ${res.status}`);
  return data as T;
}

export type CredentialKind = 'platform' | 'security_key' | 'hybrid' | 'virtual';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'DENIED' | 'EXPIRED';

export interface Profile {
  user: { id: string; email: string | null; handle: string; displayName: string; createdAt: string };
  credentials: Array<{
    id: string;
    label: string;
    kind: CredentialKind;
    device_type: string;
    backed_up: boolean;
    created_at: string;
    last_used_at: string | null;
  }>;
  links: Array<{ id: string; merchant: string; livemode: boolean; customer_ref: string; created_at: string; approvals: string }>;
  cards: Array<{
    id: string;
    bin: string;
    last4: string;
    brand: string;
    issuer: string;
    status: 'OK' | 'WATCH' | 'BLOCKED';
    status_reason: string | null;
    merchant: string;
    livemode: boolean;
  }>;
  recoveryCodesLeft: number;
  recovery: boolean;
}

export interface Approval {
  id: string;
  status: ApprovalStatus;
  merchant: string;
  livemode: boolean;
  orderRef: string;
  amountCents: number;
  currency: string;
  card: { bin: string; last4: string } | null;
  verdict: 'ALLOW' | 'HOLD' | 'DENY' | null;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
  canonical: { approve: string; deny: string };
}

export const passkeysSupported = () => typeof window !== 'undefined' && browserSupportsWebAuthn();

/* Web Push (approval notifications). */
export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function b64ToBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

async function swRegistration() {
  return (await navigator.serviceWorker.getRegistration('/id/')) ?? navigator.serviceWorker.register('/id-sw.js', { scope: '/id/' });
}

export const push = {
  async status(): Promise<'unsupported' | 'denied' | 'on' | 'off'> {
    if (!pushSupported()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    const reg = await navigator.serviceWorker.getRegistration('/id/');
    return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
  },
  async enable() {
    const reg = await swRegistration();
    await navigator.serviceWorker.ready;
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('denied');
    const { publicKey } = await call<{ publicKey: string }>('/push/key');
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    await call('/push/subscribe', { endpoint: json.endpoint, keys: json.keys });
  },
  async disable() {
    const reg = await navigator.serviceWorker.getRegistration('/id/');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await call('/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe();
  },
};

export const noosid = {
  me: () => call<Profile>('/me'),
  async state(): Promise<Profile | null> {
    const r = await call<{ signedIn: boolean; profile?: Profile }>('/state');
    return r.signedIn ? r.profile! : null;
  },
  logout: () => call('/logout', {}),

  async register(input: { email?: string; displayName: string; label?: string }) {
    const { challengeId, options } = await call<{ challengeId: string; options: PublicKeyCredentialCreationOptionsJSON }>(
      '/register/options',
      { email: input.email || undefined, displayName: input.displayName },
    );
    const response = await startRegistration({ optionsJSON: options });
    return call<{ recoveryCodes: string[]; handle: string }>('/register/verify', { challengeId, response, label: input.label || undefined });
  },

  async login() {
    const { challengeId, options } = await call<{ challengeId: string; options: PublicKeyCredentialRequestOptionsJSON }>('/login/options', {});
    const response = await startAuthentication({ optionsJSON: options });
    return call('/login/verify', { challengeId, response });
  },

  recover: (email: string, code: string) => call('/recover', { email, code }),
  judgeEnabled: async () => (await call<{ enabled: boolean }>('/judge-login')).enabled,
  judgeLogin: (username: string, password: string) => call('/judge-login', { username, password }),

  async addPasskey(label?: string) {
    const { challengeId, options } = await call<{ challengeId: string; options: PublicKeyCredentialCreationOptionsJSON }>('/passkeys/options', {});
    const response = await startRegistration({ optionsJSON: options });
    return call<{ id: string; kind: CredentialKind }>('/passkeys/verify', { challengeId, response, label: label || undefined });
  },

  removePasskey: (id: string) => call(`/passkeys/${id}/revoke`, {}),
  regenerateCodes: () => call<{ recoveryCodes: string[] }>('/recovery-codes', {}),

  previewLink: (code: string) => call<{ merchant: string; livemode: boolean; expired: boolean; claimed: boolean }>(`/links/${encodeURIComponent(code)}`),
  claimLink: (code: string) => call<{ merchant: string }>('/links/claim', { code }),
  unlink: (id: string) => call(`/links/${id}/revoke`, {}),

  setFrozen: (cardId: string, frozen: boolean) => call<{ status: string }>(`/cards/${cardId}`, { frozen }),

  approvals: () => call<{ approvals: Approval[] }>('/approvals'),
  approval: (id: string) => call<Approval>(`/approvals/${id}`),

  /** Signs the canonical text for this exact action with a passkey. */
  async decide(id: string, action: 'approve' | 'deny') {
    const { options } = await call<{ options: PublicKeyCredentialRequestOptionsJSON }>(`/approvals/${id}/options`, { action });
    const response = await startAuthentication({ optionsJSON: options });
    return call<{ status: ApprovalStatus; verdict: 'ALLOW' | 'HOLD' | 'DENY' }>(`/approvals/${id}/verify`, { action, response });
  },
};

export function formatMoney(cents: number, currency: string, locale: string) {
  const zeroDecimal = ['VND', 'JPY', 'KRW'].includes(currency);
  try {
    return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { style: 'currency', currency }).format(zeroDecimal ? cents : cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

export function errorText(err: unknown) {
  if (err instanceof Error && err.name === 'NotAllowedError') return 'The passkey prompt was cancelled or timed out.';
  return err instanceof Error ? err.message : String(err);
}
