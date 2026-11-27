import { useState } from 'react';
import { api, type MemberRole } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, CopyValue, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

const ROLES: MemberRole[] = ['OWNER', 'ADMIN', 'ANALYST', 'APPROVER', 'VIEWER'];

interface MemberRow {
  id: string;
  email: string;
  name: string;
  role: MemberRole;
  last_login_at: string | null;
}

export default function AdminMembersPage() {
  const { t, locale } = useI18n();
  const m = t.console.members;
  const { tenant, tenantId, allowed, user } = useConsole();
  const { data, error, loading, reload } = usePoll<{ members: MemberRow[] }>(tenantId ? `/tenants/${tenantId}/members` : null, 0);
  const act = useAction();
  const [form, setForm] = useState({ email: '', name: '', role: 'ANALYST' as MemberRole });
  const [reveal, setReveal] = useState<{ email: string; password: string } | null>(null);

  useDocumentMeta({ title: `${m.title} | NoosGuard Console`, description: m.subtitle, canonicalPath: ROUTES.adminMembers });

  return (
    <div className="space-y-6">
      <PageHeader title={m.title} subtitle={fill(m.subtitle, { name: tenant?.name ?? '' })} />
      <ErrorNote error={act.error} />
      {reveal && (
        <div role="status" className="cf-admin-panel space-y-2 rounded-xl border-amber-300 p-4 text-xs">
          <p className="font-semibold">{fill(m.initialPassword, { email: reveal.email })}</p>
          <CopyValue value={reveal.password} />
        </div>
      )}
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data && (
        <Panel title={m.title}>
          <Table head={[...Object.values(m.columns), t.console.common.actions]}>
            {data.members.map((r) => (
              <tr key={r.id}>
                <Td className="text-[var(--ng-admin-text)]">{r.name}</Td>
                <Td mono>{r.email}</Td>
                <Td>
                  <Pill tone={r.role === 'OWNER' ? 'info' : r.role === 'APPROVER' ? 'ok' : r.role === 'ANALYST' ? 'ai' : 'neutral'}>
                    {t.console.memberRoles[r.role]}
                  </Pill>
                </Td>
                <Td mono>{r.last_login_at ? fmtTime(r.last_login_at, locale) : t.console.common.never}</Td>
                <Td>
                  {allowed('members') && r.id !== user?.id ? (
                    <Btn
                      variant="danger"
                      className="!min-h-[28px] !px-2.5"
                      busy={act.busy === r.id}
                      onClick={() =>
                        act.run(r.id, async () => {
                          await api.post(`/tenants/${tenantId}/members/${r.id}/remove`);
                          await reload();
                        })
                      }
                    >
                      {m.remove}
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
      {allowed('members') && (
        <Panel title={m.add}>
          <form
            className="grid gap-3 md:grid-cols-[1fr_1fr_220px_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              void act.run('add', async () => {
                const res = await api.post<{ initialPassword: string | null }>(`/tenants/${tenantId}/members`, form);
                if (res.initialPassword) setReveal({ email: form.email, password: res.initialPassword });
                setForm({ email: '', name: '', role: form.role });
                await reload();
              });
            }}
          >
            <Field label={m.email} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Field label={m.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Select
              label={m.role}
              value={form.role}
              onChange={(v) => setForm({ ...form, role: v as MemberRole })}
              options={ROLES.map((r) => ({ value: r, label: t.console.memberRoles[r] }))}
            />
            <Btn type="submit" variant="primary" busy={act.busy === 'add'} disabled={!form.email.includes('@') || form.name.trim().length < 2}>
              {m.add}
            </Btn>
          </form>
        </Panel>
      )}
    </div>
  );
}
