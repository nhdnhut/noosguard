import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CaretDown,
  List,
  Moon,
  Sun,
  TerminalWindow,
  X,
} from '@phosphor-icons/react';
import { ROUTES } from '../../config/brand';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { BrandLogo } from '../common/BrandLogo';
import { Button } from '../common/Button';
import { useEffectiveReducedMotion } from '../common/MotionPrimitives';

export function PublicNavbar() {
  const { locale, setLocale, t } = useI18n();
  const { adminTheme, toggleAdminTheme } = usePreferences();
  const location = useLocation();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const reduce = useEffectiveReducedMotion();

  const isLight = adminTheme === 'light';
  const themeToggleLabel = isLight ? t.admin.settings.themeDark : t.admin.settings.themeLight;

  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-40 border-b border-[var(--ng-border-subtle)] bg-[var(--ng-bg-page)]/94 backdrop-blur-md transition-shadow duration-200 ${
        scrolled ? 'shadow-sm' : ''
      }`}
    >
      {/* Unified Full-Width Collision-Proof Flex Topbar */}
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex shrink-0 items-center">
          <BrandLogo />
        </div>

        {/* Center Primary Navigation (Desktop >= 1280px prevents any collision) */}
        <nav
          aria-label="Primary navigation"
          className="hidden shrink-0 items-center gap-1 xl:flex"
        >
          {t.common.nav.groups.map((group) => {
            const isOpen = openDropdown === group.id;
            const isActive =
              location.pathname === group.to ||
              group.items.some((item) => item.to.split('#')[0] === location.pathname);

            return (
              <button
                key={group.id}
                type="button"
                aria-expanded={isOpen}
                aria-controls="noosguard-mega-menu"
                onClick={() => setOpenDropdown(isOpen ? null : group.id)}
                className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                  isOpen
                    ? 'border-[var(--ng-accent)] bg-[var(--ng-bg-elevated)] text-[var(--ng-text-primary)]'
                    : isActive
                      ? 'border-[var(--ng-accent-border)] bg-[var(--ng-bg-tint)] text-[var(--ng-accent-text)]'
                      : 'border-transparent text-[var(--ng-text-secondary)] hover:border-[var(--ng-border-subtle)] hover:bg-[var(--ng-bg-elevated)] hover:text-[var(--ng-text-primary)]'
                }`}
              >
                <span>{group.label}</span>
                <CaretDown
                  size={12}
                  weight="bold"
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
            );
          })}
        </nav>

        {/* Right Utility Actions (Desktop >= 1280px) */}
        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          <button
            type="button"
            onClick={toggleAdminTheme}
            aria-label={themeToggleLabel}
            className="cf-keycap inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            {isLight ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          </button>

          <div
            role="group"
            aria-label={t.common.languageLabel}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] p-0.5"
          >
            {(['vi', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                aria-pressed={locale === code}
                className={`h-7 min-w-[32px] cursor-pointer rounded-full px-2.5 text-[11px] font-bold uppercase transition-colors ${
                  locale === code
                    ? 'cf-keycap-active'
                    : 'text-[var(--ng-text-muted)] hover:text-[var(--ng-text-primary)]'
                }`}
              >
                <span className="relative z-10">{code}</span>
              </button>
            ))}
          </div>

          <Link
            to={ROUTES.admin}
            className="cf-keycap inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold"
          >
            <TerminalWindow size={14} aria-hidden="true" />
            <span>{t.common.nav.adminConsole}</span>
          </Link>

          <Button
            to={`${ROUTES.enterprise}#inquiry`}
            className="min-h-[38px] h-9 shrink-0 px-4 py-1.5 text-xs"
          >
            {t.common.nav.deployCta}
          </Button>
        </div>

        {/* Tablet & Mobile Controls (< 1280px) */}
        <div className="flex shrink-0 items-center gap-2 xl:hidden">
          <button
            type="button"
            onClick={toggleAdminTheme}
            aria-label={themeToggleLabel}
            className="cf-keycap inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
          >
            {isLight ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          </button>

          {/* Segmented VI | EN on tablet (>= sm), compact 1-button switcher on mobile (< sm) */}
          <div
            role="group"
            aria-label={t.common.languageLabel}
            className="hidden shrink-0 items-center gap-0.5 rounded-full border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] p-0.5 sm:inline-flex"
          >
            {(['vi', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                aria-pressed={locale === code}
                className={`h-8 min-w-[32px] cursor-pointer rounded-full px-2.5 text-[11px] font-bold uppercase ${
                  locale === code
                    ? 'cf-keycap-active'
                    : 'text-[var(--ng-text-muted)] hover:text-[var(--ng-text-primary)]'
                }`}
              >
                <span className="relative z-10">{code}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
            className="cf-keycap inline-flex h-10 min-w-[40px] cursor-pointer items-center justify-center rounded-full px-2.5 text-xs font-bold uppercase sm:hidden"
            aria-label={`${t.common.languageLabel}: ${locale.toUpperCase()}`}
          >
            {locale.toUpperCase()}
          </button>

          <Link
            to={ROUTES.admin}
            className="cf-keycap hidden h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold md:inline-flex"
          >
            <TerminalWindow size={14} aria-hidden="true" />
            <span>{t.common.nav.adminConsole}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? t.common.nav.closeMenu : t.common.nav.openMenu}
            className="cf-keycap inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
          >
            {mobileOpen ? <X size={19} aria-hidden="true" /> : <List size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Desktop Full-Width 5-Column Mega-Menu (Cloudflare hairline grid) */}
      <AnimatePresence>
        {openDropdown && (
          <motion.div
            id="noosguard-mega-menu"
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-full hidden px-4 xl:block"
          >
            <div className="mx-auto max-w-[1320px] rounded-b-2xl border-x border-b border-[var(--ng-border-strong)] bg-[var(--ng-bg-surface)] p-4 shadow-2xl">
              <div className="grid grid-cols-5 divide-x divide-[var(--ng-border-subtle)] overflow-hidden rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-page)]">
                {t.common.nav.groups.map((group) => {
                  const isCurrent = group.id === openDropdown;
                  return (
                    <div
                      key={group.id}
                      className={`p-4 ${
                        isCurrent ? 'bg-[var(--ng-bg-tint)]' : 'bg-[var(--ng-bg-surface)]'
                      }`}
                    >
                      <Link
                        to={group.to}
                        onClick={() => setOpenDropdown(null)}
                        className={`block font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] ${
                          isCurrent
                            ? 'text-[var(--ng-accent-text)]'
                            : 'text-[var(--ng-text-muted)] hover:text-[var(--ng-text-primary)]'
                        }`}
                      >
                        {group.label}
                      </Link>
                      <div className="mt-3 flex flex-col gap-1.5">
                        {group.items.map((item) => (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setOpenDropdown(null)}
                            className="group rounded-lg p-2 transition-colors hover:bg-[var(--ng-bg-elevated)]"
                          >
                            <div className="text-xs font-semibold text-[var(--ng-text-primary)] group-hover:text-[var(--ng-accent-text)]">
                              {item.label}
                            </div>
                            <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--ng-text-muted)]">
                              {item.description}
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mega-Menu Footer Strip */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-4 px-1 pt-1 text-xs">
                <Link
                  to={ROUTES.products}
                  onClick={() => setOpenDropdown(null)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--ng-accent-text)] hover:underline"
                >
                  <span>{t.common.footer.columns.products}</span>
                  <ArrowRight size={13} weight="bold" aria-hidden="true" />
                </Link>

                <div className="flex flex-wrap items-center gap-5 text-[var(--ng-text-muted)]">
                  <Link
                    to={ROUTES.enterprise}
                    onClick={() => setOpenDropdown(null)}
                    className="hover:text-[var(--ng-text-primary)]"
                  >
                    NoosGuard Enterprise
                  </Link>
                  <Link
                    to={ROUTES.architecture}
                    onClick={() => setOpenDropdown(null)}
                    className="hover:text-[var(--ng-text-primary)]"
                  >
                    {t.common.footer.links.architecture}
                  </Link>
                  <Link
                    to={ROUTES.security}
                    onClick={() => setOpenDropdown(null)}
                    className="hover:text-[var(--ng-text-primary)]"
                  >
                    {t.common.footer.links.securityPrinciples}
                  </Link>
                  <Link
                    to={ROUTES.admin}
                    onClick={() => setOpenDropdown(null)}
                    className="hover:text-[var(--ng-text-primary)]"
                  >
                    {t.common.nav.adminConsole}
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tablet & Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-nav-drawer"
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] px-4 py-5 shadow-2xl xl:hidden"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-5">
              {t.common.nav.groups.map((group) => (
                <div key={group.id} className="border-b border-[var(--ng-border-subtle)] pb-4">
                  <Link
                    to={group.to}
                    className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]"
                  >
                    {group.label}
                  </Link>
                  <div className="mt-2.5 flex flex-col gap-1">
                    {group.items.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--ng-text-secondary)] hover:bg-[var(--ng-bg-elevated)] hover:text-[var(--ng-text-primary)]"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex flex-col gap-2.5 pt-1">
                <Button to={`${ROUTES.enterprise}#inquiry`} className="w-full">
                  {t.common.nav.deployCta}
                </Button>
                <Button to={ROUTES.contact} variant="outline" className="w-full">
                  {t.common.nav.talkToTeam}
                </Button>
                <Button to={ROUTES.admin} variant="secondary" className="w-full">
                  <TerminalWindow size={16} aria-hidden="true" />
                  <span>{t.common.nav.adminConsole}</span>
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
