import {
  Buildings,
  Cpu,
  Cube,
  PlugsConnected,
  ShieldCheck,
  WarningDiamond,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { AccessibleTrendChart } from '../../../components/admin/AccessibleTrendChart';
import {
  AsciiLiveIndicator,
  AsciiNeuralSoftmax,
  AsciiRadar,
} from '../../../components/ascii/AsciiIllustrations';
import { StatusBadge } from '../../../components/common/StatusBadge';
import {
  ADMIN_INTEGRATIONS,
  ADMIN_ORGANIZATIONS,
  ADMIN_SECURITY_EVENTS,
} from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { PRODUCT_CATALOG } from '../../../config/products';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AdminDashboardPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { dashboard, meta } = t.admin;

  useDocumentMeta({
    title: meta.title,
    description: meta.description,
    canonicalPath: ROUTES.admin,
  });

  const kpis = [
    {
      label: dashboard.kpis.orgs,
      value: String(ADMIN_ORGANIZATIONS.length),
      sub: '2 Core/Ref + 3 [DEMO]',
      icon: Buildings,
      isDemo: true,
      to: ROUTES.adminOrganizations,
    },
    {
      label: dashboard.kpis.integrations,
      value: String(ADMIN_INTEGRATIONS.length),
      sub: 'REST · Web SDK · Planned',
      icon: PlugsConnected,
      isDemo: true,
      to: ROUTES.adminIntegrations,
    },
    {
      label: dashboard.kpis.products,
      value: String(PRODUCT_CATALOG.length),
      sub: '2 Avail · 1 Dev · 2 Roadmap',
      icon: Cube,
      isDemo: false,
      to: ROUTES.adminProducts,
    },
    {
      label: dashboard.kpis.events,
      value: String(ADMIN_SECURITY_EVENTS.length),
      sub: 'Simulated Telemetry Feed',
      icon: ShieldCheck,
      isDemo: true,
      to: ROUTES.adminSecurity,
    },
    {
      label: dashboard.kpis.pendingReviews,
      value: '1',
      sub: 'Illustrative 32 req / 12 decl',
      icon: WarningDiamond,
      isDemo: true,
      to: ROUTES.adminAi,
    },
    {
      label: dashboard.kpis.deployment,
      value: 'Foundation',
      sub: 'ng-window-v1 + RBAC Shell',
      icon: Cpu,
      isDemo: false,
      to: ROUTES.adminAccess,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
            {dashboard.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{dashboard.subtitle}</p>
        </div>
        <div
          aria-hidden="true"
          className="cf-admin-panel flex items-center gap-3 overflow-hidden rounded-xl px-3.5 py-2 font-mono-tabular text-[10.5px]"
        >
          <AsciiLiveIndicator kind="window" inline />
          <span className={isDark ? 'text-[#7DD3FC]' : 'text-[#0369A1]'}>
            NG-WINDOW-V1 · 87.17% SYNTHETIC
          </span>
        </div>
      </div>

      {/* Executive Living Softmax Projection & Radar Demo Telemetry Summary */}
      <section className="cf-admin-panel grid grid-cols-[minmax(0,1fr)] gap-5 rounded-xl p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] ${
                isDark ? 'text-sky-300' : 'text-[#0369A1]'
              }`}
            >
              ILLUSTRATIVE DEMO TELEMETRY · 5-MIN CORRELATION STREAM
            </span>
            <StatusBadge variant="DEMO" surface={adminTheme} />
          </div>
          <AsciiNeuralSoftmax size="xs" caption="5 - M I N   S O F T M A X   P R O J E C T I O N" />
        </div>
        <div className="min-w-0">
          <AsciiRadar size="xs" caption="B I N   &   N O O S I D   S W E E P" />
        </div>
      </section>

      {/* 6 Kumo KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="cf-admin-panel group rounded-xl p-4 transition-all hover:-translate-y-0.5 hover:border-[#38BDF8]/70 hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border ${
                    isDark
                      ? 'border-sky-400/35 bg-sky-400/15 text-sky-300'
                      : 'border-sky-200 bg-sky-50 text-[#0369A1]'
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                {kpi.isDemo && <StatusBadge variant="DEMO" surface={adminTheme} />}
              </div>
              <div className="mt-3 font-mono-tabular text-2xl font-bold text-[var(--ng-admin-text)]">
                {kpi.value}
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[var(--ng-admin-text)]">
                {kpi.label}
              </div>
              <div className="mt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                {kpi.sub}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Accessible Trend Chart */}
      <AccessibleTrendChart />

      {/* Bottom Split */}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <section className="cf-admin-panel rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] pb-3">
            <h2 className="font-display text-base font-bold text-[var(--ng-admin-text)]">
              {dashboard.recentEventsTitle}
            </h2>
            <StatusBadge variant="DEMO" surface={adminTheme} />
          </div>
          <ul className="mt-4 space-y-3">
            {ADMIN_SECURITY_EVENTS.map((evt) => (
              <li
                key={evt.id}
                className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-mono-tabular font-bold ${
                      isDark ? 'text-blue-400' : 'text-[#0051C3]'
                    }`}
                  >
                    {evt.referenceCode} · {evt.category}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                    {evt.timestamp}
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-[var(--ng-admin-text)]">
                  {pick(evt.summary)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="cf-admin-panel rounded-xl p-5">
          <h2 className="border-b border-[var(--ng-admin-border)] pb-3 font-display text-base font-bold text-[var(--ng-admin-text)]">
            {dashboard.moduleReadinessTitle}
          </h2>
          <ul className="mt-4 space-y-3">
            {PRODUCT_CATALOG.map((prod) => (
              <li
                key={prod.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3"
              >
                <div>
                  <div className="text-xs font-bold text-[var(--ng-admin-text)]">{prod.name}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--ng-admin-text-muted)]">
                    {pick(prod.tagline)}
                  </div>
                </div>
                <StatusBadge variant={prod.status} surface={adminTheme} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
