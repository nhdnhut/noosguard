import { memo, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import {
  evaluateWindow,
  type FeatureKey,
  type ScenarioPresetId,
  WINDOW_SCENARIO_PRESETS,
  type WindowCounts,
  type WindowPrediction,
} from '../../modules/ai/windowModel';
import { useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { useAsciiFrame, useAsciiTime } from './AsciiAnimationEngine';
import {
  type AsciiBuffer,
  AsciiCanvas,
  type AsciiTone,
  createAsciiBuffer,
  useIsMobileAsciiViewport,
} from './AsciiCanvas';

const PRESET_ORDER: ScenarioPresetId[] = [
  'decline_cluster_review',
  'gateway_outage_technical',
  'flash_sale_normal',
  'small_sample_guard',
];

const PRESET_LABELS: Record<ScenarioPresetId, { vi: string; en: string }> = {
  decline_cluster_review: { vi: 'Cụm rà soát', en: 'Review Cluster' },
  gateway_outage_technical: { vi: 'Lỗi 5xx cổng', en: '5xx Outage' },
  flash_sale_normal: { vi: 'Mở bán ổn định', en: 'Flash Sale' },
  small_sample_guard: { vi: 'Mẫu nhỏ (<5)', en: 'Small Sample' },
};

const FEATURE_SHORT: Record<FeatureKey, string> = {
  logRequests: 'logRequest ',
  rejectionRatio: 'rejectRatio',
  gatewayErrorRatio: 'gwErrorRt  ',
  deviceRepeatRatio: 'devRepeatRt',
  logCheckouts: 'logCheckout',
};

function resolvePredictionTone(prediction: WindowPrediction): AsciiTone {
  if (prediction.predictedClass === 'technical') return 'rose';
  if (prediction.predictedClass === 'review') return 'amber';
  if (prediction.isSmallSample) return 'violet';
  return 'teal';
}

function resolveGateLine(prediction: WindowPrediction): { text: string; tone: AsciiTone } {
  if (prediction.canProposePolicy) {
    return { text: 'GATE: ARMED (>=5 SIGNED) · AWAITING HUMAN APPROVAL', tone: 'amber' };
  }
  if (prediction.isSmallSample) {
    return { text: 'GATE: LOCKED (<5 SIGNED GUARD) · NO AUTO-POLICY', tone: 'violet' };
  }
  if (prediction.predictedClass === 'technical') {
    return { text: 'GATE: BYPASSED · GATEWAY 5XX OPS ALERT ONLY', tone: 'rose' };
  }
  return { text: 'GATE: STANDBY · HEALTHY P-256 TRAFFIC STREAM', tone: 'teal' };
}

function resolveCompactGateLine(prediction: WindowPrediction): { text: string; tone: AsciiTone } {
  if (prediction.canProposePolicy) {
    return { text: 'GATE: ARMED · HITL REQUIRED', tone: 'amber' };
  }
  if (prediction.isSmallSample) {
    return { text: 'GATE: LOCKED (<5 SIGNED)', tone: 'violet' };
  }
  if (prediction.predictedClass === 'technical') {
    return { text: 'GATE: BYPASSED · 5XX OPS', tone: 'rose' };
  }
  return { text: 'GATE: STANDBY · P-256 OK', tone: 'teal' };
}

function buildObservatoryDesktop(
  t: number,
  frame: number,
  counts: WindowCounts,
  prediction: WindowPrediction,
): AsciiBuffer {
  const rows = 18;
  const cols = 62;
  const buf = createAsciiBuffer(rows, cols);
  const tone = resolvePredictionTone(prediction);

  // Outer HUD border
  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.text(0, 2, '─ 01 · 5m SLIDING WINDOW BUCKETS ', 'cyan');
  const countBadge = ` REQ:${String(counts.requests).padStart(2, '0')} REJ:${String(
    counts.rejected,
  ).padStart(2, '0')} 5XX:${String(counts.gatewayErrors).padStart(2, '0')} `;
  buf.text(0, cols - countBadge.length - 2, countBadge, tone);

  // Band 1: Quantized 5-Minute Time-Bin Bucket Histogram (t-4m .. NOW) + Live Vector Mix
  const signedRatio = counts.requests > 0 ? counts.signedOrders / counts.requests : 0;
  const rejRatio = counts.requests > 0 ? counts.rejected / counts.requests : 0;
  const errRatio = counts.requests > 0 ? counts.gatewayErrors / counts.requests : 0;
  const baseLoad = counts.requests > 0 ? Math.min(0.95, 0.28 + counts.requests / 64) : 0;
  const scanIdx = frame % 5;
  const sliceNames = ['t-4m', 't-3m', 't-2m', 't-1m', '◈NOW'];

  buf.set(0, 37, '┬', 'dust');
  buf.vline(37, 1, 4, '│', 'dust');
  sliceNames.forEach((sLabel, idx) => {
    const col = 2 + idx * 7;
    const isNow = idx === 4;
    const isScanned = idx === scanIdx;
    const wobble = 0.72 + idx * 0.08 + 0.08 * Math.sin(t * 2 + idx);
    const fill = Math.min(1, baseLoad * wobble);
    buf.text(1, col, sLabel, isNow ? 'glow' : isScanned ? 'cyan' : 'dust');
    buf.bar(2, col, 5, fill, isScanned || isNow ? tone : 'cyan', 'dust');
    buf.text(3, col, '─┴───', 'dust');
    if (isScanned) {
      buf.set(3, col + 1, '◈', 'glow');
    }
  });
  buf.hline(3, 2, 35, '─', 'dust');
  buf.set(3, 3 + scanIdx * 7, '◈', 'glow');
  buf.text(
    4,
    2,
    `VOL:${String(counts.requests).padStart(2, '0')}/5m DEV:${String(
      counts.distinctDevices,
    ).padStart(2, '0')} CHK:${counts.checkoutEndpoints}`,
    'line',
  );

  buf.text(1, 39, 'SIGNED ', 'teal');
  buf.bar(1, 47, 9, signedRatio, 'teal', 'dust');
  buf.text(1, 57, String(counts.signedOrders).padStart(2, ' '), 'teal');

  buf.text(2, 39, 'DECLIN ', 'amber');
  buf.bar(2, 47, 9, rejRatio, 'amber', 'dust');
  buf.text(2, 57, String(counts.rejected).padStart(2, ' '), 'amber');

  buf.text(3, 39, '5XX    ', 'rose');
  buf.bar(3, 47, 9, errRatio, 'rose', 'dust');
  buf.text(3, 57, String(counts.gatewayErrors).padStart(2, ' '), 'rose');

  buf.text(
    4,
    39,
    `STATE: ${(prediction.predictedClass ?? 'empty').toUpperCase()}`,
    tone,
  );

  // Band 2 Divider: Softmax (left) | Margin Drivers (right)
  buf.set(5, 0, '├', 'dust');
  buf.hline(5, 1, 60, '─', 'dust');
  buf.set(5, 61, '┤', 'dust');
  buf.set(5, 31, '┬', 'dust');
  buf.set(5, 37, '┴', 'dust');
  buf.vline(31, 6, 11, '│', 'dust');
  buf.text(5, 2, '─ 02 · SOFTMAX (T=1.25) ', 'cyan');
  buf.text(5, 33, '─ 03 · TOP MARGIN DRIVERS ', 'violet');

  const classRows: Array<{ key: 'normal' | 'review' | 'technical'; label: string; tone: AsciiTone }> = [
    { key: 'normal', label: 'normal   ', tone: 'teal' },
    { key: 'review', label: 'review   ', tone: 'amber' },
    { key: 'technical', label: 'technical', tone: 'rose' },
  ];

  classRows.forEach((item, idx) => {
    const r = 7 + idx;
    const prob = prediction.probabilities[item.key] ?? 0;
    const isWin = prediction.predictedClass === item.key;
    buf.set(r, 2, isWin ? '◈' : '·', isWin ? 'glow' : 'dust');
    buf.text(r, 4, item.label, isWin ? 'label' : 'dust');
    buf.bar(r, 14, 10, prob, item.tone, 'dust');
    buf.text(r, 25, `${String(Math.round(prob * 100)).padStart(3, ' ')}%`, isWin ? item.tone : 'line');
  });

  buf.text(
    11,
    2,
    `DEV=${String(counts.distinctDevices).padStart(2, '0')} CHK=${counts.checkoutEndpoints} SIG=${counts.signedOrders}`,
    'dust',
  );

  // Right column: Top Contributors driving margin
  const drivers = prediction.topContributors.slice(0, 3);
  if (drivers.length === 0) {
    buf.text(7, 33, '[NO ACTIVE WINDOW TRAFFIC]', 'dust');
  } else {
    drivers.forEach((drv, idx) => {
      const r = 7 + idx;
      const mag = Math.min(1, Math.abs(drv.marginContribution) / 3);
      const valStr = `${drv.marginContribution >= 0 ? '+' : ''}${drv.marginContribution.toFixed(2)}`;
      buf.set(r, 33, idx === 0 ? '◈' : '+', idx === 0 ? 'glow' : 'violet');
      buf.text(r, 35, FEATURE_SHORT[drv.feature], idx === 0 ? 'label' : 'line');
      buf.bar(r, 47, 6, mag, drv.marginContribution >= 0 ? 'violet' : 'dust', 'dust');
      buf.text(r, 54, valStr, drv.marginContribution >= 0 ? tone : 'dust');
    });
  }

  buf.text(
    11,
    33,
    `MARGIN VS ${(prediction.runnerUpClass ?? 'none').toUpperCase()}`,
    'dust',
  );

  // Band 3 Divider: 5-Step HITL Policy Gate
  buf.set(12, 0, '├', 'dust');
  buf.hline(12, 1, 60, '─', 'dust');
  buf.set(12, 61, '┤', 'dust');
  buf.set(12, 31, '┴', 'dust');
  buf.text(12, 2, '─ 04 · HUMAN-IN-THE-LOOP POLICY SNAPSHOT GATE ', 'cyan');

  const hitlNodes = ['AI', 'EXPLAIN', 'OPS', 'AUTH', 'AUDIT'];
  const activeStep = prediction.canProposePolicy
    ? frame % 5
    : prediction.isSmallSample
      ? Math.min(2, frame % 3)
      : frame % 4;
  let colCursor = 4;
  hitlNodes.forEach((node, idx) => {
    const isCurrent = idx === activeStep;
    const isLockedStop = prediction.isSmallSample && idx >= 3;
    const nTone: AsciiTone = isLockedStop ? 'dust' : isCurrent ? 'glow' : idx < activeStep ? tone : 'line';
    const marker = idx === 0 ? '◉' : idx === hitlNodes.length - 1 ? '◈' : '◇';
    buf.set(14, colCursor, marker, nTone);
    buf.text(14, colCursor + 2, node, nTone);
    colCursor += 2 + node.length;
    if (idx < hitlNodes.length - 1) {
      const link = isCurrent ? ' ═◈> ' : ' ══> ';
      buf.text(14, colCursor + 1, link, isLockedStop ? 'dust' : tone);
      colCursor += 6;
    }
  });

  const gate = resolveGateLine(prediction);
  buf.centerText(16, gate.text, gate.tone);
  buf.centerText(rows - 1, ' N G - W I N D O W - V 1   ·   H I T L ', 'label');
  return buf;
}

function buildObservatoryMobile(
  t: number,
  counts: WindowCounts,
  prediction: WindowPrediction,
): AsciiBuffer {
  const rows = 16;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  const tone = resolvePredictionTone(prediction);

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.text(0, 2, '─ NG-WINDOW-V1 ', 'cyan');
  buf.text(0, 20, ` R:${counts.requests} 5X:${counts.gatewayErrors} `, tone);

  const signedRatio = counts.requests > 0 ? counts.signedOrders / counts.requests : 0;
  const rejRatio = counts.requests > 0 ? counts.rejected / counts.requests : 0;
  const baseLoad = counts.requests > 0 ? Math.min(0.95, 0.3 + counts.requests / 64) : 0;
  const scanIdx = Math.floor(t * 2) % 5;

  buf.text(1, 2, 'SIG:', 'teal');
  buf.bar(1, 6, 10, signedRatio, 'teal', 'dust');
  buf.text(1, 18, 'REJ:', 'amber');
  buf.bar(1, 22, 9, rejRatio, 'amber', 'dust');

  ['-4m', '-3m', '-2m', '-1m', 'NOW'].forEach((lbl, idx) => {
    const col = 2 + idx * 6;
    buf.text(2, col, lbl, idx === 4 ? 'glow' : idx === scanIdx ? 'cyan' : 'dust');
    buf.bar(3, col, 4, Math.min(1, baseLoad * (0.7 + idx * 0.08)), idx === scanIdx ? tone : 'cyan', 'dust');
  });

  buf.set(4, 0, '├', 'dust');
  buf.hline(4, 1, 32, '─', 'dust');
  buf.set(4, 33, '┤', 'dust');
  buf.text(4, 2, '─ SOFTMAX T=1.25 ', 'cyan');

  const compactRows: Array<{ key: 'normal' | 'review' | 'technical'; tag: string; t: AsciiTone }> = [
    { key: 'normal', tag: 'NORM', t: 'teal' },
    { key: 'review', tag: 'REV ', t: 'amber' },
    { key: 'technical', tag: 'TECH', t: 'rose' },
  ];
  compactRows.forEach((item, idx) => {
    const r = 5 + idx;
    const prob = prediction.probabilities[item.key] ?? 0;
    const isWin = prediction.predictedClass === item.key;
    buf.set(r, 2, isWin ? '◈' : '·', isWin ? 'glow' : 'dust');
    buf.text(r, 4, item.tag, isWin ? 'label' : 'dust');
    buf.bar(r, 9, 17, prob, item.t, 'dust');
    buf.text(r, 27, `${String(Math.round(prob * 100)).padStart(3, ' ')}%`, item.t);
  });

  buf.set(8, 0, '├', 'dust');
  buf.hline(8, 1, 32, '─', 'dust');
  buf.set(8, 33, '┤', 'dust');
  const drv = prediction.topContributors[0];
  if (drv) {
    buf.text(
      9,
      2,
      `+ ${FEATURE_SHORT[drv.feature].trim()} ${drv.marginContribution >= 0 ? '+' : ''}${drv.marginContribution.toFixed(2)}`,
      'violet',
    );
  }

  buf.text(11, 2, 'AI -> EXP -> OPS -> AUT -> AUD', 'cyan');
  const gate = resolveCompactGateLine(prediction);
  buf.centerText(13, gate.text, gate.tone);
  buf.centerText(rows - 1, ' H I T L · S C O P E ', 'label');
  return buf;
}

export const AsciiExplainableAiObservatory = memo(function AsciiExplainableAiObservatory() {
  const { locale } = useI18n();
  const isMobile = useIsMobileAsciiViewport();
  const reducedMotion = useEffectiveReducedMotion();
  const [presetId, setPresetId] = useState<ScenarioPresetId>('decline_cluster_review');
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (pinned || reducedMotion) return undefined;
    const timer = window.setInterval(() => {
      setPresetId((prev) => {
        const idx = PRESET_ORDER.indexOf(prev);
        return PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
      });
    }, 4500);
    return () => window.clearInterval(timer);
  }, [pinned, reducedMotion]);

  const counts = WINDOW_SCENARIO_PRESETS[presetId];
  const prediction = useMemo(() => evaluateWindow(counts), [counts]);
  const t = useAsciiTime(16, true);
  const frame = useAsciiFrame(2, true);

  const activeBuffer = useMemo(
    () =>
      isMobile
        ? buildObservatoryMobile(t, counts, prediction)
        : buildObservatoryDesktop(t, frame, counts, prediction),
    [isMobile, t, frame, counts, prediction],
  );

  return (
    <div className="ng-ascii-console p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <span className="font-mono-tabular text-[10px] font-bold tracking-[0.08em] text-[var(--ng-accent-text)]">
          NG-WINDOW-V1 · T=1.25 · 87.17% SYNTHETIC
        </span>
        <span className="rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-elevated)] px-2.5 py-0.5 font-mono-tabular text-[9.5px] font-semibold text-[var(--ng-text-muted)]">
          [ILLUSTRATIVE DEMO]
        </span>
      </div>

      <div
        className="mb-3 flex flex-wrap gap-1.5"
        role="group"
        aria-label={locale === 'vi' ? 'Chọn kịch bản minh họa' : 'Select illustrative scenario'}
      >
        {PRESET_ORDER.map((id) => {
          const active = id === presetId;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setPinned(true);
                setPresetId(id);
              }}
              className={`cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
                active ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
              }`}
            >
              {PRESET_LABELS[id][locale]}
            </button>
          );
        })}
      </div>

      <AsciiCanvas buffer={activeBuffer} size="xs" />
    </div>
  );
});
