import { beforeAll, describe, expect, it, vi } from 'vitest';

/* Email: every template renders in both languages with escaped values, sends
   are logged without bodies, optional kinds can be switched off (security
   ones cannot), and sign-in alerts fire only for a new device and network. */

const sent: Array<{ to: string; subject: string; text: string; html?: string }> = [];
vi.mock('./services/mail', () => ({
  mailConfigured: () => true,
  sendMail: async (m: { to: string; subject: string; text: string }) => (sent.push(m), true),
  deliverMail: async (m: { to: string; subject: string; text: string; html?: string }) => {
    if (m.to.endsWith('@bounce.test')) return { ok: false, error: '550 mailbox unavailable' };
    sent.push(m);
    return { ok: true, messageId: `<${sent.length}@test>` };
  },
  mailStatus: () => ({ configured: true, host: 'smtp.test:465', from: 'NoosGuard <ng@test>', staffInbox: 'staff@test' }),
  dashUrl: (p: string) => `https://dash.test${p}`,
  opsUrl: (p: string) => `https://admin.test${p}`,
}));

const { buildApp } = await import('./app');
const { migrate, openDb } = await import('./db');
const { seed } = await import('./seed');
const { MAIL_KINDS, renderMail, sampleData } = await import('./services/mailTemplates');
const { sendTemplate } = await import('./services/mailer');

type Db = Awaited<ReturnType<typeof openDb>>;
let db: Db;
let app: ReturnType<typeof buildApp>;

