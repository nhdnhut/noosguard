import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Paperclip } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { DecisionDetail, type DetailPayload } from '../../../console/DecisionDetail';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { type CaseKind, type CaseStatus, kindTone, type Resolution, span, statusTone } from './cases/shared';

interface CasePayload {
  case: {
    id: string;
    number: string;
    kind: CaseKind;
    status: CaseStatus;
    resolution: Resolution | null;
    session_id: string | null;
    order_ref: string | null;
    title: string;
    priority: number;
    due_at: string;
    created_at: string;
    opened_by: string;
    resolved_by: string | null;
    resolved_at: string | null;
    assignee_id: string | null;
    assignee: { name: string; email: string } | null;
    overdue: boolean;
  };
  timeline: Array<{
    id: string;
    actor_label: string;
    kind: string;
    body: string | null;
    detail: { to?: string | null; resolution?: Resolution; url?: string | null; mentions?: string[]; from?: string; by?: string | null; reviewStatus?: string };
    file_name: string | null;
    file_size: number | null;
    created_at: string;
  }>;
  anomaly: { kind: string; detail: { text?: string }; created_at: string } | null;
  members: Array<{ id: string; name: string; email: string; role: string }>;
  can: { work: boolean; review: boolean };
  me: string;
}

const area =
  'mt-1 block w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-2 text-sm text-[var(--ng-admin-text)] outline-none hover:border-[var(--ng-admin-text-muted)] focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)]';

function readBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export default function AdminCasePage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const c = t.console.cases;
  const tp = useTenantPath();
  const data = usePoll<CasePayload>(tp(`/cases/${id}`), 20_000);
  const sid = data.data?.case.session_id;
  const session = usePoll<DetailPayload & { can: { review: boolean } }>(sid ? tp(`/sessions/${sid}/detail?locale=${locale}`) : null, 30_000);
  const act = useAction();
  const [resolution, setResolution] = useState('');
  const [resolveNote, setResolveNote] = useState('');
  const [note, setNote] = useState('');
  const [mentions, setMentions] = useState<string[]>([]);
  const [ev, setEv] = useState({ text: '', url: '' });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useDocumentMeta({ title: `${c.title} #${data.data?.case.number ?? ''} | NoosGuard`, description: c.subtitle, canonicalPath: `${ROUTES.adminCases}/${id}` });

  if (!data.data) return <LoadState loading={data.loading} error={data.error} onRetry={data.reload} />;
  const { case: k, timeline, members, can } = data.data;
  const resolved = k.status === 'RESOLVED';
  const due = new Date(k.due_at).getTime() - Date.now();
  const heldPending = k.kind === 'HOLD' && session.data?.detail.session.review_status === 'PENDING';
  const options: Array<Exclude<Resolution, 'decided_elsewhere'>> = heldPending
    ? can.review
      ? ['approve', 'reject']
      : []
    : k.session_id
      ? ['fraud_confirmed', 'legit_confirmed', 'no_action']
      : ['no_action'];
  const allowed = options.filter((o) => (o === 'approve' || o === 'reject' ? can.review : can.work));
  const run = (key: string, fn: () => Promise<unknown>) => act.run(key, async () => {
    await fn();
    data.reload();
    if (sid) session.reload();
  });

  const eventLine = (e: CasePayload['timeline'][number]) => {
    switch (e.kind) {
      case 'assign':
        return e.detail.to ? fill(c.events.assign, { to: e.detail.to }) : c.events.unassign;
      case 'resolve': {
        const r = e.detail.resolution ? c.resolutions[e.detail.resolution] : '';
        return fill(c.events.resolve, { r }) + (e.detail.by ? ` (${e.detail.by})` : '');
      }
      case 'status':
        return `${c.events.status}: ${e.detail.to ? c.status[e.detail.to as CaseStatus] : ''}`;
      default:
        return (c.events as Record<string, string>)[e.kind] ?? e.kind;
    }
  };

  return (
    <div className="space-y-5">
      <Link to={ROUTES.adminCases} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {c.back}
      </Link>
      <PageHeader
        title={`#${k.number} · ${k.order_ref ? `${c.kinds[k.kind]} · ${k.order_ref}` : k.title}`}
        subtitle={fill(c.openedBy, { who: k.opened_by, when: fmtTime(k.created_at, locale) })}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={kindTone[k.kind]}>{c.kinds[k.kind]}</Pill>
            <Pill tone={statusTone[k.status]}>{resolved && k.resolution ? c.resolutions[k.resolution] : c.status[k.status]}</Pill>
            {!resolved && (
              <span className={`font-mono-tabular text-xs ${k.overdue ? 'font-semibold text-[var(--ng-deny)]' : 'text-[var(--ng-admin-text-muted)]'}`}>
                {k.overdue ? fill(c.overdueBy, { t: span(due, locale) }) : fill(c.dueIn, { t: span(due, locale) })}
              </span>
            )}
          </div>
        }
      />
      <ErrorNote error={act.error} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {data.data.anomaly && (
            <Panel title={c.anomaly}>
              <p className="text-sm text-[var(--ng-admin-text)]">{data.data.anomaly.detail.text}</p>
              <p className="mt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fmtTime(data.data.anomaly.created_at, locale)}</p>
            </Panel>
          )}
          {sid && (
            <section aria-label={c.payment} className="min-w-0">
              {session.data ? (
                <DecisionDetail data={session.data} historyHref={(x) => `${ROUTES.adminSessions}/${x}`} />
              ) : (
                <LoadState loading={session.loading} error={session.error} onRetry={session.reload} />
              )}
            </section>
          )}

          <Panel title={c.timeline}>
            <ol className="space-y-3">
              {timeline.map((e) => (
                <li key={e.id} className="border-l-2 border-[var(--ng-admin-border)] pl-3 text-sm">
                  <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                    <span className="font-semibold text-[var(--ng-admin-text)]">{e.kind === 'overdue' ? '' : e.actor_label}</span>
                    <span className={e.kind === 'overdue' ? 'font-semibold text-[var(--ng-deny)]' : 'text-[var(--ng-admin-text-secondary)]'}>{eventLine(e)}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fmtTime(e.created_at, locale)}</span>
                  </div>
                  {e.body && <p className="mt-1 whitespace-pre-wrap break-words text-[var(--ng-admin-text)]">{e.body}</p>}
                  {e.detail.mentions && e.detail.mentions.length > 0 && <p className="mt-0.5 text-[11px] text-[var(--ng-admin-text-muted)]">@ {e.detail.mentions.join(', ')}</p>}
                  {e.detail.url && (
                    <a href={e.detail.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block break-all text-xs text-[var(--ng-accent-text)] underline">
                      {e.detail.url}
                    </a>
                  )}
                  {e.file_name && (
                    <a href={`/api${tp(`/cases/${k.id}/files/${e.id}`)}`} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-accent-text)] underline">
                      <Paperclip size={12} aria-hidden="true" /> {e.file_name} · {Math.max(1, Math.round((e.file_size ?? 0) / 1024))} KB · {c.evidence.download}
                    </a>
                  )}
                </li>
              ))}
            </ol>
            {(can.work || can.review) && (
              <form
                className="mt-5 space-y-2 border-t border-[var(--ng-admin-border)] pt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!note.trim()) return;
                  void run('note', async () => {
                    await api.post(tp(`/cases/${k.id}/notes`), { body: note.trim(), mentions });
                    setNote('');
                    setMentions([]);
                  });
                }}
              >
                <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                  {c.addNote}
                  <textarea rows={3} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} className={area} />
                </label>
                {members.length > 1 && (
                  <fieldset>
                    <legend className="text-xs font-medium text-[var(--ng-admin-text-secondary)]">{c.mention}</legend>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      {members.filter((m) => m.id !== data.data!.me).map((m) => (
                        <label key={m.id} className="inline-flex items-center gap-1.5 text-xs">
                          <input type="checkbox" checked={mentions.includes(m.id)} onChange={(e) => setMentions(e.target.checked ? [...mentions, m.id] : mentions.filter((x) => x !== m.id))} />
                          {m.name}
                        </label>
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ng-admin-text-muted)]">{c.mentionHint}</p>
                  </fieldset>
                )}
                <Btn type="submit" busy={act.busy === 'note'} disabled={!note.trim()}>{c.addNote}</Btn>
              </form>
            )}
          </Panel>
        </div>

        <aside className="order-first space-y-5 xl:sticky xl:top-4 xl:order-none xl:self-start">
          <Panel title={c.owner}>
            <p className="text-sm font-semibold text-[var(--ng-admin-text)]">{k.assignee ? k.assignee.name : c.unassigned}</p>
            {k.assignee && <p className="text-xs text-[var(--ng-admin-text-muted)]">{k.assignee.email}</p>}
            {can.work && !resolved && (
              <div className="mt-3 space-y-2">
                <Select
                  label={c.owner}
                  value={k.assignee_id ?? ''}
                  onChange={(v) => void run('assign', () => api.post(tp(`/cases/${k.id}/assign`), { assigneeId: v || null }))}
                  options={[{ value: '', label: c.unassigned }, ...members.map((m) => ({ value: m.id, label: `${m.name} (${m.role})` }))]}
                />
                <div className="flex flex-wrap gap-2">
                  {k.assignee_id !== data.data.me && (
                    <Btn busy={act.busy === 'me'} onClick={() => void run('me', () => api.post(tp(`/cases/${k.id}/assign`), { assigneeId: data.data!.me }))}>{c.assignMe}</Btn>
                  )}
                  {k.status === 'OPEN' && (
                    <Btn busy={act.busy === 'status'} onClick={() => void run('status', () => api.post(tp(`/cases/${k.id}/status`), { status: 'INVESTIGATING' }))}>{c.startWork}</Btn>
                  )}
                </div>
              </div>
            )}
          </Panel>

          <Panel title={c.resolve}>
            {resolved ? (
              <>
                <p className="text-sm font-semibold text-[var(--ng-admin-text)]">{k.resolution ? c.resolutions[k.resolution] : ''}</p>
                <p className="text-xs text-[var(--ng-admin-text-muted)]">{k.resolved_by} · {fmtTime(k.resolved_at, locale)}</p>
                {can.work && k.resolution !== 'approve' && k.resolution !== 'reject' && (
                  <Btn className="mt-3" busy={act.busy === 'reopen'} onClick={() => void run('reopen', () => api.post(tp(`/cases/${k.id}/reopen`), {}))}>{c.reopen}</Btn>
                )}
                <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{c.reopenHint}</p>
              </>
            ) : allowed.length === 0 ? (
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.resolveHint.hold}</p>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!resolution) return;
                  void run('resolve', async () => {
                    await api.post(tp(`/cases/${k.id}/resolve`), { resolution, note: resolveNote.trim() || undefined });
                    setResolution('');
                    setResolveNote('');
                  });
                }}
              >
                <fieldset>
                  <legend className="text-xs font-medium text-[var(--ng-admin-text-secondary)]">{c.choose}</legend>
                  <div className="mt-1 space-y-1">
                    {allowed.map((o) => (
                      <label key={o} className="flex min-h-[32px] items-center gap-2 text-sm">
                        <input type="radio" name="resolution" value={o} checked={resolution === o} onChange={() => setResolution(o)} />
                        {c.resolutions[o]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                  {c.note}
                  <textarea rows={2} maxLength={2000} value={resolveNote} placeholder={c.notePlaceholder} onChange={(e) => setResolveNote(e.target.value)} className={area} />
                </label>
                <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{heldPending ? c.resolveHint.hold : c.resolveHint.other}</p>
                <Btn type="submit" variant={resolution === 'reject' || resolution === 'fraud_confirmed' ? 'danger' : 'primary'} busy={act.busy === 'resolve'} disabled={!resolution}>
                  {c.resolve}
                </Btn>
              </form>
            )}
          </Panel>

          {k.session_id && (
            <Link to={`${ROUTES.adminCases}/${k.id}/evidence`} className="cf-admin-keycap flex min-h-[40px] items-center justify-center gap-2 px-3 text-xs font-semibold">
              <FileText size={14} aria-hidden="true" /> {c.pack.open}
            </Link>
          )}

          {can.work && !resolved && (
            <Panel title={c.evidence.title}>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run('evidence', async () => {
                    await api.post(tp(`/cases/${k.id}/evidence`), {
                      text: ev.text.trim() || undefined,
                      url: ev.url.trim() || undefined,
                      file: file ? { name: file.name, type: file.type, base64: await readBase64(file) } : undefined,
                    });
                    setEv({ text: '', url: '' });
                    setFile(null);
                    if (fileInput.current) fileInput.current.value = '';
                  });
                }}
              >
                <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                  {c.evidence.text}
                  <textarea rows={2} maxLength={4000} value={ev.text} onChange={(e) => setEv({ ...ev, text: e.target.value })} className={area} />
                </label>
                <Field label={c.evidence.url} type="url" inputMode="url" value={ev.url} onChange={(e) => setEv({ ...ev, url: e.target.value })} />
                <label className="block text-xs font-medium text-[var(--ng-admin-text-secondary)]">
                  {c.evidence.file}
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,text/csv"
                    className="mt-1 block w-full text-xs"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setFileError(f && f.size > 2 * 1024 * 1024 ? c.evidence.tooBig : null);
                      setFile(f && f.size <= 2 * 1024 * 1024 ? f : null);
                    }}
                  />
                </label>
                {fileError && <Callout tone="bad">{fileError}</Callout>}
                <Btn type="submit" busy={act.busy === 'evidence'} disabled={!ev.text.trim() && !ev.url.trim() && !file}>{c.evidence.add}</Btn>
              </form>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
