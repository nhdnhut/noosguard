import { ArrowUp, ChatCircleDots, CheckCircle, Lightning, Stop, Trash, X, XCircle } from '@phosphor-icons/react';
import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider';
import { api, ConsoleApiError } from './api';
import { useConsole, useTenantPath } from './ConsoleAuth';

/* The dashboard assistant: a side panel that answers questions about this
   business with its real data (read-only tools on the server), streams the
   answer, and links to the page where a person acts. It can also PROPOSE an
   action: a card with Agree / Cancel; the server runs it only after Agree,
   with this person's permissions. The conversation lives in this tab only
   (sessionStorage) and is not stored by NoosGuard. */

interface Proposal {
  id: string;
  kind: string;
  title: string;
  details: string[];
  reason: string;
  expiresAt: string;
  state?: 'pending' | 'running' | 'done' | 'failed' | 'cancelled';
  message?: string;
  link?: string | null;
}
interface Msg {
  role: 'user' | 'assistant';
  content: string;
  tools?: string[];
  actions?: Proposal[];
  error?: boolean;
}

/** What the model reads back next turn: the outcome of each card. */
const withOutcomes = (m: Msg) =>
  m.actions?.length
    ? `${m.content}\n\n${m.actions.map((p) => `[Proposal "${p.title}": ${p.state === 'done' ? 'the person agreed and it was done' : p.state === 'cancelled' ? 'the person cancelled it' : p.state === 'failed' ? `failed: ${p.message ?? ''}` : 'not answered yet'}]`).join('\n')}`
    : m.content;

function ActionCard({ p, onAgree, onCancel, close }: { p: Proposal; onAgree: () => void; onCancel: () => void; close: () => void }) {
  const { t } = useI18n();
  const x = t.console.assistant.act;
  const state = p.state ?? 'pending';
  const expired = state === 'pending' && new Date(p.expiresAt).getTime() < Date.now();
  return (
    <div className="my-2 border border-[var(--ng-ai)] bg-[var(--ng-ai-tint)] p-3 text-[12.5px]" role="group" aria-label={x.label}>
      <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ng-ai)]">
        <Lightning size={13} weight="fill" aria-hidden /> {x.label}
      </p>
      <p className="mt-1 font-semibold">{p.title}</p>
      {p.details.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--ng-admin-text-secondary)]">
          {p.details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
      {p.reason && (
        <p className="mt-1.5 text-[var(--ng-admin-text-secondary)]">
          <span className="font-semibold">{x.why}:</span> {p.reason}
        </p>
      )}
      {state === 'pending' && !expired && (
        <>
          <div className="mt-2.5 flex gap-2">
            <button type="button" onClick={onAgree} className="cf-admin-keycap-active inline-flex items-center gap-1 px-3 py-1.5 text-[12.5px] font-semibold">
              <CheckCircle size={14} weight="bold" aria-hidden /> {x.agree}
            </button>
            <button type="button" onClick={onCancel} className="border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-1.5 text-[12.5px] hover:bg-[var(--ng-admin-hover)]">
              {x.cancel}
            </button>
          </div>
          <p className="mt-1.5 text-[10.5px] text-[var(--ng-admin-text-muted)]">{x.note}</p>
        </>
      )}
      {state === 'running' && <p className="mt-2 text-[var(--ng-admin-text-muted)]">{x.running}</p>}
      {state === 'done' && (
        <p className="mt-2 flex flex-wrap items-center gap-2 font-semibold text-[var(--ng-allow)]">
          <CheckCircle size={14} weight="fill" aria-hidden /> {x.done}
          {p.link && (
            <Link to={p.link} onClick={close} className="font-semibold text-[var(--ng-accent-text)] underline underline-offset-2">
              {x.open}
            </Link>
          )}
        </p>
      )}
      {state === 'cancelled' && <p className="mt-2 text-[var(--ng-admin-text-muted)]">{x.cancelled}</p>}
      {(state === 'failed' || expired) && (
        <p className="mt-2 flex items-start gap-1.5 text-[var(--ng-deny)]">
          <XCircle size={14} weight="fill" className="mt-0.5 shrink-0" aria-hidden /> {x.failed}
          {p.message ? `: ${p.message}` : ''}
        </p>
      )}
    </div>
  );
}
interface Status {
  enabled: boolean;
  mode: 'noosai' | 'platform' | 'own';
  model: string | null;
  usedToday: number;
  cap: number;
  canConfigure: boolean;
  userUsed?: number;
  userCap?: number;
}

const MAX_SEND = 24;

/* --------------------------------------------------- minimal markdown */

