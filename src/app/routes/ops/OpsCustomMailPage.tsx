import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Emails the team writes and sends to one customer at a time: pick or write a
   template with {{name}}/{{company}} placeholders, choose the person, see the
   exact email they will get, send. Admins write and send; other staff read. */

type MailTone = 'info' | 'ok' | 'warn' | 'danger';
type Status = 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'DISABLED';
interface Template {
  id: string;
  name: string;
  locale: 'vi' | 'en';
  tone: MailTone;
  subject: string;
  heading: string;
  body: string;
  cta_label: string | null;
  cta_url: string | null;
  updated_at: string;
  updated_by_email: string | null;
  sent: number;
  last_sent_at: string | null;
}
interface LogRow {
  id: number;
  to_email: string;
  subject: string;
  status: Status;
  error: string | null;
  created_at: string;
  template: string | null;
  triggered_by_email: string | null;
}
interface Data {
  templates: Template[];
  log: LogRow[];
  placeholders: string[];
  status: { configured: boolean };
}
interface Recipient {
  email: string;
  name: string;
  company: string;
  source: 'account' | 'inquiry';
}
interface Draft {
  name: string;
  locale: 'vi' | 'en';
  tone: MailTone;
  subject: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
}

const EMPTY: Draft = { name: '', locale: 'vi', tone: 'info', subject: '', heading: '', body: '', ctaLabel: '', ctaUrl: '' };
const STATUS_TONE: Record<Status, Tone> = { SENT: 'ok', FAILED: 'bad', NOT_CONFIGURED: 'warn', DISABLED: 'neutral' };
const toDraft = (t: Template): Draft => ({ name: t.name, locale: t.locale, tone: t.tone, subject: t.subject, heading: t.heading, body: t.body, ctaLabel: t.cta_label ?? '', ctaUrl: t.cta_url ?? '' });
const same = (a: Draft, b: Draft) => (Object.keys(a) as Array<keyof Draft>).every((k) => a[k] === b[k]);

const inputCls =
  'mt-1 w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-2 text-sm text-[var(--ng-admin-text)] outline-none hover:border-[var(--ng-admin-text-muted)] focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)]';

