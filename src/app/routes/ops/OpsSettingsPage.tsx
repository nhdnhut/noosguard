import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle, DownloadSimple, Plus, Star, Trash } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, useAction } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Admin site → Platform settings: switches that apply to every business, the
   AI providers NoosGuard offers (import the server's key, add, test, change,
   choose the default), and how AI is used across businesses. */

type Settings = {
  signupsOpen: boolean;
  signupEmailCode: boolean;
  platformAiForBusinesses: boolean;
  defaultAiDailyCap: number;
  businessAssistant: boolean;
  staffAssistant: boolean;
  staffAssistantDailyCap: number;
  maxBusinessesPerOwner: number;
  dashboardNotice: string;
  devQuickstartMail: boolean;
};
interface Provider {
  id: string;
  name: string;
  base_url: string;
  key_hint: string;
  model: string;
  is_default: boolean;
  enabled: boolean;
  source: 'manual' | 'env';
  last_ok_at: string | null;
  last_error: string | null;
  created_by: string | null;
  updated_at: string;
}
interface Providers {
  providers: Provider[];
  env: { available: boolean; baseUrl?: string; model?: string; keyHint?: string; imported?: boolean };
  active: 'provider' | 'env' | 'none';
  canEdit: boolean;
}
interface Usage {
  days: number;
  modes: Record<string, number>;
  tenants: Array<{ id: string; name: string; mode: string; model: string | null; explanations: number; questions: number; tokens: number; errors: number; last_error: string | null }>;
  staff: { questions: number; tokens: number };
}

const BOOL_KEYS = ['signupsOpen', 'signupEmailCode', 'platformAiForBusinesses', 'businessAssistant', 'staffAssistant', 'devQuickstartMail'] as const;
const NUM_KEYS = ['defaultAiDailyCap', 'staffAssistantDailyCap', 'maxBusinessesPerOwner'] as const;

function SettingsPanel() {
  const { t } = useI18n();
  const x = t.platform.settings;
  const { data, reload, error, loading } = usePoll<{ settings: Settings; canEdit: boolean; changed: Record<string, { by: string | null; at: string }> }>('/ops/settings', 0);
  const [f, setF] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  const act = useAction();
  useEffect(() => {
    if (data) setF(data.settings);
  }, [data]);
  if (!data || !f) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const can = data.canEdit;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    void act.run('save', async () => {
      await api.patch('/ops/settings', f);
      await reload();
      setSaved(true);
    });
  };
  return (
    <Panel title={x.title}>
      <form onSubmit={submit} className="space-y-5">
        {!can && <Callout tone="info">{x.readOnly}</Callout>}
        <div className="grid gap-2 md:grid-cols-2">
          {BOOL_KEYS.map((k) => (
            <label key={k} className={`flex cursor-pointer items-start gap-3 border p-3 ${f[k] ? 'border-[var(--ng-accent)] bg-[var(--ng-accent)]/5' : 'border-[var(--ng-admin-border)]'} ${can ? '' : 'pointer-events-none opacity-70'}`}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--ng-accent)]" checked={f[k]} disabled={!can} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
              <span>
                <span className="block text-sm font-semibold">{x.fields[k].title}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--ng-admin-text-muted)]">{x.fields[k].hint}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {NUM_KEYS.map((k) => (
            <Field key={k} label={x.fields[k].title} type="number" min={1} value={String(f[k])} disabled={!can} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} hint={x.fields[k].hint} />
          ))}
        </div>
        <Field label={x.fields.dashboardNotice.title} maxLength={300} value={f.dashboardNotice} disabled={!can} onChange={(e) => setF({ ...f, dashboardNotice: e.target.value })} hint={x.fields.dashboardNotice.hint} />
        <ErrorNote error={act.error} />
        {saved && <Callout tone="ok" live>{x.saved}</Callout>}
        {can && (
          <Btn type="submit" variant="primary" busy={act.busy === 'save'}>
            {x.save}
          </Btn>
        )}
      </form>
    </Panel>
  );
}

