import { useEffect, useRef } from 'react';
import { useEffectiveReducedMotion } from '../../common/MotionPrimitives';
import { compose, type SchematicKind } from './compositions';
import { SchematicLayer } from './layer';
import { type InkTheme, metricsFor, paletteFor } from './raster';
import { isLowPowerDevice, readTheme, smooth, subscribeTicker, useFontsReady } from './runtime';

/* ============================================================================
   ASCII FIELD — the drafting sheet under every public page.

   Layers, back to front (all aria-hidden, pointer-events none):
     1. base + blueprint grid ......... CSS on the layout root (.ng-sheet)
     2. scene tints ................... radial washes that cross-fade per section
     3. schematics .................... one drawing per section, slow parallax,
                                        scanned from dust to full detail on entry
     4. trunk ......................... packets riding the drafting rails, with
                                        branches into the scene in view
     5. content mask .................. the centre column is cut back so copy
                                        always reads over the art
   ========================================================================== */

type Side = 'left' | 'right' | 'full';

interface SceneSlot {
  el: HTMLElement;
  kind: SchematicKind;
  side: Side;
  /** Pinned to the viewport instead of travelling with its section. */
  pinned?: boolean;
  /** Cached document-space bounds, refreshed on layout changes only. */
  top?: number;
  height?: number;
}

// Background scenes per route. Each list avoids the drawing that route's own
// banner or module panel already shows, so no viewport repeats a schematic.
const ROUTE_SCENES: Record<string, SchematicKind[]> = {
  '/': ['crypto', 'radar', 'system', 'pipeline'],
  '/platform': ['neural', 'globe'],
  '/solutions': ['radar', 'system'],
  '/ecosystem': ['handshake', 'pipeline'],
  '/about': ['neural', 'aegis'],
  '/contact': ['crypto', 'globe'],
  '/architecture': ['crypto', 'neural'],
  '/security': ['aegis', 'crypto'],
  '/enterprise': ['handshake', 'pipeline', 'radar'],
  '/products': ['pipeline', 'globe'],
  '/products/noosid': ['aegis', 'system'],
  '/products/noosai': ['radar', 'system'],
  '/products/api': ['system', 'pipeline'],
  '/products/noosshield': ['radar', 'crypto'],
  '/products/noospulse': ['aegis', 'signal'],
  '/privacy': ['aegis'],
  '/terms': ['aegis'],
};

const TINTS: Record<SchematicKind, [number, number, number]> = {
  aegis: [14, 165, 233],
  neural: [124, 92, 216],
  crypto: [20, 184, 166],
  signal: [14, 165, 233],
  radar: [56, 120, 220],
  system: [2, 132, 199],
  pipeline: [8, 145, 178],
  handshake: [20, 184, 166],
  hitl: [124, 92, 216],
  globe: [14, 165, 233],
  conduits: [2, 132, 199],
  terminus: [2, 132, 199],
};

function discover(pathname: string): SceneSlot[] {
  const slots: SceneSlot[] = [];
  const tagged = Array.from(document.querySelectorAll<HTMLElement>('[data-ascii-scene]'));
  const fallback = ROUTE_SCENES[pathname] ?? ROUTE_SCENES['/products'];
  let auto = 0;
  let side: Side = 'right';

  const sections = tagged.some((el) => el.closest('main'))
    ? tagged
    : [
        ...Array.from(document.querySelectorAll<HTMLElement>('main section')).filter(
          (el) => !el.parentElement?.closest('main section'),
        ),
        ...tagged,
      ];

  sections.forEach((el) => {
    const attr = el.getAttribute('data-ascii-scene');
    if (attr === 'none' || attr === 'stage') return;
    if (attr === 'terminus') {
      slots.push({ el, kind: 'terminus', side: 'full' });
      return;
    }
    const kind = (attr as SchematicKind | null) ?? fallback[auto++ % fallback.length];
    const forced = el.getAttribute('data-ascii-side') as Side | null;
    slots.push({ el, kind, side: forced ?? side });
    side = side === 'left' ? 'right' : 'left';
  });
  return slots;
}