export default function OpsCustomMailPage() {
  const { t, locale } = useI18n();
  const x = t.platform.customMail;
  const { user } = useConsole();
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const [params] = useSearchParams();
  const { data, error, loading, reload } = usePoll<Data>('/ops/mail/custom', 30_000);
  const act = useAction();
  useDocumentMeta({ title: `${x.title} | ${t.platform.title}`, description: x.subtitle, canonicalPath: ROUTES.opsMailCustom });

  const [selected, setSelected] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [to, setTo] = useState(params.get('to') ?? '');
  const [rName, setRName] = useState('');
  const [rCompany, setRCompany] = useState('');
  const [suggest, setSuggest] = useState<Recipient[]>([]);
  const [preview, setPreview] = useState<{ subject: string; html: string; unknown: string[] } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [width, setWidth] = useState<'desktop' | 'mobile'>('desktop');
  const [notice, setNotice] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const current = data?.templates.find((tp) => tp.id === selected) ?? null;
  const dirty = selected === 'new' ? !same(draft, EMPTY) : current ? !same(draft, toDraft(current)) : false;
  const ready = draft.subject.trim() && draft.heading.trim() && draft.body.trim();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim());

  // Open the first template once the list arrives.
  useEffect(() => {
    if (data && selected === null && data.templates[0]) {
      setSelected(data.templates[0].id);
      setDraft(toDraft(data.templates[0]));
    }
  }, [data, selected]);

  // Live preview of the draft for the chosen person (or example values).
  useEffect(() => {
    if (!ready) {
      setPreview(null);
      return;
    }
    let live = true;
    const h = window.setTimeout(() => {
      api
        .post<{ subject: string; html: string; unknown: string[] }>('/ops/mail/custom/render', {
          ...draft,
          name: draft.name || 'draft',
          ctaLabel: draft.ctaLabel || null,
          ctaUrl: draft.ctaUrl || null,
          to: validEmail ? to.trim() : null,
          recipientName: rName || null,
          company: rCompany || null,
        })
        .then((r) => {
          if (!live) return;
          setPreview(r);
          setPreviewError(null);
        })
        .catch((e) => live && setPreviewError(e instanceof Error ? e.message : String(e)));
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(h);
    };
  }, [draft, to, rName, rCompany, ready, validEmail]);

  // Suggestions while typing the address.
  useEffect(() => {
    const q = to.trim();
    if (q.length < 2 || validEmail) {
      setSuggest([]);
      return;
    }
    let live = true;
    const h = window.setTimeout(() => {
      api
        .get<{ recipients: Recipient[] }>(`/ops/mail/custom/recipients?q=${encodeURIComponent(q)}`)
        .then((r) => live && setSuggest(r.recipients))
        .catch(() => live && setSuggest([]));
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(h);
    };
  }, [to, validEmail]);

  const open = (id: string | 'new') => {
    if (dirty && !window.confirm(x.discard)) return;
    setNotice(null);
    setSelected(id);
    const tp = data?.templates.find((tt) => tt.id === id);
    setDraft(tp ? toDraft(tp) : { ...EMPTY, locale: locale === 'en' ? 'en' : 'vi' });
  };
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const insert = (ph: string) => {
    const el = bodyRef.current;
    const token = `{{${ph}}}`;
    if (!el) return set('body', draft.body + token);
    const s = el.selectionStart ?? draft.body.length;
    const e = el.selectionEnd ?? s;
    set('body', draft.body.slice(0, s) + token + draft.body.slice(e));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + token.length, s + token.length);
    });
  };
  const payload = () => ({ ...draft, ctaLabel: draft.ctaLabel || null, ctaUrl: draft.ctaUrl || null });

  const save = () =>
    act.run('save', async () => {
      if (selected === 'new') {
        const r = await api.post<{ id: string }>('/ops/mail/custom', payload());
        setSelected(r.id);
      } else if (selected) {
        await api.patch(`/ops/mail/custom/${selected}`, payload());
      }
      setNotice(fill(x.saved, { name: draft.name }));
      reload();
    });
  const remove = () => {
    if (!current || !window.confirm(fill(x.confirmDelete, { name: current.name }))) return;
    void act.run('delete', async () => {
      await api.del(`/ops/mail/custom/${current.id}`);
      setSelected(null);
      setNotice(fill(x.deleted, { name: current.name }));
      reload();
    });
  };
  const send = () => {
    if (!current || !window.confirm(fill(x.confirmSend, { name: current.name, to: to.trim() }))) return;
    void act.run('send', async () => {
      setNotice(null);
      try {
        const r = await api.post<{ to: string; subject: string }>(`/ops/mail/custom/${current.id}/send`, { to: to.trim(), name: rName || null, company: rCompany || null });
        setNotice(fill(x.sent, { to: r.to, subject: r.subject }));
      } finally {
        reload();
      }
    });
  };
  const pick = (r: Recipient) => {
    setTo(r.email);
    setRName(r.name);
    setRCompany(r.company);
    setSuggest([]);
  };

  const toneOptions = useMemo(() => (['info', 'ok', 'warn', 'danger'] as const).map((v) => ({ value: v, label: x.tones[v] })), [x]);
  const canSend = isAdmin && !!current && !dirty && validEmail && !!data?.status.configured;

  return (
    <div className="space-y-5">
      <PageHeader
        title={x.title}
        subtitle={x.subtitle}
        aside={
          <Link to={ROUTES.opsMail} className="cf-admin-keycap inline-flex min-h-[34px] items-center px-3.5 text-[12px]">
            {x.backToMail}
          </Link>
        }
      />
      <ErrorNote error={act.error} />
      {notice && (
        <Callout tone="ok" live>
          {notice}
        </Callout>
      )}
      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          {!data.status.configured && <Callout tone="warn">{x.notConfigured}</Callout>}
          {!isAdmin && <Callout tone="info">{x.readOnly}</Callout>}

          <div className="grid items-start gap-5 xl:grid-cols-[240px_minmax(0,1fr)_minmax(0,1fr)]">
            <Panel title={x.templates}>
              <ul className="-mx-2 space-y-1">
                {data.templates.map((tp) => (
                  <li key={tp.id}>
                    <button
                      type="button"
                      onClick={() => open(tp.id)}
                      aria-pressed={selected === tp.id}
                      className={`w-full cursor-pointer border-l-2 px-2 py-2 text-left ${selected === tp.id ? 'border-[var(--ng-accent)] bg-[var(--ng-admin-elevated)]' : 'border-transparent hover:bg-[var(--ng-admin-elevated)]'}`}
                    >
                      <span className="block text-sm font-semibold text-[var(--ng-admin-text)]">{tp.name}</span>
                      <span className="mt-0.5 block text-[11px] text-[var(--ng-admin-text-muted)]">
                        {tp.locale.toUpperCase()} · {tp.sent ? fill(x.sentCount, { n: tp.sent }) : x.neverSent}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {isAdmin && (
                <Btn className="mt-3 w-full" onClick={() => open('new')} aria-pressed={selected === 'new'}>
                  {x.newTemplate}
                </Btn>
              )}
            </Panel>

            <div className="min-w-0 space-y-5">
              <Panel title={selected === 'new' ? x.newTemplate : x.edit}>
                <fieldset disabled={!isAdmin} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px_140px]">
                    <Field label={x.name} value={draft.name} maxLength={80} onChange={(e) => set('name', e.target.value)} />
                    <Select label={x.language} value={draft.locale} onChange={(v) => set('locale', v as 'vi' | 'en')} options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]} />
                    <Select label={x.tone} value={draft.tone} onChange={(v) => set('tone', v as MailTone)} options={toneOptions} />
                  </div>
                  <Field label={x.subject} value={draft.subject} maxLength={160} onChange={(e) => set('subject', e.target.value)} />
                  <Field label={x.heading} value={draft.heading} maxLength={160} onChange={(e) => set('heading', e.target.value)} />
                  <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                    {x.body}
                    <textarea ref={bodyRef} value={draft.body} maxLength={6000} rows={11} onChange={(e) => set('body', e.target.value)} className={`${inputCls} font-[inherit] leading-relaxed`} />
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ng-admin-text-muted)]">
                    <span>{x.insert}</span>
                    {data.placeholders.map((ph) => (
                      <button key={ph} type="button" onClick={() => insert(ph)} className="cursor-pointer border border-[var(--ng-admin-border)] px-1.5 py-0.5 font-mono-tabular text-[var(--ng-admin-text)] hover:border-[var(--ng-accent)]">
                        {`{{${ph}}}`}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{x.bodyHint}</p>
                  <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
                    <Field label={x.ctaLabel} value={draft.ctaLabel} maxLength={40} onChange={(e) => set('ctaLabel', e.target.value)} />
                    <Field label={x.ctaUrl} value={draft.ctaUrl} maxLength={500} placeholder={x.ctaUrlPlaceholder} onChange={(e) => set('ctaUrl', e.target.value)} />
                  </div>
                </fieldset>
                {isAdmin && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Btn variant="primary" busy={act.busy === 'save'} disabled={!dirty || !ready || !draft.name.trim()} onClick={() => void save()}>
                      {x.save}
                    </Btn>
                    {current && (
                      <Btn variant="danger" busy={act.busy === 'delete'} onClick={remove}>
                        {x.delete}
                      </Btn>
                    )}
                    {dirty && <span className="text-[11px] text-[var(--ng-review)]">{x.unsaved}</span>}
                    {current?.updated_by_email && !dirty && (
                      <span className="text-[11px] text-[var(--ng-admin-text-muted)]">{fill(x.changed, { who: current.updated_by_email, when: fmtTime(current.updated_at, locale) })}</span>
                    )}
                  </div>
                )}
              </Panel>

              <Panel title={x.recipient}>
                <div className="relative">
                  <Field label={x.to} type="email" value={to} placeholder={x.toPlaceholder} autoComplete="off" onChange={(e) => setTo(e.target.value)} />
                  {suggest.length > 0 && (
                    <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-auto border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] shadow-none">
                      {suggest.map((r) => (
                        <li key={r.email}>
                          <button type="button" onClick={() => pick(r)} className="block w-full cursor-pointer px-3 py-2 text-left hover:bg-[var(--ng-admin-elevated)]">
                            <span className="block truncate text-sm text-[var(--ng-admin-text)]">{r.email}</span>
                            <span className="block truncate text-[11px] text-[var(--ng-admin-text-muted)]">
                              {[r.name, r.company].filter(Boolean).join(' · ')} · {x.source[r.source]}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label={x.recipientName} value={rName} maxLength={120} placeholder={x.auto} onChange={(e) => setRName(e.target.value)} />
                  <Field label={x.company} value={rCompany} maxLength={160} placeholder={x.auto} onChange={(e) => setRCompany(e.target.value)} />
                </div>
                <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{x.recipientHint}</p>
                {isAdmin && (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Btn variant="primary" busy={act.busy === 'send'} disabled={!canSend} onClick={send}>
                      {x.send}
                    </Btn>
                    <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
                      {!current ? x.saveFirst : dirty ? x.saveBeforeSend : !validEmail ? x.needEmail : x.replyTo}
                    </span>
                  </div>
                )}
              </Panel>
            </div>

            <div className="min-w-0 xl:sticky xl:top-4">
              <Panel title={x.preview}>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <div className="w-32">
                    <Select label={x.width} value={width} onChange={(v) => setWidth(v as 'desktop' | 'mobile')} options={[{ value: 'desktop', label: x.desktop }, { value: 'mobile', label: x.mobile }]} />
                  </div>
                  <span className="text-[11px] text-[var(--ng-admin-text-muted)]">{validEmail ? fill(x.previewFor, { to: to.trim() }) : x.previewExample}</span>
                </div>
                {previewError ? (
                  <ErrorNote error={previewError} />
                ) : !preview ? (
                  <p className="text-xs text-[var(--ng-admin-text-muted)]">{x.previewEmpty}</p>
                ) : (
                  <>
                    {preview.unknown.length > 0 && <Callout tone="warn">{fill(x.unknown, { list: preview.unknown.map((u) => `{{${u}}}`).join(', ') })}</Callout>}
                    <p className="mb-2 mt-2 text-xs">
                      <span className="text-[var(--ng-admin-text-muted)]">{x.subject}: </span>
                      <span className="font-semibold">{preview.subject}</span>
                    </p>
                    <div className="overflow-hidden border border-[var(--ng-admin-border)] bg-[#f2f4f8]">
                      <iframe title={x.preview} sandbox="" srcDoc={preview.html} className="mx-auto block h-[640px] bg-white" style={{ width: width === 'mobile' ? 375 : '100%' }} />
                    </div>
                  </>
                )}
              </Panel>
            </div>
          </div>

          <Panel title={x.log}>
            <Table head={[x.cols.when, x.cols.template, x.cols.to, x.cols.subject, x.cols.status]} empty={data.log.length ? false : x.empty}>
              {data.log.map((r) => (
                <tr key={r.id}>
                  <Td mono>{fmtTime(r.created_at, locale)}</Td>
                  <Td>{r.template ?? '—'}</Td>
                  <Td mono>{r.to_email}</Td>
                  <Td>
                    <span className="line-clamp-2">{r.subject}</span>
                    {r.triggered_by_email && <span className="block text-[11px] text-[var(--ng-admin-text-muted)]">{fill(x.by, { who: r.triggered_by_email })}</span>}
                  </Td>
                  <Td>
                    <Pill tone={STATUS_TONE[r.status]}>{t.platform.mail.status[r.status]}</Pill>
                    {r.error && <span className="mt-1 block max-w-xs break-words text-[11px] text-[var(--ng-deny)]">{r.error}</span>}
                  </Td>
                </tr>
              ))}
            </Table>
            <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{x.logNote}</p>
          </Panel>
        </>
      )}
    </div>
  );
}
