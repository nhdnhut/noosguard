import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, DownloadSimple, Paperclip, Printer } from '@phosphor-icons/react';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, fill, fmtMoney, fmtTime, LoadState } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface Pack {
  generatedAt: string;
  case: { id: string; number: number; kind: string };
  merchant: string;
  transaction: { orderRef: string; paymentRef: string | null; amountCents: number; currency: string; createdAt: string; decidedAt: string | null; verdict: string | null; review: string | null };
  authentication: {
    method: 'device_key' | 'passkey' | null;
    customerAction: string | null;
    device: { enrolledAt: string; keyThumbprint: string; earlierApprovedPayments: number } | null;
    noosid: { status: string; decidedAt: string; credential: string | null } | null;
  };
  card: { brand: string | null; issuer: string | null; bin: string | null; last4: string | null; country: string | null };
  location: { country: string | null; city: string | null; cardCountry: string | null };
  customer: { emailDomain: string | null; firstSeen: string | null; earlierPaidOrders: number; otherPaymentsLabelledFraud: number };
  evidence: Array<{ at: string; by: string; text: string | null; url: string | null; file: string | null }>;
  labels: Array<{ source: string; label: string; created_at: string }>;
  missing: string[];
}

/** A printable page of recorded facts for a chargeback response. */
export default function AdminCaseEvidencePage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const p = t.console.cases.pack;
  const tp = useTenantPath();
  const r = usePoll<Pack>(tp(`/cases/${id}/evidence-pack`), 600_000);
  useDocumentMeta({ title: `${p.open} | NoosGuard`, description: p.intro, canonicalPath: `${ROUTES.adminCases}/${id}/evidence` });
  if (!r.data) return <LoadState loading={r.loading} error={r.error} onRetry={r.reload} />;
  const d = r.data;
  const none = p.none;
  const v = (x: string | number | null | undefined) => (x === null || x === undefined || x === '' ? none : String(x));
  const date = (x: string | null) => (x ? fmtTime(x, locale) : none);
  const json = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(d, null, 2))}`;
  const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
    <div className="grid grid-cols-[minmax(0,160px)_minmax(0,1fr)] gap-3 border-b border-[var(--ng-admin-border)] py-1.5 text-sm print:border-gray-300">
      <dt className="text-[var(--ng-admin-text-muted)]">{k}</dt>
      <dd className="min-w-0 break-words text-[var(--ng-admin-text)]">{children}</dd>
    </div>
  );
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="mt-6 break-inside-avoid">
      <h2 className="mb-2 font-display text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text)]">{title}</h2>
      {children}
    </section>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link to={`${ROUTES.adminCases}/${id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
          <ArrowLeft size={13} aria-hidden="true" /> #{d.case.number}
        </Link>
        <div className="flex gap-2">
          <a href={json} download={`noosguard-case-${d.case.number}.json`} className="cf-admin-keycap inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-[12px]">
            <DownloadSimple size={14} aria-hidden="true" /> {p.json}
          </a>
          <Btn variant="primary" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" /> {p.print}
          </Btn>
        </div>
      </div>
      <article className="cf-admin-panel p-6 print:border-0 print:bg-white print:p-0 print:[--ng-admin-border:#ccc] print:[--ng-admin-text-muted:#555] print:[--ng-admin-text-secondary:#333] print:[--ng-admin-text:#000]">
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">{fill(p.title, { n: d.case.number })}</h1>
        <p className="mt-1 text-sm text-[var(--ng-admin-text-secondary)]">{d.merchant}</p>
        <p className="mt-3 max-w-prose text-sm text-[var(--ng-admin-text-secondary)]">{p.intro}</p>
        <p className="mt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fill(p.generated, { when: fmtTime(d.generatedAt, locale) })}</p>

        <Section title={p.transaction}>
          <dl>
            <Row k={p.rows.order}>{d.transaction.orderRef}</Row>
            <Row k={p.rows.paymentRef}>{v(d.transaction.paymentRef)}</Row>
            <Row k={p.rows.amount}>{fmtMoney(d.transaction.amountCents, d.transaction.currency, locale)}</Row>
            <Row k={p.rows.created}>{date(d.transaction.createdAt)}</Row>
            <Row k={p.rows.decided}>{date(d.transaction.decidedAt)} · {v(d.transaction.verdict)}{d.transaction.review ? ` · ${d.transaction.review}` : ''}</Row>
          </dl>
        </Section>

        <Section title={p.auth}>
          <p className="text-sm text-[var(--ng-admin-text)]">
            {d.authentication.method === 'device_key' && d.authentication.device
              ? fill(p.device, { date: date(d.authentication.device.enrolledAt), at: date(d.transaction.decidedAt), n: d.authentication.device.earlierApprovedPayments })
              : d.authentication.method === 'passkey' && d.authentication.noosid
                ? fill(p.passkey, { status: d.authentication.noosid.status, at: date(d.authentication.noosid.decidedAt) })
                : p.noAuth}
          </p>
          {d.authentication.device && <p className="mt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{p.rows.key} {d.authentication.device.keyThumbprint}…</p>}
        </Section>

        <Section title={p.card}>
          <dl>
            <Row k={p.rows.card}>{[d.card.brand, d.card.issuer].filter(Boolean).join(' · ') || none}{d.card.last4 ? ` ••${d.card.last4}` : ''}</Row>
            <Row k={p.rows.bin}>{v(d.card.bin)}</Row>
          </dl>
        </Section>

        <Section title={p.location}>
          <p className="text-sm text-[var(--ng-admin-text)]">
            {fill(p.locationLine, { geo: [d.location.city, d.location.country].filter(Boolean).join(', ') || none, card: v(d.location.cardCountry) })}
          </p>
        </Section>

        <Section title={p.customer}>
          <p className="text-sm text-[var(--ng-admin-text)]">
            {fill(p.customerLine, { first: date(d.customer.firstSeen), paid: d.customer.earlierPaidOrders, fraud: d.customer.otherPaymentsLabelledFraud })}
          </p>
        </Section>

        <Section title={p.evidence}>
          {d.evidence.length === 0 ? (
            <p className="text-sm text-[var(--ng-admin-text-muted)]">{none}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {d.evidence.map((e, i) => (
                <li key={i}>
                  <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{date(e.at)} · {e.by}</span>
                  {e.text && <p className="whitespace-pre-wrap text-[var(--ng-admin-text)]">{e.text}</p>}
                  {e.url && <p className="break-all text-[var(--ng-admin-text-secondary)]">{e.url}</p>}
                  {e.file && <p className="inline-flex items-center gap-1 text-[var(--ng-admin-text-secondary)]"><Paperclip size={12} aria-hidden="true" /> {e.file}</p>}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={p.labels}>
          <p className="text-sm text-[var(--ng-admin-text)]">{d.labels.length ? d.labels.map((l) => `${l.source}: ${l.label}`).join(' · ') : none}</p>
        </Section>

        {d.missing.length > 0 && (
          <Section title={p.missing}>
            <ul className="list-disc pl-5 text-sm text-[var(--ng-admin-text-secondary)]">
              {d.missing.map((m) => (
                <li key={m}>{(p.missingNames as Record<string, string>)[m] ?? m.replace(/_/g, ' ')}</li>
              ))}
            </ul>
          </Section>
        )}
      </article>
    </div>
  );
}
