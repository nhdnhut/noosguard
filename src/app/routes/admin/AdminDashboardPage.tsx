import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import type { WindowCounts, WindowPrediction } from '../../../console/api';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { ModeCard } from '../../../components/admin/ModeCard';
import { Callout, fill, LoadState, PageHeader, Panel, Pill, Stat, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface Overview {
  tenant: { id: string; slug: string; name: string };
  sessions: Record<string, string>;
  devices: { active: string };
  shield: { open_alerts: string; open_high: string };
  pulse: { blocks: string; challenges: string; attempts: string };
  policies: { awaiting_checker: string; drafts: string; active: string };
  ai: { predicted_class: 'normal' | 'review' | 'technical' | null; prediction: WindowPrediction & { counts?: WindowCounts }; window_end: string } | null;
  trend: Array<{ minute: string; allow: string; hold: string; deny: string }>;
}

function Trend({ rows, summary, empty }: { rows: Overview['trend']; summary: string; empty: string }) {
  if (rows.length === 0) return <p className="text-xs text-[var(--ng-admin-text-muted)]">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => Number(r.allow) + Number(r.hold) + Number(r.deny)));
  // A fixed 60 one-minute slots ending now, so sparse data keeps its place in time.
  const byMinute = new Map(rows.map((r) => [Math.floor(new Date(r.minute).getTime() / 60_000), r]));
  const nowMin = Math.floor(Date.now() / 60_000);
  const slots = Array.from({ length: 60 }, (_, i) => {
    const m = nowMin - 59 + i;
    return byMinute.get(m) ?? { minute: new Date(m * 60_000).toISOString(), allow: '0', hold: '0', deny: '0' };
  });
  return (
    <figure>
      <div className="relative flex h-32 items-end gap-[2px] border-b border-[var(--ng-admin-text)] bg-[linear-gradient(to_right,var(--viz-grid)_1px,transparent_1px)] bg-[length:calc(100%/12)_100%]" aria-hidden="true">
        {slots.map((r) => {
          const a = Number(r.allow);
          const h = Number(r.hold);
          const d = Number(r.deny);
          return (
            <div key={r.minute} className="flex h-full min-w-0 flex-1 flex-col-reverse" title={`${new Date(r.minute).toLocaleTimeString()} · ${a}/${h}/${d}`}>
              <span className="bg-[var(--viz-good)]" style={{ height: `${(a / max) * 100}%` }} />
              <span className="bg-[var(--viz-warning)]" style={{ height: `${(h / max) * 100}%` }} />
              <span className="bg-[var(--viz-critical)]" style={{ height: `${(d / max) * 100}%` }} />
              {a + h + d === 0 && <span className="h-[3px] bg-[var(--viz-track)]" />}
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between font-mono-tabular text-[10.5px] text-[var(--ng-admin-text-muted)]" aria-hidden="true">
        {[-60, -45, -30, -15, 0].map((m) => (
          <span key={m}>{`${m}′`}</span>
        ))}
      </div>
      <figcaption className="mt-2 text-xs text-[var(--ng-admin-text-muted)]">{summary}</figcaption>
    </figure>
  );
}

export default function AdminDashboardPage() {
  const { t, locale } = useI18n();
  const c = t.console;
  const tp = useTenantPath();
  const { data, error, loading, reload } = usePoll<Overview>(tp('/overview'), 4000);
  const cases = usePoll<{ counts: { overdue: number } }>(tp('/cases?status=active'), 60_000);

  useDocumentMeta({ title: `${c.dashboard.title} | NoosGuard Console`, description: c.dashboard.subtitle, canonicalPath: ROUTES.admin });

  const totals = (data?.trend ?? []).reduce(
    (acc, r) => ({ allow: acc.allow + Number(r.allow), hold: acc.hold + Number(r.hold), deny: acc.deny + Number(r.deny) }),
    { allow: 0, hold: 0, deny: 0 },
  );

  return (
    <div className="space-y-6">
      <PageHeader title={c.dashboard.title} subtitle={c.dashboard.subtitle} aside={<Pill tone="info">{c.common.live}</Pill>} />
      <ModeCard />
      {(cases.data?.counts.overdue ?? 0) > 0 && (
        <Callout tone="bad">
          {fill(c.cases.overdueBanner, { n: cases.data!.counts.overdue })}{' '}
          <Link to={`${ROUTES.adminCases}`} className="font-semibold underline">{c.cases.viewCases}</Link>
        </Callout>
      )}
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 [&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
            <Stat label={c.dashboard.kpis.sessions} value={data.sessions.sessions_24h} />
            <Stat label={c.dashboard.kpis.allow} value={data.sessions.allow_24h} tone="ok" />
            <Stat label={c.dashboard.kpis.hold} value={data.sessions.hold_24h} tone="warn" />
            <Stat label={c.dashboard.kpis.deny} value={data.sessions.deny_24h} tone="bad" />
            <Stat label={c.dashboard.kpis.pending} value={data.sessions.review_pending} tone={Number(data.sessions.review_pending) ? 'warn' : 'neutral'} />
            <Stat label={c.dashboard.kpis.devices} value={data.devices.active} tone="info" />
            <Stat label={c.dashboard.kpis.shield} value={data.shield.open_alerts} tone={Number(data.shield.open_high) ? 'bad' : 'neutral'} />
            <Stat label={c.dashboard.kpis.pulse} value={data.pulse.blocks} tone={Number(data.pulse.blocks) ? 'bad' : 'neutral'} />
            <Stat label={c.dashboard.kpis.policies} value={data.policies.active} tone={Number(data.policies.active) ? 'ai' : 'neutral'} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Panel title={c.dashboard.trendTitle}>
              <Trend rows={data.trend} empty={c.dashboard.trendEmpty} summary={fill(c.dashboard.trendSummary, totals)} />
            </Panel>
            <Panel
              title={c.dashboard.aiTitle}
              aside={
                data.ai?.predicted_class ? (
                  <Pill tone={verdictTone(data.ai.predicted_class)}>{c.windowClass[data.ai.predicted_class]}</Pill>
                ) : undefined
              }
            >
              {!data.ai ? (
                <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.dashboard.aiEmpty}</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {(['normal', 'review', 'technical'] as const).map((k) => {
                    const p = data.ai!.prediction.probabilities[k];
                    return (
                      <div key={k} className="flex items-center gap-3">
                        <span className="w-24 shrink-0 text-[var(--ng-admin-text-secondary)]">{c.windowClass[k]}</span>
                        <span className="h-2 flex-1 overflow-hidden bg-[var(--ng-admin-elevated)]">
                          <span
                            className={`block h-full ${k === 'normal' ? 'bg-emerald-500' : k === 'review' ? 'bg-amber-500' : 'bg-rose-500'}`}
                            style={{ width: `${(p * 100).toFixed(1)}%` }}
                          />
                        </span>
                        <span className="w-12 text-right font-mono-tabular">{(p * 100).toFixed(1)}%</span>
                      </div>
                    );
                  })}
                  <p className="pt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                    {new Date(data.ai.window_end).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US')}
                  </p>
                </div>
              )}
              <Link
                to={ROUTES.adminAi}
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline"
              >
                {c.dashboard.queueLink} <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
