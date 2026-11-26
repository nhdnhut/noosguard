import { memo, useMemo } from 'react';
import { useAsciiTime } from './AsciiAnimationEngine';
import {
  type AsciiBuffer,
  AsciiCanvas,
  type AsciiTone,
  createAsciiBuffer,
  useIsMobileAsciiViewport,
} from './AsciiCanvas';

export type AsciiEmblemKind = 'shield' | 'earth' | 'brain' | 'lock' | 'guardian' | 'bridge';
export type AsciiEmblemStatus = 'active' | 'normal' | 'review' | 'technical';

const STATUS_TONE_MAP: Record<AsciiEmblemStatus, AsciiTone> = {
  active: 'cyan',
  normal: 'teal',
  review: 'amber',
  technical: 'rose',
};

function paintTemplate(
  buf: AsciiBuffer,
  topRow: number,
  cStart: number,
  lines: readonly string[],
  classify: (ch: string, rowOffset: number, colOffset: number) => AsciiTone,
) {
  lines.forEach((line, rOff) => {
    for (let cOff = 0; cOff < line.length; cOff++) {
      const ch = line[cOff];
      if (ch === ' ') continue;
      buf.set(topRow + rOff, cStart + cOff, ch, classify(ch, rOff, cOff));
    }
  });
}

/* ============================================================================
   1. SCULPTED ARTWORK TEMPLATES (STRICT 1CH BMP CHARACTERS ONLY)
   ============================================================================ */

const SHIELD_ART = [
  '   · ╭────▲────╮ ·   ',
  ' ╭───╯ ░▒▓█▓▒░ ╰───╮ ',
  ' │ ╔═══╧══╦══╧═══╗ │ ',
  ' │ ║ ░▒▓  ║  ▓▒░ ║ │ ',
  ' ╰╮║ ───══◈══─── ║╭╯ ',
  '  ╲║  ░▒▓ ║ ▓▒░  ║╱  ',
  '   ╲╲  ░▒ ║ ▒░  ╱╱   ',
  '    ╲╲  · ║ ·  ╱╱    ',
  '     ╰─╲  ▼  ╱─╯     ',
  '        ╰───╯        ',
] as const;

const BRAIN_ART = [
  '    ╭─────╮   ╭─────╮    ',
  '  ╭─╯░▒▓╭─╯ │ ╰─╮▓▒░╰─╮  ',
  ' ╭╯░▒╭──╯ · │ · ╰──╮▒░╰╮ ',
  '╭╯▒▓╭╯ ◉──══╪══──◉ ╰╮▓▒╰╮',
  '│░▒▓│ ╭──╮  │  ╭──╮ │▓▒░│',
  '╰╮▒▓╰─╯◈ ├──╪──┤ ◈╰─╯▓▒╭╯',
  ' ╰╮░▒╭───╯  │  ╰───╮▒░╭╯ ',
  '  ╰─╮╰──┬───┴───┬──╯╭─╯  ',
  '    ╰───┤ ╔═◈═╗ ├───╯    ',
  '        ╰─╨───╨─╯        ',
] as const;

const LOCK_ART = [
  '     ╭═════════╮     ',
  '    ╭╯ ╭─────╮ ╰╮    ',
  '    ║  │ ·◈· │  ║    ',
  '  ╔═╩══╧═════╧══╩═╗  ',
  '  ║ ░▒▓  ╭─╮  ▓▒░ ║  ',
  '  ║ ░▒▓  ╰┬╯  ▓▒░ ║  ',
  '  ║ ───═══╪═══─── ║  ',
  '  ║ [ECDSA│P-256] ║  ',
  '  ╚═══════╧═══════╝  ',
  '                     ',
] as const;

const GUARDIAN_ART = [
  '        ╭───▲───╮        ',
  '     ╭──╯ ╭─◉─╮ ╰──╮     ',
  '     ╰──╮ ╰───╯ ╭──╯     ',
  '  ╭═════╧═══╦═══╧═════╮  ',
  '  │         ║         │  ',
  ' ╱ ╲        ║        ╱ ╲ ',
  '╚═══╝     ╭─╫─╮     ╚═══╝',
  ' [AI]     │ ◈ │     [HUM]',
  '          ╰─╨─╯          ',
  '       ╚═════════╝       ',
] as const;

