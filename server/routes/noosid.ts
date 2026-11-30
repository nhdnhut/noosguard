import { Hono, type Context } from 'hono';
import { isPushEndpoint, subscribe, unsubscribe, vapidKeys } from '../services/push';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { Db } from '../db';
import { env } from '../env';
import { ApiError, badRequest, forbidden, parse, readJson, unauthorized } from '../lib/http';
import { clientIp, limiter } from '../lib/clientIp';
import { isJudge, noosidJudge, noosidJudgeLogin } from '../services/judges';
import {
  beginAddCredential,
  beginApproval,
  beginLogin,
  beginRegistration,
  claimLink,
  endNoosidSession,
  finishAddCredential,
  finishApproval,
  finishLogin,
  finishRegistration,
  getApproval,
  listApprovals,
  previewLink,
  profile,
  recover,
  regenerateRecoveryCodes,
  revokeCredential,
  revokeLink,
  sessionUser,
  setCardFrozen,
  startNoosidSession,
} from '../services/noosid';

/* NoosID consumer API (the NoosID app / PWA). Passkeys only — there is no
   password and no SMS OTP. Session cookie: HttpOnly, SameSite=Lax (so a QR
   scan that opens /id/approve/... in the phone browser stays signed in);
   every mutation also requires the `x-noosid: 1` header, which a cross-site
   form cannot send. */

const COOKIE = 'ng_id';
type User = { id: string; email: string; display_name: string; recovery: boolean; signed_in_at: Date };
type Vars = { Variables: { user: User } };

const credentialJson = z.object({
  id: z.string().max(1400),
  rawId: z.string().max(1400),
  type: z.literal('public-key'),
  response: z.record(z.string(), z.unknown()),
  clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).nullish(),
});

const registerThrottle = new Map<string, { n: number; until: number }>();
const claimFailures = limiter(10, 10 * 60_000);
const previewsByIp = limiter(60, 10 * 60_000);
const judgeByIp = limiter(10, 15 * 60_000);

function setSession(c: Context, token: string, maxAge: number) {
  // No Max-Age: a browser-session cookie, gone when the browser closes (the server keeps its own expiry).
  void maxAge;
  setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: env.mode === 'production', path: '/' });
}

