import { useEffect, useState } from 'react';
import { fill } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface Target {
  name: string;
  up: boolean | null;
  lastCheckedAt: string | null;
  uptime24h: number | null;
  uptime7d: number | null;
  avgMs24h: number | null;
  recent: Array<{ ok: boolean; ms: number | null; at: string }>;
}

/** Public status: real checks of every address, every 10 minutes. */
export default function StatusPage() {
  const { t, locale } = useI18n();
  const s = t.site.statusPage;
  const [data, setData] = useState<{ generatedAt: string; targets: Target[] } | null>(null);
  const [failed, setFailed] = useState(false);
  useDocumentMeta({ title: `${s.title} | NoosGuard`, description: s.subtitle, canonicalPath: ROUTES.status });
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch('/api/public/status')
        .then((r) => r.json())
        .then((d) => alive && (setData(d), setFailed(false)))
        .catch(() => alive && setFailed(true));
    void load();
    const id = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(v === 1 ? 0 : 2)}%`);
  const allUp = data?.targets.length ? data.targets.every((x) => x.up) : null;

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <section className="border-b border-[var(--ng-accent)] px-5 py-14 sm:px-8">
        <h1 className="g-display text-[clamp(2.2rem,5vw,4rem)]">{s.title}</h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-[var(--ng-text-secondary)]">{s.subtitle}</p>
        {allUp !== null && (
          <p className={`mt-6 inline-flex items-center gap-2 border px-3 py-1.5 font-display text-sm font-semibold uppercase ${allUp ? 'border-[var(--ng-allow)] text-[var(--ng-allow)]' : 'border-[var(--ng-deny)] text-[var(--ng-deny)]'}`} role="status">
            {allUp ? s.up : s.down}
          </p>
        )}
      </section>
      <section className="px-5 py-8 sm:px-8">
        {failed && !data && <p className="text-sm text-[var(--ng-deny)]">{s.down}</p>}
        {data && data.targets.length === 0 && <p className="text-sm text-[var(--ng-text-muted)]">{s.noData}</p>}
        <ul className="border border-[var(--ng-accent)]">
          {data?.targets.map((tg) => (
            <li key={tg.name} className="grid gap-3 border-b border-[var(--ng-border-subtle)] p-4 last:border-b-0 md:grid-cols-[240px_minmax(0,1fr)_260px] md:items-center">
              <div>
                <p className="font-display text-base font-bold uppercase">{tg.name}</p>
                <p className={`text-sm font-semibold ${tg.up === null ? 'text-[var(--ng-text-muted)]' : tg.up ? 'text-[var(--ng-allow)]' : 'text-[var(--ng-deny)]'}`}>
                  {tg.up === null ? s.noData : tg.up ? s.up : s.down}
                </p>
              </div>
              <div className="flex h-8 items-stretch gap-[2px]" role="img" aria-label={`${tg.name}: ${pct(tg.uptime24h)}`}>
                {tg.recent.map((c) => (
                  <span key={c.at} title={`${new Date(c.at).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')} · ${c.ok ? 'OK' : 'FAIL'}`} className={`min-w-[3px] flex-1 ${c.ok ? 'bg-[var(--ng-allow)]' : 'bg-[var(--ng-deny)]'}`} />
                ))}
              </div>
              <p className="font-mono-tabular text-xs text-[var(--ng-text-secondary)] md:text-right">
                {fill(s.uptime, { p: pct(tg.uptime24h) })} · {fill(s.uptime7, { p: pct(tg.uptime7d) })}
                {tg.avgMs24h !== null && <span className="block">{fill(s.latency, { ms: tg.avgMs24h })}</span>}
              </p>
            </li>
          ))}
        </ul>
        {data && (
          <p className="mt-4 text-xs text-[var(--ng-text-muted)]">
            {fill(s.updated, { when: new Date(data.generatedAt).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US') })} · {s.note}
          </p>
        )}
      </section>
    </div>
  );
}