function ProvidersPanel() {
  const { t, locale } = useI18n();
  const x = t.platform.ai;
  const { data, reload, error, loading } = usePoll<Providers>('/ops/ai/providers', 0);
  const act = useAction();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', baseUrl: 'https://api.anthropic.com', apiKey: '', model: 'claude-opus-5-5', makeDefault: false });
  const [models, setModels] = useState<Array<{ id: string; name: string }>>([]);
  const [note, setNote] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string; model: string; apiKey: string } | null>(null);
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const can = data.canEdit;
  const activeText = data.active === 'provider' ? x.activeProvider : data.active === 'env' ? x.activeEnv : x.activeNone;

  return (
    <Panel title={x.title} aside={<Pill tone={data.active === 'none' ? 'warn' : 'ok'}>{activeText}</Pill>}>
      <p className="mb-3 max-w-3xl text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{x.subtitle}</p>
      <ErrorNote error={act.error} />
      {note && (
        <Callout tone={note.tone} live className="mb-3">
          {note.text}
        </Callout>
      )}

      {data.env.available && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-dashed border-[var(--ng-admin-text-muted)] p-3">
          <div className="min-w-0 text-[12.5px]">
            <p className="font-semibold">{x.envTitle}</p>
            <p className="font-mono-tabular text-[11.5px] text-[var(--ng-admin-text-muted)]">
              {data.env.baseUrl} · {data.env.model} · {data.env.keyHint}
            </p>
          </div>
          {data.env.imported ? (
            <Pill tone="ok">{x.imported}</Pill>
          ) : (
            can && (
              <Btn
                variant="primary"
                busy={act.busy === 'import'}
                onClick={() =>
                  void act.run('import', async () => {
                    const r = await api.post<{ check?: { model: string; latencyMs: number } }>('/ops/ai/providers/import-env');
                    setNote({ tone: 'ok', text: r.check ? fill(x.testOk, { model: r.check.model, ms: r.check.latencyMs }) : x.imported });
                    await reload();
                  })
                }
              >
                <DownloadSimple size={14} aria-hidden="true" /> {x.importEnv}
              </Btn>
            )
          )}
        </div>
      )}

      <Table head={[x.cols.name, x.cols.address, x.cols.model, x.cols.key, x.cols.status, '']} empty={data.providers.length ? false : x.empty}>
        {data.providers.map((p) => (
          <tr key={p.id}>
            <Td>
              <span className="font-semibold">{p.name}</span>
              <span className="block text-[11px] text-[var(--ng-admin-text-muted)]">{p.source === 'env' ? x.fromEnv : x.manual}</span>
              {p.is_default && <Pill tone="info">{x.default}</Pill>}
            </Td>
            <Td mono className="text-[11.5px]">{p.base_url}</Td>
            <Td mono className="text-[11.5px]">{p.model}</Td>
            <Td mono className="text-[11.5px]">{p.key_hint}</Td>
            <Td className="text-[11.5px]">
              {!p.enabled ? <Pill tone="neutral">{x.off}</Pill> : p.last_error ? <span className="text-[var(--ng-deny)]">{p.last_error}</span> : p.last_ok_at ? <span className="text-[var(--ng-allow)]">{fill(x.okAt, { when: fmtTime(p.last_ok_at, locale) })}</span> : '—'}
            </Td>
            <Td>
              {can && (
                <div className="flex flex-wrap gap-1.5">
                  <Btn
                    busy={act.busy === `t-${p.id}`}
                    onClick={() =>
                      void act.run(`t-${p.id}`, async () => {
                        const r = await api.post<{ ok: boolean; model?: string; latencyMs?: number; error?: string }>(`/ops/ai/providers/${p.id}/test`);
                        setNote(r.ok ? { tone: 'ok', text: fill(x.testOk, { model: r.model ?? '', ms: r.latencyMs ?? 0 }) } : { tone: 'warn', text: r.error ?? '' });
                        await reload();
                      })
                    }
                  >
                    {x.test}
                  </Btn>
                  {!p.is_default && p.enabled && (
                    <Btn busy={act.busy === `d-${p.id}`} title={x.makeDefaultHint} onClick={() => void act.run(`d-${p.id}`, async () => { await api.post(`/ops/ai/providers/${p.id}/default`); await reload(); })}>
                      <Star size={13} aria-hidden="true" /> {x.makeDefault}
                    </Btn>
                  )}
                  <Btn onClick={() => setEditing({ id: p.id, name: p.name, model: p.model, apiKey: '' })}>{x.edit}</Btn>
                  {!p.is_default && (
                    <Btn busy={act.busy === `e-${p.id}`} onClick={() => void act.run(`e-${p.id}`, async () => { await api.patch(`/ops/ai/providers/${p.id}`, { enabled: !p.enabled }); await reload(); })}>
                      {p.enabled ? x.turnOff : x.turnOn}
                    </Btn>
                  )}
                  {!p.is_default && (
                    <Btn
                      variant="danger"
                      busy={act.busy === `r-${p.id}`}
                      onClick={() => {
                        if (!window.confirm(fill(x.removeConfirm, { name: p.name }))) return;
                        void act.run(`r-${p.id}`, async () => {
                          await api.del(`/ops/ai/providers/${p.id}`);
                          await reload();
                        });
                      }}
                    >
                      <Trash size={13} aria-hidden="true" />
                    </Btn>
                  )}
                </div>
              )}
            </Td>
          </tr>
        ))}
      </Table>

      {editing && (
        <form
          className="mt-4 grid gap-3 border border-[var(--ng-admin-border)] p-3 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void act.run('edit', async () => {
              await api.patch(`/ops/ai/providers/${editing.id}`, { name: editing.name, model: editing.model, ...(editing.apiKey.trim() ? { apiKey: editing.apiKey.trim() } : {}) });
              setEditing(null);
              setNote({ tone: 'ok', text: x.saved });
              await reload();
            });
          }}
        >
          <Field label={x.name} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          <Field label={x.model} value={editing.model} spellCheck={false} onChange={(e) => setEditing({ ...editing, model: e.target.value })} />
          <Field label={x.newKey} type="password" autoComplete="off" value={editing.apiKey} placeholder={x.keepKey} onChange={(e) => setEditing({ ...editing, apiKey: e.target.value })} />
          <div className="flex gap-2">
            <Btn type="submit" variant="primary" busy={act.busy === 'edit'}>
              {x.saveTest}
            </Btn>
            <Btn onClick={() => setEditing(null)}>{x.cancel}</Btn>
          </div>
        </form>
      )}

      {can &&
        (adding ? (
          <form
            className="mt-4 space-y-3 border border-[var(--ng-admin-text)] p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void act.run('add', async () => {
                const r = await api.post<{ check: { model: string; latencyMs: number } }>('/ops/ai/providers', form);
                setNote({ tone: 'ok', text: fill(x.testOk, { model: r.check.model, ms: r.check.latencyMs }) });
                setAdding(false);
                setForm({ ...form, name: '', apiKey: '' });
                await reload();
              });
            }}
          >
            <p className="text-sm font-semibold">{x.addTitle}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={x.name} required placeholder="Claude · Anthropic" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Field label={x.address} required type="url" spellCheck={false} value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} hint={x.addressHint} />
              <Field label={x.key} required type="password" autoComplete="off" spellCheck={false} value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} hint={x.keyHint} />
              <div>
                <Field label={x.model} required list="ops-ai-models" spellCheck={false} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
                <datalist id="ops-ai-models">
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </datalist>
                <Btn
                  className="mt-2"
                  busy={act.busy === 'models'}
                  disabled={!form.apiKey.trim() || !form.baseUrl.trim()}
                  onClick={() =>
                    void act.run('models', async () => {
                      const r = await api.post<{ models: Array<{ id: string; name: string }> }>('/ops/ai/models', { baseUrl: form.baseUrl, apiKey: form.apiKey });
                      setModels(r.models);
                      setNote({ tone: 'ok', text: fill(x.modelsFound, { n: r.models.length }) });
                    })
                  }
                >
                  {x.loadModels}
                </Btn>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[var(--ng-accent)]" checked={form.makeDefault} onChange={(e) => setForm({ ...form, makeDefault: e.target.checked })} />
              {x.makeDefaultHint}
            </label>
            <div className="flex gap-2">
              <Btn type="submit" variant="primary" busy={act.busy === 'add'}>
                <CheckCircle size={14} aria-hidden="true" /> {x.saveTest}
              </Btn>
              <Btn onClick={() => setAdding(false)}>{x.cancel}</Btn>
            </div>
          </form>
        ) : (
          <Btn className="mt-4" onClick={() => setAdding(true)}>
            <Plus size={14} aria-hidden="true" /> {x.add}
          </Btn>
        ))}
      <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.footer}</p>
    </Panel>
  );
}

