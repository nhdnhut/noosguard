import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Stat, Table, Td, useAction, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Email for the whole platform: is sending set up, what each message is and
   who gets it, a live preview of the real template, a test send to yourself,
   on/off for optional messages, and the send log (no message bodies). */

type Status = 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'DISABLED';
interface Kind {
  kind: string;
  audience: 'account' | 'staff' | 'requester' | 'channel';
  required: boolean;
  enabled: boolean;
  changedBy: string | null;
  changedAt: string | null;
  lastSentAt: string | null;
}
interface LogRow {
  id: number;
  kind: string;
  to_email: string;
  subject: string;
  locale: string | null;
  status: Status;
  error: string | null;
  created_at: string;
  triggered_by_email: string | null;
}
interface MailData {
  status: { configured: boolean; host: string | null; from: string | null; staffInbox: string | null };
  stats: Partial<Record<Status, { day: number; week: number }>>;
  kinds: Kind[];
  log: LogRow[];
}

const STATUS_TONE: Record<Status, Tone> = { SENT: 'ok', FAILED: 'bad', NOT_CONFIGURED: 'warn', DISABLED: 'neutral' };

export default function OpsMailPage() {
  const { t, locale } = useI18n();
  const x = t.platform.mail;
  const { user } = useConsole();
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const qs = new URLSearchParams({ ...(status ? { status } : {}), ...(kind ? { kind } : {}) }).toString();
  const { data, error, loading, reload } = usePoll<MailData>(`/ops/mail${qs ? `?${qs}` : ''}`, 20_000);
  const act = useAction();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [view, setView] = useState<{ kind: string; locale: 'vi' | 'en'; width: 'desktop' | 'mobile' }>({ kind: 'welcome', locale: locale === 'en' ? 'en' : 'vi', width: 'desktop' });
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  useDocumentMeta({ title: `${x.title} | ${t.platform.title}`, description: x.subtitle, canonicalPath: ROUTES.opsMail });

  useEffect(() => {
    let live = true;
    setPreviewError(null);
    api
      .get<{ subject: string; html: string }>(`/ops/mail/preview/${view.kind}?locale=${view.locale}`)
      .then((r) => live && setPreview(r))
      .catch((e) => live && setPreviewError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [view.kind, view.locale]);

  const names = x.kinds as Record<string, { name: string; when: string }>;
  const toggle = (k: Kind) =>
    act.run(`toggle:${k.kind}`, async () => {
      await api.patch(`/ops/mail/kinds/${k.kind}`, { enabled: !k.enabled });
      reload();
    });
  const test = (k: string) =>
    act.run(`test:${k}`, async () => {
      setSentTo(null);
      try {
        const r = await api.post<{ to: string }>('/ops/mail/test', { kind: k, locale: view.locale });
        setSentTo(fill(x.testSent, { name: names[k]?.name ?? k, to: r.to }));
      } finally {
        reload();
      }
    });
  const n = (s: Status, w: 'day' | 'week') => data?.stats[s]?.[w] ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} aside={
          <div className="flex flex-wrap items-center gap-3">
            {data && <Pill tone={data.status.configured ? 'ok' : 'warn'}>{data.status.configured ? x.on : x.off}</Pill>}
            <Link to={ROUTES.opsMailCustom} className="cf-admin-keycap inline-flex min-h-[34px] items-center px-3.5 text-[12px]">
              {t.platform.customMail.title}
            </Link>
          </div>
        } />
      <ErrorNote error={act.error} />
      {sentTo && <Callout tone="ok" live>{sentTo}</Callout>}

      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          {!data.status.configured && <Callout tone="warn">{x.notConfigured}</Callout>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={x.statSent} value={`${n('SENT', 'day')} · ${n('SENT', 'week')}`} tone="ok" />
            <Stat label={x.statFailed} value={`${n('FAILED', 'day')} · ${n('FAILED', 'week')}`} tone={n('FAILED', 'day') ? 'bad' : 'neutral'} />
            <Stat label={x.statOff} value={`${n('DISABLED', 'day') + n('NOT_CONFIGURED', 'day')} · ${n('DISABLED', 'week') + n('NOT_CONFIGURED', 'week')}`} />
            <Panel title={x.setup}>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
                <dt className="text-[var(--ng-admin-text-muted)]">{x.server}</dt>
                <dd className="truncate font-mono-tabular">{data.status.host ?? '—'}</dd>
                <dt className="text-[var(--ng-admin-text-muted)]">{x.from}</dt>
                <dd className="truncate font-mono-tabular">{data.status.from ?? '—'}</dd>
                <dt className="text-[var(--ng-admin-text-muted)]">{x.staffInbox}</dt>
                <dd className="truncate font-mono-tabular">{data.status.staffInbox ?? '—'}</dd>
              </dl>
            </Panel>
          </div>
          <p className="-mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{x.statNote}</p>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Panel title={x.templates}>
              <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{x.templatesIntro}</p>
              <ul className="divide-y divide-[var(--ng-admin-border)]">
                {data.kinds.map((k) => (
                  <li key={k.kind} className={`flex flex-wrap items-start justify-between gap-3 py-3 ${view.kind === k.kind ? 'bg-[var(--ng-admin-elevated)] -mx-2 px-2' : ''}`}>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ng-admin-text)]">
                        {names[k.kind]?.name ?? k.kind}
                        <Pill tone={k.required ? 'info' : k.enabled ? 'ok' : 'neutral'}>{k.required ? x.required : k.enabled ? x.enabled : x.disabled}</Pill>
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--ng-admin-text-secondary)]">{names[k.kind]?.when}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--ng-admin-text-muted)]">
                        {(x.audience as Record<string, string>)[k.audience]}
                        {' · '}
                        {k.lastSentAt ? fill(x.lastSent, { when: fmtTime(k.lastSentAt, locale) }) : x.neverSent}
                        {k.changedBy && ` · ${fill(x.changed, { who: k.changedBy })}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Btn onClick={() => setView({ ...view, kind: k.kind })} aria-pressed={view.kind === k.kind}>
                        {x.preview}
                      </Btn>
                      {isAdmin && (
                        <Btn busy={act.busy === `test:${k.kind}`} disabled={!data.status.configured} onClick={() => void test(k.kind)} title={x.testHint}>
                          {x.test}
                        </Btn>
                      )}
                      {isAdmin && !k.required && (
                        <Btn busy={act.busy === `toggle:${k.kind}`} onClick={() => void toggle(k)} title={k.enabled ? x.turnOffHint : undefined}>
                          {k.enabled ? x.turnOff : x.turnOn}
                        </Btn>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>

            <div className="xl:sticky xl:top-4">
            <Panel title={fill(x.previewTitle, { name: names[view.kind]?.name ?? view.kind })}>
              <div className="mb-3 flex flex-wrap items-end gap-3">
                <div className="w-32">
                  <Select label={x.language} value={view.locale} onChange={(v) => setView({ ...view, locale: v as 'vi' | 'en' })} options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]} />
                </div>
                <div className="w-32">
                  <Select label={x.width} value={view.width} onChange={(v) => setView({ ...view, width: v as 'desktop' | 'mobile' })} options={[{ value: 'desktop', label: x.desktop }, { value: 'mobile', label: x.mobile }]} />
                </div>
              </div>
              {previewError ? (
                <ErrorNote error={previewError} />
              ) : !preview ? (
                <LoadState loading error={null} onRetry={() => undefined} />
              ) : (
                <>
                  <p className="mb-2 text-xs">
                    <span className="text-[var(--ng-admin-text-muted)]">{x.subject}: </span>
                    <span className="font-semibold">{preview.subject}</span>
                  </p>
                  <div className="overflow-hidden border border-[var(--ng-admin-border)] bg-[#f2f4f8]">
                    <iframe
                      title={fill(x.previewTitle, { name: names[view.kind]?.name ?? view.kind })}
                      sandbox=""
                      src={`/api/ops/mail/preview/${view.kind}/page?locale=${view.locale}`}
                      className="mx-auto block h-[560px] bg-white"
                      style={{ width: view.width === 'mobile' ? 375 : '100%' }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{x.previewNote}</p>
                </>
              )}
            </Panel>
            </div>
          </div>

          <Panel title={x.log}>
            <div className="mb-3 flex flex-wrap gap-3">
              <div className="w-44">
                <Select label={x.filterStatus} value={status} onChange={setStatus} options={[{ value: '', label: x.all }, ...(['SENT', 'FAILED', 'NOT_CONFIGURED', 'DISABLED'] as const).map((s) => ({ value: s, label: x.status[s] }))]} />
              </div>
              <div className="w-56">
                <Select label={x.filterKind} value={kind} onChange={setKind} options={[{ value: '', label: x.all }, ...data.kinds.map((k) => ({ value: k.kind, label: names[k.kind]?.name ?? k.kind }))]} />
              </div>
            </div>
            <Table head={[x.cols.when, x.cols.kind, x.cols.to, x.cols.subject, x.cols.status]} empty={data.log.length ? false : x.empty}>
              {data.log.map((r) => (
                <tr key={r.id}>
                  <Td mono>{fmtTime(r.created_at, locale)}</Td>
                  <Td>{names[r.kind]?.name ?? r.kind}</Td>
                  <Td mono>{r.to_email}</Td>
                  <Td>
                    <span className="line-clamp-2">{r.subject}</span>
                    {r.triggered_by_email && <span className="block text-[11px] text-[var(--ng-admin-text-muted)]">{fill(x.by, { who: r.triggered_by_email })}</span>}
                  </Td>
                  <Td>
                    <Pill tone={STATUS_TONE[r.status]}>{x.status[r.status]}</Pill>
                    {r.error === 'reserved_domain' ? (
                      <span className="mt-1 block max-w-xs text-[11px] text-[var(--ng-admin-text-muted)]">{x.reservedDomain}</span>
                    ) : (
                      r.error && <span className="mt-1 block max-w-xs break-words text-[11px] text-[var(--ng-deny)]">{r.error}</span>
                    )}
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
