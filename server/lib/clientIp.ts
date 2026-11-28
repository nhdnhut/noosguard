import type { Context } from 'hono';

/* The caller's IP for rate limiting. X-Forwarded-For is only trusted when
   NG_TRUST_PROXY=true (behind Caddy, which sets it); otherwise anyone could
   rotate it to dodge limits (security review E-07). */
export function clientIp(c: Context): string {
  if (process.env.NG_TRUST_PROXY === 'true') {
    const xff = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
    if (xff) return xff;
  }
  const incoming = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming;
  return incoming?.socket?.remoteAddress ?? 'local';
}

/** Small fixed-window limiter (per process). */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return {
    blocked(key: string) {
      const h = hits.get(key);
      return Boolean(h && h.until > Date.now() && h.n >= max);
    },
    hit(key: string) {
      const h = hits.get(key);
      const fresh = !h || h.until <= Date.now();
      hits.set(key, { n: fresh ? 1 : h!.n + 1, until: fresh ? Date.now() + windowMs : h!.until });
      if (hits.size > 50_000) hits.clear();
    },
    reset(key: string) {
      hits.delete(key);
    },
  };
}
