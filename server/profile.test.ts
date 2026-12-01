import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { migrate, openDb, type Db } from './db';
import { seed } from './seed';
import { sniffImage } from './services/profile';

/* Profiles: avatars and logos accept only real raster images, are served with
   safe headers, and only people who may change the business change its logo. */

let db: Db;
let app: ReturnType<typeof buildApp>;
let owner = '';
let tenantId = '';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';

const call = (path: string, method = 'GET', body?: unknown, cookie = owner) =>
  app.request(path, { method, headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  const r = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'owner@amazoo.local', password: 'NoosGuard!2026-demo' }) });
  owner = r.headers.get('set-cookie')!.split(';')[0];
  [{ id: tenantId }] = await db.query<{ id: string }>(`SELECT id FROM tenants ORDER BY created_at LIMIT 1`);
});

describe('images', () => {
  it('recognises PNG/JPEG/WebP by their bytes only', () => {
    expect(sniffImage(Buffer.from(PNG.split(',')[1], 'base64'))).toBe('image/png');
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('image/jpeg');
  });

  it('an avatar is stored, shown in /auth/me, served safely, and replaced', async () => {
    const r = await call('/api/auth/avatar', 'PUT', { image: PNG });
    expect(r.status).toBe(200);
    const { avatarUrl } = (await r.json()) as { avatarUrl: string };
    expect(avatarUrl).toMatch(/^\/api\/media\/avatar_/);
    expect((await (await call('/api/auth/me')).json()).user.avatarUrl).toBe(avatarUrl);
    const img = await call(avatarUrl);
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/png');
    expect(img.headers.get('x-content-type-options')).toBe('nosniff');
    expect(img.headers.get('content-security-policy')).toContain('sandbox');
    // Not signed in: no image.
    expect((await app.request(avatarUrl)).status).toBe(401);
    await call('/api/auth/avatar', 'PUT', { image: PNG });
    expect((await call(avatarUrl)).status).toBe(404);
  });

  it('refuses SVG, HTML and oversized uploads', async () => {
    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg onload="alert(1)"/>').toString('base64')}`;
    expect((await call('/api/auth/avatar', 'PUT', { image: svg })).status).toBe(400);
    const html = `data:image/png;base64,${Buffer.from('<html><script>x</script></html>').toString('base64')}`;
    expect((await call('/api/auth/avatar', 'PUT', { image: html })).status).toBe(400);
    const big = `data:image/png;base64,${Buffer.concat([Buffer.from(PNG.split(',')[1], 'base64'), Buffer.alloc(1_050_000)]).toString('base64')}`;
    expect([400, 413]).toContain((await call('/api/auth/avatar', 'PUT', { image: big })).status);
  });

  it('profile name and language; business profile and logo', async () => {
    const p = await call('/api/auth/profile', 'PATCH', { name: 'Chủ Amazoo', locale: 'en' });
    expect((await p.json()).user).toMatchObject({ name: 'Chủ Amazoo', locale: 'en' });
    const t = await call(`/api/tenants/${tenantId}?tenant=${tenantId}`, 'PATCH', { legalName: 'Amazoo JSC', taxId: '0312345678', supportEmail: 'help@amazoo.example', phone: '+84 28 1234 5678' });
    expect(t.status).toBe(200);
    const l = await call(`/api/tenants/${tenantId}/logo?tenant=${tenantId}`, 'PUT', { image: PNG });
    expect(l.status).toBe(200);
    const list = (await (await call('/api/tenants')).json()) as { tenants: Array<{ id: string; logo_url: string | null; legal_name: string | null; tax_id: string | null }> };
    expect(list.tenants.find((x) => x.id === tenantId)).toMatchObject({ legal_name: 'Amazoo JSC', tax_id: '0312345678', logo_url: expect.stringMatching(/^\/api\/media\/logo_/) });
    expect((await call(`/api/tenants/${tenantId}?tenant=${tenantId}`, 'PATCH', { phone: '<script>' })).status).toBe(400);
  });
});
