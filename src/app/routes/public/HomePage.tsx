import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Copy } from '@phosphor-icons/react';
import { CellFigure } from '../../../components/grid/CellFigure';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { PRODUCT_CATALOG } from '../../../config/products';
import { ROUTES } from '../../../config/brand';
import { demoShopUrl } from '../../../config/hosts';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* The public specimen sheet. One idea per band, all on one 12-column ruled
   grid; the only gesture is the blue diagonal; decisions are figures built
   from cells. Content stays dominant and every number on the page is a
   product fact or clearly labelled simulation. */

type Verdict = 'ALLOW' | 'HOLD' | 'DENY';
const VERDICT_TEXT: Record<Verdict, string> = {
  ALLOW: 'text-[var(--ng-allow)]',
  HOLD: 'text-[var(--ng-review)]',
  DENY: 'text-[var(--ng-deny)]',
};

function LiveSpecimen() {
  const { t } = useI18n();
  const s = t.site.specimen;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % s.cases.length), 3600);
    return () => window.clearInterval(id);
  }, [paused, s.cases.length]);
  const c = s.cases[i];
  const v = c.verdict as Verdict;
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  return (
    <section
      aria-label={s.title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="g-frame-blue flex h-full flex-col"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[var(--ng-accent)] px-5 py-3">
        <h2 className="g-label">{s.title}</h2>
        <span className="text-[11px] text-[var(--ng-text-muted)]">{s.synthetic}</span>
      </header>
      <div className="g-dots flex flex-col gap-6 px-5 py-6" aria-live="polite">
        <div>
          <p className="text-sm font-semibold text-[var(--ng-text-primary)]">{c.who}</p>
          <p className="mt-1 font-mono-tabular text-xs text-[var(--ng-text-secondary)]">
            {c.card} · {c.amount}
          </p>
        </div>
        <div className={VERDICT_TEXT[v]}>
          <CellFigure text={v} cell={wide ? 14 : 9} label={s.verdicts[v]} />
          <p className="mt-2 font-display text-sm font-semibold uppercase tracking-[0.04em]">{s.verdicts[v]}</p>
        </div>
        <dl className="grid grid-cols-[72px_1fr] gap-x-3 gap-y-1.5 border-t border-[var(--ng-border-subtle)] pt-4 text-xs">
          <dt className="g-label !text-[11px] !text-[var(--ng-text-muted)]">{s.layer}</dt>
          <dd className="font-semibold text-[var(--ng-text-primary)]">{c.layer}</dd>
          <dt className="g-label !text-[11px] !text-[var(--ng-text-muted)]">{s.reason}</dt>
          <dd className="text-[var(--ng-text-secondary)]">{c.reason}</dd>
        </dl>
      </div>
      <nav aria-label={s.title} className="flex flex-1 flex-col border-t border-[var(--ng-accent)]">
        {s.cases.map((x, n) => (
          <button
            key={x.card}
            type="button"
            onClick={() => {
              setI(n);
              setPaused(true);
            }}
            aria-pressed={n === i}
            className={`grid min-h-10 flex-1 grid-cols-[2.5rem_1fr_auto] items-center gap-3 border-b border-[var(--ng-border-subtle)] px-5 text-left text-xs transition-colors last:border-b-0 ${
              n === i ? 'bg-[var(--ng-accent)] text-[var(--ng-accent-ink)]' : 'text-[var(--ng-text-secondary)] hover:bg-[var(--ng-accent-tint)]'
            }`}
          >
            <span className="font-mono-tabular">{String(n + 1).padStart(2, '0')}</span>
            <span className="truncate">{x.who}</span>
            <span className={`font-display font-semibold uppercase ${n === i ? '' : VERDICT_TEXT[x.verdict as Verdict]}`}>{s.verdicts[x.verdict as Verdict]}</span>
          </button>
        ))}
      </nav>
    </section>
  );
}

