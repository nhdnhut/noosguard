import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, CodeBlock } from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill, useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { AsciiProcessFlow } from '../ascii/AsciiIllustrations';
import { AsciiLivePipelineBus } from './AsciiArtPrimitives';

export function DeploymentStageStepper() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { stages } = t.home.deployment;
  const { requirementsLabel, outputsLabel, modulesLabel } = t.enterprise.workflow;
  const [selectedStep, setSelectedStep] = useState<string>(stages[0]?.step ?? '01');
  const reduce = useEffectiveReducedMotion();
  const isLight = adminTheme === 'light';

  const activeStage = stages.find((s) => s.step === selectedStep) ?? stages[0];

  return (
    <CornerFrame className="p-5 sm:p-6">
      <div
        role="tablist"
        aria-label={t.home.deployment.stagesTitle}
        className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
      >
        {stages.map((stage) => {
          const isActive = stage.step === activeStage.step;
          return (
            <button
              key={stage.step}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedStep(stage.step)}
              className={`flex min-h-[72px] cursor-pointer flex-col items-start justify-between p-3.5 text-left ${
                isActive ? 'cf-keycap-card-active text-[#061826]' : 'cf-keycap-card'
              }`}
            >
              {isActive && (
                <AnimatedTabPill
                  layoutId="ng-deploy-stage-tab"
                  className="rounded-none bg-transparent"
                />
              )}
              <span
                className={`relative z-10 font-mono-tabular text-xs font-bold ${
                  isActive ? 'text-[#0C2E46]' : 'text-[var(--ng-accent-text)]'
                }`}
              >
                {stage.step}
              </span>
              <span
                className={`relative z-10 mt-1.5 text-xs font-bold leading-snug ${
                  isActive ? 'text-[#061826]' : 'text-[var(--ng-text-primary)]'
                }`}
              >
                {stage.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live 5-Stage ASCII Pipeline Bus */}
      <div className="mt-4">
        <AsciiLivePipelineBus
          mode="five-stage"
          activeStepIndex={Math.max(0, Number(activeStage?.step ?? 1) - 1)}
        />
      </div>

      <AnimatePresence mode="wait">
        {activeStage && (
          <motion.div
            key={activeStage.step}
            role="tabpanel"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="mt-5 grid gap-5 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-5 lg:grid-cols-[1.2fr_1fr]"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="cf-pill rounded-full px-3 py-0.5 font-mono-tabular text-xs font-bold">
                  STAGE {activeStage.step}
                </span>
                <h3 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {activeStage.title}
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                {activeStage.description}
              </p>

              <div className="mt-4">
                <AsciiProcessFlow
                  mode="stages"
                  activeStage={Math.max(0, Math.min(3, Number(activeStage.step) - 1))}
                  size="xs"
                  caption={`S T A G E   ·   ${activeStage.step}`}
                />
              </div>

              <div className="mt-4">
                <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
                  {modulesLabel}
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeStage.modules.map((mod) => (
                    <span
                      key={mod}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] px-3 py-1 font-mono-tabular text-xs font-medium text-[var(--ng-text-secondary)]"
                    >
                      <CodeBlock
                        size={13}
                        className="text-[var(--ng-accent-text)]"
                        aria-hidden="true"
                      />
                      {mod}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3.5 border-t border-[var(--ng-border-subtle)] pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              <div className="cf-card p-3.5">
                <div className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                  {requirementsLabel}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ng-text-secondary)]">
                  {activeStage.requirements}
                </p>
              </div>
              <div
                className={`border border-l-2 p-3.5 ${
                  isLight
                    ? 'border-emerald-300 border-l-emerald-600 bg-emerald-50'
                    : 'border-emerald-400/35 border-l-emerald-400 bg-emerald-500/12'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] ${
                    isLight ? 'text-emerald-800' : 'text-emerald-300'
                  }`}
                >
                  <CheckCircle size={13} weight="bold" aria-hidden="true" />
                  <span>{outputsLabel}</span>
                </div>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    isLight ? 'text-emerald-950' : 'text-emerald-100'
                  }`}
                >
                  {activeStage.outputs}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </CornerFrame>
  );
}
