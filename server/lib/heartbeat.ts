/* Background loop heartbeats for the System health page: last start/finish,
   duration and last error per loop, in this process. */

export interface Beat {
  name: string;
  intervalMs: number;
  runs: number;
  lastStart: string | null;
  lastFinish: string | null;
  lastDurationMs: number | null;
  lastError: string | null;
  lastErrorAt: string | null;
}

const beats = new Map<string, Beat>();
export const startedAt = new Date().toISOString();

export function track(name: string, intervalMs: number, fn: () => Promise<unknown>) {
  const b: Beat = { name, intervalMs, runs: 0, lastStart: null, lastFinish: null, lastDurationMs: null, lastError: null, lastErrorAt: null };
  beats.set(name, b);
  return async () => {
    const t0 = Date.now();
    b.lastStart = new Date(t0).toISOString();
    try {
      await fn();
    } catch (err) {
      b.lastError = err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300);
      b.lastErrorAt = new Date().toISOString();
      console.error(`[noosguard] ${name} failed`, err);
    } finally {
      b.runs++;
      b.lastFinish = new Date().toISOString();
      b.lastDurationMs = Date.now() - t0;
    }
  };
}

export const heartbeats = () => [...beats.values()];
