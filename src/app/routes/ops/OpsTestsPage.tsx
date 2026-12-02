import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle, Play, XCircle } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type RunStatus = 'QUEUED' | 'RUNNING' | 'PASSED' | 'FAILED' | 'ERROR';
const TONE: Record<RunStatus, Tone> = { QUEUED: 'neutral', RUNNING: 'info', PASSED: 'ok', FAILED: 'bad', ERROR: 'bad' };
const dur = (ms?: number | null) => (ms ? (ms >= 60_000 ? `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s` : `${Math.round(ms / 1000)}s`) : '—');

interface RunRow {
  id: string;
  status: RunStatus;
  trigger: 'manual' | 'schedule';
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  totals: { passed: number; failed: number; skipped: number; durationMs: number } | null;
  error: string | null;
}

export function OpsTestsPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const x = p.tests;
  const { user } = useConsole();
  const { data, error, loading, reload } = usePoll<{ runs: RunRow[]; runnerConfigured: boolean }>('/ops/tests', 5000);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  useDocumentMeta({ title: `${x.title} | ${p.title}`, description: x.subtitle, canonicalPath: ROUTES.opsTests });

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.post('/ops/tests/run');
      setQueued(true);
      reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={x.title}
        subtitle={x.subtitle}
        aside={
          user?.role === 'PLATFORM_ADMIN' && data?.runnerConfigured ? (
            <Btn variant="primary" busy={busy} onClick={() => void run()}>
              <Play size={14} aria-hidden="true" /> {x.run}
            </Btn>
          ) : undefined
        }
      />
      {data && !data.runnerConfigured && <Callout tone="warn">{x.notConfigured}</Callout>}
      {queued && <Callout tone="info" live>{x.queued}</Callout>}
      <ErrorNote error={err} />
      <Panel>
        {!data ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <Table head={[x.cols.when, x.cols.status, x.cols.tests, x.cols.duration, x.cols.trigger]} empty={data.runs.length ? false : x.none}>
            {data.runs.map((r) => (
              <tr key={r.id}>
                <Td mono className="whitespace-nowrap">
                  <Link to={`${ROUTES.opsTests}/${r.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">
                    {fmtTime(r.started_at ?? r.created_at, locale)}
                  </Link>
                </Td>
                <Td><Pill tone={TONE[r.status]}>{x.statuses[r.status]}</Pill></Td>
                <Td>{r.totals ? fill(x.passedOf, { passed: r.totals.passed, failed: r.totals.failed }) : (r.error?.slice(0, 80) ?? '—')}</Td>
                <Td mono>{dur(r.totals?.durationMs ?? (r.finished_at && r.started_at ? new Date(r.finished_at).getTime() - new Date(r.started_at).getTime() : null))}</Td>
                <Td>{x.triggers[r.trigger]}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

interface Summary {
  totals?: { passed: number; failed: number; skipped: number; durationMs: number };
  report?: string | null;
  cleanup?: string;
  tests?: Array<{
    title: string;
    status: string;
    durationMs: number;
    error: string | null;
    steps: Array<{ title: string; ok: boolean; durationMs: number }>;
    attachments: Array<{ name: string; type: string; path: string }>;
  }>;
}

export function OpsTestRunPage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const p = t.platform;
  const x = p.tests;
  const { data, error, loading, reload } = usePoll<{ run: RunRow & { summary: Summary } }>(`/ops/tests/${id}`, 5000);
  useDocumentMeta({ title: `${x.title} | ${p.title}`, description: x.subtitle, canonicalPath: `${ROUTES.opsTests}/${id}` });
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const r = data.run;
  const s = r.summary ?? {};
  const file = (path: string) => `/api/ops/tests/${id}/files/${path.split('/').map(encodeURIComponent).join('/')}`;

  return (
    <div className="space-y-5">
      <Link to={ROUTES.opsTests} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {x.title}
      </Link>
      <PageHeader
        title={`${fmtTime(r.started_at ?? r.created_at, locale)} · ${x.statuses[r.status]}`}
        subtitle={s.totals ? `${fill(x.passedOf, { passed: s.totals.passed, failed: s.totals.failed })} · ${dur(s.totals.durationMs)} · ${x.triggers[r.trigger]}` : x.triggers[r.trigger]}
        aside={s.report ? <a href={file(s.report)} target="_blank" rel="noreferrer" className="cf-admin-keycap inline-flex h-9 items-center px-3.5 text-xs">{x.report}</a> : undefined}
      />
      {r.error && <Callout tone="bad"><pre className="whitespace-pre-wrap font-mono-tabular text-[11px]">{r.error.slice(0, 2000)}</pre></Callout>}
      {s.cleanup && <p className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)] [overflow-wrap:anywhere]">{x.cleanup}: {s.cleanup}</p>}
      {(s.tests ?? []).map((test) => {
        const video = test.attachments.find((a) => a.type?.startsWith('video/'));
        const shots = test.attachments.filter((a) => a.type?.startsWith('image/'));
        const ok = test.status === 'passed';
        return (
          <Panel
            key={test.title}
            title={test.title}
            aside={<Pill tone={ok ? 'ok' : test.status === 'skipped' ? 'neutral' : 'bad'}>{test.status} · {dur(test.durationMs)}</Pill>}
          >
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div>
                <p className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text-muted)]">{x.steps}</p>
                <ol className="space-y-1.5">
                  {test.steps.map((st, i) => (
                    <li key={`${st.title}-${i}`} className="flex items-start gap-2 text-xs">
                      {st.ok ? (
                        <CheckCircle size={16} weight="fill" className="mt-px shrink-0 text-[var(--ng-allow)]" aria-hidden="true" />
                      ) : (
                        <XCircle size={16} weight="fill" className="mt-px shrink-0 text-[var(--ng-deny)]" aria-hidden="true" />
                      )}
                      <span className="flex-1 text-[var(--ng-admin-text)]">{st.title}</span>
                      <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{dur(st.durationMs)}</span>
                    </li>
                  ))}
                </ol>
                {test.error && <pre className="mt-3 whitespace-pre-wrap border border-[var(--ng-deny)] bg-[var(--ng-deny-tint)] p-2 font-mono-tabular text-[11px] text-[var(--ng-deny)]">{test.error}</pre>}
              </div>
              <div className="space-y-3">
                {video && (
                  <figure>
                    <figcaption className="mb-1 font-display text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text-muted)]">{x.video}</figcaption>
                    <video src={file(video.path)} controls preload="metadata" className="w-full border border-[var(--ng-admin-border)] bg-black" />
                  </figure>
                )}
                {shots.length > 0 && (
                  <div>
                    <p className="mb-1 font-display text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text-muted)]">{x.screenshots}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {shots.slice(0, 4).map((a) => (
                        <a key={a.path} href={file(a.path)} target="_blank" rel="noreferrer">
                          <img src={file(a.path)} alt={a.name} loading="lazy" className="w-full border border-[var(--ng-admin-border)]" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

interface StatusTarget {
  name: string;
  url?: string;
  up: boolean | null;
  lastCheckedAt: string | null;
  uptime24h: number | null;
  uptime7d: number | null;
  avgMs24h: number | null;
  recent: Array<{ ok: boolean; ms: number | null; at: string }>;
}

/** Per-target row: state, uptime and the latest checks as ruled cells. */
export function StatusRows({ targets, labels, locale }: { targets: StatusTarget[]; labels: { up: string; down: string; noData: string; uptime24: string; uptime7d: string; latency: string }; locale: string }) {
  const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(v === 1 ? 0 : 2)}%`);
  return (
    <ul className="divide-y divide-[var(--ng-admin-border)]">
      {targets.map((tg) => (
        <li key={tg.name} className="grid gap-3 py-3 md:grid-cols-[220px_minmax(0,1fr)_200px] md:items-center">
          <div>
            <p className="font-display text-sm font-semibold uppercase">{tg.name}</p>
            <p className={`text-xs font-semibold ${tg.up === null ? 'text-[var(--ng-admin-text-muted)]' : tg.up ? 'text-[var(--ng-allow)]' : 'text-[var(--ng-deny)]'}`}>
              {tg.up === null ? labels.noData : tg.up ? labels.up : labels.down}
              {tg.lastCheckedAt && <span className="ml-1.5 font-normal text-[var(--ng-admin-text-muted)]">· {fmtTime(tg.lastCheckedAt, locale)}</span>}
            </p>
          </div>
          <div className="flex h-7 items-stretch gap-[2px]" role="img" aria-label={`${tg.name}: ${pct(tg.uptime24h)}`}>
            {tg.recent.map((c) => (
              <span key={c.at} title={`${new Date(c.at).toLocaleString()} · ${c.ok ? 'OK' : 'FAIL'}${c.ms ? ` · ${c.ms} ms` : ''}`} className={`min-w-[3px] flex-1 ${c.ok ? 'bg-[var(--ng-allow)]' : 'bg-[var(--ng-deny)]'}`} />
            ))}
          </div>
          <dl className="grid grid-cols-3 gap-2 text-right font-mono-tabular text-xs">
            <div><dt className="text-[10.5px] text-[var(--ng-admin-text-muted)]">{labels.uptime24}</dt><dd>{pct(tg.uptime24h)}</dd></div>
            <div><dt className="text-[10.5px] text-[var(--ng-admin-text-muted)]">{labels.uptime7d}</dt><dd>{pct(tg.uptime7d)}</dd></div>
            <div><dt className="text-[10.5px] text-[var(--ng-admin-text-muted)]">{labels.latency}</dt><dd>{tg.avgMs24h === null ? '—' : `${tg.avgMs24h} ms`}</dd></div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

interface OpsHealth {
  backups: Array<{ kind: 'backup' | 'restore_check' | 'offsite'; ok: boolean; detail: Record<string, unknown>; created_at: string }>;
  lastVerifiedBackup: string | null;
  alerts: Array<{ id: string; source: string; target: string; state: 'down' | 'recovered' | 'info'; detail: { text?: string; url?: string; status?: number; error?: string }; delivered: string | null; created_at: string }>;
  openAlerts: Array<{ source: string; target: string; created_at: string }>;
  channels: { telegram: boolean; email: boolean };
}

function OpsHealthPanels({ ops, locale }: { ops: OpsHealth; locale: string }) {
  const { t } = useI18n();
  const h = t.platform.status.ops;
  const by = Object.fromEntries(ops.backups.map((b) => [b.kind, b]));
  const row = (kind: 'backup' | 'restore_check' | 'offsite') => {
    const b = by[kind];
    return (
      <div className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)] gap-3 border-b border-[var(--ng-admin-border)] py-2 text-sm last:border-0">
        <span className="text-[var(--ng-admin-text-secondary)]">{h.kinds[kind]}</span>
        <span className="min-w-0">
          {b ? (
            <>
              <Pill tone={b.ok ? 'ok' : 'bad'}>{b.ok ? h.ok : h.failed}</Pill>{' '}
              <span className="font-mono-tabular text-xs text-[var(--ng-admin-text-muted)]">{fmtTime(b.created_at, locale)}</span>
              {kind === 'restore_check' && Array.isArray(b.detail.databases) && (
                <span className="mt-1 block text-[11px] text-[var(--ng-admin-text-muted)]">
                  {(b.detail.databases as Array<{ db: string; tables: number; rows: number }>).map((d) => fill(h.restored, { db: d.db, tables: d.tables, rows: d.rows })).join(' · ')}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs text-[var(--ng-admin-text-muted)]">{kind === 'offsite' ? h.offsiteNone : h.never}</span>
          )}
        </span>
      </div>
    );
  };
  const chan = [ops.channels.telegram && 'Telegram', ops.channels.email && 'email'].filter(Boolean).join(' + ');
  return (
    <>
      <Panel title={h.backupsTitle}>
        {row('backup')}
        {row('restore_check')}
        {row('offsite')}
      </Panel>
      <Panel title={h.alertsTitle} aside={<span className="text-[11px] text-[var(--ng-admin-text-muted)]">{chan ? fill(h.sentTo, { to: chan }) : h.noChannel}</span>}>
        {ops.openAlerts.length > 0 && (
          <Callout tone="bad" className="mb-3">{fill(h.open, { list: ops.openAlerts.map((a) => a.target).join(', ') })}</Callout>
        )}
        {ops.alerts.length === 0 ? (
          <p className="text-xs text-[var(--ng-admin-text-muted)]">{h.noAlerts}</p>
        ) : (
          <ul className="-my-2 divide-y divide-[var(--ng-admin-border)]">
            {ops.alerts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-xs">
                <span className="min-w-0">
                  <Pill tone={a.state === 'down' ? 'bad' : a.state === 'recovered' ? 'ok' : 'info'}>{h.states[a.state]}</Pill>{' '}
                  <span className="font-semibold text-[var(--ng-admin-text)]">{a.target}</span>{' '}
                  <span className="text-[var(--ng-admin-text-secondary)]">{a.detail.text ?? a.detail.error ?? (a.detail.status ? `HTTP ${a.detail.status}` : '')}</span>
                  <span className="ml-1 text-[var(--ng-admin-text-muted)]">· {h.sources[a.source as 'monitor' | 'watchdog'] ?? a.source}</span>
                </span>
                <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{fmtTime(a.created_at, locale)}{a.delivered ? ` · ${a.delivered}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

export function OpsStatusPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const st = p.status;
  const { data, error, loading, reload } = usePoll<{ targets: StatusTarget[]; ops?: OpsHealth; lastTestRun: { id: string; status: RunStatus; finished_at: string; totals: { passed: number; failed: number } | null } | null }>(
    '/ops/status',
    30_000,
  );
  useDocumentMeta({ title: `${st.title} | ${p.title}`, description: st.subtitle, canonicalPath: ROUTES.opsStatus });
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  return (
    <div className="space-y-5">
      <PageHeader title={st.title} subtitle={st.subtitle} />
      <Panel>
        {data.targets.length ? <StatusRows targets={data.targets} labels={st} locale={locale} /> : <p className="text-xs text-[var(--ng-admin-text-muted)]">{st.noData}</p>}
      </Panel>
      <Panel title={st.lastRun}>
        {data.lastTestRun ? (
          <Link to={`${ROUTES.opsTests}/${data.lastTestRun.id}`} className="flex flex-wrap items-center gap-3 text-sm hover:underline">
            <Pill tone={TONE[data.lastTestRun.status]}>{p.tests.statuses[data.lastTestRun.status]}</Pill>
            {data.lastTestRun.totals && fill(p.tests.passedOf, { passed: data.lastTestRun.totals.passed, failed: data.lastTestRun.totals.failed })}
            <span className="font-mono-tabular text-xs text-[var(--ng-admin-text-muted)]">{fmtTime(data.lastTestRun.finished_at, locale)}</span>
          </Link>
        ) : (
          <p className="text-xs text-[var(--ng-admin-text-muted)]">{p.tests.none}</p>
        )}
      </Panel>
      {data.ops && <OpsHealthPanels ops={data.ops} locale={locale} />}
    </div>
  );
}
