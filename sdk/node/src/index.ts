import * as crypto from 'node:crypto';

/* @noosguard/node: the official server SDK.

   Your server holds the secret API key (ngk_test_… / ngk_live_…) and talks to
   NoosGuard; the browser never sees it. A typical checkout:

     const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY! });
     const start = await ng.checkout.start({ orderRef, amountCents, currency, customerRef });
     // → start.next: 'deny' | 'sign' | 'noosid'  (see CheckoutStart)
     ...browser signs with noosguard.js, your route calls:
     const verdict = await ng.checkout.complete(start.sessionId, 'approve', signature);
     // → 'ALLOW' → charge the card · 'HOLD' → wait for review · 'DENY' → stop

   Webhooks: ng.webhooks.verify(rawBody, req.headers['x-noosguard-signature'], secret). */

export type Verdict = 'ALLOW' | 'HOLD' | 'DENY';

export interface Session {
  id: string;
  orderRef: string;
  paymentRef: string | null;
  amountCents: number;
  currency: string;
  customerRef: string;
  merchantLabel: string | null;
  status: 'CREATED' | 'DECIDED' | 'EXPIRED' | string;
  action: 'approve' | 'deny' | null;
  verdict: Verdict | null;
  reasons: string[];
  pulseVerdict: 'ALLOW' | 'CHALLENGE' | 'BLOCK' | null;
  approvalMethod: string | null;
  review: { status: 'PENDING' | 'RELEASED' | 'REJECTED'; at: string | null; note: string | null } | null;
  expiresAt: string;
  createdAt: string;
  decidedAt: string | null;
  canonical: { approve: string; deny: string };
}

export type NoosIdApproval =
  | { linked: false }
  | { linked: true; approvalId: string; approveUrl: string; qrUrl: string; expiresAt: string };

export interface CreateSessionInput {
  /** Your order number. Shown to reviewers. */
  orderRef: string;
  /** Your payment/charge id, if you already have one (can be reported later with events.report). */
  paymentRef?: string;
  /** Integer minor units (cents; for VND the amount itself). */
  amountCents: number;
  currency: string;
  /** Stable id of the shopper in your system, e.g. "user:42" or "guest:<email hash>". */
  customerRef: string;
  merchantLabel?: string;
  /** Opaque id of the shopper's browser/device (noosguard.js gives you one). */
  deviceRef?: string;
  /** Optional. NoosGuard keeps only the domain, for your allow/block lists. */
  customerEmail?: string;
  /** Only BIN + last 4 + your own fingerprint. Never send full card numbers. */
  card?: { bin: string; last4: string; fingerprint: string };
}

export interface CreateSessionResult {
  session: Session;
  device: { enrolled: boolean; thumbprint?: string; enrolledAt?: string };
  pulse: { verdict: 'ALLOW' | 'CHALLENGE' | 'BLOCK'; reasons: string[] } | null;
  risk: { score: number; model: string } | null;
  noosid?: NoosIdApproval;
}

export interface CheckoutStart {
  sessionId: string;
  /**
   * What to do next:
   * - 'deny'   NoosGuard already stopped it (bot, blocked card…). Do not charge.
   * - 'noosid' The shopper approves in the NoosID app; show `noosid.approveUrl`/QR, then poll `checkout.status`.
   * - 'sign'   The shopper's browser signs `canonical.approve` with its device key (noosguard.js does this).
   */
  next: 'deny' | 'noosid' | 'sign';
  /** Pass these to the browser; they are not secret. */
  canonical: Session['canonical'];
  device: CreateSessionResult['device'];
  noosid: NoosIdApproval;
  reasons: string[];
  risk: CreateSessionResult['risk'];
}

export interface ExplainResult {
  sessionId: string;
  verdict: Verdict | null;
  reviewStatus: string | null;
  layers: Array<{ key: string; state: string; facts: string[] }>;
  model: { version: string; risk: number; threshold: number | null; factors: Array<{ feature: string; value: number; contribution: number }> } | null;
  explanation: { source: 'model' | 'claude'; summary: string; points: string[]; suggestion: 'release' | 'reject' | 'verify'; suggestionReason: string };
}

