import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AsciiField } from '../../components/ascii/schematic/AsciiField';
import { PublicFooter } from '../../components/navigation/PublicFooter';
import { PublicNavbar } from '../../components/navigation/PublicNavbar';
import { useI18n } from '../../i18n/I18nProvider';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { pathname } = useLocation();

  return (
    <div className="ng-sheet relative flex min-h-screen flex-col overflow-x-clip text-[var(--ng-text-primary)]">
      <AsciiField routeKey={pathname} />

      {/* Drafting rails: the page trunk's packets ride these lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-1/2 z-0 hidden w-full max-w-[1320px] -translate-x-1/2 border-x border-dashed border-[var(--ng-rail-color)] lg:block"
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#38BDF8] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#061826] focus:shadow-md"
      >
        {t.common.skipToContent}
      </a>

      <PublicNavbar />

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        {children}
      </main>

      <PublicFooter />
    </div>
  );
}
