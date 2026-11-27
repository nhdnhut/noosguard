import { memo, useEffect, useMemo, useRef } from 'react';
import { useEffectiveReducedMotion } from '../../common/MotionPrimitives';
import { compose, type SchematicKind } from './compositions';
import type { Tone } from './grid';
import { SchematicLayer } from './layer';
import { metricsFor } from './raster';
import { isLowPowerDevice, subscribeTicker, tickerNow, useFontsReady, useInkTheme } from './runtime';

export interface AsciiSchematicProps {
  kind: SchematicKind;
  accent?: Tone;
  /** Upper bound for the glyph size in px; the drawing shrinks to fit its column. */
  maxFont?: number;
  minFont?: number;
  caption?: string;
  className?: string;
  /** Pause the overlay animation (e.g. inactive tab). */
  active?: boolean;
  align?: 'center' | 'left';
}

/**
 * Inline canvas schematic. Fits the width of its container, rasterises its
 * static drawing once, and animates only while on screen.
 */
export const AsciiSchematic = memo(function AsciiSchematic({
  kind,
  accent,
  maxFont = 11,
  minFont = 6.5,
  caption,
  className = '',
  active = true,
  align = 'center',
}: AsciiSchematicProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const theme = useInkTheme();
  const fontsReady = useFontsReady();
  const reduce = useEffectiveReducedMotion();
  const layer = useMemo(() => new SchematicLayer(compose(kind, { accent }), 'page'), [kind, accent]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let metrics = metricsFor(maxFont);
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    let inView = false;
    let unsubscribe: (() => void) | null = null;

    const layout = () => {
      const available = wrap.clientWidth || 320;
      const ratio = metricsFor(10).cw / 10;
      const fit = available / (layer.comp.cols * ratio);
      metrics = metricsFor(Math.max(minFont, Math.min(maxFont, Math.floor(fit * 4) / 4)));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = layer.width(metrics);
      const h = layer.height(metrics);
      canvas.width = Math.ceil(w * dpr);
      canvas.height = Math.ceil(h * dpr);
      canvas.style.width = `${Math.ceil(w)}px`;
      canvas.style.height = `${Math.ceil(h)}px`;
    };

    const paint = (t?: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      layer.draw(ctx, 0, 0, { theme, metrics, dpr, t });
    };

    const animated = active && !reduce;
    const fps = isLowPowerDevice() ? 10 : 18;
    const sync = () => {
      if (animated && inView && !unsubscribe) {
        unsubscribe = subscribeTicker((t) => paint(t), fps);
      } else if ((!animated || !inView) && unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    };

    layout();
    paint(animated ? tickerNow() : 1.2);

    const ro = new ResizeObserver(() => {
      layout();
      paint(animated ? tickerNow() : 1.2);
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { rootMargin: '120px' },
    );
    io.observe(canvas);

    return () => {
      ro.disconnect();
      io.disconnect();
      unsubscribe?.();
    };
  }, [layer, theme, fontsReady, reduce, active, maxFont, minFont]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={`ng-schematic min-w-0 select-none ${align === 'center' ? 'flex flex-col items-center' : ''} ${className}`}
    >
      <canvas ref={canvasRef} className="block max-w-full" />
      {caption && <span className="ng-schematic-caption">{caption}</span>}
    </div>
  );
});
