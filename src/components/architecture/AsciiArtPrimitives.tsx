import { useMemo } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { CornerFrame } from '../common/CornerFrame';
import { useAsciiFrame, useAsciiTick, useAsciiTime } from '../ascii/AsciiAnimationEngine';
import { AsciiCanvas, type AsciiTone, createAsciiBuffer } from '../ascii/AsciiCanvas';
import { AsciiExplainableAiObservatory } from '../ascii/AsciiExplainableAiObservatory';
import {
  AsciiBrainCortex,
  AsciiCryptoLock,
  AsciiEarthGlobe,
  AsciiGatewayBridge,
  AsciiGuardianScale,
  AsciiShieldEmblem,
} from '../ascii/AsciiEmblems';
import {
  AsciiComparisonTopology,
  AsciiCoreEngine,
  AsciiHorizonDivider,
  AsciiLiveIndicator,
  AsciiNetwork,
  AsciiProcessFlow,
  AsciiRadar,
} from '../ascii/AsciiIllustrations';

export { useAsciiTick };

/* ============================================================================
   SHARED BAR FORMATTER (Used by AiWindowInspector Pure-ASCII Console)
   ============================================================================ */

export function formatAsciiBar(ratio: number, width = 10): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const filled = Math.round(clamped * width);
  return `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, width - filled))}`;
}

/* ============================================================================
   1. PROCEDURAL ROTATING CORE & INTERFERENCE FIELD (USED IN AI INSPECTOR)
   ============================================================================ */

export function AsciiCoreTorus({ active = true }: { active?: boolean }) {
  return (
    <AsciiCoreEngine
      compact
      active={active}
      size="xs"
      caption="M A T C H I N G   C O R E"
    />
  );
}

const WAVE_ROWS = 14;
const WAVE_COLS = 84;
const WAVE_GLYPHS = [' ', ' ', '.', ':', '+', '*', 'o', '#'];

export function AsciiWindowCorrelationBackdrop({
  active = true,
  predictedClass,
}: {
  active?: boolean;
  predictedClass: 'normal' | 'review' | 'technical' | null;
}) {
  const t = useAsciiTime(14, active);

  const buffer = useMemo(() => {
    const buf = createAsciiBuffer(WAVE_ROWS, WAVE_COLS);
    const freqFactor =
      predictedClass === 'technical' ? 0.42 : predictedClass === 'review' ? 0.31 : 0.22;
    const tone: AsciiTone =
      predictedClass === 'technical'
        ? 'rose'
        : predictedClass === 'review'
          ? 'amber'
          : predictedClass === 'normal'
            ? 'teal'
            : 'cyan';

    for (let r = 0; r < WAVE_ROWS; r++) {
      const dy = Math.abs(r - (WAVE_ROWS - 1) / 2) / (WAVE_ROWS / 2);
      for (let c = 0; c < WAVE_COLS; c++) {
        const dx = Math.abs(c - (WAVE_COLS - 1) / 2) / (WAVE_COLS / 2);
        const w1 = Math.sin(c * freqFactor - t * 2.2 + r * 0.45);
        const w2 = Math.cos(Math.sqrt(dx * dx + dy * dy) * 8 - t * 2.5);
        const intensity = Math.max(0, (w1 * 0.5 + w2 * 0.5 + 1) * 0.5 - dx * 0.14);
        const gIdx = Math.min(WAVE_GLYPHS.length - 1, Math.floor(intensity * WAVE_GLYPHS.length));
        const ch = WAVE_GLYPHS[gIdx];
        if (ch !== ' ') {
          buf.set(r, c, ch, gIdx >= 5 ? tone : 'dust');
        }
      }
    }
    return buf;
  }, [t, predictedClass]);

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-45">
      <AsciiCanvas buffer={buffer} size="xs" />
    </div>
  );
}

/* ============================================================================
   2. OPEN-AIR GENERATIVE CONSTELLATION WINGS & LIVING HORIZON FOR HERO / CTA
   ============================================================================ */