export function AsciiField({ routeKey, quiet = false }: { routeKey: string; quiet?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useEffectiveReducedMotion();
  const fontsReady = useFontsReady();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lowPower = isLowPowerDevice();
    const animated = !reduce;
    const parallax = animated && !lowPower && !quiet;
    let theme: InkTheme = readTheme();
    let vw = 0;
    let vh = 0;
    let dpr = 1;
    let slots: SceneSlot[] = [];
    const layers = new Map<string, SchematicLayer>();
    let lastT = 1.2;

    const layerFor = (slot: SceneSlot, cols: number, rails: [number, number]) => {
      const key = slot.kind === 'terminus' ? `terminus:${cols}:${rails.join(':')}` : slot.kind;
      let layer = layers.get(key);
      if (!layer) {
        layer = new SchematicLayer(
          compose(slot.kind, slot.kind === 'terminus' ? { cols, rails } : {}),
          'page',
        );
        layers.set(key, layer);
      }
      return layer;
    };

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.ceil(vw * dpr);
      canvas.height = Math.ceil(vh * dpr);
    };

    const measure = () => {
      const sy = window.scrollY;
      for (const slot of slots) {
        const rect = slot.el.getBoundingClientRect();
        slot.top = rect.top + sy;
        slot.height = rect.height;
      }
    };

    const rescan = () => {
      if (quiet) {
        const host = document.getElementById('admin-main-content') ?? document.body;
        slots = [{ el: host, kind: 'system', side: 'right', pinned: true }];
      } else {
        slots = discover(routeKey);
      }
      measure();
    };

    const render = (t: number) => {
      lastT = t;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      if (vw === 0) return;

      const mobile = vw < 768;
      const palette = paletteFor('page', theme);
      const colW = Math.min(1200, vw - 32);
      const colL = (vw - colW) / 2;
      const colR = colL + colW;
      const railInset = Math.min(660, vw / 2 - 10);
      const railL = vw / 2 - railInset;
      const railR = vw / 2 + railInset;
      const showRails = vw >= 1024 && !quiet;
      const baseAlpha = (theme === 'light' ? 0.72 : 0.74) * (quiet ? 0.45 : 1);

      // Placement regime. Wide: schematics hang outboard of the rails, fully
      // on screen, sized to the gutter. Mid: they hang inboard of the rails,
      // under the interface, and peek through. Phones: no side scenes.
      const GAP = 36;
      const outboard = showRails && railL - GAP >= 230;
      const sideFont = outboard
        ? Math.max(7.5, Math.min(11, ((railL - GAP - 8) / 54) / 0.6))
        : vw >= 1280
          ? 10.5
          : 9.5;
      const m = metricsFor(Math.floor(sideFont * 4) / 4);
      const fm = metricsFor(vw >= 768 ? 10 : 8.5);
      const branches: Array<{ y: number; x: number; rail: number; vis: number }> = [];
      const terminals: Array<() => void> = [];

      const scrollY = window.scrollY;
      for (const slot of slots) {
        const top = (slot.top ?? 0) - scrollY;
        const rect = { top, bottom: top + (slot.height ?? 0), height: slot.height ?? 0 };
        if (rect.bottom < -vh * 0.5 || rect.top > vh * 1.5 || rect.height < 40) continue;

        if (slot.side === 'full') {
          // Footer terminus: drawn after the content mask so it stays legible.
          const cols = Math.max(40, Math.floor(vw / fm.cw));
          const rails: [number, number] = showRails
            ? [Math.round(railL / fm.cw - 0.5), Math.round(railR / fm.cw - 0.5)]
            : [1, cols - 2];
          const layer = layerFor(slot, cols, rails);
          terminals.push(() =>
            layer.draw(ctx, 0, Math.round(rect.top), {
              theme,
              metrics: fm,
              dpr,
              t: animated ? t : undefined,
              alpha: baseAlpha,
            }),
          );
          continue;
        }

        if (mobile && !slot.pinned) continue;

        const layer = layerFor(slot, 0, [0, 0]);
        const artW = layer.width(m);
        const artH = layer.height(m);

        const enter = animated ? smooth((vh - rect.top) / (vh * 0.55)) : 1;
        const exit = animated ? smooth(rect.bottom / (vh * 0.4)) : 1;
        const vis = enter * exit;
        if (vis <= 0.01) continue;
        const reveal = animated ? smooth((vh * 0.98 - rect.top) / (vh * 0.62)) : 1;

        let x: number;
        let y: number;
        if (slot.pinned) {
          x = vw - artW - 24;
          y = vh - artH - 16;
        } else {
          const anchor = rect.top + Math.min(rect.height * 0.5, 360) - artH / 2;
          const k = parallax ? 0.2 : 0;
          y = anchor - (anchor + artH / 2 - vh / 2) * k;
          if (outboard) {
            x = slot.side === 'left' ? railL - GAP - artW : railR + GAP;
          } else if (showRails) {
            x = slot.side === 'left' ? railL + GAP : railR - GAP - artW;
          } else {
            x = slot.side === 'left' ? 12 : vw - 12 - artW;
          }
        }

        // Scene tint.
        const [r, g, b] = TINTS[slot.kind];
        const cx = x + artW / 2;
        const cy = y + artH / 2;
        const radius = Math.max(artW, artH) * 1.25;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        const a = (theme === 'light' ? 0.07 : 0.1) * vis * (quiet ? 0.5 : 1);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${a})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        layer.draw(ctx, Math.round(x), Math.round(y), {
          theme,
          metrics: m,
          dpr,
          t: animated ? t : undefined,
          alpha: baseAlpha * vis,
          reveal,
        });

        if (showRails && vis > 0.15) {
          const portY = y + layer.comp.port * artH;
          const rail = slot.side === 'left' ? railL : railR;
          const towardsArt = slot.side === 'left' ? (outboard ? -1 : 1) : outboard ? 1 : -1;
          const edge = rail + towardsArt * (GAP - 6);
          branches.push({ y: portY, x: edge, rail, vis });
        }
      }

      // Trunk: packets descending the drafting rails, branching into scenes.
      if (showRails) {
        ctx.font = m.font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const spacing = 560;
        const travel = animated ? (t * 64) % spacing : spacing * 0.4;
        for (const [rail, phase] of [
          [railL, 0],
          [railR, spacing / 2],
        ] as const) {
          const first = Math.floor((scrollY - spacing) / spacing);
          for (let i = first; i < first + Math.ceil(vh / spacing) + 3; i++) {
            const yDoc = i * spacing + ((travel + phase) % spacing);
            const yScreen = yDoc - scrollY;
            if (yScreen < -40 || yScreen > vh + 40) continue;
            ctx.globalAlpha = baseAlpha * 0.9;
            ctx.fillStyle = palette.cyan;
            for (let k = 1; k <= 3; k++) ctx.fillText('·', rail, yScreen - k * m.ch * 0.8);
            ctx.fillStyle = palette.hot;
            ctx.fillText('◆', rail, yScreen);
          }
        }

        for (const b of branches) {
          const dir = Math.sign(b.x - b.rail);
          const len = Math.abs(b.x - b.rail);
          if (len < 12) continue;
          ctx.globalAlpha = baseAlpha * b.vis * 0.85;
          ctx.fillStyle = palette.line;
          ctx.fillText(dir > 0 ? '├' : '┤', b.rail, b.y);
          ctx.fillStyle = palette.line;
          for (let d = m.cw * 1.5; d < len; d += m.cw * 1.2) ctx.fillText('─', b.rail + dir * d, b.y);
          ctx.fillStyle = palette.line;
          ctx.fillText('○', b.x, b.y);
          if (animated) {
            const f = (t * 0.45 + b.y * 0.0007) % 1;
            ctx.fillStyle = palette.hot;
            ctx.fillText('◆', b.rail + dir * len * f, b.y);
          }
        }
        ctx.globalAlpha = 1;
      }

      // Content mask: cut the art back under the reading column.
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      if (mobile) {
        ctx.fillStyle = 'rgba(0,0,0,0.62)';
        ctx.fillRect(0, 0, vw, vh);
      } else {
        const inner = 140;
        const grad = ctx.createLinearGradient(colL, 0, colR, 0);
        const span = Math.max(1, colR - colL);
        const ramp = Math.min(0.45, inner / span);
        const cut = quiet ? 0.5 : outboard ? 0.74 : 0.86;
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(ramp, `rgba(0,0,0,${cut})`);
        grad.addColorStop(1 - ramp, `rgba(0,0,0,${cut})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(colL, 0, colR - colL, vh);
      }
      ctx.restore();

      terminals.forEach((draw) => draw());
    };

    resize();
    rescan();
    render(lastT);

    let unsubscribe: (() => void) | null = null;
    let pending = false;
    const requestStatic = () => {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(() => {
        pending = false;
        render(lastT);
      });
    };

    if (animated) {
      unsubscribe = subscribeTicker(render, quiet ? 10 : lowPower ? 15 : 30);
    } else {
      window.addEventListener('scroll', requestStatic, { passive: true });
    }

    const onResize = () => {
      resize();
      measure();
      requestStatic();
    };
    window.addEventListener('resize', onResize);

    // Sections appear after lazy routes resolve; rescan when the page grows.
    const ro = new ResizeObserver(() => {
      rescan();
      requestStatic();
    });
    ro.observe(document.body);

    const themeObs = new MutationObserver(() => {
      theme = readTheme();
      requestStatic();
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      unsubscribe?.();
      window.removeEventListener('scroll', requestStatic);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
      themeObs.disconnect();
    };
  }, [routeKey, reduce, quiet, fontsReady]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      style={{ contain: 'strict' }}
    />
  );
}