/** Inline: **bold**, `code`, [text](/admin/...) — only dashboard links become links.
 *  Bold text is parsed again, so a link the model puts inside **…** still becomes a link. */
export function inline(text: string, close: () => void): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={k++}>{inline(tok.slice(2, -2), close)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={k++} className="bg-[var(--ng-admin-hover)] px-1 font-mono-tabular text-[12px]">{tok.slice(1, -1)}</code>);
    else {
      const [, label, href] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok) ?? [];
      out.push(
        /^\/admin(\/|\?|$)/.test(href ?? '') ? (
          <Link key={k++} to={href} onClick={close} className="font-semibold text-[var(--ng-accent-text)] underline underline-offset-2">
            {label}
          </Link>
        ) : (
          <span key={k++}>{label}</span>
        ),
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ text, close }: { text: string; close: () => void }) {
  const blocks: ReactNode[] = [];
  const lines = text.split('\n');
  let list: { ordered: boolean; items: Array<{ text: string; deep: boolean }> } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? 'ol' : 'ul';
    blocks.push(
      <L key={blocks.length} className={`my-1.5 space-y-1 pl-5 ${list.ordered ? 'list-decimal' : 'list-disc'}`}>
        {list.items.map((it, i) => (
          <li key={i} className={it.deep ? 'ml-4 list-[circle]' : ''}>
            {inline(it.text, close)}
          </li>
        ))}
      </L>,
    );
    list = null;
  };
  let code: string[] | null = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^\s*```/.test(line)) {
      if (code) {
        blocks.push(
          <pre key={blocks.length} className="my-2 overflow-x-auto bg-[var(--ng-admin-hover)] p-2.5 font-mono-tabular text-[11.5px] leading-snug">
            {code.join('\n')}
          </pre>,
        );
        code = null;
      } else {
        flush();
        code = [];
      }
      continue;
    }
    if (code) {
      if (line.trim() || code.length) code.push(raw);
      continue;
    }
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      const ordered = Boolean(num);
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push({ text: (bullet ?? num)![1], deep: /^\s{2,}/.test(line) });
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    if (h) blocks.push(<p key={blocks.length} className="mt-2 font-semibold">{inline(h[1], close)}</p>);
    else if (/^\|/.test(line)) blocks.push(<p key={blocks.length} className="font-mono-tabular text-[11.5px] whitespace-pre-wrap">{line}</p>);
    else blocks.push(<p key={blocks.length} className="my-1.5">{inline(line, close)}</p>);
  }
  if (code) blocks.push(<pre key={blocks.length} className="my-2 overflow-x-auto bg-[var(--ng-admin-hover)] p-2.5 font-mono-tabular text-[11.5px] leading-snug">{(code as string[]).join('\n')}</pre>);
  flush();
  return <>{blocks}</>;
}

/* -------------------------------------------------------------- panel */

export function AssistantLauncher({ area = 'dash' }: { area?: 'dash' | 'ops' }) {
  const { t, locale } = useI18n();
  const a0 = t.console.assistant;
  const a = area === 'ops' ? { ...a0, ...a0.ops } : a0;
  const { tenantId: tid, mode } = useConsole();
  const tp0 = useTenantPath();
  const ops = area === 'ops';
  const tenantId = ops ? 'ops' : tid;
  const tp = (path: string) => (ops ? `/ops${path}` : tp0(path));
  const settingsLink = ops ? '/ops/settings' : '/admin/settings?tab=ai';
  const location = useLocation();
  const storeKey = ops ? 'ng_assistant_ops' : `ng_assistant_${tenantId}_${mode}`;
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try {
      return JSON.parse(window.sessionStorage.getItem(storeKey) ?? '[]') as Msg[];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Another business or mode: its own conversation.
  useEffect(() => {
    try {
      setMsgs(JSON.parse(window.sessionStorage.getItem(storeKey) ?? '[]') as Msg[]);
    } catch {
      setMsgs([]);
    }
  }, [storeKey]);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(storeKey, JSON.stringify(msgs.slice(-40)));
    } catch {
      /* private mode: the conversation just isn't kept */
    }
  }, [msgs, storeKey]);
  useEffect(() => {
    if (!open || !tenantId) return;
    api.get<Status>(tp('/assistant/status')).then(setStatus, () => setStatus(null));
    window.setTimeout(() => inputRef.current?.focus(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tenantId, mode]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs, tool]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const close = () => setOpen(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('ng:assistant-open', show);
    return () => window.removeEventListener('ng:assistant-open', show);
  }, []);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const history: Msg[] = [...msgs.filter((m) => !m.error).map((m) => ({ ...m, content: withOutcomes(m) })), { role: 'user', content: q }];
    setMsgs([...msgs, { role: 'user', content: q }, { role: 'assistant', content: '' }]);
    setDraft('');
    setBusy(true);
    setTool(null);
    const ctl = new AbortController();
    abortRef.current = ctl;
    const patch = (fn: (m: Msg) => Msg) => setMsgs((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);
    try {
      const res = await fetch(`/api${tp('/assistant/chat')}`, {
        method: 'POST',
        credentials: 'same-origin',
        signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-noosguard-console': '1', 'x-ng-locale': locale },
        body: JSON.stringify({ messages: history.slice(-MAX_SEND).map(({ role, content }) => ({ role, content })), page: location.pathname + location.search }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
        const code = body.error?.code;
        patch((m) => ({ ...m, error: true, content: code === 'ai_off' ? a.off : code === 'ai_cap' ? a.cap : code === 'ai_user_cap' ? (body.error?.message ?? a.cap) : code === 'ai_busy' ? a.busy : (body.error?.message ?? a.failed) }));
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
          if (!data) continue;
          const e = JSON.parse(data) as { type: string; text?: string; label?: string; name?: string; message?: string; tools?: string[]; action?: Proposal };
          if (e.type === 'text') {
            setTool(null);
            patch((m) => ({ ...m, content: m.content + (e.text ?? '') }));
          } else if (e.type === 'tool') {
            setTool(e.label ?? e.name ?? null);
            patch((m) => ({ ...m, tools: [...(m.tools ?? []), e.label ?? e.name ?? ''] }));
          } else if (e.type === 'action' && e.action) {
            const card = { ...e.action, state: 'pending' as const };
            patch((m) => ({ ...m, actions: [...(m.actions ?? []), card] }));
          } else if (e.type === 'error') patch((m) => ({ ...m, error: true, content: m.content ? `${m.content}\n\n${e.message}` : (e.message ?? a.failed) }));
        }
      }
    } catch (err) {
      if (ctl.signal.aborted) patch((m) => ({ ...m, content: m.content || a.stopped }));
      else patch((m) => ({ ...m, error: true, content: a.failed }));
    } finally {
      setBusy(false);
      setTool(null);
      abortRef.current = null;
      api.get<Status>(tp('/assistant/status')).then(setStatus, () => undefined);
    }
  }

  const setCard = (id: string, fn: (p: Proposal) => Proposal) =>
    setMsgs((all) => all.map((m) => (m.actions?.some((p) => p.id === id) ? { ...m, actions: m.actions.map((p) => (p.id === id ? fn(p) : p)) } : m)));
  async function decide(id: string, agree: boolean) {
    setCard(id, (p) => ({ ...p, state: agree ? 'running' : 'cancelled' }));
    try {
      const r = await api.post<{ link?: string | null }>(tp(`/assistant/actions/${id}/${agree ? 'confirm' : 'cancel'}`));
      if (agree) setCard(id, (p) => ({ ...p, state: 'done', link: r.link ?? null }));
    } catch (err) {
      setCard(id, (p) => ({ ...p, state: 'failed', message: err instanceof ConsoleApiError ? err.message : undefined }));
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(draft);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(draft);
    }
  };

  if (!tenantId) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 border border-[var(--ng-ai)] bg-[var(--ng-admin-card)] px-4 py-2.5 text-[13px] font-semibold text-[var(--ng-ai)] shadow-[0_6px_24px_rgba(20,20,40,.18)] hover:bg-[var(--ng-ai-tint)] print:hidden"
        >
          <ChatCircleDots size={18} weight="fill" aria-hidden />
          {a.open}
        </button>
      )}
      {open && (
        <section
          role="dialog"
          aria-label={a.title}
          className="fixed inset-0 z-50 flex flex-col border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] text-[var(--ng-admin-text)] shadow-[0_10px_40px_rgba(20,20,40,.25)] sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[min(720px,calc(100vh-2rem))] sm:w-[420px] sm:border print:hidden"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] px-4 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <ChatCircleDots size={18} weight="fill" className="text-[var(--ng-ai)]" aria-hidden />
                {a.title}
              </p>
              <p className="truncate text-[11px] text-[var(--ng-admin-text-muted)]">
                {status?.enabled ? `${status.model ?? ''} · ${status.userCap != null ? `${status.userUsed ?? 0}/${status.userCap} ${a.yours}` : `${status.usedToday}/${status.cap} ${a.today}`}${ops ? '' : ` · ${mode === 'live' ? 'Live' : 'Test'}`}` : a.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {msgs.length > 0 && (
                <button type="button" onClick={() => !busy && setMsgs([])} disabled={busy} title={a.clear} aria-label={a.clear} className="p-2 text-[var(--ng-admin-text-muted)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)] disabled:opacity-40">
                  <Trash size={16} aria-hidden />
                </button>
              )}
              <button type="button" onClick={close} title={a.close} aria-label={a.close} className="p-2 text-[var(--ng-admin-text-muted)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]">
                <X size={16} aria-hidden />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-3 text-[13px] leading-relaxed" aria-live="polite">
            {status && !status.enabled ? (
              <div className="space-y-2 text-[12.5px]">
                <p>{a.off}</p>
                {status.canConfigure ? (
                  <Link to={settingsLink} onClick={close} className="font-semibold text-[var(--ng-accent-text)] underline underline-offset-2">
                    {a.enable}
                  </Link>
                ) : (
                  <p className="text-[var(--ng-admin-text-muted)]">{a.askOwner}</p>
                )}
              </div>
            ) : msgs.length === 0 ? (
              <div>
                <p className="text-[12.5px] text-[var(--ng-admin-text-secondary)]">{a.intro}</p>
                <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-[var(--ng-admin-text-muted)]">{a.try}</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {a.suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => void send(s)} className="border border-[var(--ng-admin-border)] px-3 py-2 text-left text-[12.5px] hover:border-[var(--ng-ai)] hover:bg-[var(--ng-ai-tint)]">
                      {s}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-[11px] text-[var(--ng-admin-text-muted)]">{a.privacy}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {msgs.map((m, i) =>
                  m.role === 'user' ? (
                    <div key={i} className="ml-8 whitespace-pre-wrap bg-[var(--ng-admin-hover)] px-3 py-2">
                      {m.content}
                    </div>
                  ) : (
                    <div key={i} className={m.error ? 'border-l-2 border-[var(--ng-deny)] pl-3 text-[var(--ng-deny)]' : ''}>
                      {m.tools && m.tools.length > 0 && (
                        <p className="mb-1 text-[11px] text-[var(--ng-admin-text-muted)]">
                          {[...new Set(m.tools)].map((x, j) => (
                            <Fragment key={j}>
                              {j > 0 && ' · '}
                              {x}
                            </Fragment>
                          ))}
                        </p>
                      )}
                      {m.content ? <Markdown text={m.content} close={close} /> : busy && i === msgs.length - 1 && !m.actions?.length ? <p className="text-[var(--ng-admin-text-muted)]">{tool ?? a.thinking}…</p> : null}
                      {m.actions?.map((p) => (
                        <ActionCard key={p.id} p={p} close={close} onAgree={() => void decide(p.id, true)} onCancel={() => void decide(p.id, false)} />
                      ))}
                      {m.error && m.content === a.off && status?.canConfigure && (
                        <Link to={settingsLink} onClick={close} className="font-semibold underline">
                          {a.enable}
                        </Link>
                      )}
                    </div>
                  ),
                )}
                {busy && tool && msgs[msgs.length - 1]?.content && <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{tool}…</p>}
                <div ref={endRef} />
              </div>
            )}
          </div>

          <form onSubmit={submit} className="border-t border-[var(--ng-admin-border)] p-3">
            <div className="flex items-end gap-2">
              <label htmlFor="ng-assistant-input" className="sr-only">
                {a.placeholder}
              </label>
              <textarea
                id="ng-assistant-input"
                ref={inputRef}
                rows={2}
                maxLength={4000}
                value={draft}
                disabled={status ? !status.enabled : false}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKey}
                placeholder={a.placeholder}
                className="max-h-40 min-h-[44px] flex-1 resize-y border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-2 text-[13px] outline-none focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)] disabled:opacity-50"
              />
              {busy ? (
                <button type="button" onClick={() => abortRef.current?.abort()} title={a.stop} aria-label={a.stop} className="inline-flex h-[44px] w-[44px] items-center justify-center border border-[var(--ng-admin-border)] hover:bg-[var(--ng-admin-hover)]">
                  <Stop size={16} weight="fill" aria-hidden />
                </button>
              ) : (
                <button type="submit" disabled={!draft.trim() || (status ? !status.enabled : false)} title={a.send} aria-label={a.send} className="cf-admin-keycap-active inline-flex h-[44px] w-[44px] items-center justify-center disabled:opacity-40">
                  <ArrowUp size={16} weight="bold" aria-hidden />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[10.5px] text-[var(--ng-admin-text-muted)]">{a.footer}</p>
          </form>
        </section>
      )}
    </>
  );
}
