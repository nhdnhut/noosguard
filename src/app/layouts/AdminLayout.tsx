import { useState, type ReactNode } from 'react';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminTopbar } from '../../components/admin/AdminTopbar';
import { DemoBanner } from '../../components/admin/DemoBanner';
import { RequireConsoleAuth, useConsole } from '../../console/ConsoleAuth';
import { Callout } from '../../console/ui';
import { AsciiField } from '../../components/ascii/schematic/AsciiField';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';

export function AdminLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { adminTheme, toggleAdminTheme } = usePreferences();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { tenant } = useConsole();

  return (
    <RequireConsoleAuth>
    <div
      data-admin-theme={adminTheme}
      className="flex min-h-screen overflow-x-clip bg-[var(--ng-admin-bg)] text-[var(--ng-admin-text)]"
    >
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#38BDF8] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#061826]"
      >
        {t.common.skipToContent}
      </a>

      <AsciiField routeKey="admin" quiet />

      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        adminTheme={adminTheme}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <AdminTopbar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          adminTheme={adminTheme}
          onToggleTheme={toggleAdminTheme}
        />

        <main
          id="admin-main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl">
            <DemoBanner />
            {tenant?.suspended_at && (
              <Callout tone="bad" title={t.console.suspended.title} className="mb-4">
                {t.console.suspended.body.replace('{reason}', tenant.suspended_reason ?? '—')}
              </Callout>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
    </RequireConsoleAuth>
  );
}
