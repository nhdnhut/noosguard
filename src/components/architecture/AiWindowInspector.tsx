import { useEffect, useMemo, useState } from 'react';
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
import { useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { AsciiWave } from '../ascii/AsciiIllustrations';
import { formatAsciiBar } from './AsciiArtPrimitives';

const FEATURE_LABELS_VI: Record<FeatureKey, string> = {
  logRequests: 'Log luu luong yeu cau',
  rejectionRatio: 'Ty le bi tu choi',
  gatewayErrorRatio: 'Ty le loi cong',
  deviceRepeatRatio: 'Ty le lap thiet bi',
  logCheckouts: 'Log so diem checkout',
};

const FEATURE_LABELS_EN: Record<FeatureKey, string> = {
  logRequests: 'Log Request Volume',
  rejectionRatio: 'Rejection Ratio',
  gatewayErrorRatio: 'Gateway Error Ratio',
  deviceRepeatRatio: 'Device Repeat Ratio',
  logCheckouts: 'Log Checkout Endpoints',
};

function fitCell(text: string, width: number, align: 'left' | 'right' = 'left'): string {
  const chars = Array.from(text);
  if (chars.length > width) {
    return `${chars.slice(0, Math.max(0, width - 1)).join('')}.`;
  }
  const pad = ' '.repeat(width - chars.length);
  return align === 'right' ? `${pad}${text}` : `${text}${pad}`;
}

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
        ? 'Khop lap thiet bi + cum tu choi'
        : 'Device repeat + decline cluster'
      : routedClass === 'technical'
        ? locale === 'vi'
          ? 'Khop xung loi 5xx cong PSP'
          : 'PSP gateway 5xx error spike'
        : locale === 'vi'
          ? 'Khop luu luong P-256 on dinh'
          : 'Healthy P-256 checkout stream';

  return {
    seq,
    txCode: `TX-${(4810 + seq * 17) % 9999}`,
    deviceTag: `dev#${String(devNum).padStart(2, '0')}`,
    checkoutTag: `chk#${String(chkNum).padStart(2, '0')}`,
    sigStatus: sigOk ? 'P-256 OK' : 'UNSIGNED',
    asciiSig: sigOk ? '[P256:OK ]' : '[UNSIGNED]',
    signalText,
    routedClass,
    scorePct: Math.round(probs[routedClass] * 1000) / 10,
  };
}

function makePipeSegment(
  len: number,
  phase: number,
  active: boolean,
  winner: boolean,
  offset = 0,
): string {
  const rail = winner ? '=' : '-';
  if (!active) return '.'.repeat(len);
  const chars = Array.from(rail.repeat(len));
  const pos = (phase + offset) % Math.max(1, len);
  chars[pos] = winner ? '@' : '*';
  return chars.join('');
}

const ORBIT_GLYPHS = ['.', ':', '+', '*', 'o', '#', '*'];

