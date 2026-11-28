import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, fmtMoney, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, useAction, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { ago, Pager, SearchBox, useFilters } from './opsKit';

interface Row {
  id: string;
  email: string;
  display_name: string;
  status: 'ACTIVE' | 'LOCKED';
  last_seen_at: string | null;
  passkeys: string;
  links: string;
  approvals: string;
}

export function OpsNoosidListPage() {
  const { t } = useI18n();
  const p = t.platform;
  const n = p.noosid;
  const f = useFilters(['q'] as const);
  const { data, error, loading, reload } = usePoll<{ users: Row[]; total: number; pageSize: number }>(`/ops/noosid-users${f.query}`, 20_000);
  useDocumentMeta({ title: `${n.title} | ${p.title}`, description: n.subtitle, canonicalPath: ROUTES.opsNoosid });
  const setQ = useCallback((q: string) => f.set({ q }), [f]);
  return (
    <div className="space-y-5">
      <PageHeader title={n.title} subtitle={n.subtitle} />
      <SearchBox value={f.values.q} onChange={setQ} placeholder={n.searchPlaceholder} />
      <Panel>
        {!data ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <>
            <Table head={[n.cols.user, n.cols.passkeys, n.cols.links, n.cols.approvals, n.cols.status, n.cols.seen]} empty={data.users.length ? false : p.common.none}>
              {data.users.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--ng-admin-hover)]">
                  <Td>
                    <Link to={`${ROUTES.opsNoosid}/${r.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">{r.display_name}</Link>
                    <div className="text-[11px] text-[var(--ng-admin-text-muted)]">{r.email}</div>
                  </Td>
                  <Td mono>{r.passkeys}</Td>
                  <Td mono>{r.links}</Td>
                  <Td mono>{r.approvals}</Td>
                  <Td><Pill tone={r.status === 'ACTIVE' ? 'ok' : 'bad'}>{r.status}</Pill></Td>
                  <Td mono>{ago(r.last_seen_at, p.common.never)}</Td>
                </tr>
              ))}
            </Table>
            <Pager page={f.page} total={data.total} pageSize={data.pageSize} onPage={(x) => f.set({ page: String(x) })} />
          </>
        )}
      </Panel>
    </div>
  );
}

interface Detail {
  user: { id: string; email: string; display_name: string; status: 'ACTIVE' | 'LOCKED'; created_at: string; last_seen_at: string | null };
  passkeys: Array<{ id: string; label: string; kind: string; device_type: string; backed_up: boolean; status: string; created_at: string; last_used_at: string | null }>;
  links: Array<{ id: string; tenant: string; livemode: boolean; status: string; created_at: string }>;
  approvals: Array<{ id: string; status: string; created_at: string; tenant: string; amount_cents: number; currency: string; order_ref: string }>;
}

export function OpsNoosidUserPage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const p = t.platform;
  const n = p.noosid;
  const { user } = useConsole();
  const { data, error, loading, reload } = usePoll<Detail>(`/ops/noosid-users/${id}`, 20_000);
  const act = useAction();
  useDocumentMeta({ title: `${data?.user.display_name ?? n.title} | ${p.title}`, description: n.subtitle, canonicalPath: `${ROUTES.opsNoosid}/${id}` });
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const u = data.user;
  const locked = u.status === 'LOCKED';

  return (
    <div className="space-y-5">
      <Link to={ROUTES.opsNoosid} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {n.title}
      </Link>
      <PageHeader title={u.display_name} subtitle={`${u.email} · ${fmtTime(u.created_at, locale)}`} aside={<Pill tone={locked ? 'bad' : 'ok'}>{u.status}</Pill>} />
      {user?.role === 'PLATFORM_ADMIN' && (
        <Panel>
          <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{n.lockHelp}</p>
          <Btn
            variant={locked ? 'default' : 'danger'}
            busy={act.busy === 'lock'}
            onClick={() =>
              void act.run('lock', async () => {
                await api.post(`/ops/noosid-users/${id}/${locked ? 'unlock' : 'lock'}`);
                reload();
              })
            }
          >
            {locked ? n.unlock : n.lock}
          </Btn>
          <ErrorNote error={act.error} />
        </Panel>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={n.passkeys}>
          <Table head={[n.passkeys, 'Type', p.users.cols.status, n.cols.seen]} empty={data.passkeys.length ? false : p.common.none}>
            {data.passkeys.map((k) => (
              <tr key={k.id}>
                <Td>{k.label}</Td>
                <Td mono>{k.kind}{k.backed_up ? ' · synced' : ''}</Td>
                <Td><Pill tone={k.status === 'ACTIVE' ? 'ok' : 'neutral'}>{k.status}</Pill></Td>
                <Td mono>{ago(k.last_used_at, p.common.never)}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title={n.links}>
          <Table head={[p.accounts.cols.name, p.tx.cols.mode, p.users.cols.status]} empty={data.links.length ? false : p.common.none}>
            {data.links.map((l) => (
              <tr key={l.id}>
                <Td>{l.tenant}</Td>
                <Td>{l.livemode ? p.common.live : p.common.test}</Td>
                <Td><Pill tone={l.status === 'ACTIVE' ? 'ok' : 'neutral'}>{l.status}</Pill></Td>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
      <Panel title={n.approvals}>
        <Table head={[p.tx.cols.when, p.tx.cols.account, p.tx.cols.order, p.tx.cols.amount, p.users.cols.status]} empty={data.approvals.length ? false : p.common.none}>
          {data.approvals.map((a) => (
            <tr key={a.id}>
              <Td mono className="whitespace-nowrap">{fmtTime(a.created_at, locale)}</Td>
              <Td>{a.tenant}</Td>
              <Td mono>{a.order_ref}</Td>
              <Td mono>{fmtMoney(a.amount_cents, a.currency, locale)}</Td>
              <Td><Pill tone={verdictTone(a.status === 'DENIED' ? 'DENY' : a.status)}>{a.status}</Pill></Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
