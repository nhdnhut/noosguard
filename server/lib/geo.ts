import type { Context } from 'hono';

/* Visitor location as the Cloudflare edge sees it (request.cf), forwarded by
   our Worker. Trusted only when NG_TRUST_GEO=true: the Worker overwrites the
   headers and the origin refuses traffic that did not come through it. */
export interface Geo {
  country: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
}

export function edgeGeo(c: Context): Geo | null {
  if (process.env.NG_TRUST_GEO !== 'true') return null;
  const country = c.req.header('x-ng-geo-country')?.toUpperCase() ?? '';
  if (!/^[A-Z]{2}$/.test(country) || country === 'XX' || country === 'T1') return null;
  const num = (v: string | undefined, max: number) => {
    const n = Number(v);
    return v && Number.isFinite(n) && Math.abs(n) <= max ? Math.round(n * 100) / 100 : null;
  };
  let city = c.req.header('x-ng-geo-city') ?? null;
  try {
    city = city ? decodeURIComponent(city).slice(0, 80) : null;
  } catch {
    city = null;
  }
  return { country, city, lat: num(c.req.header('x-ng-geo-lat'), 90), lon: num(c.req.header('x-ng-geo-lon'), 180) };
}

/** Great-circle distance in km. */
export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