function makeOrbitEdge(phase: number, offset: number): string {
  return ORBIT_GLYPHS[(phase + offset) % ORBIT_GLYPHS.length];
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
  const [streamPhase, setStreamPhase] = useState(0);

  const prediction = useMemo(() => evaluateWindow(counts), [counts]);
  const featureNames = locale === 'vi' ? FEATURE_LABELS_VI : FEATURE_LABELS_EN;
  const isLight = adminTheme === 'light';
  const flowActive = isStreaming && !reduce && !prediction.isEmpty;

  useEffect(() => {
    if (!flowActive) return;
    const fast = window.setInterval(() => {
      setStreamPhase((prev) => (prev + 1) % 64);
    }, 180);
    const slow = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 1350);
    return () => {
      window.clearInterval(fast);
      window.clearInterval(slow);
    };
  }, [flowActive]);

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

  // Semantic dual-theme ANSI palette classes
  const toneBorder = 'text-[var(--ng-text-muted)]';
  const tonePrimary = 'text-[var(--ng-text-primary)]';
  const toneSky = isLight ? 'text-[#0284C7]' : 'text-[#38BDF8]';
  const toneEmerald = isLight ? 'text-emerald-700' : 'text-emerald-400';
  const toneAmber = isLight ? 'text-amber-700' : 'text-amber-300';
  const toneRose = isLight ? 'text-rose-700' : 'text-rose-400';

  const classTone = (cls: 'normal' | 'review' | 'technical' | null) => {
    if (cls === 'normal') return toneEmerald;
    if (cls === 'review') return toneSky;
    if (cls === 'technical') return toneRose;
    return toneBorder;
  };

  // Ratios for ingress cards
  const signedRatio = counts.requests > 0 ? counts.signedOrders / counts.requests : 0;
  const devRejRatio = counts.requests > 0 ? counts.rejected / counts.requests : 0;
  const errRatio = counts.requests > 0 ? counts.gatewayErrors / counts.requests : 0;

  const pNormal = prediction.isEmpty ? 0 : Math.round(prediction.probabilities.normal * 1000) / 10;
  const pReview = prediction.isEmpty ? 0 : Math.round(prediction.probabilities.review * 1000) / 10;
  const pTech = prediction.isEmpty ? 0 : Math.round(prediction.probabilities.technical * 1000) / 10;

  // Build 15 aligned horizontal rows for the Desktop Pure-ASCII Flow Diagram
  const L_TOP_PIPE = `${makePipeSegment(8, streamPhase, flowActive, counts.signedOrders > 0, 0)}-+  `;
  const L_MID_PIPE = `${makePipeSegment(9, streamPhase, flowActive, counts.requests > 0, 2)}>  `;
  const L_BOT_PIPE = `${makePipeSegment(8, streamPhase, flowActive, counts.gatewayErrors > 0, 4)}-+  `;

  const winN = prediction.predictedClass === 'normal';
  const winR = prediction.predictedClass === 'review';
  const winT = prediction.predictedClass === 'technical';

  const R_TOP_PIPE = `  +-${makePipeSegment(7, streamPhase, flowActive, winN, 1)}>`;
  const R_MID_PIPE = `  --${makePipeSegment(7, streamPhase, flowActive, winR, 3)}>`;
  const R_BOT_PIPE = `  +-${makePipeSegment(7, streamPhase, flowActive, winT, 5)}>`;

  const makeBox = (
    title: string,
    line2: string,
    ratio: number,
    pctLabel: string,
    isDouble: boolean,
  ): [string, string, string, string, string] => {
    const h = isDouble ? '=' : '-';
    const v = isDouble ? '#' : '|';
    const edge = `+${h.repeat(24)}+`;
    const r1 = `${v} ${fitCell(title, 22)} ${v}`;
    const r2 = `${v} ${fitCell(line2, 22)} ${v}`;
    const bar = `[${formatAsciiBar(ratio, 10)}] ${fitCell(pctLabel, 8, 'right')}`;
    const r3 = `${v} ${fitCell(bar, 22)} ${v}`;
    return [edge, r1, r2, r3, edge];
  };

  const bIn1 = makeBox(
    '* NoosID P-256',
    `${counts.signedOrders}/${counts.requests} signed`,
    signedRatio,
    `${Math.round(signedRatio * 100)}%`,
    false,
  );
  const bIn2 = makeBox(
    '* Device & Checkout',
    `${counts.distinctDevices} dev / ${counts.rejected} decl`,
    devRejRatio,
    `${Math.round(devRejRatio * 100)}%`,
    false,
  );
  const bIn3 = makeBox(
    '* PSP Gateway 5xx',
    `${counts.gatewayErrors} 5xx err`,
    errRatio,
    `${Math.round(errRatio * 100)}%`,
    false,
  );

  const bOut1 = makeBox(
    `${winN ? '@' : '.'} NORMAL`,
    winN ? '>> TOP MATCH CLASS' : 'baseline pattern',
    pNormal / 100,
    `${pNormal.toFixed(1)}%`,
    winN,
  );
  const bOut2 = makeBox(
    `${winR ? '@' : '.'} REVIEW`,
    winR ? '>> TOP MATCH CLASS' : 'velocity review',
    pReview / 100,
    `${pReview.toFixed(1)}%`,
    winR,
  );
  const bOut3 = makeBox(
    `${winT ? '@' : '.'} TECHNICAL`,
    winT ? '>> TOP MATCH CLASS' : 'upstream 5xx fault',
    pTech / 100,
    `${pTech.toFixed(1)}%`,
    winT,
  );

  const orbitRing = (rowIdx: number, innerText: string, border = false) => {
    const gL = makeOrbitEdge(streamPhase, rowIdx);
    const gR = makeOrbitEdge(streamPhase, rowIdx + 3);
    if (border) {
      return ` ${gL} +====================+ ${gR} `;
    }
    return ` ${gL} |${fitCell(innerText, 20)}| ${gR} `;
  };

  const coreLockText = prediction.isEmpty
    ? '   EMPTY WINDOW     '
    : prediction.isSmallSample
      ? ' LOCK < 5 SIGNED!   '
      : '   SOFTMAX T=1.25   ';

  const coreCenter: string[] = [
    '          . . .             ',
    '     . : + * # * + : .      ',
    orbitRing(2, '', true),
    orbitRing(3, ' :: MATCHING CORE ::'),
    orbitRing(4, '    ng-window-v1    '),
    orbitRing(5, `  ${fitCell(`${counts.requests} req | 5m win`, 17)} `),
    orbitRing(6, coreLockText),
    orbitRing(
      7,
      ` rep:${Math.round(prediction.features.deviceRepeatRatio * 100)}% rej:${Math.round(prediction.features.rejectionRatio * 100)}%`,
    ),
    orbitRing(8, ` err:${Math.round(prediction.features.gatewayErrorRatio * 100)}% chk:${counts.checkoutEndpoints}`),
    orbitRing(9, '', true),
    '     \' : + * # * + : \'      ',
    '          \' \' \'             ',
  ];

  // Center spans rows 2..13, rows 0, 1, 14 padded blanks (28 cols)
  const BLANK_CENTER = ' '.repeat(28);
  const BLANK_PIPE = ' '.repeat(12);

  const flowRows = Array.from({ length: 15 }, (_, r) => {
    const leftBox = r < 5 ? bIn1[r] : r < 10 ? bIn2[r - 5] : bIn3[r - 10];
    const leftTone = r < 5 ? toneSky : r < 10 ? toneAmber : toneRose;

    const rightBox = r < 5 ? bOut1[r] : r < 10 ? bOut2[r - 5] : bOut3[r - 10];
    const rightTone =
      r < 5
        ? winN
          ? toneEmerald
          : toneBorder
        : r < 10
          ? winR
            ? toneSky
            : toneBorder
          : winT
            ? toneRose
            : toneBorder;

    let leftPipe = BLANK_PIPE;
    if (r === 2) leftPipe = L_TOP_PIPE;
    else if (r === 3 || r === 4) leftPipe = '         |  ';
    else if (r === 5) leftPipe = '         +->';
    else if (r === 7) leftPipe = L_MID_PIPE;
    else if (r === 9) leftPipe = '         +->';
    else if (r === 10 || r === 11) leftPipe = '         |  ';
    else if (r === 12) leftPipe = L_BOT_PIPE;

    let rightPipe = BLANK_PIPE;
    if (r === 2) rightPipe = R_TOP_PIPE;
    else if (r === 3 || r === 4) rightPipe = '  |         ';
    else if (r === 5) rightPipe = '+--+        ';
    else if (r === 7) rightPipe = R_MID_PIPE;
    else if (r === 9) rightPipe = '+--+        ';
    else if (r === 10 || r === 11) rightPipe = '  |         ';
    else if (r === 12) rightPipe = R_BOT_PIPE;

    const center = r >= 1 && r <= 12 ? coreCenter[r - 1] : BLANK_CENTER;

    return { r, leftBox, leftTone, leftPipe, center, rightPipe, rightBox, rightTone };
  });

  const statusTag = prediction.predictedClass
    ? t.common.statuses[prediction.predictedClass].toUpperCase()
    : 'EMPTY';

  return (
    <CornerFrame className="p-4 sm:p-6 font-mono-tabular">
      {/* PURE ASCII TOP COMMAND BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[var(--ng-border-subtle)] pb-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`font-bold ${flowActive ? toneEmerald : toneAmber}`}>
            {flowActive ? '[* LIVE]' : '[|| PAUSED]'}
          </span>
          <span className={`font-semibold ${toneSky}`}>{inspector.modelVersionTag}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsStreaming((prev) => !prev)}
            disabled={reduce || prediction.isEmpty}
            className={`min-h-[36px] cursor-pointer border px-3 py-1 text-[11px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              flowActive
                ? 'border-[var(--ng-accent-border)] bg-[var(--ng-bg-tint)] text-[var(--ng-accent-text)] hover:bg-[var(--ng-bg-elevated)]'
                : 'border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] text-[var(--ng-text-primary)] hover:border-[var(--ng-accent)]'
            }`}
          >
            {flowActive
              ? locale === 'vi'
                ? '[ || TAM DUNG LUONG ]'
                : '[ || PAUSE STREAM ]'
              : locale === 'vi'
                ? '[ |> CHAY LUONG ]'
                : '[ |> RESUME STREAM ]'}
          </button>
          <span className="border border-dashed border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ng-text-muted)]">
            [DEMO :: {aiSection.illustrativeBadge}]
          </span>
        </div>
      </div>

      {/* PURE ASCII TERMINAL STAGE */}
      <div className="mt-4 overflow-hidden border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] p-3.5 sm:p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[var(--ng-border-subtle)] pb-2 text-[11px]">
          <span className={`font-bold ${tonePrimary}`}>
            +==[ {locale === 'vi' ? 'LUONG DOI KHOP ASCII' : 'ASCII CORRELATION ENGINE'} :: NG-WINDOW-V1 ]==+
          </span>
          <span className={toneSky}>
            rep:{Math.round(prediction.features.deviceRepeatRatio * 100)}% | rej:
            {Math.round(prediction.features.rejectionRatio * 100)}% | err:
            {Math.round(prediction.features.gatewayErrorRatio * 100)}%
          </span>
        </div>

        {/* DESKTOP / TABLET: 100% Pure 104-Col ASCII Flow Schematic */}
        <div className="ng-ascii-scroll hidden overflow-x-auto py-1 md:block">
          <pre
            className="ng-ascii-art mx-auto w-fit text-[10px] leading-[1.24] lg:text-[11px]"
            aria-label={
              locale === 'vi'
                ? 'So do ASCII luong doi khop giao dich va cua so truot ng-window-v1'
                : 'ASCII sliding-window transaction correlation schematic'
            }
          >
            {flowRows.map((row) => (
              <div key={row.r}>
                <span className={row.leftTone}>{row.leftBox}</span>
                <span className={flowActive ? toneSky : toneBorder}>{row.leftPipe}</span>
                <span
                  className={`font-bold ${
                    prediction.isSmallSample && row.r === 7 ? toneAmber : toneSky
                  }`}
                >
                  {row.center}
                </span>
                <span className={flowActive ? classTone(prediction.predictedClass) : toneBorder}>
                  {row.rightPipe}
                </span>
                <span className={row.rightTone}>{row.rightBox}</span>
              </div>
            ))}
          </pre>
        </div>

        {/* MOBILE (375px): Compact Vertical Pure-ASCII Schematic (Zero Overflow) */}
        <div className="overflow-x-auto md:hidden">
          <pre className="ng-ascii-art text-[9.5px] leading-[1.28] text-[var(--ng-text-secondary)]">
            <div>
              <span className={toneBorder}>+-------[ INGRESS TELEMETRY ]--------+</span>
            </div>
            <div>
              <span className={toneSky}>
                | P-256  : {fitCell(`${counts.signedOrders}/${counts.requests}`, 8)} [{formatAsciiBar(signedRatio, 8)}] |
              </span>
            </div>
            <div>
              <span className={toneAmber}>
                | DEV/CHK: {fitCell(`${counts.distinctDevices}d/${counts.rejected}r`, 8)} [{formatAsciiBar(devRejRatio, 8)}] |
              </span>
            </div>
            <div>
              <span className={toneRose}>
                | PSP_5XX: {fitCell(`${counts.gatewayErrors} err`, 8)} [{formatAsciiBar(errRatio, 8)}] |
              </span>
            </div>
            <div>
              <span className={toneSky}>
                {'         ||     '}
                {flowActive ? `[${ORBIT_GLYPHS[streamPhase % ORBIT_GLYPHS.length]}]` : '[.]'}
                {'     ||'}
              </span>
            </div>
            <div>
              <span className={toneSky}>{'+==[ MATCHING CORE : ng-window-v1 ]==+'}</span>
            </div>
            <div>
              <span className={tonePrimary}>
                | {fitCell(`${counts.requests} req · 5m · T=1.25`, 34)} |
              </span>
            </div>
            <div>
              <span className={toneSky}>
                {'         ||     '}
                {flowActive ? `[${ORBIT_GLYPHS[(streamPhase + 2) % ORBIT_GLYPHS.length]}]` : '[.]'}
                {'     ||'}
              </span>
            </div>
            <div>
              <span className={classTone(prediction.predictedClass)}>
                | WIN &gt;&gt; {fitCell(statusTag, 11)} [{formatAsciiBar(Math.max(pNormal, pReview, pTech) / 100, 8)}] {Math.max(pNormal, pReview, pTech).toFixed(1)}%
              </span>
            </div>
            <div>
              <span className={toneBorder}>+------------------------------------+</span>
            </div>
          </pre>
        </div>

        {/* REAL-TIME STATE-DRIVEN LIVING WAVEFORM */}
        <div className="mt-4 border-t border-dashed border-[var(--ng-border-subtle)] pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <span className="text-[var(--ng-text-muted)]">
              ~{' '}
              {locale === 'vi'
                ? 'SONG HARMONIC THOI GIAN THUC (PHAN UNG THANH TRUOT)'
                : 'REAL-TIME HARMONIC WAVEFORM (SLIDER-REACTIVE)'}
            </span>
            <span className={classTone(prediction.predictedClass)}>
              [{statusTag} · {Math.round(Math.max(pNormal, pReview, pTech))}%]
            </span>
          </div>
          <AsciiWave
            variant="signal"
            active={flowActive}
            signalState={prediction.predictedClass ?? 'normal'}
            intensity={Math.min(1, counts.requests / 60 + prediction.features.rejectionRatio * 0.5)}
            errorRate={prediction.features.gatewayErrorRatio}
          />
        </div>

        {/* PURE ASCII LIVE MATCHED TRANSACTION TABLE */}
        {matchedFeed.length > 0 && (
          <div className="mt-4 border-t border-dashed border-[var(--ng-border-subtle)] pt-3">
            <div className="ng-ascii-scroll hidden overflow-x-auto md:block">
              <pre className="ng-ascii-art text-[10.5px] leading-[1.35]">
                <div className={toneBorder}>
                  +---------+-----------------+------------+----------------------------------+------------------+
                </div>
                <div className={tonePrimary}>
                  | TX_ID   | DEVICE &lt;-&gt; CHK  | SIGNATURE  | MATCHED_CORRELATION_SIGNAL       | TRIAGE_ROUTE     |
                </div>
                <div className={toneBorder}>
                  +---------+-----------------+------------+----------------------------------+------------------+
                </div>
                {matchedFeed.map((ev, idx) => {
                  const rowColor =
                    idx === 0 ? classTone(ev.routedClass) : 'text-[var(--ng-text-secondary)]';
                  const prefix = idx === 0 ? '>' : '|';
                  return (
                    <div key={`${ev.txCode}-${ev.seq}`} className={rowColor}>
                      {prefix} {fitCell(ev.txCode, 7)} | {fitCell(`${ev.deviceTag}<->${ev.checkoutTag}`, 15)} |{' '}
                      {fitCell(ev.asciiSig, 10)} | {fitCell(ev.signalText, 32)} |{' '}
                      {fitCell(`${ev.routedClass.toUpperCase()} ${ev.scorePct}%`, 16)} |
                    </div>
                  );
                })}
                <div className={toneBorder}>
                  +---------+-----------------+------------+----------------------------------+------------------+
                </div>
              </pre>
            </div>

            {/* Mobile Compact ASCII Ledger (<= 40 cols safe for 375px) */}
            <div className="overflow-hidden md:hidden">
              <pre className="ng-ascii-art text-[9.5px] leading-[1.35]">
                <div className={toneBorder}>+--[ LIVE MATCH LEDGER ]---------------+</div>
                {matchedFeed.map((ev, idx) => (
                  <div
                    key={`${ev.txCode}-${ev.seq}`}
                    className={idx === 0 ? classTone(ev.routedClass) : 'text-[var(--ng-text-muted)]'}
                  >
                    {idx === 0 ? '>' : '|'} {ev.txCode} {ev.deviceTag.replace('dev#', 'd')}/
                    {ev.checkoutTag.replace('chk#', 'c')}{' '}
                    {ev.sigStatus === 'P-256 OK' ? '[OK]' : '[--]'} =&gt;{' '}
                    {fitCell(ev.routedClass.toUpperCase(), 6)} {ev.scorePct}%
                  </div>
                ))}
                <div className={toneBorder}>+--------------------------------------+</div>
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* PURE ASCII SCENARIO PRESETS */}
      <div className="mt-5">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--ng-text-muted)]">
          :: {inspector.presetsLabel} ::
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {inspector.presets.map((preset, idx) => {
            const selected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                aria-pressed={selected}
                className={`flex min-h-[44px] min-w-0 cursor-pointer flex-col items-start border p-3 text-left transition-colors ${
                  selected
                    ? 'border-[var(--ng-accent)] bg-[var(--ng-bg-tint)]'
                    : 'border-dashed border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] hover:border-[var(--ng-accent)]'
                }`}
              >
                <span
                  className={`text-[10.5px] font-bold ${
                    selected ? toneSky : 'text-[var(--ng-text-muted)]'
                  }`}
                >
                  {selected ? `[x] SCENARIO_0${idx + 1} :: ACTIVE` : `[ ] SCENARIO_0${idx + 1}`}
                </span>
                <span className="mt-1 text-xs font-bold text-[var(--ng-text-primary)]">
                  {preset.label}
                </span>
                <span className="mt-1 text-[11px] leading-snug text-[var(--ng-text-muted)]">
                  {preset.caption}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PURE ASCII INPUT CONTROLS & INFERENCE OUTPUT */}
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Left: Pure ASCII Interactive Sliders ([████░░░░░░] + [-] / [+]) */}
        <div className="min-w-0 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
          <h3 className="break-words border-b border-dashed border-[var(--ng-border-subtle)] pb-2 text-xs font-bold uppercase tracking-[0.04em] text-[var(--ng-text-primary)]">
            +--[ {inspector.controlsTitle} ]--+
          </h3>
          <div className="mt-4 space-y-3.5">
            {controlItems.map((item) => {
              const safeMax = Math.max(item.min, item.max);
              const pctRatio =
                safeMax === item.min ? 0 : (counts[item.key] - item.min) / (safeMax - item.min);
              const asciiBarMobile = formatAsciiBar(pctRatio, 12);
              const asciiBarDesktop = formatAsciiBar(pctRatio, 20);

              return (
                <div key={item.key} className="min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor={`ng-win-${item.key}`}
                      className="min-w-0 font-medium text-[var(--ng-text-secondary)]"
                    >
                      {item.label}
                    </label>
                    <span className={`shrink-0 font-bold ${toneSky}`}>
                      {String(counts[item.key]).padStart(3, ' ')}
                    </span>
                  </div>

                  <div className="mt-1.5 flex min-w-0 items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => updateField(item.key, Math.max(item.min, counts[item.key] - 1))}
                      disabled={counts[item.key] <= item.min}
                      aria-label={`Decrease ${item.label}`}
                      className="shrink-0 cursor-pointer border border-[var(--ng-border-strong)] bg-[var(--ng-bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ng-text-primary)] hover:border-[var(--ng-accent)] disabled:opacity-40"
                    >
                      [-]
                    </button>

                    <div className="relative min-w-0 flex-1 overflow-hidden border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] px-1.5 py-1 sm:px-2 focus-within:border-[var(--ng-accent)]">
                      <span
                        aria-hidden="true"
                        className={`block truncate text-center text-[10px] font-bold tracking-[0.02em] sm:hidden ${toneSky}`}
                      >
                        [{asciiBarMobile}]
                      </span>
                      <span
                        aria-hidden="true"
                        className={`hidden truncate text-center text-[11px] font-bold tracking-[0.04em] sm:block ${toneSky}`}
                      >
                        [{asciiBarDesktop}]
                      </span>
                      <input
                        id={`ng-win-${item.key}`}
                        type="range"
                        min={item.min}
                        max={safeMax}
                        value={counts[item.key]}
                        onChange={(e) => updateField(item.key, Number(e.target.value))}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => updateField(item.key, Math.min(safeMax, counts[item.key] + 1))}
                      disabled={counts[item.key] >= safeMax}
                      aria-label={`Increase ${item.label}`}
                      className="shrink-0 cursor-pointer border border-[var(--ng-border-strong)] bg-[var(--ng-bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ng-text-primary)] hover:border-[var(--ng-accent)] disabled:opacity-40"
                    >
                      [+]
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Pure ASCII Inference Output & Margin Contributions */}
        <div className="flex min-w-0 flex-col justify-between border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4 sm:p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[var(--ng-border-subtle)] pb-3">
              <h3 className="break-words text-xs font-bold uppercase tracking-[0.04em] text-[var(--ng-text-primary)]">
                +--[ {inspector.outputTitle} ]--+
              </h3>
              <span
                className={`border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] px-2.5 py-0.5 text-[11px] font-bold ${classTone(
                  prediction.predictedClass,
                )}`}
              >
                [STATUS :: {statusTag}]
              </span>
            </div>

            {prediction.isEmpty ? (
              <div className="mt-4 border border-dashed border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] p-3.5 text-xs text-[var(--ng-text-secondary)]">
                <span className={`font-bold ${toneAmber}`}>[! EMPTY_WINDOW]</span>{' '}
                {inspector.emptyWarning}
              </div>
            ) : (
              <>
                {prediction.isSmallSample && (
                  <div
                    className={`mt-4 border border-dashed p-3 text-xs ${
                      isLight
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-amber-400/60 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <span className="font-bold">[# LOCK :: SIGNED &lt; 5]</span>{' '}
                    {inspector.smallSampleLock}
                  </div>
                )}

                {/* Pure ASCII Softmax Histogram */}
                <div className="mt-4">
                  <p className="mb-2 text-xs font-bold text-[var(--ng-text-secondary)]">
                    &gt; {inspector.probabilitiesLabel}
                  </p>
                  <div className="ng-ascii-scroll overflow-x-auto border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3">
                    <pre className="ng-ascii-art text-[10.5px] leading-[1.45] sm:text-[11px]">
                      {(['normal', 'review', 'technical'] as const).map((cls) => {
                        const pct = Math.round(prediction.probabilities[cls] * 1000) / 10;
                        const isWinner = prediction.predictedClass === cls;
                        const clsTextTone =
                          cls === 'normal' ? toneEmerald : cls === 'review' ? toneSky : toneRose;
                        return (
                          <div key={cls} className={isWinner ? clsTextTone : 'text-[var(--ng-text-secondary)]'}>
                            {fitCell(t.common.statuses[cls], 14)} [{formatAsciiBar(pct / 100, 18)}]{' '}
                            {fitCell(`${pct.toFixed(1)}%`, 6, 'right')} {isWinner ? '<-- TOP' : ''}
                          </div>
                        );
                      })}
                    </pre>
                  </div>
                </div>

                {/* Pure ASCII Top Margin Contributors */}
                <div className="mt-4 border-t border-dashed border-[var(--ng-border-subtle)] pt-3.5">
                  <p className="mb-2 text-xs font-bold text-[var(--ng-text-secondary)]">
                    &gt; {inspector.topSignalsLabel}
                  </p>
                  <div className="ng-ascii-scroll overflow-x-auto border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3">
                    <pre className="ng-ascii-art text-[10.5px] leading-[1.4]">
                      {prediction.topContributors.slice(0, 3).map((item) => (
                        <div key={item.feature} className="text-[var(--ng-text-secondary)]">
                          |-- <span className={tonePrimary}>{fitCell(featureNames[item.feature], 22)}</span> :{' '}
                          <span className={toneSky}>
                            +{item.marginContribution.toFixed(2)} margin (val{' '}
                            {item.featureValue.toFixed(2)})
                          </span>
                        </div>
                      ))}
                    </pre>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Pure ASCII HITL 15-Min Policy Proposal Box */}
          <div className="mt-4 border-t border-dashed border-[var(--ng-border-subtle)] pt-4">
            <div
              className={`border p-3 text-xs ${
                prediction.canProposePolicy
                  ? 'border-[var(--ng-accent)] bg-[var(--ng-bg-tint)] text-[var(--ng-text-secondary)]'
                  : 'border-dashed border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] text-[var(--ng-text-secondary)]'
              }`}
            >
              <div className={`font-bold ${prediction.canProposePolicy ? toneSky : tonePrimary}`}>
                +==[ {inspector.policyActionTitle} ::{' '}
                {prediction.canProposePolicy ? 'ELIGIBLE' : 'LOCKED'} ]==+
              </div>
              <p className="mt-1.5 leading-relaxed">
                {prediction.canProposePolicy
                  ? inspector.policyActionEligible
                  : inspector.policyActionBlocked}
              </p>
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
