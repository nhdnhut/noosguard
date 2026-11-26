import { useEffect, useMemo, useState } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { useEffectiveReducedMotion } from '../common/MotionPrimitives';

export function formatAsciiBar(ratio: number, width = 10): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const filled = Math.round(clamped * width);
  return `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, width - filled))}`;
}

/* ============================================================================
   1. PROCEDURAL ROTATING ASCII TORUS CORE FOR NG-WINDOW-V1 HUB
   ============================================================================ */

const TORUS_ROWS = 13;
const TORUS_COLS = 27;
const TORUS_PALETTE = ['·', ':', '+', '*', 'o', '#', '@'];

function renderAsciiTorus(phase: number): string {
  const lines: string[] = [];
  const halfR = (TORUS_ROWS - 1) / 2;
  const halfC = (TORUS_COLS - 1) / 2;
  for (let r = 0; r < TORUS_ROWS; r++) {
    let row = '';
    const ny = (r - halfR) / halfR;
    for (let c = 0; c < TORUS_COLS; c++) {
      const nx = (c - halfC) / (halfC * 0.94);
      const dist = Math.sqrt(nx * nx + ny * ny);
      if (dist > 0.46 && dist < 1.02) {
        const angle = Math.atan2(ny, nx);
        const wave = 0.5 + 0.5 * Math.sin(angle * 3 - phase * 2.4 + dist * 6);
        const idx = Math.min(
          TORUS_PALETTE.length - 1,
          Math.max(1, Math.floor(wave * TORUS_PALETTE.length)),
        );
        row += TORUS_PALETTE[idx];
      } else if (Math.abs(dist - 0.38) < 0.06) {
        row += (r + c) % 2 === 0 ? '·' : ' ';
      } else {
        row += ' ';
      }
    }
    lines.push(row);
  }
  return lines.join('\n');
}

export function AsciiCoreTorus({ active = true }: { active?: boolean }) {
  const { adminTheme } = usePreferences();
  const reduce = useEffectiveReducedMotion();
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!active || reduce) return;
    const id = window.setInterval(() => {
      setPhase((p) => (p + 0.14) % (Math.PI * 2));
    }, 110);
    return () => window.clearInterval(id);
  }, [active, reduce]);

  const art = useMemo(() => renderAsciiTorus(phase), [phase]);
  const isLight = adminTheme === 'light';

  return (
    <pre
      aria-hidden="true"
      className={`ng-ascii-art pointer-events-none select-none text-center text-[9px] leading-[1.05] sm:text-[10px] ${
        isLight ? 'text-[#0284C7]/55' : 'text-[#7DD3FC]/55'
      }`}
    >
      {art}
    </pre>
  );
}

/* ============================================================================
   2. PROCEDURAL ASCII INTERFERENCE WAVE FIELD FOR AI CORRELATION STAGE
   ============================================================================ */

const WAVE_ROWS = 14;
const WAVE_COLS = 84;
const WAVE_GLYPHS = [' ', ' ', '·', ':', '+', '*', 'o', '#'];

