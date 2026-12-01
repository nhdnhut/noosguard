import { useState } from 'react';
import { BarList, StackedBars, type Row } from '../../../console/charts';
import { usePoll } from '../../../console/usePoll';
import { fill, LoadState, PageHeader, Panel } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { Chips } from './opsKit';

/* Admin site → Analytics: sign-ups, traffic, payments, API and AI use per
   day, each KPI against the previous period of the same length. Traffic is
   counted by a cookie-less beacon (views, and visitors as a daily hash). */

type Kpi = { value: number; previous: number };
interface Data {
  days: number;
  kpis: Record<'businesses' | 'people' | 'views' | 'visitors' | 'payments' | 'activeBusinesses' | 'api' | 'ai', Kpi>;
  series: { signups: Row[]; traffic: Row[]; payments: Row[]; api: Row[]; ai: Row[] };
  topPages: Array<{ area: string; path: string; views: number }>;
  byArea: Array<{ area: string; views: number; visitors: number }>;
}

function KpiTile({ label, k, locale }: { label: string; k: Kpi; locale: string }) {
  const { t } = useI18n();
  const x = t.platform.analytics;
  const delta = k.previous ? Math.round(((k.value - k.previous) / k.previous) * 100) : null;
  return (
    <div className="cf-admin-panel p-4">
      <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{label}</p>
      <p className="mt-1 font-mono-tabular text-3xl font-bold">{k.value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')}</p>
      <p className="mt-1 text-[11.5px] text-[var(--ng-admin-text-muted)]">
        {delta == null ? (
          x.noPrevious
        ) : (
          <span className={delta > 0 ? 'text-[var(--ng-allow)]' : delta < 0 ? 'text-[var(--ng-deny)]' : ''}>
            {delta > 0 ? '▲' : delta < 0 ? '▼' : '■'} {Math.abs(delta)}% {fill(x.vsPrevious, { n: k.previous.toLocaleString() })}
          </span>
        )}
      </p>
    </div>
  );
}

export default function OpsAnalyticsPage() {
  const { t, locale } = useI18n();
  const x = t.platform.analytics;
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const { data, error, loading, reload } = usePoll<Data>(`/ops/analytics?days=${days}`, 60_000);
  useDocumentMeta({ title: `${x.title} | NoosGuard`, description: x.subtitle, canonicalPath: '/ops/analytics' });
  const fx = (b: string) => new Date(`${b}T00:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', { day: '2-digit', month: '2-digit' });

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} />
      <Chips value={days} onChange={(v) => v && setDays(v)} options={(['7', '30', '90'] as const).map((d) => ({ value: d, label: fill(x.days, { n: d }) }))} />
      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile label={x.kpi.businesses} k={data.kpis.businesses} locale={locale} />
            <KpiTile label={x.kpi.visitors} k={data.kpis.visitors} locale={locale} />
            <KpiTile label={x.kpi.payments} k={data.kpis.payments} locale={locale} />
            <KpiTile label={x.kpi.activeBusinesses} k={data.kpis.activeBusinesses} locale={locale} />
            <KpiTile label={x.kpi.people} k={data.kpis.people} locale={locale} />
            <KpiTile label={x.kpi.views} k={data.kpis.views} locale={locale} />
            <KpiTile label={x.kpi.api} k={data.kpis.api} locale={locale} />
            <KpiTile label={x.kpi.ai} k={data.kpis.ai} locale={locale} />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title={x.signupsTitle}>
              <StackedBars
                title={x.signupsChart}
                rows={data.series.signups}
                series={[
                  { key: 'businesses', label: x.s.businesses, color: 'var(--viz-series-1)' },
                  { key: 'noosid', label: x.s.noosid, color: 'var(--viz-neutral)' },
                ]}
                formatX={fx}
                empty={x.empty}
              />
            </Panel>
            <Panel title={x.trafficTitle}>
              <StackedBars title={x.trafficChart} rows={data.series.traffic} series={[{ key: 'visitors', label: x.s.visitors, color: 'var(--viz-series-1)' }]} formatX={fx} empty={x.emptyTraffic} />
              <div className="mt-4">
                <BarList
                  title={x.byArea}
                  empty={x.emptyTraffic}
                  rows={data.byArea.map((a) => ({ key: `${x.areas[a.area as 'site'] ?? a.area} · ${fill(x.visitorsN, { n: a.visitors })}`, count: a.views }))}
                />
              </div>
            </Panel>
            <Panel title={x.paymentsTitle}>
              <StackedBars
                title={x.paymentsChart}
                rows={data.series.payments}
                series={[
                  { key: 'ALLOW', label: x.s.allow, color: 'var(--viz-good)' },
                  { key: 'HOLD', label: x.s.hold, color: 'var(--viz-warning)' },
                  { key: 'DENY', label: x.s.deny, color: 'var(--viz-critical)' },
                ]}
                formatX={fx}
                empty={x.empty}
              />
            </Panel>
            <Panel title={x.apiTitle}>
              <StackedBars
                title={x.apiChart}
                rows={data.series.api}
                series={[
                  { key: 'ok', label: x.s.ok, color: 'var(--viz-series-1)' },
                  { key: 'errors', label: x.s.errors, color: 'var(--viz-critical)' },
                ]}
                formatX={fx}
                empty={x.empty}
              />
            </Panel>
            <Panel title={x.aiTitle}>
              <StackedBars
                title={x.aiChart}
                rows={data.series.ai}
                series={[
                  { key: 'questions', label: x.s.questions, color: 'var(--viz-series-1)' },
                  { key: 'staff', label: x.s.staff, color: 'var(--viz-neutral)' },
                ]}
                formatX={fx}
                empty={x.empty}
              />
            </Panel>
            <Panel title={x.topPages}>
              <BarList title={x.topPagesChart} empty={x.emptyTraffic} rows={data.topPages.map((p) => ({ key: `${x.areas[p.area as 'site'] ?? p.area} ${p.path}`, count: p.views }))} />
            </Panel>
          </div>
          <p className="text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.privacy}</p>
        </>
      )}
    </div>
  );
}
