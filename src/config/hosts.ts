/* Optional split hostnames (set at build time). When all three are set, each
   part of the app lives on its own address and navigations move there:
     VITE_HOST_SITE  public website          e.g. site.noosguard.workers.dev
     VITE_HOST_DASH  console (/admin)        e.g. dash.noosguard.workers.dev
     VITE_HOST_ID    NoosID app (/id)        e.g. id.noosguard.workers.dev
     VITE_HOST_ADMIN platform admin (/ops)   e.g. admin.noosguard.workers.dev (optional)
   Unset (the default, and in development) → one host serves everything. */
const site = (import.meta.env.VITE_HOST_SITE as string | undefined) || '';
const dash = (import.meta.env.VITE_HOST_DASH as string | undefined) || '';
const id = (import.meta.env.VITE_HOST_ID as string | undefined) || '';
const admin = (import.meta.env.VITE_HOST_ADMIN as string | undefined) || '';

export const splitHosts = Boolean(site && dash && id);

/** Where `pathname` belongs, or null when it can stay on the current host. */
export function canonicalUrl(pathname: string, search: string, hash: string, currentHost: string): string | null {
  if (!splitHosts) return null;
  // One-time password links work on whichever console host issued them.
  if (pathname === '/reset-password') return null;
  let host = site;
  let path = pathname;
  if (/^\/admin(\/|$)/.test(pathname)) host = dash;
  else if (/^\/id(\/|$)/.test(pathname)) host = id;
  else if (admin && /^\/ops(\/|$)/.test(pathname)) host = admin;
  else if (pathname === '/' && currentHost === dash) path = '/admin';
  else if (pathname === '/' && currentHost === id) path = '/id';
  else if (pathname === '/' && admin && currentHost === admin) path = '/ops';
  if (host === currentHost && path === pathname) return null;
  return `https://${path === pathname ? host : currentHost}${path}${search}${hash}`;
}

/** The reference shop (Amazoo) for the public demo link; empty when not deployed. */
export function demoShopUrl(): string {
  const fromBuild = (import.meta.env.VITE_DEMO_SHOP_URL as string | undefined) || '';
  if (fromBuild) return fromBuild;
  if (typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) return 'http://localhost:3000';
  return '';
}