export function AsciiWindowCorrelationBackdrop({
  active = true,
  predictedClass,
}: {
  active?: boolean;
  predictedClass: 'normal' | 'review' | 'technical' | null;
}) {
  const { adminTheme } = usePreferences();
  const reduce = useEffectiveReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active || reduce) return;
    const id = window.setInterval(() => {
      setStep((s) => (s + 0.22) % (Math.PI * 20));
    }, 140);
    return () => window.clearInterval(id);
  }, [active, reduce]);

  const grid = useMemo(() => {
    const freqFactor = predictedClass === 'technical' ? 0.42 : predictedClass === 'review' ? 0.31 : 0.22;
    const out: string[] = [];
    for (let r = 0; r < WAVE_ROWS; r++) {
      let row = '';
      const dy = Math.abs(r - (WAVE_ROWS - 1) / 2) / (WAVE_ROWS / 2);
      for (let c = 0; c < WAVE_COLS; c++) {
        const dx = Math.abs(c - (WAVE_COLS - 1) / 2) / (WAVE_COLS / 2);
        const w1 = Math.sin(c * freqFactor - step + r * 0.45);
        const w2 = Math.cos(Math.sqrt(dx * dx + dy * dy) * 8 - step * 1.15);
        const intensity = Math.max(0, (w1 * 0.5 + w2 * 0.5 + 1) * 0.5 - dx * 0.14);
        const gIdx = Math.min(
          WAVE_GLYPHS.length - 1,
          Math.floor(intensity * WAVE_GLYPHS.length),
        );
        row += WAVE_GLYPHS[gIdx];
      }
      out.push(row);
    }
    return out.join('\n');
  }, [step, predictedClass]);

  const isLight = adminTheme === 'light';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-75"
    >
      <pre
        className={`ng-ascii-art text-[8.5px] leading-[1.12] tracking-[0.06em] sm:text-[10px] ${
          isLight ? 'text-[#0284C7]/22' : 'text-[#38BDF8]/22'
        }`}
      >
        {grid}
      </pre>
    </div>
  );
}

/* ============================================================================
   3. SYMMETRICAL ASCII CONSTELLATION WINGS FOR SKY HERO / CTA STAGES
   ============================================================================ */

export function AsciiStageWings() {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  const leftArt = [
    '  +---[ NODE:P256 ]---+',
    '  | ░▒▓ ECDSA  KEY ▓▒░ |',
    '  +---------+----------+',
    '            \\',
    '    · : + *  +--[ 5m WINDOW ]',
    '  * o # @ o *       \\',
    '    : + · :    +--[ SOFTMAX ]',
    '               |  T = 1.25  |',
    '  [ NOOSID ]---+------------+',
  ].join('\n');

  const rightArt = [
    '+---[ HITL GATE ]------+',
    '| snapshot >= 5 signed |',
    '+---------+------------+',
    '         /',
    '  [ TRIAGE ]--+  * + : ·',
    '       /     * o @ # o *',
    '  [AUDIT]--+   : · + :',
    '  | ZERO   |',
    '  | REPLACE+---[ PSP/CORE ]',
  ].join('\n');

  const colorClass = isLight ? 'text-[#0284C7]/35' : 'text-[#E0F2FE]/32';

  return (
    <>
      <pre
        aria-hidden="true"
        className={`ng-ascii-art pointer-events-none absolute left-4 top-1/2 hidden max-w-[190px] -translate-y-1/2 overflow-hidden text-[9px] 2xl:block ${colorClass}`}
      >
        {leftArt}
      </pre>
      <pre
        aria-hidden="true"
        className={`ng-ascii-art pointer-events-none absolute right-4 top-1/2 hidden max-w-[190px] -translate-y-1/2 overflow-hidden text-[9px] 2xl:block ${colorClass}`}
      >
        {rightArt}
      </pre>
    </>
  );
}

/* ============================================================================
   4. MODULE-SPECIFIC LIVE ASCII BLUEPRINT CARDS
   ============================================================================ */

export type AsciiModuleId = 'noosid' | 'noosai' | 'api' | 'noosshield' | 'noospulse' | 'protection';

