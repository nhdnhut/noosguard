import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { BarList } from '../../../console/charts';
import { fmtTime, LoadState, PageHeader, Panel, Pill, Stat, Table, Td, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface Loop {
  name: string;
  intervalMs: number;
  runs: number;
  lastStart: string | null;
  lastFinish: string | null;
  lastDurationMs: number | null;
  lastError: string | null;
  lastErrorAt: string | null;
}
interface Health {
  generatedAt: string;
  process: { mode: string; role: string; release: string | null; node: string; startedAt: string; uptimeSeconds: number; rssMb: number; heapUsedMb: number; loadAverage: number[]; cpus: number };
  database: { driver: string; latencyMs: number; migrations: number; lastMigration: string | null };
  loops: Loop[];
  webhooks: { pending: number; retrying: number; failed_24h: number; delivered_24h: number; oldest_pending: string | null };
  lab: { runningRuns: number; generatingDatasets: number; maxConcurrent: number };
  throughput: Array<{ minute: string; sessions: number }>;
  counts: { businesses: number; console_users: number; noosid_users: number; active_sessions: number };
}

const uptime = (s: number) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
};

function loopState(l: Loop): 'healthy' | 'late' | 'failing' | 'scheduled' {
  // The latest run failed when its error was recorded at or after its start.
  if (l.lastErrorAt && l.lastStart && l.lastErrorAt >= l.lastStart) return 'failing';
  if (!l.lastFinish) return l.runs === 0 ? 'scheduled' : 'late';
  return Date.now() - new Date(l.lastFinish).getTime() > l.intervalMs * 3 + 5000 ? 'late' : 'healthy';
}
const stateTone: Record<string, Tone> = { healthy: 'ok', late: 'warn', failing: 'bad', scheduled: 'neutral' };

export default function AdminSystemPage() {
  const { t, locale } = useI18n();
  const o = t.console.ops;
  const f = o.fields;
  const { user } = useConsole();
  const { data, error, loading, reload } = usePoll<Health>(user?.platform ? '/system/health' : null, 5000);

  useDocumentMeta({ title: `${o.systemTitle} | NoosGuard Console`, description: o.systemSubtitle, canonicalPath: ROUTES.adminSystem });

  if (!user?.platform) return <p className="text-sm text-[var(--ng-admin-text-muted)]">{t.console.common.forbidden}</p>;
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const w = data.webhooks;

  return (
    <div className="space-y-6">
      <PageHeader title={o.systemTitle} subtitle={o.systemSubtitle} aside={<Pill tone="info">{t.console.common.live}</Pill>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={f.latency} value={`${data.database.latencyMs} ms`} tone={data.database.latencyMs < 50 ? 'ok' : 'warn'} />
        <Stat label={f.uptime} value={uptime(data.process.uptimeSeconds)} />
        <Stat label={f.rss} value={`${data.process.rssMb} MB`} />
        <Stat label={f.pending} value={w.pending + w.retrying} tone={w.retrying ? 'warn' : 'neutral'} />
      </div>

      <Panel title={o.loops}>
        <Table head={[o.loop.name, o.loop.every, o.loop.last, o.loop.duration, o.loop.runs, '', o.loop.error]}>
          {data.loops.length === 0 && (
            <tr>
              <Td>{o.loop.idle}</Td>
            </tr>
          )}
          {data.loops.map((l) => {
            const st = loopState(l);
            return (
              <tr key={l.name}>
                <Td mono className="text-[var(--ng-admin-text)]">{l.name}</Td>
                <Td mono>{l.intervalMs >= 60_000 ? `${Math.round(l.intervalMs / 60_000)} min` : `${l.intervalMs / 1000} s`}</Td>
                <Td mono className="whitespace-nowrap">{l.lastFinish ? fmtTime(l.lastFinish, locale) : '—'}</Td>
                <Td mono>{l.lastDurationMs === null ? '—' : `${l.lastDurationMs} ms`}</Td>
                <Td mono>{l.runs}</Td>
                <Td>
                  <Pill tone={stateTone[st]}>{o.loop[st]}</Pill>
                </Td>
                <Td mono className="max-w-[320px] break-words text-[11px]">{l.lastError ? `${fmtTime(l.lastErrorAt!, locale)} · ${l.lastError}` : '—'}</Td>
              </tr>
            );
          })}
        </Table>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title={o.process}>
          <dl className="space-y-1.5 text-xs">
            {[
              [f.mode, data.process.mode],
              [f.role, data.process.role],
              [f.release, data.process.release ?? '—'],
              [f.node, data.process.node],
              [f.heap, `${data.process.heapUsedMb} MB`],
              [f.load, `${data.process.loadAverage.join(' · ')} (${data.process.cpus} CPU)`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-[var(--ng-admin-text-muted)]">{k}</dt>
                <dd className="font-mono-tabular text-[var(--ng-admin-text)]">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title={o.database}>
          <dl className="space-y-1.5 text-xs">
            {[
              [f.driver, data.database.driver],
              [f.latency, `${data.database.latencyMs} ms`],
              [f.migrations, `${data.database.migrations} (${data.database.lastMigration ?? '—'})`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-[var(--ng-admin-text-muted)]">{k}</dt>
                <dd className="font-mono-tabular text-[var(--ng-admin-text)]">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title={o.webhooks}>
          <dl className="space-y-1.5 text-xs">
            {[
              [f.pending, w.pending],
              [f.retrying, w.retrying],
              [f.failed24h, w.failed_24h],
              [f.delivered24h, w.delivered_24h],
              [f.oldest, w.oldest_pending ? fmtTime(w.oldest_pending, locale) : '—'],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between gap-3">
                <dt className="text-[var(--ng-admin-text-muted)]">{k}</dt>
                <dd className="font-mono-tabular text-[var(--ng-admin-text)]">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel>
          <BarList
            title={o.throughput}
            rows={data.throughput.map((r) => ({ key: new Date(r.minute).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit' }), count: r.sessions }))}
            empty="—"
          />
        </Panel>
        <Panel title={o.lab}>
          <div className="grid grid-cols-3 gap-2">
            <Stat label={f.running} value={data.lab.runningRuns} />
            <Stat label={f.generating} value={data.lab.generatingDatasets} />
            <Stat label={f.max} value={data.lab.maxConcurrent} />
          </div>
        </Panel>
        <Panel title={o.counts}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={f.businesses} value={data.counts.businesses} />
            <Stat label={f.consoleUsers} value={data.counts.console_users} />
            <Stat label={f.noosidUsers} value={data.counts.noosid_users} />
            <Stat label={f.activeSessions} value={data.counts.active_sessions} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
