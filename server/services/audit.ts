import type { Queryable } from '../db';
import { uuid } from '../lib/crypto';

export interface Actor {
  id: string | null;
  label: string;
}

export const SYSTEM: Actor = { id: null, label: 'system' };

export async function audit(
  q: Queryable,
  actor: Actor,
  action: string,
  opts: { tenantId?: string | null; target?: string; detail?: Record<string, unknown> } = {},
) {
  await q.query(
    `INSERT INTO audit_events (id, actor_id, actor_label, action, tenant_id, target, detail)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [uuid(), actor.id, actor.label, action, opts.tenantId ?? null, opts.target ?? null, JSON.stringify(opts.detail ?? {})],
  );
}