const call = (path: string, init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) =>
  app.request(path, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', 'x-noosguard-console': '1', ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
async function login(email: string, password: string, headers: Record<string, string> = {}) {
  const r = await call('/api/auth/login', { body: { email, password }, headers });
  expect(r.status).toBe(200);
  return r.headers.get('set-cookie')!.split(';')[0];
}

beforeAll(async () => {
  db = await openDb('memory://');
  await migrate(db);
  await seed(db, () => undefined);
  app = buildApp(db);
  process.env.NG_TRUST_PROXY = 'true';
  process.env.NG_MAIL_ALLOW_RESERVED = '1';
});

describe('templates', () => {
  it('every message renders in Vietnamese and English with a plain-text twin', () => {
    for (const kind of Object.keys(MAIL_KINDS) as Array<keyof typeof MAIL_KINDS>) {
      for (const locale of ['vi', 'en'] as const) {
        const m = renderMail(kind, sampleData(kind, 'https://dash.test') as never, locale);
        expect(m.subject.length, kind).toBeGreaterThan(5);
        expect(m.html).toContain(`<html lang="${locale}">`);
        expect(m.html).toContain('Human centered. AI powered.');
        // The logo is a plain https image on the site, not an inline attachment.
        expect(m.html).toMatch(/<img src="https?:\/\/[^"]+\/email\/noosguard-mark\.png"/);
        expect(m.text.length, kind).toBeGreaterThan(40);
      }
    }
  });
  it('escapes what people typed and keeps subjects on one line', () => {
    const m = renderMail('welcome', { name: '<script>alert(1)</script>\nBcc: x@evil.test', company: '"Shop" & <b>', loginUrl: 'https://dash.test/admin' }, 'en');
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('&lt;script&gt;');
    expect(m.html).toContain('&quot;Shop&quot; &amp; &lt;b&gt;');
    expect(m.subject).not.toMatch(/[\r\n]/);
  });
  it('buttons only link to http(s)', () => {
    const m = renderMail('password_reset', { name: 'A', resetUrl: 'javascript:alert(1)', requestedAt: 'now' }, 'en');
    expect(m.html).not.toContain('javascript:');
    expect(m.text).not.toContain('javascript:');
    const ok = renderMail('password_reset', { name: 'A', resetUrl: 'https://dash.test/reset-password?token=abc', requestedAt: 'now' }, 'vi');
    expect(ok.html).toContain('href="https://dash.test/reset-password?token=abc"');
    expect(ok.text).toContain('https://dash.test/reset-password?token=abc');
  });
});

describe('sending and the log', () => {
  it('logs sent and failed messages without the body', async () => {
    expect(await sendTemplate(db, 'test', 'me@test', { to: 'me@test', when: 'now', host: 'smtp.test' })).toBe(true);
    expect(await sendTemplate(db, 'test', 'x@bounce.test', { to: 'x', when: 'now', host: 'h' })).toBe(false);
    const rows = await db.query<{ to_email: string; status: string; error: string | null }>(`SELECT to_email, status, error FROM mail_log WHERE kind='test' ORDER BY id`);
    expect(rows).toEqual([
      { to_email: 'me@test', status: 'SENT', error: null },
      { to_email: 'x@bounce.test', status: 'FAILED', error: '550 mailbox unavailable' },
    ]);
    const cols = await db.query<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_name='mail_log'`);
    expect(cols.map((c) => c.column_name)).not.toContain('html');
  });

  it('staff can switch off optional messages but never security ones', async () => {
    const staff = await login('admin@noosguard.local', 'NoosGuard!2026-demo');
    expect((await call('/api/ops/mail/kinds/password_reset', { method: 'PATCH', body: { enabled: false }, cookie: staff })).status).toBe(400);
    expect((await call('/api/ops/mail/kinds/welcome', { method: 'PATCH', body: { enabled: false }, cookie: staff })).status).toBe(200);
    const before = sent.length;
    expect(await sendTemplate(db, 'welcome', 'new@test', { name: 'N', company: 'C', loginUrl: 'https://dash.test/admin' })).toBe(false);
    expect(sent.length).toBe(before);
    const [row] = await db.query<{ status: string }>(`SELECT status FROM mail_log WHERE kind='welcome' ORDER BY id DESC LIMIT 1`);
    expect(row.status).toBe('DISABLED');
    await call('/api/ops/mail/kinds/welcome', { method: 'PATCH', body: { enabled: true }, cookie: staff });

    const page = await (await call('/api/ops/mail', { cookie: staff })).json();
    expect(page.status.host).toBe('smtp.test:465');
    expect(JSON.stringify(page)).not.toMatch(/smtps?:\/\/[^"]*@/);
    expect(page.kinds.find((k: { kind: string }) => k.kind === 'password_reset')).toMatchObject({ required: true, enabled: true });
    const preview = await (await call('/api/ops/mail/preview/new_signin?locale=vi', { cookie: staff })).json();
    expect(preview.subject).toContain('Cảnh báo');
    const test = await call('/api/ops/mail/test', { body: { kind: 'password_changed', locale: 'en' }, cookie: staff });
    expect(test.status).toBe(200);
    expect(sent.at(-1)!.to).toBe('admin@noosguard.local');
  });

  it('a business owner cannot see or change platform email', async () => {
    const owner = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
    expect((await call('/api/ops/mail', { cookie: owner })).status).toBe(403);
    expect((await call('/api/ops/mail/test', { body: { kind: 'test' }, cookie: owner })).status).toBe(403);
  });
});

describe('security emails', () => {
  const lastTo = (email: string, kind: string) => db.query<{ subject: string; locale: string }>(`SELECT subject, locale FROM mail_log WHERE to_email=$1 AND kind=$2 ORDER BY id DESC`, [email, kind]);

  it('signup sends a welcome in the person’s language', async () => {
    const r = await call('/api/auth/signup', {
      body: { accountType: 'BUSINESS', company: 'Mail Shop', name: 'Mai', email: 'mai@mail.test', password: 'Mail-shop-pass-2026' },
      headers: { 'x-forwarded-for': '198.51.100.60', 'x-ng-locale': 'vi' },
    });
    // Email works here: the account waits for the code sent to the address.
    expect(r.status).toBe(202);
    const pending = (await r.json()) as { verify: boolean; verificationId: string };
    expect(pending.verify).toBe(true);
    const [{ id: noUser }] = await db.query<{ id: string | null }>(`SELECT (SELECT id FROM users WHERE email='mai@mail.test') AS id`);
    expect(noUser).toBeNull();
    const mail = sent.filter((m) => m.to === 'mai@mail.test').at(-1)!;
    const code = /\b(\d{6})\b/.exec(mail.subject)![1];
    expect(mail.html).toContain(`>${code[0]}</td>`);
    const wrong = await call('/api/auth/signup/verify', { body: { verificationId: pending.verificationId, code: code === '000000' ? '111111' : '000000' } });
    expect(wrong.status).toBe(400);
    expect((await wrong.json()).error.message).toContain('4 tries left');
    const ok = await call('/api/auth/signup/verify', { body: { verificationId: pending.verificationId, code } });
    expect(ok.status).toBe(201);
    expect((await ok.json()).user.emailVerified).toBe(true);
    const again = await call('/api/auth/signup/verify', { body: { verificationId: pending.verificationId, code } });
    expect(again.status).toBe(400);
    await new Promise((ok) => setTimeout(ok, 50));
    const [w] = await lastTo('mai@mail.test', 'welcome');
    expect(w).toMatchObject({ locale: 'vi' });
    expect(w.subject).toContain('Chào mừng');
  });

  it('a new device and network gets a sign-in alert; the usual one does not', async () => {
    const chrome = { 'x-forwarded-for': '198.51.100.61', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36' };
    await login('mai@mail.test', 'Mail-shop-pass-2026', chrome);
    await login('mai@mail.test', 'Mail-shop-pass-2026', chrome);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(await lastTo('mai@mail.test', 'new_signin')).toHaveLength(0);
    await login('mai@mail.test', 'Mail-shop-pass-2026', { 'x-forwarded-for': '203.0.113.99', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari/604.1' });
    await new Promise((ok) => setTimeout(ok, 50));
    const alerts = await lastTo('mai@mail.test', 'new_signin');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].subject).toContain('Safari · iOS');
  });

  it('changing the password sends a security notice', async () => {
    const cookie = await login('mai@mail.test', 'Mail-shop-pass-2026', { 'x-forwarded-for': '198.51.100.61', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36' });
    const r = await call('/api/auth/password', { body: { current: 'Mail-shop-pass-2026', next: 'Mail-shop-pass-2027!' }, cookie });
    expect(r.status).toBe(200);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(await lastTo('mai@mail.test', 'password_changed')).toHaveLength(1);
  });
});

describe('test-run sign-ups', () => {
  it('the runner gets a fresh code for the same pending sign-up of a reserved address; real addresses are refused', async () => {
    process.env.NG_RUNNER_TOKEN = 'runner-token-for-tests';
    process.env.NG_MAIL_ALLOW_RESERVED = '0';
    try {
      const r = await call('/api/auth/signup', { body: { accountType: 'INDIVIDUAL', name: 'E2E Seller', email: 'e2e-1-seller@example.com', password: 'E2E-seller-pass-2026' }, headers: { 'x-forwarded-for': '198.51.100.70' } });
      expect(r.status).toBe(202);
      const { verificationId } = (await r.json()) as { verificationId: string };
      expect((await call('/api/internal/signup-code', { body: { verificationId } })).status).toBe(403);
      const g = await call('/api/internal/signup-code', { body: { verificationId }, headers: { 'x-ng-runner-token': 'runner-token-for-tests' } });
      expect(g.status).toBe(200);
      const { code, verificationId: same } = (await g.json()) as { code: string; verificationId: string };
      expect(same).toBe(verificationId);
      expect((await call('/api/auth/signup/verify', { body: { verificationId, code } })).status).toBe(201);
      const real = await call('/api/auth/signup', { body: { accountType: 'INDIVIDUAL', name: 'Real Person', email: 'real.person@shop-example.vn', password: 'Real-person-pass-2026' }, headers: { 'x-forwarded-for': '198.51.100.71' } });
      const rid = ((await real.json()) as { verificationId: string }).verificationId;
      expect((await call('/api/internal/signup-code', { body: { verificationId: rid }, headers: { 'x-ng-runner-token': 'runner-token-for-tests' } })).status).toBe(403);
    } finally {
      process.env.NG_MAIL_ALLOW_RESERVED = '1';
      delete process.env.NG_RUNNER_TOKEN;
    }
  });
});

describe('email change', () => {
  it('needs the password and the code sent to the new address; both addresses are told', async () => {
    const cookie = await login('mai@mail.test', 'Mail-shop-pass-2027!', { 'x-forwarded-for': '198.51.100.61', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36' });
    expect((await call('/api/auth/email', { body: { newEmail: 'mai.new@mail.test', password: 'wrong-password' }, cookie })).status).toBe(400);
    expect((await call('/api/auth/email', { body: { newEmail: 'owner@amazoo.local', password: 'Mail-shop-pass-2027!' }, cookie })).status).toBe(409);
    const r = await call('/api/auth/email', { body: { newEmail: 'mai.new@mail.test', password: 'Mail-shop-pass-2027!' }, cookie });
    expect(r.status).toBe(200);
    const { verificationId } = (await r.json()) as { verificationId: string };
    const code = /\b(\d{6})\b/.exec(sent.filter((m) => m.to === 'mai.new@mail.test').at(-1)!.subject)![1];
    // Another person's session cannot use this code.
    const other = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
    expect((await call('/api/auth/email/verify', { body: { verificationId, code }, cookie: other })).status).toBe(400);
    const v = await call('/api/auth/email/verify', { body: { verificationId, code }, cookie });
    expect(v.status).toBe(200);
    expect((await v.json()).user.email).toBe('mai.new@mail.test');
    await new Promise((ok) => setTimeout(ok, 50));
    expect(sent.some((m) => m.to === 'mai@mail.test' && /email/i.test(m.subject))).toBe(true);
    await login('mai.new@mail.test', 'Mail-shop-pass-2027!', { 'x-forwarded-for': '198.51.100.61', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36' });
  });
});

describe('preview page', () => {
  it('is staff-only, script-free and frameable only by our own pages', async () => {
    const staff = await login('admin@noosguard.local', 'NoosGuard!2026-demo');
    const r = await call('/api/ops/mail/preview/welcome/page?locale=en', { cookie: staff });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
    expect(r.headers.get('content-security-policy')).toContain('sandbox');
    expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    const html = await r.text();
    expect(html).toContain('Welcome');
    expect(html).not.toContain('fonts.googleapis.com');
    expect((await call('/api/ops/mail/preview/welcome/page')).status).toBe(401);
  });
});

describe('reserved addresses', () => {
  it('never sends to example.com or .test addresses, and logs why', async () => {
    const { undeliverable } = await import('./services/mailer');
    delete process.env.NG_MAIL_ALLOW_RESERVED;
    expect(['e2e-1-x@example.com', 'a@blocked.e2e.test', 'b@shop.example', 'c@x.localhost'].every(undeliverable)).toBe(true);
    expect(['contact.noosforgelab@gmail.com', 'cto@pacific.vn', 'a@example.co'].some(undeliverable)).toBe(false);
    const before = sent.length;
    expect(await sendTemplate(db, 'test', 'probe@example.com', { to: 'x', when: 'now', host: 'h' })).toBe(false);
    expect(sent.length).toBe(before);
    const [row] = await db.query<{ status: string; error: string }>(`SELECT status, error FROM mail_log WHERE to_email='probe@example.com'`);
    expect(row).toEqual({ status: 'DISABLED', error: 'reserved_domain' });
    process.env.NG_MAIL_ALLOW_RESERVED = '1';
  });
});

describe('customer email', () => {
  const draft = {
    name: 'Probe follow-up',
    locale: 'en',
    tone: 'info',
    subject: 'Hello {{company}}',
    heading: 'Hi {{name}} <b>',
    body: 'First paragraph for {{name}}.\n\nSecond one with {{nmae}}.',
    ctaLabel: 'Open',
    ctaUrl: '{{dashboard}}/integrate',
  };

  it('fills placeholders per person, escapes them, signs it and flags unknown ones', async () => {
    const { renderCustom } = await import('./services/mailTemplates');
    const m = renderCustom(
      { locale: 'vi', tone: 'warn', subject: 'Cho {{company}}\nBcc: x', heading: 'Chào {{name}}', body: 'Một\n\nHai {{email}}', ctaLabel: 'Mở', ctaUrl: 'javascript:alert(1)' },
      { name: '<i>Lan</i>', email: 'lan@shop.vn', company: 'Lan & Co', sender: 'Minh' },
      'data:image/png;base64,x',
      { site: 'https://site.test', dash: 'https://dash.test/admin', docs: 'https://dash.test/admin/developers', support: 'https://site.test/contact' },
    );
    expect(m.subject).toBe('Cho Lan & Co Bcc: x');
    expect(m.html).toContain('Chào &lt;i&gt;Lan&lt;/i&gt;');
    expect(m.html).not.toContain('<i>Lan');
    expect(m.html).not.toContain('javascript:');
    expect(m.text).toContain('Hai lan@shop.vn');
    expect(m.text).toContain('Minh\nĐội NoosGuard');
    expect(m.html).toContain('Thư do đội NoosGuard gửi riêng cho bạn.');

    const staff = await login('admin@noosguard.local', 'NoosGuard!2026-demo');
    const r = await call('/api/ops/mail/custom/render', { cookie: staff, body: { ...draft, to: 'owner@amazoo.local' } });
    expect(r.status).toBe(200);
    const p = (await r.json()) as { subject: string; html: string; unknown: string[] };
    expect(p.unknown).toEqual(['nmae']);
    expect(p.subject).not.toContain('{{company}}');
    expect(p.html).toContain('Hi ');
    expect(p.html).toContain('&lt;b&gt;');
    expect(p.html).toMatch(/href="https?:\/\/[^"]+\/admin\/integrate"/);
    expect(p.html).not.toContain('fonts.googleapis.com');
  });

  it('only platform admins write and send; every send is logged with its template and audited', async () => {
    const analyst = await login('analyst@noosguard.local', 'NoosGuard!2026-demo');
    expect((await call('/api/ops/mail/custom', { cookie: analyst })).status).toBe(200);
    expect((await call('/api/ops/mail/custom', { cookie: analyst, body: draft })).status).toBe(403);
    const owner = await login('owner@amazoo.local', 'NoosGuard!2026-demo');
    expect((await call('/api/ops/mail/custom', { cookie: owner })).status).toBe(403);

    const staff = await login('admin@noosguard.local', 'NoosGuard!2026-demo');
    expect((await call('/api/ops/mail/custom', { cookie: staff, body: { ...draft, ctaUrl: 'http://evil.test' } })).status).toBe(400);
    const created = await call('/api/ops/mail/custom', { cookie: staff, body: draft });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    const list = (await (await call('/api/ops/mail/custom', { cookie: staff })).json()) as { templates: Array<{ id: string; name: string }> };
    expect(list.templates.map((t) => t.name)).toContain('Probe follow-up');
    expect(list.templates.length).toBeGreaterThanOrEqual(5); // four starters + this one

    const before = sent.length;
    expect((await call(`/api/ops/mail/custom/${id}/send`, { cookie: analyst, body: { to: 'cto@pacific.vn' } })).status).toBe(403);
    const s = await call(`/api/ops/mail/custom/${id}/send`, { cookie: staff, body: { to: 'cto@pacific.vn', name: 'Hà', company: 'Pacific' } });
    expect(s.status).toBe(200);
    expect(sent.length).toBe(before + 1);
    const m = sent.at(-1)!;
    expect(m.to).toBe('cto@pacific.vn');
    expect(m.subject).toBe('Hello Pacific');
    expect(m.text).toContain('First paragraph for Hà.');
    const [row] = await db.query<{ kind: string; status: string; template_id: string }>(`SELECT kind, status, template_id FROM mail_log WHERE to_email='cto@pacific.vn'`);
    expect(row).toEqual({ kind: 'custom', status: 'SENT', template_id: id });
    const [a] = await db.query<{ n: string }>(`SELECT COUNT(*) AS n FROM audit_events WHERE action='platform.mail_custom_sent' AND target='cto@pacific.vn'`);
    expect(Number(a.n)).toBe(1);

    delete process.env.NG_MAIL_ALLOW_RESERVED;
    expect((await call(`/api/ops/mail/custom/${id}/send`, { cookie: staff, body: { to: 'x@example.com' } })).status).toBe(400);
    process.env.NG_MAIL_ALLOW_RESERVED = '1';

    expect((await call(`/api/ops/mail/custom/${id}`, { cookie: staff, method: 'DELETE' })).status).toBe(200);
    const [kept] = await db.query<{ template_id: string | null }>(`SELECT template_id FROM mail_log WHERE to_email='cto@pacific.vn'`);
    expect(kept.template_id).toBeNull();
  });
});