/** Events: session.held, session.released, session.rejected, session.reviewed, integration.ping, … */
export interface WebhookEvent<T = Record<string, unknown>> {
  id: string;
  event: string;
  created: string;
  livemode: boolean;
  data: T;
}

export interface NoosGuardOptions {
  apiKey: string;
  /** Defaults to the public NoosGuard API. */
  baseUrl?: string;
  /** Per attempt. Default 8000 ms. */
  timeoutMs?: number;
  /** Retries on network errors, 429 and 5xx (with the same idempotency key). Default 2. */
  maxRetries?: number;
  fetch?: typeof fetch;
}

export class NoosGuardError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'NoosGuardError';
  }
  /** True when NoosGuard could not be reached (network, timeout, 5xx): apply your fail mode. */
  get unavailable() {
    return this.status === 0 || this.status >= 500;
  }
}

export const DEFAULT_BASE_URL = 'https://site.noosguard.workers.dev';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class NoosGuard {
  readonly livemode: boolean;
  private readonly base: string;
  private readonly key: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: NoosGuardOptions) {
    if (!opts?.apiKey || !opts.apiKey.startsWith('ngk_')) {
      throw new Error('NoosGuard: apiKey must be a secret key (ngk_test_… or ngk_live_…). Publishable keys (ngp_…) belong in the browser.');
    }
    this.key = opts.apiKey;
    this.livemode = opts.apiKey.startsWith('ngk_live_');
    this.base = (opts.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.maxRetries = opts.maxRetries ?? 2;
    this.fetchImpl = opts.fetch ?? fetch;
  }

  /** Low-level call to /v1. Retries are safe: writes carry an Idempotency-Key. */
  async request<T>(method: 'GET' | 'POST', path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const key = method === 'POST' ? (idempotencyKey ?? crypto.randomUUID()) : undefined;
    let last: NoosGuardError | null = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (attempt) await sleep(Math.min(2000, 250 * 2 ** (attempt - 1)) + Math.random() * 100);
      let res: Response;
      try {
        res = await this.fetchImpl(`${this.base}/v1${path}`, {
          method,
          headers: {
            authorization: `Bearer ${this.key}`,
            'content-type': 'application/json',
            'user-agent': 'noosguard-node/1.3.0',
            ...(key ? { 'idempotency-key': key } : {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (err) {
        last = new NoosGuardError(0, 'unreachable', `NoosGuard unreachable: ${err instanceof Error ? err.message : String(err)}`);
        continue;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string; details?: unknown } };
      if (res.ok) return data as T;
      last = new NoosGuardError(res.status, data.error?.code ?? 'error', data.error?.message ?? `HTTP ${res.status}`, data.error?.details);
      if (res.status !== 429 && res.status < 500) throw last;
    }
    throw last!;
  }

  readonly sessions = {
    create: (input: CreateSessionInput, opts?: { idempotencyKey?: string }) =>
      this.request<CreateSessionResult>('POST', '/sessions', input, opts?.idempotencyKey ?? `create:${input.orderRef}:${input.amountCents}`),
    get: (id: string) => this.request<Session>('GET', `/sessions/${encodeURIComponent(id)}`),
    /** Submit the shopper's device signature over `canonical.approve` (or `.deny`). */
    decide: (id: string, action: 'approve' | 'deny', signature: string) =>
      this.request<Session>('POST', `/sessions/${encodeURIComponent(id)}/decide`, { action, signature }, `decide:${id}:${action}`),
    /** Release or reject a held payment from your own back office. */
    review: (id: string, decision: 'release' | 'reject', note?: string) =>
      this.request<Session>('POST', `/sessions/${encodeURIComponent(id)}/merchant-decision`, { decision, note }, `review:${id}:${decision}`),
    /** After charging: attach the gateway's payment id (PayPal capture id, Stripe PaymentIntent…)
        so disputes reported by your payment connector label the right session. */
    attachPayment: (id: string, paymentRef: string) =>
      this.request<{ ok: boolean; paymentRef: string }>('POST', `/sessions/${encodeURIComponent(id)}/payment`, { paymentRef }, `payment:${id}:${paymentRef}`),
    /** The six layers, the model's weighing and an advisory suggestion. */
    explain: (id: string) => this.request<ExplainResult>('GET', `/sessions/${encodeURIComponent(id)}/explain`),
  };

  /** Your protection settings from the dashboard (fail mode: what to do when NoosGuard is unreachable). */
  async protection() {
    return this.request<{ failMode: 'open' | 'closed'; preset: string; livemode: boolean }>('GET', '/protection');
  }

  readonly devices = {
    /** Bind the shopper's browser key (public JWK from noosguard.js) to the customer. */
    enroll: (customerRef: string, publicJwk: Record<string, unknown>, userAgent?: string) =>
      this.request<{ deviceId: string; thumbprint: string; enrolledAt: string; alreadyEnrolled: boolean }>('POST', '/devices/enroll', {
        customerRef,
        publicJwk,
        userAgent,
      }),
    unlink: (customerRef: string) => this.request<{ unlinked: boolean }>('POST', '/devices/unlink', { customerRef }),
  };

  readonly customers = {
    risk: (customerRef: string) => this.request<Record<string, unknown>>('GET', `/customers/${encodeURIComponent(customerRef)}/risk`),
  };

  readonly noosid = {
    /** A one-time link/QR the shopper opens to link their NoosID to this customer. */
    linkCode: (customerRef: string) =>
      this.request<{ code: string; url: string; qrUrl: string; expiresAt: string }>('POST', '/noosid/link-codes', { customerRef }),
    status: (customerRef: string) => this.request<{ linked: boolean }>('GET', `/noosid/customers/${encodeURIComponent(customerRef)}`),
  };

  readonly events = {
    /** Tell NoosGuard what the bank said. Declines teach velocity rules and the model. */
    report: (e: {
      outcome: 'approved' | 'declined' | 'gateway_error';
      orderRef?: string;
      deviceRef?: string;
      customerRef?: string;
      checkoutEndpoint?: string;
      cardBin?: string;
      cardLast4?: string;
      cardFingerprint?: string;
      signed?: boolean;
      amountCents?: number;
      declineCode?: string;
    }) => this.request<{ ok: boolean }>('POST', '/events', e),
  };

  /** The common checkout flow in two calls. */
  readonly checkout = {
    start: async (input: CreateSessionInput, opts?: { idempotencyKey?: string }): Promise<CheckoutStart> => {
      const out = await this.sessions.create(input, opts);
      const noosid = out.noosid ?? { linked: false as const };
      return {
        sessionId: out.session.id,
        next: out.session.verdict === 'DENY' ? 'deny' : noosid.linked ? 'noosid' : 'sign',
        canonical: out.session.canonical,
        device: out.device,
        noosid,
        reasons: out.session.reasons,
        risk: out.risk,
      };
    },
    /**
     * Hosted protected checkout page: send the shopper to `url`. They come back to
     * returnUrl (ALLOW / HOLD) or cancelUrl (DENY / CANCELLED) with ng_* query
     * parameters: check them with verifyReturn() before charging.
     */
    createPage: (
      input: CreateSessionInput & { returnUrl: string; cancelUrl: string; locale?: 'vi' | 'en' },
      opts?: { idempotencyKey?: string },
    ) =>
      this.request<{ id: string; url: string; sessionId: string; verdict: Verdict | null; noosid: boolean; expiresAt: string }>(
        'POST',
        '/checkout/pages',
        input,
        opts?.idempotencyKey ?? `page:${input.orderRef}:${input.amountCents}`,
      ),
    /** After the browser signed: returns the verdict. Charge only on ALLOW. */
    complete: async (sessionId: string, action: 'approve' | 'deny', signature: string): Promise<{ verdict: Verdict; reasons: string[] }> => {
      const s = await this.sessions.decide(sessionId, action, signature);
      return { verdict: s.verdict as Verdict, reasons: s.reasons };
    },
    /** Poll while the shopper approves in NoosID, or while a held payment is reviewed. */
    status: async (sessionId: string) => {
      const s = await this.sessions.get(sessionId);
      return { verdict: s.verdict, review: s.review?.status ?? null, reasons: s.reasons, done: Boolean(s.verdict && s.review?.status !== 'PENDING') };
    },
  };

  readonly webhooks = {
    verify: <T = Record<string, unknown>>(rawBody: string | Buffer, signatureHeader: string | string[] | undefined | null, secret: string, toleranceSec = 300) =>
      verifyWebhook<T>(rawBody, signatureHeader, secret, toleranceSec),
  };
}

/**
 * Checks `X-NoosGuard-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>`
 * over the exact raw request body, rejects stale timestamps, and returns the parsed event.
 * Throws NoosGuardError(400, 'invalid_signature') otherwise.
 */
export function verifyWebhook<T = Record<string, unknown>>(
  rawBody: string | Buffer,
  signatureHeader: string | string[] | undefined | null,
  secret: string,
  toleranceSec = 300,
): WebhookEvent<T> {
  const header = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  if (!header || !secret) throw new NoosGuardError(400, 'invalid_signature', 'Missing NoosGuard signature or webhook secret.');
  // During a secret rotation NoosGuard sends one v1 per valid secret: any match is enough.
  const pairs = header.split(',').map((p) => {
    const i = p.indexOf('=');
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const;
  });
  const t = Number(pairs.find(([k]) => k === 't')?.[1]);
  const v1 = pairs.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || !v1.length) throw new NoosGuardError(400, 'invalid_signature', 'Malformed NoosGuard signature header.');
  if (Math.abs(Date.now() / 1000 - t) > toleranceSec) throw new NoosGuardError(400, 'invalid_signature', 'Webhook timestamp is too old (possible replay).');
  const body = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest();
  const matches = v1.some((sig) => {
    const given = Buffer.from(sig, 'hex');
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
  if (!matches) {
    throw new NoosGuardError(400, 'invalid_signature', 'NoosGuard webhook signature does not match.');
  }
  return JSON.parse(body) as WebhookEvent<T>;
}

/**
 * Checks the result a hosted checkout page sends back to your returnUrl / cancelUrl
 * (ng_page, ng_session, ng_verdict, ng_t, ng_sig), signed with your webhook secret.
 * Throws NoosGuardError(400, 'invalid_signature') if it was forged, changed or is too old.
 * Charge only when verdict is 'ALLOW'; on 'HOLD' wait for the session.released webhook.
 */
export function verifyReturn(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
  secret: string,
  toleranceSec = 900,
): { pageId: string; sessionId: string; verdict: 'ALLOW' | 'HOLD' | 'DENY' | 'CANCELLED' } {
  const get = (k: string) => {
    const v = params instanceof URLSearchParams ? params.get(k) : params[k];
    return Array.isArray(v) ? v[0] : (v ?? '');
  };
  const pageId = get('ng_page');
  const sessionId = get('ng_session');
  const verdict = get('ng_verdict');
  const t = Number(get('ng_t'));
  const sig = get('ng_sig');
  if (!pageId || !sessionId || !['ALLOW', 'HOLD', 'DENY', 'CANCELLED'].includes(verdict) || !Number.isFinite(t) || !/^[0-9a-f]{64}$/i.test(sig) || !secret) {
    throw new NoosGuardError(400, 'invalid_signature', 'Missing or malformed NoosGuard return parameters.');
  }
  if (Math.abs(Date.now() / 1000 - t) > toleranceSec) throw new NoosGuardError(400, 'invalid_signature', 'NoosGuard return is too old.');
  const expected = crypto.createHmac('sha256', secret).update(`${pageId}.${sessionId}.${verdict}.${t}`).digest();
  const given = Buffer.from(sig, 'hex');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    throw new NoosGuardError(400, 'invalid_signature', 'NoosGuard return signature does not match.');
  }
  return { pageId, sessionId, verdict: verdict as 'ALLOW' | 'HOLD' | 'DENY' | 'CANCELLED' };
}

/** A stable, non-reversible card fingerprint you can send instead of the card number. */
export function cardFingerprint(secret: string, bin: string, last4: string, expiry = '') {
  return crypto.createHmac('sha256', secret).update(`${bin}:${last4}:${expiry}`).digest('hex').slice(0, 40);
}

export default NoosGuard;
