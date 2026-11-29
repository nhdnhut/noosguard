import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DownloadSimple, FloppyDisk } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, Field, fill, fmtMoney, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Every transaction of the business with facets, saved views (this browser),
   CSV export (data.export) and bulk review of held payments (review). */

interface Row {
  id: string;
  created_at: string;
  order_ref: string;
  amount_cents: number;
  currency: string;
  customer_ref: string;
  verdict: string | null;
  review_status: string | null;
  approval_method: string | null;
  card_brand: string | null;
  card_last4: string | null;
  geo_country: string | null;
  card_country: string | null;
  risk: string | null;
  case_id: string | null;
  reasons: string[];
}
type Filters = Record<string, string>;
const VIEWS_KEY = 'ng_tx_views';

function readViews(): Array<{ name: string; filters: Filters }> {
  try {
    return JSON.parse(localStorage.getItem(VIEWS_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export default function AdminTransactionsPage() {
  const { t, locale } = useI18n();
  const x = t.console.transactions;
  const tp = useTenantPath();
  const { tenantId, mode } = useConsole();
  const [f, setF] = useState<Filters>({});
  const [views, setViews] = useState(readViews);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const act = useAction();
  const qs = useMemo(() => new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '')).toString(), [f]);
  const data = usePoll<{ rows: Row[]; totals: Record<string, number>; can: { export: boolean; review: boolean } }>(tp(`/transactions${qs ? `?${qs}` : ''}`), 30_000);
  useDocumentMeta({ title: `${x.title} | NoosGuard`, description: x.subtitle, canonicalPath: ROUTES.adminTransactions });
  const set = (k: string, v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setPicked(new Set());
  };
  const exportUrl = `/api/transactions/export.csv?${new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')), tenant: tenantId ?? '', mode, limit: '5000' })}`;
  const heldPending = (data.data?.rows ?? []).filter((r) => r.verdict === 'HOLD' && r.review_status === 'PENDING');
  const saveView = () => {
    const name = window.prompt(x.viewName);
    if (!name) return;
    const next = [...views.filter((v) => v.name !== name), { name, filters: f }];
    setViews(next);
    try {
      localStorage.setItem(VIEWS_KEY, JSON.stringify(next));
    } catch {
      /* private mode: views last for this visit only */
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} />
      <Panel>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <Select label={x.f.verdict} value={f.verdict ?? ''} onChange={(v) => set('verdict', v)} options={[{ value: '', label: x.any }, ...['ALLOW', 'HOLD', 'DENY', 'NONE'].map((v) => ({ value: v, label: (x.verdicts as Record<string, string>)[v] }))]} />
          <Select label={x.f.review} value={f.review ?? ''} onChange={(v) => set('review', v)} options={[{ value: '', label: x.any }, ...['PENDING', 'RELEASED', 'REJECTED'].map((v) => ({ value: v, label: (x.reviews as Record<string, string>)[v] }))]} />
          <Select label={x.f.method} value={f.method ?? ''} onChange={(v) => set('method', v)} options={[{ value: '', label: x.any }, { value: 'device_key', label: x.methods.device_key }, { value: 'passkey', label: x.methods.passkey }, { value: 'none', label: x.methods.none }]} />
          <Field label={x.f.order} value={f.order ?? ''} onChange={(e) => set('order', e.target.value)} />
          <Field label={x.f.country} value={f.country ?? ''} maxLength={2} onChange={(e) => set('country', e.target.value.toUpperCase())} hint={x.countryHint} />
          <Field label={x.f.minRisk} type="number" min={0} max={1} step={0.05} value={f.minRisk ?? ''} onChange={(e) => set('minRisk', e.target.value)} />
          <Field label={x.f.min} type="number" min={0} value={f.min ?? ''} onChange={(e) => set('min', e.target.value)} hint={x.minorUnits} />
          <Field label={x.f.max} type="number" min={0} value={f.max ?? ''} onChange={(e) => set('max', e.target.value)} />
          <Field label={x.f.bin} value={f.bin ?? ''} maxLength={8} inputMode="numeric" onChange={(e) => set('bin', e.target.value)} />
          <Field label={x.f.customer} value={f.customer ?? ''} onChange={(e) => set('customer', e.target.value)} />
          <Select label={x.f.hasCase} value={f.hasCase ?? ''} onChange={(v) => set('hasCase', v)} options={[{ value: '', label: x.any }, { value: '1', label: x.yes }, { value: '0', label: x.no }]} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <Btn onClick={() => setF({})}>{x.clear}</Btn>
          <Btn onClick={saveView} title={x.saveHint}>
            <FloppyDisk size={13} aria-hidden="true" /> {x.save}
          </Btn>
          {views.map((v) => (
            <button key={v.name} type="button" className="border border-[var(--ng-admin-border)] px-2 py-1 hover:bg-[var(--ng-admin-hover)]" onClick={() => setF(v.filters)}>
              {v.name}
            </button>
          ))}
          {data.data?.can.export && (
            <a href={exportUrl} className="cf-admin-keycap ml-auto inline-flex min-h-[34px] items-center gap-1.5 px-3.5" title={x.exportHint}>
              <DownloadSimple size={13} aria-hidden="true" /> {x.export}
            </a>
          )}
        </div>
      </Panel>

      {data.data && (
        <p className="text-xs text-[var(--ng-admin-text-muted)]">
          {fill(x.totals, { n: data.data.totals.n, allow: data.data.totals.allow, hold: data.data.totals.hold, deny: data.data.totals.deny })}
          {data.data.totals.n > data.data.rows.length ? ` · ${fill(x.showing, { n: data.data.rows.length })}` : ''}
        </p>
      )}
      {picked.size > 0 && data.data?.can.review && (
        <div className="flex flex-wrap items-center gap-2 border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3 py-2 text-xs">
          <span className="font-semibold">{fill(x.selected, { n: picked.size })}</span>
          {(['release', 'reject'] as const).map((d) => (
            <Btn
              key={d}
              variant={d === 'reject' ? 'danger' : 'primary'}
              busy={act.busy === d}
              title={x.bulkHint}
              onClick={() =>
                void act.run(d, async () => {
                  await api.post(tp('/transactions/bulk-review'), { ids: [...picked], decision: d });
                  setPicked(new Set());
                  data.reload();
                })
              }
            >
              {d === 'release' ? x.release : x.reject}
            </Btn>
          ))}
        </div>
      )}
      <ErrorNote error={act.error} />
      <Panel>
        {!data.data ? (
          <LoadState loading={data.loading} error={data.error} onRetry={data.reload} />
        ) : (
          <Table
            head={[
              data.data.can.review && heldPending.length ? (
                <input key="all" type="checkbox" aria-label={x.selectHeld} checked={heldPending.every((r) => picked.has(r.id))} onChange={(e) => setPicked(e.target.checked ? new Set(heldPending.map((r) => r.id)) : new Set())} />
              ) : (
                ''
              ),
              x.cols.when, x.cols.order, x.cols.amount, x.cols.result, x.cols.risk, x.cols.customer, x.cols.card, x.cols.where,
            ]}
            empty={data.data.rows.length ? false : x.empty}
          >
            {data.data.rows.map((r) => (
              <tr key={r.id}>
                <Td className="w-8">
                  {data.data!.can.review && r.verdict === 'HOLD' && r.review_status === 'PENDING' && (
                    <input type="checkbox" aria-label={r.order_ref} checked={picked.has(r.id)} onChange={(e) => {
                      const n = new Set(picked);
                      if (e.target.checked) n.add(r.id);
                      else n.delete(r.id);
                      setPicked(n);
                    }} />
                  )}
                </Td>
                <Td mono className="whitespace-nowrap">{fmtTime(r.created_at, locale)}</Td>
                <Td mono>
                  <Link to={`${ROUTES.adminSessions}/${r.id}`} className="hover:underline">{r.order_ref}</Link>
                  {r.case_id && <Link to={`${ROUTES.adminCases}/${r.case_id}`} className="ml-1 text-[10px] text-[var(--ng-accent-text)] hover:underline">{x.case}</Link>}
                </Td>
                <Td mono className="whitespace-nowrap">{fmtMoney(r.amount_cents, r.currency, locale)}</Td>
                <Td><Pill tone={verdictTone(r.review_status && r.review_status !== 'PENDING' ? r.review_status : r.verdict)}>{r.review_status ?? r.verdict ?? '—'}</Pill></Td>
                <Td mono>{r.risk ?? '—'}</Td>
                <Td mono className="max-w-[160px] truncate" >{r.customer_ref}</Td>
                <Td mono className="whitespace-nowrap">{r.card_last4 ? `${r.card_brand ?? ''} ••${r.card_last4}` : '—'}</Td>
                <Td mono>{[r.geo_country, r.card_country && r.card_country !== r.geo_country ? `→${r.card_country}` : ''].filter(Boolean).join(' ') || '—'}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}
