import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ConsoleAuthProvider } from './console/ConsoleAuth';
import HomePage from './app/routes/public/HomePage';
import { AdminLayout } from './app/layouts/AdminLayout';
import { PublicLayout } from './app/layouts/PublicLayout';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { RouteLoader } from './components/common/RouteLoader';
import { ROUTES } from './config/brand';
import { canonicalUrl } from './config/hosts';
import { PreferencesProvider } from './hooks/usePreferences';
import { I18nProvider, useI18n } from './i18n/I18nProvider';

const PlatformPage = lazy(() => import('./app/routes/public/PlatformPage'));
const EnterprisePage = lazy(() => import('./app/routes/enterprise/EnterprisePage'));
const ProductsHubPage = lazy(() => import('./app/routes/products/ProductsHubPage'));
const ProductDetailPage = lazy(() => import('./app/routes/products/ProductDetailPage'));
const SolutionsPage = lazy(() => import('./app/routes/public/SolutionsPage'));
const EcosystemPage = lazy(() => import('./app/routes/public/EcosystemPage'));
const AboutPage = lazy(() => import('./app/routes/public/AboutPage'));
const ContactPage = lazy(() => import('./app/routes/public/ContactPage'));
const ArchitecturePage = lazy(() => import('./app/routes/public/ArchitecturePage'));
const SecurityTrustPage = lazy(() => import('./app/routes/public/SecurityTrustPage'));
const LegalPage = lazy(() => import('./app/routes/public/LegalPage'));
const NotFoundPage = lazy(() => import('./app/routes/public/NotFoundPage'));

