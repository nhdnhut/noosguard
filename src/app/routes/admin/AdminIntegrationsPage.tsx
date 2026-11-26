import { useState } from 'react';
import { LockKey } from '@phosphor-icons/react';
import { AsciiLiveIndicator } from '../../../components/ascii/AsciiIllustrations';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ADMIN_INTEGRATIONS } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';
import type { IntegrationRecord } from '../../../types/admin';

export default function AdminIntegrationsPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { integrations, meta } = t.admin;
  const [envFilter, setEnvFilter] = useState<'ALL' | IntegrationRecord['environment']>('ALL');

  useDocumentMeta({
    title: `${integrations.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminIntegrations,
  });

  const visible =
    envFilter === 'ALL'
      ? ADMIN_INTEGRATIONS
      : ADMIN_INTEGRATIONS.filter((item) => item.environment === envFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
            {integrations.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{integrations.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'Development', 'Sandbox', 'Production'] as const).map((env) => (
            <button
              key={env}
              type="button"
              aria-pressed={envFilter === env}
              onClick={() => setEnvFilter(env)}
              className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                envFilter === env
                  ? 'cf-admin-keycap-active text-[#061826]'
                  : 'cf-admin-keycap text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]'
              }`}
            >
              <span className="relative z-10">
                {env === 'ALL' ? integrations.environmentAll : env}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div
        className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs leading-relaxed ${
          isDark
            ? 'border-amber-400/35 bg-amber-500/10 text-gray-200'
            : 'border-amber-200 bg-amber-50 text-amber-950'
        }`}
      >
        <LockKey
          size={18}
          weight="bold"
          className={`mt-0.5 shrink-0 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
          aria-hidden="true"
        />
        <p>{integrations.securityBoundaryNotice}</p>
      </div>

      <AsciiLiveIndicator
        status={envFilter === 'Production' ? 'review' : 'normal'}
        label={`ENV :: ${envFilter.toUpperCase()} (${visible.length})`}
      />

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((item) => (
          <article key={item.id} className="cf-admin-panel rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold ${
                    isDark
                      ? 'border-sky-400/35 bg-sky-400/15 text-sky-200'
                      : 'border-sky-200 bg-sky-50 text-[#0369A1]'
                  }`}
                >
                  {item.channel}
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                  {item.environment}
                </span>
              </div>
              <StatusBadge
                variant="DEMO"
                surface={adminTheme}
                customLabel={`${item.health} · DEMO`}
              />
            </div>

            <h2 className="mt-3 font-display text-base font-bold text-[var(--ng-admin-text)]">
              {item.name}
            </h2>
            <p className="mt-1 text-xs font-medium text-[var(--ng-admin-text-muted)]">
              {item.organizationName}
            </p>

            <dl className="mt-4 space-y-2 border-t border-[var(--ng-admin-border)] pt-3 text-xs">
              <div>
                <dt className="text-[var(--ng-admin-text-muted)]">{integrations.endpointLabel}</dt>
                <dd
                  className={`mt-0.5 font-mono-tabular text-[11px] font-medium ${
                    isDark ? 'text-blue-400' : 'text-[#0051C3]'
                  }`}
                >
                  {item.endpointPattern}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ng-admin-text-muted)]">{integrations.authLabel}</dt>
                <dd className="mt-0.5 text-[var(--ng-admin-text)]">{item.authMechanism}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--ng-admin-text-muted)]">{integrations.healthLabel}</dt>
                <dd className="font-mono-tabular text-[11px] text-[var(--ng-admin-text)]">
                  {item.lastHeartbeat}
                </dd>
              </div>
            </dl>

            <p className="mt-3 border-t border-[var(--ng-admin-border)] pt-3 text-[11px] leading-relaxed text-[var(--ng-admin-text-muted)]">
              {pick(item.notes)}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
