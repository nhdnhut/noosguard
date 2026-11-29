import { memo, useMemo } from 'react';
import { useAsciiTime } from './AsciiAnimationEngine';
import {
  type AsciiBuffer,
  AsciiCanvas,
  type AsciiTone,
  createAsciiBuffer,
  useIsMobileAsciiViewport,
} from './AsciiCanvas';

/* ============================================================================
   C. LIVING WAVEFORMS (SLOPE-AWARE HARMONIC WAVE + OSCILLOSCOPE SCOPE)
   ============================================================================ */

const SIGNAL_BADGE: Record<'normal' | 'review' | 'technical' | 'chaos', { text: string; tone: AsciiTone }> = {
  normal: { text: '[NORMAL]', tone: 'teal' },
  review: { text: '[REVIEW]', tone: 'amber' },
  technical: { text: '[TECH-5XX]', tone: 'rose' },
  chaos: { text: '[NOISE]', tone: 'violet' },
};

export const AsciiWave = memo(function AsciiWave({
  variant = 'ambient',
  signalState = 'normal',
  intensity = 0.5,
  errorRate = 0.05,
  caption,
  className = '',
  active = true,
}: {
  variant?: 'ambient' | 'heroHorizon' | 'signal' | 'compact';
  signalState?: 'normal' | 'review' | 'technical' | 'chaos';
  intensity?: number;
  errorRate?: number;
  caption?: string;
  className?: string;
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(18, active);

  const dims =
    variant === 'ambient'
      ? { rows: 6, cols: 76, compactRows: 5, compactCols: 34 }
      : variant === 'heroHorizon'
        ? { rows: 5, cols: 76, compactRows: 5, compactCols: 34 }
        : variant === 'compact'
          ? { rows: 2, cols: 22, compactRows: 2, compactCols: 22 }
          : { rows: 9, cols: 52, compactRows: 8, compactCols: 34 };

  const renderWaveBuffer = (cols: number, rows: number) => {
    const buf = createAsciiBuffer(rows, cols);

    if (variant === 'compact') {
      const pulseCol = Math.floor(t * 10) % (cols - 4);
      const tone: AsciiTone =
        signalState === 'technical'
          ? 'rose'
          : signalState === 'review'
            ? 'amber'
            : signalState === 'chaos'
              ? 'violet'
              : 'cyan';

      buf.set(0, 0, '◉', 'glow');
      buf.set(0, cols - 1, '◇', tone);
      for (let x = 2; x < cols - 2; x++) {
        const y = Math.sin(x * 0.55 - t * 4.2 + errorRate * 8);
        const ch = y > 0.45 ? '^' : y < -0.45 ? '_' : x % 2 === 0 ? '~' : '─';
        buf.set(0, x, ch, x === pulseCol + 2 ? 'glow' : tone);
        if (Math.sin(x * 0.4 + t * 2.5) > 0.78) {
          buf.set(1, x, '·', 'dust');
        }
      }
      return buf;
    }

    const isFramedSignal = variant === 'signal';
    const xStart = isFramedSignal ? 2 : 0;
    const xEnd = isFramedSignal ? cols - 3 : cols - 1;
    const yStart = isFramedSignal ? 1 : 0;
    const hasCaption = Boolean(caption && rows >= 5);
    const yEnd = isFramedSignal ? rows - 2 : hasCaption ? rows - 2 : rows - 1;
    const waveHeight = Math.max(3, yEnd - yStart + 1);
    const mid = yStart + (waveHeight - 1) / 2;

    if (isFramedSignal) {
      buf.roundBox(0, 0, cols, rows, 'dust');
      buf.text(0, 2, '─ SCOPE · 5m SLICE ', 'line');
      const badge = SIGNAL_BADGE[signalState];
      buf.text(0, cols - badge.text.length - 3, ` ${badge.text} `, badge.tone);
      for (let r = yStart + 1; r < yEnd; r += 2) {
        buf.set(r, 0, '├', 'dust');
        buf.set(r, cols - 1, '┤', 'dust');
      }
    }

    const speed =
      signalState === 'chaos'
        ? 4.6
        : signalState === 'technical'
          ? 3.8
          : signalState === 'review'
            ? 3.1
            : 2.1 + intensity * 1.4;
    const freq =
      signalState === 'chaos'
        ? 0.48
        : signalState === 'technical'
          ? 0.36 + errorRate * 0.3
          : signalState === 'review'
            ? 0.32
            : 0.22 + intensity * 0.08;
    const amp = Math.max(0.8, (waveHeight - 1) * (0.36 + Math.min(0.14, intensity * 0.14)));

    const primaryTone: AsciiTone =
      signalState === 'technical'
        ? 'rose'
        : signalState === 'review'
          ? 'amber'
          : signalState === 'normal' && isFramedSignal
            ? 'teal'
            : 'cyan';

    // Secondary harmonic underlay
    for (let x = xStart; x <= xEnd; x++) {
      const y2 =
        mid +
        Math.cos(x * (freq * 0.75) + t * (speed * 0.7)) * (amp * 0.65) +
        (signalState === 'chaos' ? Math.sin(x * 1.9 - t * 7) * 0.7 : 0);
      const r2 = Math.max(yStart, Math.min(yEnd, Math.round(y2)));
      const ch2 = x % 4 === 0 ? ':' : x % 2 === 0 ? '·' : ';';
      buf.set(r2, x, ch2, 'violet');
    }

    // Primary slope-aware waveform + soft vertical area shading inside signal scope
    let prevR = mid;
    const roundMid = Math.round(mid);
    for (let x = xStart; x <= xEnd; x++) {
      let val: number;
      if (signalState === 'technical') {
        const s = Math.sin(x * freq - t * speed);
        val = s > 0.32 ? -amp : s < -0.32 ? amp : 0;
      } else if (signalState === 'chaos') {
        val =
          Math.sin(x * freq - t * speed) * (amp * 0.75) +
          Math.sin(x * 1.15 + t * 6.3) * (amp * 0.55);
      } else {
        val =
          Math.sin(x * freq - t * speed) * amp +
          Math.sin(x * (freq * 1.8) - t * (speed * 1.25)) * (amp * 0.25);
      }

      const r = Math.max(yStart, Math.min(yEnd, Math.round(mid + val)));

      if (isFramedSignal && Math.abs(r - roundMid) > 1) {
        const step = r < roundMid ? 1 : -1;
        for (let fr = r + step; fr !== roundMid; fr += step) {
          buf.set(fr, x, Math.abs(fr - r) === 1 ? ':' : '·', Math.abs(fr - r) === 1 ? 'violet' : 'dust');
        }
      }

      const slope = r - prevR;
      prevR = r;

      let ch = '_';
      if (signalState === 'chaos' && Math.abs(Math.sin(x * 2.1 + t * 5)) > 0.88) {
        ch = x % 2 === 0 ? '!' : '#';
      } else if (slope < 0) {
        ch = '/';
      } else if (slope > 0) {
        ch = '\\';
      } else if (r <= yStart) {
        ch = signalState === 'review' ? '^' : '─';
      } else if (r >= yEnd) {
        ch = '_';
      } else {
        ch = '~';
      }

      const isSpark = (x + Math.floor(t * 14)) % 19 === 0;
      buf.set(r, x, isSpark ? '◈' : ch, isSpark ? 'glow' : primaryTone);
    }

    if (hasCaption && caption) {
      buf.centerText(rows - 1, isFramedSignal ? ` ${caption} ` : caption, 'label');
    }
    return buf;
  };

  const targetCols = variant === 'compact' ? dims.cols : isMobile ? dims.compactCols : dims.cols;
  const targetRows = variant === 'compact' ? dims.rows : isMobile ? dims.compactRows : dims.rows;
  const targetSize = variant === 'compact' || isMobile ? 'xs' : 'sm';

  const activeBuffer = useMemo(
    () => renderWaveBuffer(targetCols, targetRows),
    [t, targetCols, targetRows, variant, signalState, intensity, errorRate, caption],
  );

  return <AsciiCanvas buffer={activeBuffer} size={targetSize} className={className} />;
});

/* ============================================================================
   D. POLAR RADAR / SCANNING VISUALIZATION (DUAL-RING SCOPE + SECTOR TELEMETRY)
   ============================================================================ */

const RADAR_TARGET_OFFSETS = [
  { dr: -3, dc: 5, ang: Math.atan2(-3, 5), alert: false },
  { dr: -1, dc: -6, ang: Math.atan2(-1, -6), alert: false },
  { dr: 2, dc: 7, ang: Math.atan2(2, 7), alert: true },
  { dr: 3, dc: -4, ang: Math.atan2(3, -4), alert: false },
];

function drawRadarScope(
  buf: AsciiBuffer,
  cx: number,
  cy: number,
  t: number,
  alertMode: boolean,
) {
  const sweep = (t * 1.75) % (Math.PI * 2);

  buf.set(cy - 5, cx, 'N', 'label');
  buf.set(cy + 5, cx, 'S', 'label');
  buf.set(cy, cx - 12, 'W', 'label');
  buf.set(cy, cx + 12, 'E', 'label');

  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -10; dx <= 10; dx++) {
      const dist = Math.sqrt((dx * 0.52) ** 2 + dy ** 2);
      const r = cy + dy;
      const c = cx + dx;
      if (dx === 0 && dy === 0) continue;

      if (Math.abs(dist - 4.2) < 0.3) {
        buf.set(r, c, Math.abs(dy) === 4 ? '·' : '.', 'dust');
      } else if (Math.abs(dist - 2.2) < 0.25) {
        buf.set(r, c, '·', 'dust');
      } else if (dx === 0) {
        buf.set(r, c, '│', 'dust');
      } else if (dy === 0 && Math.abs(dx) < 10) {
        buf.set(r, c, '─', 'dust');
      }

      if (dist <= 4.35 && dist > 0.6) {
        const ang = Math.atan2(dy, dx * 0.52);
        const diff = ((sweep - ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (diff < 0.28) {
          const slopeCh =
            Math.abs(dx) < 2
              ? '│'
              : Math.abs(dy) < 1
                ? '─'
                : dx * dy > 0
                  ? '\\'
                  : '/';
          buf.set(r, c, slopeCh, 'cyan');
        } else if (diff < 0.85 && Math.abs(dist - 2.6) > 0.28) {
          buf.set(r, c, diff < 0.5 ? ':' : '.', 'violet');
        }
      }
    }
  }

  buf.set(cy, cx, '◉', 'glow');

  RADAR_TARGET_OFFSETS.forEach((tgt) => {
    const diff = ((sweep - tgt.ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const hotTone: AsciiTone = tgt.alert && alertMode ? 'rose' : tgt.alert ? 'amber' : 'teal';
    const r = cy + tgt.dr;
    const c = cx + tgt.dc;
    if (diff < 0.45) {
      buf.set(r, c, '◈', 'glow');
    } else if (diff < 1.35) {
      buf.set(r, c, '●', hotTone);
    } else if (diff < 2.6) {
      buf.set(r, c, '*', hotTone);
    } else {
      buf.set(r, c, '+', 'dust');
    }
  });

  return sweep;
}

function buildRadarDesktop(t: number, caption: string, alertMode: boolean): AsciiBuffer {
  const rows = 13;
  const cols = 56;
  const buf = createAsciiBuffer(rows, cols);

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.vline(33, 1, rows - 2, '│', 'dust');
  buf.set(0, 33, '┬', 'dust');
  buf.set(rows - 1, 33, '┴', 'dust');
  buf.text(0, 2, '─ RADAR SECTOR ', alertMode ? 'amber' : 'cyan');
  buf.text(0, 35, '─ BOUNDARY HUD ', 'line');

  const sweep = drawRadarScope(buf, 17, 6, t, alertMode);
  const sweepRatio = sweep / (Math.PI * 2);
  const deg = String(Math.round(sweepRatio * 360)).padStart(3, '0');

  buf.text(2, 35, 'AZIMUTH : ', 'dust');
  buf.text(2, 45, `${deg}° SWEEP`, alertMode ? 'amber' : 'cyan');
  buf.text(3, 35, 'KEY_LOC : ', 'dust');
  buf.text(3, 45, 'ISOLATED', 'teal');
  buf.text(4, 35, 'PII_LEAK: ', 'dust');
  buf.text(4, 45, '0.00% URL', 'teal');
  buf.text(5, 35, 'TARGETS : ', 'dust');
  buf.text(5, 45, alertMode ? '04 WARN' : '04 LOCK', alertMode ? 'amber' : 'label');
  buf.text(6, 35, 'PSP_CORE: ', 'dust');
  buf.text(6, 45, 'UNTOUCHED', 'glow');

  buf.hline(7, 35, 53, '─', 'dust');
  buf.text(8, 35, 'SCAN    :', 'dust');
  buf.bar(8, 45, 9, sweepRatio, alertMode ? 'amber' : 'cyan', 'dust');
  buf.text(10, 35, 'ZERO-REPLACE BOUNDARY', 'dust');

  buf.centerText(rows - 1, ` ${caption} `, 'label');
  return buf;
}

function buildRadarMobile(t: number, caption: string, alertMode: boolean): AsciiBuffer {
  const rows = 13;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  drawRadarScope(buf, 17, 5, t, alertMode);
  buf.centerText(rows - 1, caption, 'label');
  return buf;
}

export const AsciiRadar = memo(function AsciiRadar({
  caption = 'S C A N N I N G   S E C T O R',
  alertMode = false,
  size = 'sm',
  active = true,
}: {
  caption?: string;
  alertMode?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(16, active);

  const activeBuffer = useMemo(
    () => (isMobile ? buildRadarMobile(t, caption, alertMode) : buildRadarDesktop(t, caption, alertMode)),
    [isMobile, t, caption, alertMode],
  );

  return <AsciiCanvas buffer={activeBuffer} size={isMobile ? 'xs' : size} />;
});

/* ============================================================================
   E. ARCHITECTURAL PROCESS VISUALIZATION (SYMMETRIC 60x14 PIPELINE SCHEMATIC)
   ============================================================================ */

const PLATFORM_NODE_META: Record<
  'platform' | 'c4' | 'stages',
  [string, string, string, string]
> = {
  platform: ['NOOSID ', 'NOOSAI ', 'RESTAPI', 'SHIELD '],
  c4: ['EDGEAPI', 'NG-CORE', 'FRD-OPS', 'PSP/BNK'],
  stages: ['ENROLL ', 'WINDOW ', 'PROTECT', 'HITL/OP'],
};

function resolvePhaseTone(nodeIdx: number, currentIdx: number): AsciiTone {
  if (nodeIdx === currentIdx) return 'glow';
  if (nodeIdx < currentIdx) return 'teal';
  return 'line';
}

function buildProcessDesktop(
  t: number,
  mode: 'platform' | 'c4' | 'stages' | 'inquiry',
  activeStage: number,
  status: 'active' | 'ok' | 'warning' | 'error',
  caption?: string,
): AsciiBuffer {
  const rows = 14;
  const cols = 60;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 7);

  const statusTone: AsciiTone =
    status === 'error'
      ? 'rose'
      : status === 'warning'
        ? 'amber'
        : status === 'ok'
          ? 'teal'
          : 'cyan';

  const currentIdx = Math.max(0, Math.min(3, activeStage));
  const isInquiry = mode === 'inquiry';
  const labels = isInquiry
    ? ['IDENTITY', 'MODULES ', 'CONTEXT ', status === 'ok' ? 'RECEIPT ' : 'WAIT/CHK']
    : PLATFORM_NODE_META[mode];

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.text(
    0,
    2,
    isInquiry ? '─ INGRESS: CLIENT FORM ' : '─ INGRESS: CLIENT/SDK ',
    'cyan',
  );
  buf.text(0, 31, isInquiry ? '[ LIVE ZOD ]' : '[ SYNC · 20Hz ]', statusTone);
  buf.text(0, 48, isInquiry ? '─ OUTPUT ─' : '─ EGRESS ─', 'teal');

  const n0Tone = status === 'error' ? 'rose' : resolvePhaseTone(0, currentIdx);
  const n1Tone = status === 'error' ? 'rose' : resolvePhaseTone(1, currentIdx);
  const n2Tone = resolvePhaseTone(2, currentIdx);
  const n3Tone = isInquiry && status === 'ok' ? 'teal' : resolvePhaseTone(3, currentIdx);

  // Upper 3-column symmetric tier: Node 01 -> Central Core -> Node 04
  buf.roundBox(2, 3, 14, 3, n0Tone);
  buf.text(3, 5, `01 ${labels[0].trim()}`, n0Tone);

  const leftBeam = 17 + (pulse % 3);
  buf.hline(3, 17, 19, '═', statusTone);
  buf.set(3, leftBeam, '●', 'glow');
  buf.set(3, 20, '>', 'cyan');

  buf.doubleBox(1, 21, 18, 4, statusTone);
  buf.text(2, 23, isInquiry ? '◈  ZOD SCHEMA  ◈' : '◈ ORCHESTRATOR ◈', 'glow');
  buf.bar(
    3,
    23,
    14,
    isInquiry ? Math.min(1, (currentIdx + 1) / 4) : 0.45 + 0.5 * ((pulse % 6) / 5),
    statusTone,
    'dust',
  );

  const rightBeam = 39 + (pulse % 3);
  buf.hline(3, 39, 41, '═', n3Tone);
  buf.set(3, rightBeam, '●', 'teal');
  buf.set(3, 42, '>', n3Tone);

  buf.roundBox(2, 43, 14, 3, n3Tone);
  buf.text(3, 45, `04 ${labels[3].trim()}`, n3Tone);

  // Dual vertical interconnect bus
  buf.vline(26, 5, 6, '║', statusTone);
  buf.set(7, 26, '▼', 'glow');
  buf.vline(33, 6, 7, '║', 'teal');
  buf.set(5, 33, '▲', 'teal');

  // Lower split architectural deck: Node 02 + Node 03
  buf.roundBox(8, 3, 54, 4, 'line');
  buf.vline(30, 9, 10, '│', 'dust');
  buf.set(8, 30, '┬', 'dust');
  buf.set(11, 30, '┴', 'dust');

  const n1Ratio = currentIdx >= 1 ? 0.85 : 0.35 + 0.25 * Math.sin(t * 2);
  buf.text(9, 5, `02 ${labels[1].trim()}`, n1Tone);
  buf.set(9, 27, currentIdx === 1 ? '◈' : '◇', n1Tone);
  buf.bar(10, 5, 23, n1Ratio, n1Tone === 'line' ? 'cyan' : n1Tone, 'dust');

  const n2Ratio = currentIdx >= 2 ? 0.9 : 0.4 + 0.25 * Math.cos(t * 2.1);
  buf.text(9, 32, `03 ${labels[2].trim()}`, n2Tone);
  buf.set(9, 54, currentIdx === 2 ? '◈' : '◇', n2Tone);
  buf.bar(10, 32, 23, n2Ratio, n2Tone === 'line' ? 'violet' : n2Tone, 'dust');

  const footerText =
    caption ??
    (isInquiry
      ? status === 'error'
        ? 'VALIDATION REQUIRED · REVIEW HIGHLIGHTED'
        : status === 'ok'
          ? 'CLIENT SUMMARY GENERATED [DEMO]'
          : `STEP 0${currentIdx + 1} · LIVE CONTEXT MAPPING`
      : 'P R O C E S S   ·   S T R E A M   A C T I V E');
  buf.centerText(rows - 1, ` ${footerText} `, isInquiry ? statusTone : 'label');
  return buf;
}

function buildProcessMobile(
  t: number,
  mode: 'platform' | 'c4' | 'stages' | 'inquiry',
  activeStage: number,
  status: 'active' | 'ok' | 'warning' | 'error',
  caption?: string,
): AsciiBuffer {
  const rows = 13;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 6);
  const statusTone: AsciiTone =
    status === 'error' ? 'rose' : status === 'ok' ? 'teal' : 'cyan';
  const currentIdx = Math.max(0, Math.min(3, activeStage));
  const isInquiry = mode === 'inquiry';
  const labels = isInquiry
    ? ['FIELD  ', 'SCOPE  ', 'SCHEMA ', status === 'ok' ? 'DEMO   ' : 'WAIT   ']
    : PLATFORM_NODE_META[mode];

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.roundBox(1, 2, 11, 3, resolvePhaseTone(0, currentIdx));
  buf.text(2, 4, labels[0].trim().slice(0, 7), resolvePhaseTone(0, currentIdx));

  buf.hline(2, 13, 19, '═', statusTone);
  buf.set(2, 13 + (pulse % 7), '●', 'glow');
  buf.set(2, 20, '>', 'teal');

  buf.roundBox(1, 21, 11, 3, resolvePhaseTone(3, currentIdx));
  buf.text(2, 23, labels[3].trim().slice(0, 7), resolvePhaseTone(3, currentIdx));

  buf.set(4, 17, '▼', 'glow');
  buf.doubleBox(5, 4, 26, 3, statusTone);
  buf.text(6, 7, isInquiry ? '◈  ZOD SCHEMA  ◈' : '◈ ORCHESTRATOR ◈', 'glow');
  buf.set(8, 17, '▼', 'cyan');

  buf.roundBox(9, 2, 14, 3, resolvePhaseTone(1, currentIdx));
  buf.text(10, 4, `02 ${labels[1].trim().slice(0, 7)}`, resolvePhaseTone(1, currentIdx));
  buf.roundBox(9, 18, 14, 3, resolvePhaseTone(2, currentIdx));
  buf.text(10, 20, `03 ${labels[2].trim().slice(0, 7)}`, resolvePhaseTone(2, currentIdx));

  const footerText =
    caption ??
    (isInquiry
      ? status === 'ok'
        ? 'DEMO RECEIPT READY'
        : `STEP 0${currentIdx + 1} · CONTEXT SYNC`
      : 'T R U S T · S T R E A M');
  buf.centerText(rows - 1, ` ${footerText} `, isInquiry ? statusTone : 'label');
  return buf;
}

export const AsciiProcessFlow = memo(function AsciiProcessFlow({
  mode = 'platform',
  activeStage = 0,
  status = 'active',
  caption,
  size = 'sm',
  active = true,
}: {
  mode?: 'platform' | 'c4' | 'stages' | 'inquiry';
  activeStage?: number;
  status?: 'active' | 'ok' | 'warning' | 'error';
  caption?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(14, active);

  const activeBuffer = useMemo(
    () =>
      isMobile
        ? buildProcessMobile(t, mode, activeStage, status, caption)
        : buildProcessDesktop(t, mode, activeStage, status, caption),
    [isMobile, t, mode, activeStage, status, caption],
  );

  return <AsciiCanvas buffer={activeBuffer} size={isMobile ? 'xs' : size} />;
});

/* ============================================================================
   F. AMBIENT PARTICLE CONSTELLATION & COMPACT LIVE INDICATORS
   ============================================================================ */

export type AsciiMicroKind =
  | 'p256'
  | 'window'
  | 'zero-replace'
  | 'stage'
  | 'product'
  | 'sector'
  | 'shield'
  | 'brain'
  | 'earth'
  | 'pulse'
  | 'normal'
  | 'review'
  | 'technical'
  | 'roadmap'
  | 'active';

function buildMicroBuffer(t: number, kind: AsciiMicroKind): AsciiBuffer {
  const cols = 24;
  const rows = 2;
  const buf = createAsciiBuffer(rows, cols);
  const phase = Math.floor(t * 6);
  const sweepCol = phase % 8;

  switch (kind) {
    case 'p256': {
      const hexChars = '0123456789ABCDEF';
      const nib = (off: number) => hexChars[(phase + off * 5) % 16];
      const key = `${nib(1)}${nib(2)}${nib(3)}${nib(4)}:${nib(5)}${nib(6)}${nib(7)}${nib(8)}`;
      buf.set(0, 0, '◈', 'glow');
      buf.text(0, 2, key, 'cyan');
      buf.text(0, 12, '══●═╡LOCK╞', 'teal');
      buf.text(1, 2, 'ECDSA · EXTRACT=0', 'dust');
      break;
    }
    case 'window': {
      const ramp = ['·', ':', '╌', '━', '━', '╌', ':', '·'];
      buf.set(0, 0, '│', 'line');
      for (let i = 0; i < 8; i++) {
        buf.set(0, 1 + i, ramp[(i + phase) % ramp.length], i === sweepCol ? 'glow' : 'cyan');
      }
      buf.set(0, 9, '│', 'line');
      buf.text(0, 11, '◄─5m─►', 'violet');
      buf.text(1, 1, '________', 'dust');
      buf.set(1, 1 + sweepCol, '▲', 'cyan');
      buf.text(1, 11, 'SLICE', 'dust');
      break;
    }
    case 'zero-replace': {
      const bridge = Array.from({ length: 5 }, (_, i) => (i === phase % 5 ? '●' : '═')).join('');
      buf.text(0, 0, 'APP ', 'cyan');
      buf.text(0, 4, `${bridge}╣◈╠${bridge}▶`, 'teal');
      buf.text(0, 20, ' PSP', 'cyan');
      buf.text(1, 4, 'PASS · NO REPLACE', 'dust');
      break;
    }
    case 'stage': {
      const activeIdx = phase % 5;
      let col = 0;
      for (let i = 0; i < 5; i++) {
        const ch = i < activeIdx ? '■' : i === activeIdx ? '▣' : '□';
        const tone: AsciiTone = i === activeIdx ? 'glow' : i < activeIdx ? 'teal' : 'dust';
        buf.text(0, col, `[${ch}]`, tone);
        col += 3;
      }
      buf.text(0, 16, '──▶ OK', 'teal');
      buf.text(1, 0, 'STEP  SYNC  READY', 'dust');
      break;
    }
    case 'product': {
      const glyph = ['◈', '◇', '◉', '◇'][phase % 4];
      buf.text(0, 0, `╭${glyph}╮ `, 'glow');
      buf.bar(0, 4, 8, 0.5 + 0.4 * Math.sin(t * 2.2), 'cyan', 'dust');
      buf.text(0, 13, ' ● SYNC', 'teal');
      buf.text(1, 0, 'MODULE · BOUNDARY', 'dust');
      break;
    }
    case 'sector': {
      const targets = ['BNK', 'ECM', 'PLT'];
      const active = targets[phase % 3];
      buf.text(0, 0, '◈─┬─▶', 'cyan');
      buf.text(0, 5, `[${active} · LINKED]`, 'teal');
      buf.text(1, 2, '└── SECTOR_ROUTER', 'dust');
      break;
    }
    case 'shield': {
      const scanIdx = phase % 6;
      buf.text(0, 0, '╭▲╮', 'glow');
      buf.text(0, 4, '[', 'line');
      for (let i = 0; i < 6; i++) {
        buf.set(0, 5 + i, i === scanIdx ? '●' : i < 5 ? '━' : '·', i === scanIdx ? 'glow' : 'cyan');
      }
      buf.text(0, 11, '] SRI:LOCK', 'teal');
      buf.text(1, 0, '╰▼╯', 'cyan');
      buf.text(1, 4, 'AEGIS · DOM GUARD', 'dust');
      break;
    }
    case 'brain': {
      const hop = phase % 5;
      buf.text(0, 0, '╭─┼─╮', 'violet');
      buf.text(0, 6, '═════▶', 'line');
      buf.set(0, 6 + hop, '◈', 'glow');
      buf.text(0, 13, 'T=1.25 AI', 'cyan');
      buf.text(1, 0, '╰─┴─╯', 'line');
      buf.text(1, 6, '3-CLASS CORTEX', 'dust');
      break;
    }
    case 'earth': {
      const continents = ['·#·', '*#·', '·+*', '+·#'][phase % 4];
      const hop = phase % 5;
      buf.set(0, 0, '╭', 'cyan');
      buf.text(0, 1, continents, 'teal');
      buf.set(0, 4, '╮', 'cyan');
      buf.text(0, 6, '═════▶', 'line');
      buf.set(0, 6 + hop, '●', 'glow');
      buf.text(0, 13, 'MESH:SYNC', 'teal');
      buf.text(1, 0, '╰───╯', 'line');
      buf.text(1, 6, 'GLOBAL · TRUST', 'dust');
      break;
    }
    case 'pulse': {
      const sweep = phase % 5;
      buf.text(0, 0, '╭─◉─╮', 'glow');
      buf.text(0, 6, '◄════►', 'amber');
      buf.set(0, 7 + (sweep % 4), '◈', 'glow');
      buf.text(0, 13, 'BIN:GUARD', 'amber');
      buf.text(1, 0, '╰───╯', 'line');
      buf.text(1, 6, 'VELOCITY · EDGE', 'dust');
      break;
    }
    case 'review': {
      buf.set(0, 0, '◎', 'amber');
      buf.text(0, 2, '◄─[', 'line');
      buf.bar(0, 5, 5, 0.45 + 0.4 * Math.sin(t * 2.4), 'amber', 'dust');
      buf.text(0, 10, ']─► ', 'line');
      buf.text(0, 14, 'HITL', 'amber');
      buf.text(1, 2, 'QUORUM · SIGN >=5', 'dust');
      break;
    }
    case 'technical': {
      buf.set(0, 0, '!', 'rose');
      buf.text(0, 2, '[', 'line');
      for (let i = 0; i < 8; i++) {
        buf.set(0, 3 + i, (i + phase) % 2 === 0 ? '×' : '·', (i + phase) % 2 === 0 ? 'rose' : 'dust');
      }
      buf.text(0, 11, '] 5XX:OPS', 'rose');
      buf.text(1, 2, 'GATEWAY FAULT ISO', 'dust');
      break;
    }
    case 'roadmap': {
      buf.set(0, 0, '◇', 'violet');
      buf.text(0, 2, '···[', 'dust');
      buf.bar(0, 6, 6, 0.42 + 0.25 * Math.cos(t * 1.5), 'violet', 'dust');
      buf.text(0, 12, ']··· SPEC', 'violet');
      buf.text(1, 2, 'TARGET ARCHITECTURE', 'dust');
      break;
    }
    case 'normal':
    case 'active':
    default: {
      buf.set(0, 0, '✓', 'teal');
      buf.text(0, 2, '[', 'line');
      buf.bar(0, 3, 8, 0.72 + 0.22 * Math.sin(t * 2), 'teal', 'dust');
      buf.text(0, 11, '] CRC:OK', 'teal');
      buf.text(1, 2, 'HEALTHY · VERIFIED', 'dust');
      break;
    }
  }
  return buf;
}

export const AsciiLiveIndicator = memo(function AsciiLiveIndicator({
  status = 'active',
  kind,
  label,
  inline = false,
  active = true,
}: {
  status?: 'active' | 'normal' | 'review' | 'technical' | 'roadmap';
  kind?: AsciiMicroKind;
  label?: string;
  inline?: boolean;
  active?: boolean;
}) {
  const resolvedKind: AsciiMicroKind = kind ?? status;
  const t = useAsciiTime(10, active);
  const buffer = useMemo(() => buildMicroBuffer(t, resolvedKind), [t, resolvedKind]);

  if (inline) {
    return (
      <div aria-hidden="true" className="inline-flex shrink-0 items-center">
        <AsciiCanvas buffer={buffer} size="xs" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mt-3 flex min-w-0 items-center justify-between gap-3 pt-2.5 border-t border-dashed border-[var(--ng-border-subtle)]/70"
    >
      <AsciiCanvas buffer={buffer} size="xs" className="shrink-0" />
      {label && (
        <span className="truncate font-mono-tabular text-[10px] font-semibold tracking-[0.06em] text-[var(--ng-text-muted)]">
          {label}
        </span>
      )}
    </div>
  );
});

/* ============================================================================
   G. NEURAL SOFTMAX 5x3 PROJECTION MATRIX (NOOSAI EXPLAINABILITY SCHEMATIC)
   ============================================================================ */

const FEATURE_NODES = ['logReq  ', 'rejRatio', 'gw5xxRat', 'devRepRt', 'logChk  '];

function buildNeuralSoftmaxDesktop(t: number, caption: string): AsciiBuffer {
  const rows = 13;
  const cols = 58;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 6);
  const activeFeature = pulse % 5;

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.text(0, 2, '─ 5-FEATURE INPUTS ', 'cyan');
  buf.text(0, 23, '[ T=1.25 ]', 'violet');
  buf.text(0, 38, '─ 3-CLASS SOFTMAX ', 'teal');

  // Left: 5 Normalized features with compact density ticks & fan-in conduits
  FEATURE_NODES.forEach((feat, idx) => {
    const r = 2 + idx * 2;
    const isLit = idx === activeFeature || (idx === 3 && activeFeature % 2 === 1);
    const val = 0.25 + 0.65 * Math.abs(Math.sin(t * 1.1 + idx * 1.3));
    buf.text(r, 2, feat, isLit ? 'label' : 'dust');
    buf.bar(r, 11, 4, val, isLit ? 'cyan' : 'violet', 'dust');
    const conduitTone: AsciiTone = isLit ? 'glow' : 'line';
    const slopeGlyph = r < 6 ? '\\' : r > 6 ? '/' : '─';
    buf.set(r, 16, '─', conduitTone);
    buf.set(r, 18, isLit ? '●' : slopeGlyph, isLit ? 'cyan' : 'dust');
    buf.set(r, 20, slopeGlyph, conduitTone);
  });

  // Central T=1.25 calibration core
  buf.doubleBox(4, 22, 12, 5, 'cyan');
  buf.text(5, 24, '◈ SOFTMAX', 'glow');
  buf.text(6, 24, ' T = 1.25', 'violet');
  buf.bar(7, 24, 8, 0.55 + 0.35 * Math.sin(t * 1.8), 'cyan', 'dust');

  // Synaptic projection outputs (cols 34..37 -> 38..55)
  const wNorm = 0.14 + 0.12 * Math.sin(t * 0.9);
  const wRev = 0.68 + 0.14 * Math.cos(t * 0.9);
  const wTech = Math.max(0.04, 1 - wNorm - wRev);

  const classes: Array<{ row: number; label: string; prob: number; tone: AsciiTone }> = [
    { row: 2, label: 'NORMAL', prob: wNorm, tone: 'teal' },
    { row: 5, label: 'REVIEW', prob: wRev, tone: 'amber' },
    { row: 8, label: 'TECH  ', prob: wTech, tone: 'rose' },
  ];

  classes.forEach((cls, idx) => {
    const isWinner = idx === 1;
    buf.hline(cls.row + 1, 34, 36, isWinner ? '═' : '─', isWinner ? 'glow' : 'line');
    buf.set(cls.row + 1, 37, '>', cls.tone);
    buf.text(cls.row, 39, cls.label, isWinner ? 'glow' : 'label');
    buf.text(
      cls.row,
      49,
      `${String(Math.round(cls.prob * 100)).padStart(3, ' ')}%`,
      cls.tone,
    );
    buf.bar(cls.row + 1, 39, 15, cls.prob, cls.tone, 'dust');
  });

  buf.centerText(rows - 1, ` ${caption} `, 'label');
  return buf;
}

function buildNeuralSoftmaxMobile(t: number, caption: string): AsciiBuffer {
  const rows = 12;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  const wNorm = 0.15 + 0.1 * Math.sin(t * 0.9);
  const wRev = 0.68 + 0.12 * Math.cos(t * 0.9);
  const wTech = Math.max(0.05, 1 - wNorm - wRev);

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.text(0, 2, '─ NOOSAI PROJECTION ', 'cyan');

  const feats = ['logR', 'rejR', '5xxR', 'repR', 'chkL'];
  feats.forEach((f, idx) => {
    buf.text(2 + idx * 1, 2, f, idx === Math.floor(t * 4) % 5 ? 'cyan' : 'dust');
    buf.set(2 + idx, 7, '─', 'line');
  });

  buf.doubleBox(3, 9, 8, 3, 'violet');
  buf.text(4, 11, 'T=1.25', 'glow');

  buf.text(2, 19, 'NORM', 'teal');
  buf.bar(3, 19, 12, wNorm, 'teal', 'dust');
  buf.text(5, 19, 'REVW ◈', 'amber');
  buf.bar(6, 19, 12, wRev, 'amber', 'dust');
  buf.text(8, 19, 'TECH', 'rose');
  buf.bar(9, 19, 12, wTech, 'rose', 'dust');

  buf.centerText(rows - 1, ` ${caption} `, 'label');
  return buf;
}

export const AsciiNeuralSoftmax = memo(function AsciiNeuralSoftmax({
  caption = 'S O F T M A X   ·   P R O J E C T I O N',
  size = 'sm',
  active = true,
}: {
  caption?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(14, active);
  const activeBuffer = useMemo(
    () => (isMobile ? buildNeuralSoftmaxMobile(t, caption) : buildNeuralSoftmaxDesktop(t, caption)),
    [isMobile, t, caption],
  );
  return <AsciiCanvas buffer={activeBuffer} size={isMobile ? 'xs' : size} />;
});

/* ============================================================================
   H. TRIAGE SIGNATURE DIAGRAMS (NORMAL FAN-IN vs REVIEW BURST vs 5XX FAULT)
   ============================================================================ */

function buildTriageSignatureDesktop(
  t: number,
  variant: 'normal' | 'review' | 'technical',
): AsciiBuffer {
  const rows = 9;
  const cols = 48;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 6);

  buf.roundBox(0, 0, cols, rows, 'dust');

  if (variant === 'normal') {
    buf.text(0, 2, '─ SIGNATURE · NORMAL ', 'cyan');
    buf.text(0, 29, ' [DEV FAN-IN · OK] ', 'teal');
    [1, 2, 3].forEach((d, idx) => {
      const r = 2 + idx * 2;
      const on = pulse % 3 === idx;
      buf.text(r, 2, `◉ DEV#0${d} [OK]`, on ? 'teal' : 'line');
      buf.hline(r, 16, 22, r === 4 ? '═' : '─', on ? 'teal' : 'dust');
      buf.set(r, 16 + (pulse % 6), on ? '●' : '·', 'teal');
      buf.set(r, 23, r === 2 ? '\\' : r === 6 ? '/' : '>', 'teal');
    });
    buf.doubleBox(3, 25, 10, 3, 'teal');
    buf.text(4, 27, 'CHK #01', 'glow');
    buf.hline(4, 35, 38, '═', 'teal');
    buf.text(4, 39, '[PASS]', 'glow');
    buf.centerText(rows - 1, ' M U L T I - D E V I C E   F A N - I N ', 'label');
    return buf;
  }

  if (variant === 'review') {
    buf.text(0, 2, '─ SIGNATURE · REVIEW ', 'amber');
    buf.text(0, 28, ' [REPEAT CLUSTER] ', 'amber');
    buf.doubleBox(3, 2, 12, 3, 'amber');
    buf.text(4, 4, '◈ DEV#03', 'glow');

    [1, 2, 3].forEach((c, idx) => {
      const r = 2 + idx * 2;
      const beamCol = 15 + ((pulse + idx * 2) % 7);
      buf.hline(r, 14, 22, '═', 'amber');
      buf.set(r, beamCol, '◈', 'glow');
      buf.set(r, 23, '>', 'amber');
      buf.text(r, 24, `[CHK#0${c} ×REJ]`, pulse % 3 === idx ? 'amber' : 'line');
    });
    buf.text(4, 39, '[>HITL]', 'amber');
    buf.centerText(rows - 1, ' R E P E A T   B U R S T   ·   H I T L ', 'label');
    return buf;
  }

  buf.text(0, 2, '─ SIGNATURE · TECH-5XX ', 'rose');
  buf.text(0, 32, ' [PSP FAULT] ', 'rose');
  buf.roundBox(2, 2, 15, 3, 'teal');
  buf.text(3, 4, 'CLIENT P256✓', 'teal');
  buf.hline(3, 17, 21, '═', 'teal');
  buf.set(3, 17 + (pulse % 4), '●', 'cyan');
  buf.text(3, 22, '─/─×', 'rose');

  buf.doubleBox(2, 27, 15, 3, 'rose');
  buf.text(3, 29, 'PSP 502/504', 'rose');
  buf.set(1, 30 + (pulse % 9), '!', 'rose');
  buf.set(5, 29 + ((pulse + 3) % 10), '*', 'amber');
  buf.text(6, 4, 'CLIENT UNBLOCKED · ALERT OPS ONLY', 'line');
  buf.centerText(rows - 1, ' G A T E W A Y   5 X X   I S O L A T E D ', 'label');
  return buf;
}

function buildTriageSignatureMobile(
  t: number,
  variant: 'normal' | 'review' | 'technical',
): AsciiBuffer {
  const rows = 8;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 5);

  buf.roundBox(0, 0, cols, rows, 'dust');
  if (variant === 'normal') {
    buf.text(0, 2, '─ DEV FAN-IN · OK ', 'teal');
    buf.text(2, 2, 'DEV#01 ─╲', 'teal');
    buf.text(3, 2, 'DEV#02 ═●═▶ [CHK] ═▶ PASS', 'glow');
    buf.text(4, 2, 'DEV#03 ─╱', 'teal');
    buf.bar(6, 4, 26, 0.85, 'teal', 'dust');
    buf.centerText(rows - 1, ' NORMAL · P-256 ', 'label');
    return buf;
  }
  if (variant === 'review') {
    buf.text(0, 2, '─ REPEAT CLUSTER ', 'amber');
    buf.text(3, 2, 'DEV#03', 'glow');
    buf.text(2, 9, '╱═▶ [CHK#1 ×]', 'amber');
    buf.text(3, 9, '══◈ [CHK#2 ×] ─▶HITL', 'amber');
    buf.text(4, 9, '╲═▶ [CHK#3 ×]', 'amber');
    buf.bar(6, 4, 26, 0.72, 'amber', 'dust');
    buf.centerText(rows - 1, ' REVIEW · HITL ', 'label');
    return buf;
  }
  buf.text(0, 2, '─ PSP 5XX FAULT ', 'rose');
  buf.text(2, 2, '[CLIENT ✓] ═●═▶ ─/─ × [5XX]', 'rose');
  buf.text(4, 4, 'NO USER BLOCK · OPS ALERT', 'line');
  buf.set(5, 6 + (pulse % 20), '!', 'rose');
  buf.centerText(rows - 1, ' TECH · ISOLATED ', 'label');
  return buf;
}

export const AsciiTriageSignature = memo(function AsciiTriageSignature({
  variant = 'normal',
  active = true,
}: {
  variant?: 'normal' | 'review' | 'technical';
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(14, active);
  const activeBuffer = useMemo(
    () => (isMobile ? buildTriageSignatureMobile(t, variant) : buildTriageSignatureDesktop(t, variant)),
    [isMobile, t, variant],
  );
  return <AsciiCanvas buffer={activeBuffer} size="xs" />;
});

/* ============================================================================
   I. COMPARISON TOPOLOGY (FRAGMENTED SILOS vs UNIFIED TRUST CHAIN)
   ============================================================================ */

function buildComparisonDesktop(t: number, mode: 'chaos' | 'unified'): AsciiBuffer {
  const rows = 9;
  const cols = 52;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 6);

  buf.roundBox(0, 0, cols, rows, 'dust');

  if (mode === 'chaos') {
    buf.text(0, 2, '─ TOPOLOGY · FRAGMENTED ', 'line');
    buf.text(0, 39, ' [06 SILOS] ', 'amber');
    buf.text(2, 3, '[OTP]  ─×     ×─ [DEV]    ?    [PSP]', 'amber');
    const drift = pulse % 6;
    buf.text(4, 4 + drift, '!   ×     ?     ×     !', 'violet');
    buf.text(6, 3, '[RULE]  ?     [APM]  ─×     ×─ [OPS]', 'line');
    buf.centerText(rows - 1, ' I S O L A T E D   S I L O S ', 'label');
    return buf;
  }

  buf.text(0, 2, '─ TOPOLOGY · UNIFIED CHAIN ', 'cyan');
  buf.text(0, 37, ' [CORRELATED] ', 'teal');

  const nodes = ['P-256', 'PULSE', 'NOOSAI', 'HITL'];
  const activeNode = pulse % 4;
  let col = 4;
  nodes.forEach((node, idx) => {
    const tone: AsciiTone = idx === activeNode ? 'glow' : idx < activeNode ? 'teal' : 'cyan';
    buf.text(3, col, `[${node}]`, tone);
    col += node.length + 2;
    if (idx < nodes.length - 1) {
      buf.text(3, col, idx === activeNode ? '═◈═>' : '═══>', 'teal');
      col += 4;
    }
  });

  buf.text(5, 4, '╰───═══╡ CORRELATED EVIDENCE CHAIN ╞═══───╯', 'cyan');
  buf.set(5, 11 + (pulse % 29), '●', 'glow');
  buf.centerText(rows - 1, ' U N I F I E D   T R U S T   C H A I N ', 'label');
  return buf;
}

function buildComparisonMobile(t: number, mode: 'chaos' | 'unified'): AsciiBuffer {
  const rows = 8;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  const pulse = Math.floor(t * 5);

  buf.roundBox(0, 0, cols, rows, 'dust');
  if (mode === 'chaos') {
    buf.text(0, 2, '─ FRAGMENTED SILOS ', 'amber');
    buf.text(2, 3, '[OTP] ─×   ×─ [DEV]  ? [PSP]', 'amber');
    buf.text(4, 5 + (pulse % 5), '?   ×   !   ×   ?', 'violet');
    buf.text(5, 3, '[RULE] ? [APM] ─×   ×─ [OPS]', 'line');
    buf.centerText(rows - 1, ' ISOLATED SILOS ', 'label');
    return buf;
  }

  buf.text(0, 2, '─ UNIFIED CHAIN ', 'teal');
  buf.text(2, 2, '[P256]═▶[5m WIN]═◈═▶[HITL]', 'cyan');
  buf.text(4, 3, '╰═══╡ EVIDENCE CHAIN ╞═══╯', 'teal');
  buf.set(4, 8 + (pulse % 18), '●', 'glow');
  buf.centerText(rows - 1, ' UNIFIED CHAIN ', 'label');
  return buf;
}

export const AsciiComparisonTopology = memo(function AsciiComparisonTopology({
  mode,
  active = true,
}: {
  mode: 'chaos' | 'unified';
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(14, active);
  const activeBuffer = useMemo(
    () => (isMobile ? buildComparisonMobile(t, mode) : buildComparisonDesktop(t, mode)),
    [isMobile, t, mode],
  );
  return <AsciiCanvas buffer={activeBuffer} size="xs" />;
});

