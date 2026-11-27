import { usePreferences } from '../../hooks/usePreferences';
import { CornerFrame } from '../common/CornerFrame';
import { useAsciiFrame, useAsciiTick } from '../ascii/AsciiAnimationEngine';
import { AsciiExplainableAiObservatory } from '../ascii/AsciiExplainableAiObservatory';
import { AsciiComparisonTopology } from '../ascii/AsciiIllustrations';
import { AsciiSchematic } from '../ascii/schematic/AsciiSchematic';
import type { SchematicKind } from '../ascii/schematic/compositions';

export { useAsciiTick };

/* ============================================================================
   SHARED BAR FORMATTER (Used by AiWindowInspector Pure-ASCII Console)
   ============================================================================ */

export function formatAsciiBar(ratio: number, width = 10): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const filled = Math.round(clamped * width);
  if (filled === 0) return '·'.repeat(width);
  return `${'━'.repeat(filled - 1)}●${'·'.repeat(Math.max(0, width - filled))}`;
}

/* ============================================================================
   2. MODULE-SPECIFIC GENERATIVE BLUEPRINT PANELS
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
    footer: 'SANDBOX AVAILABLE · 6-OP REST CONTRACT',
    specs: ['SANDBOX', '6-OP REST CONTRACT', 'HTTP 409 IDEMPOTENCY'],
  },
  noosshield: {
    title: 'NOOSSHIELD · DOM LATTICE',
    footer: 'SANDBOX AVAILABLE · CLIENT-SIDE PAYMENT SECURITY',
    specs: ['SCRIPT INVENTORY', 'CSP REPORT-ONLY', 'NOT PCI CERTIFIED'],
  },
  noospulse: {
    title: 'NOOSPULSE · VELOCITY RADAR',
    footer: 'SANDBOX AVAILABLE · DEVICE & BIN VELOCITY',
    specs: ['DEVICE WINDOW', 'BIN WINDOW', 'NO BANK REPLACEMENT'],
  },
  protection: {
    title: 'SHIELD + PULSE · SECTOR RADAR',
    footer: 'SANDBOX AVAILABLE · COMPLEMENTARY PROTECTION',
    specs: ['SHIELD + PULSE', 'CLIENT + EDGE LAYER', 'COMPLEMENTARY TRUST'],
  },
};

const MODULE_SCHEMATIC: Record<AsciiModuleId, SchematicKind> = {
  noosid: 'crypto',
  noosai: 'neural',
  api: 'handshake',
  noosshield: 'aegis',
  noospulse: 'radar',
  protection: 'radar',
};

export function AsciiModuleBlueprint({ moduleId }: { moduleId: AsciiModuleId }) {
  const entry = MODULE_META[moduleId] ?? MODULE_META.noosai;

  return (
    <div aria-hidden="true" className="ng-ascii-console overflow-hidden p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ng-border-subtle)] pb-2 font-mono-tabular text-[10px] font-bold tracking-[0.06em] text-[var(--ng-accent-text)]">
        <span>{entry.title}</span>
      </div>

      <AsciiSchematic kind={MODULE_SCHEMATIC[moduleId] ?? 'neural'} maxFont={9.5} />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ng-border-subtle)] pt-2.5 font-mono-tabular text-[10px] font-semibold text-[var(--ng-text-muted)]">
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
   3. FRAGMENTED CHAOS VS UNIFIED HARMONIC LIVING WAVEFORMS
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
   4. ENTERPRISE C4 PROCESS TOPOLOGY SHOWCASE
   ============================================================================ */

export function AsciiEnterpriseMeshArt() {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden border p-4 ${
        isLight ? 'border-[#0284C7]/35 bg-white/90 shadow-sm' : 'border-white/25 bg-[#081C2E]/75'
      }`}
    >
      <AsciiSchematic kind="system" maxFont={9.5} caption="ZERO CORE REPLACEMENT" />
    </div>
  );
}

/* ============================================================================
   5. INTERACTIVE HORIZONTAL PROCESS FLOW CONDUIT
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
   6. BENTO GENERATIVE ARTWORK COMPOSITIONS (VARIED VISUAL IDENTITIES)
   ============================================================================ */

export type BentoTerminalMode =
  | 'deploy-relay'
  | 'amazoo-sandbox'
  | 'zero-trust-radar'
  | 'hitl-stream';

export function AsciiBentoLiveTerminal({ mode }: { mode: BentoTerminalMode }) {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';

  if (mode === 'hitl-stream') return <AsciiExplainableAiObservatory />;

  if (mode === 'amazoo-sandbox') {
    return (
      <div
        aria-hidden="true"
        className={`border px-3 py-3 ${
          isLight ? 'border-[#0284C7]/40 bg-white/90' : 'border-sky-200/30 bg-[#062840]/65'
        }`}
      >
        <AsciiSchematic kind="globe" maxFont={8.5} caption="REFERENCE MERCHANT · SANDBOX" />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="ng-ascii-console p-3">
      {mode === 'deploy-relay' ? (
        <AsciiSchematic kind="pipeline" maxFont={8.5} />
      ) : (
        <AsciiSchematic kind="aegis" maxFont={8.5} />
      )}
    </div>
  );
}

/* ============================================================================
   7. PAGE HERO CURATED GENERATIVE ARTWORK BANNERS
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

const BANNER_SCHEMATIC: Record<PageBannerVariant, SchematicKind> = {
  platform: 'system',
  solutions: 'pipeline',
  architecture: 'system',
  security: 'radar',
  ecosystem: 'globe',
  about: 'hitl',
  contact: 'handshake',
  legal: 'crypto',
};

export function AsciiPageHeroBanner({ variant }: { variant: PageBannerVariant }) {
  return (
    <CornerFrame surfaceClassName="ng-ascii-console" className="min-w-0 p-4 sm:p-5">
      <AsciiSchematic kind={BANNER_SCHEMATIC[variant]} maxFont={10.5} />
    </CornerFrame>
  );
}
