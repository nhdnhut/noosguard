import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { StackedBars, type Row } from '../../../console/charts';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, fill, fmtMoney, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { accountTone } from './OpsAccountsPage';
import { ago, KV } from './opsKit';

interface Detail {
  account: {
    id: string;
    name: string;
    slug: string;
    account_type: 'BUSINESS' | 'INDIVIDUAL';
    status: 'ONBOARDING' | 'SANDBOX' | 'LIVE';
    plan: string;
    industry: string | null;
    website: string | null;
    country: string;
    webhook_url: string | null;
    allowed_origins: string[];
    created_at: string;
    suspended_at: string | null;
    suspended_reason: string | null;
    has_webhook_secret: boolean;
  };
  members: Array<{ id: string; email: string; name: string; role: string; disabled: boolean; last_login_at: string | null }>;
  sites: Array<{ id: string; name: string; domain: string; platform: string }>;
  keys: Array<{ id: string; label: string; prefix: string; livemode: boolean; last_used_at: string | null; revoked_at: string | null }>;
  webhooks: Array<{ status: string; n: string }>;
  volume: Array<{ day: string; livemode: boolean; allow: string; hold: string; deny: string }>;
  recent: Array<{ id: string; order_ref: string; amount_cents: number; currency: string; verdict: string | null; review_status: string | null; livemode: boolean; created_at: string }>;
}

