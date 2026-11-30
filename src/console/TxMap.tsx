import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { geoCentroid, geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { Topology } from 'topojson-specification';
import world from 'world-atlas/countries-110m.json';
import { useI18n } from '../i18n/I18nProvider';
import { NUMERIC_TO_ALPHA2 } from './isoCountries';
import { usePoll } from './usePoll';
import type { GeoLink } from './GeoMap';

// The map code loads on demand; one retry covers a flaky connection, then a
// clear message with a reload button instead of a broken page.
const GeoMap = lazy(() =>
  import('./GeoMap')
    .catch(() => new Promise<typeof import('./GeoMap')>((ok, fail) => setTimeout(() => import('./GeoMap').then(ok, fail), 1500)))
    .then((m) => ({ default: m.GeoMap }))
    .catch(() => ({
      default: () => (
        <div className="flex h-[520px] flex-col items-center justify-center gap-3 bg-[#08101f] text-sm text-white/80">
          <p>Map could not load · Không tải được bản đồ</p>
          <button type="button" className="border border-white/40 px-3 py-1.5 text-xs font-semibold hover:bg-white/10" onClick={() => window.location.reload()}>
            ↻
          </button>
        </div>
      ),
    })),
);
const hasWebgl = (() => {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();
import { fill, fmtMoney, fmtTime, LoadState, Panel, Pill, Table, Td, verdictTone } from './ui';

/* Transaction map. Countries shaded by volume (one hue); city clusters as
   circles coloured by the strongest decision there (deny > review > allow,
   palette law); arcs from where the shopper was to where the card was issued,
   drawn only when they differ. Everything comes from real sessions. */

interface Counts {
  sessions: number;
  allow: number;
  hold: number;
  deny: number;
}
interface MapPayload {
  range: string;
  totals: { sessions: number; located: number; mismatch: number };
  countries: Array<Counts & { country: string }>;
  points: Array<Counts & { country: string; city: string | null; lat: number; lon: number }>;
  arcs: Array<Counts & { from: string; to: string }>;
  links: GeoLink[];
}
interface SessionRow {
  id: string;
  tenant: string;
  order_ref: string;
  amount_cents: number;
  currency: string;
  verdict: string | null;
  review_status: string | null;
  livemode: boolean;
  geo_city: string | null;
  card_country: string | null;
  card_brand: string | null;
  card_last4: string | null;
  created_at: string;
}

const W = 960;
const H = 500;
const land = feature(world as unknown as Topology, (world as unknown as Topology).objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
const projection = geoEqualEarth().fitExtent(
  [
    [8, 8],
    [W - 8, H - 8],
  ],
  { type: 'Sphere' },
);
const path = geoPath(projection);
const centroids = new Map<string, [number, number]>();
for (const f of land.features) {
  const a2 = NUMERIC_TO_ALPHA2[String(f.id).padStart(3, '0')];
  if (a2) centroids.set(a2, geoCentroid(f) as [number, number]);
}
const tone = (c: Counts) => (c.deny ? 'var(--ng-deny)' : c.hold ? 'var(--ng-review)' : 'var(--ng-allow)');

export function TxMap({ base, sessionHref, extraQuery = '', controls }: { base: string; sessionHref: (id: string) => string; extraQuery?: string; controls?: React.ReactNode }) {
  const { t, locale } = useI18n();
  const m = t.console.map;
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('7d');
  const [verdict, setVerdict] = useState<'' | 'ALLOW' | 'REVIEW' | 'DENY'>('');
  const [view, setView] = useState<'map' | 'table'>('map');
  const [pick, setPick] = useState<{ country: string; city: string | null } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [proj, setProj] = useState<'globe' | 'mercator'>('globe');
  const [focus, setFocus] = useState<{ lon: number; lat: number; zoom: number; key: number } | null>(null);
  const sep = base.includes('?') ? '&' : '?';
  const q = `range=${range}${verdict ? `&verdict=${verdict}` : ''}${extraQuery}`;
  const { data, error, loading, reload } = usePoll<MapPayload>(`${base}/map${sep}${q}`, 30_000);
  const list = usePoll<{ sessions: SessionRow[] }>(
    pick ? `${base}/map/sessions${sep}${q}&country=${pick.country}${pick.city ? `&city=${encodeURIComponent(pick.city)}` : ''}` : null,
    0,
  );

  const byCountry = useMemo(() => new Map((data?.countries ?? []).map((c) => [c.country, c])), [data]);
  const maxCountry = Math.max(1, ...(data?.countries ?? []).map((c) => c.sessions));
  const maxPoint = Math.max(1, ...(data?.points ?? []).map((p) => p.sessions));
  const maxArc = Math.max(1, ...(data?.arcs ?? []).map((a) => a.sessions));
  const name = (a2: string) => {
    try {
      return new Intl.DisplayNames([locale === 'vi' ? 'vi' : 'en'], { type: 'region' }).of(a2) ?? a2;
    } catch {
      return a2;
    }
  };
  const glHover = (h: { kind: 'point' | 'arc' | 'link'; i: number } | null) => {
    if (!h || !data) return setHover(null);
    if (h.kind === 'point') {
      const p = data.points[h.i];
      return p && setHover(`${p.city ?? name(p.country)} · ${fill(m.tip, { n: p.sessions, a: p.allow, h: p.hold, d: p.deny })}`);
    }
    if (h.kind === 'arc') {
      const a = data.arcs[h.i];
      return a && setHover(`${name(a.from)} → ${name(a.to)} · ${m.arcLegend} · ${fill(m.tip, { n: a.sessions, a: a.allow, h: a.hold, d: a.deny })}`);
    }
    const l = data.links[h.i];
    return l && setHover(fill(m.linkTip, { a: l.from_city || name(l.from_country), b: l.to_city || name(l.to_country), n: l.shared, kind: l.kind === 'card' ? m.linkCard : m.linkAccount, s: l.sessions, d: l.deny }));
  };
  const pct = (n: number, d: number) => (!d ? '—' : n && n / d < 0.01 ? '<1%' : `${Math.round((n / d) * 100)}%`);

  const seg = <T extends string>(value: T, options: Array<[T, string]>, onChange: (v: T) => void, label: string) => (
    <div role="radiogroup" aria-label={label} className="inline-flex border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)]">
      {options.map(([v, l]) => (
        <button
          key={v || 'all'}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`px-3 py-1.5 text-xs font-semibold ${value === v ? 'bg-[var(--ng-admin-text)] text-[var(--ng-admin-card)]' : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {seg(range, [['24h', '24h'], ['7d', m.d7], ['30d', m.d30]], setRange, m.range)}
        {seg(verdict, [['', m.all], ['ALLOW', m.allow], ['REVIEW', m.review], ['DENY', m.deny]], setVerdict, m.verdict)}
        {controls}
        <span className="ml-auto">{seg(view, [['map', m.mapView], ['table', m.tableView]], setView, m.view)}</span>
      </div>

      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          <dl className="grid grid-cols-2 sm:grid-cols-4 border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)]">
            {(
              [
                [m.sessions, String(data.totals.sessions)],
                [m.located, `${data.totals.located} · ${pct(data.totals.located, data.totals.sessions)}`],
                [m.mismatch, String(data.totals.mismatch)],
                [m.links, String((data.links ?? []).length)],
              ] as const
            ).map(([k, v], i) => (
              <div key={k} className={`p-3 ${i ? 'border-l border-[var(--ng-admin-border)]' : ''}`}>
                <dt className="text-[11px] text-[var(--ng-admin-text-muted)]">{k}</dt>
                <dd className="mt-0.5 font-mono-tabular text-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {data.totals.sessions > 0 && data.totals.located === 0 && <p className="text-xs text-[var(--ng-admin-text-muted)]">{m.noGeo}</p>}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Panel title={m.title}>
              {view === 'map' ? (
                <div className="relative -m-4">
                  {hasWebgl ? (
                    <>
                      <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-2">
                        {seg(proj, [['globe', m.globe], ['mercator', m.flat]], setProj, m.projection)}
                        <div className="inline-flex border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)]">
                          <button type="button" className="px-3 py-1.5 text-xs font-semibold hover:bg-[var(--ng-admin-hover)]" onClick={() => setFocus({ lon: 106.2, lat: 15.8, zoom: 4.3, key: Date.now() })}>
                            {m.focusVn}
                          </button>
                          <button type="button" className="border-l border-[var(--ng-admin-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--ng-admin-hover)]" onClick={() => setFocus({ lon: 60, lat: 20, zoom: 1.3, key: Date.now() })}>
                            {m.focusWorld}
                          </button>
                        </div>
                      </div>
                      <Suspense fallback={<div className="h-[520px] animate-pulse bg-[#08101f]" aria-hidden="true" />}>
                        <GeoMap
                          data={{ countries: data.countries, points: data.points, arcs: data.arcs, links: data.links ?? [] }}
                          projection={proj}
                          focus={focus}
                          label={fill(m.aria, { n: data.totals.located })}
                          onHover={glHover}
                          onPick={(p) => setPick({ country: p.country, city: p.city })}
                        />
                      </Suspense>
                    </>
                  ) : (
                  <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={fill(m.aria, { n: data.totals.located })} className="block h-auto w-full bg-[var(--ng-admin-elevated)]">
                    <path d={path(geoGraticule10()) ?? ''} fill="none" stroke="var(--ng-admin-border)" strokeWidth={0.5} />
                    {land.features.map((f) => {
                      const a2 = NUMERIC_TO_ALPHA2[String(f.id).padStart(3, '0')];
                      const c = a2 ? byCountry.get(a2) : undefined;
                      const k = c ? 0.12 + 0.6 * Math.sqrt(c.sessions / maxCountry) : 0;
                      return (
                        <path
                          key={String(f.id)}
                          d={path(f) ?? ''}
                          fill={c ? 'var(--ng-accent)' : 'var(--ng-admin-card)'}
                          fillOpacity={c ? k : 1}
                          stroke="var(--ng-admin-border)"
                          strokeWidth={0.5}
                          className={c ? 'cursor-pointer' : ''}
                          onMouseEnter={() => c && setHover(`${name(a2)} · ${fill(m.tip, { n: c.sessions, a: c.allow, h: c.hold, d: c.deny })}`)}
                          onMouseLeave={() => setHover(null)}
                          onClick={() => c && setPick({ country: a2, city: null })}
                        />
                      );
                    })}
                    {data.arcs.map((a) => {
                      const from = data.points.find((p) => p.country === a.from);
                      const s = from ? projection([from.lon, from.lat]) : centroids.has(a.from) ? projection(centroids.get(a.from)!) : null;
                      const e = centroids.has(a.to) ? projection(centroids.get(a.to)!) : null;
                      if (!s || !e) return null;
                      const mx = (s[0] + e[0]) / 2;
                      const my = (s[1] + e[1]) / 2 - Math.hypot(e[0] - s[0], e[1] - s[1]) * 0.25;
                      return (
                        <path
                          key={`${a.from}-${a.to}`}
                          d={`M${s[0]},${s[1]} Q${mx},${my} ${e[0]},${e[1]}`}
                          fill="none"
                          stroke={a.deny ? 'var(--ng-deny)' : 'var(--ng-review)'}
                          strokeWidth={1 + 2 * (a.sessions / maxArc)}
                          strokeOpacity={0.75}
                          strokeDasharray="4 3"
                        >
                          <title>{`${name(a.from)} → ${name(a.to)} · ${fill(m.tip, { n: a.sessions, a: a.allow, h: a.hold, d: a.deny })}`}</title>
                        </path>
                      );
                    })}
                    {data.points.map((p) => {
                      const xy = projection([p.lon, p.lat]);
                      if (!xy) return null;
                      return (
                        <circle
                          key={`${p.country}-${p.city}-${p.lat}-${p.lon}`}
                          cx={xy[0]}
                          cy={xy[1]}
                          r={3 + 11 * Math.sqrt(p.sessions / maxPoint)}
                          fill={tone(p)}
                          fillOpacity={0.85}
                          stroke="var(--ng-admin-card)"
                          strokeWidth={1.5}
                          className="cursor-pointer"
                          onMouseEnter={() => setHover(`${p.city ?? name(p.country)} · ${fill(m.tip, { n: p.sessions, a: p.allow, h: p.hold, d: p.deny })}`)}
                          onMouseLeave={() => setHover(null)}
                          onClick={() => setPick({ country: p.country, city: p.city })}
                        />
                      );
                    })}
                  </svg>
                  )}
                  <p aria-live="polite" className="min-h-[34px] border-t border-[var(--ng-admin-border)] px-4 py-2 font-mono-tabular text-[11.5px] text-[var(--ng-admin-text-secondary)]">
                    {hover ?? m.hint}
                  </p>
                  <div className="flex flex-wrap gap-4 border-t border-[var(--ng-admin-border)] px-4 py-2 text-[11px] text-[var(--ng-admin-text-muted)]">
                    {(
                      [
                        ['var(--ng-allow)', m.allow],
                        ['var(--ng-review)', m.review],
                        ['var(--ng-deny)', m.deny],
                      ] as const
                    ).map(([c, l]) => (
                      <span key={l} className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} aria-hidden="true" /> {l}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1.5">
                      <svg width="22" height="8" aria-hidden="true">
                        <path d="M1 7 Q11 -2 21 7" fill="none" stroke="var(--ng-review)" strokeWidth="1.5" strokeDasharray="3 2" />
                      </svg>
                      {m.arcLegend}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <svg width="22" height="8" aria-hidden="true">
                        <path d="M1 7 Q11 -2 21 7" fill="none" stroke="#60a5fa" strokeWidth="2" />
                      </svg>
                      {m.linkLegend}
                    </span>
                  </div>
                </div>
              ) : (
                <Table head={[m.country, m.sessions, m.allow, m.review, m.deny, m.denyRate]} empty={data.countries.length ? false : m.empty}>
                  {data.countries.map((c) => (
                    <tr key={c.country} className="cursor-pointer hover:bg-[var(--ng-admin-hover)]" onClick={() => setPick({ country: c.country, city: null })}>
                      <Td>
                        <button type="button" className="font-semibold hover:underline" onClick={() => setPick({ country: c.country, city: null })}>
                          {name(c.country)}
                        </button>
                      </Td>
                      <Td mono>{c.sessions}</Td>
                      <Td mono>{c.allow}</Td>
                      <Td mono>{c.hold}</Td>
                      <Td mono>{c.deny}</Td>
                      <Td mono>{pct(c.deny, c.sessions)}</Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Panel>

            <Panel title={pick ? `${pick.city ? `${pick.city}, ` : ''}${name(pick.country)}` : m.top}>
              {pick ? (
                list.data ? (
                  <ul className="-my-2 divide-y divide-[var(--ng-admin-border)]">
                    {list.data.sessions.map((s) => (
                      <li key={s.id} className="py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <Link to={sessionHref(s.id)} className="font-mono-tabular font-semibold hover:underline">{s.order_ref}</Link>
                          <Pill tone={verdictTone(s.review_status === 'REJECTED' ? 'REJECTED' : s.verdict)}>{s.review_status ?? s.verdict ?? '—'}</Pill>
                        </div>
                        <div className="mt-0.5 flex flex-wrap justify-between gap-2 text-[var(--ng-admin-text-muted)]">
                          <span>{s.tenant}{s.geo_city ? ` · ${s.geo_city}` : ''}</span>
                          <span className="font-mono-tabular">{fmtMoney(s.amount_cents, s.currency, locale)}</span>
                        </div>
                        <div className="text-[var(--ng-admin-text-muted)]">
                          {fmtTime(s.created_at, locale)}
                          {s.card_country && s.card_country !== pick.country && <span className="ml-1 text-[var(--ng-review)]">· {fill(m.cardFrom, { c: name(s.card_country) })}</span>}
                        </div>
                      </li>
                    ))}
                    {list.data.sessions.length === 0 && <li className="py-2 text-xs text-[var(--ng-admin-text-muted)]">{m.empty}</li>}
                  </ul>
                ) : (
                  <LoadState loading={list.loading} error={list.error} onRetry={list.reload} />
                )
              ) : (
                <ol className="-my-2 divide-y divide-[var(--ng-admin-border)]">
                  {data.countries.slice(0, 12).map((c) => (
                    <li key={c.country}>
                      <button type="button" onClick={() => setPick({ country: c.country, city: null })} className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs hover:underline">
                        <span className="font-semibold">{name(c.country)}</span>
                        <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">
                          {c.sessions} · {c.deny ? <span className="text-[var(--ng-deny)]">{fill(m.denied, { n: c.deny })}</span> : m.noDeny}
                        </span>
                      </button>
                    </li>
                  ))}
                  {data.countries.length === 0 && <li className="py-2 text-xs text-[var(--ng-admin-text-muted)]">{m.empty}</li>}
                </ol>
              )}
              {pick && (
                <button type="button" className="mt-3 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline" onClick={() => setPick(null)}>
                  ← {m.top}
                </button>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

