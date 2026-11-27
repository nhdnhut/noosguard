import { useState } from 'react';
import { BarList, StackedBars, type Row } from '../../../console/charts';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { fmtMoney, LoadState, PageHeader, Panel, Pill, Stat } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type Range = '1h' | '24h' | '7d' | '30d';

export interface AnalyticsData {
  range: Range;
  series: { decisions: Row[]; payments: Row[]; pulse: Row[]; shield: Row[] };
  totals: Record<string, number>;
  valueByCurrency: Array<{ currency: string; sessions: number; allowed: number; held: number; denied: number }>;
  breakdowns: {
    byBrand: Array<{ key: string; count: number; denied: number }>;
    byIssuer: Array<{ key: string; count: number; denied: number }>;
    topReasons: Array<{ key: string; count: number }>;
  };
}

export function useBucketFormat(range: Range) {
  const { locale } = useI18n();
  const loc = locale === 'vi' ? 'vi-VN' : 'en-US';
  return (b: string) => {
    const d = new Date(b);
    return range === '1h' || range === '24h'
      ? d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(loc, { day: '2-digit', month: '2-digit', ...(range === '7d' ? { hour: '2-digit' } : {}) });
  };
}

export function useSeries() {
  const { t } = useI18n();
  const s = t.console.analytics.series;
  return {
    decisions: [
      { key: 'allow', label: s.allow, color: 'var(--viz-good)' },
      { key: 'hold', label: s.hold, color: 'var(--viz-warning)' },
      { key: 'deny', label: s.deny, color: 'var(--viz-critical)' },
      { key: 'pending', label: s.pending, color: 'var(--viz-neutral)' },
    ],
    payments: [
      { key: 'approved', label: s.approved, color: 'var(--viz-good)' },
      { key: 'declined', label: s.declined, color: 'var(--viz-critical)' },
      { key: 'gateway_error', label: s.gateway_error, color: 'var(--viz-serious)' },
    ],
    pulse: [
      { key: 'block', label: s.block, color: 'var(--viz-critical)' },
      { key: 'challenge', label: s.challenge, color: 'var(--viz-warning)' },
    ],
    shield: [{ key: 'alerts', label: s.alerts, color: 'var(--viz-serious)' }],
  };
}

export default function AdminAnalyticsPage() {
  const { t, locale } = useI18n();
  const a = t.console.analytics;
  const tp = useTenantPath();
  const [range, setRange] = useState<Range>('24h');
  const { data, error, loading, reload } = usePoll<AnalyticsData>(tp(`/analytics?range=${range}`), 10000);
  const fx = useBucketFormat(range);
  const series = useSeries();
  // Values are summed per currency; the busiest currency is shown, others listed beneath.
  const value = (k: 'allowed' | 'held' | 'denied') => {
    const v = data?.valueByCurrency ?? [];
    if (!v.length) return fmtMoney(0, 'USD', locale);
    return (
      <span className="block">
        {fmtMoney(v[0][k], v[0].currency, locale)}
        {v.slice(1).map((o) => (
          <span key={o.currency} className="block text-xs font-normal text-[var(--ng-admin-text-muted)]">
            + {fmtMoney(o[k], o.currency, locale)}
          </span>
        ))}
      </span>
    );
  };

  useDocumentMeta({ title: `${a.title} | NoosGuard Console`, description: a.subtitle, canonicalPath: ROUTES.adminAnalytics });

  const tt = data?.totals;
  const approvalRate = tt && tt.paymentEvents ? `${((tt.approved / tt.paymentEvents) * 100).toFixed(1)}%` : '—';

  return (
    <div className="space-y-6">
      <PageHeader
        title={a.title}
        subtitle={a.subtitle}
        aside={
          <div className="flex flex-wrap items-center gap-2">
          <a
            href={tp(`/api/export/sessions.csv?range=${range === '1h' ? '24h' : range}`)}
            className="cf-admin-keycap inline-flex min-h-[32px] items-center px-3 text-xs font-semibold"
            download
          >
            {t.console.ops.exportCsv}
          </a>
          <div role="group" aria-label={a.title} className="inline-flex gap-1 rounded-lg border border-[var(--ng-admin-border)] p-0.5 text-xs">
            {(['1h', '24h', '7d', '30d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1.5 font-semibold ${range === r ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-muted)]'}`}
              >
                {a.ranges[r]}
              </button>
            ))}
          </div>
          </div>
        }
      />
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data && tt && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={a.totals.sessions} value={tt.sessions} />
            <Stat label={a.totals.allowed} value={value('allowed')} tone="ok" />
            <Stat label={a.totals.held} value={value('held')} tone="warn" />
            <Stat label={a.totals.denied} value={value('denied')} tone="bad" />
            <Stat label={a.totals.approvalRate} value={approvalRate} />
            <Stat label={a.totals.blocks} value={tt.pulseBlocks} tone={tt.pulseBlocks ? 'bad' : 'neutral'} />
            <Stat label={a.totals.customers} value={tt.customers} tone="info" />
            <Stat label={a.totals.cards} value={tt.cards} tone="info" />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel>
              <StackedBars title={a.decisions} rows={data.series.decisions} series={series.decisions} formatX={fx} empty={a.empty} />
            </Panel>
            <Panel>
              <StackedBars title={a.payments} rows={data.series.payments} series={series.payments} formatX={fx} empty={a.empty} />
            </Panel>
            <Panel>
              <StackedBars title={a.blocks} rows={data.series.pulse} series={series.pulse} formatX={fx} empty={a.empty} height={150} />
            </Panel>
            <Panel>
              <StackedBars title={a.alerts} rows={data.series.shield} series={series.shield} formatX={fx} empty={a.empty} height={150} />
            </Panel>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel>
              <BarList
                title={a.byBrand}
                rows={data.breakdowns.byBrand}
                empty={a.empty}
                secondary={(r) => (r.denied ? `${r.denied} ✕` : null)}
              />
            </Panel>
            <Panel>
              <BarList title={a.byIssuer} rows={data.breakdowns.byIssuer} empty={a.empty} secondary={(r) => (r.denied ? `${r.denied} ✕` : null)} />
            </Panel>
            <Panel title={a.reasons}>
              {data.breakdowns.topReasons.length === 0 ? (
                <p className="text-xs text-[var(--ng-admin-text-muted)]">{a.empty}</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {data.breakdowns.topReasons.map((r) => (
                    <li key={r.key} className="flex items-center justify-between gap-3">
                      <code className="truncate font-mono-tabular text-[var(--ng-admin-text-secondary)]">{r.key}</code>
                      <Pill>{r.count}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