export function noosidRoutes(db: Db) {
  const app = new Hono<Vars>();

  app.use('*', async (c, next) => {
    if (c.req.method !== 'GET' && c.req.header('x-noosid') !== '1') throw forbidden('Missing NoosID request header.');
    await next();
  });

  /* ------------------------------------------------------------- public */

  app.post('/register/options', async (c) => {
    const ip = clientIp(c);
    const lim = registerThrottle.get(ip);
    if (lim && lim.until > Date.now() && lim.n >= 20) throw new ApiError(429, 'rate_limited', 'Too many sign-ups from this network.');
    registerThrottle.set(ip, { n: (lim && lim.until > Date.now() ? lim.n : 0) + 1, until: Date.now() + 3600_000 });
    const body = parse(
      z.object({ email: z.union([z.string().trim().email().max(200), z.literal('')]).optional(), displayName: z.string().trim().min(2).max(80) }),
      await readJson(c),
    );
    return c.json(await db.tx((q) => beginRegistration(q, body)));
  });

  app.post('/register/verify', async (c) => {
    const body = parse(
      z.object({ challengeId: z.string(), response: credentialJson, label: z.string().max(60).optional(), virtual: z.boolean().optional() }),
      await readJson(c),
    );
    const out = await db.tx((q) => finishRegistration(q, { ...body, response: body.response as never }));
    const s = await startNoosidSession(db, out.userId);
    setSession(c, s.token, s.maxAge);
    return c.json({ recoveryCodes: out.recoveryCodes, handle: out.handle }, 201);
  });

  app.post('/login/options', async (c) => c.json(await db.tx((q) => beginLogin(q))));

  app.post('/login/verify', async (c) => {
    const body = parse(z.object({ challengeId: z.string(), response: credentialJson }), await readJson(c));
    const out = await db.tx((q) => finishLogin(q, { ...body, response: body.response as never }));
    const s = await startNoosidSession(db, out.userId);
    setSession(c, s.token, s.maxAge);
    return c.json({ ok: true });
  });

  /** Jury sign-in (only when configured). Approvals still need a passkey. */
  app.get('/judge-login', (c) => c.json({ enabled: Boolean(noosidJudge()) }));
  app.post('/judge-login', async (c) => {
    const ip = clientIp(c);
    if (judgeByIp.blocked(ip)) throw new ApiError(429, 'rate_limited', 'Too many attempts. Try again in a few minutes.');
    const body = parse(z.object({ username: z.string().trim().min(3).max(80), password: z.string().min(1).max(200) }), await readJson(c));
    const id = await noosidJudgeLogin(db, body.username, body.password);
    if (!id) {
      judgeByIp.hit(ip);
      throw new ApiError(401, 'judge_login', 'Wrong user name or password.');
    }
    const s = await startNoosidSession(db, id);
    setSession(c, s.token, s.maxAge);
    return c.json({ ok: true });
  });

  app.post('/recover', async (c) => {
    const body = parse(z.object({ email: z.string().trim().min(5).max(200), code: z.string().min(8).max(20) }), await readJson(c));
    const out = await db.tx((q) => recover(q, body));
    const s = await startNoosidSession(db, out.userId, true);
    setSession(c, s.token, s.maxAge);
    return c.json({ ok: true, recovery: true });
  });

  app.get('/links/:code', async (c) => {
    const ip = clientIp(c);
    if (previewsByIp.blocked(ip)) throw new ApiError(429, 'rate_limited', 'Too many requests.');
    previewsByIp.hit(ip);
    return c.json(await previewLink(db, c.req.param('code')));
  });

  /* ------------------------------------------------------ authenticated */

  app.post('/logout', async (c) => {
    const token = getCookie(c, COOKIE);
    if (token) await endNoosidSession(db, token);
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  /** Signed in or not, without a 401 (the app asks on every open). */
  app.get('/state', async (c) => {
    const u = await sessionUser(db, getCookie(c, COOKIE));
    if (!u) return c.json({ signedIn: false });
    return c.json({ signedIn: true, profile: { ...(await profile(db, u.id)), recovery: u.recovery } });
  });

  app.use('*', async (c, next) => {
    const u = await sessionUser(db, getCookie(c, COOKIE));
    if (!u) throw unauthorized('Sign in to NoosID with your passkey.');
    c.set('user', u);
    // The shared jury NoosID: nobody may remove another judge's passkey or reset recovery codes.
    if (c.req.method !== 'GET' && /\/(passkeys\/[^/]+\/revoke|recovery-codes)$/.test(c.req.path)) {
      const [row] = await db.query<{ email: string | null }>(`SELECT email FROM noosid_users WHERE id=$1`, [u.id]);
      if (row?.email && isJudge(row.email)) throw forbidden('The shared jury NoosID cannot remove passkeys or reset recovery codes.');
    }
    // A recovery session can only enrol a new passkey (then signs in normally).
    if (u.recovery && !/\/(me|passkeys\/options|passkeys\/verify|logout)$/.test(c.req.path)) {
      throw forbidden('Add a new passkey to finish recovering your account.');
    }
    await next();
  });

  /* Web Push: the VAPID public key and per-device subscriptions. */
  app.get('/push/key', async (c) => c.json({ publicKey: (await vapidKeys(db)).publicKey }));
  app.post('/push/subscribe', async (c) => {
    const body = parse(
      z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }) }),
      await readJson(c),
    );
    if (!isPushEndpoint(body.endpoint)) throw badRequest('Unsupported push service.');
    await subscribe(db, c.get('user').id, body, c.req.header('user-agent'));
    return c.json({ ok: true }, 201);
  });
  app.post('/push/unsubscribe', async (c) => {
    const body = parse(z.object({ endpoint: z.string().max(1000) }), await readJson(c));
    await unsubscribe(db, c.get('user').id, body.endpoint);
    return c.json({ ok: true });
  });

  app.get('/me', async (c) => {
    const u = c.get('user');
    return c.json({ ...(await profile(db, u.id)), recovery: u.recovery });
  });

  app.post('/passkeys/options', async (c) => c.json(await db.tx((q) => beginAddCredential(q, c.get('user').id))));

  app.post('/passkeys/verify', async (c) => {
    const u = c.get('user');
    const body = parse(
      z.object({ challengeId: z.string(), response: credentialJson, label: z.string().max(60).optional(), virtual: z.boolean().optional() }),
      await readJson(c),
    );
    const cred = await db.tx((q) => finishAddCredential(q, u.id, { ...body, response: body.response as never }));
    if (u.recovery) {
      // Recovery finished: replace the limited session with a normal one.
      const token = getCookie(c, COOKIE);
      if (token) await endNoosidSession(db, token);
      const s = await startNoosidSession(db, u.id);
      setSession(c, s.token, s.maxAge);
    }
    return c.json(cred, 201);
  });

  app.post('/passkeys/:id/revoke', async (c) => {
    await db.tx((q) => revokeCredential(q, c.get('user').id, c.req.param('id')));
    return c.json({ ok: true });
  });

  app.post('/recovery-codes', async (c) => {
    // New codes replace the old ones: require a passkey sign-in within the last
    // 10 minutes, so a stolen long-lived session cannot mint them (review E-15).
    const u = c.get('user');
    if (Date.now() - new Date(u.signed_in_at).getTime() > 10 * 60_000) {
      throw new ApiError(403, 'reauth_required', 'Sign in again with your passkey to create new recovery codes.');
    }
    return c.json({ recoveryCodes: await db.tx((q) => regenerateRecoveryCodes(q, u.id)) });
  });

  app.post('/links/claim', async (c) => {
    const body = parse(z.object({ code: z.string().min(8).max(12) }), await readJson(c));
    const who = c.get('user').id;
    if (claimFailures.blocked(who)) throw new ApiError(429, 'rate_limited', 'Too many invalid link codes. Try again later.');
    try {
      return c.json(await db.tx((q) => claimLink(q, who, body.code)), 201);
    } catch (err) {
      claimFailures.hit(who);
      throw err;
    }
  });

  app.post('/links/:id/revoke', async (c) => {
    await db.tx((q) => revokeLink(q, c.get('user').id, c.req.param('id')));
    return c.json({ ok: true });
  });

  app.post('/cards/:id', async (c) => {
    const body = parse(z.object({ frozen: z.boolean() }), await readJson(c));
    return c.json(await db.tx((q) => setCardFrozen(q, c.get('user').id, c.req.param('id'), body.frozen)));
  });

  app.get('/approvals', async (c) => c.json({ approvals: await listApprovals(db, c.get('user').id) }));

  app.get('/approvals/:id', async (c) => c.json(await getApproval(db, c.get('user').id, c.req.param('id'))));

  app.post('/approvals/:id/options', async (c) => {
    const body = parse(z.object({ action: z.enum(['approve', 'deny']) }), await readJson(c));
    return c.json(await db.tx((q) => beginApproval(q, c.get('user').id, c.req.param('id'), body.action)));
  });

  app.post('/approvals/:id/verify', async (c) => {
    const body = parse(z.object({ action: z.enum(['approve', 'deny']), response: credentialJson }), await readJson(c));
    return c.json(
      await db.tx((q) =>
        finishApproval(q, c.get('user').id, {
          approvalId: c.req.param('id'),
          action: body.action,
          response: body.response as never,
          userAgent: c.req.header('user-agent'),
        }),
      ),
    );
  });

  return app;
}
