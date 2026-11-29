import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { ago } from './opsKit';
import { ResetLink } from './OpsUsersPage';

type Role = 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'AUDITOR' | 'SUPPORT' | 'COMPLIANCE' | 'MERCHANT' | 'MERCHANT_APPROVER';
interface Detail {
  user: { id: string; email: string; name: string; role: Role; disabled: boolean; created_at: string; last_login_at: string | null };
  memberships: Array<{ tenant_id: string; name: string; slug: string; role: string }>;
  activeSessions: number;
  activity: Array<{ action: string; target: string | null; created_at: string }>;
}

export default function OpsUserPage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const p = t.platform;
  const u = p.users;
  const { user: me } = useConsole();
  const isAdmin = me?.role === 'PLATFORM_ADMIN';
  const { data, error, loading, reload } = usePoll<Detail>(`/ops/users/${id}`, 20_000);
  const act = useAction();
  const [link, setLink] = useState<string | null>(null);
  useDocumentMeta({ title: `${data?.user.name ?? u.title} | ${p.title}`, description: u.subtitle, canonicalPath: `${ROUTES.opsUsers}/${id}` });

  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const usr = data.user;
  const self = me?.id === usr.id;
  const post = (key: string, path: string, body: unknown = {}) =>
    act.run(key, async () => {
      await api.post(path, body);
      reload();
    });

  return (
    <div className="space-y-5">
      <Link to={ROUTES.opsUsers} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {u.title}
      </Link>
      <PageHeader
        title={usr.name}
        subtitle={`${usr.email} · ${t.console.roles[usr.role] ?? usr.role} · ${fill(u.sessions, { n: data.activeSessions })}`}
        aside={<Pill tone={usr.disabled ? 'bad' : 'ok'}>{usr.disabled ? u.disabled : u.active}</Pill>}
      />

      {isAdmin && !self && (
        <Panel>
          <div className="flex flex-wrap items-end gap-3">
            {usr.disabled ? (
              <Btn busy={act.busy === 'enable'} onClick={() => void post('enable', `/ops/users/${id}/enable`)}>{u.enable}</Btn>
            ) : (
              <Btn variant="danger" busy={act.busy === 'disable'} onClick={() => void post('disable', `/ops/users/${id}/disable`)}>{u.disable}</Btn>
            )}
            <Btn busy={act.busy === 'logout'} title={u.logoutHint} onClick={() => void post('logout', `/ops/users/${id}/logout`)}>{u.logout}</Btn>
            <Btn busy={act.busy === 'reset2fa'} title={u.reset2faHint} onClick={() => void post('reset2fa', `/ops/users/${id}/reset-2fa`)}>{u.reset2fa}</Btn>
            <Btn
              busy={act.busy === 'reset'}
              onClick={() =>
                void act.run('reset', async () => {
                  const res = await api.post<{ resetPath: string }>(`/ops/users/${id}/reset-password`);
                  setLink(res.resetPath);
                })
              }
            >
              {u.reset}
            </Btn>
            <div className="w-56">
              <Select
                label={u.role}
                value={usr.role}
                onChange={(role) => void post('role', `/ops/users/${id}/role`, { role })}
                options={(['MERCHANT', 'FRAUD_ANALYST', 'AUDITOR', 'SUPPORT', 'COMPLIANCE', 'PLATFORM_ADMIN'] as const).map((r) => ({ value: r, label: t.console.roles[r] }))}
              />
            </div>
          </div>
          <ErrorNote error={act.error} />
          {link && <div className="mt-3"><ResetLink path={link} /></div>}
        </Panel>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={p.users.cols.memberships}>
          <Table head={[p.accounts.cols.name, p.users.cols.role, '']} empty={data.memberships.length ? false : p.common.none}>
            {data.memberships.map((m) => (
              <tr key={m.tenant_id}>
                <Td><Link to={`${ROUTES.opsAccounts}/${m.tenant_id}`} className="font-semibold hover:underline">{m.name}</Link></Td>
                <Td>{t.console.memberRoles[m.role as 'OWNER'] ?? m.role}</Td>
                <Td>
                  {isAdmin && (
                    <Btn busy={act.busy === `rm-${m.tenant_id}`} onClick={() => void post(`rm-${m.tenant_id}`, `/ops/users/${id}/memberships/${m.tenant_id}/remove`)}>
                      {u.removeMembership}
                    </Btn>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title={u.activity}>
          <Table head={[p.audit.cols.when, p.audit.cols.action, p.audit.cols.target]} empty={data.activity.length ? false : p.common.none}>
            {data.activity.map((e, i) => (
              <tr key={`${e.created_at}-${i}`}>
                <Td mono className="whitespace-nowrap">{fmtTime(e.created_at, locale)}</Td>
                <Td mono>{e.action}</Td>
                <Td className="max-w-[200px] truncate">{e.target ?? '—'}</Td>
              </tr>
            ))}
          </Table>
          <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{p.users.cols.lastLogin}: {ago(usr.last_login_at, p.common.never)}</p>
        </Panel>
      </div>
    </div>
  );
}
