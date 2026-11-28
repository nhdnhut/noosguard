import type { GlyphOp, Grid, Tone } from './grid';

/* ============================================================================
   PALETTES — one ink set per surface. Page inks sit on the drafting sheet;
   stage inks sit on the sky-blue hero / CTA stages.
   ========================================================================== */

export type InkSurface = 'page' | 'stage';
export type InkTheme = 'light' | 'dark';
export type Palette = Record<Tone, string>;

const PALETTES: Record<InkSurface, Record<InkTheme, Palette>> = {
  // Grid Specimen inks: ink + Crouwel blue; status hues follow the palette law.
  page: {
    light: {
      dust: '#d5dde8',
      line: '#8a94a3',
      ink: '#111111',
      cyan: '#0a5cff',
      hot: '#0040c2',
      violet: '#6d4fd0',
      teal: '#0f8a45',
      label: '#3a4250',
      amber: '#b26e00',
      rose: '#d4343a',
    },
    dark: {
      dust: '#2a3342',
      line: '#5b6474',
      ink: '#eef1f6',
      cyan: '#4d8bff',
      hot: '#8fb4ff',
      violet: '#a891ff',
      teal: '#3ccf7f',
      label: '#b8c0cc',
      amber: '#f2b84b',
      rose: '#ff6b70',
    },
  },
  stage: {
    light: {
      dust: 'rgba(3, 105, 161, 0.34)',
      line: 'rgba(3, 105, 161, 0.62)',
      ink: '#0c4a6e',
      cyan: '#0369a1',
      hot: '#0284c7',
      violet: '#6d28d9',
      teal: '#0f766e',
      label: '#0c4a6e',
      amber: '#b45309',
      rose: '#be123c',
    },
    dark: {
      dust: 'rgba(224, 242, 254, 0.36)',
      line: 'rgba(224, 242, 254, 0.62)',
      ink: '#f0f9ff',
      cyan: '#bae6fd',
      hot: '#ffffff',
      violet: '#ddd6fe',
      teal: '#99f6e4',
      label: 'rgba(240, 249, 255, 0.88)',
      amber: '#fde68a',
      rose: '#fecdd3',
    },
  },
};

export function paletteFor(surface: InkSurface, theme: InkTheme): Palette {
  return PALETTES[surface][theme];
}

/* ============================================================================
   METRICS
   ========================================================================== */

export interface Metrics {
  size: number;
  cw: number;
  ch: number;
  font: string;
}

const FONT_STACK = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const metricsCache = new Map<number, Metrics>();
let measureCtx: CanvasRenderingContext2D | null = null;

export function metricsFor(size: number): Metrics {
  const key = Math.round(size * 4) / 4;
  const cached = metricsCache.get(key);
  if (cached) return cached;
  const font = `500 ${key}px ${FONT_STACK}`;
  if (!measureCtx && typeof document !== 'undefined') {
    measureCtx = document.createElement('canvas').getContext('2d');
  }
  let cw = key * 0.6;
  if (measureCtx) {
    measureCtx.font = font;
    const w = measureCtx.measureText('M').width;
    if (w > 0) cw = w;
  }
  const m: Metrics = { size: key, cw, ch: Math.round(key * 1.2 * 100) / 100, font };
  metricsCache.set(key, m);
  return m;
}

/** Call after web fonts load so cached widths use the real face. */
export function resetMetrics() {
  metricsCache.clear();
}

/* ============================================================================
   RASTERISATION
   ========================================================================== */

export type RasterMode = 'full' | 'dust';

function setupContext(ctx: CanvasRenderingContext2D, m: Metrics) {
  ctx.font = m.font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

/**
 * Rasterise a grid into an offscreen canvas. `dust` mode draws the same
 * silhouette as sparse dots: the "unresolved" state a schematic scans out of.
 */
export function rasterize(
  grid: Grid,
  m: Metrics,
  palette: Palette,
  dpr: number,
  mode: RasterMode = 'full',
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const w = Math.ceil(grid.cols * m.cw);
  const h = Math.ceil(grid.rows * m.ch);
  canvas.width = Math.max(1, Math.ceil(w * dpr));
  canvas.height = Math.max(1, Math.ceil(h * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(dpr, dpr);
  setupContext(ctx, m);

  let lastTone: Tone | null = null;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const idx = r * grid.cols + c;
      const chr = grid.chars[idx];
      if (chr === ' ') continue;
      let glyph = chr;
      let tone = grid.tones[idx];
      if (mode === 'dust') {
        if ((r * 7 + c * 13) % 3 !== 0) continue;
        glyph = '·';
        tone = 'dust';
      }
      if (tone !== lastTone) {
        ctx.fillStyle = palette[tone];
        lastTone = tone;
      }
      ctx.fillText(glyph, (c + 0.5) * m.cw, (r + 0.5) * m.ch);
    }
  }
  return canvas;
}

export function drawOps(
  ctx: CanvasRenderingContext2D,
  ops: GlyphOp[],
  m: Metrics,
  palette: Palette,
  ox: number,
  oy: number,
) {
  if (ops.length === 0) return;
  setupContext(ctx, m);
  let lastTone: Tone | null = null;
  for (const op of ops) {
    const x = ox + op.c * m.cw;
    const y = oy + op.r * m.ch;
    if (op.replace) ctx.clearRect(x, y, m.cw, m.ch);
    if (op.ch === ' ') continue;
    if (op.tone !== lastTone) {
      ctx.fillStyle = palette[op.tone];
      lastTone = op.tone;
    }
    ctx.fillText(op.ch, x + m.cw / 2, y + m.ch / 2);
  }
}
