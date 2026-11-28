import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, useAction, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { ago, Pager, SearchBox, useFilters } from './opsKit';

interface Conn {
  keys: Array<{ id: string; label: string; prefix: string; livemode: boolean; last_used_at: string | null; revoked_at: string | null; tenant_id: string; tenant: string }>;
  sites: Array<{ id: string; name: string; domain: string; platform: string; tenant_id: string; tenant: string }>;
  failing: Array<{ id: string; event: string; status: string; attempts: number; last_status_code: number | null; last_error: string | null; created_at: string; tenant_id: string; tenant: string; webhook_url: string | null }>;
  webhooks: Array<{ tenant_id: string; tenant: string; webhook_url: string | null; delivered: string; failed: string; avg_ms: string | null }>;
}

export function OpsConnectionsPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const c = p.connections;
  const { user } = useConsole();
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const { data, error, loading, reload } = usePoll<Conn>('/ops/connections', 15_000);
  const act = useAction();
  useDocumentMeta({ title: `${c.title} | ${p.title}`, description: c.subtitle, canonicalPath: ROUTES.opsConnections });
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const post = (key: string, path: string) =>
    act.run(key, async () => {
      await api.post(path);
      reload();
    });

  return (
    <div className="space-y-5">
      <PageHeader title={c.title} subtitle={c.subtitle} />
      <ErrorNote error={act.error} />
      <Panel title={`${c.failing} (${data.failing.length})`}>
        <Table head={[p.tx.cols.when, p.accounts.cols.name, 'Event', p.users.cols.status, 'HTTP / error', '']} empty={data.failing.length ? false : p.common.none}>
          {data.failing.map((w) => (
            <tr key={w.id}>
              <Td mono className="whitespace-nowrap">{fmtTime(w.created_at, locale)}</Td>
              <Td>
                <Link to={`${ROUTES.opsAccounts}/${w.tenant_id}`} className="hover:underline">{w.tenant}</Link>
                <div className="max-w-[220px] truncate text-[11px] text-[var(--ng-admin-text-muted)]">{w.webhook_url ?? c.noUrl}</div>
              </Td>
              <Td mono>{w.event}</Td>
              <Td><Pill tone={verdictTone(w.status)}>{w.status} · {w.attempts}</Pill></Td>
              <Td mono className="max-w-[240px] break-words text-[11px]">{w.last_status_code ?? ''} {w.last_error ?? ''}</Td>
              <Td>{isAdmin && <Btn busy={act.busy === w.id} onClick={() => void post(w.id, `/ops/webhooks/${w.id}/redeliver`)}>{c.redeliver}</Btn>}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title={c.health}>
        <Table head={[p.accounts.cols.name, 'URL', c.delivered, c.failed, c.avg]} empty={data.webhooks.length ? false : p.common.none}>
          {data.webhooks.map((w) => (
            <tr key={w.tenant_id}>
              <Td><Link to={`${ROUTES.opsAccounts}/${w.tenant_id}`} className="hover:underline">{w.tenant}</Link></Td>
              <Td className="max-w-[280px] truncate text-[11px]">{w.webhook_url ?? c.noUrl}</Td>
              <Td mono>{w.delivered}</Td>
              <Td mono className={Number(w.failed) ? 'text-rose-600' : ''}>{w.failed}</Td>
              <Td mono>{w.avg_ms ?? '—'}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={`${c.keys} (${data.keys.filter((k) => !k.revoked_at).length})`}>
          <Table head={[p.accounts.key, p.accounts.cols.name, p.tx.cols.mode, '']} empty={data.keys.length ? false : p.common.none}>
            {data.keys.map((k) => (
              <tr key={k.id} className={k.revoked_at ? 'opacity-50' : ''}>
                <Td>
                  {k.label}
                  <div className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{k.prefix}… · {k.revoked_at ? p.accounts.revoked : ago(k.last_used_at, p.common.never)}</div>
                </Td>
                <Td><Link to={`${ROUTES.opsAccounts}/${k.tenant_id}`} className="hover:underline">{k.tenant}</Link></Td>
                <Td><Pill tone={k.livemode ? 'neutral' : 'info'}>{k.livemode ? p.common.live : p.common.test}</Pill></Td>
                <Td>{isAdmin && !k.revoked_at && <Btn variant="danger" busy={act.busy === k.id} onClick={() => void post(k.id, `/ops/keys/${k.id}/revoke`)}>{c.revoke}</Btn>}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title={`${c.sites} (${data.sites.length})`}>
          <Table head={[c.sites, p.accounts.cols.name, 'Platform']} empty={data.sites.length ? false : p.common.none}>
            {data.sites.map((s) => (
              <tr key={s.id}>
                <Td mono>{s.domain}</Td>
                <Td><Link to={`${ROUTES.opsAccounts}/${s.tenant_id}`} className="hover:underline">{s.tenant}</Link></Td>
                <Td>{s.platform}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
    </div>
  );
}

interface AuditRow {
  id: string;
  action: string;
  actor_label: string;
  target: string | null;
  created_at: string;
  tenant_id: string | null;
  tenant: string | null;
}

export function OpsAuditPage() {
  const { t, locale } = useI18n();
  const p = t.platform;
  const a = p.audit;
  const f = useFilters(['q'] as const);
  const { data, error, loading, reload } = usePoll<{ events: AuditRow[]; pageSize: number }>(`/ops/audit${f.query}`, 15_000);
  useDocumentMeta({ title: `${a.title} | ${p.title}`, description: a.subtitle, canonicalPath: ROUTES.opsAudit });
  const setQ = useCallback((q: string) => f.set({ q }), [f]);
  return (
    <div className="space-y-5">
      <PageHeader title={a.title} subtitle={a.subtitle} />
      <SearchBox value={f.values.q} onChange={setQ} placeholder={a.searchPlaceholder} />
      <Panel>
        {!data ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <>
            <Table head={[a.cols.when, a.cols.actor, a.cols.action, a.cols.account, a.cols.target]} empty={data.events.length ? false : p.common.none}>
              {data.events.map((e) => (
                <tr key={e.id}>
                  <Td mono className="whitespace-nowrap">{fmtTime(e.created_at, locale)}</Td>
                  <Td className="max-w-[220px] truncate">{e.actor_label}</Td>
                  <Td mono>{e.action}</Td>
                  <Td>{e.tenant_id ? <Link to={`${ROUTES.opsAccounts}/${e.tenant_id}`} className="hover:underline">{e.tenant}</Link> : '—'}</Td>
                  <Td className="max-w-[220px] truncate font-mono-tabular text-[11px]">{e.target ?? '—'}</Td>
                </tr>
              ))}
            </Table>
            <Pager page={f.page} pageSize={data.pageSize} onPage={(n) => f.set({ page: String(n) })} />
          </>
        )}
      </Panel>
    </div>
  );
}
