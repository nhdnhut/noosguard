import type { Queryable } from '../db';
import { uuid } from '../lib/crypto';

/* NoosShield — payment-page script inventory and tamper detection, mapped to the
   intent of PCI DSS v4.0.1 Req. 6.4.3 (inventory + authorization of every
   payment-page script) and 11.6.1 (change/tamper detection). Telemetry only:
   NoosShield is not a PCI DSS certification. */

export interface ShieldScript {
  src: string;
  integrity?: string | null;
  hash?: string | null;
}

export interface ShieldBeacon {
  page: string;
  origin: string;
  kind: 'inventory' | 'mutation';
  scripts?: ShieldScript[];
  forms?: Array<{ action: string }>;
  iframes?: string[];
  mutation?: { type: 'script_added' | 'form_action_changed' | 'iframe_added' | 'input_listener'; detail: string };
}

async function alert(q: Queryable, tenantId: string, page: string, kind: string, severity: 'low' | 'medium' | 'high', detail: Record<string, unknown>) {
  // Collapse identical alerts within 10 minutes so a reload storm stays readable.
  const [dup] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM shield_alerts WHERE tenant_id=$1 AND page=$2 AND kind=$3 AND detail=$4::jsonb
     AND created_at > NOW() - interval '10 minutes'`,
    [tenantId, page, kind, JSON.stringify(detail)],
  );
  if (Number(dup.n) > 0) return;
  await q.query(
    `INSERT INTO shield_alerts (id, tenant_id, page, kind, severity, detail) VALUES ($1,$2,$3,$4,$5,$6)`,
    [uuid(), tenantId, page, kind, severity, JSON.stringify(detail)],
  );
}

function sameOrigin(url: string, origin: string) {
  try {
    return new URL(url, origin).origin === origin;
  } catch {
    return false;
  }
}

export async function ingestBeacon(q: Queryable, tenantId: string, b: ShieldBeacon) {
  const page = b.page.slice(0, 200);
  const [{ n: pageKnown }] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM shield_scripts WHERE tenant_id=$1 AND page=$2 AND first_seen < NOW() - interval '30 seconds'`,
    [tenantId, page],
  );
  const learning = Number(pageKnown) === 0;

  for (const s of (b.scripts ?? []).slice(0, 80)) {
    const src = s.src.slice(0, 500);
    const [row] = await q.query<{ id: string; status: string; content_hash: string | null; integrity: string | null }>(
      `SELECT id, status, content_hash, integrity FROM shield_scripts WHERE tenant_id=$1 AND page=$2 AND src=$3`,
      [tenantId, page, src],
    );
    if (!row) {
      await q.query(
        `INSERT INTO shield_scripts (id, tenant_id, page, src, content_hash, integrity) VALUES ($1,$2,$3,$4,$5,$6)`,
        [uuid(), tenantId, page, src, s.hash ?? null, s.integrity ?? null],
      );
      if (!learning) {
        await alert(q, tenantId, page, 'NEW_SCRIPT', sameOrigin(src, b.origin) ? 'medium' : 'high', {
          src,
          note: 'Script not present in the authorized inventory for this payment page.',
        });
      }
      continue;
    }
    await q.query(`UPDATE shield_scripts SET last_seen=NOW() WHERE id=$1`, [row.id]);
    if (row.status === 'BLOCKED') {
      await alert(q, tenantId, page, 'BLOCKED_SCRIPT_PRESENT', 'high', { src });
    }
    if (s.hash && row.content_hash && s.hash !== row.content_hash) {
      await alert(q, tenantId, page, 'INTEGRITY_CHANGE', 'high', { src, before: row.content_hash, after: s.hash });
      await q.query(`UPDATE shield_scripts SET content_hash=$2, status='UNREVIEWED' WHERE id=$1`, [row.id, s.hash]);
    }
  }

  for (const f of (b.forms ?? []).slice(0, 20)) {
    if (f.action && !sameOrigin(f.action, b.origin)) {
      await alert(q, tenantId, page, 'FORM_ACTION_FOREIGN', 'high', { action: f.action.slice(0, 300) });
    }
  }

  if (b.kind === 'mutation' && b.mutation) {
    const sev = b.mutation.type === 'form_action_changed' || b.mutation.type === 'input_listener' ? 'high' : 'medium';
    await alert(q, tenantId, page, `DOM_${b.mutation.type.toUpperCase()}`, sev, { detail: b.mutation.detail.slice(0, 400) });
  }
}

export async function ingestCspReport(q: Queryable, tenantId: string, report: Record<string, unknown>) {
  const body = (report['csp-report'] ?? report) as Record<string, unknown>;
  const page = String(body['document-uri'] ?? body.documentURL ?? 'unknown');
  let path = page;
  try {
    path = new URL(page).pathname;
  } catch {
    /* keep raw */
  }
  await alert(q, tenantId, path.replace(/\/[0-9a-f-]{36}/gi, '/:id'), 'CSP_VIOLATION', 'medium', {
    directive: String(body['violated-directive'] ?? body.effectiveDirective ?? ''),
    blocked: String(body['blocked-uri'] ?? body.blockedURL ?? ''),
  });
}
