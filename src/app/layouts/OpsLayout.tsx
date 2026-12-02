import { useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom';
import {
  Buildings,
  EnvelopeSimple,
  EnvelopeOpen,
  PaperPlaneTilt,
  Fingerprint,
  GlobeHemisphereEast,
  Heartbeat,
  Pulse,
  TestTube,
  List,
  PlugsConnected,
  Receipt,
  Scroll,
  SignOut,
  SquaresFour,
  UserGear,
  X,
  type Icon as PhosphorIcon, LockKey, Graph, Code, SlidersHorizontal, ChartLineUp } from '@phosphor-icons/react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { RouteLoader } from '../../components/common/RouteLoader';
import { ROUTES } from '../../config/brand';
import { useConsole } from '../../console/ConsoleAuth';
import { AssistantLauncher } from '../../console/Assistant';
import { UserMenu } from '../../components/admin/UserMenu';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';

/* NoosGuard platform administration (admin.noosguard…/ops). Separate from the
   per-business dashboard: staff only, no business switcher, no Test/Live
   toggle (views span every account and both modes). */

interface Item {
  to: string;
  label: string;
  icon: PhosphorIcon;
  end?: boolean;
}

export function OpsLayout({ children }: { children: ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  const p = t.platform;
  const { user, ready, logout } = useConsole();
  const { adminTheme, toggleAdminTheme } = usePreferences();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  if (!ready) return <RouteLoader />;
  if (!user) return <Navigate to={ROUTES.opsLogin} replace state={{ from: location.pathname }} />;
  if (!user.platform) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--ng-admin-bg)] px-4 text-[var(--ng-admin-text)]" data-admin-theme={adminTheme}>
        <div className="max-w-md text-center">
          <p className="text-sm text-[var(--ng-admin-text-secondary)]">{p.staffOnly}</p>
          <Link to={ROUTES.admin} className="mt-4 inline-block text-sm font-semibold text-[var(--ng-accent-text)] hover:underline">
            {p.openDash} →
          </Link>
        </div>
      </div>
    );
  }

  const groups: Array<{ label: string; items: Item[] }> = [
    { label: '', items: [{ to: ROUTES.ops, label: p.nav.overview, icon: SquaresFour, end: true }, { to: ROUTES.opsAnalytics, label: p.nav.analytics, icon: ChartLineUp }] },
    {
      label: p.nav.people,
      items: [
        { to: ROUTES.opsAccounts, label: p.nav.accounts, icon: Buildings },
        { to: ROUTES.opsUsers, label: p.nav.users, icon: UserGear },
        { to: ROUTES.opsNoosid, label: p.nav.noosid, icon: Fingerprint },
        { to: ROUTES.opsInquiries, label: p.nav.inquiries, icon: EnvelopeSimple },
        { to: ROUTES.opsMail, label: p.nav.mail, icon: PaperPlaneTilt, end: true },
        { to: ROUTES.opsMailCustom, label: p.nav.mailCustom, icon: EnvelopeOpen },
      ],
    },
    {
      label: p.nav.money,
      items: [
        { to: ROUTES.opsTransactions, label: p.nav.transactions, icon: Receipt },
        { to: ROUTES.opsConnections, label: p.nav.connections, icon: PlugsConnected },
        { to: ROUTES.opsNetwork, label: p.nav.network, icon: Graph },
        { to: ROUTES.opsDevelopers, label: p.nav.developers, icon: Code },
      ],
    },
    {
      label: p.nav.platform,
      items: [
        { to: ROUTES.opsSettings, label: p.nav.settings, icon: SlidersHorizontal },
        { to: ROUTES.opsAudit, label: p.nav.audit, icon: Scroll },
        { to: ROUTES.opsMap, label: t.console.map.nav, icon: GlobeHemisphereEast },
        { to: ROUTES.opsStatus, label: p.nav.status, icon: Pulse },
        { to: ROUTES.opsAccount, label: t.console.account.nav, icon: LockKey },
        { to: ROUTES.opsTests, label: p.nav.tests, icon: TestTube },
        { to: ROUTES.opsSystem, label: p.nav.system, icon: Heartbeat },
      ],
    },
  ];

  const rail = (
    <div className="flex h-full flex-col justify-between bg-[var(--ng-admin-sidebar)]">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-[var(--ng-admin-border)] px-4">
          <div className="flex items-center gap-2">
            <BrandLogo showParent={false} size="sm" tone={adminTheme} to={ROUTES.ops} />
            <span className="whitespace-nowrap bg-[var(--ng-admin-text)] px-1.5 py-0.5 font-display text-[10px] font-bold tracking-[0.06em] text-[var(--ng-admin-bg)]">
              {p.badge}
            </span>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label={t.common.nav.closeMenu} className=" p-2 text-[var(--ng-admin-text-muted)] lg:hidden">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label={p.title} className="space-y-4 px-3 py-4">
          {groups.map((g) => (
            <div key={g.label || 'main'}>
              {g.label && (
                <div className="px-2.5 pb-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{g.label}</div>
              )}
              <ul className="space-y-0.5">
                {g.items.map((it) => (
                  <li key={it.to}>
                    <NavLink
                      to={it.to}
                      end={it.end}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[36px] items-center gap-2.5 px-3 text-[13px] transition-colors ${
                          isActive
                            ? 'bg-[var(--ng-admin-text)] font-semibold text-[var(--ng-admin-bg)]'
                            : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]'
                        }`
                      }
                    >
                      <it.icon size={17} aria-hidden="true" />
                      {it.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-[var(--ng-admin-border)] p-3">
        <div className="truncate text-xs font-semibold text-[var(--ng-admin-text)]">{user.name}</div>
        <div className="truncate text-[11px] text-[var(--ng-admin-text-muted)]">{t.console.roles[user.role]}</div>
        <button
          type="button"
          onClick={() => void logout()}
          className="mt-2 inline-flex min-h-[32px] items-center gap-1.5 px-2 text-[11px] font-semibold text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]"
        >
          <SignOut size={14} aria-hidden="true" /> {t.console.common.signOut}
        </button>
      </div>
    </div>
  );

  return (
    <div data-admin-theme={adminTheme} className="flex min-h-screen bg-[var(--ng-admin-bg)] text-[var(--ng-admin-text)]">
      <aside className="hidden w-60 shrink-0 border-r border-[var(--ng-admin-border)] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{rail}</div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[var(--ng-admin-border)]">{rail}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b-2 border-[var(--ng-admin-text)] bg-[var(--ng-admin-bg)] px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setOpen(true)} aria-label={t.common.nav.openMenu} className=" p-2 text-[var(--ng-admin-text-secondary)] lg:hidden">
              <List size={20} aria-hidden="true" />
            </button>
            <span className="font-display text-sm font-bold uppercase tracking-[0.04em]">{p.title}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
              className="cf-admin-keycap h-8 px-2.5 font-mono-tabular text-[11px] font-semibold uppercase"
            >
              {locale === 'vi' ? 'EN' : 'VI'}
            </button>
            <UserMenu area="ops" adminTheme={adminTheme} onToggleTheme={toggleAdminTheme} />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
      <AssistantLauncher area="ops" />
    </div>
  );
}