const BRIDGE_ART = [
  '    ▲               ▲    ',
  '   ╔╩╗   ╭──◈──╮   ╔╩╗   ',
  '  ╱║ ║╲ ╭╯ · · ╰╮ ╱║ ║╲  ',
  ' ╱ ║ ║ ╲╯       ╰╱ ║ ║ ╲ ',
  '═══╬═╬══════◈══════╬═╬═══',
  '───╨─╨─────────────╨─╨───',
  '  [APP]   ╭───╮   [PSP]  ',
  '  CLIENT  │409│   BANK   ',
  ' ─────────┴───┴───────── ',
  '  · ~ · UNTOUCHED · ~ ·  ',
] as const;

const EARTH_GLOBE_MASK = [
  '.......#####...............########.',
  '....##########....###....###########',
  '...###########...#####..############',
  '...#########.....#####..############',
  '....#######.......###...###########.',
  '.....######........########.######..',
  '......####.........#######...####...',
  '........###........######.....###...',
  '.........####......#####.......#....',
  '.........#####.....####.........##..',
  '.........#####.....###..........###.',
  '..........####.....##............##.',
  '..........###......#.............#..',
  '...........##.......................',
  '...........#........................',
  '....................................',
  '....................................',
  '...##########..........#########....',
] as const;

const EARTH_LAND_CHARS = ['+', '*', '#', '@'] as const;

