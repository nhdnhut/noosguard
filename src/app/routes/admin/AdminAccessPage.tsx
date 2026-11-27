import { useState } from 'react';
import { api, type Role } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, Field, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenant_name: string | null;
  disabled: boolean;
  last_login_at: string | null;
}

const ROLES: Role[] = ['PLATFORM_ADMIN', 'FRAUD_ANALYST', 'MERCHANT_APPROVER', 'AUDITOR'];

export default function AdminAccessPage() {
  const { t, locale } = useI18n();
  const c = t.console;
  const a = c.access;
  const { can, tenants, user } = useConsole();
  const canRead = can('PLATFORM_ADMIN', 'AUDITOR');
  const users = usePoll<{ users: UserRow[] }>(canRead ? '/users' : null, 0);
  const act = useAction();
  const [form, setForm] = useState({ email: '', name: '', role: 'FRAUD_ANALYST' as Role, tenantId: '', password: '' });

  useDocumentMeta({ title: `${a.title} | NoosGuard Console`, description: a.subtitle, canonicalPath: ROUTES.adminAccess });

  return (
    <div className="space-y-6">
      <PageHeader title={a.title} subtitle={a.subtitle} />
      <Panel title={c.roles[user?.role ?? 'AUDITOR']}>
        <ul className="grid gap-2 text-xs sm:grid-cols-2">
          {ROLES.map((r) => (
            <li key={r} className="flex items-center gap-2">
              <Pill tone={r === user?.role ? 'info' : 'neutral'}>{r}</Pill>
              <span className="text-[var(--ng-admin-text-secondary)]">{c.roles[r]}</span>
            </li>
          ))}
        </ul>
      </Panel>
      {!canRead ? (
        <p className="text-sm text-[var(--ng-admin-text-muted)]">{c.common.forbidden}</p>
      ) : (
        <>
          <ErrorNote error={act.error} />
          {!users.data && <LoadState loading={users.loading} error={users.error} onRetry={users.reload} />}
          {users.data && (
            <Panel title={a.title}>
              <Table head={[...Object.values(a.columns), c.common.actions]}>
                {users.data.users.map((u) => (
                  <tr key={u.id} className={u.disabled ? 'opacity-55' : ''}>
                    <Td>{u.name}</Td>
                    <Td mono>{u.email}</Td>
                    <Td>
                      <Pill tone="info">{u.role}</Pill>
                    </Td>
                    <Td>{u.tenant_name ?? '—'}</Td>
                    <Td mono>{u.last_login_at ? fmtTime(u.last_login_at, locale) : c.common.never}</Td>
                    <Td>{u.disabled ? <Pill tone="bad">{a.disabled}</Pill> : <Pill tone="ok">{a.active}</Pill>}</Td>
                    <Td>
                      {can('PLATFORM_ADMIN') && !u.disabled && u.id !== user?.id ? (
                        <Btn
                          variant="danger"
                          busy={act.busy === u.id}
                          onClick={() => act.run(u.id, async () => {
                            await api.post(`/users/${u.id}/disable`);
                            await users.reload();
                          })}
                        >
                          {a.disable}
                        </Btn>
                      ) : (
                        '—'
                      )}
                    </Td>
                  </tr>
                ))}
              </Table>
            </Panel>
          )}
          {can('PLATFORM_ADMIN') && (
            <Panel title={a.createTitle}>
              <form
                className="grid gap-3 md:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act.run('create', async () => {
                    await api.post('/users', { ...form, tenantId: form.tenantId || null });
                    setForm({ email: '', name: '', role: 'FRAUD_ANALYST', tenantId: '', password: '' });
                    await users.reload();
                  });
                }}
              >
                <Field label={a.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <Field label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <Select
                  label={a.role}
                  value={form.role}
                  onChange={(v) => setForm({ ...form, role: v as Role })}
                  options={ROLES.map((r) => ({ value: r, label: c.roles[r] }))}
                />
                <Select
                  label={c.common.tenant}
                  value={form.tenantId}
                  onChange={(v) => setForm({ ...form, tenantId: v })}
                  options={[{ value: '', label: a.tenantNone }, ...tenants.map((tn) => ({ value: tn.id, label: tn.name }))]}
                />
                <Field label={a.password} type="password" minLength={12} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                <div className="flex items-end">
                  <Btn type="submit" variant="primary" busy={act.busy === 'create'} disabled={form.password.length < 12 || !form.email || form.name.length < 2}>
                    {a.create}
                  </Btn>
                </div>
              </form>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
