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
  runtime?: Runtime;
}
type Level = 'ok' | 'warn' | 'bad';
interface Runtime {
  overall: Level;
  cpu: { cores: number; processPct: number; hostLoadPct: number; loadAverage: number[] };
  memory: { scope: 'container' | 'host'; usedMb: number; totalMb: number; usedPct: number; processRssMb: number; heapUsedMb: number };
  disk: { totalGb: number; freeGb: number; usedPct: number } | null;
  eventLoopMs: { p50: number; p99: number; max: number };
  db: { driver: string; pingMs: number };
  sql: null | {
    sizeMb: number; connections: number; active: number; maxConnections: number; connectionsPct: number; cacheHitPct: number; longestQuerySeconds: number; deadlocks: number; rollbackPct: number; tempMb: number;
    tables: Array<{ name: string; mb: number; rows: number }>;
    status: { connections: Level; cacheHit: Level; longestQuery: Level };
  };
  status: { cpu: Level; memory: Level; disk: Level; loop: Level; db: Level };
}
const levelTone: Record<Level, Tone> = { ok: 'ok', warn: 'warn', bad: 'bad' };

function Meter({ label, pct, level, detail }: { label: string; pct: number; level: Level; detail: string }) {
  const color = level === 'bad' ? 'var(--ng-deny)' : level === 'warn' ? 'var(--ng-review)' : 'var(--ng-allow)';
  return (
    <div className="border border-[var(--ng-admin-border)] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{label}</p>
        <Pill tone={levelTone[level]}>{level.toUpperCase()}</Pill>
      </div>
      <p className="mt-1 font-mono-tabular text-2xl font-bold">{pct}%</p>
      <div className="mt-1.5 h-1.5 w-full bg-[var(--ng-admin-hover)]" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pct)}>
        <div className="h-1.5" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
      </div>
      <p className="mt-1.5 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{detail}</p>
    </div>
  );
}

function RuntimePanels({ r }: { r: Runtime }) {
  const { t } = useI18n();
  const x = t.console.ops.runtime;
  return (
    <>
      <Panel title={x.title} aside={<Pill tone={levelTone[r.overall]}>{x.overall[r.overall]}</Pill>}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Meter label={x.cpu} pct={r.cpu.hostLoadPct} level={r.status.cpu} detail={`${r.cpu.cores} core · load ${r.cpu.loadAverage.join(' / ')} · app ${r.cpu.processPct}%`} />
          <Meter label={r.memory.scope === 'container' ? x.memContainer : x.memHost} pct={r.memory.usedPct} level={r.status.memory} detail={`${r.memory.usedMb} / ${r.memory.totalMb} MB · app ${r.memory.processRssMb} MB`} />
          {r.disk ? <Meter label={x.disk} pct={r.disk.usedPct} level={r.status.disk} detail={`${r.disk.freeGb} GB ${x.free} / ${r.disk.totalGb} GB`} /> : <div />}
          <Meter label={x.loop} pct={Math.min(100, Math.round(r.eventLoopMs.p99 / 5))} level={r.status.loop} detail={`p50 ${r.eventLoopMs.p50} ms · p99 ${r.eventLoopMs.p99} ms · max ${r.eventLoopMs.max} ms`} />
          <Meter label={x.db} pct={Math.min(100, Math.round(r.db.pingMs * 2))} level={r.status.db} detail={`${r.db.driver} · ping ${r.db.pingMs} ms`} />
        </div>
        <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.note}</p>
      </Panel>
      {r.sql && (
        <Panel title={x.sql}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Meter label={x.connections} pct={r.sql.connectionsPct} level={r.sql.status.connections} detail={`${r.sql.connections} / ${r.sql.maxConnections} · ${r.sql.active} ${x.active}`} />
            <Meter label={x.cacheHit} pct={r.sql.cacheHitPct} level={r.sql.status.cacheHit} detail={x.cacheHint} />
            <div className="border border-[var(--ng-admin-border)] p-3 text-[12px]">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{x.longest}</p>
              <p className="mt-1 font-mono-tabular text-2xl font-bold">{r.sql.longestQuerySeconds} s</p>
              <Pill tone={levelTone[r.sql.status.longestQuery]}>{r.sql.status.longestQuery.toUpperCase()}</Pill>
            </div>
            <dl className="space-y-1 border border-[var(--ng-admin-border)] p-3 text-[12px]">
              {[
                [x.size, `${r.sql.sizeMb} MB`],
                [x.deadlocks, r.sql.deadlocks],
                [x.rollbacks, `${r.sql.rollbackPct}%`],
                [x.temp, `${r.sql.tempMb} MB`],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-2">
                  <dt className="text-[var(--ng-admin-text-muted)]">{k}</dt>
                  <dd className="font-mono-tabular">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="mt-4">
            <Table head={[x.table, 'MB', x.rows]} empty={false}>
              {r.sql.tables.map((tb) => (
                <tr key={tb.name}>
                  <Td mono>{tb.name}</Td>
                  <Td mono>{tb.mb}</Td>
                  <Td mono>{tb.rows.toLocaleString()}</Td>
                </tr>
              ))}
            </Table>
          </div>
        </Panel>
      )}
    </>
  );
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
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={f.latency} value={`${data.database.latencyMs} ms`} tone={data.database.latencyMs < 50 ? 'ok' : 'warn'} />
        <Stat label={f.uptime} value={uptime(data.process.uptimeSeconds)} />
        <Stat label={f.rss} value={`${data.process.rssMb} MB`} />
        <Stat label={f.pending} value={w.pending + w.retrying} tone={w.retrying ? 'warn' : 'neutral'} />
      </div>
      {data.runtime && <RuntimePanels r={data.runtime} />}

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