function sampleEarthLand(latRad: number, lonRad: number): boolean {
  const normLon =
    ((((lonRad + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
  const normLat = (Math.PI / 2 - latRad) / Math.PI;
  const r = Math.max(
    0,
    Math.min(EARTH_GLOBE_MASK.length - 1, Math.floor(normLat * EARTH_GLOBE_MASK.length)),
  );
  const c = Math.max(0, Math.min(35, Math.floor(normLon * 36)));
  return EARTH_GLOBE_MASK[r][c] === '#';
}

/* ============================================================================
   2. INDIVIDUAL EMBLEM SCULPTURE PAINTERS
   ============================================================================ */

function drawShieldSculpture(
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  const cStart = cx - 10;
  const scanRowOff = 1 + (Math.floor(t * 5) % 8);

  paintTemplate(buf, topRow, cStart, SHIELD_ART, (ch, rOff) => {
    if (rOff === scanRowOff) return 'glow';
    if ('░▒▓'.includes(ch)) return 'violet';
    if ('╔╗╚╝═║╬╦╩╧'.includes(ch)) return accent;
    if ('◈▲▼█'.includes(ch)) return 'glow';
    if ('·'.includes(ch)) return 'dust';
    return 'line';
  });

  // Flanking scan cursors & reactive central crest
  const scanRow = topRow + scanRowOff;
  if (scanRowOff >= 1 && scanRowOff <= 7) {
    buf.set(scanRow, cx - 9, '▶', accent);
    buf.set(scanRow, cx + 9, '◀', accent);
  }

  const crest = ['◈', '✓', '◉', '◈'][Math.floor(t * 3) % 4];
  buf.set(topRow + 4, cx, crest, 'glow');

  // Outer deflecting kinetic sparks
  const sparkPos = Math.floor(t * 4) % 4;
  const sparkCols = [
    [topRow + 2, cx - 10, '*'],
    [topRow + 3, cx + 10, '+'],
    [topRow + 6, cx - 9, '·'],
    [topRow + 5, cx + 9, '*'],
  ] as const;
  const [sr, sc, sg] = sparkCols[sparkPos];
  buf.set(sr, sc, sg, accent);
}

function drawEarthSculpture(
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  const cy = topRow + 4.8;
  const rx = 9.0;
  const ry = 3.9;
  const phase = 1.6 + t * 0.62;
  const tilt = 0.23;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  // Orbiting satellite back-arc (behind globe)
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + t * 0.85;
    if (Math.sin(a) >= 0) continue; // front drawn after globe
    const ox = Math.round(cx + Math.cos(a) * 12.2);
    const oy = Math.round(cy + Math.sin(a) * 2.0 - Math.cos(a) * 1.0);
    const nx = (ox - cx) / rx;
    const ny = (oy - cy) / ry;
    if (nx * nx + ny * ny > 1.04) {
      buf.set(oy, ox, i % 2 === 0 ? '·' : '─', 'dust');
    }
  }

  // Axis pins
  buf.set(Math.round(cy - ry - 0.9), cx, '▲', accent);
  buf.set(Math.round(cy + ry + 0.9), cx, '▼', accent);

  // Sphere surface + continents + rim
  for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
    const ny = (r - cy) / ry;
    for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
      const nx = (c - cx) / rx;
      const distSq = nx * nx + ny * ny;
      if (distSq > 1.0) continue;

      const nz = Math.sqrt(Math.max(0, 1.0 - distSq));
      if (distSq > 0.84) {
        buf.set(r, c, nz < 0.22 ? ':' : '·', accent);
        continue;
      }

      const ty = ny * cosT - nz * sinT;
      const tz = ny * sinT + nz * cosT;
      const lat = Math.asin(Math.max(-1, Math.min(1, -ty)));
      const lon = Math.atan2(nx, tz) + phase;

      const isLand = sampleEarthLand(lat, lon);
      const lum = Math.max(0.15, Math.min(1.0, nx * -0.32 + ny * -0.22 + nz * 0.92));

      if (isLand) {
        const gIdx = Math.min(EARTH_LAND_CHARS.length - 1, Math.floor(lum * EARTH_LAND_CHARS.length));
        buf.set(r, c, EARTH_LAND_CHARS[gIdx], lum > 0.68 ? 'teal' : accent);
      } else if (Math.abs(lat) < 0.14) {
        buf.set(r, c, '─', 'dust');
      } else if (Math.abs((lon * 180) / Math.PI) % 45 < 8) {
        buf.set(r, c, '·', 'dust');
      } else {
        buf.set(r, c, '.', 'dust');
      }
    }
  }

  // Orbiting satellite front-arc & dual glowing trust satellites
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + t * 0.85;
    if (Math.sin(a) < 0) continue;
    const ox = Math.round(cx + Math.cos(a) * 12.2);
    const oy = Math.round(cy + Math.sin(a) * 2.0 - Math.cos(a) * 1.0);
    buf.set(oy, ox, i % 3 === 0 ? '─' : '·', 'line');
  }

  const sat1Angle = t * 1.25;
  const s1x = Math.round(cx + Math.cos(sat1Angle) * 12.2);
  const s1y = Math.round(cy + Math.sin(sat1Angle) * 2.0 - Math.cos(sat1Angle) * 1.0);
  buf.set(s1y, s1x, '◈', 'glow');

  const sat2Angle = sat1Angle + Math.PI;
  const s2x = Math.round(cx + Math.cos(sat2Angle) * 12.2);
  const s2y = Math.round(cy + Math.sin(sat2Angle) * 2.0 - Math.cos(sat2Angle) * 1.0);
  buf.set(s2y, s2x, '●', 'teal');
}

function drawBrainSculpture(
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  const cStart = cx - 12;
  const pulse = Math.floor(t * 7);

  paintTemplate(buf, topRow, cStart, BRAIN_ART, (ch, _rOff, cOff) => {
    if ('░▒▓'.includes(ch)) return cOff < 12 ? 'cyan' : 'violet';
    if ('╔╗╚╝═╨╪'.includes(ch)) return accent;
    if ('◉◈'.includes(ch)) return 'glow';
    if ('·'.includes(ch)) return 'dust';
    return 'line';
  });

  // Animated synaptic pulse crossing the corpus callosum bridges
  const hop = pulse % 7;
  buf.set(topRow + 3, cx - 3 + hop, '●', 'glow');
  buf.set(topRow + 5, cx + 3 - hop, '●', 'teal');

  // Alternating cortical lobes activation
  const leftLit = pulse % 2 === 0;
  buf.set(topRow + 3, cStart + 7, leftLit ? '◈' : '◉', leftLit ? 'glow' : 'cyan');
  buf.set(topRow + 3, cStart + 17, leftLit ? '◉' : '◈', leftLit ? 'teal' : 'glow');
  buf.set(topRow + 5, cStart + 7, leftLit ? '◉' : '◈', leftLit ? 'amber' : 'glow');
  buf.set(topRow + 5, cStart + 17, leftLit ? '◈' : '◉', leftLit ? 'glow' : 'amber');
  buf.set(topRow + 8, cx, pulse % 3 === 0 ? '◉' : '◈', 'glow');
}

