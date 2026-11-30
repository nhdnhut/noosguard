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
    [ROUTES.adminCustomers]: nv.customers,
    [ROUTES.adminCards]: nv.cards,
    [ROUTES.adminConnections]: nv.connections,
    [ROUTES.adminIntegrations]: nv.integrations,
    [ROUTES.adminIntegrate]: t.console.integrate.nav,
    [ROUTES.adminMap]: t.console.map.nav,
    [ROUTES.adminMembers]: nv.members,
    [ROUTES.adminSettings]: nv.settings,
    [ROUTES.adminTransactions]: t.console.transactions.nav,
    [ROUTES.adminCases]: t.console.cases.nav,
    [ROUTES.adminDevelopers]: t.console.developers.nav,
    [ROUTES.adminAccount]: t.console.account.nav,
    [ROUTES.adminNetwork]: t.console.network.nav,
    [ROUTES.adminNoosAi]: t.console.noosai.nav,
  };


  // Sub-pages (a case, a session) take their section's name.
  const currentLabel =
    routeMap[location.pathname] ??
    Object.entries(routeMap)
      .filter(([path]) => path !== ROUTES.admin && location.pathname.startsWith(`${path}/`))
      .sort((a, b) => b[0].length - a[0].length)[0]?.[1] ??
    nv.overview;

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
              className="cf-admin-keycap inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center text-[var(--ng-admin-text)] lg:hidden"
            >
              <List size={20} aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex">
              <Link
                to={ROUTES.admin}
                className={`shrink-0 whitespace-nowrap font-mono-tabular font-semibold uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)] ${
                  'hover:text-[var(--ng-accent-text)]'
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
              className="cf-admin-keycap hidden min-h-[38px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-3 text-xs text-[var(--ng-admin-text-muted)] lg:inline-flex"
            >
              <MagnifyingGlass size={14} aria-hidden="true" />
              <span className="hidden xl:inline">{shell.quickSearchHint}</span>
              <kbd className=" border border-[var(--ng-admin-border)] px-1.5 py-0.5 font-mono-tabular text-[10px]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
              aria-label={`${t.common.languageLabel}: ${locale.toUpperCase()}`}
              className="cf-admin-keycap inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 text-xs font-semibold text-[var(--ng-admin-text)]"
            >
              <Globe size={14} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>

            {/* Test | Live: two clear choices, the active one filled (Test amber, Live green). */}
            <div role="radiogroup" aria-label={t.console.mode.label} className="inline-flex min-h-[38px] shrink-0 border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] p-0.5">
              {(['test', 'live'] as const).map((m) => {
                const on = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => !on && setMode(m)}
                    title={m === 'test' ? t.console.mode.banner : t.console.mode.liveBanner}
                    className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 font-display text-[11px] font-bold uppercase tracking-[0.06em] transition-colors ${
                      on
                        ? m === 'test'
                          ? 'bg-[#f59e0b] text-[#1a1206]'
                          : 'bg-[var(--ng-allow)] text-white'
                        : 'text-[var(--ng-admin-text-muted)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]'
                    }`}
                  >
                    {m === 'live' && (
                      <span aria-hidden="true" className="relative inline-flex h-1.5 w-1.5">
                        {on && <span className="absolute inset-0 animate-ping rounded-full bg-white/80" />}
                        <span className={`relative inline-block h-1.5 w-1.5 rounded-full ${on ? 'bg-white' : 'bg-[var(--ng-allow)]'}`} />
                      </span>
                    )}
                    {m === 'test' ? t.console.mode.testShort : t.console.mode.liveShort}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                adminTheme === 'dark' ? t.admin.settings.themeLight : t.admin.settings.themeDark
              }
              className="cf-admin-keycap inline-flex min-h-[38px] min-w-[38px] shrink-0 cursor-pointer items-center justify-center text-[var(--ng-admin-text)]"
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
                className="cf-admin-keycap inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center text-[var(--ng-admin-text)]"
              >
                <Bell size={16} aria-hidden="true" />
                {live.length > 0 && <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[var(--ng-accent)]" />}
              </button>

              {notifOpen && (
                <div className="cf-admin-panel absolute right-0 top-full mt-2 w-80 p-3 shadow-lg">
                  <div className="flex items-center justify-between border-b border-[var(--ng-admin-border)] pb-2">
                    <span className="text-xs font-bold text-[var(--ng-admin-text)]">
                      {cn.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label={t.common.nav.closeMenu}
                      className="cursor-pointer p-1 text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]"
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
                            className="block border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-2.5 text-xs hover:border-[var(--ng-accent)]"
                          >
                            <span
                              className={`text-[10px] font-semibold uppercase ${
                                'text-[var(--ng-accent-text)]'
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

            <div className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3 py-1.5 text-xs xl:flex">
              <span className="inline-flex h-5 w-5 items-center justify-center bg-[var(--ng-accent)] font-mono-tabular text-[10px] font-bold text-[var(--ng-accent-ink)]">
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
          <div className="cf-admin-panel w-full max-w-lg p-4 text-[var(--ng-admin-text)] shadow-xl">
            <div className="flex items-center gap-2 border-b border-[var(--ng-admin-border)] pb-3">
              <MagnifyingGlass
                size={18}
                className={'text-[var(--ng-accent)]'}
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
                className="min-h-[36px] min-w-[36px] cursor-pointer text-[var(--ng-admin-text-muted)] hover:bg-[var(--ng-admin-hover)] hover:text-[var(--ng-admin-text)]"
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
                      className="flex min-h-[42px] w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm hover:bg-[var(--ng-admin-hover)]"
                    >
                      <span>{item.label}</span>
                      <span
                        className={`font-mono-tabular text-xs font-medium ${
                          'text-[var(--ng-accent-text)]'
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