export function AsciiStageWings({ variant = 'hero' }: { variant?: 'hero' | 'cta' }) {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';
  const frame = useAsciiFrame(6, true);
  const pulseGlyph = ['◈', '◇', '◉', '◇'][frame % 4];
  const coordTone = isLight ? 'text-[#075985]/70' : 'text-[#E0F2FE]/70';

  if (variant === 'cta') {
    return (
      <>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-6 top-3.5 hidden justify-between font-mono-tabular text-[10px] tracking-[0.14em] md:flex ${coordTone}`}
        >
          <span>{pulseGlyph} T R U S T   ·   L A Y E R</span>
          <span>Z E R O   R E P L A C E M E N T</span>
        </div>

        <div className="pointer-events-none absolute left-4 bottom-16 hidden xl:block">
          <AsciiEarthGlobe compact size="xs" caption="G L O B A L   ·   T R U S T" />
        </div>
        <div className="pointer-events-none absolute right-4 bottom-16 hidden xl:block">
          <AsciiShieldEmblem compact size="xs" caption="A E G I S   ·   G U A R D" />
        </div>
      </>
    );
  }

  return (
    <>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 top-3.5 hidden justify-between font-mono-tabular text-[10px] tracking-[0.14em] md:flex ${coordTone}`}
      >
        <span>{pulseGlyph} N O O S F O R G E   ·   P - 2 5 6</span>
        <span>H U M A N   C E N T E R E D   ·   N G - V 1</span>
      </div>

      {/* Left & Right Floating Open-Air Generative Artworks */}
      <div className="pointer-events-none absolute left-4 top-1/2 hidden -translate-y-1/2 xl:block 2xl:left-7">
        <AsciiShieldEmblem compact size="xs" caption="A E G I S   ·   S H I E L D" />
      </div>

      <div className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 xl:block 2xl:right-7">
        <AsciiBrainCortex compact size="xs" caption="N E U R A L   ·   B R A I N" />
      </div>

      {/* Bottom Full-Span Precision Coordinate Meridian Scale */}
      <div className="pointer-events-none absolute inset-x-4 bottom-2 flex justify-center">
        <AsciiHorizonDivider variant="heroScale" />
      </div>
    </>
  );
}

/* ============================================================================
   3. MODULE-SPECIFIC GENERATIVE BLUEPRINT PANELS
   ============================================================================ */

export type AsciiModuleId = 'noosid' | 'noosai' | 'api' | 'noosshield' | 'noospulse' | 'protection';

const MODULE_META: Record<
  AsciiModuleId,
  { title: string; footer: string; specs: [string, string, string] }
> = {
  noosid: {
    title: 'NOOSID · CRYPTOGRAPHIC ANCHOR',
    footer: 'SANDBOX AVAILABLE · EXTRACTABLE = FALSE',
    specs: ['P-256 ECDSA', 'NON-EXTRACTABLE', '10-FIELD CANON'],
  },
  noosai: {
    title: 'NOOSAI · NG-WINDOW-V1 HARMONICS',
    footer: '87.17% SYNTHETIC TEST ACC · HITL LOCK < 5 SIGNED',
    specs: ['T = 1.25 SOFTMAX', '5M SLIDING WINDOW', 'HITL >= 5 SIGNED'],
  },
  api: {
    title: 'NOOSGUARD API · PROCESS TOPOLOGY',
    footer: 'IN DEVELOPMENT · 6-OP REST CONTRACT',
    specs: ['IN DEVELOPMENT', '6-OP REST CONTRACT', 'HTTP 409 IDEMPOTENCY'],
  },
  noosshield: {
    title: 'NOOSSHIELD · DOM LATTICE',
    footer: 'ROADMAP · CLIENT-SIDE PAYMENT SECURITY',
    specs: ['ROADMAP MODULE', 'SRI + CSP INTEGRITY', 'PSP CORE UNTOUCHED'],
  },
  noospulse: {
    title: 'NOOSPULSE · VELOCITY RADAR',
    footer: 'ROADMAP · BIN & VELOCITY PROTECTION',
    specs: ['ROADMAP MODULE', 'BIN VELOCITY GUARD', 'NO BANK REPLACEMENT'],
  },
  protection: {
    title: 'SHIELD + PULSE · SECTOR RADAR',
    footer: 'ROADMAP · COMPLEMENTARY PROTECTION SUITE',
    specs: ['ROADMAP SUITE', 'CLIENT + EDGE LAYER', 'COMPLEMENTARY TRUST'],
  },
};