function drawLockSculpture(
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  const cStart = cx - 10;
  const pulse = Math.floor(t * 5);

  paintTemplate(buf, topRow, cStart, LOCK_ART, (ch) => {
    if ('░▒▓'.includes(ch)) return 'violet';
    if ('╔╗╚╝═║╩╧╪'.includes(ch)) return accent;
    if ('◈'.includes(ch)) return 'glow';
    if ('ECDSA│P-256[]'.includes(ch)) return 'label';
    if ('·'.includes(ch)) return 'dust';
    return 'line';
  });

  // Pulsing keyhole core + opposing P-256 verification bolts
  buf.set(topRow + 2, cx, pulse % 2 === 0 ? '◈' : '◉', 'glow');
  buf.set(topRow + 5, cx, pulse % 2 === 0 ? '┬' : '◈', 'teal');

  const slide = pulse % 5;
  buf.set(topRow + 6, cx - 5 + slide, '●', 'teal');
  buf.set(topRow + 6, cx + 5 - slide, '●', accent);

  const hex = (((pulse * 0x45d9f3b) >>> 0) & 0xffffffff)
    .toString(16)
    .toUpperCase()
    .padStart(8, '0');
  buf.text(topRow + 9, cx - 7, `· ${hex.slice(0, 4)} : ${hex.slice(4, 8)} ·`, 'teal');
}

function drawGuardianSculpture(
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  const cStart = cx - 12;
  const pulse = Math.floor(t * 4);

  paintTemplate(buf, topRow, cStart, GUARDIAN_ART, (ch, _rOff, cOff) => {
    if ('╔╗╚╝═║╦╬╫╨╧'.includes(ch)) return accent;
    if ('◉◈▲'.includes(ch)) return 'glow';
    if ('[AI]'.includes(ch) && cOff < 5) return 'cyan';
    if ('[HUM]'.includes(ch) && cOff > 19) return 'teal';
    return 'line';
  });

  // Scanning guardian iris across eye aperture (cx - 1 .. cx + 1)
  const scanOffset = [-1, 0, 1, 0][pulse % 4];
  buf.set(topRow + 1, cx - 1, '─', accent);
  buf.set(topRow + 1, cx, '─', accent);
  buf.set(topRow + 1, cx + 1, '─', accent);
  buf.set(topRow + 1, cx + scanOffset, '◉', 'glow');

  // Balance beam evidence packets flowing from [AI] and [HUM] to fulcrum
  const beamHop = pulse % 6;
  buf.set(topRow + 3, cx - 7 + beamHop, '●', 'cyan');
  buf.set(topRow + 3, cx + 7 - beamHop, '●', 'teal');
  buf.set(topRow + 7, cx, pulse % 2 === 0 ? '◈' : '✓', 'glow');
}

function drawBridgeSculpture(
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  const cStart = cx - 12;
  const pulse = Math.floor(t * 7);

  paintTemplate(buf, topRow, cStart, BRIDGE_ART, (ch, _rOff, cOff) => {
    if ('╔╗╚╝═║╬╩╨'.includes(ch)) return accent;
    if ('◈▲'.includes(ch)) return 'glow';
    if (cOff <= 7 && '[APP]CLIENT'.includes(ch)) return 'cyan';
    if (cOff >= 17 && '[PSP]BANK'.includes(ch)) return 'teal';
    if ('409│'.includes(ch)) return 'amber';
    if ('·~'.includes(ch)) return 'dust';
    return 'line';
  });

  // Live packet relay on suspension deck (forward) and return lane (ack)
  const forwardCol = cx - 11 + (pulse % 23);
  const returnCol = cx + 11 - ((pulse + 4) % 23);
  buf.set(topRow + 4, forwardCol, '●', 'glow');
  buf.set(topRow + 5, returnCol, '◈', 'teal');
}

