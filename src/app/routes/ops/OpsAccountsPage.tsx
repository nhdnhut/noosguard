import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { usePoll } from '../../../console/usePoll';
import { fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { ago, Chips, Pager, SearchBox, useFilters } from './opsKit';

export interface AccountRow {
  id: string;
  name: string;
  slug: string;
  account_type: 'BUSINESS' | 'INDIVIDUAL';
  status: 'ONBOARDING' | 'SANDBOX' | 'LIVE';
  plan: string;
  website: string | null;
  created_at: string;
  suspended_at: string | null;
  suspended_reason: string | null;
  owner_email: string | null;
  members: string;
  tx_24h: string;
  last_tx_at: string | null;
}

export const accountTone = (a: { status: string; suspended_at: string | null }): Tone =>
  a.suspended_at ? 'bad' : a.status === 'LIVE' ? 'neutral' : a.status === 'SANDBOX' ? 'info' : 'neutral';

export default function OpsAccountsPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const a = p.accounts;
  const f = useFilters(['q', 'status'] as const);
  const { data, error, loading, reload } = usePoll<{ accounts: AccountRow[]; total: number; pageSize: number }>(`/ops/accounts${f.query}`, 15_000);
  useDocumentMeta({ title: `${a.title} | ${p.title}`, description: a.subtitle, canonicalPath: ROUTES.opsAccounts });
  const setQ = useCallback((q: string) => f.set({ q }), [f]);

  return (
    <div className="space-y-5">
      <PageHeader title={a.title} subtitle={a.subtitle} />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={f.values.q} onChange={setQ} placeholder={a.searchPlaceholder} />
        <Chips
          value={f.values.status as '' | 'ONBOARDING' | 'SANDBOX' | 'LIVE' | 'SUSPENDED'}
          onChange={(status) => f.set({ status })}
          options={[
            { value: '', label: p.common.all },
            { value: 'ONBOARDING', label: a.statuses.ONBOARDING },
            { value: 'SANDBOX', label: a.statuses.SANDBOX },
            { value: 'LIVE', label: a.statuses.LIVE },
            { value: 'SUSPENDED', label: a.statuses.SUSPENDED },
          ]}
        />
      </div>
      <Panel>
        {!data ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <>
            <Table head={[a.cols.name, a.cols.type, a.cols.owner, a.cols.status, a.cols.plan, a.cols.tx, a.cols.created]} empty={data.accounts.length ? false : p.common.none}>
              {data.accounts.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--ng-admin-hover)]">
                  <Td>
                    <Link to={`${ROUTES.opsAccounts}/${r.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">
                      {r.name}
                    </Link>
                    <div className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{r.website || r.slug}</div>
                  </Td>
                  <Td>{a.types[r.account_type] ?? r.account_type}</Td>
                  <Td className="max-w-[200px] truncate">{r.owner_email ?? '—'}</Td>
                  <Td>
                    <Pill tone={accountTone(r)}>{r.suspended_at ? a.statuses.SUSPENDED : (a.statuses[r.status] ?? r.status)}</Pill>
                  </Td>
                  <Td>{r.plan}</Td>
                  <Td mono>
                    {r.tx_24h}
                    <div className="text-[10.5px] text-[var(--ng-admin-text-muted)]">{ago(r.last_tx_at, p.common.never)}</div>
                  </Td>
                  <Td mono className="whitespace-nowrap">{fmtTime(r.created_at, locale)}</Td>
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
