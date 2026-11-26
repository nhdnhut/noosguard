import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import {
  LockKey,
  Pause,
  Play,
  Pulse,
  ShieldCheck,
  Terminal,
  WarningCircle,
} from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import {
  evaluateWindow,
  type FeatureKey,
  type ScenarioPresetId,
  WINDOW_SCENARIO_PRESETS,
  type WindowCounts,
} from '../../modules/ai/windowModel';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill, useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { StatusBadge } from '../common/StatusBadge';
import {
  AsciiCoreTorus,
  AsciiWindowCorrelationBackdrop,
  formatAsciiBar,
} from './AsciiArtPrimitives';

const FEATURE_LABELS_VI: Record<FeatureKey, string> = {
  logRequests: 'Log lưu lượng yêu cầu',
  rejectionRatio: 'Tỷ lệ bị từ chối',
  gatewayErrorRatio: 'Tỷ lệ lỗi cổng',
  deviceRepeatRatio: 'Tỷ lệ lặp thiết bị',
  logCheckouts: 'Log số điểm checkout',
};

const FEATURE_LABELS_EN: Record<FeatureKey, string> = {
  logRequests: 'Log Request Volume',
  rejectionRatio: 'Rejection Ratio',
  gatewayErrorRatio: 'Gateway Error Ratio',
  deviceRepeatRatio: 'Device Repeat Ratio',
  logCheckouts: 'Log Checkout Endpoints',
};

interface MatchedStreamEvent {
  seq: number;
  txCode: string;
  deviceTag: string;
  checkoutTag: string;
  sigStatus: 'P-256 OK' | 'UNSIGNED';
  asciiSig: string;
  signalText: string;
  routedClass: 'normal' | 'review' | 'technical';
  scorePct: number;
}

function buildMatchedEvent(
  seq: number,
  counts: WindowCounts,
  prediction: ReturnType<typeof evaluateWindow>,
  locale: 'vi' | 'en',
): MatchedStreamEvent {
  const safeDev = Math.max(1, counts.distinctDevices);
  const safeChk = Math.max(1, counts.checkoutEndpoints);
  const devNum = (seq % safeDev) + 1;
  const chkNum = ((seq + 1) % safeChk) + 1;

  const isSigned =
    counts.requests > 0 &&
    seq % Math.max(1, Math.round(counts.requests / Math.max(1, counts.signedOrders))) === 0
      ? counts.signedOrders > 0
      : counts.signedOrders >= Math.ceil(counts.requests * 0.5);

  const probs = prediction.probabilities;
  let routedClass: 'normal' | 'review' | 'technical' = prediction.predictedClass ?? 'normal';
  if (seq % 4 === 3) {
    const roll = ((seq * 19) % 100) / 100;
    if (roll < probs.technical) routedClass = 'technical';
    else if (roll < probs.technical + probs.review) routedClass = 'review';
    else routedClass = 'normal';
  }

  const sigOk = isSigned && counts.signedOrders > 0;
  const signalText =
    routedClass === 'review'
      ? locale === 'vi'
        ? 'Khớp lặp thiết bị + cụm từ chối'
        : 'Matched device repeat + decline cluster'
      : routedClass === 'technical'
        ? locale === 'vi'
          ? 'Khớp xung lỗi 5xx cổng thanh toán'
          : 'Matched PSP 5xx error spike'
        : locale === 'vi'
          ? 'Khớp lưu lượng P-256 ổn định'
          : 'Matched healthy P-256 checkout velocity';

  return {
    seq,
    txCode: `TX-${(4810 + seq * 17) % 9999}`,
    deviceTag: `dev#${String(devNum).padStart(2, '0')}`,
    checkoutTag: `chk#${String(chkNum).padStart(2, '0')}`,
    sigStatus: sigOk ? 'P-256 OK' : 'UNSIGNED',
    asciiSig: sigOk ? '[P256:▓▓▓✓]' : '[P256:░░░-]',
    signalText,
    routedClass,
    scorePct: Math.round(probs[routedClass] * 1000) / 10,
  };
}