function drawSculpture(
  kind: AsciiEmblemKind,
  buf: AsciiBuffer,
  cx: number,
  topRow: number,
  t: number,
  accent: AsciiTone,
) {
  switch (kind) {
    case 'shield':
      drawShieldSculpture(buf, cx, topRow, t, accent);
      break;
    case 'earth':
      drawEarthSculpture(buf, cx, topRow, t, accent);
      break;
    case 'brain':
      drawBrainSculpture(buf, cx, topRow, t, accent);
      break;
    case 'lock':
      drawLockSculpture(buf, cx, topRow, t, accent);
      break;
    case 'guardian':
      drawGuardianSculpture(buf, cx, topRow, t, accent);
      break;
    case 'bridge':
      drawBridgeSculpture(buf, cx, topRow, t, accent);
      break;
  }
}

/* ============================================================================
   3. DESKTOP RIGHT-HAND TELEMETRY HUD PER EMBLEM
   ============================================================================ */

const EMBLEM_HEADERS: Record<
  AsciiEmblemKind,
  { left: string; right: string; mobile: string; defaultCaption: string }
> = {
  shield: {
    left: '─ AEGIS SHIELD ',
    right: '─ DEFENSE HUD ',
    mobile: '─ AEGIS SHIELD ',
    defaultCaption: 'A E G I S   ·   P R O T E C T I O N',
  },
  earth: {
    left: '─ DIGITAL EARTH ',
    right: '─ GLOBAL MESH ',
    mobile: '─ DIGITAL EARTH ',
    defaultCaption: 'G L O B A L   T R U S T   S P H E R E',
  },
  brain: {
    left: '─ NEURAL CORTEX ',
    right: '─ NG-WINDOW-V1 ',
    mobile: '─ NEURAL BRAIN ',
    defaultCaption: 'E X P L A I N A B L E   C O R T E X',
  },
  lock: {
    left: '─ CRYPTO LOCK ',
    right: '─ KEY REGISTER ',
    mobile: '─ P-256 LOCK ',
    defaultCaption: 'E C D S A   P - 2 5 6   ·   L O C K',
  },
  guardian: {
    left: '─ HUMAN GUARDIAN ',
    right: '─ HITL BALANCE ',
    mobile: '─ HITL GUARDIAN ',
    defaultCaption: 'H U M A N   ·   G U A R D I A N',
  },
  bridge: {
    left: '─ TRUST BRIDGE ',
    right: '─ REST CONTRACT ',
    mobile: '─ API BRIDGE ',
    defaultCaption: 'Z E R O   C O R E   R E P L A C E',
  },
};

