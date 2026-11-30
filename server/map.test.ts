import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { DEV_API_KEY, seed } from './seed';
import { NoosGuard } from '../sdk/node/dist/esm/index.js';
import { detectAnomalies } from './services/anomaly';

/* Phase 8: shopper location reaches sessions, the model features and the map. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let ng: NoosGuard;
let cookie = '';
let tenantId = '';

beforeAll(async () => {
  process.env.NG_TRUST_GEO = 'true';
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
  await db.query(`INSERT INTO bin_directory (prefix, brand, issuer, country) VALUES ('545454','MASTERCARD','Test Bank US','US') ON CONFLICT DO NOTHING`);
  await db.query(`UPDATE tenants SET allowed_origins = ARRAY['https://shop.test'] WHERE id=$1`, [tenantId]);
  ng = new NoosGuard({
    apiKey: DEV_API_KEY,
    baseUrl: 'https://ng.test',
    maxRetries: 0,
    fetch: async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : (input as Request).url);
      return app.request(url.pathname + url.search, init as RequestInit);
    },
  });
  const res = await app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0];
});

async function devicePing(deviceRef: string, geo: Record<string, string>) {
  const [{ publishable_key: pk }] = await db.query<{ publishable_key: string }>(`SELECT publishable_key FROM tenants WHERE id=$1`, [tenantId]);
  return app.request(`/v1/shield/device?pk=${pk}`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain', origin: 'https://shop.test', ...geo },
    body: JSON.stringify({ deviceRef }),
  });
}

describe('location and the transaction map', () => {
  it('the device ping stores edge location; a session from that device carries it; a foreign card draws an arc', async () => {
    const deviceRef = `dev_${crypto.randomUUID().slice(0, 8)}`;
    const ping = await devicePing(deviceRef, { 'x-ng-geo-country': 'VN', 'x-ng-geo-city': encodeURIComponent('Hồ Chí Minh'), 'x-ng-geo-lat': '10.82', 'x-ng-geo-lon': '106.63' });
    expect(ping.status).toBe(204);
    const start = await ng.checkout.start({
      orderRef: `MAP-${Date.now()}`,
      amountCents: 4200,
      currency: 'USD',
      customerRef: `c:${crypto.randomUUID()}`,
      deviceRef,
      card: { bin: '545454', last4: '5454', fingerprint: crypto.randomBytes(12).toString('hex') },
    });
    const [s] = await db.query<{ geo_country: string; geo_city: string; card_country: string }>(`SELECT geo_country, geo_city, card_country FROM tx_sessions WHERE id=$1`, [start.sessionId]);
    expect(s).toEqual({ geo_country: 'VN', geo_city: 'Hồ Chí Minh', card_country: 'US' });
    const [{ features }] = await db.query<{ features: Record<string, number> }>(`SELECT features FROM tx_features WHERE session_id=$1`, [start.sessionId]);
    expect(features).toMatchObject({ geoKnown: 1, geoCardMismatch: 1 });

    const map = await (await app.request(`/api/map?tenant=${tenantId}&mode=test&range=24h`, { headers: { cookie } })).json();
    expect(map.totals).toMatchObject({ located: 1, mismatch: 1 });
    expect(map.countries[0]).toMatchObject({ country: 'VN', sessions: 1 });
    expect(map.points[0]).toMatchObject({ city: 'Hồ Chí Minh', lat: 10.82, lon: 106.63 });
    expect(map.arcs[0]).toMatchObject({ from: 'VN', to: 'US', sessions: 1 });
    const list = await (await app.request(`/api/map/sessions?tenant=${tenantId}&mode=test&range=24h&country=VN`, { headers: { cookie } })).json();
    expect(list.sessions[0].id).toBe(start.sessionId);
  });

  it('links places that share the same card (matching on the map)', async () => {
    const card = { bin: '545454', last4: '9911', fingerprint: crypto.randomBytes(12).toString('hex') };
    for (const [city, lat, lon, country] of [['Hà Nội', '21.03', '105.85', 'VN'], ['Frankfurt', '50.11', '8.68', 'DE']]) {
      const deviceRef = `dev_${crypto.randomUUID().slice(0, 8)}`;
      await devicePing(deviceRef, { 'x-ng-geo-country': country, 'x-ng-geo-city': encodeURIComponent(city), 'x-ng-geo-lat': lat, 'x-ng-geo-lon': lon });
      await ng.checkout.start({ orderRef: `LINK-${Date.now()}-${country}`, amountCents: 4200, currency: 'USD', customerRef: `c:${crypto.randomUUID()}`, deviceRef, card });
    }
    const map = await (await app.request(`/api/map?tenant=${tenantId}&mode=test&range=24h`, { headers: { cookie } })).json();
    const link = map.links.find((l: { kind: string; from_city: string; to_city: string }) => l.kind === 'card' && [l.from_city, l.to_city].sort().join('|') === 'Frankfurt|Hà Nội');
    expect(link).toMatchObject({ shared: 1, sessions: 2 });
  });

  it('ignores location headers unless they come through the trusted edge, and needs an allowed origin', async () => {
    process.env.NG_TRUST_GEO = 'false';
    const deviceRef = `dev_${crypto.randomUUID().slice(0, 8)}`;
    await devicePing(deviceRef, { 'x-ng-geo-country': 'KP' });
    expect(await db.query(`SELECT 1 FROM device_geo WHERE device_ref=$1`, [deviceRef])).toHaveLength(0);
    process.env.NG_TRUST_GEO = 'true';
    const [{ publishable_key: pk }] = await db.query<{ publishable_key: string }>(`SELECT publishable_key FROM tenants WHERE id=$1`, [tenantId]);
    const foreign = await app.request(`/v1/shield/device?pk=${pk}`, { method: 'POST', headers: { origin: 'https://evil.test', 'x-ng-geo-country': 'KP' }, body: JSON.stringify({ deviceRef }) });
    expect(foreign.status).toBe(403);
  });

  it('a merchant cannot read another business on the map', async () => {
    const [other] = await db.query<{ id: string }>(`SELECT id FROM tenants WHERE id <> $1 LIMIT 1`, [tenantId]);
    if (!other) return;
    expect((await app.request(`/api/map?tenant=${other.id}&mode=test`, { headers: { cookie } })).status).toBe(403);
  });
});

describe('anomaly watch', () => {
  it('fires once for a burst of denials and for a new shopper country, then stays quiet', async () => {
    await app.request(`/api/settings/lists?tenant=${tenantId}&mode=test`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
      body: JSON.stringify({ list: 'block', kind: 'email_domain', value: 'burst.test' }),
    });
    for (let i = 0; i < 6; i++) {
      await ng.checkout.start({ orderRef: `BURST-${i}-${Date.now()}`, amountCents: 900, currency: 'USD', customerRef: `c:${crypto.randomUUID()}`, customerEmail: `x${i}@burst.test` });
    }
    for (let i = 0; i < 3; i++) {
      const deviceRef = `dev_br_${i}_${crypto.randomUUID().slice(0, 6)}`;
      await devicePing(deviceRef, { 'x-ng-geo-country': 'BR', 'x-ng-geo-city': 'Recife', 'x-ng-geo-lat': '-8.05', 'x-ng-geo-lon': '-34.9' });
      await ng.checkout.start({ orderRef: `BR-${i}-${Date.now()}`, amountCents: 1500, currency: 'USD', customerRef: `c:${crypto.randomUUID()}`, deviceRef });
    }
    const first = await detectAnomalies(db);
    const kinds = first.filter((f) => f.tenantId === tenantId).map((f) => f.kind).sort();
    expect(kinds).toContain('deny_spike');
    expect(kinds).toContain('new_country');
    expect((await detectAnomalies(db)).filter((f) => f.tenantId === tenantId)).toHaveLength(0);
    const list = await (await app.request(`/api/anomalies?tenant=${tenantId}&mode=test`, { headers: { cookie } })).json();
    expect(list.alerts.map((a: { kind: string }) => a.kind)).toEqual(expect.arrayContaining(['deny_spike', 'new_country']));
  });
});