function UsagePanel() {
  const { t } = useI18n();
  const x = t.platform.aiUsage;
  const [days, setDays] = useState(7);
  const { data } = usePoll<Usage>(`/ops/ai/usage?days=${days}`, 60_000);
  return (
    <Panel
      title={x.title}
      aside={
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-8 border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2 text-xs" aria-label={x.window}>
          {[1, 7, 30].map((d) => (
            <option key={d} value={d}>
              {fill(x.days, { n: d })}
            </option>
          ))}
        </select>
      }
    >
      {data && (
        <>
          <div className="mb-4 grid gap-2 sm:grid-cols-4">
            {(['noosai', 'platform', 'own'] as const).map((m) => (
              <div key={m} className="border border-[var(--ng-admin-border)] p-3">
                <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{x.modes[m]}</p>
                <p className="font-mono-tabular text-2xl font-bold">{data.modes[m] ?? 0}</p>
              </div>
            ))}
            <div className="border border-[var(--ng-admin-border)] p-3">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{x.staff}</p>
              <p className="font-mono-tabular text-2xl font-bold">{data.staff.questions}</p>
              <p className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fill(x.tokens, { n: data.staff.tokens.toLocaleString() })}</p>
            </div>
          </div>
          <Table head={[x.cols.business, x.cols.mode, x.cols.explanations, x.cols.questions, x.cols.tokens, x.cols.errors]} empty={data.tenants.length ? false : x.empty}>
            {data.tenants
              .filter((r) => r.mode !== 'noosai' || r.questions || r.explanations)
              .map((r) => (
                <tr key={r.id}>
                  <Td>{r.name}</Td>
                  <Td>
                    <Pill tone={r.mode === 'noosai' ? 'neutral' : 'ai'}>{x.modes[r.mode as 'noosai'] ?? r.mode}</Pill>
                    {r.model && <span className="ml-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{r.model}</span>}
                  </Td>
                  <Td mono>{r.explanations}</Td>
                  <Td mono>{r.questions}</Td>
                  <Td mono>{r.tokens.toLocaleString()}</Td>
                  <Td mono className={r.errors ? 'text-[var(--ng-deny)]' : ''}>{r.errors}</Td>
                </tr>
              ))}
          </Table>
        </>
      )}
    </Panel>
  );
}

export default function OpsSettingsPage() {
  const { t } = useI18n();
  const x = t.platform.settings;
  useDocumentMeta({ title: `${x.pageTitle} | NoosGuard`, description: x.pageSubtitle, canonicalPath: '/ops/settings' });
  return (
    <div className="space-y-5">
      <PageHeader title={x.pageTitle} subtitle={x.pageSubtitle} />
      <SettingsPanel />
      <ProvidersPanel />
      <UsagePanel />
    </div>
  );
}
