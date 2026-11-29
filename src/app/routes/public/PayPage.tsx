import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck } from '@phosphor-icons/react';
import { fmtMoney } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Hosted protected checkout page (site host, /pay/:id). The shop sent the
   shopper here; the browser signs the payment with its device key (or the
   shopper approves in NoosID), then the shopper goes back to the shop with a
   signed result. No card is entered here: the shop charges afterwards. */

interface View {
  id: string;
  merchant: string;
  livemode: boolean;
  locale: 'vi' | 'en';
  status: 'OPEN' | 'DONE' | 'CANCELLED' | 'EXPIRED';
  orderRef: string;
  amountCents: number;
  currency: string;
  verdict: 'ALLOW' | 'HOLD' | 'DENY' | null;
  review: string | null;
  canonical: { approve: string; deny: string } | null;
  scope: string;
  deviceEnrolled: boolean;
  noosid: { approvalId: string; status: string; approveUrl: string; qrUrl: string } | null;
}

type Phase = 'loading' | 'ready' | 'working' | 'noosid' | 'done' | 'error';

declare global {
  interface Window {
    NoosID?: { ensureKey: (scope: string) => Promise<{ publicJwk: Record<string, unknown>; created: boolean }>; sign: (scope: string, msg: string) => Promise<string> };
  }
}

function loadNoosId() {
  if (window.NoosID) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/sdk/noosid.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('noosid.js'));
    document.head.appendChild(s);
  });
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message ?? `HTTP ${r.status}`);
  return j as T;
}

export default function PayPage() {
  const { id = '' } = useParams();
  const { t, locale, setLocale } = useI18n();
  const p = t.site.pay;
  const [view, setView] = useState<View | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<View['verdict']>(null);
  const finishing = useRef(false);
  useDocumentMeta({ title: `${p.title} | NoosGuard`, description: p.lead, canonicalPath: `/pay/${id}` });

  const load = useCallback(async () => {
    const r = await fetch(`/api/public/pay/${encodeURIComponent(id)}`);
    if (!r.ok) {
      setPhase('error');
      setError(p.notFound);
      return null;
    }
    const v = (await r.json()) as View;
    setView(v);
    return v;
  }, [id, p.notFound]);

  const finish = useCallback(
    async (cancel = false) => {
      if (finishing.current) return;
      finishing.current = true;
      try {
        const out = await post<{ redirect: string; verdict: string }>(`/api/public/pay/${encodeURIComponent(id)}/finish`, { cancel });
        setPhase('done');
        setTimeout(() => window.location.assign(out.redirect), cancel ? 0 : 1600);
      } catch (e) {
        finishing.current = false;
        setPhase('error');
        setError((e as Error).message);
      }
    },
    [id],
  );

  useEffect(() => {
    void load().then((v) => {
      if (!v) return;
      if (v.locale !== locale) setLocale(v.locale);
      if (v.status !== 'OPEN') {
        setPhase('error');
        setError(v.status === 'EXPIRED' ? p.expired : p.finished);
      } else if (v.verdict) {
        setVerdict(v.verdict);
        setPhase('done');
        void finish();
      } else if (v.noosid && v.noosid.status === 'PENDING') setPhase('noosid');
      else setPhase('ready');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // NoosID: poll until the shopper approves or denies in the app.
  useEffect(() => {
    if (phase !== 'noosid') return;
    const timer = setInterval(async () => {
      const v = await load();
      if (v?.verdict) {
        clearInterval(timer);
        setVerdict(v.verdict);
        void finish();
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [phase, load, finish]);

  const approve = async () => {
    if (!view?.canonical) return;
    setPhase('working');
    setError(null);
    try {
      await loadNoosId();
      const key = await window.NoosID!.ensureKey(view.scope);
      if (!view.deviceEnrolled || key.created) {
        await post(`/api/public/pay/${encodeURIComponent(id)}/enroll`, { publicJwk: key.publicJwk });
      }
      const signature = await window.NoosID!.sign(view.scope, view.canonical.approve);
      const d = await post<{ verdict: View['verdict'] }>(`/api/public/pay/${encodeURIComponent(id)}/decide`, { action: 'approve', signature });
      setVerdict(d.verdict);
      await finish();
    } catch (e) {
      setPhase('ready');
      setError((e as Error).message);
    }
  };

  const outcome = verdict === 'ALLOW' ? p.allowed : verdict === 'HOLD' ? p.held : verdict === 'DENY' ? p.denied : null;

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col bg-[var(--ng-bg-page)] px-4 py-8 text-[var(--ng-text-primary)] sm:py-14">
      <div className="flex items-center justify-between text-xs text-[var(--ng-text-muted)]">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <ShieldCheck size={16} aria-hidden="true" /> NoosGuard · {p.badge}
        </span>
        {view && !view.livemode && <span className="border border-current px-1.5 py-0.5 font-semibold uppercase">{p.test}</span>}
      </div>

      <section className="mt-6 border border-[var(--ng-border-strong)] bg-[var(--ng-bg-surface)] p-5">
        {view ? (
          <>
            <p className="text-sm text-[var(--ng-text-muted)]">{view.merchant}</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{fmtMoney(view.amountCents, view.currency, locale)}</p>
            <p className="mt-1 font-mono text-xs text-[var(--ng-text-muted)]">
              {p.order} {view.orderRef}
            </p>
          </>
        ) : (
          <p aria-busy="true" className="text-sm">…</p>
        )}
      </section>

      <section className="mt-5 space-y-4" aria-live="polite">
        {phase === 'ready' && (
          <>
            <h1 className="font-display text-xl font-bold">{p.title}</h1>
            <p className="text-sm leading-relaxed">{p.lead}</p>
            <ul className="space-y-1.5 text-sm text-[var(--ng-text-secondary)]">
              <li>• {p.point1}</li>
              <li>• {p.point2}</li>
              <li>• {p.point3}</li>
            </ul>
            {error && <p role="alert" className="border-l-4 border-[var(--ng-deny)] pl-3 text-sm">{error}</p>}
            <button type="button" onClick={() => void approve()} className="min-h-[48px] w-full bg-[var(--ng-accent)] px-4 font-semibold text-[var(--ng-accent-ink)]">
              {p.approve}
            </button>
            <button type="button" onClick={() => void finish(true)} className="min-h-[44px] w-full border border-[var(--ng-border-strong)] px-4 text-sm font-semibold">
              {p.cancel}
            </button>
          </>
        )}
        {phase === 'working' && <p className="text-sm">{p.working}</p>}
        {phase === 'noosid' && view?.noosid && (
          <>
            <h1 className="font-display text-xl font-bold">{p.noosidTitle}</h1>
            <p className="text-sm">{p.noosidBody}</p>
            <img src={view.noosid.qrUrl} alt={p.qrAlt} width={200} height={200} className="mx-auto border border-[var(--ng-border-strong)] bg-white" />
            <a href={view.noosid.approveUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-[48px] items-center justify-center bg-[var(--ng-accent)] px-4 font-semibold text-[var(--ng-accent-ink)]">
              {p.openNoosid}
            </a>
            <p className="text-xs text-[var(--ng-text-muted)]">{p.waiting}</p>
          </>
        )}
        {phase === 'done' && (
          <>
            {outcome && <p className="font-semibold">{outcome}</p>}
            <p className="text-sm text-[var(--ng-text-muted)]">{p.returning}</p>
          </>
        )}
        {phase === 'error' && <p role="alert" className="text-sm">{error}</p>}
      </section>

      <p className="mt-auto pt-10 text-[11px] leading-relaxed text-[var(--ng-text-muted)]">{p.footer}</p>
    </main>
  );
}
