import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Globe,
  List,
  MagnifyingGlass,
  Moon,
  Sun,
  X,
} from '@phosphor-icons/react';
import { ROUTES } from '../../config/brand';
import type { AdminTheme } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { useConsole, useTenantPath } from '../../console/ConsoleAuth';
import { usePoll } from '../../console/usePoll';
import { fill } from '../../console/ui';

interface AdminTopbarProps {
  onOpenMobileMenu: () => void;
  adminTheme: AdminTheme;
  onToggleTheme: () => void;
}

export function AdminTopbar({
  onOpenMobileMenu,
  adminTheme,
  onToggleTheme,
}: AdminTopbarProps) {
  const { locale, setLocale, t } = useI18n();
  const { shell } = t.admin;
  const location = useLocation();
  const navigate = useNavigate();

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const { user, mode, setMode } = useConsole();
  const tp = useTenantPath();
  const overview = usePoll<{
    sessions: { review_pending: string };
    shield: { open_alerts: string };
    policies: { awaiting_checker: string; drafts: string };
  }>(tp('/overview'), 10000);
  const cn = t.console.notifications;
  const live = overview.data
    ? [
        { id: 'pending', n: Number(overview.data.sessions.review_pending), text: cn.pending, to: ROUTES.adminAi, tag: 'HITL' },
        { id: 'shield', n: Number(overview.data.shield.open_alerts), text: cn.shield, to: ROUTES.adminSecurity, tag: 'Shield' },
        { id: 'checker', n: Number(overview.data.policies.awaiting_checker), text: cn.checker, to: ROUTES.adminAi, tag: 'Policy' },
        { id: 'drafts', n: Number(overview.data.policies.drafts), text: cn.drafts, to: ROUTES.adminAi, tag: 'AI' },
      ].filter((x) => x.n > 0)
    : [];

  const nv = t.console.nav;
  const routeMap: Record<string, string> = {
    [ROUTES.admin]: nv.overview,
    [ROUTES.adminOnboarding]: nv.setup,
    [ROUTES.adminAnalytics]: nv.analytics,
    [ROUTES.adminEvents]: nv.events,
    [ROUTES.adminAi]: nv.ai,
    [ROUTES.adminSecurity]: nv.shield,
    [ROUTES.adminLab]: nv.lab,
    [ROUTES.adminModels]: nv.models,
    [ROUTES.adminSystem]: nv.system,
    [ROUTES.adminCustomers]: nv.customers,
    [ROUTES.adminCards]: nv.cards,
    [ROUTES.adminConnections]: nv.connections,
    [ROUTES.adminIntegrations]: nv.integrations,
    [ROUTES.adminMembers]: nv.members,
    [ROUTES.adminSettings]: nv.settings,
    [ROUTES.adminOrganizations]: nv.businesses,
    [ROUTES.adminAccess]: nv.users,
    [ROUTES.adminProducts]: nv.products,
  };


  const currentLabel = routeMap[location.pathname] ?? nv.overview;

  const quickItems = Object.entries(routeMap).map(([path, label]) => ({ path, label }));
  const filteredQuickItems = quickItems.filter((item) =>
    item.label.toLowerCase().includes(quickQuery.trim().toLowerCase()),
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuickOpen((prev) => !prev);
      }
      if (event.key === 'Escape') {
        setQuickOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={t.common.nav.openMenu}
              className="cf-admin-keycap inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ng-admin-text)] lg:hidden"
            >
              <List size={20} aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
              <Link
                to={ROUTES.admin}
                className={`shrink-0 whitespace-nowrap font-mono-tabular font-semibold uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)] ${
                  adminTheme === 'dark' ? 'hover:text-[#7DD3FC]' : 'hover:text-[#0369A1]'
                }`}
              >
                NoosGuard
              </Link>
              <span className="shrink-0 text-[var(--ng-admin-text-muted)]" aria-hidden="true">
                /
              </span>
              <span className="truncate whitespace-nowrap font-semibold text-[var(--ng-admin-text)]">
                {currentLabel}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuickQuery('');
                setQuickOpen(true);
              }}
              aria-label={shell.quickSearchHint}
              className="cf-admin-keycap hidden min-h-[38px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3 text-xs text-[var(--ng-admin-text-muted)] lg:inline-flex"
            >
              <MagnifyingGlass size={14} aria-hidden="true" />
              <span className="hidden xl:inline">{shell.quickSearchHint}</span>
              <kbd className="rounded-full border border-[var(--ng-admin-border)] px-1.5 py-0.5 font-mono-tabular text-[10px]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
              aria-label={`${t.common.languageLabel}: ${locale.toUpperCase()}`}
              className="cf-admin-keycap inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold text-[var(--ng-admin-text)]"
            >
              <Globe size={14} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={mode === 'test'}
              onClick={() => setMode(mode === 'test' ? 'live' : 'test')}
              title={mode === 'test' ? t.console.mode.banner : t.console.mode.liveBanner}
              className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 text-xs font-semibold ${
                mode === 'test'
                  ? 'border-amber-400 bg-amber-50 text-amber-900 [[data-admin-theme=dark]_&]:border-amber-400/60 [[data-admin-theme=dark]_&]:bg-amber-500/15 [[data-admin-theme=dark]_&]:text-amber-200'
                  : 'border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] text-[var(--ng-admin-text)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`relative inline-block h-4 w-7 rounded-full transition-colors ${mode === 'test' ? 'bg-amber-500' : 'bg-emerald-500'}`}
              >
                <span
                  className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform ${mode === 'test' ? 'translate-x-0.5' : 'translate-x-3.5'}`}
                />
              </span>
              {mode === 'test' ? t.console.mode.test : t.console.mode.live}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                adminTheme === 'dark' ? t.admin.settings.themeLight : t.admin.settings.themeDark
              }
              className="cf-admin-keycap inline-flex min-h-[38px] min-w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ng-admin-text)]"
            >
              {adminTheme === 'dark' ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
            </button>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-label={cn.title}
                className="cf-admin-keycap inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-full text-[var(--ng-admin-text)]"
              >
                <Bell size={16} aria-hidden="true" />
                {live.length > 0 && <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-amber-500" />}
              </button>

              {notifOpen && (
                <div className="cf-admin-panel absolute right-0 top-full mt-2 w-80 rounded-xl p-3 shadow-lg">
                  <div className="flex items-center justify-between border-b border-[var(--ng-admin-border)] pb-2">
                    <span className="text-xs font-bold text-[var(--ng-admin-text)]">
                      {cn.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label={t.common.nav.closeMenu}
                      className="cursor-pointer rounded-full p-1 text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  {live.length === 0 ? (
                    <p className="mt-2.5 text-xs text-[var(--ng-admin-text-muted)]">{cn.none}</p>
                  ) : (
                    <ul className="mt-2.5 space-y-2">
                      {live.map((n) => (
                        <li key={n.id}>
                          <Link
                            to={n.to}
                            onClick={() => setNotifOpen(false)}
                            className="block rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-2.5 text-xs hover:border-[var(--ng-accent)]"
                          >
                            <span
                              className={`text-[10px] font-semibold uppercase ${
                                adminTheme === 'dark' ? 'text-[#7DD3FC]' : 'text-[#0369A1]'
                              }`}
                            >
                              {n.tag}
                            </span>
                            <p className="mt-1 leading-snug text-[var(--ng-admin-text)]">{fill(n.text, { n: n.n })}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3 py-1.5 text-xs xl:flex">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#38BDF8] font-mono-tabular text-[10px] font-bold text-[#061826]">
                {(user?.name ?? 'NG').slice(0, 2).toUpperCase()}
              </span>
              <span className="font-medium text-[var(--ng-admin-text)]">{user?.name}</span>
            </div>
          </div>
        </div>
      </header>

      {quickOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={shell.quickSearchHint}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-20 backdrop-blur-xs"
        >
          <div className="cf-admin-panel w-full max-w-lg rounded-xl p-4 text-[var(--ng-admin-text)] shadow-xl">
            <div className="flex items-center gap-2 border-b border-[var(--ng-admin-border)] pb-3">
              <MagnifyingGlass
                size={18}
                className={adminTheme === 'dark' ? 'text-[#38BDF8]' : 'text-[#0284C7]'}
                aria-hidden="true"
              />
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={shell.quickSearchPlaceholder}
                className="w-full bg-transparent text-sm text-[var(--ng-admin-text)] placeholder:text-[var(--ng-admin-text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                aria-label={t.common.nav.closeMenu}
                className="min-h-[36px] min-w-[36px] cursor-pointer rounded-full text-[var(--ng-admin-text-muted)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
              {filteredQuickItems.length > 0 ? (
                filteredQuickItems.map((item) => (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => {
                        navigate(item.path);
                        setQuickOpen(false);
                      }}
                      className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--ng-admin-hover)]"
                    >
                      <span>{item.label}</span>
                      <span
                        className={`font-mono-tabular text-xs font-medium ${
                          adminTheme === 'dark' ? 'text-[#7DD3FC]' : 'text-[#0369A1]'
                        }`}
                      >
                        {item.path}
                      </span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="px-3 py-6 text-center text-xs text-[var(--ng-admin-text-muted)]">
                  {shell.noQuickResults}
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
