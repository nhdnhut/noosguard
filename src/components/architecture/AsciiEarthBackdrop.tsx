import { useEffect, useMemo, useState } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { useEffectiveReducedMotion } from '../common/MotionPrimitives';

/**
 * Equirectangular continental landmask (18 rows x 36 cols, lat +90..-90, lon -180..+180).
 */
const EARTH_LAND_MASK = [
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
];

const ROWS = 26;
const COLS = 68;
const SHADE_CHARS = ['.', ':', '+', '*', 'o', '#', '@'];

function sampleLand(latRad: number, lonRad: number): boolean {
  const normLon =
    ((((lonRad + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
  const normLat = (Math.PI / 2 - latRad) / Math.PI;
  const r = Math.max(
    0,
    Math.min(EARTH_LAND_MASK.length - 1, Math.floor(normLat * EARTH_LAND_MASK.length)),
  );
  const c = Math.max(0, Math.min(35, Math.floor(normLon * 36)));
  return EARTH_LAND_MASK[r][c] === '#';
}

function renderAsciiEarthFrame(phaseRad: number): string[] {
  const lines: string[] = [];
  const halfR = (ROWS - 1) / 2;
  const halfC = (COLS - 1) / 2;
  const aspectX = 1.08;
  const tilt = 0.24;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  for (let r = 0; r < ROWS; r++) {
    let rowStr = '';
    const ny = (r - halfR) / (ROWS * 0.47);

    for (let c = 0; c < COLS; c++) {
      const nx = ((c - halfC) / (COLS * 0.44)) * aspectX;
      const distSq = nx * nx + ny * ny;

      if (distSq > 1.0) {
        // Subtle orbital ASCII telemetry markers flanking the horizon
        const orbitBand = Math.abs(distSq - 1.18) < 0.05;
        const satAngle = Math.atan2(ny, nx);
        const isSat =
          orbitBand && Math.abs(((satAngle - phaseRad * 1.4 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.14;
        rowStr += isSat ? '◈' : orbitBand && (r + c) % 4 === 0 ? '·' : ' ';
        continue;
      }

      const nz = Math.sqrt(Math.max(0, 1.0 - distSq));
      const ty = ny * cosTilt - nz * sinTilt;
      const tz = ny * sinTilt + nz * cosTilt;
      const lat = Math.asin(Math.max(-1, Math.min(1, -ty)));
      const lon = Math.atan2(nx, tz) + phaseRad;

      const isLand = sampleLand(lat, lon);
      const lum = Math.max(0.12, Math.min(1.0, nx * -0.34 + ny * -0.24 + nz * 0.91));

      if (nz < 0.16) {
        rowStr += ':';
      } else if (isLand) {
        const shadeIdx = Math.min(
          SHADE_CHARS.length - 1,
          Math.max(2, Math.floor(lum * SHADE_CHARS.length)),
        );
        rowStr += SHADE_CHARS[shadeIdx];
      } else {
        const degLat = Math.abs((lat * 180) / Math.PI);
        const degLon = Math.abs((((lon * 180) / Math.PI) % 360 + 360) % 360);
        const onGrid = degLat % 30 < 3.6 || degLon % 30 < 4.0;
        rowStr += onGrid ? '·' : ' ';
      }
    }
    lines.push(rowStr);
  }

  return lines;
}

export function AsciiEarthBackdrop() {
  const { adminTheme } = usePreferences();
  const reduce = useEffectiveReducedMotion();
  const [phase, setPhase] = useState(1.85);

  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => {
      setPhase((prev) => (prev + 0.055) % (Math.PI * 2));
    }, 125);
    return () => window.clearInterval(timer);
  }, [reduce]);

  const lines = useMemo(() => renderAsciiEarthFrame(phase), [phase]);
  const isLight = adminTheme === 'light';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex select-none items-center justify-center overflow-hidden"
    >
      <div
        className="absolute h-[300px] w-[300px] rounded-full blur-2xl sm:h-[340px] sm:w-[340px]"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgba(14, 165, 233, 0.24) 0%, rgba(186, 230, 253, 0.14) 55%, transparent 75%)'
            : 'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(14, 165, 233, 0.1) 55%, transparent 75%)',
        }}
      />
      <pre
        className={`ng-ascii-art relative text-[8.2px] leading-[1.04] tracking-[0.06em] sm:text-[10px] ${
          isLight ? 'text-[#0284C7]/55' : 'text-[#7DD3FC]/55'
        }`}
      >
        {lines.join('\n')}
      </pre>
    </div>
  );
}
