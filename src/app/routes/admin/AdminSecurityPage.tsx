import { useState } from 'react';
import { Info } from '@phosphor-icons/react';
import { AsciiShieldEmblem } from '../../../components/ascii/AsciiEmblems';
import { AsciiLiveIndicator } from '../../../components/ascii/AsciiIllustrations';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ADMIN_SECURITY_EVENTS } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';
import type { SecurityEventRecord } from '../../../types/admin';

type TabKey = 'all' | 'Device Identity' | 'Signed Decision' | 'Policy Snapshot' | 'Audit Schema';

export default function AdminSecurityPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { security, meta } = t.admin;
  const [activeTab, setActiveTab] = useState<TabKey>('all');

  useDocumentMeta({
    title: `${security.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminSecurity,
  });

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'all', label: security.tabs.all },
    { key: 'Device Identity', label: security.tabs.identity },
    { key: 'Signed Decision', label: security.tabs.decisions },
    { key: 'Policy Snapshot', label: security.tabs.policies },
    { key: 'Audit Schema', label: security.tabs.audit },
  ];

  const rows: SecurityEventRecord[] =
    activeTab === 'all'
      ? ADMIN_SECURITY_EVENTS
      : ADMIN_SECURITY_EVENTS.filter((e) => e.category === activeTab);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
          {security.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{security.subtitle}</p>
      </div>

      <div
        className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs leading-relaxed ${
          isDark
            ? 'border-blue-400/30 bg-blue-500/10 text-blue-100'
            : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#0051C3]'
        }`}
      >
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>{security.demoRecordNote}</p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={security.title}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
              activeTab === tab.key
                ? 'cf-admin-keycap-active text-[#061826]'
                : 'cf-admin-keycap text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]'
            }`}
          >
            <span className="relative z-10">{tab.label}</span>
          </button>
        ))}
      </div>

      <section aria-hidden="true" className="cf-admin-panel rounded-xl p-4">
        <AsciiShieldEmblem
          size="xs"
          status={activeTab === 'Policy Snapshot' ? 'review' : 'active'}
          caption="A E G I S   ·   A U D I T   &   K E Y   G U A R D"
        />
      </section>

      <AsciiLiveIndicator
        status={activeTab === 'Policy Snapshot' ? 'review' : 'active'}
        label={`FEED :: ${activeTab.toUpperCase()} (${rows.length})`}
      />

      <div className="space-y-3">
        {rows.map((evt) => (
          <article key={evt.id} className="cf-admin-panel rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge variant="DEMO" surface={adminTheme} />
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    isDark ? 'text-blue-400' : 'text-[#0051C3]'
                  }`}
                >
                  {evt.referenceCode}
                </span>
                <span className="rounded-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-2.5 py-0.5 text-[11px] font-medium">
                  {evt.category}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {evt.outcome === 'verified' ? (
                  <StatusBadge variant="AVAILABLE" surface={adminTheme} customLabel="VERIFIED" />
                ) : (
                  <StatusBadge variant={evt.outcome} surface={adminTheme} />
                )}
                <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                  {evt.timestamp}
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-sm text-[var(--ng-admin-text)]">{pick(evt.summary)}</p>
            <p className="mt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
              {evt.organizationName}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
