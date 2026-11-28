import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { usePoll } from '../../../console/usePoll';
import { DecisionDetail, type DetailPayload } from '../../../console/DecisionDetail';
import { fmtMoney, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { KV, Pager, SearchBox, useFilters } from './opsKit';

interface TxRow {
  id: string;
  tenant_id: string;
  tenant: string;
  order_ref: string;
  amount_cents: number;
  currency: string;
  customer_ref: string;
  verdict: string | null;
  review_status: string | null;
  approval_method: string | null;
  livemode: boolean;
  card_brand: string | null;
  card_last4: string | null;
  reasons: string[];
  created_at: string;
}

export function OpsTransactionsPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const x = p.tx;
  const f = useFilters(['q', 'tenant', 'verdict', 'review', 'mode'] as const);
  const { data, error, loading, reload } = usePoll<{ transactions: TxRow[]; total: number; pageSize: number }>(`/ops/transactions${f.query}`, 10_000);
  useDocumentMeta({ title: `${x.title} | ${p.title}`, description: x.subtitle, canonicalPath: ROUTES.opsTransactions });
  const setQ = useCallback((q: string) => f.set({ q }), [f]);

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} />
      <div className="grid gap-3 lg:grid-cols-[1fr_180px_200px_160px] lg:items-end">
        <SearchBox value={f.values.q} onChange={setQ} placeholder={x.searchPlaceholder} />
        <Select
          label={x.cols.verdict}
          value={f.values.verdict}
          onChange={(verdict) => f.set({ verdict })}
          options={[{ value: '', label: x.anyVerdict }, ...['ALLOW', 'HOLD', 'DENY'].map((v) => ({ value: v, label: v }))]}
        />
        <Select
          label={x.cols.review}
          value={f.values.review}
          onChange={(review) => f.set({ review })}
          options={[{ value: '', label: x.anyReview }, ...['PENDING', 'RELEASED', 'REJECTED'].map((v) => ({ value: v, label: v }))]}
        />
        <Select
          label={x.cols.mode}
          value={f.values.mode}
          onChange={(mode) => f.set({ mode })}
          options={[
            { value: '', label: x.anyMode },
            { value: 'live', label: p.common.live },
            { value: 'test', label: p.common.test },
          ]}
        />
      </div>
      {f.values.tenant && (
        <button type="button" onClick={() => f.set({ tenant: '' })} className="text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">
          × {p.accounts.cols.name}: {data?.transactions[0]?.tenant ?? f.values.tenant.slice(0, 8)}
        </button>
      )}
      <Panel>
        {!data ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <>
            <Table head={[x.cols.when, x.cols.account, x.cols.order, x.cols.amount, x.cols.verdict, x.cols.review, x.cols.method, x.cols.mode]} empty={data.transactions.length ? false : p.common.none}>
              {data.transactions.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--ng-admin-hover)]">
                  <Td mono className="whitespace-nowrap">{fmtTime(r.created_at, locale)}</Td>
                  <Td><Link to={`${ROUTES.opsAccounts}/${r.tenant_id}`} className="hover:underline">{r.tenant}</Link></Td>
                  <Td>
                    <Link to={`${ROUTES.opsTransactions}/${r.id}`} className="font-mono-tabular font-semibold text-[var(--ng-admin-text)] hover:underline">{r.order_ref}</Link>
                    <div className="max-w-[180px] truncate text-[11px] text-[var(--ng-admin-text-muted)]">{r.customer_ref}</div>
                  </Td>
                  <Td mono className="whitespace-nowrap">{fmtMoney(r.amount_cents, r.currency, locale)}</Td>
                  <Td><Pill tone={verdictTone(r.verdict)}>{r.verdict ?? '—'}</Pill></Td>
                  <Td>{r.review_status ? <Pill tone={verdictTone(r.review_status)}>{r.review_status}</Pill> : '—'}</Td>
                  <Td mono className="text-[11px]">{r.approval_method ?? '—'}</Td>
                  <Td>{r.livemode ? p.common.live : p.common.test}</Td>
                </tr>
              ))}
            </Table>
            <Pager page={f.page} total={data.total} pageSize={data.pageSize} onPage={(n) => f.set({ page: String(n) })} />
          </>
        )}
      </Panel>
    </div>
  );
}

