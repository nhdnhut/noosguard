import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, CopyValue, ErrorNote, Field, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { ago, Chips, Pager, SearchBox, useFilters } from './opsKit';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: 'PLATFORM_ADMIN' | 'FRAUD_ANALYST' | 'AUDITOR' | 'SUPPORT' | 'COMPLIANCE' | 'MERCHANT' | 'MERCHANT_APPROVER';
  disabled: boolean;
  last_login_at: string | null;
  memberships: Array<{ tenantId: string; tenant: string; role: string }>;
}

/** Shows a one-time password link built for the dashboard host. */
export function ResetLink({ path }: { path: string }) {
  const { t } = useI18n();
  return (
    <Callout tone="info" live>
      <p className="mb-2 text-xs">{t.platform.users.resetDone}</p>
      <CopyValue value={`${window.location.origin}${path}`} />
    </Callout>
  );
}

export default function OpsUsersPage() {
  const { t } = useI18n();
  const p = t.platform;
  const u = p.users;
  const { user } = useConsole();
  const f = useFilters(['q', 'kind'] as const);
  const { data, error, loading, reload } = usePoll<{ users: UserRow[]; total: number; pageSize: number }>(`/ops/users${f.query}`, 20_000);
  const act = useAction();
  const [form, setForm] = useState({ email: '', name: '', role: 'FRAUD_ANALYST' });
  const [link, setLink] = useState<string | null>(null);
  useDocumentMeta({ title: `${u.title} | ${p.title}`, description: u.subtitle, canonicalPath: ROUTES.opsUsers });
  const setQ = useCallback((q: string) => f.set({ q }), [f]);

  return (
    <div className="space-y-5">
      <PageHeader title={u.title} subtitle={u.subtitle} />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={f.values.q} onChange={setQ} placeholder={u.searchPlaceholder} />
        <Chips
          value={f.values.kind as '' | 'merchant' | 'staff'}
          onChange={(kind) => f.set({ kind })}
          options={[
            { value: '', label: u.kinds.all },
            { value: 'merchant', label: u.kinds.merchant },
            { value: 'staff', label: u.kinds.staff },
          ]}
        />
      </div>
      <Panel>
        {!data ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <>
            <Table head={[u.cols.user, u.cols.role, u.cols.memberships, u.cols.status, u.cols.lastLogin]} empty={data.users.length ? false : p.common.none}>
              {data.users.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--ng-admin-hover)]">
                  <Td>
                    <Link to={`${ROUTES.opsUsers}/${r.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">{r.name}</Link>
                    <div className="text-[11px] text-[var(--ng-admin-text-muted)]">{r.email}</div>
                  </Td>
                  <Td>{t.console.roles[r.role] ?? r.role}</Td>
                  <Td className="max-w-[260px]">
                    {r.memberships.length
                      ? r.memberships.map((m) => (
                          <Link key={m.tenantId} to={`${ROUTES.opsAccounts}/${m.tenantId}`} className="mr-2 inline-block hover:underline">
                            {m.tenant} <span className="text-[var(--ng-admin-text-muted)]">· {t.console.memberRoles[m.role as 'OWNER'] ?? m.role}</span>
                          </Link>
                        ))
                      : '—'}
                  </Td>
                  <Td><Pill tone={r.disabled ? 'bad' : 'ok'}>{r.disabled ? u.disabled : u.active}</Pill></Td>
                  <Td mono>{ago(r.last_login_at, p.common.never)}</Td>
                </tr>
              ))}
            </Table>
            <Pager page={f.page} total={data.total} pageSize={data.pageSize} onPage={(n) => f.set({ page: String(n) })} />
          </>
        )}
      </Panel>

      {user?.role === 'PLATFORM_ADMIN' && (
        <Panel title={u.addStaff}>
          <form
            className="grid gap-3 sm:grid-cols-[1fr_1fr_200px_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              void act.run('create', async () => {
                const res = await api.post<{ resetPath: string }>('/ops/users', form);
                setLink(res.resetPath);
                setForm({ email: '', name: '', role: 'FRAUD_ANALYST' });
                reload();
              });
            }}
          >
            <Field label={u.name} required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Field label={u.email} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Select
              label={u.role}
              value={form.role}
              onChange={(role) => setForm({ ...form, role })}
              options={(['FRAUD_ANALYST', 'AUDITOR', 'SUPPORT', 'COMPLIANCE', 'PLATFORM_ADMIN'] as const).map((r) => ({ value: r, label: t.console.roles[r] }))}
            />
            <Btn type="submit" variant="primary" busy={act.busy === 'create'}>{u.create}</Btn>
          </form>
          <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{u.addStaffHelp}</p>
          <ErrorNote error={act.error} />
          {link && <div className="mt-3"><ResetLink path={link} /></div>}
        </Panel>
      )}
    </div>
  );
}
