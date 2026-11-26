import { memo, useMemo } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import type { HomeMessages } from '../../types/i18n';
import { useAsciiTime } from './AsciiAnimationEngine';

type TrustNodeItem = HomeMessages['hero']['diagram']['nodes'][number];
import {
  type AsciiBuffer,
  AsciiBufferPre,
  type AsciiTone,
  createAsciiBuffer,
  useIsMobileAsciiViewport,
} from './AsciiCanvas';

/* ============================================================================
   UNIFIED PURE-ASCII INTERACTIVE TRUST NETWORK + 3D EARTH TOPOLOGY
   ============================================================================ */

const EARTH_LAND_MASK = [
  '........#######................##########...',
  '.....#############......###...#############.',
  '....###############....#####..#############.',
  '....###########.......######..#############.',
  '.....#########.........####...############..',
  '......#######..........#########.#######....',
  '........#####...........########...#####....',
  '.........####............#######.....###....',
  '..........#####.........######........#.....',
  '..........#######.......#####..........##...',
  '...........#######......####..........###...',
  '...........######.......###............##...',
  '............#####.......##.............###..',
  '............####........#...............##..',
  '.............###............................',
  '.............##.............................',
  '..............#.............................',
  '............................................',
  '............................................',
  '....###########............###########......',
  '..################......#################...',
  '............................................',
] as const;

const SHADE_CHARS = ['.', ':', '+', '*', '#'] as const;

