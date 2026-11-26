import { useState } from 'react';
import { ChartLineUp, Pause, Play, Table } from '@phosphor-icons/react';
import { ADMIN_TREND_SERIES } from '../../config/adminDemoData';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { StatusBadge } from '../common/StatusBadge';

export function AccessibleTrendChart() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { dashboard } = t.admin;
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [frozen, setFrozen] = useState(true);
  const isDark = adminTheme === 'dark';

  const width = 680;
  const height = 220;
  const padX = 44;
  const padY = 24;
  const maxVal = 40;

  const toX = (index: number) =>
    padX + (index * (width - padX * 2)) / Math.max(1, ADMIN_TREND_SERIES.length - 1);
  const toY = (val: number) => height - padY - (val / maxVal) * (height - padY * 2);

  const buildPolyline = (key: 'normal' | 'review' | 'technical') =>
    ADMIN_TREND_SERIES.map((pt, i) => `${toX(i)},${toY(pt[key])}`).join(' ');

  const gridStroke = isDark ? 'rgba(148, 163, 184, 0.2)' : '#E5E7EB';
  const labelFill = isDark ? '#9CA3AF' : '#6B7280';

  return (
    <section className="cf-admin-panel rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ng-admin-border)] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold text-[var(--ng-admin-text)]">
              {dashboard.chartTitle}
            </h2>
            <StatusBadge variant="DEMO" surface={adminTheme} />
          </div>
          <p className="mt-1 text-xs text-[var(--ng-admin-text-muted)]">
            {dashboard.chartSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFrozen((prev) => !prev)}
            aria-pressed={frozen}
            className="cf-admin-keycap inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[var(--ng-admin-text)]"
          >
            {frozen ? (
              <Play size={13} aria-hidden="true" />
            ) : (
              <Pause size={13} aria-hidden="true" />
            )}
            <span>{dashboard.chartFreezeToggle}</span>
          </button>

          <div className="inline-flex gap-1 rounded-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              aria-pressed={viewMode === 'chart'}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                viewMode === 'chart'
                  ? 'cf-admin-keycap-active text-[#061826]'
                  : 'cf-admin-keycap text-[var(--ng-admin-text-muted)]'
              }`}
            >
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <ChartLineUp size={14} aria-hidden="true" />
                <span>{dashboard.chartModeGraphic}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                viewMode === 'table'
                  ? 'cf-admin-keycap-active text-[#061826]'
                  : 'cf-admin-keycap text-[var(--ng-admin-text-muted)]'
              }`}
            >
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <Table size={14} aria-hidden="true" />
                <span>{dashboard.chartModeTable}</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'chart' ? (
        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="min-w-[520px] w-full"
            role="img"
            aria-label={dashboard.chartTitle}
          >
            {[0, 10, 20, 30, 40].map((tick) => {
              const y = toY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={width - padX}
                    y2={y}
                    stroke={gridStroke}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padX - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill={labelFill}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            <polyline
              fill="none"
              stroke="#059669"
              strokeWidth="2.4"
              points={buildPolyline('normal')}
            />
            <polyline
              fill="none"
              stroke="#D97706"
              strokeWidth="2.4"
              strokeDasharray="6 3"
              points={buildPolyline('review')}
            />
            <polyline
              fill="none"
              stroke="#E11D48"
              strokeWidth="2.4"
              strokeDasharray="2 3"
              points={buildPolyline('technical')}
            />

            {ADMIN_TREND_SERIES.map((pt, i) => {
              const x = toX(i);
              return (
                <g key={pt.windowLabel}>
                  <circle cx={x} cy={toY(pt.normal)} r="4" fill="#059669" />
                  <polygon
                    points={`${x},${toY(pt.review) - 5} ${x + 5},${toY(pt.review)} ${x},${toY(pt.review) + 5} ${x - 5},${toY(pt.review)}`}
                    fill="#D97706"
                  />
                  <rect
                    x={x - 3.5}
                    y={toY(pt.technical) - 3.5}
                    width="7"
                    height="7"
                    fill="#E11D48"
                  />
                  <text
                    x={x}
                    y={height - 6}
                    textAnchor="middle"
                    fill={labelFill}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pt.windowLabel}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--ng-admin-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
              {t.common.statuses.normal}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rotate-45 bg-amber-600" aria-hidden="true" />
              {t.common.statuses.review}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-rose-600" aria-hidden="true" />
              {t.common.statuses.technical}
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left font-mono-tabular text-xs">
            <thead>
              <tr className="border-b border-[var(--ng-admin-border)] text-[var(--ng-admin-text-muted)]">
                <th className="py-2 pr-4">Window (UTC+7)</th>
                <th className="py-2 pr-4">{t.common.statuses.normal}</th>
                <th className="py-2 pr-4">{t.common.statuses.review}</th>
                <th className="py-2">{t.common.statuses.technical}</th>
              </tr>
            </thead>
            <tbody>
              {ADMIN_TREND_SERIES.map((pt) => (
                <tr key={pt.windowLabel} className="border-b border-[var(--ng-admin-border)]/60">
                  <td className="py-2 pr-4 font-semibold text-[var(--ng-admin-text)]">
                    {pt.windowLabel}
                  </td>
                  <td className="py-2 pr-4 text-emerald-600">{pt.normal}</td>
                  <td className="py-2 pr-4 text-amber-600">{pt.review}</td>
                  <td className="py-2 text-rose-600">{pt.technical}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
