/* Cloudflare Worker: the permanent public front door for one NoosGuard service.
   It forwards every request to the current Quick Tunnel (TUNNEL_URL, which
   changes when the machine restarts) and tells the origin who the visitor is.
   EDGE_SECRET proves the request came through this Worker; the origin refuses
   anything without it, so the tunnel address alone grants nothing and the
   client-IP header cannot be forged. */
/* With SITE_HOST / DASH_HOST / ID_HOST set, page navigations are sent to the
   address that owns them (/admin → dash, /id → id, everything else → site);
   API, SDK and asset requests are served on any of them. */
function canonical(request, url, env) {
  if (!env.SITE_HOST || !env.DASH_HOST || !env.ID_HOST) return null;
  if (request.method !== 'GET' || request.headers.get('sec-fetch-mode') !== 'navigate') return null;
  const p = url.pathname;
  if (/^\/(api|v1|sdk|noosid\/api|assets|healthz|reset-password)(\/|$)/.test(p)) return null;
  let host = env.SITE_HOST;
  let path = p;
  if (/^\/admin(\/|$)/.test(p)) host = env.DASH_HOST;
  else if (/^\/id(\/|$)/.test(p)) host = env.ID_HOST;
  else if (env.ADMIN_HOST && /^\/ops(\/|$)/.test(p)) host = env.ADMIN_HOST;
  else if (p === '/' && url.host === env.DASH_HOST) { host = env.DASH_HOST; path = '/admin'; }
  else if (p === '/' && url.host === env.ID_HOST) { host = env.ID_HOST; path = '/id'; }
  else if (p === '/' && env.ADMIN_HOST && url.host === env.ADMIN_HOST) { host = env.ADMIN_HOST; path = '/ops'; }
  if (host === url.host && path === p) return null;
  // Between the two console addresses (dash ↔ admin) with a session: serve the
  // app here so it can carry the session over with a one-time handoff token.
  // A plain redirect would land on the other address signed out.
  const consoles = [env.DASH_HOST, env.ADMIN_HOST].filter(Boolean);
  if (consoles.includes(url.host) && consoles.includes(host) && /(^|;\s*)ng_session=/.test(request.headers.get('cookie') ?? '')) return null;
  return Response.redirect(`https://${host}${path}${url.search}`, 302);
}

export default {
  async fetch(request, env) {
    if (!env.TUNNEL_URL) return new Response('Origin not configured', { status: 503 });
    const url = new URL(request.url);
    const moved = canonical(request, url, env);
    if (moved) return moved;
    const target = new URL(url.pathname + url.search, env.TUNNEL_URL);
    const headers = new Headers(request.headers);
    headers.set('x-ng-edge-secret', env.EDGE_SECRET);
    headers.set('x-ng-client-ip', request.headers.get('cf-connecting-ip') ?? '');
    headers.set('x-forwarded-host', url.host);
    // Visitor location from the edge; never trust what the client sent.
    for (const h of ['x-ng-geo-country', 'x-ng-geo-city', 'x-ng-geo-lat', 'x-ng-geo-lon']) headers.delete(h);
    const cf = request.cf || {};
    if (cf.country) headers.set('x-ng-geo-country', String(cf.country));
    if (cf.city) headers.set('x-ng-geo-city', encodeURIComponent(String(cf.city)));
    if (cf.latitude) headers.set('x-ng-geo-lat', String(cf.latitude));
    if (cf.longitude) headers.set('x-ng-geo-lon', String(cf.longitude));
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