export default function OpsAccountPage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const p = t.platform;
  const a = p.accounts;
  const { user } = useConsole();
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const { data, error, loading, reload } = usePoll<Detail>(`/ops/accounts/${id}`, 15_000);
  const act = useAction();
  const [reason, setReason] = useState('');
  useDocumentMeta({ title: `${data?.account.name ?? a.title} | ${p.title}`, description: a.subtitle, canonicalPath: `${ROUTES.opsAccounts}/${id}` });

  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const acc = data.account;
  const days = new Map<string, Row>();
  for (const v of data.volume) {
    const key = v.day.slice(0, 10);
    const r = days.get(key) ?? { bucket: key, allow: 0, hold: 0, deny: 0 };
    r.allow = Number(r.allow) + Number(v.allow);
    r.hold = Number(r.hold) + Number(v.hold);
    r.deny = Number(r.deny) + Number(v.deny);
    days.set(key, r);
  }
  const s = t.console.analytics.series;

  return (
    <div className="space-y-5">
      <Link to={ROUTES.opsAccounts} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {a.title}
      </Link>
      <PageHeader
        title={acc.name}
        subtitle={`${a.types[acc.account_type] ?? acc.account_type} · ${acc.slug} · ${fmtTime(acc.created_at, locale)}`}
        aside={<Pill tone={accountTone(acc)}>{acc.suspended_at ? a.statuses.SUSPENDED : a.statuses[acc.status]}</Pill>}
      />
      {acc.suspended_at && <Callout tone="bad">{fill(a.suspendedBecause, { reason: acc.suspended_reason ?? '—' })}</Callout>}

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title={a.profile} className="xl:col-span-2">
          <KV
            rows={[
              [a.plan, acc.plan],
              [a.website, acc.website ?? '—'],
              [a.webhookUrl, acc.webhook_url ?? '—'],
              [a.origins, acc.allowed_origins.join(', ') || '—'],
              [a.sites, data.sites.map((x) => x.domain).join(', ') || '—'],
            ]}
          />
        </Panel>
        {isAdmin && (
          <Panel title={a.status}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Select
                  label={a.plan}
                  value={acc.plan}
                  onChange={(plan) => void act.run('plan', async () => { await api.patch(`/ops/accounts/${id}`, { plan }); reload(); })}
                  options={['starter', 'business', 'enterprise'].map((v) => ({ value: v, label: v }))}
                />
                <Select
                  label={a.status}
                  value={acc.status}
                  onChange={(status) => void act.run('status', async () => { await api.patch(`/ops/accounts/${id}`, { status }); reload(); })}
                  options={(['ONBOARDING', 'SANDBOX', 'LIVE'] as const).map((v) => ({ value: v, label: a.statuses[v] }))}
                />
              </div>
              {acc.suspended_at ? (
                <Btn variant="primary" busy={act.busy === 'reactivate'} onClick={() => void act.run('reactivate', async () => { await api.post(`/ops/accounts/${id}/reactivate`); reload(); })}>
                  {a.reactivate}
                </Btn>
              ) : (
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act.run('suspend', async () => {
                      await api.post(`/ops/accounts/${id}/suspend`, { reason });
                      setReason('');
                      reload();
                    });
                  }}
                >
                  <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{a.suspendHelp}</p>
                  <input
                    required
                    minLength={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={a.suspendReason}
                    aria-label={a.suspendReason}
                    className="w-full rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-2 text-sm"
                  />
                  <Btn type="submit" variant="danger" busy={act.busy === 'suspend'}>
                    {a.suspend}
                  </Btn>
                </form>
              )}
              <ErrorNote error={act.error} />
            </div>
          </Panel>
        )}
      </div>

      <Panel>
        <StackedBars
          title={a.volume}
          rows={[...days.values()]}
          series={[
            { key: 'allow', label: s.allow, color: 'var(--viz-good)' },
            { key: 'hold', label: s.hold, color: 'var(--viz-warning)' },
            { key: 'deny', label: s.deny, color: 'var(--viz-critical)' },
          ]}
          formatX={(b) => b.slice(5)}
          empty={p.common.none}
          height={160}
        />
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={`${a.members} (${data.members.length})`}>
          <Table head={[p.users.cols.user, p.users.cols.role, p.users.cols.lastLogin]} empty={data.members.length ? false : p.common.none}>
            {data.members.map((m) => (
              <tr key={m.id}>
                <Td>
                  <Link to={`${ROUTES.opsUsers}/${m.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">{m.name}</Link>
                  <div className="text-[11px] text-[var(--ng-admin-text-muted)]">{m.email}</div>
                </Td>
                <Td>{t.console.memberRoles[m.role as 'OWNER'] ?? m.role}</Td>
                <Td mono>{ago(m.last_login_at, p.common.never)}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title={`${a.keys} (${data.keys.filter((k) => !k.revoked_at).length})`}>
          <Table head={[a.key, p.tx.cols.mode, '']} empty={data.keys.length ? false : p.common.none}>
            {data.keys.map((k) => (
              <tr key={k.id} className={k.revoked_at ? 'opacity-50' : ''}>
                <Td>
                  {k.label}
                  <div className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{k.prefix}…</div>
                </Td>
                <Td><Pill tone={k.livemode ? 'neutral' : 'info'}>{k.livemode ? p.common.live : p.common.test}</Pill></Td>
                <Td mono className="text-[11px]">{k.revoked_at ? a.revoked : fill(a.lastUsed, { when: ago(k.last_used_at, p.common.never) })}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>

      <Panel
        title={a.recent}
        aside={
          <Link to={`${ROUTES.opsTransactions}?tenant=${id}`} className="text-xs font-semibold text-[var(--ng-accent-text)] hover:underline">
            {p.common.open}
          </Link>
        }
      >
        <Table head={[p.tx.cols.when, p.tx.cols.order, p.tx.cols.amount, p.tx.cols.verdict, p.tx.cols.mode]} empty={data.recent.length ? false : p.common.none}>
          {data.recent.map((r) => (
            <tr key={r.id}>
              <Td mono className="whitespace-nowrap">{fmtTime(r.created_at, locale)}</Td>
              <Td><Link to={`${ROUTES.opsTransactions}/${r.id}`} className="font-mono-tabular hover:underline">{r.order_ref}</Link></Td>
              <Td mono>{fmtMoney(r.amount_cents, r.currency, locale)}</Td>
              <Td><Pill tone={verdictTone(r.verdict)}>{r.verdict ?? '—'}</Pill></Td>
              <Td>{r.livemode ? p.common.live : p.common.test}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
