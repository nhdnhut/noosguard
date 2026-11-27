import { useEffect, useState } from 'react';
import { resetMetrics, type InkTheme } from './raster';

/* ============================================================================
   SHARED CANVAS TICKER — one requestAnimationFrame for every schematic canvas.
   Each subscriber declares its own frame budget; the loop sleeps when the tab
   is hidden or nobody is subscribed.
   ========================================================================== */

type TickFn = (seconds: number) => void;

interface Subscriber {
  fn: TickFn;
  interval: number;
  last: number;
}

const subscribers = new Set<Subscriber>();
let rafId: number | null = null;
let origin = 0;

function loop(now: number) {
  rafId = null;
  if (subscribers.size === 0) return;
  if (!origin) origin = now;
  if (!document.hidden) {
    const seconds = (now - origin) / 1000;
    subscribers.forEach((s) => {
      if (now - s.last >= s.interval) {
        s.last = now - ((now - s.last) % s.interval);
        s.fn(seconds);
      }
    });
  }
  rafId = window.requestAnimationFrame(loop);
}

function onVisibility() {
  if (!document.hidden && rafId === null && subscribers.size > 0) {
    rafId = window.requestAnimationFrame(loop);
  }
}

export function subscribeTicker(fn: TickFn, fps: number): () => void {
  const sub: Subscriber = { fn, interval: 1000 / Math.max(1, fps), last: 0 };
  subscribers.add(sub);
  if (subscribers.size === 1) document.addEventListener('visibilitychange', onVisibility);
  if (rafId === null) rafId = window.requestAnimationFrame(loop);
  return () => {
    subscribers.delete(sub);
    if (subscribers.size === 0) {
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}

/** Seconds since the ticker started, for one-off static renders. */
export function tickerNow(): number {
  return origin ? (performance.now() - origin) / 1000 : 0;
}

/* ============================================================================
   ENVIRONMENT
   ========================================================================== */

export function readTheme(): InkTheme {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

/** Tracks the html[data-theme] attribute without depending on React context. */
export function useInkTheme(): InkTheme {
  const [theme, setTheme] = useState<InkTheme>(readTheme);
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setTheme(readTheme()));
    obs.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    setTheme(readTheme());
    return () => obs.disconnect();
  }, []);
  return theme;
}

/** Incremented once JetBrains Mono finishes loading, so rasters re-measure. */
let fontsReady = false;
const fontListeners = new Set<() => void>();

if (typeof document !== 'undefined' && document.fonts?.load) {
  document.fonts
    .load('500 12px "JetBrains Mono"')
    .catch(() => undefined)
    .finally(() => {
      fontsReady = true;
      resetMetrics();
      fontListeners.forEach((fn) => fn());
    });
} else {
  fontsReady = true;
}

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(fontsReady);
  useEffect(() => {
    if (fontsReady) {
      setReady(true);
      return;
    }
    const fn = () => setReady(true);
    fontListeners.add(fn);
    return () => {
      fontListeners.delete(fn);
    };
  }, []);
  return ready;
}

/**
 * Low-power heuristic: few cores, little memory, or Save-Data. Such devices get
 * a lower frame budget and no continuous parallax.
 */
export function isLowPowerDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) return true;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) return true;
  return false;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smooth(v: number): number {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
}
