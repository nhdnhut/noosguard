import { useMemo } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { useAsciiTime } from '../ascii/AsciiAnimationEngine';
import { AsciiCanvas, type AsciiTone, createAsciiBuffer } from '../ascii/AsciiCanvas';

/**
 * Higher-definition equirectangular continental landmask
 * (22 rows x 44 cols, lat +90..-90, lon -180..+180).
 */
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
];

const ROWS = 26;
const COLS = 66;
const SHADE_CHARS = ['+', '*', 'o', '#', '@'];

function sampleLand(latRad: number, lonRad: number): boolean {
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

export function AsciiEarthBackdrop() {
  const { adminTheme } = usePreferences();
  const t = useAsciiTime(14, true);
  const phaseRad = 1.85 + t * 0.48;
  const isLight = adminTheme === 'light';

  const buffer = useMemo(() => {
    const buf = createAsciiBuffer(ROWS, COLS);
    const halfR = (ROWS - 1) / 2;
    const halfC = (COLS - 1) / 2;
    const aspectX = 1.08;
    const tilt = 0.24;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);

    for (let r = 0; r < ROWS; r++) {
      const ny = (r - halfR) / (ROWS * 0.47);
      for (let c = 0; c < COLS; c++) {
        const nx = ((c - halfC) / (COLS * 0.44)) * aspectX;
        const distSq = nx * nx + ny * ny;

        if (distSq > 1.0) {
          const orbitBand = Math.abs(distSq - 1.18) < 0.055;
          if (!orbitBand) continue;
          const satAngle = Math.atan2(ny, nx);
          const diffPrimary = Math.abs(
            ((satAngle - phaseRad * 1.4 + Math.PI * 3) % (Math.PI * 2)) - Math.PI,
          );
          const diffSecondary = Math.abs(
            ((satAngle - phaseRad * 1.4 + Math.PI * 4) % (Math.PI * 2)) - Math.PI,
          );
          if (diffPrimary < 0.14) {
            buf.set(r, c, '◈', 'glow');
          } else if (diffSecondary < 0.14) {
            buf.set(r, c, '●', 'teal');
          } else if ((r + c) % 3 === 0) {
            buf.set(r, c, '·', 'dust');
          }
          continue;
        }

        const nz = Math.sqrt(Math.max(0, 1.0 - distSq));
        if (distSq > 0.9) {
          buf.set(r, c, nz < 0.2 ? ':' : '·', 'cyan');
          continue;
        }

        const ty = ny * cosTilt - nz * sinTilt;
        const tz = ny * sinTilt + nz * cosTilt;
        const lat = Math.asin(Math.max(-1, Math.min(1, -ty)));
        const lon = Math.atan2(nx, tz) + phaseRad;

        const isLand = sampleLand(lat, lon);
        const lum = Math.max(0.14, Math.min(1.0, nx * -0.34 + ny * -0.24 + nz * 0.91));

        if (isLand) {
          const shadeIdx = Math.min(
            SHADE_CHARS.length - 1,
            Math.max(0, Math.floor(lum * SHADE_CHARS.length)),
          );
          const tone: AsciiTone = lum > 0.78 ? 'glow' : lum > 0.56 ? 'teal' : 'cyan';
          buf.set(r, c, SHADE_CHARS[shadeIdx], tone);
        } else {
          const degLat = Math.abs((lat * 180) / Math.PI);
          const degLon = Math.abs((((lon * 180) / Math.PI) % 360 + 360) % 360);
          if (degLat < 3.4) {
            buf.set(r, c, '─', 'line');
          } else if (degLat % 30 < 3.4 || degLon % 30 < 3.8) {
            buf.set(r, c, '·', 'dust');
          }
        }
      }
    }

    return buf;
  }, [phaseRad]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex select-none items-center justify-center overflow-hidden opacity-95"
    >
      <div
        className="absolute h-[300px] w-[300px] rounded-full blur-2xl sm:h-[340px] sm:w-[340px]"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgba(14, 165, 233, 0.24) 0%, rgba(186, 230, 253, 0.14) 55%, transparent 75%)'
            : 'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(14, 165, 233, 0.1) 55%, transparent 75%)',
        }}
      />
      <AsciiCanvas buffer={buffer} size="xs" className="relative" />
    </div>
  );
}
