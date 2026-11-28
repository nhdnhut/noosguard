import { NavLink, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Brain,
  Buildings,
  ChartLineUp,
  Code,
  Cpu,
  CreditCard,
  Cube,
  Flask,
  Heartbeat,
  IdentificationCard,
  type Icon as PhosphorIcon,
  PlugsConnected,
  Plus,
  Pulse,
  RocketLaunch,
  ShieldCheck,
  SignOut,
  SquaresFour,
  UserGear,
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
  const { user, logout, tenants, tenant, tenantId, setTenantId } = useConsole();

  const { allowed } = useConsole();
  const n = t.console.nav;
  const onboardingOpen =
    tenant && tenant.status === 'ONBOARDING' && Object.values(tenant.onboarding ?? {}).filter(Boolean).length < 6;

  const groups: SidebarGroup[] = [
    {
      label: '',
      items: [
        ...(onboardingOpen ? [{ to: ROUTES.adminOnboarding, label: n.setup, icon: RocketLaunch }] : []),
        { to: ROUTES.admin, label: n.overview, icon: SquaresFour, end: true },
        { to: ROUTES.adminAnalytics, label: n.analytics, icon: ChartLineUp },
        { to: ROUTES.adminEvents, label: n.events, icon: Pulse },
      ],
    },
    {
      label: n.protect,
      items: [
        { to: ROUTES.adminAi, label: n.ai, icon: Cpu },
        { to: ROUTES.adminModels, label: n.models, icon: Brain },
        { to: ROUTES.adminSecurity, label: n.shield, icon: ShieldCheck },
        { to: ROUTES.adminLab, label: n.lab, icon: Flask },
      ],
    },
    {
      label: n.identity,
      items: [
        { to: ROUTES.adminCustomers, label: n.customers, icon: IdentificationCard },
        { to: ROUTES.adminCards, label: n.cards, icon: CreditCard },
      ],
    },
    {
      label: n.connect,
      items: [
        { to: ROUTES.adminConnections, label: n.connections, icon: PlugsConnected },
        { to: ROUTES.adminIntegrations, label: n.integrations, icon: Code },
      ],
    },
    {
      label: n.manage,
      items: [
        ...(allowed('read') ? [{ to: ROUTES.adminMembers, label: n.members, icon: UsersThree }] : []),
        { to: ROUTES.adminSettings, label: n.settings, icon: SlidersHorizontal },
      ],
    },
    ...(user?.platform
      ? [
          {
            label: n.platform,
            items: [
              { to: ROUTES.adminOrganizations, label: n.businesses, icon: Buildings },
              { to: ROUTES.adminAccess, label: n.users, icon: UserGear },
              { to: ROUTES.adminSystem, label: n.system, icon: Heartbeat },
              { to: ROUTES.adminProducts, label: n.products, icon: Cube },
            ],
          },
        ]
      : []),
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

        {/* Business switcher */}
        <div className="mx-3 mt-4 rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3">
          <label className="block">
            <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-admin-text-muted)]">
              {n.switchBusiness}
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
              <span className="mt-1.5 block truncate text-xs font-semibold text-[var(--ng-admin-text)]">{tenant?.name ?? '—'}</span>
            )}
          </label>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[var(--ng-admin-text-muted)]">
              {tenant?.member_role ? t.console.memberRoles[tenant.member_role] : user ? t.console.roles[user.role] : ''}
            </span>
            {(user?.role === 'MERCHANT' || user?.role === 'PLATFORM_ADMIN') && (
              <Link to={`${ROUTES.adminOnboarding}?new=1`} onClick={onCloseMobile} className="inline-flex items-center gap-1 font-semibold text-[var(--ng-accent-text)] hover:underline">
                <Plus size={11} aria-hidden="true" /> {n.addBusiness}
              </Link>
            )}
          </div>
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Admin Console Navigation" className="mt-4 space-y-4 px-3 pb-4">
          {groups.map((group) => (
            <div key={group.label || 'main'}>
              {group.label && (
                <div className="px-2.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--ng-admin-text-muted)]">
                  {group.label}
                </div>
              )}
              <ul className={`${group.label ? 'mt-2' : ''} space-y-0.5`}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          `flex min-h-[36px] items-center gap-2.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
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