function drawDesktopHud(
  kind: AsciiEmblemKind,
  buf: AsciiBuffer,
  t: number,
  accent: AsciiTone,
) {
  const pulse = Math.floor(t * 4);
  switch (kind) {
    case 'shield': {
      buf.text(2, 37, 'ARMOR   : ', 'dust');
      buf.text(2, 47, pulse % 2 === 0 ? 'ACTIVE ◈' : 'ACTIVE ◉', accent);
      buf.text(3, 37, 'DOM_SRI :', 'dust');
      buf.bar(3, 47, 9, 0.78 + 0.18 * Math.sin(t * 1.9), 'teal', 'dust');
      buf.text(4, 37, 'CSP_LOCK: ', 'dust');
      buf.text(4, 47, 'ENFORCED', 'teal');
      buf.text(5, 37, 'KEY_ISO : ', 'dust');
      buf.text(5, 47, 'P-256 LOCK', 'cyan');
      buf.hline(6, 37, 55, '─', 'dust');
      buf.text(7, 37, 'VEL_SCAN:', 'dust');
      buf.bar(7, 47, 9, 0.56 + 0.34 * Math.cos(t * 2.3), accent, 'dust');
      buf.text(9, 37, '[NOOSSHIELD + PULSE]', 'violet');
      buf.text(10, 37, 'PSP_CORE: UNTOUCHED', 'teal');
      break;
    }
    case 'earth': {
      const lonDeg = String(Math.floor(t * 24) % 360).padStart(3, '0');
      buf.text(2, 37, 'ROTATION: ', 'dust');
      buf.text(2, 47, `${lonDeg}° LON`, 'cyan');
      buf.text(3, 37, 'ORBIT   : ', 'dust');
      buf.text(3, 47, '02 SAT SYNC', 'teal');
      buf.text(4, 37, 'LAT_GRID:', 'dust');
      buf.bar(4, 47, 9, 0.7 + 0.2 * Math.sin(t * 1.7), 'cyan', 'dust');
      buf.text(5, 37, 'TRUST_IO:', 'dust');
      buf.bar(5, 47, 9, 0.8 + 0.14 * Math.cos(t * 1.5), 'teal', 'dust');
      buf.hline(6, 37, 55, '─', 'dust');
      buf.text(7, 37, 'ANCHOR  : ', 'dust');
      buf.text(7, 47, 'ECDSA P256', 'label');
      buf.text(9, 37, '[OMNI-CHECKOUT MESH]', 'cyan');
      buf.text(10, 37, 'SCOPE   : ZERO-REPL', 'teal');
      break;
    }
    case 'brain': {
      const pNorm = 0.2 + 0.14 * Math.sin(t * 0.9);
      const pRev = 0.62 + 0.16 * Math.cos(t * 0.9);
      const pTech = Math.max(0.08, 1 - pNorm - pRev);
      buf.text(2, 37, 'MODEL   : ', 'dust');
      buf.text(2, 47, 'ng-win-v1', 'cyan');
      buf.text(3, 37, 'TEMP    : ', 'dust');
      buf.text(3, 47, 'T = 1.25', 'violet');
      buf.hline(4, 37, 55, '─', 'dust');
      buf.text(5, 37, 'NORMAL  :', 'dust');
      buf.bar(5, 47, 9, pNorm, 'teal', 'dust');
      buf.text(6, 37, 'REVIEW  :', 'dust');
      buf.bar(6, 47, 9, pRev, 'amber', 'dust');
      buf.text(7, 37, 'TECH    :', 'dust');
      buf.bar(7, 47, 9, pTech, 'rose', 'dust');
      buf.text(9, 37, 'SYNAPSE : ', 'dust');
      buf.text(9, 47, 'EXPLAIN ◈', 'glow');
      buf.text(10, 37, 'HITL    : >=5 SIGNED', 'teal');
      break;
    }
    case 'lock': {
      const digest = (((pulse * 0x45d9f3b) >>> 0) & 0xffffffff)
        .toString(16)
        .toUpperCase()
        .padStart(8, '0');
      buf.text(2, 37, 'CURVE   : ', 'dust');
      buf.text(2, 47, 'prime256v1', 'cyan');
      buf.text(3, 37, 'EXTRACT : ', 'dust');
      buf.text(3, 47, 'FALSE', 'teal');
      buf.text(4, 37, 'CANON   : ', 'dust');
      buf.text(4, 47, '10/10 FLD', 'label');
      buf.text(5, 37, 'DIGEST  : ', 'dust');
      buf.text(5, 47, `0x${digest.slice(0, 8)}`, 'violet');
      buf.hline(6, 37, 55, '─', 'dust');
      buf.text(7, 37, 'SIGN_OK :', 'dust');
      buf.bar(7, 47, 9, 0.72 + 0.24 * Math.sin(t * 1.8), 'teal', 'dust');
      buf.text(9, 37, '[NON_EXTRACTABLE]', 'teal');
      buf.text(10, 37, 'POLICY  : 1 KEY/ACCT', 'dust');
      break;
    }
    case 'guardian': {
      buf.text(2, 37, 'AI_ROLE : ', 'dust');
      buf.text(2, 47, 'ADVISORY', 'cyan');
      buf.text(3, 37, 'DECIDE  : ', 'dust');
      buf.text(3, 47, 'HUMAN ONLY', 'teal');
      buf.text(4, 37, 'QUORUM  : ', 'dust');
      buf.text(4, 47, '>=5 SIGNED', 'label');
      buf.text(5, 37, 'WINDOW  : ', 'dust');
      buf.text(5, 47, '15m SNAP', 'violet');
      buf.hline(6, 37, 55, '─', 'dust');
      buf.text(7, 37, 'AUDIT   :', 'dust');
      buf.bar(7, 47, 9, 0.76 + 0.18 * Math.cos(t * 1.4), 'teal', 'dust');
      buf.text(9, 37, '[TT 53/2026 ALIGNED]', 'teal');
      buf.text(10, 37, 'OWNER   : HUMAN OPS', 'dust');
      break;
    }
    case 'bridge': {
      buf.text(2, 37, 'OPS     : ', 'dust');
      buf.text(2, 47, '6-OP REST', 'cyan');
      buf.text(3, 37, 'GUARD   : ', 'dust');
      buf.text(3, 47, 'HTTP 409', 'amber');
      buf.text(4, 37, 'SIGN    : ', 'dust');
      buf.text(4, 47, 'HMAC-256', 'violet');
      buf.hline(5, 37, 55, '─', 'dust');
      buf.text(6, 37, 'STREAM  :', 'dust');
      buf.bar(6, 47, 9, 0.58 + 0.34 * Math.sin(t * 2.1), 'cyan', 'dust');
      buf.text(8, 37, 'PSP_CORE: ', 'dust');
      buf.text(8, 47, 'ZERO-REPL', 'teal');
      buf.text(10, 37, 'CONTRACT: IN_DEV', 'label');
      break;
    }
  }
}

