import type { Composition } from './compositions';
import { collectOps, paintGrid, type Grid } from './grid';
import { drawOps, type InkSurface, type InkTheme, type Metrics, paletteFor, rasterize } from './raster';

export interface LayerDrawOptions {
  theme: InkTheme;
  metrics: Metrics;
  dpr: number;
  /** Seconds; omit to skip the dynamic overlay (static frame). */
  t?: number;
  alpha?: number;
  /** 0–1: rows above the scan line are resolved, rows below are dust. */
  reveal?: number;
}

/**
 * A composition bound to a surface. Static glyphs are rasterised once per
 * theme + font size and blitted with drawImage; only the dynamic overlay is
 * drawn glyph by glyph each frame.
 */
export class SchematicLayer {
  readonly comp: Composition;
  readonly surface: InkSurface;
  private grid: Grid | null = null;
  private cacheKey = '';
  private full: HTMLCanvasElement | null = null;
  private dust: HTMLCanvasElement | null = null;

  constructor(comp: Composition, surface: InkSurface) {
    this.comp = comp;
    this.surface = surface;
  }

  width(m: Metrics) {
    return this.comp.cols * m.cw;
  }

  height(m: Metrics) {
    return this.comp.rows * m.ch;
  }

  private ensure(theme: InkTheme, m: Metrics, dpr: number) {
    const key = `${theme}|${m.size}|${m.cw}|${dpr}`;
    if (key === this.cacheKey && this.full) return;
    if (!this.grid) this.grid = paintGrid(this.comp.cols, this.comp.rows, this.comp.draw);
    const palette = paletteFor(this.surface, theme);
    this.full = rasterize(this.grid, m, palette, dpr, 'full');
    this.dust = rasterize(this.grid, m, palette, dpr, 'dust');
    this.cacheKey = key;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, o: LayerDrawOptions) {
    const { theme, metrics: m, dpr } = o;
    this.ensure(theme, m, dpr);
    if (!this.full || !this.dust) return;
    const alpha = o.alpha ?? 1;
    if (alpha <= 0.01) return;
    const w = this.width(m);
    const h = this.height(m);
    const reveal = o.reveal ?? 1;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * alpha;

    if (reveal >= 0.999) {
      ctx.drawImage(this.full, x, y, w, h);
    } else {
      const cut = Math.max(0, Math.min(h, Math.round(reveal * this.comp.rows) * m.ch));
      const sy = cut * dpr;
      if (cut > 0) {
        ctx.drawImage(this.full, 0, 0, this.full.width, sy, x, y, w, cut);
      }
      if (cut < h) {
        ctx.drawImage(this.dust, 0, sy, this.dust.width, this.dust.height - sy, x, y + cut, w, h - cut);
      }
    }

    if (o.t !== undefined && this.comp.animate) {
      const t = o.t;
      const ops = collectOps(this.comp.cols, this.comp.rows, (p) => this.comp.animate?.(p, t));
      const limitRow = reveal >= 0.999 ? Infinity : Math.round(reveal * this.comp.rows);
      const grid = this.grid;
      const cols = this.comp.cols;
      // An overlay may brighten the same glyph or replace a cell outright, but
      // never stacks a different glyph on top of a static one.
      const visible = ops.filter((op) => {
        if (op.r >= limitRow) return false;
        if (op.replace || !grid) return true;
        const under = grid.chars[op.r * cols + op.c];
        return under === ' ' || under === op.ch;
      });
      drawOps(ctx, visible, m, paletteFor(this.surface, theme), x, y);
    }

    if (reveal > 0.02 && reveal < 0.999) {
      // The scan line that resolves the drawing.
      const row = Math.round(reveal * this.comp.rows);
      ctx.fillStyle = paletteFor(this.surface, theme).hot;
      ctx.globalAlpha = prevAlpha * alpha * 0.55;
      ctx.fillRect(x, y + row * m.ch - 0.5, w, 1);
    }

    ctx.globalAlpha = prevAlpha;
  }
}
