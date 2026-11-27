import { Flask, Lightning } from '@phosphor-icons/react';
import { useConsole } from '../../console/ConsoleAuth';
import { useI18n } from '../../i18n/I18nProvider';

/** Test/Live mode strip (Stripe-style): test data is always visibly marked. */
export function DemoBanner() {
  const { t } = useI18n();
  const { mode } = useConsole();
  if (mode === 'live') {
    return (
      <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-900 [[data-admin-theme=dark]_&]:border-emerald-400/40 [[data-admin-theme=dark]_&]:bg-emerald-500/10 [[data-admin-theme=dark]_&]:text-emerald-200">
        <Lightning size={15} weight="fill" aria-hidden="true" />
        {t.console.mode.liveBanner}
      </div>
    );
  }
  return (
    <div
      role="region"
      aria-label={t.console.mode.toggle}
      className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 [[data-admin-theme=dark]_&]:border-amber-400/45 [[data-admin-theme=dark]_&]:bg-amber-500/10 [[data-admin-theme=dark]_&]:text-amber-100"
    >
      <Flask size={16} weight="bold" className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        <strong className="font-mono-tabular font-bold uppercase tracking-[0.06em]">{t.console.mode.toggle}</strong>
        <span className="ml-2 opacity-90">{t.console.mode.banner}</span>
      </p>
    </div>
  );
}