function sampleEarth(latRad: number, lonRad: number): boolean {
  const normLon =
    ((((lonRad + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
  const normLat = (Math.PI / 2 - latRad) / Math.PI;
  const r = Math.max(
    0,
    Math.min(EARTH_LAND_MASK.length - 1, Math.floor(normLat * EARTH_LAND_MASK.length)),
  );
  const c = Math.max(0, Math.min(43, Math.floor(normLon * 44)));
  return EARTH_LAND_MASK[r][c] === '#';
}

function paintRotatingEarth(
  buf: AsciiBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rxOrbit: number,
  ryOrbit: number,
  t: number,
) {
  const phase = 1.85 + t * 0.46;
  const tilt = 0.24;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  // Outer dashed orbital ellipse + 2 orbiting satellites (clipped strictly inside inner canvas)
  const inBounds = (r: number, c: number) =>
    r >= 1 && r <= buf.rows - 2 && c >= 1 && c <= buf.cols - 2;

  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const oc = Math.round(cx + Math.cos(a) * rxOrbit);
    const or = Math.round(cy + Math.sin(a) * ryOrbit);
    if (i % 2 === 0 && inBounds(or, oc)) {
      buf.set(or, oc, '·', 'dust');
    }
  }

  const sat1A = t * 0.85;
  const sat2A = sat1A + Math.PI;
  const s1r = Math.round(cy + Math.sin(sat1A) * ryOrbit);
  const s1c = Math.round(cx + Math.cos(sat1A) * rxOrbit);
  const s2r = Math.round(cy + Math.sin(sat2A) * ryOrbit);
  const s2c = Math.round(cx + Math.cos(sat2A) * rxOrbit);
  if (inBounds(s1r, s1c)) buf.set(s1r, s1c, '◈', 'glow');
  if (inBounds(s2r, s2c)) buf.set(s2r, s2c, '●', 'teal');

  // Meridian reticle ticks
  const ticks: Array<[number, number]> = [
    [Math.round(cy - ryOrbit), cx],
    [Math.round(cy + ryOrbit), cx],
    [cy, Math.round(cx - rxOrbit)],
    [cy, Math.round(cx + rxOrbit)],
  ];
  ticks.forEach(([tr, tc]) => {
    if (inBounds(tr, tc)) buf.set(tr, tc, '┼', 'dust');
  });

  // 3D Sphere projection
  for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
    if (r < 1 || r > buf.rows - 2) continue;
    const ny = (r - cy) / ry;
    for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
      if (c < 1 || c > buf.cols - 2) continue;
      const nx = (c - cx) / rx;
      const distSq = nx * nx + ny * ny;
      if (distSq > 1.0) continue;

      const nz = Math.sqrt(Math.max(0, 1.0 - distSq));
      if (distSq > 0.88) {
        buf.set(r, c, nz < 0.22 ? ':' : '·', 'line');
        continue;
      }

      const ty = ny * cosTilt - nz * sinTilt;
      const tz = ny * sinTilt + nz * cosTilt;
      const lat = Math.asin(Math.max(-1, Math.min(1, -ty)));
      const lon = Math.atan2(nx, tz) + phase;

      const isLand = sampleEarth(lat, lon);
      const lum = Math.max(0.12, Math.min(1.0, nx * -0.32 + ny * -0.22 + nz * 0.91));

      if (isLand) {
        const idx = Math.min(SHADE_CHARS.length - 1, Math.max(1, Math.floor(lum * SHADE_CHARS.length)));
        buf.set(r, c, SHADE_CHARS[idx], lum > 0.72 ? 'teal' : 'cyan');
      } else {
        const degLat = Math.abs((lat * 180) / Math.PI);
        const degLon = Math.abs((((lon * 180) / Math.PI) % 360 + 360) % 360);
        if (degLat < 3.4) {
          buf.set(r, c, '─', 'dust');
        } else if (degLat % 30 < 3.5 || degLon % 30 < 3.8) {
          buf.set(r, c, '.', 'dust');
        }
      }
    }
  }
}

function clearRect(buf: AsciiBuffer, r: number, c: number, w: number, h: number) {
  for (let ri = r; ri < r + h; ri++) {
    for (let ci = c; ci < c + w; ci++) {
      buf.set(ri, ci, ' ', 'dust');
    }
  }
}

interface ConduitPoint {
  r: number;
  c: number;
  ch: string;
}

function traceConduitPath(r1: number, c1: number, r2: number, c2: number): ConduitPoint[] {
  const dr = r2 - r1;
  const dc = c2 - c1;
  const steps = Math.max(Math.abs(dr), Math.abs(dc), 1);
  const points: ConduitPoint[] = [];
  let prevR = r1;
  let prevC = c1;

  for (let s = 1; s < steps; s++) {
    const ratio = s / steps;
    const nr = Math.round(r1 + dr * ratio);
    const nc = Math.round(c1 + dc * ratio);
    const stepDr = nr - prevR;
    const stepDc = nc - prevC;

    let ch = '─';
    if (stepDr === 0) {
      ch = '─';
    } else if (stepDc === 0) {
      ch = '│';
    } else if (stepDr * stepDc > 0) {
      ch = '╲';
    } else {
      ch = '╱';
    }
    points.push({ r: nr, c: nc, ch });
    prevR = nr;
    prevC = nc;
  }
  return points;
}

function paintConduit(
  buf: AsciiBuffer,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  isSelected: boolean,
  isRoadmap: boolean,
  t: number,
  phaseOffset: number,
) {
  const path = traceConduitPath(r1, c1, r2, c2);
  if (path.length === 0) return;

  path.forEach((pt, idx) => {
    const dashGlyph = isRoadmap && idx % 2 === 1 ? '·' : isSelected ? (pt.ch === '─' ? '═' : pt.ch === '│' ? '║' : pt.ch) : pt.ch;
    const tone: AsciiTone = isSelected ? 'cyan' : isRoadmap ? 'dust' : 'line';
    buf.set(pt.r, pt.c, dashGlyph, tone);
  });

  if (isSelected) {
    const pulsePos = Math.floor(t * 10 + phaseOffset) % path.length;
    const tailPos = (pulsePos + path.length - 1) % path.length;
    buf.set(path[tailPos].r, path[tailPos].c, '●', 'teal');
    buf.set(path[pulsePos].r, path[pulsePos].c, '◈', 'glow');
  } else if (!isRoadmap) {
    const idlePos = Math.floor(t * 4 + phaseOffset * 3) % path.length;
    buf.set(path[idlePos].r, path[idlePos].c, '●', 'cyan');
  }
}

interface NodeSlot {
  id: TrustNodeItem['id'];
  r: number;
  c: number;
  w: number;
  h: number;
  portR: number;
  portC: number;
  coreR: number;
  coreC: number;
  portGlyph: string;
  spec: string;
  statusTag: string;
}

const DESKTOP_ROWS = 31;
const DESKTOP_COLS = 105;

const DESKTOP_SLOTS: readonly NodeSlot[] = [
  {
    id: 'devices',
    r: 2,
    c: 3,
    w: 37,
    h: 5,
    portR: 6,
    portC: 28,
    coreR: 11,
    coreC: 40,
    portGlyph: '┬',
    spec: 'ECDSA P-256',
    statusTag: '[AVAIL]',
  },
  {
    id: 'enterprise-app',
    r: 2,
    c: 65,
    w: 37,
    h: 5,
    portR: 6,
    portC: 76,
    coreR: 11,
    coreC: 64,
    portGlyph: '┬',
    spec: 'HTTP 409 GUARD',
    statusTag: '[IN_DEV]',
  },
  {
    id: 'protection',
    r: 18,
    c: 3,
    w: 37,
    h: 5,
    portR: 18,
    portC: 28,
    coreR: 15,
    coreC: 40,
    portGlyph: '┴',
    spec: 'DOM SRI + BIN',
    statusTag: '[ROADMAP]',
  },
  {
    id: 'fraudops',
    r: 18,
    c: 65,
    w: 37,
    h: 5,
    portR: 18,
    portC: 76,
    coreR: 15,
    coreC: 64,
    portGlyph: '┴',
    spec: 'SOFTMAX T=1.25',
    statusTag: '[AVAIL]',
  },
  {
    id: 'psp',
    r: 24,
    c: 34,
    w: 37,
    h: 5,
    portR: 24,
    portC: 52,
    coreR: 16,
    coreC: 52,
    portGlyph: '┴',
    spec: 'ZERO-REPL RAIL',
    statusTag: '[ROADMAP]',
  },
];

const CORE_ART_DESKTOP = [
  '      ╭═══════════╮      ',
  '╭───╯ ◈ NOOSGUARD ◈ ╰───╮',
  '│  ╔═════════════════╗  │',
  '◈  ║  TRUST   LAYER  ║  ◈',
  '│  ╚═════════════════╝  │',
  '╰───╮ P-256 · NG-V1 ╭───╯',
  '      ╰═══════════╯      ',
] as const;

function nodeStatusTone(status: TrustNodeItem['status']): AsciiTone {
  if (status === 'AVAILABLE') return 'teal';
  if (status === 'IN_DEVELOPMENT') return 'cyan';
  return 'violet';
}

function buildDesktopTrustNetwork(
  nodes: readonly TrustNodeItem[],
  selectedId: string,
  t: number,
  locale: 'vi' | 'en',
): AsciiBuffer {
  const buf = createAsciiBuffer(DESKTOP_ROWS, DESKTOP_COLS);
  const pulse = Math.floor(t * 6);
  const lonDeg = String(Math.floor(t * 24) % 360).padStart(3, '0');
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Outer blueprint frame + live header telemetry
  buf.box(0, 0, DESKTOP_COLS, DESKTOP_ROWS, 'dust');
  buf.text(
    0,
    2,
    locale === 'vi'
      ? '─ ◈ NOOSGUARD · MẠNG LƯỚI NIỀM TIN '
      : '─ ◈ NOOSGUARD · UNIFIED TRUST MESH ',
    'cyan',
  );
  buf.text(0, 69, ` [ LIVE EARTH ${lonDeg}° · ECDSA P-256 ] `, 'teal');

  // Layer 1: Rotating 3D ASCII Earth Sphere & Orbiting Satellites
  paintRotatingEarth(buf, 52, 14, 22, 10.2, 31, 13.6, t);

  // Layer 2: Radial Conduits between nodes and central core
  DESKTOP_SLOTS.forEach((slot, idx) => {
    const node = nodeMap.get(slot.id);
    const isSelected = slot.id === selectedId;
    const isRoadmap = node?.status === 'ROADMAP';
    paintConduit(
      buf,
      slot.portR,
      slot.portC,
      slot.coreR,
      slot.coreC,
      isSelected,
      isRoadmap,
      t,
      idx * 2,
    );
  });

  // Layer 3: Central NoosGuard Hexagon Trust Core
  clearRect(buf, 11, 41, 23, 5);
  clearRect(buf, 10, 46, 13, 7);
  CORE_ART_DESKTOP.forEach((line, rOff) => {
    for (let cOff = 0; cOff < line.length; cOff++) {
      const ch = line[cOff];
      if (ch === ' ') continue;
      let tone: AsciiTone = 'cyan';
      if ('╔╗╚╝═║'.includes(ch)) tone = 'teal';
      else if ('◈'.includes(ch)) tone = 'glow';
      else if ('NOOSGUARDTRUSTLAYER'.includes(ch)) tone = 'glow';
      else if ('P-256·NG-V1'.includes(ch)) tone = 'violet';
      else if ('╭╮╰╯─│'.includes(ch)) tone = 'line';
      buf.set(10 + rOff, 40 + cOff, ch, tone);
    }
  });
  buf.set(13, 40, pulse % 2 === 0 ? '◈' : '◉', 'glow');
  buf.set(13, 64, pulse % 2 === 0 ? '◉' : '◈', 'glow');
  buf.set(16, 52, '┬', 'teal');

  // Layer 4: 5 Interactive Node Cards over crisp cleared windows
  DESKTOP_SLOTS.forEach((slot, idx) => {
    const node = nodeMap.get(slot.id);
    if (!node) return;
    const isSelected = node.id === selectedId;
    const stTone = nodeStatusTone(node.status);

    clearRect(buf, slot.r, slot.c, slot.w, slot.h);
    if (isSelected) {
      buf.doubleBox(slot.r, slot.c, slot.w, slot.h, 'glow');
      buf.set(slot.r, slot.c, '◈', 'glow');
      buf.set(slot.r, slot.c + slot.w - 1, '◈', 'glow');
    } else {
      buf.box(slot.r, slot.c, slot.w, slot.h, 'line');
    }

    // Connection port pin matching the conduit
    buf.set(slot.portR, slot.portC, isSelected ? '◈' : slot.portGlyph, isSelected ? 'glow' : 'cyan');

    // Line 1: Status Dot + Node Label
    buf.set(slot.r + 1, slot.c + 2, isSelected ? '◉' : '●', stTone);
    buf.text(slot.r + 1, slot.c + 4, node.label.slice(0, 31), isSelected ? 'glow' : 'label');

    // Line 2: Technical Role
    buf.text(slot.r + 2, slot.c + 4, node.role.slice(0, 31), 'dust');

    // Line 3: Mini Live Telemetry Bar + Spec + Status Pill
    const meterRatio = isSelected
      ? 0.72 + 0.24 * Math.sin(t * 2.2 + idx)
      : node.status === 'ROADMAP'
        ? 0.25 + 0.12 * Math.cos(t * 1.4 + idx)
        : 0.45 + 0.25 * Math.sin(t * 1.6 + idx);
    buf.bar(slot.r + 3, slot.c + 2, 6, meterRatio, isSelected ? stTone : 'line', 'dust');
    buf.text(slot.r + 3, slot.c + 9, slot.spec.slice(0, 17), isSelected ? 'cyan' : 'dust');
    buf.text(
      slot.r + 3,
      slot.c + slot.w - slot.statusTag.length - 2,
      slot.statusTag,
      isSelected ? stTone : 'dust',
    );
  });

  // Footer live mesh readout
  const activeNode = nodeMap.get(selectedId) ?? nodes[0];
  const activeTag = activeNode ? activeNode.id.toUpperCase() : 'DEVICES';
  buf.centerText(
    DESKTOP_ROWS - 1,
    ` [ ◈ ACTIVE: ${activeTag} ] ═●═ ${locale === 'vi' ? 'CHỌN Ô TRÊN MẠNG LƯỚI HOẶC THANH DƯỚI' : 'SELECT ANY NODE CARD OR TAB BELOW'} `,
    'cyan',
  );

  return buf;
}

/* ============================================================================
   MOBILE 34x26 PURE ASCII TRUST NETWORK + EARTH TOPOLOGY
   ============================================================================ */

const MOBILE_ROWS = 26;
const MOBILE_COLS = 34;

const CORE_ART_MOBILE = [
  '   ╭═════════════╮   ',
  '╭─╯ ◈ NOOSGUARD ◈ ╰─╮',
  '│ ╔═══════════════╗ │',
  '◈ ║  TRUST LAYER  ║ ◈',
  '│ ╚═══════════════╝ │',
  '╰─╮ P-256 · NG-V1 ╭─╯',
  '   ╰═════════════╯   ',
] as const;

const MOBILE_SHORT_TAG: Record<string, string> = {
  devices: '[AVAIL]',
  'enterprise-app': '[DEV]',
  protection: '[MAP]',
  fraudops: '[AVAIL]',
  psp: '[MAP]',
};

const MOBILE_NODE_ALIAS: Record<'vi' | 'en', Record<string, string>> = {
  vi: {
    devices: 'NoosID · P-256',
    'enterprise-app': 'Ứng dụng · API',
    protection: 'Shield & Pulse',
    fraudops: 'NoosAI · Window',
    psp: 'PSP & Ngân hàng',
  },
  en: {
    devices: 'NoosID · P-256',
    'enterprise-app': 'Enterprise · API',
    protection: 'Shield & Pulse',
    fraudops: 'NoosAI · Window',
    psp: 'PSP & Banking',
  },
};

function buildMobileTrustNetwork(
  nodes: readonly TrustNodeItem[],
  selectedId: string,
  t: number,
  locale: 'vi' | 'en',
): AsciiBuffer {
  const buf = createAsciiBuffer(MOBILE_ROWS, MOBILE_COLS);
  const pulse = Math.floor(t * 5);

  // Earth sphere behind top core (kept strictly inside frame rows 1..7)
  paintRotatingEarth(buf, 17, 4.5, 11, 3.3, 15, 3.6, t);

  // Outer blueprint frame painted cleanly on top
  buf.box(0, 0, MOBILE_COLS, MOBILE_ROWS, 'dust');
  buf.text(0, 2, '─ ◈ TRUST MESH · 3D EARTH ', 'cyan');

  // Compact Central Core (21x7 at r=1..7, c=6..26)
  clearRect(buf, 2, 7, 19, 5);
  CORE_ART_MOBILE.forEach((line, rOff) => {
    for (let cOff = 0; cOff < line.length; cOff++) {
      const ch = line[cOff];
      if (ch === ' ') continue;
      const tone: AsciiTone = 'NOOSGUARDTRUSTLAYER◈'.includes(ch)
        ? 'glow'
        : '╔╗╚╝═║'.includes(ch)
          ? 'teal'
          : 'cyan';
      buf.set(1 + rOff, 6 + cOff, ch, tone);
    }
  });

  // Vertical backbone bus from core into 5 stacked interactive node bars
  buf.hline(8, 1, 16, '─', 'line');
  buf.set(8, 1, '╭', 'cyan');
  buf.set(8, 16, pulse % 2 === 0 ? '◈' : '┴', 'glow');

  nodes.slice(0, 5).forEach((node, idx) => {
    const r = 9 + idx * 3;
    const isSelected = node.id === selectedId;
    const stTone = nodeStatusTone(node.status);
    const shortTag = MOBILE_SHORT_TAG[node.id] ?? '[OK]';
    const shortLabel = MOBILE_NODE_ALIAS[locale][node.id] ?? node.label;

    // Left bus drop rail
    for (let rr = r; rr <= r + 2; rr++) {
      buf.set(rr, 1, rr === r + 1 ? (isSelected ? '◈' : '├') : '│', isSelected ? 'glow' : 'line');
    }

    clearRect(buf, r, 3, 29, 3);
    if (isSelected) {
      buf.doubleBox(r, 3, 29, 3, 'glow');
    } else {
      buf.box(r, 3, 29, 3, 'line');
    }

    buf.set(r + 1, 5, isSelected ? '◉' : '●', stTone);
    const maxLabelLen = 27 - shortTag.length - 4;
    buf.text(r + 1, 7, shortLabel.slice(0, maxLabelLen), isSelected ? 'glow' : 'label');
    buf.text(r + 1, 32 - shortTag.length - 1, shortTag, isSelected ? stTone : 'dust');
  });

  buf.centerText(
    MOBILE_ROWS - 1,
    locale === 'vi' ? ' CHẠM Ô ĐỂ XEM CHI TIẾT ' : ' TAP NODE TO INSPECT ',
    'cyan',
  );
  return buf;
}

export const AsciiTrustNetwork = memo(function AsciiTrustNetwork({
  nodes,
  selectedId,
  onSelect,
  locale,
}: {
  nodes: readonly TrustNodeItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  locale: 'vi' | 'en';
}) {
  const { adminTheme } = usePreferences();
  const isLight = adminTheme === 'light';
  const isMobile = useIsMobileAsciiViewport();
  const t = useAsciiTime(14, true);

  const buffer = useMemo(
    () =>
      isMobile
        ? buildMobileTrustNetwork(nodes, selectedId, t, locale)
        : buildDesktopTrustNetwork(nodes, selectedId, t, locale),
    [isMobile, nodes, selectedId, t, locale],
  );

  const hitRegions = isMobile
    ? nodes.slice(0, 5).map((node, idx) => ({
        node,
        leftPct: (3 / MOBILE_COLS) * 100,
        topPct: ((9 + idx * 3) / MOBILE_ROWS) * 100,
        widthPct: (29 / MOBILE_COLS) * 100,
        heightPct: (3 / MOBILE_ROWS) * 100,
      }))
    : DESKTOP_SLOTS.flatMap((slot) => {
        const node = nodes.find((n) => n.id === slot.id);
        if (!node) return [];
        return [
          {
            node,
            leftPct: (slot.c / DESKTOP_COLS) * 100,
            topPct: (slot.r / DESKTOP_ROWS) * 100,
            widthPct: (slot.w / DESKTOP_COLS) * 100,
            heightPct: (slot.h / DESKTOP_ROWS) * 100,
          },
        ];
      });

  return (
    <div className="ng-ascii-console relative overflow-hidden p-2.5 sm:p-4">
      {/* Subtle Sky-Blue Glow Halo Behind the ASCII Earth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[240px] w-[240px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl sm:h-[320px] sm:w-[320px]"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgba(14, 165, 233, 0.2) 0%, rgba(186, 230, 253, 0.1) 55%, transparent 75%)'
            : 'radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, rgba(14, 165, 233, 0.08) 55%, transparent 75%)',
        }}
      />

      <div className="ng-ascii-scroll relative z-10 min-w-0 max-w-full overflow-x-auto overflow-y-hidden py-0.5 select-none">
        <div className="relative mx-auto w-fit">
          <div aria-hidden="true">
            <AsciiBufferPre
              buffer={buffer}
              size={isMobile ? 'xs' : 'md'}
              align="center"
              fontClassName={
                isMobile
                  ? 'text-[9.5px] leading-[1.22]'
                  : 'text-[6.2px] leading-[1.16] sm:text-[7.2px] md:text-[8.8px] lg:text-[11px] xl:text-[13px]'
              }
            />
          </div>

          {/* Transparent Pixel-Aligned Click Hitboxes Directly Over Each ASCII Node Box */}
          {hitRegions.map(({ node, leftPct, topPct, widthPct, heightPct }) => {
            const isSelected = node.id === selectedId;
            return (
              <button
                key={node.id}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                title={node.label}
                onClick={() => onSelect(node.id)}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                }}
                className={`absolute cursor-pointer transition-colors focus:outline-none ${
                  isSelected
                    ? 'bg-sky-400/[0.04]'
                    : 'hover:bg-sky-400/[0.06]'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
});