export function AsciiModuleBlueprint({ moduleId }: { moduleId: AsciiModuleId }) {
  const entry = MODULE_META[moduleId] ?? MODULE_META.noosai;
  const frame = useAsciiFrame(6, true);
  const glyph = ['◈', '◇', '◉', '◇'][frame % 4];

  return (
    <div
      aria-hidden="true"
      className="ng-ascii-console overflow-hidden p-4 transition-colors"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ng-border-subtle)]/70 pb-2 font-mono-tabular text-[10px] font-bold tracking-[0.08em]">
        <span className="inline-flex items-center gap-1.5 text-[var(--ng-accent-text)]">
          <span className="ng-ascii-glyph">{glyph}</span>
          <span>{entry.title}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-elevated)] px-2 py-0.5 text-[9.5px] text-[var(--ng-text-muted)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>LIVE BLUEPRINT · 20Hz</span>
        </span>
      </div>

      <div className="py-1">
        {moduleId === 'noosid' && (
          <AsciiCryptoLock size="sm" caption="P - 2 5 6   ·   S I G N I N G   L O C K" />
        )}
        {moduleId === 'noosai' && (
          <AsciiBrainCortex size="sm" caption="N E U R A L   C O R T E X   ·   T = 1 . 2 5" />
        )}
        {moduleId === 'api' && (
          <AsciiGatewayBridge size="sm" caption="H T T P   4 0 9   ·   T R U S T   B R I D G E" />
        )}
        {moduleId === 'noosshield' && (
          <AsciiShieldEmblem size="sm" caption="D O M   &   C S P   ·   A E G I S   S H I E L D" />
        )}
        {moduleId === 'noospulse' && (
          <AsciiRadar alertMode size="sm" caption="B I N   V E L O C I T Y   R A D A R" />
        )}
        {moduleId === 'protection' && (
          <AsciiShieldEmblem size="sm" caption="S H I E L D   +   P U L S E   A E G I S" />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ng-border-subtle)]/70 pt-2.5 font-mono-tabular text-[10px] font-semibold text-[var(--ng-text-muted)]">
        <span>{entry.footer}</span>
        <div className="flex flex-wrap gap-1.5">
          {entry.specs.map((spec) => (
            <span
              key={spec}
              className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-elevated)] px-2 py-0.5 text-[9.5px] text-[var(--ng-text-secondary)]"
            >
              {spec}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. FRAGMENTED CHAOS VS UNIFIED HARMONIC LIVING WAVEFORMS
   ============================================================================ */

export function AsciiNoiseVsOrderArt({ mode }: { mode: 'chaos' | 'unified' }) {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  if (mode === 'chaos') {
    return (
      <div
        aria-hidden="true"
        className="border border-dashed border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)]/85 px-3 py-3"
      >
        <AsciiComparisonTopology mode="chaos" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`border px-3 py-3 ${
        isLight
          ? 'border-[#0284C7]/40 bg-white/88'
          : 'border-sky-200/35 bg-[#062840]/65'
      }`}
    >
      <AsciiComparisonTopology mode="unified" />
    </div>
  );
}

/* ============================================================================
   5. ENTERPRISE C4 PROCESS TOPOLOGY SHOWCASE
   ============================================================================ */

export function AsciiEnterpriseMeshArt() {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden border p-4 backdrop-blur-sm ${
        isLight
          ? 'border-[#0284C7]/35 bg-white/88 text-[#082F49] shadow-sm'
          : 'border-white/30 bg-[#081C2E]/70 text-[#E0F2FE]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em]">
        <span>TRUST BRIDGE ARCHITECTURE</span>
        <span>[ZERO CORE REPLACE]</span>
      </div>
      <AsciiGatewayBridge size="sm" caption="Z E R O   C O R E   R E P L A C E M E N T" />
    </div>
  );
}

/* ============================================================================
   6. FRAMELESS AMBIENT LIVING WAVEFORM DIVIDERS
   ============================================================================ */

export type DividerVariant = 'crypto' | 'triage' | 'pipeline' | 'governance' | 'ecosystem';

export function AsciiSectionDividerRibbon({ variant }: { variant: DividerVariant }) {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[1200px] px-4 py-2 sm:px-6 lg:px-8">
      <AsciiHorizonDivider variant={variant} />
    </div>
  );
}

/* ============================================================================
   7. CHANNEL-SPECIFIC ARCHITECTURAL MICRO-INSTRUMENTS
   ============================================================================ */

export type MicroChannel =
  | 'p256'
  | 'window'
  | 'zero-replace'
  | 'normal'
  | 'review'
  | 'technical'
  | 'stage'
  | 'product'
  | 'sector'
  | 'shield'
  | 'brain'
  | 'earth'
  | 'pulse';

export function AsciiLiveTelemetryMicroStrip({
  channel,
  label,
}: {
  channel: MicroChannel;
  label?: string;
}) {
  const status: 'active' | 'normal' | 'review' | 'technical' =
    channel === 'technical'
      ? 'technical'
      : channel === 'review'
        ? 'review'
        : channel === 'normal' || channel === 'zero-replace'
          ? 'normal'
          : 'active';

  const displayLabel = label ? `${label} · ${channel.toUpperCase()}` : channel.toUpperCase();

  return <AsciiLiveIndicator kind={channel} status={status} label={displayLabel} />;
}

/* ============================================================================
   8. INTERACTIVE HORIZONTAL PROCESS FLOW CONDUIT
   ============================================================================ */

const BUS_LABELS: Record<'six-step' | 'c4-five' | 'five-stage', string[]> = {
  'six-step': ['APP', 'NOOSID', 'SHIELD', 'NOOSAI', 'HITL', 'PSP'],
  'c4-five': ['CLIENT', 'EDGE API', 'NG-V1', 'FRAUDOPS', 'BANK CORE'],
  'five-stage': ['ENROLL', 'WINDOW', 'PROTECT', 'HITL GATE', 'REST API'],
};

export function AsciiLivePipelineBus({
  activeStepIndex = 0,
  mode = 'six-step',
}: {
  activeStepIndex?: number;
  mode?: 'six-step' | 'c4-five' | 'five-stage';
}) {
  const nodes = BUS_LABELS[mode];
  const frame = useAsciiFrame(6, true);
  const safeActive = Math.max(0, Math.min(nodes.length - 1, activeStepIndex));
  const wavePos = frame % 3;

  return (
    <div
      aria-hidden="true"
      className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 border border-[var(--ng-border-subtle)]/80 bg-[var(--ng-bg-surface)]/75 px-3 py-2 font-mono-tabular text-[10px]"
    >
      {nodes.map((node, idx) => {
        const isActive = idx === safeActive;
        const glyph = idx === 0 ? '◉' : idx === nodes.length - 1 ? '◈' : isActive ? '◇' : '·';
        return (
          <span key={node} className="inline-flex items-center gap-1.5">
            <span
              className={
                isActive
                  ? 'ng-tone-glow'
                  : idx < safeActive
                    ? 'ng-tone-teal'
                    : 'ng-tone-label opacity-75'
              }
            >
              <span className="ng-ascii-glyph">{glyph}</span> {node}
            </span>
            {idx < nodes.length - 1 && (
              <span className="ng-tone-line">{wavePos === idx % 3 ? '─*─>' : '──>'}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/* ============================================================================
   9. BENTO GENERATIVE ARTWORK COMPOSITIONS (VARIED VISUAL IDENTITIES)
   ============================================================================ */

export type BentoTerminalMode =
  | 'deploy-relay'
  | 'amazoo-sandbox'
  | 'zero-trust-radar'
  | 'hitl-stream';

export function AsciiBentoLiveTerminal({ mode }: { mode: BentoTerminalMode }) {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';
  const frame = useAsciiFrame(2, true);

  if (mode === 'deploy-relay') {
    return (
      <div aria-hidden="true" className="ng-ascii-console p-3">
        <AsciiProcessFlow
          mode="stages"
          activeStage={frame % 4}
          caption="N O N - I N V A S I V E   P I P E L I N E"
          size="xs"
        />
      </div>
    );
  }

  if (mode === 'amazoo-sandbox') {
    return (
      <div
        aria-hidden="true"
        className={`border px-3 py-3 ${
          isLight
            ? 'border-[#0284C7]/40 bg-white/88'
            : 'border-sky-200/35 bg-[#062840]/65'
        }`}
      >
        <AsciiEarthGlobe size="xs" caption="A M A Z O O   ·   E C O S Y S T E M   G L O B E" />
      </div>
    );
  }

  if (mode === 'zero-trust-radar') {
    return (
      <div aria-hidden="true" className="ng-ascii-console p-3">
        <AsciiShieldEmblem size="xs" caption="Z E R O - T R U S T   ·   A E G I S   S H I E L D" />
      </div>
    );
  }

  return <AsciiExplainableAiObservatory />;
}

/* ============================================================================
   10. PAGE HERO CURATED GENERATIVE ARTWORK BANNERS
   ============================================================================ */

export type PageBannerVariant =
  | 'platform'
  | 'solutions'
  | 'architecture'
  | 'security'
  | 'ecosystem'
  | 'about'
  | 'contact'
  | 'legal';

export function AsciiPageHeroBanner({ variant }: { variant: PageBannerVariant }) {
  const frame = useAsciiFrame(2, true);

  return (
    <CornerFrame surfaceClassName="ng-ascii-console" className="min-w-0 p-4">
      <div aria-hidden="true">
        {variant === 'platform' && (
          <AsciiEarthGlobe size="sm" caption="G L O B A L   T R U S T   P L A T F O R M" />
        )}
        {variant === 'solutions' && (
          <AsciiProcessFlow
            mode="stages"
            activeStage={frame % 4}
            caption="S E C T O R   ·   C O H E R E N C E"
          />
        )}
        {variant === 'architecture' && (
          <AsciiProcessFlow
            mode="c4"
            activeStage={frame % 4}
            caption="5 - L A Y E R   C 4   T O P O L O G Y"
          />
        )}
        {variant === 'security' && (
          <AsciiShieldEmblem size="sm" caption="A E G I S   S E C U R I T Y   P O S T U R E" />
        )}
        {variant === 'ecosystem' && (
          <AsciiNetwork size="sm" caption="P A R T N E R   ·   S Y N C   M E S H" />
        )}
        {variant === 'about' && (
          <AsciiGuardianScale size="sm" caption="H U M A N - C E N T E R E D   ·   A I" />
        )}
        {variant === 'contact' && (
          <AsciiGatewayBridge size="sm" caption="I N T E G R A T I O N   B R I D G E" />
        )}
        {variant === 'legal' && (
          <AsciiCryptoLock size="sm" caption="D A T A   M I N I M I Z A T I O N   ·   P - 2 5 6" />
        )}
      </div>
    </CornerFrame>
  );
}

/* ============================================================================
   11. FRAMELESS FOOTER LIVING WAVEFORM HORIZON
   ============================================================================ */

export function AsciiFooterHeartbeat() {
  return (
    <div aria-hidden="true" className="mb-8 overflow-hidden py-1">
      <AsciiHorizonDivider variant="footerBus" />
    </div>
  );
}
