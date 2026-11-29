import { beforeAll, describe, expect, it, vi } from 'vitest';

const sent: Array<{ to: string; subject: string; text: string }> = [];
let mailOn = false;
vi.mock('./services/mail', () => ({
  mailConfigured: () => mailOn,
  sendMail: async (m: { to: string; subject: string; text: string }) => {
    if (!mailOn) return false;
    sent.push(m);
    return true;
  },
  deliverMail: async (m: { to: string; subject: string; text: string }) => {
    if (!mailOn) return { ok: false, error: 'not_configured' };
    sent.push(m);
    return { ok: true, messageId: 'test' };
  },
  mailStatus: () => ({ configured: mailOn, host: 'smtp.test', from: 'NoosGuard <ng@test>', staffInbox: null }),
  dashUrl: (p: string) => `https://dash.test${p}`,
  opsUrl: (p: string) => `https://admin.test${p}`,
}));

const { buildApp } = await import('./app');
const { migrate, openDb } = await import('./db');
const { normalizeWebsite } = await import('./routes/console');

let app: ReturnType<typeof buildApp>;
const post = (path: string, body: unknown, ip = '203.0.113.7') =>
  app.request(`/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) });

beforeAll(async () => {
  const db = await openDb('memory://');
  await migrate(db);
  app = buildApp(db);
});

describe('signup', () => {
  it('normalises websites and rejects junk', () => {
    expect(normalizeWebsite('shop.example.vn')).toBe('https://shop.example.vn');
    expect(normalizeWebsite('http://Shop.vn/cart?x=1')).toBe('http://shop.vn');
    expect(normalizeWebsite('not a site')).toBeNull();
    expect(normalizeWebsite('https://user:pw@shop.vn')).toBeNull();
  });

  it('returns specific error codes the dashboard can translate', async () => {
    const base = { name: 'Lan Nguyen', email: 'lan@shop.vn', password: 'long-enough-pass' };
    const noCompany = await post('/auth/signup', { ...base, accountType: 'BUSINESS' }, '203.0.113.1');
    expect((await noCompany.json()).error.code).toBe('company_required');
    const badSite = await post('/auth/signup', { ...base, accountType: 'INDIVIDUAL', website: 'not a site' }, '203.0.113.1');
    expect((await badSite.json()).error.code).toBe('website_invalid');
    const ok = await post('/auth/signup', { ...base, accountType: 'INDIVIDUAL', website: 'lan.shop.vn' }, '203.0.113.1');
    expect(ok.status).toBe(201);
    const dup = await post('/auth/signup', { ...base, email: 'LAN@shop.vn', accountType: 'INDIVIDUAL' }, '203.0.113.1');
    expect(dup.status).toBe(409);
    expect((await dup.json()).error.code).toBe('email_taken');
  });
});

describe('forgot password', () => {
  it('says honestly when email cannot be sent, and never reveals whether an account exists', async () => {
    mailOn = false;
    expect(await (await post('/auth/forgot', { email: 'lan@shop.vn' }, '198.51.100.1')).json()).toEqual({ mail: false, queued: true });
    mailOn = true;
    const known = await (await post('/auth/forgot', { email: 'lan@shop.vn' }, '198.51.100.2')).json();
    const unknown = await (await post('/auth/forgot', { email: 'nobody@shop.vn' }, '198.51.100.2')).json();
    expect(known).toEqual({ mail: true });
    expect(unknown).toEqual(known);
    expect(sent.map((m) => m.to)).toEqual(['lan@shop.vn']);
  });

  it('the emailed link sets a new password once', async () => {
    const link = sent.at(-1)!.text.match(/reset-password\?token=([^\s]+)/)![1];
    const token = decodeURIComponent(link);
    const r1 = await post('/auth/reset', { token, password: 'a-brand-new-pass-1' });
    expect(r1.status).toBe(200);
    // A reset never signs anyone in: the person logs in again.
    expect(r1.headers.get('set-cookie')).toBeNull();
    expect((await r1.json()).loginUrl).toMatch(/\/admin\/login$/);
    const r2 = await post('/auth/reset', { token, password: 'another-new-pass-2' });
    expect((await r2.json()).error.code).toBe('reset_invalid');
    const login = await post('/auth/login', { email: 'lan@shop.vn', password: 'a-brand-new-pass-1' });
    expect(login.status).toBe(200);
  });

  it('rate limits requests per network', async () => {
    mailOn = false;
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await post('/auth/forgot', { email: 'x@shop.vn' }, '192.0.2.50')).status;
    expect(last).toBe(429);
  });
});

describe('adding a shop site', () => {
  it('also allows that shop to use the publishable key (its https origin), once', async () => {
    const r = await post('/auth/signup', { accountType: 'BUSINESS', company: 'Site Shop', name: 'Site Owner', email: 'site@shop.vn', password: 'Site-shop-pass-2026' }, '198.51.100.77');
    const cookie = r.headers.get('set-cookie')!.split(';')[0];
    const { tenantId } = await r.json();
    const add = (domain: string) =>
      app.request(`/api/tenants/${tenantId}/sites?tenant=${tenantId}&mode=test`, {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json', 'x-noosguard-console': '1' },
        body: JSON.stringify({ name: 'Shop', domain }),
      });
    expect((await add('https://shop.lumen.vn')).status).toBe(201);
    expect((await add('shop.lumen.vn')).status).toBe(201);
    const t = await (await app.request('/api/tenants', { headers: { cookie } })).json();
    const origins = t.tenants.find((x: { id: string }) => x.id === tenantId).allowed_origins;
    expect(origins.filter((o: string) => o === 'https://shop.lumen.vn')).toHaveLength(1);
  });
});
