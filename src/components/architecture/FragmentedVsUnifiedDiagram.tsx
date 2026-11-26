import { useState } from 'react';
import { ShieldCheck, WarningDiamond } from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill } from '../common/MotionPrimitives';
import { StatusBadge } from '../common/StatusBadge';
import { AsciiNoiseVsOrderArt } from './AsciiArtPrimitives';

interface UnifiedLayerCell {
  code: string;
  tag: string;
  titleVi: string;
  titleEn: string;
}

const UNIFIED_LAYER_CELLS: UnifiedLayerCell[] = [
  {
    code: 'LAYER_01 · NOOSID',
    tag: '✓ P-256',
    titleVi: 'Khóa thiết bị ECDSA P-256 cục bộ',
    titleEn: 'Local ECDSA P-256 Device Key',
  },
  {
    code: 'LAYER_02 · NOOSAI',
    tag: '✓ T=1.25',
    titleVi: 'Cửa sổ trượt 5 phút ng-window-v1',
    titleEn: 'ng-window-v1 5m Sliding Window',
  },
  {
    code: 'LAYER_03 · HITL GATE',
    tag: '✓ >=5 SIGNED',
    titleVi: 'Snapshot chính sách 15p có phê duyệt',
    titleEn: '15m Policy Snapshot + Human Approval',
  },
  {
    code: 'LAYER_04 · PSP / BANK',
    tag: '✓ COMPLEMENT',
    titleVi: 'Bổ trợ cổng thanh toán & ngân hàng',
    titleEn: 'Complements Existing PSP & Banking',
  },
];

export function FragmentedVsUnifiedDiagram() {
  const { locale, t } = useI18n();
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

      {/* Symmetric 50/50 Operational Silos vs. Unified Sky-Stage Comparison Split */}
      <div className="grid lg:grid-cols-2">
        {/* LEFT PANE: 6 Isolated Silos Square Matrix */}
        <div
          className={`cf-dot-canvas relative flex min-w-0 flex-col justify-between border-b border-[var(--ng-border-subtle)] p-6 transition-opacity duration-200 sm:p-8 lg:border-b-0 lg:border-r ${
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

            {/* Square 3-Row Disconnected Silo Matrix */}
            <div className="mt-6 border border-[var(--ng-border-strong)] bg-[var(--ng-bg-surface)]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] px-3.5 py-2 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em]">
                <span className="text-[var(--ng-text-secondary)]">06 DISCONNECTED SILOS</span>
                <span className={isLight ? 'text-amber-700' : 'text-amber-300'}>
                  NO SHARED CONTEXT
                </span>
              </div>

              <div className="grid sm:grid-cols-2">
                {problem.siloTools.map((tool, index) => (
                  <div
                    key={tool}
                    className="border-b border-[var(--ng-border-subtle)] p-3.5 last:border-b-0 sm:odd:border-r sm:[&:nth-last-child(-n+2)]:border-b-0"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] text-[var(--ng-text-muted)]">
                      <span>SILO_0{index + 1}</span>
                      <span className={isLight ? 'text-amber-700' : 'text-amber-400'}>
                        × ISOLATED
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[var(--ng-text-primary)]">
                      {tool}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <AsciiNoiseVsOrderArt mode="chaos" />
          </div>
        </div>

        {/* RIGHT PANE: Unified Trust & Triage Square Matrix */}
        <div
          className={`cf-stage-feature flex min-w-0 flex-col justify-between p-6 transition-opacity duration-200 sm:p-8 ${
            focusPane === 'fragmented' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <div>
            <div className="cf-stage-badge mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.06em]">
              <ShieldCheck size={14} weight="bold" aria-hidden="true" />
              <span>NOOSGUARD UNIFIED LAYER</span>
            </div>

            <h3 className="cf-stage-heading font-display text-2xl font-bold tracking-tight">
              {problem.unifiedLabel}
            </h3>
            <p className="cf-stage-body mt-2.5 text-sm leading-relaxed">
              {problem.unifiedSummary}
            </p>

            {/* Square 3-Row Unified Architecture + Triage Outcome Matrix */}
            <div
              className={`mt-6 border ${
                isLight
                  ? 'border-[#0284C7]/40 bg-white/88 text-[#082F49]'
                  : 'border-sky-200/35 bg-[#062840]/62 text-white'
              }`}
            >
              <div
                className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] ${
                  isLight
                    ? 'border-[#0284C7]/25 bg-sky-100/70 text-[#075985]'
                    : 'border-sky-200/25 bg-[#041E30]/65 text-sky-200'
                }`}
              >
                <span>CORRELATED TRUST ARCHITECTURE</span>
                <span className={isLight ? 'text-emerald-700' : 'text-emerald-300'}>
                  ZERO REPLACEMENT
                </span>
              </div>

              <div className="grid sm:grid-cols-2">
                {UNIFIED_LAYER_CELLS.map((cell) => (
                  <div
                    key={cell.code}
                    className={`border-b p-3.5 sm:odd:border-r ${
                      isLight ? 'border-[#0284C7]/20' : 'border-sky-200/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px]">
                      <span className={isLight ? 'text-[#075985]' : 'text-sky-200/90'}>
                        {cell.code}
                      </span>
                      <span className={isLight ? 'text-emerald-700' : 'text-emerald-300'}>
                        {cell.tag}
                      </span>
                    </div>
                    <div
                      className={`mt-1 text-xs font-semibold ${
                        isLight ? 'text-[#082F49]' : 'text-white'
                      }`}
                    >
                      {locale === 'vi' ? cell.titleVi : cell.titleEn}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <span
                  className={`font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em] ${
                    isLight ? 'text-[#075985]' : 'text-sky-200'
                  }`}
                >
                  TRIAGE & AUDIT OUTCOME · P-256 + NG-WINDOW-V1
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge variant="normal" surface={isLight ? 'light' : 'dark'} />
                  <StatusBadge variant="review" surface={isLight ? 'light' : 'dark'} />
                  <StatusBadge variant="technical" surface={isLight ? 'light' : 'dark'} />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <AsciiNoiseVsOrderArt mode="unified" />
          </div>
        </div>
      </div>
    </CornerFrame>
  );
}
