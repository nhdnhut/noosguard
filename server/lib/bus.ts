/* In-process event bus feeding the console's real-time streams (SSE).
   Events are scoped to tenant + Test/Live mode. Single-node by design; a
   multi-node deployment would back this with Redis pub/sub or LISTEN/NOTIFY. */

export interface BusEvent {
  id: number;
  tenantId: string;
  livemode: boolean;
  type: string;
  at: string;
  data: Record<string, unknown>;
}

type Listener = (e: BusEvent) => void;
const listeners = new Set<Listener>();
let seq = 0;
const recent: BusEvent[] = [];

export function publish(
  scope: { id: string; livemode: boolean },
  type: string,
  data: Record<string, unknown> = {},
) {
  const e: BusEvent = { id: ++seq, tenantId: scope.id, livemode: scope.livemode, type, at: new Date().toISOString(), data };
  recent.push(e);
  if (recent.length > 500) recent.shift();
  listeners.forEach((fn) => {
    try {
      fn(e);
    } catch {
      /* a broken subscriber must not break the publisher */
    }
  });
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function recentEvents(tenantId: string, livemode: boolean, limit = 50) {
  return recent.filter((e) => e.tenantId === tenantId && e.livemode === livemode).slice(-limit);
}