/* ============================================================================
   4. RESPONSIVE BUFFER BUILDERS & UNIFIED COMPONENT
   ============================================================================ */

function buildEmblemCompact(
  kind: AsciiEmblemKind,
  t: number,
  caption: string,
  accent: AsciiTone,
): AsciiBuffer {
  const rows = 13;
  const cols = 29;
  const buf = createAsciiBuffer(rows, cols);
  drawSculpture(kind, buf, 14, 1, t, accent);
  buf.centerText(rows - 1, caption, 'label');
  return buf;
}

function buildEmblemMobile(
  kind: AsciiEmblemKind,
  t: number,
  caption: string,
  accent: AsciiTone,
): AsciiBuffer {
  const rows = 13;
  const cols = 34;
  const buf = createAsciiBuffer(rows, cols);
  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.text(0, 2, EMBLEM_HEADERS[kind].mobile, accent);
  drawSculpture(kind, buf, 17, 1, t, accent);
  buf.centerText(rows - 1, ` ${caption} `, 'label');
  return buf;
}

function buildEmblemDesktop(
  kind: AsciiEmblemKind,
  t: number,
  caption: string,
  accent: AsciiTone,
): AsciiBuffer {
  const rows = 14;
  const cols = 58;
  const buf = createAsciiBuffer(rows, cols);
  const hdr = EMBLEM_HEADERS[kind];

  buf.roundBox(0, 0, cols, rows, 'dust');
  buf.vline(35, 1, rows - 2, '│', 'dust');
  buf.set(0, 35, '┬', 'dust');
  buf.set(rows - 1, 35, '┴', 'dust');
  buf.text(0, 2, hdr.left, accent);
  buf.text(0, 37, hdr.right, 'line');

  drawSculpture(kind, buf, 17, 2, t, accent);
  drawDesktopHud(kind, buf, t, accent);
  buf.centerText(rows - 1, ` ${caption} `, 'label');
  return buf;
}

export const AsciiEmblem = memo(function AsciiEmblem({
  kind,
  caption,
  status = 'active',
  size = 'sm',
  compact = false,
  active = true,
}: {
  kind: AsciiEmblemKind;
  caption?: string;
  status?: AsciiEmblemStatus;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  compact?: boolean;
  active?: boolean;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(15, active);
  const accent = STATUS_TONE_MAP[status];
  const resolvedCaption = caption ?? EMBLEM_HEADERS[kind].defaultCaption;

  const activeBuffer = useMemo(() => {
    if (compact) return buildEmblemCompact(kind, t, resolvedCaption, accent);
    return isMobile
      ? buildEmblemMobile(kind, t, resolvedCaption, accent)
      : buildEmblemDesktop(kind, t, resolvedCaption, accent);
  }, [kind, compact, isMobile, t, resolvedCaption, accent]);

  return <AsciiCanvas buffer={activeBuffer} size={compact || !isMobile ? size : 'xs'} />;
});

export interface EmblemWrapperProps {
  caption?: string;
  status?: AsciiEmblemStatus;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  compact?: boolean;
  active?: boolean;
}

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