const MODULE_ART_MAP: Record<AsciiModuleId, { header: string; art: string[]; footer: string }> = {
  noosid: {
    header: 'ASCII // NOOSID CRYPTOGRAPHIC BINDING',
    art: [
      '  +--------------+     ECDSA P-256     +----------------+',
      '  | Browser Key  | ===[ Sign Order ]=> | Trust Anchor   |',
      '  | ext = false  |     10-Field SHA    | Key_id Verified|',
      '  +------+-------+                     +--------+-------+',
      '         |     . : * o # @ # o * : .            |',
      '         +---[ Enroll / Revoke Ledger ]---------+',
    ],
    footer: 'SANDBOX AVAILABLE · EXTRACTABLE = FALSE',
  },
  noosai: {
    header: 'ASCII // NG-WINDOW-V1 EXPLAINABLE TRIAGE',
    art: [
      '  [Req+Dev] --+     +-------------------+     +-[ normal  ]',
      '  [Declines]--+==> ( ng-window-v1  T=1.25 )==> +-[ review  ]',
      '  [5xx Err ]--+     +---------+---------+     +-[technical]',
      '                              |',
      '  >= 5 signed? --> [ 15m Policy Snapshot Gate ]',
    ],
    footer: '87.17% SYNTHETIC TEST ACC · HITL LOCK < 5 SIGNED',
  },
  api: {
    header: 'ASCII // REST + HTTP 409 IDEMPOTENCY MESH',
    art: [
      '  Client App ---> [ Idempotency-Key ] ---> ( NoosGuard API )',
      '                         |                        |',
      '                  409 Conflict?          Immutable Snapshot',
      '                         v                        v',
      '                 [ Canonical Hash ]     [ HMAC Webhook Out ]',
    ],
    footer: 'IN DEVELOPMENT · 6-OP REST CONTRACT',
  },
  noosshield: {
    header: 'ASCII // DOM INTEGRITY TREE & SKIMMER GUARD',
    art: [
      '  <checkout-dom> ---> [ MutationObserver ] ---> HASH VERIFY',
      '     |- script#pay     (Sri/CSP Baseline)     [ OK / ALERT ]',
      '     |- form#card  ==> AST Payload Scan  ==>  Zero Tamper',
      '  PCI DSS v4.0.1 Oriented Script Inventory & Telemetry',
    ],
    footer: 'ROADMAP · CLIENT-SIDE PAYMENT SECURITY',
  },
  noospulse: {
    header: 'ASCII // BIN VELOCITY & CARD-TESTING RADAR',
    art: [
      '    . : + * ( BIN 4111xx Velocity Window ) * + : .',
      '  Attempts/min : [████████████░░] SPIKE DETECTED',
      '  Adaptive Gate: Step-up P-256 Challenge -> Throttle Bot',
      '  Zero-Card-Number Inspection · PSP Layer Remains Source',
    ],
    footer: 'ROADMAP · BIN & VELOCITY PROTECTION',
  },
  protection: {
    header: 'ASCII // SHIELD + PULSE COMPLEMENTARY LAYER',
    art: [
      '  [ Payment Page DOM ] ---> NoosShield Script Watch',
      '            +--> [ BIN Velocity ] ---> NoosPulse Adaptive Challenge',
      '  Advisory Signals Only · Existing PSP / Bank Core Untouched',
    ],
    footer: 'ROADMAP · COMPLEMENTARY PROTECTION SUITE',
  },
};

export function AsciiModuleBlueprint({ moduleId }: { moduleId: AsciiModuleId }) {
  const { adminTheme } = usePreferences();
  const reduce = useEffectiveReducedMotion();
  const [pulseFrame, setPulseFrame] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => {
      setPulseFrame((p) => (p + 1) % 4);
    }, 520);
    return () => window.clearInterval(id);
  }, [reduce]);

  const entry = MODULE_ART_MAP[moduleId] ?? MODULE_ART_MAP.noosai;
  const spinner = ['·', ':', '*', '+'][pulseFrame];
  const isLight = adminTheme === 'light';

  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-xl border p-3.5 ${
        isLight
          ? 'border-[#93C5FD] bg-white/90 text-[#082F49] shadow-sm'
          : 'border-[#2B4260] bg-[#080F1A]/90 text-[#E0F2FE]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--ng-border-subtle)] pb-2 font-mono-tabular text-[10px] font-bold tracking-[0.08em]">
        <span className={isLight ? 'text-[#0284C7]' : 'text-[#7DD3FC]'}>
          [{spinner}] {entry.header}
        </span>
        <span className="text-[var(--ng-text-muted)]">ASCII SCHEMATIC</span>
      </div>
      <div className="overflow-hidden">
        <pre
          className={`ng-ascii-art text-[9.5px] leading-[1.2] sm:text-[10.5px] ${
            isLight ? 'text-[#0369A1]' : 'text-[#BAE6FD]'
          }`}
        >
          {entry.art.join('\n')}
        </pre>
      </div>
      <div className="mt-2 border-t border-[var(--ng-border-subtle)] pt-1.5 font-mono-tabular text-[10px] font-semibold text-[var(--ng-text-muted)]">
        {entry.footer}
      </div>
    </div>
  );
}

