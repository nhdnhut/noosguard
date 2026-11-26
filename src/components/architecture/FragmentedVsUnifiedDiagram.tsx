import { useState } from 'react';
import { CheckCircle, ShieldCheck, WarningDiamond } from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill } from '../common/MotionPrimitives';
import { StatusBadge } from '../common/StatusBadge';
import { AsciiNoiseVsOrderArt } from './AsciiArtPrimitives';

export function FragmentedVsUnifiedDiagram() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { problem } = t.home;
  const [focusPane, setFocusPane] = useState<'both' | 'fragmented' | 'unified'>('both');
  const isLight = adminTheme === 'light';

  return (
    <CornerFrame splitCenterNodes>
      {/* Top Interactive Spotlight Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] px-5 py-3.5">
        <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
          {problem.toggleLabel}
        </span>

        <div
          role="group"
          aria-label={problem.toggleLabel}
          className="inline-flex flex-wrap gap-1.5 rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-1"
        >
          <button
            type="button"
            aria-pressed={focusPane === 'fragmented'}
            onClick={() => setFocusPane((prev) => (prev === 'fragmented' ? 'both' : 'fragmented'))}
            className={`min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold ${
              focusPane === 'fragmented' ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
            }`}
          >
            {focusPane === 'fragmented' && (
              <AnimatedTabPill layoutId="ng-problem-mode" className="rounded-full bg-transparent" />
            )}
            <span className="relative z-10">{problem.fragmentedLabel}</span>
          </button>

          <button
            type="button"
            aria-pressed={focusPane === 'unified'}
            onClick={() => setFocusPane((prev) => (prev === 'unified' ? 'both' : 'unified'))}
            className={`min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold ${
              focusPane === 'unified' ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
            }`}
          >
            {focusPane === 'unified' && (
              <AnimatedTabPill layoutId="ng-problem-mode" className="rounded-full bg-transparent" />
            )}
            <span className="relative z-10">{problem.unifiedLabel}</span>
          </button>
        </div>
      </div>

      {/* Cloudflare 50/50 Operational Silos vs. Light-Blue Unified Comparison Split */}
      <div className="grid lg:grid-cols-2">
        {/* LEFT HALF: Operational Noise & Fragmented Tools */}
        <div
          className={`cf-dot-canvas relative flex flex-col justify-between overflow-hidden border-b border-[var(--ng-border-subtle)] p-6 transition-opacity duration-200 sm:p-8 lg:border-b-0 lg:border-r ${
            focusPane === 'unified' ? 'opacity-45' : 'opacity-100'
          }`}
        >
          <div>
            <div
              className={`mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.06em] ${
                isLight
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-amber-400/35 bg-amber-500/12 text-amber-300'
              }`}
            >
              <WarningDiamond size={14} weight="bold" aria-hidden="true" />
              <span>STATUS: FRAGMENTED SILOS</span>
            </div>

            <h3 className="font-display text-2xl font-bold tracking-tight text-[var(--ng-text-primary)]">
              {problem.fragmentedLabel}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
              {problem.fragmentedSummary}
            </p>

            {/* Disconnected Silo Toast Cluster */}
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {problem.siloTools.map((tool, index) => (
                <div
                  key={tool}
                  className="rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] p-3"
                >
                  <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[var(--ng-text-muted)]">
                    <span>SILO 0{index + 1}</span>
                    <span className={isLight ? 'text-amber-700' : 'text-amber-400'}>ISOLATED</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[var(--ng-text-primary)]">
                    {tool}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Fragmented ASCII Interference Strip */}
          <div className="mt-6">
            <AsciiNoiseVsOrderArt mode="chaos" />
          </div>
        </div>

        {/* RIGHT HALF: Light-Blue Unified Trust Architecture */}
        <div
          className={`cf-stage-feature flex flex-col justify-between p-6 transition-opacity duration-200 sm:p-8 ${
            focusPane === 'fragmented' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <div>
            <div className="cf-stage-badge inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.06em]">
              <ShieldCheck size={14} weight="bold" aria-hidden="true" />
              <span>NOOSGUARD UNIFIED LAYER</span>
            </div>

            <h3 className="cf-stage-heading mt-3 font-display text-2xl font-bold tracking-tight">
              {problem.unifiedLabel}
            </h3>
            <p className="cf-stage-body mt-2.5 text-sm leading-relaxed">
              {problem.unifiedSummary}
            </p>
          </div>

          <div className="my-5">
            <AsciiNoiseVsOrderArt mode="unified" />
          </div>

          {/* Center dotted line + rounded pill motif */}
          <div className="relative mb-5 flex items-center justify-center">
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-1/2 border-t border-dashed ${
                isLight ? 'border-[#0284C7]/40' : 'border-white/45'
              }`}
            />
            <div className="cf-stage-badge relative z-10 inline-flex items-center gap-2 rounded-full px-4 py-2 font-mono-tabular text-xs font-semibold shadow-sm">
              <CheckCircle size={15} weight="bold" aria-hidden="true" />
              <span>P-256 Signature + ng-window-v1 Policy Snapshot</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] p-4">
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
              TRIAGE & AUDIT OUTCOME
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <StatusBadge variant="normal" />
              <StatusBadge variant="review" />
              <StatusBadge variant="technical" />
            </div>
          </div>
        </div>
      </div>
    </CornerFrame>
  );
}
