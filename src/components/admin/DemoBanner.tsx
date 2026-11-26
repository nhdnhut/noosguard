import { Flask } from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';

export function DemoBanner() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { shell } = t.admin;
  const isDark = adminTheme === 'dark';

  return (
    <div
      role="region"
      aria-label={shell.demoBannerTitle}
      className={`mb-6 flex flex-col gap-2 rounded-xl border p-4 text-xs sm:flex-row sm:items-center sm:justify-between ${
        isDark
          ? 'border-sky-400/35 bg-sky-400/10 text-slate-200'
          : 'border-sky-200 bg-sky-50 text-slate-800'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <Flask
          size={18}
          weight="bold"
          className={`mt-0.5 shrink-0 ${isDark ? 'text-sky-300' : 'text-[#0369A1]'}`}
          aria-hidden="true"
        />
        <div>
          <p
            className={`font-mono-tabular font-bold uppercase tracking-[0.06em] ${
              isDark ? 'text-sky-200' : 'text-[#0369A1]'
            }`}
          >
            {shell.demoBannerTitle}
          </p>
          <p className="mt-0.5 leading-relaxed opacity-90">{shell.demoBannerBody}</p>
        </div>
      </div>
    </div>
  );
}