const AdminDashboardPage = lazy(() => import('./app/routes/admin/AdminDashboardPage'));
const AdminIntegrationsPage = lazy(() => import('./app/routes/admin/AdminIntegrationsPage'));
const AdminIntegratePage = lazy(() => import('./app/routes/admin/AdminIntegratePage'));
const AdminMapPage = lazy(() => import('./app/routes/admin/AdminMapPage'));
const AdminCasesPage = lazy(() => import('./app/routes/admin/AdminCasesPage'));
const AdminDevelopersPage = lazy(() => import('./app/routes/admin/AdminDevelopersPage'));
const AdminAccountPage = lazy(() => import('./app/routes/admin/AdminAccountPage'));
const AdminTransactionsPage = lazy(() => import('./app/routes/admin/AdminTransactionsPage'));
const AdminNetworkPage = lazy(() => import('./app/routes/admin/AdminNetworkPage'));
const AdminNoosAiPage = lazy(() => import('./app/routes/admin/AdminNoosAiPage'));
const AdminCasePage = lazy(() => import('./app/routes/admin/AdminCasePage'));
const AdminCaseEvidencePage = lazy(() => import('./app/routes/admin/AdminCaseEvidencePage'));
const OpsMapPage = lazy(() => import('./app/routes/ops/OpsMapPage').then((m) => ({ default: m.OpsMapPage })));
const AdminSecurityPage = lazy(() => import('./app/routes/admin/AdminSecurityPage'));
const AdminAiPage = lazy(() => import('./app/routes/admin/AdminAiPage'));
const AdminSettingsPage = lazy(() => import('./app/routes/admin/AdminSettingsPage'));
const AdminLoginPage = lazy(() => import('./app/routes/admin/AdminLoginPage'));
const AdminSystemPage = lazy(() => import('./app/routes/admin/AdminSystemPage'));
const AdminModelsPage = lazy(() => import('./app/routes/admin/AdminModelsPage'));
const AdminLabPage = lazy(() => import('./app/routes/admin/AdminLabPage'));
const NoosIdApp = lazy(() => import('./app/routes/noosid/NoosIdApp'));
const AdminSignupPage = lazy(() => import('./app/routes/admin/AdminSignupPage'));
const AdminOnboardingPage = lazy(() => import('./app/routes/admin/AdminOnboardingPage'));
const AdminAnalyticsPage = lazy(() => import('./app/routes/admin/AdminAnalyticsPage'));
const AdminEventsPage = lazy(() => import('./app/routes/admin/AdminEventsPage'));
const AdminCustomersPage = lazy(() => import('./app/routes/admin/AdminCustomersPage'));
const AdminCardsPage = lazy(() => import('./app/routes/admin/AdminCardsPage'));
const AdminConnectionsPage = lazy(() => import('./app/routes/admin/AdminConnectionsPage'));
const AdminMembersPage = lazy(() => import('./app/routes/admin/AdminMembersPage'));
const AdminSessionPage = lazy(() => import('./app/routes/admin/AdminSessionPage'));
const ForgotPasswordPage = lazy(() => import('./app/routes/admin/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./app/routes/admin/ResetPasswordPage'));
const OpsLayout = lazy(() => import('./app/layouts/OpsLayout').then((m) => ({ default: m.OpsLayout })));
const OpsOverviewPage = lazy(() => import('./app/routes/ops/OpsOverviewPage'));
const OpsSettingsPage = lazy(() => import('./app/routes/ops/OpsSettingsPage'));
const OpsAnalyticsPage = lazy(() => import('./app/routes/ops/OpsAnalyticsPage'));
const OpsNetworkPage = lazy(() => import('./app/routes/ops/OpsNetworkPage'));
const OpsDevelopersPage = lazy(() => import('./app/routes/ops/OpsDevelopersPage'));
const OpsAccountsPage = lazy(() => import('./app/routes/ops/OpsAccountsPage'));
const OpsAccountPage = lazy(() => import('./app/routes/ops/OpsAccountPage'));
const OpsUsersPage = lazy(() => import('./app/routes/ops/OpsUsersPage'));
const OpsMailPage = lazy(() => import('./app/routes/ops/OpsMailPage'));
const OpsCustomMailPage = lazy(() => import('./app/routes/ops/OpsCustomMailPage'));
const OpsUserPage = lazy(() => import('./app/routes/ops/OpsUserPage'));
const OpsNoosidListPage = lazy(() => import('./app/routes/ops/OpsNoosidPage').then((m) => ({ default: m.OpsNoosidListPage })));
const OpsNoosidUserPage = lazy(() => import('./app/routes/ops/OpsNoosidPage').then((m) => ({ default: m.OpsNoosidUserPage })));
const OpsTransactionsPage = lazy(() => import('./app/routes/ops/OpsTransactionsPage').then((m) => ({ default: m.OpsTransactionsPage })));
const OpsTransactionPage = lazy(() => import('./app/routes/ops/OpsTransactionsPage').then((m) => ({ default: m.OpsTransactionPage })));
const OpsInquiriesPage = lazy(() => import('./app/routes/ops/OpsInquiriesPage'));
const OpsConnectionsPage = lazy(() => import('./app/routes/ops/OpsConnectionsPage').then((m) => ({ default: m.OpsConnectionsPage })));
const OpsTestsPage = lazy(() => import('./app/routes/ops/OpsTestsPage').then((m) => ({ default: m.OpsTestsPage })));
const OpsTestRunPage = lazy(() => import('./app/routes/ops/OpsTestsPage').then((m) => ({ default: m.OpsTestRunPage })));
const OpsStatusPage = lazy(() => import('./app/routes/ops/OpsTestsPage').then((m) => ({ default: m.OpsStatusPage })));
const StatusPage = lazy(() => import('./app/routes/public/StatusPage'));
const PayPage = lazy(() => import('./app/routes/public/PayPage'));
const OpsAuditPage = lazy(() => import('./app/routes/ops/OpsConnectionsPage').then((m) => ({ default: m.OpsAuditPage })));

function ConsoleShell() {
  return (
    <ConsoleAuthProvider>
      <Outlet />
    </ConsoleAuthProvider>
  );
}

/** With split hostnames, keep each part of the app on its own address. */
function HostRouter() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    const to = canonicalUrl(pathname, search, hash, window.location.host);
    if (!to) return;
    // Each address has its own sign-in; nothing is carried across.
    window.location.replace(to);
  }, [pathname, search, hash]);
  return null;
}

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

