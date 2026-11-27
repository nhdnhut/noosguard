import { memo } from 'react';
import { normalizeCaption } from './AsciiCanvas';
import { AsciiSchematic } from './schematic/AsciiSchematic';
import type { SchematicKind } from './schematic/compositions';
import type { Tone } from './schematic/grid';

/* ============================================================================
   EMBLEMS — thin wrappers over the unified schematic system. The public API is
   unchanged so every page and admin panel picks up the redrawn artwork.
   ========================================================================== */

export type AsciiEmblemKind = 'shield' | 'earth' | 'brain' | 'lock' | 'guardian' | 'bridge';
export type AsciiEmblemStatus = 'active' | 'normal' | 'review' | 'technical';

const KIND_MAP: Record<AsciiEmblemKind, SchematicKind> = {
  shield: 'aegis',
  earth: 'globe',
  brain: 'neural',
  lock: 'crypto',
  guardian: 'hitl',
  bridge: 'handshake',
};

const STATUS_ACCENT: Record<AsciiEmblemStatus, Tone> = {
  active: 'cyan',
  normal: 'teal',
  review: 'amber',
  technical: 'rose',
};

const SIZE_FONT: Record<'xs' | 'sm' | 'md' | 'lg', number> = {
  xs: 8,
  sm: 9.5,
  md: 10.5,
  lg: 11.5,
};

export interface EmblemWrapperProps {
  caption?: string;
  status?: AsciiEmblemStatus;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  compact?: boolean;
  active?: boolean;
}

export const AsciiEmblem = memo(function AsciiEmblem({
  kind,
  caption,
  status = 'active',
  size = 'sm',
  compact = false,
  active = true,
}: EmblemWrapperProps & { kind: AsciiEmblemKind }) {
  const maxFont = compact ? Math.min(7.5, SIZE_FONT[size]) : SIZE_FONT[size];
  return (
    <AsciiSchematic
      kind={KIND_MAP[kind]}
      accent={STATUS_ACCENT[status]}
      maxFont={maxFont}
      minFont={compact ? 5.5 : 6.5}
      caption={caption ? normalizeCaption(caption) : undefined}
      active={active}
    />
  );
});

export const AsciiShieldEmblem = memo(function AsciiShieldEmblem(props: EmblemWrapperProps) {
  return <AsciiEmblem kind="shield" {...props} />;
});

export const AsciiEarthGlobe = memo(function AsciiEarthGlobe(props: EmblemWrapperProps) {
  return <AsciiEmblem kind="earth" {...props} />;
});

export const AsciiBrainCortex = memo(function AsciiBrainCortex(props: EmblemWrapperProps) {
  return <AsciiEmblem kind="brain" {...props} />;
});

export const AsciiCryptoLock = memo(function AsciiCryptoLock(props: EmblemWrapperProps) {
  return <AsciiEmblem kind="lock" {...props} />;
});

export const AsciiGuardianScale = memo(function AsciiGuardianScale(props: EmblemWrapperProps) {
  return <AsciiEmblem kind="guardian" {...props} />;
});

export const AsciiGatewayBridge = memo(function AsciiGatewayBridge(props: EmblemWrapperProps) {
  return <AsciiEmblem kind="bridge" {...props} />;
});
