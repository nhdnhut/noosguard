import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';

/* Console charts. Colors are roles (CSS vars --viz-*), never raw hex in marks.
   Verdicts use the reserved status palette (good / warning / critical /
   serious) and always ship with a legend + labels, so color is never the only
   channel. Every chart has a table view. */

export interface Series {
  key: string;
  label: string;
  color: string; // CSS color, normally var(--viz-*)
}

export type Row = { bucket: string } & Record<string, number | string>;

const num = (v: unknown) => Number(v ?? 0) || 0;

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return { ref, w };
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--ng-admin-text-secondary)]">
      {series.map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden="true" />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

function DataTable({ rows, series, formatX }: { rows: Row[]; series: Series[]; formatX: (b: string) => string }) {
  const { t } = useI18n();
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-[var(--ng-admin-card)] text-[10.5px] uppercase tracking-[0.05em] text-[var(--ng-admin-text-muted)]">
          <tr>
            <th className="py-1.5 pr-3 font-semibold">{t.console.analytics.time}</th>
            {series.map((s) => (
              <th key={s.key} className="py-1.5 pr-3 text-right font-semibold">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ng-admin-border)] font-mono-tabular text-[var(--ng-admin-text-secondary)]">
          {rows.map((r) => (
            <tr key={r.bucket}>
              <td className="py-1 pr-3">{formatX(r.bucket)}</td>
              {series.map((s) => (
                <td key={s.key} className="py-1 pr-3 text-right">
                  {num(r[s.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Stacked bars over time buckets. */
export function StackedBars({
  rows,
  series,
  formatX,
  height = 180,
  title,
  empty,
}: {
  rows: Row[];
  series: Series[];
  formatX: (bucket: string) => string;
  height?: number;
  title: string;
  empty: string;
}) {
  const { t } = useI18n();
  const { ref, w } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  const totals = rows.map((r) => series.reduce((a, s) => a + num(r[s.key]), 0));
  const max = niceMax(Math.max(0, ...totals));
  const padL = 34;
  const padB = 20;
  const plotW = w - padL - 4;
  const plotH = height - padB - 6;
  const slot = rows.length ? plotW / rows.length : plotW;
  const barW = Math.max(2, Math.min(28, slot - 2));
  const y = (v: number) => (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(plotW / 72))));

  return (
    <figure className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-semibold text-[var(--ng-admin-text)]">{title}</figcaption>
        <button
          type="button"
          onClick={() => setTable((v) => !v)}
          className="text-[11px] font-semibold text-[var(--ng-accent-text)] hover:underline"
        >
          {table ? t.console.analytics.hideTable : t.console.analytics.showTable}
        </button>
      </div>
      {series.length > 1 && <Legend series={series} />}
      <div ref={ref} className="relative mt-2">
        {rows.length === 0 ? (
          <p className="py-10 text-center text-xs text-[var(--ng-admin-text-muted)]">{empty}</p>
        ) : table ? (
          <DataTable rows={rows} series={series} formatX={formatX} />
        ) : (
          <>
            <svg width={w} height={height} role="img" aria-label={title} className="block">
              {ticks.map((v) => (
                <g key={v}>
                  <line x1={padL} x2={w - 2} y1={6 + plotH - y(v)} y2={6 + plotH - y(v)} stroke="var(--viz-grid)" strokeWidth="1" />
                  <text x={padL - 6} y={6 + plotH - y(v)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="var(--ng-admin-text-muted)">
                    {Math.round(v)}
                  </text>
                </g>
              ))}
              {rows.map((r, i) => {
                const x = padL + i * slot + (slot - barW) / 2;
                let acc = 0;
                const segs = series
                  .map((s) => ({ s, v: num(r[s.key]) }))
                  .filter((d) => d.v > 0);
                return (
                  <g key={r.bucket} opacity={hover === null || hover === i ? 1 : 0.45}>
                    {segs.map(({ s, v }, k) => {
                      const h = Math.max(1, y(v));
                      const top = 6 + plotH - y(acc) - h;
                      acc += v;
                      const isTop = k === segs.length - 1;
                      const rr = isTop ? Math.min(4, barW / 2, h) : 0;
                      // 2px surface gap between stacked segments (inset the bottom of upper ones).
                      const gap = k > 0 ? 2 : 0;
                      const hh = Math.max(1, h - gap);
                      const d = rr
                        ? `M${x},${top + hh} V${top + rr} Q${x},${top} ${x + rr},${top} H${x + barW - rr} Q${x + barW},${top} ${x + barW},${top + rr} V${top + hh} Z`
                        : `M${x},${top + hh} V${top} H${x + barW} V${top + hh} Z`;
                      return <path key={s.key} d={d} fill={s.color} />;
                    })}
                    {i % labelEvery === 0 && (
                      <text x={x + barW / 2} y={height - 5} textAnchor="middle" fontSize="10" fill="var(--ng-admin-text-muted)">
                        {formatX(r.bucket)}
                      </text>
                    )}
                    <rect
                      x={padL + i * slot}
                      y={0}
                      width={slot}
                      height={height}
                      fill="transparent"
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                    />
                  </g>
                );
              })}
            </svg>
            {hover !== null && rows[hover] && (
              <div
                role="status"
                className="pointer-events-none absolute top-1 z-10 min-w-[150px] rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] p-2.5 text-[11px] shadow-lg"
                style={{ left: Math.min(w - 160, Math.max(0, padL + hover * slot + slot / 2 - 75)) }}
              >
                <p className="mb-1 font-semibold text-[var(--ng-admin-text)]">{formatX(rows[hover].bucket)}</p>
                {series.map((s) => (
                  <p key={s.key} className="flex items-center justify-between gap-3 text-[var(--ng-admin-text-secondary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-[2px]" style={{ background: s.color }} aria-hidden="true" />
                      {s.label}
                    </span>
                    <span className="font-mono-tabular text-[var(--ng-admin-text)]">{num(rows[hover][s.key])}</span>
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </figure>
  );
}

/** Ranked horizontal bars (magnitude, single hue) with direct value labels. */
export function BarList({
  title,
  rows,
  empty,
  format = (v: number) => String(v),
  secondary,
}: {
  title: string;
  rows: Array<{ key: string; count: number | string; denied?: number | string }>;
  empty: string;
  format?: (v: number) => string;
  secondary?: (r: { key: string; count: number; denied: number }) => string | null;
}) {
  const data = useMemo(() => rows.map((r) => ({ key: r.key, count: num(r.count), denied: num(r.denied) })), [rows]);
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 text-sm font-semibold text-[var(--ng-admin-text)]">{title}</figcaption>
      {data.length === 0 ? (
        <p className="py-6 text-center text-xs text-[var(--ng-admin-text-muted)]">{empty}</p>
      ) : (
        <ul className="space-y-2.5">
          {data.map((d) => (
            <li key={d.key} className="text-xs">
              <div className="mb-1 flex items-baseline justify-between gap-3">
                <span className="truncate text-[var(--ng-admin-text-secondary)]">{d.key}</span>
                <span className="shrink-0 font-mono-tabular text-[var(--ng-admin-text)]">
                  {format(d.count)}
                  {secondary?.(d) ? <span className="ml-1.5 text-[var(--ng-admin-text-muted)]">{secondary(d)}</span> : null}
                </span>
              </div>
              <span className="block h-2 overflow-hidden rounded-full bg-[var(--viz-track)]">
                <span className="block h-full rounded-full bg-[var(--viz-series-1)]" style={{ width: `${(d.count / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
