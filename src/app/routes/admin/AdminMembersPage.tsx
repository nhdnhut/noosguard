import { Fragment, useState } from 'react';
import { Check, Minus } from '@phosphor-icons/react';
import { api, type MemberRole } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, CopyValue, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Members, roles and permissions of one business. Built-in roles are fixed;
   owners compose custom roles from the permission catalog (maker ≠ checker is
   enforced on the server). Owners can require two-step sign-in. */

const ROLES: MemberRole[] = ['OWNER', 'ADMIN', 'ANALYST', 'APPROVER', 'VIEWER'];

interface MemberRow {
  id: string;
  email: string;
  name: string;
  role: MemberRole | 'CUSTOM';
  custom_role: string | null;
  two_factor: boolean;
  last_login_at: string | null;
}
interface Roles {
  catalog: string[];
  groups: Record<string, string[]>;
  builtin: Array<{ name: string; permissions: string[] }>;
  custom: Array<{ id: string; name: string; description: string; permissions: string[]; members: number }>;
  canEdit: boolean;
}

function RoleEditor({ roles, initial, onDone }: { roles: Roles; initial?: Roles['custom'][number]; onDone: () => void }) {
  const { t } = useI18n();
  const r = t.console.teamRoles;
  const { tenantId } = useConsole();
  const act = useAction();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [perms, setPerms] = useState<Set<string>>(new Set(initial?.permissions ?? ['sessions.read']));
  const toggle = (p: string) => {
    const next = new Set(perms);
    if (next.has(p)) next.delete(p);
    else next.add(p);
    setPerms(next);
  };
  const conflict = perms.has('policies.propose') && perms.has('policies.approve');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void act.run('save', async () => {
          const body = { name: name.trim(), description: description.trim(), permissions: [...perms] };
          if (initial) await api.put(`/team/roles/${initial.id}?tenant=${tenantId}`, body);
          else await api.post(`/team/roles?tenant=${tenantId}`, body);
          onDone();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={r.name} value={name} onChange={(e) => setName(e.target.value)} placeholder={r.namePlaceholder} />
        <Field label={r.description} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(roles.groups).map(([g, list]) => (
          <fieldset key={g} className="border border-[var(--ng-admin-border)] p-3">
            <legend className="px-1 font-display text-[12px] font-semibold uppercase tracking-[0.04em]">{(r.groups as Record<string, string>)[g] ?? g}</legend>
            {list.map((p) => (
              <label key={p} className="flex items-start gap-2 py-1 text-xs">
                <input type="checkbox" className="mt-0.5" checked={perms.has(p)} disabled={p === 'sessions.read'} onChange={() => toggle(p)} />
                <span>
                  <span className="font-semibold text-[var(--ng-admin-text)]">{(r.perm as Record<string, { t: string; d: string }>)[p]?.t ?? p}</span>
                  <span className="block text-[var(--ng-admin-text-muted)]">{(r.perm as Record<string, { t: string; d: string }>)[p]?.d}</span>
                </span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {conflict && <Callout tone="bad">{r.makerChecker}</Callout>}
      <ErrorNote error={act.error} />
      <div className="flex gap-2">
        <Btn type="submit" variant="primary" busy={act.busy === 'save'} disabled={name.trim().length < 2 || conflict}>
          {initial ? r.save : r.create}
        </Btn>
        <Btn onClick={onDone}>{r.cancel}</Btn>
      </div>
    </form>
  );
}

function RolesPanel({ onChanged }: { onChanged: () => void }) {
  const { t } = useI18n();
  const r = t.console.teamRoles;
  const { tenantId } = useConsole();
  const data = usePoll<Roles>(tenantId ? `/team/roles?tenant=${tenantId}` : null, 0);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const act = useAction();
  if (!data.data) return <LoadState loading={data.loading} error={data.error} onRetry={data.reload} />;
  const roles = data.data;
  const cols = [...roles.builtin.map((b) => ({ key: b.name, label: (t.console.memberRoles as Record<string, string>)[b.name] ?? b.name, perms: new Set(b.permissions), custom: null as Roles['custom'][number] | null })), ...roles.custom.map((c) => ({ key: c.id, label: c.name, perms: new Set(c.permissions), custom: c }))];
  const done = () => {
    setEditing(null);
    data.reload();
    onChanged();
  };
  return (
    <Panel
      title={r.title}
      aside={
        roles.canEdit && editing === null ? (
          <Btn variant="primary" onClick={() => setEditing('new')}>
            {r.new}
          </Btn>
        ) : undefined
      }
    >
      <p className="mb-3 max-w-3xl text-xs text-[var(--ng-admin-text-muted)]">{roles.canEdit ? r.intro : r.introReadOnly}</p>
      {editing && (
        <div className="mb-5 border border-[var(--ng-accent-border,var(--ng-admin-border))] p-4">
          <RoleEditor key={editing} roles={roles} initial={editing === 'new' ? undefined : roles.custom.find((c) => c.id === editing)} onDone={done} />
        </div>
      )}
      <ErrorNote error={act.error} />
      <div className="-mx-4 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--ng-admin-text)] font-display text-[11px] uppercase tracking-[0.05em] text-[var(--ng-admin-text-muted)]">
              <th scope="col" className="px-4 py-2">{r.permission}</th>
              {cols.map((c) => (
                <th key={c.key} scope="col" className="px-2 py-2 text-center">
                  {c.label}
                  {c.custom && roles.canEdit && (
                    <span className="mt-1 flex justify-center gap-1 normal-case tracking-normal">
                      <button type="button" className="text-[var(--ng-accent-text)] hover:underline" onClick={() => setEditing(c.custom!.id)}>
                        {r.edit}
                      </button>
                      <button
                        type="button"
                        className="text-[var(--ng-deny)] hover:underline disabled:opacity-40"
                        disabled={c.custom.members > 0}
                        title={c.custom.members > 0 ? fill(r.inUse, { n: c.custom.members }) : r.deleteHint}
                        onClick={() =>
                          void act.run(c.key, async () => {
                            await api.del(`/team/roles/${c.key}?tenant=${tenantId}`);
                            data.reload();
                          })
                        }
                      >
                        {r.delete}
                      </button>
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ng-admin-border)]">
            {Object.entries(roles.groups).map(([g, list]) => (
              <Fragment key={g}>
                <tr className="bg-[var(--ng-admin-elevated)]">
                  <th scope="rowgroup" colSpan={cols.length + 1} className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text-secondary)]">
                    {(r.groups as Record<string, string>)[g] ?? g}
                  </th>
                </tr>
                {list.map((p) => (
                  <tr key={p}>
                    <th scope="row" className="px-4 py-1.5 font-normal">
                      <span className="text-[var(--ng-admin-text)]">{(r.perm as Record<string, { t: string; d: string }>)[p]?.t ?? p}</span>
                      <span className="block text-[11px] text-[var(--ng-admin-text-muted)]">{(r.perm as Record<string, { t: string; d: string }>)[p]?.d}</span>
                    </th>
                    {cols.map((c) => (
                      <td key={c.key} className="px-2 py-1.5 text-center">
                        {c.perms.has(p) ? (
                          <Check size={14} weight="bold" className="inline text-[var(--ng-allow)]" aria-label={r.yes} />
                        ) : (
                          <Minus size={14} className="inline text-[var(--ng-admin-text-muted)]" aria-label={r.no} />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export default function AdminMembersPage() {
  const { t, locale } = useI18n();
  const m = t.console.members;
  const r = t.console.teamRoles;
  const { tenant, tenantId, allowed, user, refreshTenants } = useConsole();
  const { data, error, loading, reload } = usePoll<{ members: MemberRow[] }>(tenantId ? `/tenants/${tenantId}/members` : null, 0);
  const roles = usePoll<Roles>(tenantId ? `/team/roles?tenant=${tenantId}` : null, 0);
  const act = useAction();
  const [form, setForm] = useState({ email: '', name: '', role: 'ANALYST' as string });
  const [reveal, setReveal] = useState<{ email: string; password: string } | null>(null);
  const isOwner = tenant?.member_role === 'OWNER';

  useDocumentMeta({ title: `${m.title} | NoosGuard Console`, description: m.subtitle, canonicalPath: ROUTES.adminMembers });

  const roleOptions = [
    ...ROLES.map((x) => ({ value: x, label: t.console.memberRoles[x] })),
    ...(roles.data?.custom ?? []).map((c) => ({ value: `custom:${c.id}`, label: `${c.name} (${r.custom})` })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={m.title} subtitle={fill(m.subtitle, { name: tenant?.name ?? '' })} />
      <ErrorNote error={act.error} />
      {reveal && (
        <Callout tone="warn" live title={fill(m.initialPassword, { email: reveal.email })}>
          <CopyValue value={reveal.password} />
        </Callout>
      )}
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data && (
        <Panel
          title={m.title}
          aside={
            isOwner ? (
              <label className="inline-flex items-center gap-2 text-xs" title={r.require2faHint}>
                <input
                  type="checkbox"
                  checked={Boolean(tenant?.require_2fa)}
                  onChange={(e) =>
                    void act.run('2fa', async () => {
                      await api.patch(`/tenants/${tenantId}`, { requireTwoFactor: e.target.checked });
                      await refreshTenants();
                    })
                  }
                />
                {r.require2fa}
              </label>
            ) : undefined
          }
        >
          <Table head={[...Object.values(m.columns), r.twoFactor, t.console.common.actions]}>
            {data.members.map((row) => (
              <tr key={row.id}>
                <Td className="text-[var(--ng-admin-text)]">{row.name}</Td>
                <Td mono>{row.email}</Td>
                <Td>
                  <Pill tone={row.role === 'OWNER' ? 'info' : row.role === 'APPROVER' ? 'ok' : row.role === 'ANALYST' ? 'ai' : 'neutral'}>
                    {row.role === 'CUSTOM' ? row.custom_role : t.console.memberRoles[row.role]}
                  </Pill>
                </Td>
                <Td mono>{row.last_login_at ? fmtTime(row.last_login_at, locale) : t.console.common.never}</Td>
                <Td>{row.two_factor ? <Pill tone="ok">{r.on}</Pill> : <Pill tone={tenant?.require_2fa ? 'bad' : 'neutral'}>{r.off}</Pill>}</Td>
                <Td>
                  {allowed('members') && row.id !== user?.id ? (
                    <Btn
                      variant="danger"
                      className="!min-h-[28px] !px-2.5"
                      busy={act.busy === row.id}
                      title={m.removeHint}
                      onClick={() =>
                        act.run(row.id, async () => {
                          await api.post(`/tenants/${tenantId}/members/${row.id}/remove`);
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
          <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{m.changeRoleHint}</p>
        </Panel>
      )}
      {allowed('members') && (
        <Panel title={m.add}>
          <form
            className="grid gap-3 md:grid-cols-[1fr_1fr_240px_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              void act.run('add', async () => {
                const custom = form.role.startsWith('custom:') ? form.role.slice(7) : null;
                const res = await api.post<{ initialPassword: string | null }>(`/tenants/${tenantId}/members`, {
                  email: form.email,
                  name: form.name,
                  role: custom ? 'CUSTOM' : form.role,
                  ...(custom ? { customRoleId: custom } : {}),
                });
                if (res.initialPassword) setReveal({ email: form.email, password: res.initialPassword });
                setForm({ email: '', name: '', role: form.role });
                await reload();
              });
            }}
          >
            <Field label={m.email} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Field label={m.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Select label={m.role} value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={roleOptions} />
            <Btn type="submit" variant="primary" busy={act.busy === 'add'} disabled={!form.email.includes('@') || form.name.trim().length < 2}>
              {m.add}
            </Btn>
          </form>
        </Panel>
      )}
      <RolesPanel onChanged={() => roles.reload()} />
    </div>
  );
}
