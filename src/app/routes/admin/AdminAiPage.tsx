import { WarningOctagon } from '@phosphor-icons/react';
import { AiWindowInspector } from '../../../components/architecture/AiWindowInspector';
import { AsciiBrainCortex } from '../../../components/ascii/AsciiEmblems';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { NG_WINDOW_MODEL_SPEC } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AdminAiPage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const isDark = adminTheme === 'dark';
  const { ai, meta } = t.admin;
  const { metricsLabels } = t.products.detailWidgets.noosai;

  useDocumentMeta({
    title: `${ai.title} | ${meta.title}`,
    description: meta.description,
    canonicalPath: ROUTES.adminAi,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">{ai.title}</h1>
        <p className="mt-1 text-sm text-[var(--ng-admin-text-muted)]">{ai.subtitle}</p>
      </div>

      {/* Model Version Registry Card */}
      <section className="cf-admin-panel grid grid-cols-[minmax(0,1fr)] gap-5 rounded-xl p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] pb-3">
            <div>
              <span
                className={`font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] ${
                  isDark ? 'text-sky-300' : 'text-[#0369A1]'
                }`}
              >
                {ai.registryTitle}
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-[var(--ng-admin-text)]">
                {NG_WINDOW_MODEL_SPEC.id} ·{' '}
                <span className="font-mono-tabular text-sm font-medium text-[var(--ng-admin-text-muted)]">
                  {NG_WINDOW_MODEL_SPEC.version}
                </span>
              </h2>
            </div>
            <StatusBadge variant={NG_WINDOW_MODEL_SPEC.status} surface={adminTheme} />
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[var(--ng-admin-text)]">
            {pick(NG_WINDOW_MODEL_SPEC.architecture)}
          </p>
          <p className="mt-2 font-mono-tabular text-xs text-[var(--ng-admin-text-muted)]">
            {pick(NG_WINDOW_MODEL_SPEC.datasetSummary)}
          </p>
        </div>
        <div aria-hidden="true" className="min-w-0">
          <AsciiBrainCortex size="xs" caption="N G - W I N D O W - V 1   C O R T E X" />
        </div>
      </section>

      {/* Synthetic Benchmark & Honest Disclosure */}
      <section className="cf-admin-panel rounded-xl p-5">
        <h2 className="font-display text-base font-bold text-[var(--ng-admin-text)]">
          {ai.evaluationTitle}
        </h2>

        <div
          className={`mt-3 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${
            isDark
              ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <WarningOctagon
            size={18}
            weight="bold"
            className={`mt-0.5 shrink-0 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
            aria-hidden="true"
          />
          <p>{ai.evaluationDisclaimer}</p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5">
            <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
              {metricsLabels.accuracy}
            </span>
            <div
              className={`mt-1 font-mono-tabular text-xl font-bold ${
                isDark ? 'text-blue-400' : 'text-[#0051C3]'
              }`}
            >
              {NG_WINDOW_MODEL_SPEC.metrics.accuracy}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5">
            <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
              {metricsLabels.baseline}
            </span>
            <div className="mt-1 font-mono-tabular text-xl font-bold text-[var(--ng-admin-text)]">
              {NG_WINDOW_MODEL_SPEC.metrics.majorityBaseline}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5">
            <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
              {metricsLabels.macroF1}
            </span>
            <div
              className={`mt-1 font-mono-tabular text-xl font-bold ${
                isDark ? 'text-blue-400' : 'text-[#0051C3]'
              }`}
            >
              {NG_WINDOW_MODEL_SPEC.metrics.macroF1}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5">
            <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
              {metricsLabels.precision}
            </span>
            <div
              className={`mt-1 font-mono-tabular text-xl font-bold ${
                isDark ? 'text-emerald-400' : 'text-emerald-700'
              }`}
            >
              {NG_WINDOW_MODEL_SPEC.metrics.reviewPrecision}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5">
            <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
              {metricsLabels.recall}
            </span>
            <div
              className={`mt-1 font-mono-tabular text-xl font-bold ${
                isDark ? 'text-sky-300' : 'text-[#0369A1]'
              }`}
            >
              {NG_WINDOW_MODEL_SPEC.metrics.reviewRecall}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5">
            <span className="text-[11px] text-[var(--ng-admin-text-muted)]">
              {metricsLabels.missedBreakdown}
            </span>
            <div className="mt-1 font-mono-tabular text-xs font-bold text-[var(--ng-admin-text)]">
              {NG_WINDOW_MODEL_SPEC.metrics.reviewMissedTotal} (
              {NG_WINDOW_MODEL_SPEC.metrics.reviewMissedAsNormal} normal /{' '}
              {NG_WINDOW_MODEL_SPEC.metrics.reviewMissedAsTechnical} technical)
            </div>
          </div>
        </div>
      </section>

      {/* HITL Safeguards */}
      <section className="cf-admin-panel rounded-xl p-5">
        <h2 className="font-display text-base font-bold text-[var(--ng-admin-text)]">
          {ai.hitlConfigTitle}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ai.hitlRules.map((item) => (
            <div
              key={item.rule}
              className="rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--ng-admin-text)]">{item.rule}</span>
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    isDark ? 'text-blue-400' : 'text-[#0051C3]'
                  }`}
                >
                  {item.value}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ng-admin-text-muted)]">
                {item.reason}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Simulator Workbench */}
      <section>
        <h2 className="mb-3 font-display text-base font-bold text-[var(--ng-admin-text)]">
          {ai.workbenchTitle}
        </h2>
        <AiWindowInspector />
      </section>
    </div>
  );
}
