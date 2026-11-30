import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePoll } from '../../../console/usePoll';
import { fill, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { Chips } from './opsKit';

/* Admin site → cross-merchant network: cards and devices that appear at more
   than one business (shown as short hashes, never card numbers), and how big
   each business's own network is. Each business still sees only its own. */

interface Data {
  days: number;
  mode: 'test' | 'live';
  shared: Array<{ kind: 'card' | 'device'; id: string; businesses: number; names: string[]; sessions: number; denied: number; held: number; fraud: number; customers: number; lastSeen: string }>;
  businesses: Array<{ id: string; name: string; sessions: number; customers: number; denied: number; held: number; devices: number }>;
}

export default function OpsNetworkPage() {
  const { t, locale } = useI18n();
  const x = t.platform.network;
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const [mode, setMode] = useState<'test' | 'live'>('test');
  const { data, error, loading, reload } = usePoll<Data>(`/ops/network?days=${days}&mode=${mode}`, 60_000);
  useDocumentMeta({ title: `${x.title} | NoosGuard`, description: x.subtitle, canonicalPath: '/ops/network' });
  const maxSessions = Math.max(1, ...(data?.businesses ?? []).map((b) => b.sessions));
  const risky = (data?.shared ?? []).filter((s) => s.fraud > 0 || s.denied > 0).length;

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} />
      <div className="flex flex-wrap items-center gap-3">
        <Chips value={days} onChange={(v) => v && setDays(v)} options={(['7', '30', '90'] as const).map((d) => ({ value: d, label: fill(x.days, { n: d }) }))} />
        <Chips value={mode} onChange={(v) => v && setMode(v)} options={[{ value: 'test', label: 'Test' }, { value: 'live', label: 'Live' }]} />
      </div>
      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="cf-admin-panel p-4">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{x.sharedCount}</p>
              <p className="font-mono-tabular text-3xl font-bold">{data.shared.length}</p>
            </div>
            <div className="cf-admin-panel p-4">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{x.riskyCount}</p>
              <p className={`font-mono-tabular text-3xl font-bold ${risky ? 'text-[var(--ng-deny)]' : ''}`}>{risky}</p>
            </div>
            <div className="cf-admin-panel p-4">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{x.businessesCount}</p>
              <p className="font-mono-tabular text-3xl font-bold">{data.businesses.length}</p>
            </div>
          </div>

          <Panel title={x.sharedTitle}>
            <p className="mb-3 max-w-3xl text-xs text-[var(--ng-admin-text-secondary)]">{x.sharedHint}</p>
            <Table head={[x.cols.id, x.cols.kind, x.cols.businesses, x.cols.payments, x.cols.denied, x.cols.fraud, x.cols.customers, x.cols.last]} empty={data.shared.length ? false : x.empty}>
              {data.shared.map((s) => (
                <tr key={s.id}>
                  <Td mono>{s.id}</Td>
                  <Td>
                    <Pill tone="neutral">{s.kind === 'card' ? x.card : x.device}</Pill>
                  </Td>
                  <Td>
                    <span className="font-mono-tabular font-semibold">{s.businesses}</span>
                    <span className="block max-w-[260px] truncate text-[11px] text-[var(--ng-admin-text-muted)]" title={s.names.join(', ')}>
                      {s.names.join(', ')}
                    </span>
                  </Td>
                  <Td mono>{s.sessions}</Td>
                  <Td mono className={s.denied ? 'text-[var(--ng-deny)]' : ''}>{s.denied}</Td>
                  <Td>{s.fraud ? <Pill tone="bad">{s.fraud}</Pill> : <span className="font-mono-tabular">0</span>}</Td>
                  <Td mono>{s.customers}</Td>
                  <Td mono className="whitespace-nowrap text-[11.5px]">{fmtTime(s.lastSeen, locale)}</Td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title={x.perBusiness}>
            <Table head={[x.cols.business, x.cols.payments, x.cols.customers, x.cols.devices, x.cols.denied, x.cols.held]} empty={data.businesses.length ? false : x.emptyBusinesses}>
              {data.businesses.map((b) => (
                <tr key={b.id}>
                  <Td>
                    <Link to={`/ops/accounts/${b.id}`} className="font-semibold text-[var(--ng-accent-text)] hover:underline">
                      {b.name}
                    </Link>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-2 bg-[var(--ng-accent)]" style={{ width: `${Math.max(2, (b.sessions / maxSessions) * 120)}px` }} aria-hidden="true" />
                      <span className="font-mono-tabular">{b.sessions}</span>
                    </div>
                  </Td>
                  <Td mono>{b.customers}</Td>
                  <Td mono>{b.devices}</Td>
                  <Td mono>{b.denied}</Td>
                  <Td mono>{b.held}</Td>
                </tr>
              ))}
            </Table>
            <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">{x.footer}</p>
          </Panel>
        </>
      )}
    </div>
  );
}
