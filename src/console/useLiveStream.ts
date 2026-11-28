import { useEffect, useRef, useState } from 'react';
import { useConsole } from './ConsoleAuth';

export interface LiveEvent {
  id: number;
  type: string;
  at: string;
  data: Record<string, unknown>;
}

/* Subscribes to /api/stream (Server-Sent Events) for the selected business +
   mode. EventSource reconnects on its own; we keep the last N events. */
export function useLiveStream(limit = 60, paused = false) {
  const { tenantId, mode } = useConsole();
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (!tenantId || typeof EventSource === 'undefined') return;
    setEvents([]);
    const es = new EventSource(`/api/stream?tenant=${tenantId}&mode=${mode}`);
    es.addEventListener('open', () => setConnected(true));
    es.addEventListener('error', () => setConnected(false));
    es.addEventListener('ng', (msg) => {
      if (pausedRef.current) return;
      try {
        const e = JSON.parse((msg as MessageEvent).data) as LiveEvent;
        setEvents((prev) => (prev.some((p) => p.id === e.id) ? prev : [e, ...prev].slice(0, limit)));
      } catch {
        /* ignore malformed frames */
      }
    });
    return () => es.close();
  }, [tenantId, mode, limit]);

  return { events, connected };
}

/** Human-readable one-liner for a live event. */
export function describeLive(e: LiveEvent): string {
  const d = e.data as Record<string, string | number | null | undefined>;
  switch (e.type) {
    case 'session.created':
      return `Session opened · ${d.orderRef ?? ''}`;
    case 'session.blocked':
      return `Blocked at create · ${d.orderRef ?? ''}`;
    case 'session.decided':
      return `${d.verdict} · ${d.orderRef ?? ''}`;
    case 'session.reviewed':
      return `Review ${d.status} · ${d.orderRef ?? ''}`;
    case 'pulse.decision':
      return `Pulse ${d.verdict} · BIN ${d.bin}`;
    case 'shield.alert':
      return `Shield ${d.kind} (${d.severity})`;
    case 'sdk.beacon':
      return `SDK beacon · ${d.page}`;
    case 'api.request':
      return `API ${d.method} ${d.path}`;
    case 'payment.event':
      return `Payment ${d.outcome}${d.bin ? ` · BIN ${d.bin}` : ''}`;
    case 'webhook.attempt':
      return `Webhook ${d.event} → ${d.ok ? `${d.status} in ${d.durationMs} ms` : 'failed'}`;
    case 'device.enrolled':
      return `NoosID device enrolled · ${d.customerRef}`;
    case 'card.first_seen':
      return `New card · ${d.issuer} ${d.bin}…${d.last4}`;
    case 'card.status':
      return `Card ${d.bin}…${d.last4} → ${d.status}`;
    case 'ai.window':
      return `NoosAI window · ${d.predictedClass}`;
    case 'ai.proposal':
      return `NoosAI drafted ${d.kind}`;
    case 'policy.submitted':
      return `Policy submitted · ${d.kind}`;
    case 'policy.decided':
      return `Policy ${d.decision} · ${d.kind}`;
    case 'lab.step':
      return `Lab · ${d.actor}: ${d.action} → ${d.outcome}`;
    case 'lab.progress':
      return `Lab run ${String(d.runId ?? '').slice(0, 6).toUpperCase()} ${String(d.status ?? '').toLowerCase()}`;
    case 'lab.dataset':
      return `Lab dataset ${d.status ?? `${d.progress}%`}`;
    case 'noosid.linked':
      return `NoosID linked · ${d.customerRef}`;
    case 'noosid.approval.requested':
      return `NoosID approval requested · ${d.customerRef}`;
    default:
      return e.type;
  }
}

export function liveTone(e: LiveEvent): 'ok' | 'warn' | 'bad' | 'info' | 'ai' | 'neutral' {
  const d = e.data as Record<string, unknown>;
  if (e.type === 'session.decided') return d.verdict === 'ALLOW' ? 'ok' : d.verdict === 'HOLD' ? 'warn' : 'bad';
  if (e.type === 'session.blocked') return 'bad';
  if (e.type === 'pulse.decision') return d.verdict === 'BLOCK' ? 'bad' : d.verdict === 'CHALLENGE' ? 'warn' : 'ok';
  if (e.type === 'shield.alert') return d.severity === 'high' ? 'bad' : 'warn';
  if (e.type === 'webhook.attempt') return d.ok ? 'ok' : 'bad';
  if (e.type.startsWith('ai.') || e.type.startsWith('policy.')) return 'ai';
  if (e.type === 'lab.step') return d.outcome === 'blocked' || d.outcome === 'denied' ? 'warn' : 'neutral';
  if (e.type.startsWith('noosid.')) return 'info';
  if (e.type === 'payment.event') return d.outcome === 'approved' ? 'ok' : d.outcome === 'declined' ? 'warn' : 'neutral';
  return 'info';
}
