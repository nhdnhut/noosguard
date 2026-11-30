import { useEffect, useRef, useState, type FormEvent } from 'react';
import { prepareImage } from '../../../console/imageUpload';
import { api, ConsoleApiError } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, CopyValue, ErrorNote, Field, fill, fmtTime, LoadState, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { useI18n } from '../../../i18n/I18nProvider';

/* Settings tabs for small sellers: protection, lists, notifications,
   payment providers. Every value here changes real decisions. */

type Preset = 'cautious' | 'balanced' | 'relaxed' | 'custom';
interface Protection {
  preset: Preset;
  threshold: number;
  holdAboveCents: number | null;
  holdNewDeviceMinutes: number | null;
  autoAfterHours: number | null;
  autoAction: 'release' | 'reject' | null;
  failMode: 'open' | 'closed';
  updatedAt: string | null;
  updatedBy: string | null;
}

const num = (v: string) => (v.trim() === '' ? null : Number(v));

function Choice<T extends string>({ name, value, options, onChange, disabled }: { name: string; value: T; options: Array<{ value: T; title: string; hint?: string }>; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {options.map((o) => (
        <label
          key={o.value}
          className={`cursor-pointer border p-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ng-accent)] ${
            value === o.value ? 'border-[var(--ng-accent)] bg-[var(--ng-accent)]/10' : 'border-[var(--ng-admin-border)] hover:bg-[var(--ng-admin-hover)]'
          } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
        >
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" disabled={disabled} />
          <span className="block text-sm font-semibold">{o.title}</span>
          {o.hint && <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--ng-admin-text-muted)]">{o.hint}</span>}
        </label>
      ))}
    </div>
  );
}

function ModeNote() {
  const { t } = useI18n();
  const { mode } = useConsole();
  return <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{fill(t.console.prefs.modeNote, { mode: mode === 'live' ? 'Live' : 'Test' })}</p>;
}

export function ProtectionTab() {
  const { t } = useI18n();
  const p = t.console.prefs.protection;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const { data, reload, error, loading } = usePoll<{ protection: Protection }>(tp('/settings/protection'), 0);
  const [f, setF] = useState<{ preset: Preset; threshold: string; holdAbove: string; newDevice: string; autoHours: string; autoAction: 'release' | 'reject'; failMode: 'open' | 'closed' } | null>(null);
  const [saved, setSaved] = useState(false);
  const act = useAction();
  const can = allowed('manage');

  useEffect(() => {
    if (!data) return;
    const x = data.protection;
    setF({
      preset: x.preset,
      threshold: String(x.threshold),
      holdAbove: x.holdAboveCents == null ? '' : String(x.holdAboveCents),
      newDevice: x.holdNewDeviceMinutes == null ? '' : String(x.holdNewDeviceMinutes),
      autoHours: x.autoAfterHours == null ? '' : String(x.autoAfterHours),
      autoAction: x.autoAction ?? 'release',
      failMode: x.failMode,
    });
  }, [data]);
  if (!f) return <LoadState loading={loading} error={error} onRetry={reload} />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    void act.run('save', async () => {
      const custom = f.preset === 'custom';
      await api.put(tp('/settings/protection'), {
        preset: f.preset,
        ...(custom ? { threshold: Number(f.threshold), holdNewDeviceMinutes: num(f.newDevice) } : {}),
        holdAboveCents: num(f.holdAbove),
        autoAfterHours: num(f.autoHours),
        autoAction: num(f.autoHours) ? f.autoAction : null,
        failMode: f.failMode,
      });
      await reload();
      setSaved(true);
    });
  };

  return (
    <Panel title={p.title}>
      <form onSubmit={submit} className="space-y-5">
        <ModeNote />
        <Choice
          name="preset"
          value={f.preset}
          disabled={!can}
          onChange={(preset) => setF({ ...f, preset })}
          options={(['cautious', 'balanced', 'relaxed', 'custom'] as const).map((k) => ({ value: k, title: p.presets[k].title, hint: p.presets[k].hint }))}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={p.threshold} type="number" step="0.01" min={0.5} max={0.99} value={f.threshold} disabled={!can || f.preset !== 'custom'} onChange={(e) => setF({ ...f, threshold: e.target.value })} hint={p.thresholdHint} />
          <Field label={p.newDevice} type="number" min={1} value={f.newDevice} disabled={!can || f.preset !== 'custom'} onChange={(e) => setF({ ...f, newDevice: e.target.value })} hint={p.newDeviceHint} />
          <Field label={p.holdAbove} type="number" min={1} value={f.holdAbove} disabled={!can} onChange={(e) => setF({ ...f, holdAbove: e.target.value })} hint={p.holdAboveHint} />
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-2">
            <Field label={p.auto} type="number" min={1} max={720} value={f.autoHours} disabled={!can} onChange={(e) => setF({ ...f, autoHours: e.target.value })} />
            <Select
              label={p.autoAction}
              value={f.autoAction}
              onChange={(v) => setF({ ...f, autoAction: v as 'release' | 'reject' })}
              options={[
                { value: 'release', label: p.autoRelease },
                { value: 'reject', label: p.autoReject },
              ]}
            />
            <p className="col-span-2 text-[11.5px] text-[var(--ng-admin-text-muted)]">{p.autoHint}</p>
          </div>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-[var(--ng-admin-text-secondary)]">{p.failMode}</legend>
          <Choice
            name="fail"
            value={f.failMode}
            disabled={!can}
            onChange={(failMode) => setF({ ...f, failMode })}
            options={[
              { value: 'open', title: p.failOpen },
              { value: 'closed', title: p.failClosed },
            ]}
          />
          <p className="mt-1 text-[11.5px] text-[var(--ng-admin-text-muted)]">{p.failHint}</p>
        </fieldset>
        <ErrorNote error={act.error} />
        {saved && <Callout tone="ok" live>{p.saved}</Callout>}
        {can && (
          <Btn type="submit" variant="primary" busy={act.busy === 'save'}>
            {p.save}
          </Btn>
        )}
      </form>
    </Panel>
  );
}

interface Entry {
  id: string;
  list: 'allow' | 'block';
  kind: 'customer' | 'email_domain' | 'bin' | 'card_country';
  value: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export function ListsTab() {
  const { t, locale } = useI18n();
  const l = t.console.prefs.lists;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const { data, reload } = usePoll<{ entries: Entry[] }>(tp('/settings/lists'), 0);
  const [f, setF] = useState<{ list: 'allow' | 'block'; kind: Entry['kind']; value: string; note: string }>({ list: 'block', kind: 'email_domain', value: '', note: '' });
  const [error, setError] = useState<string | null>(null);
  const act = useAction();
  const can = allowed('manage');

  const add = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    void act.run('add', async () => {
      try {
        await api.post(tp('/settings/lists'), { ...f, note: f.note.trim() || undefined });
        setF({ ...f, value: '', note: '' });
        await reload();
      } catch (err) {
        const code = err instanceof ConsoleApiError ? err.code : '';
        setError(code === 'list_invalid' ? fill(l.invalid, { kind: l.kinds[f.kind] }) : code === 'list_duplicate' ? l.duplicate : err instanceof Error ? err.message : String(err));
      }
    });
  };

  return (
    <Panel title={l.title}>
      <p className="mb-3 text-xs text-[var(--ng-admin-text-secondary)]">{l.subtitle}</p>
      <ModeNote />
      {can && (
        <form onSubmit={add} className="mt-3 grid items-start gap-2 md:grid-cols-[120px_200px_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Select label={l.list} value={f.list} onChange={(v) => setF({ ...f, list: v as 'allow' | 'block' })} options={[{ value: 'block', label: l.block }, { value: 'allow', label: l.allow }]} />
          <Select label={l.kind} value={f.kind} onChange={(v) => setF({ ...f, kind: v as Entry['kind'] })} options={(['email_domain', 'bin', 'card_country', 'customer'] as const).map((k) => ({ value: k, label: l.kinds[k] }))} />
          <Field label={l.value} required value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} error={error} placeholder={f.kind === 'email_domain' ? 'mailinator.com' : f.kind === 'bin' ? '411111' : f.kind === 'card_country' ? 'VN' : 'user:42'} />
          <Field label={l.note} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <div className="md:pt-5">
            <Btn type="submit" variant="primary" busy={act.busy === 'add'} disabled={!f.value.trim()}>
              {l.add}
            </Btn>
          </div>
        </form>
      )}
      <div className="mt-4">
        <Table head={[l.cols.list, l.cols.kind, l.cols.value, l.cols.note, l.cols.by, l.cols.when, '']} empty={data?.entries.length ? false : l.empty}>
          {(data?.entries ?? []).map((x) => (
            <tr key={x.id}>
              <Td><Pill tone={x.list === 'block' ? 'bad' : 'ok'}>{x.list === 'block' ? l.block : l.allow}</Pill></Td>
              <Td>{l.kinds[x.kind]}</Td>
              <Td mono>{x.value}</Td>
              <Td>{x.note ?? '—'}</Td>
              <Td className="text-[11px]">{x.created_by ?? '—'}</Td>
              <Td mono className="whitespace-nowrap">{fmtTime(x.created_at, locale)}</Td>
              <Td>
                {can && (
                  <Btn variant="danger" busy={act.busy === x.id} onClick={() => act.run(x.id, async () => { await api.del(tp(`/settings/lists/${x.id}`)); await reload(); })}>
                    {l.remove}
                  </Btn>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      </div>
    </Panel>
  );
}

interface Channel {
  id: string;
  kind: 'telegram' | 'email';
  target: string;
  events: string[];
  last_ok_at: string | null;
  last_error: string | null;
}
type Ev = 'session.held' | 'session.auto_decided' | 'anomaly' | 'case.overdue';

export function NotificationsTab() {
  const { t, locale } = useI18n();
  const n = t.console.prefs.notifications;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const { data, reload } = usePoll<{ channels: Channel[]; emailAvailable: boolean; events: Ev[] }>(tp('/settings/notifications'), 0);
  const [kind, setKind] = useState<'telegram' | 'email'>('telegram');
  const [f, setF] = useState({ botToken: '', chatId: '', email: '' });
  const [events, setEvents] = useState<Ev[]>(['session.held', 'session.auto_decided', 'anomaly', 'case.overdue']);
  const [results, setResults] = useState<Record<string, string>>({});
  const act = useAction();
  const can = allowed('manage');

  const [formError, setFormError] = useState<{ token?: string; chat?: string }>({});
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (kind === 'telegram') {
      const errs = {
        token: /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(f.botToken.trim()) ? undefined : n.badToken,
        chat: /^-?\d{3,20}$|^@[A-Za-z0-9_]{5,64}$/.test(f.chatId.trim()) ? undefined : n.badChat,
      };
      setFormError(errs);
      if (errs.token || errs.chat) return;
    }
    void act.run('add', async () => {
      await api.post(tp('/settings/notifications'), kind === 'telegram' ? { kind, botToken: f.botToken, chatId: f.chatId, events } : { kind, email: f.email, events });
      setF({ botToken: '', chatId: '', email: '' });
      await reload();
    });
  };

  return (
    <Panel title={n.title}>
      <p className="mb-3 text-xs text-[var(--ng-admin-text-secondary)]">{n.subtitle}</p>
      {can && (
        <form onSubmit={add} className="space-y-3 border-b border-[var(--ng-admin-border)] pb-4">
          <Choice
            name="channel"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'telegram', title: n.telegram },
              { value: 'email', title: n.email, hint: data && !data.emailAvailable ? n.emailOff : undefined },
            ]}
          />
          {kind === 'telegram' ? (
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={n.botToken} required value={f.botToken} autoComplete="off" spellCheck={false} onChange={(e) => setF({ ...f, botToken: e.target.value })} error={formError.token} />
              <Field label={n.chatId} required value={f.chatId} onChange={(e) => setF({ ...f, chatId: e.target.value })} error={formError.chat} />
            </div>
          ) : (
            <Field label={n.address} type="email" required value={f.email} disabled={data ? !data.emailAvailable : true} onChange={(e) => setF({ ...f, email: e.target.value })} />
          )}
          <fieldset>
            <legend className="mb-1 text-xs font-medium text-[var(--ng-admin-text-secondary)]">{n.events}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {(['session.held', 'session.auto_decided', 'anomaly', 'case.overdue'] as const).map((ev) => (
                <label key={ev} className="inline-flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={events.includes(ev)} onChange={(e) => setEvents(e.target.checked ? [...events, ev] : events.filter((x) => x !== ev))} />
                  {n.eventNames[ev]}
                </label>
              ))}
            </div>
          </fieldset>
          <ErrorNote error={act.error} />
          <Btn type="submit" variant="primary" busy={act.busy === 'add'} disabled={!events.length || (kind === 'email' && !data?.emailAvailable)}>
            {n.add}
          </Btn>
        </form>
      )}
      <ul className="divide-y divide-[var(--ng-admin-border)]">
        {(data?.channels ?? []).map((ch) => (
          <li key={ch.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {ch.kind === 'telegram' ? n.telegram : n.email} · <span className="font-mono-tabular">{ch.target}</span>
              </p>
              <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{ch.events.map((e) => n.eventNames[e as Ev] ?? e).join(' · ')}</p>
              {ch.last_ok_at && <p className="text-[11.5px] text-[var(--ng-allow)]">{fill(n.lastOk, { when: fmtTime(ch.last_ok_at, locale) })}</p>}
              {ch.last_error && <p className="text-[11.5px] text-[var(--ng-deny)]">{fill(n.lastError, { error: ch.last_error })}</p>}
              {results[ch.id] && <p className="text-[11.5px] font-semibold" role="status">{results[ch.id]}</p>}
            </div>
            {can && (
              <div className="flex gap-2">
                <Btn
                  busy={act.busy === `t-${ch.id}`}
                  onClick={() =>
                    act.run(`t-${ch.id}`, async () => {
                      const r = await api.post<{ ok: boolean; error?: string }>(tp(`/settings/notifications/${ch.id}/test`));
                      setResults({ ...results, [ch.id]: r.ok ? n.ok : fill(n.lastError, { error: r.error ?? '' }) });
                      await reload();
                    })
                  }
                >
                  {n.test}
                </Btn>
                <Btn variant="danger" busy={act.busy === ch.id} onClick={() => act.run(ch.id, async () => { await api.del(tp(`/settings/notifications/${ch.id}`)); await reload(); })}>
                  {n.remove}
                </Btn>
              </div>
            )}
          </li>
        ))}
        {data && !data.channels.length && <li className="py-3 text-xs text-[var(--ng-admin-text-muted)]">{n.empty}</li>}
      </ul>
    </Panel>
  );
}

interface Connector {
  id: string;
  provider: 'stripe' | 'paypal';
  token: string;
  events_received: number;
  labels_applied: number;
  last_event_at: string | null;
  last_error: string | null;
  secretSet: boolean;
}

export function ConnectorsTab() {
  const { t, locale } = useI18n();
  const x = t.console.prefs.connectors;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const { data, reload } = usePoll<{ connectors: Connector[] }>(tp('/settings/connectors'), 0);
  const [stripe, setStripe] = useState('');
  const [pp, setPp] = useState({ env: 'sandbox', clientId: '', clientSecret: '', webhookId: '' });
  const act = useAction();
  const can = allowed('manage');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const card = (provider: 'stripe' | 'paypal', title: string, hint: string, form: React.ReactNode, onSave: () => Promise<unknown>) => {
    const c = data?.connectors.find((k) => k.provider === provider);
    return (
      <Panel title={title} aside={c ? <Pill tone={c.last_error || !c.secretSet ? 'warn' : c.events_received ? 'ok' : 'neutral'}>{!c.secretSet ? x.noSecret : (c.last_error ?? (c.events_received ? 'OK' : x.waiting))}</Pill> : undefined}>
        <p className="mb-3 text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{hint}</p>
        {c ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--ng-admin-text-secondary)]">{fill(x.url, { provider: title })}</p>
            <CopyValue value={`${origin}/connectors/${provider}/${c.token}`} />
            <p className="font-mono-tabular text-[11.5px] text-[var(--ng-admin-text-muted)]">
              {fill(x.stats, { events: c.events_received, labels: c.labels_applied, when: c.last_event_at ? fmtTime(c.last_event_at, locale) : '—' })}
            </p>
            {provider === 'stripe' && !c.secretSet && can && (
              <form
                className="space-y-2 border-t border-[var(--ng-admin-border)] pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act.run('stripe-secret', async () => {
                    await api.post(tp('/settings/connectors'), { provider: 'stripe', signingSecret: stripe });
                    setStripe('');
                    await reload();
                  });
                }}
              >
                <p className="text-[11.5px] text-[var(--ng-admin-text-secondary)]">{x.pasteSecret}</p>
                <Field label={x.signingSecret} required type="password" autoComplete="off" value={stripe} onChange={(e) => setStripe(e.target.value)} />
                <Btn type="submit" variant="primary" busy={act.busy === 'stripe-secret'}>{x.saveSecret}</Btn>
              </form>
            )}
            {can && (
              <Btn variant="danger" busy={act.busy === `rm-${provider}`} onClick={() => act.run(`rm-${provider}`, async () => { await api.del(tp(`/settings/connectors/${provider}`)); await reload(); })}>
                {x.remove}
              </Btn>
            )}
          </div>
        ) : can ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void act.run(provider, async () => {
                await onSave();
                await reload();
              });
            }}
          >
            <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.needsUrl}</p>
            {form}
            <Btn type="submit" variant="primary" busy={act.busy === provider}>
              {x.save}
            </Btn>
          </form>
        ) : null}
      </Panel>
    );
  };

  return (
    <div className="space-y-5">
      <p className="text-xs text-[var(--ng-admin-text-secondary)]">{x.subtitle}</p>
      <ModeNote />
      <ErrorNote error={act.error} />
      {card(
        'paypal',
        'PayPal',
        x.paypalHint,
        <div className="grid gap-3 md:grid-cols-2">
          <Select label={x.env} value={pp.env} onChange={(env) => setPp({ ...pp, env })} options={[{ value: 'sandbox', label: x.sandbox }, { value: 'live', label: x.live }]} />
          <Field label={x.webhookId} required value={pp.webhookId} onChange={(e) => setPp({ ...pp, webhookId: e.target.value })} />
          <Field label={x.clientId} required value={pp.clientId} autoComplete="off" onChange={(e) => setPp({ ...pp, clientId: e.target.value })} />
          <Field label={x.clientSecret} required type="password" autoComplete="off" value={pp.clientSecret} onChange={(e) => setPp({ ...pp, clientSecret: e.target.value })} />
        </div>,
        () => api.post(tp('/settings/connectors'), { provider: 'paypal', ...pp }),
      )}
      {card(
        'stripe',
        'Stripe',
        x.stripeHint,
        <Field label={`${x.signingSecret} — ${x.later}`} type="password" autoComplete="off" value={stripe} onChange={(e) => setStripe(e.target.value)} />,
        () => api.post(tp('/settings/connectors'), { provider: 'stripe', ...(stripe.trim() ? { signingSecret: stripe.trim() } : {}) }),
      )}
      <p className="font-mono-tabular text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.attach}</p>
    </div>
  );
}

interface AiSettings {
  mode: 'noosai' | 'platform' | 'own';
  baseUrl: string | null;
  keySet: boolean;
  keyHint: string | null;
  model: string | null;
  dailyCap: number;
  lastOkAt: string | null;
  lastError: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
  platformAvailable: boolean;
  platformModel: string | null;
}
interface AiCheck {
  ok: boolean;
  model?: string;
  latencyMs?: number;
  error?: string;
}

/** Which Claude, if any, writes the explanations reviewers read. */
export function AiTab() {
  const { t, locale } = useI18n();
  const x = t.console.prefs.ai;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const { data, reload, error, loading } = usePoll<{ ai: AiSettings; usedToday: number }>(tp('/settings/ai'), 0);
  const [f, setF] = useState<{ mode: AiSettings['mode']; baseUrl: string; apiKey: string; model: string; dailyCap: string } | null>(null);
  const [models, setModels] = useState<Array<{ id: string; name: string }>>([]);
  const [note, setNote] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [quota, setQuota] = useState<{ supported: boolean; tokensTotal?: number | null; tokensRemaining?: number | null; expiresAt?: string | null; error?: string } | null>(null);
  const act = useAction();
  const can = allowed('manage');

  useEffect(() => {
    if (!data) return;
    const a = data.ai;
    setF({ mode: a.mode, baseUrl: a.baseUrl ?? 'https://api.anthropic.com', apiKey: '', model: a.model ?? 'claude-opus-5-5', dailyCap: String(a.dailyCap) });
  }, [data]);
  if (!f || !data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const a = data.ai;
  const own = f.mode === 'own';
  const thirdParty = own && !/^https:\/\/api\.anthropic\.com\/?$/.test(f.baseUrl.trim());

  const save = (e: FormEvent) => {
    e.preventDefault();
    setNote(null);
    void act.run('save', async () => {
      const r = await api.put<{ check: AiCheck | null }>(tp('/settings/ai'), {
        mode: f.mode,
        dailyCap: Number(f.dailyCap) || a.dailyCap,
        ...(own ? { baseUrl: f.baseUrl.trim(), model: f.model.trim(), ...(f.apiKey.trim() ? { apiKey: f.apiKey.trim() } : {}) } : {}),
      });
      await reload();
      setNote({ tone: 'ok', text: r.check ? fill(x.saved, { model: r.check.model ?? '', ms: r.check.latencyMs ?? 0 }) : x.savedNoosai });
    });
  };
  const loadModels = () =>
    act.run('models', async () => {
      const r = await api.post<{ models: Array<{ id: string; name: string }> }>(tp('/settings/ai/models'), {
        mode: 'own',
        baseUrl: f.baseUrl.trim(),
        ...(f.apiKey.trim() ? { apiKey: f.apiKey.trim() } : {}),
      });
      setModels(r.models);
      setNote({ tone: 'ok', text: fill(x.modelsFound, { n: r.models.length }) });
    });
  const test = () =>
    act.run('test', async () => {
      const r = await api.post<AiCheck>(tp('/settings/ai/test'));
      await reload();
      setNote(r.ok ? { tone: 'ok', text: fill(x.testOk, { model: r.model ?? '', ms: r.latencyMs ?? 0 }) } : { tone: 'warn', text: fill(x.lastError, { error: r.error ?? '' }) });
    });

  const statusPill =
    a.mode === 'noosai' ? <Pill tone="neutral">{x.modes.noosai.title}</Pill> : a.lastError ? <Pill tone="warn">{x.status}: !</Pill> : <Pill tone={a.lastOkAt ? 'ok' : 'neutral'}>{a.mode === 'own' ? x.modes.own.title : x.modes.platform.title}</Pill>;

  return (
    <div className="space-y-5">
      <Panel title={x.title} aside={statusPill}>
        <form onSubmit={save} className="space-y-5">
          <p className="text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{x.subtitle}</p>
          <Choice
            name="ai-mode"
            value={f.mode}
            disabled={!can}
            onChange={(mode) => {
              setNote(null);
              setF({ ...f, mode });
            }}
            options={[
              { value: 'noosai', title: x.modes.noosai.title, hint: x.modes.noosai.hint },
              ...(a.platformAvailable ? [{ value: 'platform' as const, title: x.modes.platform.title, hint: `${x.modes.platform.hint}${a.platformModel ? ` (${a.platformModel})` : ''}` }] : []),
              { value: 'own', title: x.modes.own.title, hint: x.modes.own.hint },
            ]}
          />
          {own && (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={x.baseUrl} type="url" required value={f.baseUrl} disabled={!can} spellCheck={false} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} hint={x.baseUrlHint} />
              <Field
                label={x.apiKey}
                type="password"
                autoComplete="off"
                spellCheck={false}
                required={!a.keySet}
                value={f.apiKey}
                disabled={!can}
                placeholder={a.keySet && a.keyHint ? a.keyHint : 'sk-…'}
                onChange={(e) => setF({ ...f, apiKey: e.target.value })}
                hint={a.keySet && a.keyHint ? fill(x.apiKeyKept, { hint: a.keyHint }) : x.apiKeyHint}
              />
              <div>
                <Field label={x.model} required list="ai-models" value={f.model} disabled={!can} spellCheck={false} onChange={(e) => setF({ ...f, model: e.target.value })} hint={x.modelHint} />
                <datalist id="ai-models">
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </datalist>
                {can && (
                  <Btn className="mt-2" busy={act.busy === 'models'} disabled={!f.baseUrl.trim() || (!a.keySet && !f.apiKey.trim())} onClick={() => void loadModels()}>
                    {x.loadModels}
                  </Btn>
                )}
              </div>
              <Field label={x.dailyCap} type="number" min={1} max={5000} value={f.dailyCap} disabled={!can} onChange={(e) => setF({ ...f, dailyCap: e.target.value })} hint={x.dailyCapHint} />
            </div>
          )}
          {f.mode !== 'noosai' && (
            <div className="border border-[var(--ng-admin-border)] p-3">
              <p className="text-xs font-semibold">{x.sentTitle}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ng-admin-text-secondary)]">{x.sent}</p>
              {thirdParty && <p className="mt-2 text-[11.5px] font-medium text-[var(--ng-review)]">{x.thirdParty}</p>}
            </div>
          )}
          <ErrorNote error={act.error} />
          {note && (
            <Callout tone={note.tone} live>
              {note.text}
            </Callout>
          )}
          {can && (
            <div className="flex flex-wrap items-center gap-2">
              <Btn type="submit" variant="primary" busy={act.busy === 'save'}>
                {x.save}
              </Btn>
              {a.mode !== 'noosai' && (
                <Btn busy={act.busy === 'test'} onClick={() => void test()}>
                  {x.test}
                </Btn>
              )}
              {a.keySet && (
                <Btn
                  variant="danger"
                  busy={act.busy === 'rm'}
                  onClick={() => {
                    if (!window.confirm(x.removeConfirm)) return;
                    void act.run('rm', async () => {
                      await api.del(tp('/settings/ai'));
                      setModels([]);
                      setNote(null);
                      await reload();
                    });
                  }}
                >
                  {x.remove}
                </Btn>
              )}
              {f.mode !== 'noosai' && <span className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.saveHint}</span>}
            </div>
          )}
        </form>
      </Panel>
      {a.mode !== 'noosai' && (
        <Panel title={x.status}>
          <ul className="space-y-1 font-mono-tabular text-[12px]">
            <li>{fill(x.usage, { used: data.usedToday, cap: a.dailyCap })}</li>
            {a.mode === 'own' && <li className="text-[var(--ng-admin-text-secondary)]">{a.baseUrl} · {a.model}</li>}
            {a.lastOkAt && <li className="text-[var(--ng-allow)]">{fill(x.lastOk, { when: fmtTime(a.lastOkAt, locale) })}</li>}
            {a.lastError && <li className="text-[var(--ng-deny)]">{fill(x.lastError, { error: a.lastError })}</li>}
            {quota &&
              (quota.error ? (
                <li className="text-[var(--ng-deny)]">{quota.error}</li>
              ) : !quota.supported ? (
                <li className="text-[var(--ng-admin-text-muted)]">{x.quotaUnsupported}</li>
              ) : (
                <li>
                  {fill(x.quotaLeft, { left: (quota.tokensRemaining ?? 0).toLocaleString(), total: (quota.tokensTotal ?? 0).toLocaleString() })}
                  {quota.expiresAt ? ` · ${fill(x.quotaExpires, { when: fmtTime(quota.expiresAt, locale) })}` : ''}
                </li>
              ))}
          </ul>
          {a.mode === 'own' && can && (
            <Btn
              className="mt-3"
              busy={act.busy === 'quota'}
              onClick={() =>
                void act.run('quota', async () => {
                  setQuota((await api.post<{ quota: typeof quota }>(tp('/settings/ai/quota'))).quota);
                })
              }
            >
              {x.checkQuota}
            </Btn>
          )}
          <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.where}</p>
        </Panel>
      )}
    </div>
  );
}

/** Business profile: logo and the details shown to the team and on receipts. */
export function BusinessTab() {
  const { t } = useI18n();
  const b = t.console.bizProfile;
  const { tenant, tenantId, refreshTenants, allowed } = useConsole();
  const act = useAction();
  const can = allowed('manage');
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState<Record<string, string> | null>(null);
  const [saved, setSaved] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  useEffect(() => {
    if (!tenant) return;
    setF({
      name: tenant.name ?? '',
      legalName: tenant.legal_name ?? '',
      taxId: tenant.tax_id ?? '',
      accountType: tenant.account_type ?? 'BUSINESS',
      industry: tenant.industry ?? '',
      website: tenant.website ?? '',
      country: tenant.country ?? 'VN',
      phone: tenant.phone ?? '',
      supportEmail: tenant.support_email ?? '',
      address: tenant.address ?? '',
    });
  }, [tenant]);
  if (!tenant || !f) return null;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    try {
      const image = await prepareImage(file, { max: 512 });
      await act.run('logo', async () => {
        await api.put(`/tenants/${tenantId}/logo`, { image });
        await refreshTenants();
      });
    } catch (err) {
      setLogoError(err instanceof ConsoleApiError ? err.message : b.logoBad);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    void act.run('save', async () => {
      const blank = (v: string) => (v.trim() ? v.trim() : null);
      await api.patch(`/tenants/${tenantId}`, {
        name: f.name.trim(),
        legalName: blank(f.legalName),
        taxId: blank(f.taxId),
        accountType: f.accountType,
        industry: blank(f.industry),
        website: blank(f.website),
        country: f.country.trim().toUpperCase() || 'VN',
        phone: blank(f.phone),
        supportEmail: blank(f.supportEmail) ?? '',
        address: blank(f.address),
      });
      await refreshTenants();
      setSaved(true);
    });
  };

  return (
    <div className="space-y-5">
      <Panel title={b.logoTitle}>
        <div className="flex flex-wrap items-center gap-4">
          {tenant.logo_url ? (
            <img src={tenant.logo_url} alt={b.logoAlt} className="h-20 w-20 border border-[var(--ng-admin-border)] bg-white object-contain p-1" />
          ) : (
            <span aria-hidden="true" className="inline-flex h-20 w-20 items-center justify-center border border-dashed border-[var(--ng-admin-text-muted)] font-display text-2xl font-bold text-[var(--ng-admin-text-muted)]">
              {tenant.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="space-y-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void pickLogo(e.target.files?.[0])} />
            {can && (
              <div className="flex flex-wrap gap-2">
                <Btn variant="primary" busy={act.busy === 'logo'} onClick={() => fileRef.current?.click()}>
                  {tenant.logo_url ? b.changeLogo : b.addLogo}
                </Btn>
                {tenant.logo_url && (
                  <Btn variant="danger" busy={act.busy === 'rmlogo'} onClick={() => void act.run('rmlogo', async () => { await api.del(`/tenants/${tenantId}/logo`); await refreshTenants(); })}>
                    {b.removeLogo}
                  </Btn>
                )}
              </div>
            )}
            <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{b.logoHint}</p>
            {logoError && <p className="text-[11.5px] font-medium text-[var(--ng-deny)]">{logoError}</p>}
          </div>
        </div>
      </Panel>
      <Panel title={b.title}>
        <form onSubmit={save} className="space-y-4">
          <p className="text-xs text-[var(--ng-admin-text-secondary)]">{b.subtitle}</p>
          <Choice
            name="account-type"
            value={f.accountType as 'BUSINESS' | 'INDIVIDUAL'}
            disabled={!can}
            onChange={(v) => setF({ ...f, accountType: v })}
            options={[
              { value: 'INDIVIDUAL', title: t.console.signup.kinds.INDIVIDUAL.title, hint: t.console.signup.kinds.INDIVIDUAL.hint },
              { value: 'BUSINESS', title: t.console.signup.kinds.BUSINESS.title, hint: t.console.signup.kinds.BUSINESS.hint },
            ]}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={b.name} required minLength={2} value={f.name} disabled={!can} onChange={set('name')} />
            <Field label={b.legalName} value={f.legalName} disabled={!can} onChange={set('legalName')} hint={b.legalHint} />
            <Field label={b.taxId} value={f.taxId} disabled={!can} onChange={set('taxId')} />
            <Field label={b.industry} value={f.industry} disabled={!can} onChange={set('industry')} />
            <Field label={b.website} value={f.website} disabled={!can} placeholder="https://shop.example.vn" onChange={set('website')} />
            <Field label={b.country} value={f.country} maxLength={2} disabled={!can} onChange={set('country')} hint={b.countryHint} />
            <Field label={b.phone} type="tel" value={f.phone} disabled={!can} onChange={set('phone')} />
            <Field label={b.supportEmail} type="email" value={f.supportEmail} disabled={!can} onChange={set('supportEmail')} hint={b.supportHint} />
          </div>
          <Field label={b.address} value={f.address} disabled={!can} onChange={set('address')} />
          <ErrorNote error={act.error} />
          {saved && <Callout tone="ok" live>{b.saved}</Callout>}
          {can && (
            <Btn type="submit" variant="primary" busy={act.busy === 'save'} disabled={f.name.trim().length < 2}>
              {b.save}
            </Btn>
          )}
        </form>
      </Panel>
    </div>
  );
}
