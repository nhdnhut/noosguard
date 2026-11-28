import { Flask, Lightning } from '@phosphor-icons/react';
import { useConsole } from '../../console/ConsoleAuth';
import { useI18n } from '../../i18n/I18nProvider';

/** Test/Live mode strip (Stripe-style): test data is always visibly marked. */
export function DemoBanner() {
  const { t } = useI18n();
  const { mode } = useConsole();
  if (mode === 'live') {
    return (
      <div className="mb-5 flex items-center gap-2 border border-[var(--ng-admin-text)] px-4 py-2 text-xs font-medium text-[var(--ng-admin-text)]">
        <Lightning size={15} weight="fill" aria-hidden="true" />
        {t.console.mode.liveBanner}
      </div>
    );
  }
  return (
    <div
      role="region"
      aria-label={t.console.mode.toggle}
      className="mb-5 flex items-start gap-2.5 border border-dashed border-[var(--ng-accent)] bg-[var(--ng-accent-tint)] px-4 py-2.5 text-xs text-[var(--ng-admin-text)]"
    >
      <Flask size={16} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        <strong className="font-display font-bold uppercase tracking-[0.04em] text-[var(--ng-accent-text)]">{t.console.mode.toggle}</strong>
        <span className="ml-2 opacity-90">{t.console.mode.banner}</span>
      </p>
    </div>
  );
}
