/* ============================================================================
   SCHEMATIC GRID — one drafting alphabet for every NoosGuard ASCII drawing.

   Strokes are rasterised into box-drawing glyphs by their on-screen angle, so
   shields, rings and networks share the same line weight and density no matter
   which composition draws them.
   ========================================================================== */

export type Tone =
  | 'dust'
  | 'line'
  | 'ink'
  | 'cyan'
  | 'hot'
  | 'violet'
  | 'teal'
  | 'label'
  | 'amber'
  | 'rose';

/** Cell height ÷ cell width for the mono face at our line height (≈ 13 / 6.6). */
export const CELL_ASPECT = 1.95;

export interface GlyphOp {
  r: number;
  c: number;
  ch: string;
  tone: Tone;
  /** Clear the cell before drawing (a different glyph over a static one). */
  replace?: boolean;
}

export interface StrokeOptions {
  closed?: boolean;
  /** Draw every cell with this glyph instead of angle-derived line glyphs. */
  glyph?: string;
  /** Keep only every n-th cell (1 = solid). */
  every?: number;
  /** Stop after this fraction of the total path length (0–1). */
  until?: number;
  /** Start from this fraction of the total path length (0–1). */
  from?: number;
}

export interface Painter {
  readonly cols: number;
  readonly rows: number;
  set: (r: number, c: number, ch: string, tone?: Tone, replace?: boolean) => void;
  /** Blank a run of cells (e.g. a gap in a border for a title). */
  clear: (r: number, c: number, length: number) => void;
  text: (r: number, c: number, str: string, tone?: Tone, replace?: boolean) => void;
  textRight: (r: number, cEnd: number, str: string, tone?: Tone) => void;
  centerText: (r: number, cx: number, str: string, tone?: Tone) => void;
  hline: (r: number, c1: number, c2: number, ch?: string, tone?: Tone) => void;
  vline: (c: number, r1: number, r2: number, ch?: string, tone?: Tone) => void;
  box: (r: number, c: number, w: number, h: number, tone?: Tone, style?: 'solid' | 'round' | 'dashed') => void;
  stroke: (points: ReadonlyArray<readonly [number, number]>, tone?: Tone, opts?: StrokeOptions) => void;
  ellipse: (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tone?: Tone,
    opts?: StrokeOptions & { a0?: number; a1?: number },
  ) => void;
}

/** Glyph for a segment, chosen from its angle in pixel space. */
export function lineGlyph(dx: number, dy: number): string {
  const px = dx;
  const py = dy * CELL_ASPECT;
  let a = (Math.atan2(py, px) * 180) / Math.PI;
  if (a < 0) a += 180;
  if (a < 22.5 || a >= 157.5) return '─';
  if (a >= 67.5 && a < 112.5) return '│';
  return a < 90 ? '╲' : '╱';
}