export function AiWindowInspector() {
  const { locale, t } = useI18n();
  const { adminTheme } = usePreferences();
  const { aiSection } = t.home;
  const { inspector } = aiSection;
  const reduce = useEffectiveReducedMotion();

  const [activePreset, setActivePreset] = useState<ScenarioPresetId | 'custom'>(
    'decline_cluster_review',
  );
  const [counts, setCounts] = useState<WindowCounts>(
    WINDOW_SCENARIO_PRESETS.decline_cluster_review,
  );
  const [isStreaming, setIsStreaming] = useState(true);
  const [tick, setTick] = useState(4);

  const prediction = useMemo(() => evaluateWindow(counts), [counts]);
  const featureNames = locale === 'vi' ? FEATURE_LABELS_VI : FEATURE_LABELS_EN;
  const isLight = adminTheme === 'light';

  useEffect(() => {
    if (!isStreaming || reduce || prediction.isEmpty) return;
    const timer = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 1350);
    return () => window.clearInterval(timer);
  }, [isStreaming, reduce, prediction.isEmpty]);

  const matchedFeed = useMemo(() => {
    if (prediction.isEmpty) return [];
    return [0, 1, 2, 3].map((offset) =>
      buildMatchedEvent(Math.max(1, tick - offset), counts, prediction, locale),
    );
  }, [tick, counts, prediction, locale]);

  const applyPreset = (id: ScenarioPresetId) => {
    setActivePreset(id);
    setCounts({ ...WINDOW_SCENARIO_PRESETS[id] });
    setTick((prev) => prev + 1);
  };

  const updateField = (key: keyof WindowCounts, value: number) => {
    setActivePreset('custom');
    const numeric = Number.isNaN(value) ? 0 : Math.max(0, value);
    setCounts((prev) => {
      const next = { ...prev, [key]: numeric };
      if (key === 'requests') {
        next.rejected = Math.min(next.rejected, numeric);
        next.gatewayErrors = Math.min(next.gatewayErrors, numeric);
        next.distinctDevices =
          numeric === 0 ? 0 : Math.min(Math.max(1, next.distinctDevices), numeric);
        next.signedOrders = Math.min(next.signedOrders, numeric);
      }
      return next;
    });
  };

  const controlItems: { key: keyof WindowCounts; label: string; min: number; max: number }[] = [
    { key: 'requests', label: inspector.fields.requests, min: 0, max: 120 },
    { key: 'rejected', label: inspector.fields.rejected, min: 0, max: counts.requests },
    { key: 'gatewayErrors', label: inspector.fields.gatewayErrors, min: 0, max: counts.requests },
    {
      key: 'distinctDevices',
      label: inspector.fields.distinctDevices,
      min: counts.requests === 0 ? 0 : 1,
      max: counts.requests,
    },
    {
      key: 'checkoutEndpoints',
      label: inspector.fields.checkoutEndpoints,
      min: counts.requests === 0 ? 0 : 1,
      max: 10,
    },
    { key: 'signedOrders', label: inspector.fields.signedOrders, min: 0, max: counts.requests },
  ];

  const skyStroke = isLight ? '#0284C7' : '#38BDF8';
  const skyBright = isLight ? '#0EA5E9' : '#7DD3FC';
  const mutedLine = isLight ? '#CBD5E1' : '#24364E';
  const nodeFill = isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(13, 22, 36, 0.94)';
  const nodeStroke = isLight ? '#93B8DC' : '#2B4260';
  const textMain = isLight ? '#0F172A' : '#F8FAFC';
  const textSub = isLight ? '#475569' : '#94A3B8';

  const laneConfigs = [
    {
      cls: 'normal' as const,
      y: 44,
      color: '#10B981',
      pct: Math.round(prediction.probabilities.normal * 1000) / 10,
    },
    {
      cls: 'review' as const,
      y: 124,
      color: skyStroke,
      pct: Math.round(prediction.probabilities.review * 1000) / 10,
    },
    {
      cls: 'technical' as const,
      y: 204,
      color: '#F43F5E',
      pct: Math.round(prediction.probabilities.technical * 1000) / 10,
    },
  ];

  const signedRatio = counts.requests > 0 ? counts.signedOrders / counts.requests : 0;
  const devRejRatio = counts.requests > 0 ? counts.rejected / counts.requests : 0;
  const errRatio = counts.requests > 0 ? counts.gatewayErrors / counts.requests : 0;

  const ingressConfigs = [
    {
      y: 44,
      title: 'NoosID P-256',
      metric: `${counts.signedOrders}/${counts.requests} signed`,
      asciiGauge: formatAsciiBar(signedRatio, 8),
      color: skyStroke,
    },
    {
      y: 124,
      title: locale === 'vi' ? 'Thiết bị & Checkout' : 'Device & Checkout',
      metric: `${counts.distinctDevices} dev · ${counts.rejected} decl`,
      asciiGauge: formatAsciiBar(devRejRatio, 8),
      color: '#F59E0B',
    },
    {
      y: 204,
      title: locale === 'vi' ? 'Cổng thanh toán' : 'PSP Gateway',
      metric: `${counts.gatewayErrors} 5xx err`,
      asciiGauge: formatAsciiBar(errRatio, 8),
      color: '#F43F5E',
    },
  ];

  const flowActive = isStreaming && !reduce && !prediction.isEmpty;
  const headEvent = matchedFeed[0];

  return (
    <CornerFrame className="p-4 sm:p-6">
      {/* Header + Illustrative Data Tag + Play/Pause Stream Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ng-border-subtle)] pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-2.5 w-2.5 items-center justify-center rounded-full bg-emerald-400">
            {flowActive && (
              <span className="h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[var(--ng-accent-text)]">
            {inspector.modelVersionTag}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsStreaming((prev) => !prev)}
            disabled={reduce || prediction.isEmpty}
            className="cf-keycap inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[11px] font-semibold"
          >
            {flowActive ? (
              <>
                <Pause size={13} weight="bold" aria-hidden="true" />
                <span>{locale === 'vi' ? 'Đang chạy luồng' : 'Streaming'}</span>
              </>
            ) : (
              <>
                <Play size={13} weight="bold" aria-hidden="true" />
                <span>{locale === 'vi' ? 'Chạy mô phỏng' : 'Resume Stream'}</span>
              </>
            )}
          </button>
          <StatusBadge variant="DEMO" customLabel={aiSection.illustrativeBadge} />
        </div>
      </div>

      {/* HYBRID ASCII + VECTOR LIVE TRANSACTION FLOW & MATCHING STAGE */}
      <div className="bg-dot-grid relative mt-4 overflow-hidden rounded-2xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4 sm:p-5">
        <AsciiWindowCorrelationBackdrop
          active={flowActive}
          predictedClass={prediction.predictedClass}
        />

        <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Pulse
              size={16}
              weight="bold"
              className="text-[var(--ng-accent-text)]"
              aria-hidden="true"
            />
            <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[var(--ng-text-primary)]">
              {locale === 'vi'
                ? 'Luồng Đối khớp Giao dịch & Cửa sổ Trượt ng-window-v1'
                : 'Live Transaction Correlation & Sliding-Window Matching'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono-tabular text-[10px]">
            <span className="cf-pill rounded-full px-2.5 py-0.5 font-semibold">
              rep {(prediction.features.deviceRepeatRatio * 100).toFixed(0)}%
            </span>
            <span className="cf-pill rounded-full px-2.5 py-0.5 font-semibold">
              rej {(prediction.features.rejectionRatio * 100).toFixed(0)}%
            </span>
            <span className="cf-pill rounded-full px-2.5 py-0.5 font-semibold">
              err {(prediction.features.gatewayErrorRatio * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        {/* SVG Conduits + Rotating Centered ASCII Torus Overlay */}
        <div className="relative z-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden items-center justify-center md:flex"
          >
            <AsciiCoreTorus active={flowActive} />
          </div>

          <svg
            viewBox="0 0 880 248"
            className="relative z-10 h-auto w-full"
            role="img"
            aria-label={
              locale === 'vi'
                ? 'Sơ đồ luồng đối khớp giao dịch trực tiếp với lõi ASCII'
                : 'Live transaction stream and correlation pipeline with ASCII core'
            }
          >
            {/* Ingress Bezier Flows */}
            {ingressConfigs.map((src, idx) => {
              const pathD = `M 220 ${src.y} C 292 ${src.y}, 320 124, 376 124`;
              return (
                <g key={src.title}>
                  <path d={pathD} fill="none" stroke={mutedLine} strokeWidth="2.2" />
                  {flowActive && (
                    <>
                      <path
                        d={pathD}
                        fill="none"
                        stroke={src.color}
                        strokeOpacity="0.82"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        className="ng-flow-stream"
                        style={{ animationDelay: `${idx * 0.25}s` }}
                      />
                      <path
                        d={pathD}
                        fill="none"
                        stroke={src.color}
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        className="ng-packet-orb"
                        style={{ animationDelay: `${idx * 0.45}s` }}
                      />
                    </>
                  )}
                  <rect
                    x="10"
                    y={src.y - 29}
                    width="210"
                    height="58"
                    rx="12"
                    fill={nodeFill}
                    stroke={nodeStroke}
                    strokeWidth="1.2"
                  />
                  <circle cx="26" cy={src.y - 11} r="4" fill={src.color} />
                  <text
                    x="36"
                    y={src.y - 8}
                    fill={textMain}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="Inter, sans-serif"
                  >
                    {src.title}
                  </text>
                  <text
                    x="24"
                    y={src.y + 8}
                    fill={textSub}
                    fontSize="9.8"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {src.metric}
                  </text>
                  <text
                    x="24"
                    y={src.y + 22}
                    fill={src.color}
                    fontSize="8.8"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    [{src.asciiGauge}]
                  </text>
                </g>
              );
            })}

            {/* Output Bezier Lanes Weighted by Softmax Probability */}
            {laneConfigs.map((lane, idx) => {
              const isWinner = prediction.predictedClass === lane.cls;
              const pathD = `M 504 124 C 562 124, 592 ${lane.y}, 660 ${lane.y}`;
              const dynamicWidth = 1.6 + (lane.pct / 100) * 3.4;
              const asciiBar = formatAsciiBar(prediction.isEmpty ? 0 : lane.pct / 100, 10);
              return (
                <g key={lane.cls}>
                  <path d={pathD} fill="none" stroke={mutedLine} strokeWidth="2.2" />
                  {!prediction.isEmpty && (
                    <>
                      <path
                        d={pathD}
                        fill="none"
                        stroke={lane.color}
                        strokeOpacity={isWinner ? 0.95 : 0.4}
                        strokeWidth={dynamicWidth}
                        strokeLinecap="round"
                        className={flowActive ? 'ng-flow-stream' : undefined}
                      />
                      {flowActive && isWinner && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke={lane.color}
                          strokeWidth="5"
                          strokeLinecap="round"
                          className="ng-packet-orb"
                          style={{ animationDelay: `${idx * 0.35}s` }}
                        />
                      )}
                    </>
                  )}
                  <rect
                    x="660"
                    y={lane.y - 29}
                    width="210"
                    height="58"
                    rx="12"
                    fill={nodeFill}
                    stroke={isWinner ? lane.color : nodeStroke}
                    strokeWidth={isWinner ? 2.2 : 1.1}
                  />
                  <circle cx="677" cy={lane.y - 10} r="4.5" fill={lane.color} />
                  <text
                    x="689"
                    y={lane.y - 7}
                    fill={textMain}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="Inter, sans-serif"
                  >
                    {t.common.statuses[lane.cls]}
                  </text>
                  <text
                    x="854"
                    y={lane.y - 7}
                    textAnchor="end"
                    fill={isWinner ? lane.color : textSub}
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {prediction.isEmpty ? '0.0%' : `${lane.pct.toFixed(1)}%`}
                  </text>
                  <text
                    x="677"
                    y={lane.y + 15}
                    fill={isWinner ? lane.color : textSub}
                    fontSize="9.2"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    [{asciiBar}]
                  </text>
                </g>
              );
            })}

            {/* Center Matching Engine Core */}
            <g transform="translate(440, 124)">
              <circle
                r="76"
                fill="none"
                stroke={skyStroke}
                strokeOpacity="0.32"
                strokeWidth="1.2"
                strokeDasharray="4 6"
                className={flowActive ? 'ng-pulse-subtle' : undefined}
              />
              <circle r="63" fill={nodeFill} stroke={skyStroke} strokeWidth="2.4" />
              <text
                x="0"
                y="-19"
                textAnchor="middle"
                fill={skyBright}
                fontSize="8.8"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                :: MATCHING CORE ::
              </text>
              <text
                x="0"
                y="0"
                textAnchor="middle"
                fill={textMain}
                fontSize="12.5"
                fontWeight="800"
                fontFamily="Inter, sans-serif"
              >
                ng-window-v1
              </text>
              <text
                x="0"
                y="17"
                textAnchor="middle"
                fill={textSub}
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {prediction.isEmpty ? 'EMPTY WINDOW' : `${counts.requests} req · 5m slice`}
              </text>
              <text
                x="0"
                y="33"
                textAnchor="middle"
                fill={prediction.isSmallSample ? '#F59E0B' : skyStroke}
                fontSize="8.8"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {prediction.isSmallSample ? 'LOCK < 5 SIGNED' : 'SOFTMAX T=1.25'}
              </text>
            </g>
          </svg>
        </div>

        {/* Live ASCII Correlation Tape */}
        {headEvent && (
          <div
            aria-hidden="true"
            className="relative z-10 mt-3 overflow-hidden rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)]/92 px-3.5 py-2 font-mono-tabular text-[10.5px]"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-bold text-[var(--ng-accent-text)]">
                [ASCII STREAM] {headEvent.txCode} ─► {headEvent.deviceTag}↔{headEvent.checkoutTag}{' '}
                ─► {headEvent.asciiSig} ─► ROUTE[{formatAsciiBar(headEvent.scorePct / 100, 8)}{' '}
                {headEvent.routedClass.toUpperCase()} {headEvent.scorePct}%]
              </span>
              <span className="shrink-0 whitespace-nowrap text-[var(--ng-text-muted)]">
                WIN_5M // SYNC
              </span>
            </div>
          </div>
        )}

        {/* Rolling Live Matched Transaction Feed */}
        {matchedFeed.length > 0 && (
          <div className="relative z-10 mt-2.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {matchedFeed.map((ev, idx) => {
              const topStripe =
                ev.routedClass === 'normal'
                  ? 'border-t-emerald-500'
                  : ev.routedClass === 'review'
                    ? 'border-t-[#0EA5E9]'
                    : 'border-t-rose-500';
              return (
                <div
                  key={`${ev.txCode}-${ev.seq}`}
                  className={`rounded-xl border border-t-2 p-2.5 text-[11px] transition-colors ${topStripe} ${
                    idx === 0
                      ? 'border-[var(--ng-accent-border)] bg-[var(--ng-bg-surface)] shadow-sm'
                      : 'border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)]/92'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono-tabular font-bold text-[var(--ng-text-primary)]">
                      {ev.txCode}
                    </span>
                    <StatusBadge variant={ev.routedClass} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1 font-mono-tabular text-[10px]">
                    <span className="text-[var(--ng-accent-text)]">
                      {ev.deviceTag} ↔ {ev.checkoutTag}
                    </span>
                    <span className="text-[var(--ng-text-muted)]">{ev.asciiSig}</span>
                  </div>
                  <div className="mt-1 truncate text-[10.5px] text-[var(--ng-text-muted)]">
                    {ev.signalText} ({ev.scorePct}%)
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Scenario Presets */}
      <div className="mt-5">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
          {inspector.presetsLabel}
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {inspector.presets.map((preset) => {
            const selected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                aria-pressed={selected}
                className={`flex min-h-[44px] cursor-pointer flex-col items-start p-3 text-left ${
                  selected ? 'cf-keycap-card-active text-[#061826]' : 'cf-keycap-card'
                }`}
              >
                {selected && (
                  <AnimatedTabPill
                    layoutId="ng-ai-preset-pill"
                    className="rounded-xl bg-transparent"
                  />
                )}
                <span
                  className={`relative z-10 text-xs font-bold ${
                    selected ? 'text-[#061826]' : 'text-[var(--ng-text-primary)]'
                  }`}
                >
                  {preset.label}
                </span>
                <span
                  className={`relative z-10 mt-1 text-[11px] leading-snug ${
                    selected ? 'text-[#0C2E46]' : 'text-[var(--ng-text-muted)]'
                  }`}
                >
                  {preset.caption}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls & Output Split */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        {/* Custom Sky-Blue Range Sliders + Inline ASCII Meters */}
        <div className="rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
          <h3 className="font-display text-sm font-bold text-[var(--ng-text-primary)]">
            {inspector.controlsTitle}
          </h3>
          <div className="mt-4 space-y-3.5">
            {controlItems.map((item) => {
              const safeMax = Math.max(item.min, item.max);
              const pctRatio =
                safeMax === item.min ? 0 : (counts[item.key] - item.min) / (safeMax - item.min);
              const pctString = `${Math.round(Math.max(0, Math.min(1, pctRatio)) * 100)}%`;

              return (
                <div key={item.key}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={`ng-win-${item.key}`}
                      className="font-medium text-[var(--ng-text-secondary)]"
                    >
                      {item.label}
                    </label>
                    <span className="inline-flex items-center gap-2 font-mono-tabular font-semibold text-[var(--ng-accent-text)]">
                      <span aria-hidden="true" className="hidden text-[10px] opacity-75 sm:inline">
                        [{formatAsciiBar(pctRatio, 6)}]
                      </span>
                      <span>{counts[item.key]}</span>
                    </span>
                  </div>
                  <input
                    id={`ng-win-${item.key}`}
                    type="range"
                    min={item.min}
                    max={safeMax}
                    value={counts[item.key]}
                    onChange={(e) => updateField(item.key, Number(e.target.value))}
                    style={{ '--slider-pct': pctString } as CSSProperties}
                    className="ng-slider mt-2 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Model Prediction + ASCII Telemetry Readout + Margin Explanation */}
        <div className="cf-card flex flex-col justify-between rounded-xl p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ng-border-subtle)] pb-3">
              <h3 className="font-display text-sm font-bold text-[var(--ng-text-primary)]">
                {inspector.outputTitle}
              </h3>
              {prediction.predictedClass ? (
                <StatusBadge variant={prediction.predictedClass} />
              ) : (
                <StatusBadge variant="DEMO" customLabel="EMPTY" />
              )}
            </div>

            {prediction.isEmpty ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3.5 text-xs text-[var(--ng-text-secondary)]">
                <WarningCircle
                  size={18}
                  className="shrink-0 text-[var(--ng-text-muted)]"
                  aria-hidden="true"
                />
                <p>{inspector.emptyWarning}</p>
              </div>
            ) : (
              <>
                {prediction.isSmallSample && (
                  <div
                    className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                      isLight
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
                    }`}
                  >
                    <LockKey
                      size={18}
                      className={`shrink-0 ${isLight ? 'text-amber-700' : 'text-amber-300'}`}
                      aria-hidden="true"
                    />
                    <p>{inspector.smallSampleLock}</p>
                  </div>
                )}

                {/* Softmax Probability Bars */}
                <div className="mt-4">
                  <p className="mb-2.5 text-xs font-semibold text-[var(--ng-text-secondary)]">
                    {inspector.probabilitiesLabel}
                  </p>
                  <div className="space-y-2.5">
                    {(['normal', 'review', 'technical'] as const).map((cls) => {
                      const pct = Math.round(prediction.probabilities[cls] * 1000) / 10;
                      const barColor =
                        cls === 'normal'
                          ? 'bg-emerald-500'
                          : cls === 'review'
                            ? 'bg-[#0EA5E9]'
                            : 'bg-rose-500';

                      return (
                        <div key={cls}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[var(--ng-text-secondary)]">
                              {t.common.statuses[cls]}
                            </span>
                            <span className="font-mono-tabular font-semibold text-[var(--ng-text-primary)]">
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1 h-2.5 overflow-hidden rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)]">
                            <motion.div
                              initial={false}
                              animate={{ width: `${Math.min(100, pct)}%` }}
                              transition={
                                reduce
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 260, damping: 28 }
                              }
                              className={`h-full rounded-full ${barColor}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Compact ASCII Vector Telemetry Matrix */}
                <div
                  aria-hidden="true"
                  className="mt-4 overflow-hidden rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3 font-mono-tabular text-[10.5px]"
                >
                  <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[var(--ng-accent-text)]">
                    <Terminal size={13} aria-hidden="true" />
                    <span>ASCII VECTOR READOUT (T = 1.25)</span>
                  </div>
                  <pre className="ng-ascii-art text-[10px] leading-[1.3] text-[var(--ng-text-secondary)]">
                    {[
                      `normal    [${formatAsciiBar(prediction.probabilities.normal, 14)}] ${(prediction.probabilities.normal * 100).toFixed(1)}%`,
                      `review    [${formatAsciiBar(prediction.probabilities.review, 14)}] ${(prediction.probabilities.review * 100).toFixed(1)}%`,
                      `technical [${formatAsciiBar(prediction.probabilities.technical, 14)}] ${(prediction.probabilities.technical * 100).toFixed(1)}%`,
                    ].join('\n')}
                  </pre>
                </div>

                {/* Margin Contributors */}
                <div className="mt-4 border-t border-[var(--ng-border-subtle)] pt-4">
                  <p className="mb-2 text-xs font-semibold text-[var(--ng-text-secondary)]">
                    {inspector.topSignalsLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {prediction.topContributors.slice(0, 3).map((item) => (
                      <div
                        key={item.feature}
                        className="rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] px-3 py-2 text-xs"
                      >
                        <div className="font-medium text-[var(--ng-text-primary)]">
                          {featureNames[item.feature]}
                        </div>
                        <div className="mt-0.5 font-mono-tabular text-[11px] font-medium text-[var(--ng-accent-text)]">
                          +{item.marginContribution.toFixed(2)} margin (val{' '}
                          {item.featureValue.toFixed(2)})
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Policy Proposal Readiness */}
          <div className="mt-5 border-t border-[var(--ng-border-subtle)] pt-4">
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                prediction.canProposePolicy
                  ? 'border-[var(--ng-accent-border)] bg-[var(--ng-bg-tint)] text-[var(--ng-text-secondary)]'
                  : 'border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] text-[var(--ng-text-secondary)]'
              }`}
            >
              <ShieldCheck
                size={18}
                className={
                  prediction.canProposePolicy
                    ? 'shrink-0 text-[var(--ng-accent-text)]'
                    : 'shrink-0 text-[var(--ng-text-muted)]'
                }
                aria-hidden="true"
              />
              <div>
                <div className="font-semibold text-[var(--ng-text-primary)]">
                  {inspector.policyActionTitle}
                </div>
                <p className="mt-0.5 leading-relaxed">
                  {prediction.canProposePolicy
                    ? inspector.policyActionEligible
                    : inspector.policyActionBlocked}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[var(--ng-text-muted)]">
              {inspector.datasetBoundaryNote}
            </p>
          </div>
        </div>
      </div>
    </CornerFrame>
  );
}