const curl = (origin: string) => `curl ${origin}/v1/sessions \\
  -H "Authorization: Bearer ngk_test_…" \\
  -H "Idempotency-Key: order-1042" \\
  -d '{"orderRef":"1042","amountCents":125000000,
       "currency":"VND","customerRef":"user:88",
       "card":{"bin":"970436","last4":"4412"}}'

→ 201 { "session": { "verdict": null, "canonical": {…} },
        "noosid": { "linked": true, "approveUrl": "…/id/approve/…" } }`;

function CodeBlock() {
  const { t } = useI18n();
  const d = t.site.developers;
  const [done, setDone] = useState(false);
  const CURL = curl(typeof window === 'undefined' ? '' : window.location.origin);
  return (
    <div className="g-frame flex flex-col bg-[#0b0e14] text-[#e7ebf2] [border-color:#0b0e14]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <span className="font-mono-tabular text-[11px] text-white/60">POST /v1/sessions</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(CURL);
            setDone(true);
            window.setTimeout(() => setDone(false), 1500);
          }}
          className="inline-flex items-center gap-1.5 border border-white/25 px-2.5 py-1 font-display text-[11px] font-semibold uppercase tracking-[0.04em] text-white hover:border-[#4d8bff] hover:text-[#8fb4ff]"
        >
          {done ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
          {done ? d.copied : d.copy}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[12.5px] leading-relaxed">
        <code>{CURL}</code>
      </pre>
    </div>
  );
}

