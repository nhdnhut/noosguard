import { useState } from 'react';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AdminSettingsPage() {
  const { locale, setLocale, t } = useI18n();
  const { settings, meta } = t.admin;
  const { adminTheme, setAdminTheme, reducedMotion, setReducedMotion } = usePreferences();

  const [notifStates, setNotifStates] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(settings.notificationPrefs.map((p) => [p.id, p.defaultEnabled])),
  );

  useDocumentMeta({
    title: `${settings.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminSettings,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">
          {settings.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{settings.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Language & Appearance Controls */}
        <section className="cf-admin-panel space-y-5 rounded-xl p-5">
          <div>
            <h2 className="text-sm font-bold text-[var(--ng-admin-text)]">
              {settings.languageLabel}
            </h2>
            <p className="mt-1 text-xs text-[var(--ng-admin-text-muted)]">
              {settings.languageHelp}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                aria-pressed={locale === 'vi'}
                onClick={() => setLocale('vi')}
                className={`min-h-[42px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                  locale === 'vi'
                    ? 'cf-admin-keycap-active text-[#061826]'
                    : 'cf-admin-keycap text-[var(--ng-admin-text)]'
                }`}
              >
                <span className="relative z-10">Tiếng Việt (VI)</span>
              </button>
              <button
                type="button"
                aria-pressed={locale === 'en'}
                onClick={() => setLocale('en')}
                className={`min-h-[42px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                  locale === 'en'
                    ? 'cf-admin-keycap-active text-[#061826]'
                    : 'cf-admin-keycap text-[var(--ng-admin-text)]'
                }`}
              >
                <span className="relative z-10">English (EN)</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--ng-admin-border)] pt-4">
            <h2 className="text-sm font-bold text-[var(--ng-admin-text)]">{settings.themeLabel}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={adminTheme === 'light'}
                onClick={() => setAdminTheme('light')}
                className={`min-h-[42px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                  adminTheme === 'light'
                    ? 'cf-admin-keycap-active text-[#061826]'
                    : 'cf-admin-keycap text-[var(--ng-admin-text)]'
                }`}
              >
                <span className="relative z-10">{settings.themeLight}</span>
              </button>
              <button
                type="button"
                aria-pressed={adminTheme === 'dark'}
                onClick={() => setAdminTheme('dark')}
                className={`min-h-[42px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                  adminTheme === 'dark'
                    ? 'cf-admin-keycap-active text-[#061826]'
                    : 'cf-admin-keycap text-[var(--ng-admin-text)]'
                }`}
              >
                <span className="relative z-10">{settings.themeDark}</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--ng-admin-border)] pt-4">
            <h2 className="text-sm font-bold text-[var(--ng-admin-text)]">
              {settings.motionLabel}
            </h2>
            <p className="mt-1 text-xs text-[var(--ng-admin-text-muted)]">{settings.motionHelp}</p>
            <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="h-4 w-4 accent-[#0EA5E9]"
              />
              <span>{settings.motionReduce}</span>
            </label>
          </div>
        </section>

        {/* Organization Profile & Notification Preferences */}
        <div className="space-y-6">
          <section className="cf-admin-panel rounded-xl p-5">
            <h2 className="font-display text-sm font-bold text-[var(--ng-admin-text)]">
              {settings.orgProfileTitle}
            </h2>
            <dl className="mt-4 space-y-2.5 text-xs">
              {settings.orgProfileFields.map((field) => (
                <div
                  key={field.label}
                  className="flex flex-wrap justify-between gap-2 border-b border-[var(--ng-admin-border)]/70 pb-2"
                >
                  <dt className="text-[var(--ng-admin-text-muted)]">{field.label}</dt>
                  <dd className="font-mono-tabular font-semibold text-[var(--ng-admin-text)]">
                    {field.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="cf-admin-panel rounded-xl p-5">
            <h2 className="font-display text-sm font-bold text-[var(--ng-admin-text)]">
              {settings.notificationsTitle}
            </h2>
            <div className="mt-3 space-y-2.5">
              {settings.notificationPrefs.map((pref) => (
                <label
                  key={pref.id}
                  className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3.5 py-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(notifStates[pref.id])}
                    onChange={(e) =>
                      setNotifStates((prev) => ({ ...prev, [pref.id]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#0EA5E9]"
                  />
                  <span className="text-[var(--ng-admin-text)]">{pref.label}</span>
                </label>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
