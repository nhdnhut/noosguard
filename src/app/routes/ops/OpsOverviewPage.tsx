import { Link } from 'react-router-dom';
import { BarList } from '../../../console/charts';
import { usePoll } from '../../../console/usePoll';
import { fmtTime, LoadState, PageHeader, Panel, Pill, Stat, Table, Td } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface Overview {
  counts: Record<string, string>;
  verdicts: Array<{ verdict: string; n: string }>;
  topAccounts: Array<{ id: string; name: string; tx_24h: string; denied: string; held: string }>;
  signups: Array<{ id: string; name: string; slug: string; account_type: 'BUSINESS' | 'INDIVIDUAL'; status: string; created_at: string }>;
}

export default function OpsOverviewPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const o = p.overview;
  const { data, error, loading, reload } = usePoll<Overview>('/ops/overview', 10_000);
  useDocumentMeta({ title: `${o.title} | ${p.title}`, description: o.subtitle, canonicalPath: ROUTES.ops });

  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const c = data.counts;
  const n = (k: string) => Number(c[k] ?? 0).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');

  return (
    <div className="space-y-6">
      <PageHeader title={o.title} subtitle={o.subtitle} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Link to={ROUTES.opsAccounts}><Stat label={o.accounts} value={n('accounts')} /></Link>
        <Link to={`${ROUTES.opsAccounts}?status=LIVE`}><Stat label={o.live} value={n('live_accounts')} tone="ok" /></Link>
        <Link to={`${ROUTES.opsAccounts}?status=SUSPENDED`}><Stat label={o.suspended} value={n('suspended_accounts')} tone={Number(c.suspended_accounts) ? 'bad' : 'neutral'} /></Link>
        <Stat label={o.new7d} value={n('new_accounts_7d')} tone="info" />
        <Link to={`${ROUTES.opsUsers}?kind=merchant`}><Stat label={o.merchants} value={n('merchant_users')} /></Link>
        <Link to={ROUTES.opsNoosid}><Stat label={o.noosid} value={n('noosid_users')} /></Link>
        <Link to={ROUTES.opsTransactions}><Stat label={o.tx24h} value={n('tx_24h')} /></Link>
        <Link to={`${ROUTES.opsTransactions}?review=PENDING`}><Stat label={o.pending} value={n('pending_review')} tone={Number(c.pending_review) ? 'warn' : 'neutral'} /></Link>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel>
          <BarList title={o.verdicts} rows={data.verdicts.map((v) => ({ key: v.verdict, count: v.n }))} empty={p.common.none} />
        </Panel>
        <Panel>
          <BarList
            title={o.busiest}
            rows={data.topAccounts.map((a) => ({ key: a.name, count: a.tx_24h, denied: a.denied }))}
            empty={p.common.none}
          />
        </Panel>
        <Panel title={o.webhooksFailed} aside={<Link to={ROUTES.opsConnections} className="text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">{p.common.open}</Link>}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={p.connections.failed} value={n('webhook_failed_24h')} tone={Number(c.webhook_failed_24h) ? 'bad' : 'neutral'} />
            <Stat label={p.connections.delivered} value={n('webhook_ok_24h')} tone="ok" />
          </div>
        </Panel>
      </div>

      <Panel title={o.signups}>
        <Table head={[p.accounts.cols.name, p.accounts.cols.type, p.accounts.cols.status, p.accounts.cols.created]} empty={data.signups.length ? false : p.common.none}>
          {data.signups.map((s) => (
            <tr key={s.id}>
              <Td>
                <Link to={`${ROUTES.opsAccounts}/${s.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">{s.name}</Link>
                <div className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{s.slug}</div>
              </Td>
              <Td>{p.accounts.types[s.account_type] ?? s.account_type}</Td>
              <Td><Pill tone={s.status === 'LIVE' ? 'neutral' : s.status === 'SANDBOX' ? 'info' : 'neutral'}>{p.accounts.statuses[s.status as 'LIVE'] ?? s.status}</Pill></Td>
              <Td mono className="whitespace-nowrap">{fmtTime(s.created_at, locale)}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
