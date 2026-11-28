/* Cloudflare Worker: the permanent public front door for one NoosGuard service.
   It forwards every request to the current Quick Tunnel (TUNNEL_URL, which
   changes when the machine restarts) and tells the origin who the visitor is.
   EDGE_SECRET proves the request came through this Worker; the origin refuses
   anything without it, so the tunnel address alone grants nothing and the
   client-IP header cannot be forged. */
export default {
  async fetch(request, env) {
    if (!env.TUNNEL_URL) return new Response('Origin not configured', { status: 503 });
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, env.TUNNEL_URL);
    const headers = new Headers(request.headers);
    headers.set('x-ng-edge-secret', env.EDGE_SECRET);
    headers.set('x-ng-client-ip', request.headers.get('cf-connecting-ip') ?? '');
    headers.set('x-forwarded-host', url.host);
    const init = { method: request.method, headers, redirect: 'manual' };
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;
    let res;
    try {
      res = await fetch(target, init);
    } catch {
      return new Response('NoosGuard origin is offline (the host machine may be asleep).', { status: 502 });
    }
    // Keep redirects on the public hostname.
    const loc = res.headers.get('location');
    if (loc && loc.startsWith(env.TUNNEL_URL)) {
      const out = new Response(res.body, res);
      out.headers.set('location', url.origin + loc.slice(env.TUNNEL_URL.replace(/\/$/, '').length));
      return out;
    }
    return res;
  },
};