/* ============================================================================
   5. FRAGMENTED SILOS VS UNIFIED ASCII STRIPS
   ============================================================================ */

export function AsciiNoiseVsOrderArt({ mode }: { mode: 'chaos' | 'unified' }) {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  const chaosArt = [
    'SILO_WAF  ░░?!##  [uncorrelated logs]  !!  drop/mismatch',
    'PSP_5XX   ▒▓!!░░  <- isolated retry ->     blind timeout',
    'DEVICE_ID ░??▒▒░  <- spoofed fingerprint-> manual backlog',
  ].join('\n');

  const unifiedArt = [
    'P-256 + 5m WINDOW  ====[████████████]====>  Signed Evidence',
    'EXPLAINABLE MARGIN ====[ normal / review ]>  15m HITL Gate',
    'BANK & PSP CORE    ====[  COMPLEMENTARY  ]>  Audit Trail OK',
  ].join('\n');

  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-xl border px-3 py-2.5 ${
        mode === 'chaos'
          ? 'border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)]'
          : isLight
            ? 'border-[#7DD3FC] bg-white/80'
            : 'border-white/25 bg-[#082F49]/60'
      }`}
    >
      <pre
        className={`ng-ascii-art text-[9px] leading-[1.25] sm:text-[10px] ${
          mode === 'chaos'
            ? isLight
              ? 'text-amber-800/85'
              : 'text-sky-300/80'
            : isLight
              ? 'text-[#075985]'
              : 'text-[#E0F2FE]'
        }`}
      >
        {mode === 'chaos' ? chaosArt : unifiedArt}
      </pre>
    </div>
  );
}

/* ============================================================================
   6. ENTERPRISE ARCHITECTURE & ADMIN ASCII MESH PANEL
   ============================================================================ */

export function AsciiEnterpriseMeshArt() {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  const meshLines = [
    '  ╔══[ ENTERPRISE C4 TRUST OVERLAY ]══╗',
    '  ║  L1 Client  : Browser / App + NoosID║',
    '  ║  L2 Gateway : HTTP 409 Idempotency  ║',
    '  ║  L3 Core    : ng-window-v1 Softmax  ║',
    '  ║  L4 FraudOps: HITL Policy Snapshot  ║',
    '  ║  L5 Rails   : Existing PSP / Bank   ║',
    '  ╚═════════════════════════════════════╝',
    '   · : + * [ ZERO CORE REPLACEMENT ] * + : ·',
  ].join('\n');

  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden rounded-2xl border p-4 backdrop-blur-sm ${
        isLight
          ? 'border-[#0284C7]/35 bg-white/85 text-[#082F49] shadow-sm'
          : 'border-white/30 bg-[#081C2E]/65 text-[#E0F2FE]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em]">
        <span>C4 TRUST TOPOLOGY</span>
        <span>[DEMO ARCHITECTURE]</span>
      </div>
      <div className="overflow-hidden">
        <pre
          className={`ng-ascii-art text-[10px] leading-[1.22] sm:text-[11px] ${
            isLight ? 'text-[#0369A1]' : 'text-[#BAE6FD]'
          }`}
        >
          {meshLines}
        </pre>
      </div>
    </div>
  );
}
