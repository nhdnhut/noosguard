import { NavLink, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Buildings,
  ChartLineUp,
  Cpu,
  Cube,
  type Icon as PhosphorIcon,
  PlugsConnected,
  ShieldCheck,
  SignOut,
  SlidersHorizontal,
  UsersThree,
  X,
} from '@phosphor-icons/react';
import { ROUTES } from '../../config/brand';
import type { AdminTheme } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { BrandLogo } from '../common/BrandLogo';
import { useConsole } from '../../console/ConsoleAuth';

interface AdminSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  adminTheme: AdminTheme;
}

interface SidebarGroup {
  label: string;
  items: {
    to: string;
    label: string;
    icon: PhosphorIcon;
    end?: boolean;
  }[];
}

export function AdminSidebar({ mobileOpen, onCloseMobile, adminTheme }: AdminSidebarProps) {
  const { t } = useI18n();
  const { shell } = t.admin;
  const isDark = adminTheme === 'dark';
  const { user, logout, tenants, tenantId, setTenantId } = useConsole();

  const groups: SidebarGroup[] = [
    {
      label: 'OPERATIONS',
      items: [
        { to: ROUTES.admin, label: shell.navItems.overview, icon: ChartLineUp, end: true },
        { to: ROUTES.adminOrganizations, label: shell.navItems.organizations, icon: Buildings },
        { to: ROUTES.adminProducts, label: shell.navItems.products, icon: Cube },
        { to: ROUTES.adminIntegrations, label: shell.navItems.integrations, icon: PlugsConnected },
      ],
    },
    {
      label: 'RISK & INTELLIGENCE',
      items: [
        { to: ROUTES.adminSecurity, label: shell.navItems.security, icon: ShieldCheck },
        { to: ROUTES.adminAi, label: shell.navItems.ai, icon: Cpu },
      ],
    },
    {
      label: 'GOVERNANCE',
      items: [
        { to: ROUTES.adminAccess, label: shell.navItems.access, icon: UsersThree },
        { to: ROUTES.adminSettings, label: shell.navItems.settings, icon: SlidersHorizontal },
      ],
    },
  ];

  const railContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--ng-admin-sidebar)] text-[var(--ng-admin-text)]">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-[var(--ng-admin-border)] px-4">
          <div className="flex items-center gap-2">
            <BrandLogo showParent={false} size="sm" tone={adminTheme} to={ROUTES.admin} />
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.06em] ${
                isDark
                  ? 'border-sky-400/40 bg-sky-400/15 text-sky-200'
                  : 'border-sky-200 bg-sky-50 text-[#0369A1]'
              }`}
            >
              CONSOLE
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t.common.nav.closeMenu}
            className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg text-[var(--ng-admin-text-muted)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)] lg:hidden"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Tenant context */}
        <div className="mx-3 mt-4 rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3">
          <label className="block">
            <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-admin-text-muted)]">
              {shell.orgContextLabel}
            </span>
            {tenants.length > 1 ? (
              <select
                value={tenantId ?? ''}
                onChange={(e) => setTenantId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2 py-1.5 text-xs font-semibold text-[var(--ng-admin-text)]"
              >
                {tenants.map((tn) => (
                  <option key={tn.id} value={tn.id}>
                    {tn.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="mt-1.5 block text-xs font-semibold text-[var(--ng-admin-text)]">
                {tenants[0]?.name ?? '—'}
              </span>
            )}
          </label>
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Admin Console Navigation" className="mt-5 space-y-5 px-3">
          {groups.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--ng-admin-text-muted)]">
                {group.label}
              </div>
              <ul className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          `flex min-h-[40px] items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                            isActive
                              ? isDark
                                ? 'border-sky-400/40 bg-sky-400/15 font-semibold text-sky-200'
                                : 'border-sky-200 bg-sky-50 font-semibold text-[#0369A1]'
                              : 'border-transparent text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]'
                          }`
                        }
                      >
                        <Icon size={17} aria-hidden="true" />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Operator & Back Link */}
      <div className="border-t border-[var(--ng-admin-border)] p-3">
        <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-2.5">
          <div className="truncate text-xs font-semibold text-[var(--ng-admin-text)]">{user?.name}</div>
          <div className="mt-0.5 truncate text-[11px] text-[var(--ng-admin-text-muted)]">
            {user ? t.console.roles[user.role] : ''}
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-2 inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]"
          >
            <SignOut size={14} aria-hidden="true" />
            {t.console.common.signOut}
          </button>
        </div>
        <Link
          to={ROUTES.home}
          className="mt-2.5 flex min-h-[40px] items-center gap-2 rounded-lg px-3 text-xs font-medium text-[var(--ng-admin-text-secondary)] transition-colors hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>{shell.backToSite}</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="relative z-20 hidden w-64 shrink-0 border-r border-[var(--ng-admin-border)] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{railContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto border-r border-[var(--ng-admin-border)] shadow-xl">
            {railContent}
          </aside>
        </div>
      )}
    </>
  );
}