export default function HomePage() {
  const { t, locale } = useI18n();
  const s = t.site;
  useDocumentMeta({ title: s.meta.title, description: s.meta.description, canonicalPath: ROUTES.home });
  const shop = demoShopUrl();

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      {/* ---------------- first viewport: the specimen ---------------- */}
      <section className="grid border-b border-[var(--ng-accent)] lg:grid-cols-12">
        <div className="flex flex-col gap-8 px-5 pb-10 pt-10 sm:px-8 lg:col-span-7 lg:border-r lg:border-[var(--ng-accent)] lg:pb-12 lg:pt-12">
          <div className="relative">
            <h1 className="g-display relative z-10 pb-5 pr-[16%] text-[clamp(2.4rem,5.6vw,5.25rem)] text-[var(--ng-text-primary)]">
              {s.hero.lines.map((l) => (
                <span key={l} className="block">
                  {l}{' '}
                </span>
              ))}
            </h1>
            {/* The one gesture: a heavy blue diagonal rising from the baseline rule through the last line. */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-[92%] w-[14%]">
              <line x1="0" y1="100" x2="100" y2="0" stroke="var(--ng-accent)" strokeWidth="4" vectorEffect="non-scaling-stroke" className="g-draw" style={{ ['--len' as string]: 200 }} />
            </svg>
            <div className="border-t-2 border-[var(--ng-accent)]" />
          </div>
          <div className="max-w-xl">
            <p className="text-[17px] leading-relaxed text-[var(--ng-text-secondary)]">{s.hero.sub}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={ROUTES.adminSignup} className="g-btn-primary g-diag inline-flex min-h-[48px] items-center pl-5 pr-14 text-sm">
                {s.hero.primary}
              </Link>
              {shop && (
                <a href={shop} className="g-btn g-diag inline-flex min-h-[48px] items-center !border-[var(--ng-accent)] pl-5 pr-14 text-sm !text-[var(--ng-accent-text)]">
                  {s.hero.secondary}
                </a>
              )}
            </div>
            <p className="mt-4 text-xs text-[var(--ng-text-muted)]">{s.hero.boundary}</p>
          </div>
        </div>
        <div className="border-t border-[var(--ng-accent)] p-5 sm:p-8 lg:col-span-5 lg:border-t-0">
          <LiveSpecimen />
        </div>
      </section>

      {/* ---------------- facts strip ---------------- */}
      <section aria-label="NoosGuard" className="grid grid-cols-2 border-b border-[var(--ng-accent)] lg:grid-cols-4">
        {s.facts.map((f, n) => (
          <div key={f.label} className={`px-5 py-6 sm:px-8 ${n % 2 === 0 ? 'border-r' : ''} ${n < 2 ? 'border-b lg:border-b-0' : ''} ${n === 1 ? 'lg:border-r' : ''} border-[var(--ng-accent)]`}>
            <p className="font-display text-4xl font-bold text-[var(--ng-accent-text)]">{f.figure}</p>
            <p className="mt-1 text-sm text-[var(--ng-text-secondary)]">{f.label}</p>
          </div>
        ))}
      </section>

      {/* ---------------- pipeline: what a payment passes through ---------------- */}
      <section className="border-b border-[var(--ng-accent)] px-5 py-16 sm:px-8 lg:py-24">
        <div className="max-w-3xl">
          <h2 className="g-display text-[clamp(2rem,4.4vw,3.5rem)]">{s.pipeline.title}</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[var(--ng-text-secondary)]">{s.pipeline.sub}</p>
        </div>
        <ol className="mt-12 grid border border-[var(--ng-accent)] md:grid-cols-5">
          {s.pipeline.steps.map((st, n) => (
            <li key={st.name} className="relative border-b border-[var(--ng-accent)] p-5 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0">
              <p className="font-mono-tabular text-[11px] text-[var(--ng-text-muted)]">{n < 4 ? `${n + 1}/4` : s.pipeline.human}</p>
              <h3 className="mt-3 font-display text-xl font-bold uppercase text-[var(--ng-accent-text)]">{st.name}</h3>
              <p className="mt-3 text-sm font-semibold text-[var(--ng-text-primary)]">{st.ask}</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ng-text-secondary)]">{st.stops}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------- small sellers ---------------- */}
      <section className="grid border-b border-[var(--ng-accent)] lg:grid-cols-12">
        <div className="px-5 py-16 sm:px-8 lg:col-span-5 lg:border-r lg:border-[var(--ng-accent)] lg:py-24">
          <h2 className="g-display text-[clamp(2rem,4.4vw,3.5rem)]">{s.sellers.title}</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[var(--ng-text-secondary)]">{s.sellers.sub}</p>
          <Link to={ROUTES.adminSignup} className="g-btn-primary g-diag mt-8 inline-flex min-h-[48px] items-center pl-5 pr-14 text-sm">
            {s.sellers.cta}
          </Link>
        </div>
        <ol className="lg:col-span-7">
          {s.sellers.steps.map((st, n) => (
            <li key={st.title} className="grid grid-cols-[88px_1fr] border-b border-[var(--ng-border-subtle)] last:border-b-0 sm:grid-cols-[128px_1fr]">
              <div className="flex items-start justify-center border-r border-[var(--ng-border-subtle)] py-8 text-[var(--ng-accent)]">
                <CellFigure text={String(n + 1)} cell={8} />
              </div>
              <div className="px-5 py-8 sm:px-8">
                <h3 className="font-display text-xl font-bold uppercase">{st.title}</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ng-text-secondary)]">{st.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------- explainable AI ---------------- */}
      <section className="grid border-b border-[var(--ng-accent)] lg:grid-cols-12">
        <div className="px-5 py-16 sm:px-8 lg:col-span-6 lg:py-24">
          <h2 className="g-display text-[clamp(2rem,4.4vw,3.5rem)]">{s.ai.title}</h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[var(--ng-text-secondary)]">{s.ai.sub}</p>
        </div>
        <figure className="border-t border-[var(--ng-accent)] px-5 py-10 sm:px-8 lg:col-span-6 lg:border-l lg:border-t-0 lg:py-16">
          <figcaption className="text-xs text-[var(--ng-text-muted)]">{s.ai.sample}</figcaption>
          <div className="mt-4 flex items-end justify-between gap-4 border-b border-[var(--ng-border-subtle)] pb-5">
            <span className="g-label">{s.ai.score}</span>
            <span className="text-[var(--ng-review)]">
              <CellFigure text={locale === 'vi' ? '0,86' : '0.86'} cell={8} />
            </span>
          </div>
          <ul className="mt-5 space-y-3">
            {s.ai.features.map((f) => (
              <li key={f.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 text-sm">
                <span className="text-[var(--ng-text-primary)]">{f.name}</span>
                <span className="font-mono-tabular text-xs text-[var(--ng-text-muted)]">+{f.value.toFixed(2)}</span>
                <span className="col-span-2 block h-2 bg-[var(--ng-bg-elevated)]">
                  <span className="block h-full bg-[var(--ng-ai)]" style={{ width: `${(f.value / 0.31) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-6 border-t border-[var(--ng-border-subtle)] pt-4 text-sm font-semibold text-[var(--ng-review)]">{s.ai.outcome}</p>
        </figure>
      </section>

      {/* ---------------- developers ---------------- */}
      <section className="grid border-b border-[var(--ng-accent)] lg:grid-cols-12">
        <div className="px-5 py-16 sm:px-8 lg:col-span-5 lg:py-24">
          <h2 className="g-display text-[clamp(2rem,4.4vw,3.5rem)]">{s.developers.title}</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[var(--ng-text-secondary)]">{s.developers.sub}</p>
          <Link to={ROUTES.productApi} className="mt-6 inline-flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-[0.03em] text-[var(--ng-accent-text)] hover:underline">
            {s.developers.docs} <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <div className="px-5 pb-16 sm:px-8 lg:col-span-7 lg:py-24">
          <CodeBlock />
        </div>
      </section>

      {/* ---------------- modules ---------------- */}
      <section className="border-b border-[var(--ng-accent)] px-5 py-16 sm:px-8 lg:py-24">
        <h2 className="g-display text-[clamp(2rem,4.4vw,3.5rem)]">{s.modules.title}</h2>
        <ul className="mt-10 grid border border-[var(--ng-accent)] sm:grid-cols-2 lg:grid-cols-5">
          {PRODUCT_CATALOG.map((p) => (
            <li key={p.id} className="border-b border-[var(--ng-accent)] last:border-b-0 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:last:border-r-0">
              <Link to={`/products/${p.slug}`} className="g-diag flex h-full flex-col gap-3 p-5 pr-12 transition-colors hover:bg-[var(--ng-accent-tint)]">
                <span className="font-display text-xl font-bold uppercase text-[var(--ng-text-primary)]">{p.name}</span>
                <span className="text-sm leading-snug text-[var(--ng-text-secondary)]">{p.tagline[locale]}</span>
                <span className="mt-auto pt-2">
                  <StatusBadge variant={p.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- close: the blue plate ---------------- */}
      <section className="relative overflow-hidden bg-[var(--ng-accent)] px-5 py-20 text-[var(--ng-accent-ink)] sm:px-8 lg:py-28">
        <div className="relative z-10 max-w-3xl">
          <h2 className="g-display text-[clamp(2.25rem,5.5vw,4.5rem)]">{s.close.title}</h2>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed opacity-90">{s.close.sub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={ROUTES.adminSignup} className="g-diag inline-flex min-h-[48px] items-center border border-white bg-white pl-5 pr-14 font-display text-sm font-semibold uppercase tracking-[0.03em] text-[#0040c2] hover:bg-transparent hover:text-white">
              {s.close.primary}
            </Link>
            <Link to={ROUTES.adminLogin} className="g-diag inline-flex min-h-[48px] items-center border border-white pl-5 pr-14 font-display text-sm font-semibold uppercase tracking-[0.03em] text-white hover:bg-white/10">
              {s.close.secondary}
            </Link>
          </div>
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -right-10 bottom-0 h-full w-1/2 opacity-90">
          <line x1="0" y1="100" x2="100" y2="0" stroke="white" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
      </section>
    </div>
  );
}
