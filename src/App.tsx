import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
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
const AdminOrganizationsPage = lazy(() => import('./app/routes/admin/AdminOrganizationsPage'));
const AdminProductsPage = lazy(() => import('./app/routes/admin/AdminProductsPage'));
const AdminIntegrationsPage = lazy(() => import('./app/routes/admin/AdminIntegrationsPage'));
const AdminSecurityPage = lazy(() => import('./app/routes/admin/AdminSecurityPage'));
const AdminAiPage = lazy(() => import('./app/routes/admin/AdminAiPage'));
const AdminAccessPage = lazy(() => import('./app/routes/admin/AdminAccessPage'));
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
    if (to) window.location.replace(to);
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
            <Route path="system" element={<AdminLayout><AdminSystemPage /></AdminLayout>} />
            <Route index element={<AdminLayout><AdminDashboardPage /></AdminLayout>} />
            <Route path="organizations" element={<AdminLayout><AdminOrganizationsPage /></AdminLayout>} />
            <Route path="products" element={<AdminLayout><AdminProductsPage /></AdminLayout>} />
            <Route path="integrations" element={<AdminLayout><AdminIntegrationsPage /></AdminLayout>} />
            <Route path="security" element={<AdminLayout><AdminSecurityPage /></AdminLayout>} />
            <Route path="ai" element={<AdminLayout><AdminAiPage /></AdminLayout>} />
            <Route path="access" element={<AdminLayout><AdminAccessPage /></AdminLayout>} />
            <Route path="settings" element={<AdminLayout><AdminSettingsPage /></AdminLayout>} />
          </Route>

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
