import { useEffect, useRef } from 'react';
import { useEffectiveReducedMotion } from '../../common/MotionPrimitives';
import { compose, type SchematicKind } from './compositions';
import { SchematicLayer } from './layer';
import { type InkTheme, metricsFor } from './raster';
import { isLowPowerDevice, readTheme, smooth, subscribeTicker, useFontsReady } from './runtime';

/* ============================================================================
   STAGE SCHEMATICS — the hero and closing call-to-action stages.

   Hero: AEGIS (left) and NEURAL (right) flank the headline; a faint mesh sits
   in the grid behind it; the SIGNAL band runs the full stage width and exits
   through both edges into the page rails, where the trunk carries on.
   CTA: the C4 stack (core untouched) and the API handshake close the page,
   joined by a conduit that runs beneath the call to action.
   ========================================================================== */

interface Placement {
  kind: SchematicKind;
  layer: SchematicLayer;
  x: number;
  y: number;
  alpha: number;
  delay: number;
}

export function AsciiStage({ variant = 'hero' }: { variant?: 'hero' | 'cta' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useEffectiveReducedMotion();
  const fontsReady = useFontsReady();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animated = !reduce;
    let theme: InkTheme = readTheme();
    let W = 0;
    let H = 0;
    let dpr = 1;
    let placements: Placement[] = [];
    let metrics = metricsFor(10);
    const mountedAt = performance.now();
    let lastT = 1.2;
    const cache = new Map<string, SchematicLayer>();

    const layerFor = (kind: SchematicKind, cols?: number, rows?: number, seed?: number) => {
      const key = `${kind}:${cols ?? ''}:${rows ?? ''}`;
      let layer = cache.get(key);
      if (!layer) {
        layer = new SchematicLayer(compose(kind, { cols, rows, seed }), 'stage');
        cache.set(key, layer);
      }
      return layer;
    };

    const layout = () => {
      W = host.clientWidth;
      H = host.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.ceil(W * dpr);
      canvas.height = Math.ceil(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;

      metrics = metricsFor(W >= 1560 ? 10.5 : W >= 1400 ? 9.5 : W >= 640 ? 8.5 : 8);
      const m = metrics;
      const cols = Math.max(24, Math.floor(W / m.cw));
      const rows = Math.max(8, Math.floor(H / m.ch));
      const next: Placement[] = [];

      const sideKinds: [SchematicKind, SchematicKind] =
        variant === 'hero' ? ['aegis', 'neural'] : ['system', 'handshake'];
      const left = layerFor(sideKinds[0]);
      const right = layerFor(sideKinds[1]);
      const sideW = Math.max(left.width(m), right.width(m));
      const showSides = W >= sideW * 2 + 680;
      const band = variant === 'hero' ? layerFor('signal', cols) : null;
      const bandY = band ? H - band.height(m) - 12 : H;
      const bandX = band ? (W - band.width(m)) / 2 : 0;

      if (showSides) {
        const pad = Math.max(20, Math.min(56, (W - 1240) / 2));
        const bandRoom = variant === 'hero' ? 7 * m.ch + 24 : 56;
        const yFor = (l: SchematicLayer) => Math.max(36, (H - bandRoom - l.height(m)) / 2 + 8);
        const lx = pad;
        const ly = yFor(left);
        const rx = W - right.width(m) - pad;
        const ry = yFor(right);

        // Authored conduits (cell coordinates) tying the drawings together.
        const cx = (px: number) => Math.round(px / m.cw);
        const cy = (py: number) => Math.round(py / m.ch);
        const lPort = [cx(lx + left.width(m)) + 1, cy(ly + left.comp.port * left.height(m))] as const;
        const rPort = [cx(rx) - 2, cy(ry + right.comp.port * right.height(m))] as const;
        const paths: Array<Array<readonly [number, number]>> = [];
        if (band) {
          const station = (k: number) => cx(bandX + Math.round(((k + 0.5) / 5) * (band.comp.cols - 1)) * m.cw);
          const bandTop = cy(bandY) - 1;
          paths.push([lPort, [station(1), lPort[1]], [station(1), bandTop]]);
          paths.push([rPort, [station(3), rPort[1]], [station(3), bandTop]]);
          const arcY = Math.max(1, cy(ly) - 3);
          paths.push([
            [cx(lx + left.width(m) / 2), cy(ly) - 1],
            [cx(lx + left.width(m) / 2), arcY],
            [cx(rx + right.width(m) / 2), arcY],
            [cx(rx + right.width(m) / 2), cy(ry) - 1],
          ]);
        } else {
          const low = rows - 3;
          paths.push([lPort, [lPort[0] + 2, lPort[1]], [lPort[0] + 2, low], [rPort[0] - 2, low], [rPort[0] - 2, rPort[1]], rPort]);
        }
        const links = new SchematicLayer(compose('conduits', { cols, rows, paths }), 'stage');
        next.push({ kind: 'conduits', layer: links, x: 0, y: 0, alpha: 0.7, delay: 0.9 });
        next.push({ kind: sideKinds[0], layer: left, x: lx, y: ly, alpha: 0.92, delay: 0.15 });
        next.push({ kind: sideKinds[1], layer: right, x: rx, y: ry, alpha: 0.92, delay: 0.35 });
      }

      if (band) {
        next.push({ kind: 'signal', layer: band, x: bandX, y: bandY, alpha: 0.95, delay: 0.55 });
      }
      placements = next;
    };

    const render = (t: number) => {
      lastT = t;
      const since = animated ? (performance.now() - mountedAt) / 1000 : 99;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      for (const pl of placements) {
        const local = since - pl.delay;
        const reveal = pl.kind === 'conduits' ? 1 : smooth(local / 1.4);
        const fade = smooth(local / 0.6);
        pl.layer.draw(ctx, Math.round(pl.x), Math.round(pl.y), {
          theme,
          metrics,
          dpr,
          t: animated ? t : undefined,
          alpha: pl.alpha * fade,
          reveal,
        });
      }

      // Keep the headline column clean: cut the art back in a soft ellipse.
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const cx = W / 2;
      const cy = H * (variant === 'hero' ? 0.46 : 0.42);
      const rx = Math.min(W * 0.27, 380);
      const ry = H * 0.4;
      ctx.translate(cx, cy);
      ctx.scale(rx / ry, 1);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
      grad.addColorStop(0, 'rgba(0,0,0,0.92)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-ry, -ry, ry * 2, ry * 2);
      ctx.restore();
    };

    layout();
    render(lastT);

    let unsubscribe: (() => void) | null = null;
    let inView = true;
    const sync = () => {
      if (animated && inView && !unsubscribe) {
        unsubscribe = subscribeTicker(render, isLowPowerDevice() ? 12 : 24);
      } else if ((!animated || !inView) && unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    };
    sync();

    const ro = new ResizeObserver(() => {
      layout();
      render(lastT);
    });
    ro.observe(host);

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(host);

    const themeObs = new MutationObserver(() => {
      theme = readTheme();
      render(lastT);
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      unsubscribe?.();
      ro.disconnect();
      io.disconnect();
      themeObs.disconnect();
    };
  }, [variant, reduce, fontsReady]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 select-none"
    />
  );
}
