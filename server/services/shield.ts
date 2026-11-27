import type { Queryable } from '../db';
import { uuid } from '../lib/crypto';
import { publish } from '../lib/bus';

type Scope = { id: string; livemode: boolean };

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

async function alert(q: Queryable, t: Scope, page: string, kind: string, severity: 'low' | 'medium' | 'high', detail: Record<string, unknown>) {
  // Collapse identical alerts within 10 minutes so a reload storm stays readable.
  const [dup] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM shield_alerts WHERE tenant_id=$1 AND livemode=$5 AND page=$2 AND kind=$3 AND detail=$4::jsonb
     AND created_at > NOW() - interval '10 minutes'`,
    [t.id, page, kind, JSON.stringify(detail), t.livemode],
  );
  if (Number(dup.n) > 0) return;
  await q.query(
    `INSERT INTO shield_alerts (id, tenant_id, page, kind, severity, detail, livemode) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [uuid(), t.id, page, kind, severity, JSON.stringify(detail), t.livemode],
  );
  publish(t, 'shield.alert', { page, kind, severity, detail });
}

function sameOrigin(url: string, origin: string) {
  try {
    return new URL(url, origin).origin === origin;
  } catch {
    return false;
  }
}

export async function ingestBeacon(q: Queryable, t: Scope, b: ShieldBeacon) {
  publish(t, 'sdk.beacon', { page: b.page, kind: b.kind, origin: b.origin });
  const page = b.page.slice(0, 200);
  const [{ n: pageKnown }] = await q.query<{ n: string }>(
    `SELECT COUNT(*) AS n FROM shield_scripts WHERE tenant_id=$1 AND livemode=$3 AND page=$2 AND first_seen < NOW() - interval '30 seconds'`,
    [t.id, page, t.livemode],
  );
  const learning = Number(pageKnown) === 0;

  for (const s of (b.scripts ?? []).slice(0, 80)) {
    const src = s.src.slice(0, 500);
    const [row] = await q.query<{ id: string; status: string; content_hash: string | null; integrity: string | null }>(
      `SELECT id, status, content_hash, integrity FROM shield_scripts WHERE tenant_id=$1 AND livemode=$4 AND page=$2 AND src=$3`,
      [t.id, page, src, t.livemode],
    );
    if (!row) {
      await q.query(
        `INSERT INTO shield_scripts (id, tenant_id, page, src, content_hash, integrity, livemode) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [uuid(), t.id, page, src, s.hash ?? null, s.integrity ?? null, t.livemode],
      );
      if (!learning) {
        await alert(q, t, page, 'NEW_SCRIPT', sameOrigin(src, b.origin) ? 'medium' : 'high', {
          src,
          note: 'Script not present in the authorized inventory for this payment page.',
        });
      }
      continue;
    }
    await q.query(`UPDATE shield_scripts SET last_seen=NOW() WHERE id=$1`, [row.id]);
    if (row.status === 'BLOCKED') {
      await alert(q, t, page, 'BLOCKED_SCRIPT_PRESENT', 'high', { src });
    }
    if (s.hash && row.content_hash && s.hash !== row.content_hash) {
      await alert(q, t, page, 'INTEGRITY_CHANGE', 'high', { src, before: row.content_hash, after: s.hash });
      await q.query(`UPDATE shield_scripts SET content_hash=$2, status='UNREVIEWED' WHERE id=$1`, [row.id, s.hash]);
    }
  }

  for (const f of (b.forms ?? []).slice(0, 20)) {
    if (f.action && !sameOrigin(f.action, b.origin)) {
      await alert(q, t, page, 'FORM_ACTION_FOREIGN', 'high', { action: f.action.slice(0, 300) });
    }
  }

  if (b.kind === 'mutation' && b.mutation) {
    const sev = b.mutation.type === 'form_action_changed' || b.mutation.type === 'input_listener' ? 'high' : 'medium';
    await alert(q, t, page, `DOM_${b.mutation.type.toUpperCase()}`, sev, { detail: b.mutation.detail.slice(0, 400) });
  }
}

export async function ingestCspReport(q: Queryable, t: Scope, report: Record<string, unknown>) {
  const body = (report['csp-report'] ?? report) as Record<string, unknown>;
  const page = String(body['document-uri'] ?? body.documentURL ?? 'unknown');
  let path = page;
  try {
    path = new URL(page).pathname;
  } catch {
    /* keep raw */
  }
  await alert(q, t, path.replace(/\/[0-9a-f-]{36}/gi, '/:id'), 'CSP_VIOLATION', 'medium', {
    directive: String(body['violated-directive'] ?? body.effectiveDirective ?? ''),
    blocked: String(body['blocked-uri'] ?? body.blockedURL ?? ''),
  });
}
