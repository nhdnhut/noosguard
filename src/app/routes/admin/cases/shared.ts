import type { Tone } from '../../../../console/ui';

export type CaseKind = 'HOLD' | 'DISPUTE' | 'ANOMALY' | 'MANUAL';
export type CaseStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED';
export type Resolution = 'approve' | 'reject' | 'fraud_confirmed' | 'legit_confirmed' | 'no_action' | 'decided_elsewhere';

export interface CaseRow {
  id: string;
  number: string;
  kind: CaseKind;
  title: string;
  status: CaseStatus;
  resolution: Resolution | null;
  priority: number;
  due_at: string;
  created_at: string;
  resolved_at: string | null;
  session_id: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  assignee_email: string | null;
  order_ref: string | null;
  amount_cents: number | null;
  currency: string | null;
  overdue: boolean;
}

export const kindTone: Record<CaseKind, Tone> = { HOLD: 'warn', DISPUTE: 'bad', ANOMALY: 'ai', MANUAL: 'neutral' };
export const statusTone: Record<CaseStatus, Tone> = { OPEN: 'info', INVESTIGATING: 'warn', RESOLVED: 'ok' };

/** "3 h", "2 d", "12 min": the largest unit that fits. */
export function span(ms: number, locale: string) {
  const m = Math.max(1, Math.round(Math.abs(ms) / 60_000));
  const vi = locale === 'vi';
  if (m < 60) return `${m} ${vi ? 'phút' : 'min'}`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} ${vi ? 'giờ' : 'h'}`;
  return `${Math.round(h / 24)} ${vi ? 'ngày' : 'd'}`;
}

/** Priority as a bar of 5 ticks; the number is in the title for screen readers. */
export function priorityLevel(p: number) {
  return Math.max(1, Math.min(5, Math.ceil(p / 20)));
}