/** Cookie-less page-view count for the admin analytics (skipped with Do Not Track). */
function PageBeacon() {
  const { pathname } = useLocation();
  useEffect(() => {
    try {
      if (navigator.doNotTrack === '1' || !navigator.sendBeacon) return;
      const area = pathname.startsWith('/ops') ? 'ops' : pathname.startsWith('/admin') ? 'dash' : pathname.startsWith('/id') ? 'id' : 'site';
      navigator.sendBeacon('/api/public/pv', new Blob([JSON.stringify({ area, path: pathname })], { type: 'application/json' }));
    } catch {
      /* counting is best effort */
    }
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  const { t } = useI18n();

  return (
    <ErrorBoundary
      title={t.common.errors.boundaryTitle}
      description={t.common.errors.boundaryDescription}
      reloadLabel={t.common.errors.reloadPage}
    >
      <HostRouter />
      <ScrollManager />
      <PageBeacon />
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          {/* Corporate & Public Product Routes */}
          <Route
            path={ROUTES.home}
            element={
              <PublicLayout>
                <HomePage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.platform}
            element={
              <PublicLayout>
                <PlatformPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.enterprise}
            element={
              <PublicLayout>
                <EnterprisePage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.products}
            element={
              <PublicLayout>
                <ProductsHubPage />
              </PublicLayout>
            }
          />
          <Route
            path="/products/:slug"
            element={
              <PublicLayout>
                <ProductDetailPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.solutions}
            element={
              <PublicLayout>
                <SolutionsPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.ecosystem}
            element={
              <PublicLayout>
                <EcosystemPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.about}
            element={
              <PublicLayout>
                <AboutPage />
              </PublicLayout>
            }
          />
          <Route path="/pay/:id" element={<PayPage />} />
          <Route
            path={ROUTES.status}
            element={
              <PublicLayout>
                <StatusPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.contact}
            element={
              <PublicLayout>
                <ContactPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.architecture}
            element={
              <PublicLayout>
                <ArchitecturePage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.security}
            element={
              <PublicLayout>
                <SecurityTrustPage />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.privacy}
            element={
              <PublicLayout>
                <LegalPage mode="privacy" />
              </PublicLayout>
            }
          />
          <Route
            path={ROUTES.terms}
            element={
              <PublicLayout>
                <LegalPage mode="terms" />
              </PublicLayout>
            }
          />

          {/* NoosID: the person-facing passkey app (installable PWA) */}
          <Route path="/id/*" element={<NoosIdApp />} />

          {/* Admin console: one auth provider for every console route */}
          <Route path={ROUTES.admin} element={<ConsoleShell />}>
            <Route path="login" element={<AdminLoginPage />} />
            <Route path="signup" element={<AdminSignupPage />} />
            <Route path="onboarding" element={<AdminLayout><AdminOnboardingPage /></AdminLayout>} />
            <Route path="analytics" element={<AdminLayout><AdminAnalyticsPage /></AdminLayout>} />
            <Route path="events" element={<AdminLayout><AdminEventsPage /></AdminLayout>} />
            <Route path="customers" element={<AdminLayout><AdminCustomersPage /></AdminLayout>} />
            <Route path="cards" element={<AdminLayout><AdminCardsPage /></AdminLayout>} />
            <Route path="connections" element={<AdminLayout><AdminConnectionsPage /></AdminLayout>} />
            <Route path="members" element={<AdminLayout><AdminMembersPage /></AdminLayout>} />
            <Route path="lab" element={<AdminLayout><AdminLabPage /></AdminLayout>} />
            <Route path="models" element={<AdminLayout><AdminModelsPage /></AdminLayout>} />
            <Route index element={<AdminLayout><AdminDashboardPage /></AdminLayout>} />
            <Route path="integrations" element={<AdminLayout><AdminIntegrationsPage /></AdminLayout>} />
            <Route path="integrate" element={<AdminLayout><AdminIntegratePage /></AdminLayout>} />
            <Route path="map" element={<AdminLayout><AdminMapPage /></AdminLayout>} />
            <Route path="cases" element={<AdminLayout><AdminCasesPage /></AdminLayout>} />
            <Route path="developers" element={<AdminLayout><AdminDevelopersPage /></AdminLayout>} />
            <Route path="account" element={<AdminLayout><AdminAccountPage /></AdminLayout>} />
            <Route path="transactions" element={<AdminLayout><AdminTransactionsPage /></AdminLayout>} />
            <Route path="network" element={<AdminLayout><AdminNetworkPage /></AdminLayout>} />
            <Route path="noosai" element={<AdminLayout><AdminNoosAiPage /></AdminLayout>} />
            <Route path="cases/:id" element={<AdminLayout><AdminCasePage /></AdminLayout>} />
            <Route path="cases/:id/evidence" element={<AdminLayout><AdminCaseEvidencePage /></AdminLayout>} />
            <Route path="security" element={<AdminLayout><AdminSecurityPage /></AdminLayout>} />
            <Route path="ai" element={<AdminLayout><AdminAiPage /></AdminLayout>} />
            <Route path="sessions/:id" element={<AdminLayout><AdminSessionPage /></AdminLayout>} />
            <Route path="settings" element={<AdminLayout><AdminSettingsPage /></AdminLayout>} />
            {/* An unknown or old dashboard address goes to the dashboard home (or sign-in), not the public 404. */}
            <Route path="*" element={<Navigate to={ROUTES.admin} replace />} />
          </Route>

          {/* NoosGuard platform administration (admin host): staff only */}
          <Route path={ROUTES.ops} element={<ConsoleShell />}>
            <Route path="login" element={<AdminLoginPage area="ops" />} />
            <Route index element={<OpsLayout><OpsOverviewPage /></OpsLayout>} />
            <Route path="accounts" element={<OpsLayout><OpsAccountsPage /></OpsLayout>} />
            <Route path="accounts/:id" element={<OpsLayout><OpsAccountPage /></OpsLayout>} />
            <Route path="users" element={<OpsLayout><OpsUsersPage /></OpsLayout>} />
            <Route path="users/:id" element={<OpsLayout><OpsUserPage /></OpsLayout>} />
            <Route path="noosid" element={<OpsLayout><OpsNoosidListPage /></OpsLayout>} />
            <Route path="noosid/:id" element={<OpsLayout><OpsNoosidUserPage /></OpsLayout>} />
            <Route path="transactions" element={<OpsLayout><OpsTransactionsPage /></OpsLayout>} />
            <Route path="transactions/:id" element={<OpsLayout><OpsTransactionPage /></OpsLayout>} />
            <Route path="connections" element={<OpsLayout><OpsConnectionsPage /></OpsLayout>} />
            <Route path="inquiries" element={<OpsLayout><OpsInquiriesPage /></OpsLayout>} />
            <Route path="mail" element={<OpsLayout><OpsMailPage /></OpsLayout>} />
            <Route path="mail/custom" element={<OpsLayout><OpsCustomMailPage /></OpsLayout>} />
            <Route path="audit" element={<OpsLayout><OpsAuditPage /></OpsLayout>} />
            <Route path="system" element={<OpsLayout><AdminSystemPage /></OpsLayout>} />
            <Route path="tests" element={<OpsLayout><OpsTestsPage /></OpsLayout>} />
            <Route path="map" element={<OpsLayout><OpsMapPage /></OpsLayout>} />
            <Route path="tests/:id" element={<OpsLayout><OpsTestRunPage /></OpsLayout>} />
            <Route path="status" element={<OpsLayout><OpsStatusPage /></OpsLayout>} />
            <Route path="settings" element={<OpsLayout><OpsSettingsPage /></OpsLayout>} />
            <Route path="analytics" element={<OpsLayout><OpsAnalyticsPage /></OpsLayout>} />
            <Route path="network" element={<OpsLayout><OpsNetworkPage /></OpsLayout>} />
            <Route path="developers" element={<OpsLayout><OpsDevelopersPage /></OpsLayout>} />
            <Route path="account" element={<OpsLayout><AdminAccountPage /></OpsLayout>} />
            <Route path="*" element={<Navigate to={ROUTES.ops} replace />} />
          </Route>
          <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
          <Route path={ROUTES.adminForgot} element={<ForgotPasswordPage />} />

          <Route
            path="*"
            element={
              <PublicLayout>
                <NotFoundPage />
              </PublicLayout>
            }
          />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </PreferencesProvider>
    </I18nProvider>
  );
}