interface TxDetail {
  transaction: TxRow & {
    tenant_slug: string;
    payment_ref: string | null;
    pulse_verdict: string | null;
    pulse_reasons: string[];
    device_id: string | null;
    card_bin: string | null;
    card_issuer: string | null;
    decided_at: string | null;
    reviewed_at: string | null;
    review_note: string | null;
    status: string;
  };
  features: { features: Record<string, number>; scores: Record<string, unknown> } | null;
  events: Array<{ outcome: string; checkout_endpoint: string; signed: boolean; created_at: string }>;
  webhooks: Array<{ id: string; event: string; status: string; attempts: number; last_status_code: number | null; created_at: string }>;
  detail: DetailPayload['detail'] | null;
  explanation: DetailPayload['explanation'];
}

export function OpsTransactionPage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const p = t.platform;
  const x = p.tx;
  const { data, error, loading, reload } = usePoll<TxDetail>(`/ops/transactions/${id}?locale=${locale}`, 15_000);
  useDocumentMeta({ title: `${data?.transaction.order_ref ?? x.title} | ${p.title}`, description: x.subtitle, canonicalPath: `${ROUTES.opsTransactions}/${id}` });
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const tx = data.transaction;

  return (
    <div className="space-y-5">
      <Link to={ROUTES.opsTransactions} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {x.title}
      </Link>
      <PageHeader
        title={`${tx.order_ref} · ${fmtMoney(tx.amount_cents, tx.currency, locale)}`}
        subtitle={`${tx.tenant} · ${fmtTime(tx.created_at, locale)} · ${tx.livemode ? p.common.live : p.common.test}`}
        aside={<Pill tone={verdictTone(tx.verdict)}>{tx.verdict ?? tx.status}</Pill>}
      />
      <div className="grid gap-4">
        <Panel title={x.title}>
          <KV
            rows={[
              [x.cols.account, <Link key="a" to={`${ROUTES.opsAccounts}/${tx.tenant_id}`} className="hover:underline">{tx.tenant}</Link>],
              [x.customer, tx.customer_ref],
              [x.card, tx.card_last4 ? `${tx.card_brand ?? ''} ${tx.card_bin ?? ''}••${tx.card_last4} ${tx.card_issuer ? `· ${tx.card_issuer}` : ''}` : '—'],
              [x.device, tx.device_id ?? '—'],
              [x.cols.method, tx.approval_method ?? '—'],
              [x.cols.review, tx.review_status ? `${tx.review_status}${tx.review_note ? ` — ${tx.review_note}` : ''}` : '—'],
              ['Pulse', tx.pulse_verdict ?? '—'],
              ['Session ID', <span key="i" className="font-mono-tabular">{tx.id}</span>],
            ]}
          />
        </Panel>
      </div>
      {data.detail && <DecisionDetail data={{ detail: data.detail, explanation: data.explanation }} historyHref={(sid) => `${ROUTES.opsTransactions}/${sid}`} />}
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={x.events}>
          <Table head={[x.cols.when, 'Outcome', 'Endpoint', 'Signed']} empty={data.events.length ? false : p.common.none}>
            {data.events.map((e, i) => (
              <tr key={`${e.created_at}-${i}`}>
                <Td mono className="whitespace-nowrap">{fmtTime(e.created_at, locale)}</Td>
                <Td><Pill tone={e.outcome === 'approved' ? 'ok' : 'bad'}>{e.outcome}</Pill></Td>
                <Td mono>{e.checkout_endpoint}</Td>
                <Td>{e.signed ? p.common.yes : p.common.no}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title={x.webhooks}>
          <Table head={[x.cols.when, 'Event', p.users.cols.status, 'HTTP']} empty={data.webhooks.length ? false : p.common.none}>
            {data.webhooks.map((w) => (
              <tr key={w.id}>
                <Td mono className="whitespace-nowrap">{fmtTime(w.created_at, locale)}</Td>
                <Td mono>{w.event}</Td>
                <Td><Pill tone={verdictTone(w.status)}>{w.status}</Pill></Td>
                <Td mono>{w.last_status_code ?? '—'}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
    </div>
  );
}
