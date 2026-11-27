import { useEffect, useState } from 'react';
import { useEffectiveReducedMotion } from '../common/MotionPrimitives';

/* ============================================================================
   SHARED GLOBAL requestAnimationFrame CLOCK (~20fps, zero-leak teardown)
   ============================================================================ */

const MIN_FRAME_MS = 50; // 20fps master budget for smooth, energy-conscious living ASCII motion
const listeners = new Set<() => void>();

let rafId: number | null = null;
let startTimestamp: number | null = null;
let lastNotifyTimestamp = 0;
let elapsedSeconds = 0;
let visibilityBound = false;

/* The span-based ASCII widgets re-render React trees; holding them still while
   the page scrolls keeps scrolling smooth. They resume 160 ms after it stops. */
let scrollingUntil = 0;
let scrollBound = false;
function onScrollActivity() {
  scrollingUntil = performance.now() + 160;
}

function notifyAll() {
  listeners.forEach((cb) => cb());
}

function handleVisibilityChange() {
  if (typeof document === 'undefined') return;
  if (!document.hidden && listeners.size > 0 && rafId === null && typeof window !== 'undefined') {
    lastNotifyTimestamp = performance.now();
    rafId = window.requestAnimationFrame(stepFrame);
  }
}

function stepFrame(now: number) {
  rafId = null;
  if (listeners.size === 0) return;

  if (typeof document !== 'undefined' && document.hidden) {
    return;
  }

  if (startTimestamp === null) {
    startTimestamp = now;
    lastNotifyTimestamp = now;
  }

  const dt = now - lastNotifyTimestamp;
  if (now < scrollingUntil) {
    lastNotifyTimestamp = now;
  } else if (dt >= MIN_FRAME_MS) {
    elapsedSeconds = (now - startTimestamp) / 1000;
    lastNotifyTimestamp = now - (dt % MIN_FRAME_MS);
    notifyAll();
  }

  if (listeners.size > 0 && typeof window !== 'undefined') {
    rafId = window.requestAnimationFrame(stepFrame);
  }
}

function ensureClockStarted() {
  if (typeof window === 'undefined') return;
  if (!visibilityBound && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = true;
  }
  if (!scrollBound) {
    window.addEventListener('scroll', onScrollActivity, { passive: true });
    scrollBound = true;
  }
  if (rafId === null) {
    lastNotifyTimestamp = performance.now();
    rafId = window.requestAnimationFrame(stepFrame);
  }
}

function stopClockIfIdle() {
  if (listeners.size > 0) return;
  if (rafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (visibilityBound && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = false;
  }
  if (scrollBound && typeof window !== 'undefined') {
    window.removeEventListener('scroll', onScrollActivity);
    scrollBound = false;
  }
  startTimestamp = null;
}

/**
 * Subscribe to the shared rAF engine at a chosen target FPS (quantized to prevent redundant renders).
 */
export function useAsciiFrame(fps = 14, active = true): number {
  const reduce = useEffectiveReducedMotion();
  const safeFps = Math.max(1, Math.min(20, fps));
  const [frame, setFrame] = useState<number>(() =>
    reduce || !active ? 0 : Math.floor(elapsedSeconds * safeFps),
  );

  useEffect(() => {
    if (reduce || !active) {
      setFrame(0);
      return;
    }

    const onUpdate = () => {
      const next = Math.floor(elapsedSeconds * safeFps);
      setFrame((prev) => (prev === next ? prev : next));
    };

    listeners.add(onUpdate);
    ensureClockStarted();

    return () => {
      listeners.delete(onUpdate);
      stopClockIfIdle();
    };
  }, [active, reduce, safeFps]);

  return reduce || !active ? 0 : frame;
}

/**
 * Continuous quantized time in seconds for smooth trigonometric wave and orbital computations.
 */
export function useAsciiTime(fps = 16, active = true): number {
  const safeFps = Math.max(1, Math.min(20, fps));
  const frame = useAsciiFrame(safeFps, active);
  return frame / safeFps;
}

/**
 * Backwards-compatible discrete tick hook running on the shared engine.
 */
export function useAsciiTick(active = true): number {
  return useAsciiFrame(5, active);
}
