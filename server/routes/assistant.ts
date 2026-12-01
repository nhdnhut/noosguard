import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { Db } from '../db';
import { type ConsoleUser, tenantContext } from '../lib/access';
import { ApiError, parse, readJson } from '../lib/http';
import { loadAiSettings, resolveAi, safeError } from '../services/aiProvider';
import { chat, ChatInput, chatsToday, logChat, userChatsToday } from '../services/assistant';
import { platformSettings } from '../services/platformSettings';
import { cancelAction, confirmAction } from '../services/assistantActions';

/* The dashboard assistant. Needs the business's AI turned on in Settings → AI
   (NoosGuard's Claude or its own key). Answers stream as server-sent events. */

type Vars = { Variables: { user: ConsoleUser } };
const busy = new Set<string>();

export function assistantRoutes(db: Db) {
  const app = new Hono<Vars>();
  const ctx = (c: Parameters<typeof tenantContext>[1]) => tenantContext(db, c, c.get('user'));

  app.get('/status', async (c) => {
    const t = await ctx(c);
    const target = await resolveAi(db, t.tenant.id);
    const s = await loadAiSettings(db, t.tenant.id);
    const settings = await platformSettings(db);
    const offered = settings.businessAssistant;
    return c.json({
      userUsed: await userChatsToday(db, t.user.id),
      userCap: settings.assistantPerUserDaily,
      enabled: Boolean(target) && offered,
      mode: s.mode,
      model: target?.model ?? null,
      usedToday: await chatsToday(db, t.tenant.id),
      cap: s.daily_cap,
      canConfigure: t.permissions.has('connectors.manage'),
    });
  });

  app.post('/chat', async (c) => {
    const t = await ctx(c);
    const input = parse(ChatInput, await readJson(c));
    const target = await resolveAi(db, t.tenant.id);
    if (!target) throw new ApiError(409, 'ai_off', 'Turn on AI in Settings → AI to use the assistant.');
    const settings = await platformSettings(db);
    if (!settings.businessAssistant) throw new ApiError(409, 'ai_paused', 'The AI assistant is paused by NoosGuard.');
    if ((await userChatsToday(db, t.user.id)) >= settings.assistantPerUserDaily) {
      throw new ApiError(429, 'ai_user_cap', `You have used today's ${settings.assistantPerUserDaily} questions. The limit resets at midnight (Vietnam time).`);
    }
    if ((await chatsToday(db, t.tenant.id)) >= target.dailyCap) throw new ApiError(429, 'ai_cap', 'The daily limit for AI questions is reached. An owner can raise it in Settings → AI.');
    const key = `${t.user.id}:${t.tenant.id}`;
    if (busy.has(key)) throw new ApiError(429, 'ai_busy', 'Wait for the current answer to finish.');
    const locale = c.req.header('x-ng-locale') === 'en' ? 'en' : 'vi';
    busy.add(key);
    return streamSSE(c, async (stream) => {
      const abort = new AbortController();
      stream.onAbort(() => abort.abort());
      const send = (e: object) => stream.writeSSE({ event: 'msg', data: JSON.stringify(e) });
      let result: { tools: string[]; usage: { input: number; output: number } } = { tools: [], usage: { input: 0, output: 0 } };
      let error: string | null = null;
      let logged = false;
      try {
        result = await chat(db, t, target, input, locale, send, abort.signal);
        await logChat(db, t, { ...result, model: target.model }).catch(() => undefined);
        logged = true;
        await send({ type: 'done', tools: result.tools });
      } catch (err) {
        error = abort.signal.aborted ? 'aborted' : safeError(err, target.apiKey);
        if (!abort.signal.aborted) {
          console.warn('[assistant]', error);
          await send({ type: 'error', message: locale === 'vi' ? 'Trợ lý AI chưa trả lời được. Thử lại sau giây lát.' : 'The assistant could not answer. Try again in a moment.' }).catch(() => undefined);
        }
      } finally {
        busy.delete(key);
        if (!logged) await logChat(db, t, { ...result, error, model: target.model }).catch(() => undefined);
      }
    });
  });

  /** The person agrees to a proposal: it runs now, with their own permissions. */
  app.post('/actions/:id/confirm', async (c) => {
    const t = await ctx(c);
    const id = c.req.param('id');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'not_found', 'Proposal not found.');
    return c.json(await confirmAction(db, t, id));
  });

  app.post('/actions/:id/cancel', async (c) => {
    const t = await ctx(c);
    const id = c.req.param('id');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'not_found', 'Proposal not found.');
    return c.json(await cancelAction(db, t, id));
  });

  return app;
}
