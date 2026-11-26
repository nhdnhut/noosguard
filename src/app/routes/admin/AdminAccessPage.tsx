import { ShieldCheck, WarningOctagon } from '@phosphor-icons/react';
import { ADMIN_RBAC_ROLES } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AdminAccessPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { access, meta } = t.admin;

  useDocumentMeta({
    title: `${access.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminAccess,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
          {access.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{access.subtitle}</p>
      </div>

      {/* Explicit Auth Boundary Disclosure */}
      <div
        className={`rounded-xl border p-5 ${
          isDark
            ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
            : 'border-amber-200 bg-amber-50 text-amber-950'
        }`}
      >
        <div
          className={`flex items-center gap-2 ${isDark ? 'text-amber-300' : 'text-amber-800'}`}
        >
          <WarningOctagon size={20} weight="bold" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
            {access.authBoundaryWarningTitle}
          </h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed">{access.authBoundaryWarningBody}</p>
      </div>

      {/* RBAC Matrix */}
      <section className="cf-admin-panel overflow-x-auto rounded-xl p-5">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--ng-admin-border)] font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
              <th className="py-2.5 pr-3">{access.matrixColumns.role}</th>
              <th className="py-2.5 pr-3">{access.matrixColumns.organizations}</th>
              <th className="py-2.5 pr-3">{access.matrixColumns.policies}</th>
              <th className="py-2.5 pr-3">{access.matrixColumns.integrations}</th>
              <th className="py-2.5 pr-3">{access.matrixColumns.aiConsole}</th>
              <th className="py-2.5 pr-3">{access.matrixColumns.auditLogs}</th>
              <th className="py-2.5">{access.matrixColumns.accessControl}</th>
            </tr>
          </thead>
          <tbody>
            {ADMIN_RBAC_ROLES.map((role) => (
              <tr key={role.id} className="border-b border-[var(--ng-admin-border)]/70">
                <td className="py-3 pr-3">
                  <div className="font-bold text-[var(--ng-admin-text)]">{pick(role.title)}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--ng-admin-text-muted)]">
                    {role.name}
                  </div>
                </td>
                <td className="py-3 pr-3 font-mono-tabular">{role.permissions.organizations}</td>
                <td className="py-3 pr-3 font-mono-tabular">{role.permissions.policies}</td>
                <td className="py-3 pr-3 font-mono-tabular">{role.permissions.integrations}</td>
                <td className="py-3 pr-3 font-mono-tabular">{role.permissions.aiConsole}</td>
                <td className="py-3 pr-3 font-mono-tabular">{role.permissions.auditLogs}</td>
                <td className="py-3 font-mono-tabular">{role.permissions.accessControl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Role Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ADMIN_RBAC_ROLES.map((role) => (
          <article key={role.id} className="cf-admin-panel rounded-xl p-4">
            <h3 className="font-display text-sm font-bold text-[var(--ng-admin-text)]">
              {pick(role.title)}
            </h3>
            <p
              className={`mt-0.5 font-mono-tabular text-[11px] font-medium ${
                isDark ? 'text-sky-300' : 'text-[#0369A1]'
              }`}
            >
              {role.name}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ng-admin-text-muted)]">
              {pick(role.scope)}
            </p>
          </article>
        ))}
      </div>

      {/* Required Backend Contracts */}
      <section className="cf-admin-panel rounded-xl p-5">
        <div
          className={`flex items-center gap-2 ${isDark ? 'text-blue-400' : 'text-[#0051C3]'}`}
        >
          <ShieldCheck size={18} weight="bold" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[var(--ng-admin-text)]">
            {access.backendContractsTitle}
          </h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {access.backendContracts.map((item) => (
            <div
              key={item.contract}
              className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5"
            >
              <h3 className="text-xs font-bold text-[var(--ng-admin-text)]">{item.contract}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ng-admin-text-muted)]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