function createPainter(
  cols: number,
  rows: number,
  put: (r: number, c: number, ch: string, tone: Tone, replace: boolean) => void,
): Painter {
  const set = (r: number, c: number, ch: string, tone: Tone = 'line', replace = false) => {
    const ri = Math.round(r);
    const ci = Math.round(c);
    if (ri < 0 || ri >= rows || ci < 0 || ci >= cols || !ch || ch === ' ') return;
    put(ri, ci, ch, tone, replace);
  };

  const clear = (r: number, c: number, length: number) => {
    const ri = Math.round(r);
    for (let i = 0; i < length; i++) {
      const ci = Math.round(c) + i;
      if (ri >= 0 && ri < rows && ci >= 0 && ci < cols) put(ri, ci, ' ', 'dust', true);
    }
  };

  const text = (r: number, c: number, str: string, tone: Tone = 'label', replace = false) => {
    const start = Math.round(c);
    for (let i = 0; i < str.length; i++) {
      if (str[i] !== ' ') set(r, start + i, str[i], tone, replace);
    }
  };

  const textRight = (r: number, cEnd: number, str: string, tone: Tone = 'label') =>
    text(r, Math.round(cEnd) - str.length + 1, str, tone);

  const centerText = (r: number, cx: number, str: string, tone: Tone = 'label') =>
    text(r, Math.round(cx - str.length / 2), str, tone);

  const hline = (r: number, c1: number, c2: number, ch = '─', tone: Tone = 'line') => {
    const a = Math.round(Math.min(c1, c2));
    const b = Math.round(Math.max(c1, c2));
    for (let c = a; c <= b; c++) set(r, c, ch, tone);
  };

  const vline = (c: number, r1: number, r2: number, ch = '│', tone: Tone = 'line') => {
    const a = Math.round(Math.min(r1, r2));
    const b = Math.round(Math.max(r1, r2));
    for (let r = a; r <= b; r++) set(r, c, ch, tone);
  };

  const box = (
    r: number,
    c: number,
    w: number,
    h: number,
    tone: Tone = 'line',
    style: 'solid' | 'round' | 'dashed' = 'solid',
  ) => {
    if (w < 2 || h < 2) return;
    const r2 = r + h - 1;
    const c2 = c + w - 1;
    const hz = style === 'dashed' ? '╌' : '─';
    const vt = style === 'dashed' ? '╎' : '│';
    hline(r, c + 1, c2 - 1, hz, tone);
    hline(r2, c + 1, c2 - 1, hz, tone);
    vline(c, r + 1, r2 - 1, vt, tone);
    vline(c2, r + 1, r2 - 1, vt, tone);
    const round = style === 'round';
    set(r, c, round ? '╭' : '┌', tone);
    set(r, c2, round ? '╮' : '┐', tone);
    set(r2, c, round ? '╰' : '└', tone);
    set(r2, c2, round ? '╯' : '┘', tone);
  };

  const stroke = (
    points: ReadonlyArray<readonly [number, number]>,
    tone: Tone = 'line',
    opts: StrokeOptions = {},
  ) => {
    const pts = opts.closed && points.length > 2 ? [...points, points[0]] : points;
    if (pts.length < 2) return;
    const every = Math.max(1, opts.every ?? 1);

    // Total length (pixel-ish metric) so `from` / `until` can trim the path.
    const lens: number[] = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0];
      const dy = (pts[i][1] - pts[i - 1][1]) * CELL_ASPECT;
      const len = Math.hypot(dx, dy);
      lens.push(len);
      total += len;
    }
    const startAt = (opts.from ?? 0) * total;
    const stopAt = (opts.until ?? 1) * total;

    // 1. Sample the path into an ordered list of unique cells, keeping the
    //    exact sub-cell y so shallow runs can be smoothed.
    const cells: Array<{ r: number; c: number; y: number }> = [];
    let walked = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3));
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const along = walked + lens[i - 1] * f;
        if (along < startAt || along > stopAt) continue;
        const y = y0 + dy * f;
        const r = Math.round(y);
        const c = Math.round(x0 + dx * f);
        const last = cells[cells.length - 1];
        if (last && last.r === r && last.c === c) continue;
        cells.push({ r, c, y });
        // Collapse L-shaped corners so slopes step diagonally, not as stairs.
        const n = cells.length;
        if (n >= 3) {
          const a = cells[n - 3];
          const b = cells[n - 1];
          if (Math.abs(a.r - b.r) === 1 && Math.abs(a.c - b.c) === 1) cells.splice(n - 2, 1);
        }
      }
      walked += lens[i - 1];
    }

    // 2. Chain code: each cell's glyph follows the step to its neighbour.
    for (let k = 0; k < cells.length; k++) {
      if (k % every !== 0) continue;
      const cur = cells[k];
      let glyph = opts.glyph;
      if (!glyph) {
        const nb = cells[k + 1] ?? cells[k - 1];
        const dr = nb ? (nb.r - cur.r) * (cells[k + 1] ? 1 : -1) : 0;
        const dc = nb ? (nb.c - cur.c) * (cells[k + 1] ? 1 : -1) : 1;
        if (dc === 0) glyph = '│';
        else if (dr === 0) {
          const off = cur.y - cur.r;
          glyph = off < -0.22 ? '‾' : off > 0.22 ? '_' : '─';
        } else glyph = dr * dc > 0 ? '╲' : '╱';
      }
      set(cur.r, cur.c, glyph, tone);
    }
  };

  const ellipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tone: Tone = 'line',
    opts: StrokeOptions & { a0?: number; a1?: number } = {},
  ) => {
    const a0 = opts.a0 ?? 0;
    const a1 = opts.a1 ?? Math.PI * 2;
    const segs = Math.max(16, Math.ceil((rx + ry) * 3));
    const pts: [number, number][] = [];
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    stroke(pts, tone, { ...opts, closed: false });
  };

  return { cols, rows, set, clear, text, textRight, centerText, hline, vline, box, stroke, ellipse };
}

/* ---------------------------------------------------------------------------
   Static grid (rasterised once) and dynamic op list (redrawn per frame)
   ------------------------------------------------------------------------- */

export interface Grid {
  readonly cols: number;
  readonly rows: number;
  readonly chars: string[];
  readonly tones: Tone[];
}

export function paintGrid(cols: number, rows: number, draw: (p: Painter) => void): Grid {
  const chars = new Array<string>(cols * rows).fill(' ');
  const tones = new Array<Tone>(cols * rows).fill('line');
  const painter = createPainter(cols, rows, (r, c, ch, tone) => {
    chars[r * cols + c] = ch;
    tones[r * cols + c] = tone;
  });
  draw(painter);
  return { cols, rows, chars, tones };
}

export function collectOps(cols: number, rows: number, draw: (p: Painter) => void): GlyphOp[] {
  const ops: GlyphOp[] = [];
  const painter = createPainter(cols, rows, (r, c, ch, tone, replace) => {
    ops.push({ r, c, ch, tone, replace });
  });
  draw(painter);
  return ops;
}

/* ---------------------------------------------------------------------------
   Deterministic helpers
   ------------------------------------------------------------------------- */

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HEX = '0123456789abcdef';

export function hexString(seed: number, length: number): string {
  const rand = rng(seed);
  let out = '';
  for (let i = 0; i < length; i++) out += HEX[Math.floor(rand() * 16)];
  return out;
}

export function hexDigit(seed: number): string {
  return HEX[Math.abs(Math.floor(seed)) % 16];
}
