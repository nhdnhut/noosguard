import type { Db, Queryable } from '../db';
import type { TenantContext } from '../lib/access';
import { uuid } from '../lib/crypto';
import { badRequest, conflict, forbidden, notFound } from '../lib/http';
import { audit, SYSTEM, type Actor } from './audit';
import { dashUrl, mailConfigured } from './mail';
import { sendTemplate } from './mailer';
import { addLabel } from './ml/registry';
import { notifyTenant } from './notify';
import { merchantDecision, type Tenant } from './trust';

/* Fraud cases.
   A case opens by itself when a payment is held, when a provider reports a
   dispute, and when an anomaly alert fires; a person can also open one on
   any payment (an appeal of a denial, a suspicion). Each case has an owner,
   a due time and a timeline. Resolving a held payment's case goes through the
   normal merchant decision (same webhook, label and audit); confirming fraud
   or legit writes an 'analyst' label, the strongest training signal. */

export type CaseKind = 'HOLD' | 'DISPUTE' | 'ANOMALY' | 'MANUAL';
export type Resolution = 'approve' | 'reject' | 'fraud_confirmed' | 'legit_confirmed' | 'no_action' | 'decided_elsewhere';
type Scope = { id: string; livemode: boolean };

/** How long a case may wait before it is overdue. */
export const SLA_HOURS: Record<CaseKind, number> = { HOLD: 4, DISPUTE: 5 * 24, ANOMALY: 24, MANUAL: 3 * 24 };
const KIND_WEIGHT: Record<CaseKind, number> = { DISPUTE: 35, HOLD: 20, ANOMALY: 15, MANUAL: 10 };

/** 0–100: what kind of case, how much money (log scale, USD-ish), how risky the model thought it was. */
export async function priorityFor(q: Queryable, kind: CaseKind, sessionId: string | null) {
  let money = 0;
  let risk = 0;
  if (sessionId) {
    const [s] = await q.query<{ amount_cents: number; currency: string; p: number | null }>(
      `SELECT s.amount_cents, s.currency, (f.scores->'champion'->>'p')::float AS p
       FROM tx_sessions s LEFT JOIN tx_features f ON f.session_id = s.id WHERE s.id=$1`,
      [sessionId],
    );
    if (s) {
      const usd = s.currency === 'VND' ? s.amount_cents / 25_000 : s.amount_cents / 100;
      money = Math.min(35, Math.round(10 * Math.log10(1 + Math.max(0, usd))));
      risk = s.p == null ? 10 : Math.round(30 * s.p);
    }
  }
  return Math.max(0, Math.min(100, KIND_WEIGHT[kind] + money + risk));
}

async function event(
  q: Queryable,
  caseId: string,
  actor: Actor,
  kind: string,
  body: string | null = null,
  detail: Record<string, unknown> = {},
  file?: { data: Buffer; name: string; type: string },
) {
  await q.query(
    `INSERT INTO case_events (id, case_id, actor_id, actor_label, kind, body, detail, file, file_name, file_type, file_size)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [uuid(), caseId, actor.id, actor.label, kind, body, JSON.stringify(detail), file?.data ?? null, file?.name ?? null, file?.type ?? null, file?.data.length ?? null],
  );
  await q.query(`UPDATE cases SET updated_at=NOW() WHERE id=$1`, [caseId]);
}

/** Opens a case unless one already exists for this session+kind (or anomaly). Returns the case id. */
export async function openCase(
  q: Queryable,
  s: Scope,
  input: { kind: CaseKind; sessionId?: string | null; anomalyId?: string | null; title: string; note?: string | null; since?: string; quiet?: boolean },
  actor: Actor = SYSTEM,
) {
  const priority = await priorityFor(q, input.kind, input.sessionId ?? null);
  const id = uuid();
  // Numbers count per business. ON CONFLICT DO NOTHING covers both "this case
  // already exists" and "another insert took this number" without aborting a
  // surrounding transaction; the second one simply retries with the next number.
  for (let attempt = 0; attempt < 6; attempt++) {
    const rows = await q.query<{ id: string }>(
      `INSERT INTO cases (id, number, tenant_id, livemode, kind, session_id, anomaly_id, title, priority, due_at, opened_by)
       VALUES ($1, (SELECT COALESCE(MAX(number), 0) + 1 FROM cases WHERE tenant_id=$2), $2,$3,$4,$5,$6,$7,$8,
               COALESCE($11::timestamptz, NOW()) + make_interval(hours => $9), $10)
       ON CONFLICT DO NOTHING RETURNING id`,
      [id, s.id, s.livemode, input.kind, input.sessionId ?? null, input.anomalyId ?? null, input.title.slice(0, 200), priority, SLA_HOURS[input.kind], actor.label, input.since ?? null],
    );
    if (rows.length) break;
    const [existing] = await q.query<{ id: string }>(
      input.anomalyId ? `SELECT id FROM cases WHERE anomaly_id=$1` : `SELECT id FROM cases WHERE session_id=$1 AND kind=$2`,
      input.anomalyId ? [input.anomalyId] : [input.sessionId, input.kind],
    );
    if (existing) return { id: existing.id, created: false };
    if (attempt === 5) throw new Error('Could not allocate a case number.');
  }
  // Backlog picked up late: its due time counts from the payment, but nobody is paged for it.
  if (input.quiet) await q.query(`UPDATE cases SET overdue_notified_at=NOW() WHERE id=$1 AND due_at < NOW()`, [id]);
  await event(q, id, actor, 'opened', input.note ?? null, { kind: input.kind, priority });
  if (actor.id) await audit(q, actor, 'case.open', { tenantId: s.id, target: id, detail: { kind: input.kind, sessionId: input.sessionId ?? null } });
  return { id, created: true };
}

const holdTitle = (r: { order_ref: string; reasons: string[] }) => `Held: ${r.order_ref}${r.reasons[0] ? ` — ${r.reasons[0]}` : ''}`;

/** Opens the case for a payment that was just held (called after the decision commits). */
export async function openHoldCase(db: Db, e: { tenantId: string; livemode: boolean; sessionId: string; orderRef: string; reasons: string[] }) {
  if (e.orderRef.startsWith('LAB-')) return null; // Sandbox Lab traffic is synthetic: no work for people.
  return openCase(db, { id: e.tenantId, livemode: e.livemode }, { kind: 'HOLD', sessionId: e.sessionId, title: holdTitle({ order_ref: e.orderRef, reasons: e.reasons }) });
}

/** A provider reported a dispute (fraud) or its outcome on these sessions. */
export async function noteDispute(q: Queryable, s: Scope, sessionIds: string[], label: 'fraud' | 'legit', why: string) {
  for (const sid of sessionIds) {
    const [row] = await q.query<{ order_ref: string }>(`SELECT order_ref FROM tx_sessions WHERE id=$1`, [sid]);
    if (!row) continue;
    if (label === 'fraud') {
      const c = await openCase(q, s, { kind: 'DISPUTE', sessionId: sid, title: `Dispute: ${row.order_ref} — ${why}`, note: why });
      if (!c.created) await event(q, c.id, SYSTEM, 'note', `Provider update: ${why}`);
    } else {
      const [c] = await q.query<{ id: string }>(`SELECT id FROM cases WHERE session_id=$1 AND kind='DISPUTE'`, [sid]);
      if (c) await event(q, c.id, SYSTEM, 'note', `Provider update: ${why}`);
    }
  }
}

/** Periodic upkeep: open cases for held payments that have none, close the
    ones whose payment was decided elsewhere, and send overdue reminders. */
export async function syncCases(db: Db) {
  const held = await db.query<{ id: string; tenant_id: string; livemode: boolean; order_ref: string; reasons: string[]; created_at: string }>(
    `SELECT s.id, s.tenant_id, s.livemode, s.order_ref, s.reasons, s.created_at FROM tx_sessions s
     WHERE s.verdict='HOLD' AND s.review_status='PENDING' AND s.created_at > NOW() - interval '30 days' AND s.order_ref NOT LIKE 'LAB-%'
       AND NOT EXISTS (SELECT 1 FROM cases c WHERE c.session_id=s.id AND c.kind='HOLD') LIMIT 500`,
  );
  for (const h of held) {
    await openCase(db, { id: h.tenant_id, livemode: h.livemode }, { kind: 'HOLD', sessionId: h.id, title: holdTitle(h), since: h.created_at, quiet: true });
  }

  const decided = await db.query<{ id: string; review_status: string; reviewer: string | null }>(
    `SELECT c.id, s.review_status, COALESCE(u.email, CASE WHEN s.reviewed_by IS NULL THEN 'automatic timer or customer' END) AS reviewer
     FROM cases c JOIN tx_sessions s ON s.id=c.session_id LEFT JOIN users u ON u.id=s.reviewed_by
     WHERE c.kind='HOLD' AND c.status<>'RESOLVED' AND (s.review_status IS DISTINCT FROM 'PENDING')`,
  );
  for (const d of decided) {
    await db.query(`UPDATE cases SET status='RESOLVED', resolution='decided_elsewhere', resolved_by='system', resolved_at=NOW() WHERE id=$1 AND status<>'RESOLVED'`, [d.id]);
    await event(db, d.id, SYSTEM, 'resolve', null, { resolution: 'decided_elsewhere', reviewStatus: d.review_status, by: d.reviewer });
  }

  const overdue = await db.query<{ id: string; number: string; tenant_id: string; livemode: boolean; title: string; email: string | null }>(
    `UPDATE cases c SET overdue_notified_at=NOW() FROM cases c2 LEFT JOIN users u ON u.id=c2.assignee_id
     WHERE c.id=c2.id AND c.status<>'RESOLVED' AND c.due_at < NOW() AND c.overdue_notified_at IS NULL
     RETURNING c.id, c.number, c.tenant_id, c.livemode, c.title, u.email`,
  );
  // One message per business and mode per sweep, not one per case.
  const groups = new Map<string, typeof overdue>();
  for (const o of overdue) {
    await event(db, o.id, SYSTEM, 'overdue');
    const k = `${o.tenant_id}|${o.livemode}`;
    groups.set(k, [...(groups.get(k) ?? []), o]);
    if (o.email && mailConfigured()) {
      const [r] = await db.query<{ id: string; locale: string | null }>(`SELECT id, locale FROM users WHERE email=$1`, [o.email]);
      void sendTemplate(db, 'case_overdue', o.email, { number: o.number, title: o.title, caseUrl: dashUrl(`/admin/cases/${o.id}`) }, { locale: r?.locale, userId: r?.id });
    }
  }
  for (const list of groups.values()) {
    const { tenant_id, livemode } = list[0];
    const lines = list.slice(0, 5).map((o) => `#${o.number} ${o.title}${o.email ? ` (${o.email})` : ' (nobody owns it)'}`);
    const more = list.length > 5 ? `\n…and ${list.length - 5} more` : '';
    void notifyTenant(db, tenant_id, 'case.overdue', `NoosGuard: ${list.length} case(s) overdue${livemode ? '' : ' (test)'}`, `${lines.join('\n')}${more}\n${dashUrl('/admin/cases')}`);
  }
  return { opened: held.length, closed: decided.length, overdue: overdue.length };
}

/* ------------------------------------------------------------ reads ---- */

export async function listCases(
  q: Queryable,
  s: Scope,
  f: { status?: string; kind?: string; assignee?: string; overdue?: boolean; userId: string; limit?: number },
) {
  const where = ['c.tenant_id=$1', 'c.livemode=$2'];
  const args: unknown[] = [s.id, s.livemode];
  if (f.status === 'active') where.push(`c.status<>'RESOLVED'`);
  else if (f.status && ['OPEN', 'INVESTIGATING', 'RESOLVED'].includes(f.status)) where.push(`c.status=$${args.push(f.status)}`);
  if (f.kind && ['HOLD', 'DISPUTE', 'ANOMALY', 'MANUAL'].includes(f.kind)) where.push(`c.kind=$${args.push(f.kind)}`);
  if (f.assignee === 'me') where.push(`c.assignee_id=$${args.push(f.userId)}`);
  else if (f.assignee === 'none') where.push(`c.assignee_id IS NULL`);
  if (f.overdue) where.push(`c.status<>'RESOLVED' AND c.due_at < NOW()`);
  const rows = await q.query(
    `SELECT c.id, c.number, c.kind, c.title, c.status, c.resolution, c.priority, c.due_at, c.created_at, c.updated_at, c.resolved_at,
            c.session_id, c.assignee_id, u.name AS assignee_name, u.email AS assignee_email,
            s.order_ref, s.amount_cents, s.currency, s.verdict, s.review_status,
            (c.status<>'RESOLVED' AND c.due_at < NOW()) AS overdue
     FROM cases c LEFT JOIN users u ON u.id=c.assignee_id LEFT JOIN tx_sessions s ON s.id=c.session_id
     WHERE ${where.join(' AND ')}
     ORDER BY (c.status='RESOLVED'), (c.status<>'RESOLVED' AND c.due_at < NOW()) DESC, c.priority DESC, c.due_at ASC
     LIMIT ${Math.min(500, f.limit ?? 200)}`,
    args,
  );
  const [counts] = await q.query<{ open: string; mine: string; overdue: string; unassigned: string }>(
    `SELECT COUNT(*) FILTER (WHERE status<>'RESOLVED') AS open,
            COUNT(*) FILTER (WHERE status<>'RESOLVED' AND assignee_id=$3) AS mine,
            COUNT(*) FILTER (WHERE status<>'RESOLVED' AND due_at < NOW()) AS overdue,
            COUNT(*) FILTER (WHERE status<>'RESOLVED' AND assignee_id IS NULL) AS unassigned
     FROM cases WHERE tenant_id=$1 AND livemode=$2`,
    [s.id, s.livemode, f.userId],
  );
  return { cases: rows, counts: { open: Number(counts.open), mine: Number(counts.mine), overdue: Number(counts.overdue), unassigned: Number(counts.unassigned) } };
}

async function loadCase(q: Queryable, s: Scope, id: string, lock = false) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound('Case not found.');
  const [c] = await q.query<{
    id: string; number: string; kind: CaseKind; status: string; resolution: Resolution | null; session_id: string | null; anomaly_id: string | null;
    assignee_id: string | null; title: string; priority: number; due_at: string; created_at: string; resolved_at: string | null; resolved_by: string | null; opened_by: string;
  }>(`SELECT * FROM cases WHERE id=$1 AND tenant_id=$2 AND livemode=$3 ${lock ? 'FOR UPDATE' : ''}`, [id, s.id, s.livemode]);
  if (!c) throw notFound('Case not found.');
  return c;
}

export async function getCase(q: Queryable, s: Scope, id: string) {
  const c = await loadCase(q, s, id);
  const [assignee] = c.assignee_id ? await q.query<{ name: string; email: string }>(`SELECT name, email FROM users WHERE id=$1`, [c.assignee_id]) : [];
  const timeline = await q.query(
    `SELECT id, actor_label, kind, body, detail, file_name, file_type, file_size, created_at FROM case_events WHERE case_id=$1 ORDER BY created_at, id`,
    [c.id],
  );
  const [anomaly] = c.anomaly_id ? await q.query(`SELECT kind, detail, created_at FROM anomaly_alerts WHERE id=$1`, [c.anomaly_id]) : [];
  const members = await q.query<{ id: string; name: string; email: string; role: string }>(
    `SELECT u.id, u.name, u.email, m.role FROM tenant_members m JOIN users u ON u.id=m.user_id
     WHERE m.tenant_id=$1 AND NOT u.disabled AND m.role IN ('OWNER','ADMIN','ANALYST','APPROVER') ORDER BY u.name`,
    [s.id],
  );
  const [sess] = c.session_id ? await q.query<{ order_ref: string }>(`SELECT order_ref FROM tx_sessions WHERE id=$1`, [c.session_id]) : [];
  return { case: { ...c, order_ref: sess?.order_ref ?? null, overdue: c.status !== 'RESOLVED' && new Date(c.due_at).getTime() < Date.now(), assignee: assignee ?? null }, timeline, anomaly: anomaly ?? null, members };
}

export async function caseFile(q: Queryable, s: Scope, caseId: string, eventId: string) {
  await loadCase(q, s, caseId);
  const [f] = await q.query<{ file: Buffer; file_name: string; file_type: string }>(
    `SELECT file, file_name, file_type FROM case_events WHERE id=$1 AND case_id=$2 AND file IS NOT NULL`,
    [eventId, caseId],
  );
  if (!f) throw notFound('File not found.');
  return f;
}

/* ----------------------------------------------------------- writes ---- */

async function isWorker(q: Queryable, tenantId: string, userId: string) {
  const [m] = await q.query(`SELECT 1 FROM tenant_members WHERE tenant_id=$1 AND user_id=$2 AND role IN ('OWNER','ADMIN','ANALYST','APPROVER')`, [tenantId, userId]);
  return Boolean(m);
}

export async function assignCase(db: Db, t: TenantContext, id: string, assigneeId: string | null) {
  t.require('cases');
  return db.tx(async (q) => {
    const c = await loadCase(q, t.tenant, id, true);
    if (c.status === 'RESOLVED') throw conflict('This case is resolved. Reopen it first.');
    if (assigneeId && !(await isWorker(q, t.tenant.id, assigneeId))) throw badRequest('That person cannot work cases for this business.');
    await q.query(`UPDATE cases SET assignee_id=$2, status=CASE WHEN $2::uuid IS NOT NULL AND status='OPEN' THEN 'INVESTIGATING' ELSE status END WHERE id=$1`, [id, assigneeId]);
    const [who] = assigneeId ? await q.query<{ email: string }>(`SELECT email FROM users WHERE id=$1`, [assigneeId]) : [];
    await event(q, id, t.actor, 'assign', null, { to: who?.email ?? null });
    await audit(q, t.actor, 'case.assign', { tenantId: t.tenant.id, target: id, detail: { to: who?.email ?? null } });
  });
}

export async function setCaseStatus(db: Db, t: TenantContext, id: string, status: 'OPEN' | 'INVESTIGATING') {
  t.require('cases');
  return db.tx(async (q) => {
    const c = await loadCase(q, t.tenant, id, true);
    if (c.status === 'RESOLVED') throw conflict('This case is resolved. Reopen it first.');
    await q.query(`UPDATE cases SET status=$2 WHERE id=$1`, [id, status]);
    await event(q, id, t.actor, 'status', null, { from: c.status, to: status });
  });
}

export async function addNote(db: Db, t: TenantContext, id: string, body: string, mentions: string[]) {
  if (!t.can('cases') && !t.can('review')) throw forbidden('Your role cannot add notes to cases.');
  const c = await loadCase(db, t.tenant, id);
  const valid: Array<{ id: string; email: string }> = [];
  for (const m of [...new Set(mentions)].slice(0, 10)) {
    const [u] = await db.query<{ id: string; email: string }>(
      `SELECT u.id, u.email FROM tenant_members tm JOIN users u ON u.id=tm.user_id WHERE tm.tenant_id=$1 AND u.id=$2`,
      [t.tenant.id, m],
    );
    if (u) valid.push(u);
  }
  await event(db, id, t.actor, 'note', body, { mentions: valid.map((v) => v.email) });
  if (mailConfigured()) {
    for (const v of valid) {
      if (v.id === t.user.id) continue;
      const [r] = await db.query<{ locale: string | null }>(`SELECT locale FROM users WHERE id=$1`, [v.id]);
      void sendTemplate(db, 'case_mention', v.email, { number: String(c.number), author: t.user.email, body, caseUrl: dashUrl(`/admin/cases/${id}`) }, { locale: r?.locale, userId: v.id, triggeredBy: t.user.id });
    }
  }
  return { mentioned: valid.map((v) => v.email), emailed: mailConfigured() };
}

const FILE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain', 'text/csv']);
/** Checks the first bytes match the declared type, so a renamed file can't pose as an image or PDF. */
function sniff(data: Buffer, type: string) {
  const starts = (sig: number[]) => sig.every((b, i) => data[i] === b);
  if (type === 'image/png') return starts([0x89, 0x50, 0x4e, 0x47]);
  if (type === 'image/jpeg') return starts([0xff, 0xd8, 0xff]);
  if (type === 'image/webp') return data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP';
  if (type === 'application/pdf') return data.subarray(0, 5).toString() === '%PDF-';
  return !data.subarray(0, 4096).includes(0); // text: no NUL bytes
}

export async function addEvidence(
  db: Db,
  t: TenantContext,
  id: string,
  input: { text?: string; url?: string; file?: { name: string; type: string; data: Buffer } },
) {
  t.require('cases');
  const c = await loadCase(db, t.tenant, id);
  if (c.status === 'RESOLVED') throw conflict('This case is resolved. Reopen it first.');
  if (!input.text && !input.url && !input.file) throw badRequest('Add a note, a link or a file.');
  if (input.url && !/^https:\/\//i.test(input.url)) throw badRequest('Links must start with https://');
  if (input.file) {
    if (!FILE_TYPES.has(input.file.type)) throw badRequest('Files can be PNG, JPEG, WebP, PDF, TXT or CSV.');
    if (input.file.data.length > 2 * 1024 * 1024) throw badRequest('Files can be at most 2 MB.');
    if (!sniff(input.file.data, input.file.type)) throw badRequest('The file content does not match its type.');
  }
  await event(db, id, t.actor, 'evidence', input.text ?? null, { url: input.url ?? null }, input.file ? { data: input.file.data, name: input.file.name.slice(0, 120), type: input.file.type } : undefined);
  await audit(db, t.actor, 'case.evidence', { tenantId: t.tenant.id, target: id, detail: { file: input.file?.name ?? null, url: input.url ?? null } });
}

export async function resolveCase(db: Db, t: TenantContext, id: string, resolution: Exclude<Resolution, 'decided_elsewhere'>, note: string | null) {
  return db.tx(async (q) => {
    const c = await loadCase(q, t.tenant, id, true);
    if (c.status === 'RESOLVED') throw conflict('This case is already resolved.');
    if (resolution === 'approve' || resolution === 'reject') {
      // Releasing or rejecting a held payment is the checker's job (owner / approver).
      t.require('review');
      if (c.kind !== 'HOLD' || !c.session_id) throw badRequest('Only a held payment can be approved or rejected.');
      await merchantDecision(q, t.tenant as Tenant, { sessionId: c.session_id, decision: resolution === 'approve' ? 'release' : 'reject', note: note ?? undefined }, t.actor);
    } else {
      t.require('cases');
      if ((resolution === 'fraud_confirmed' || resolution === 'legit_confirmed') && !c.session_id) throw badRequest('Only a case about a payment can confirm fraud or legit.');
      if (c.kind === 'HOLD' && c.session_id) {
        const [s] = await q.query<{ review_status: string }>(`SELECT review_status FROM tx_sessions WHERE id=$1`, [c.session_id]);
        if (s?.review_status === 'PENDING') throw conflict('This payment is still held. Approve or reject it to close the case.');
      }
      if (c.session_id && resolution !== 'no_action') {
        await addLabel(q, t.tenant, c.session_id, 'analyst', resolution === 'fraud_confirmed' ? 'fraud' : 'legit', t.actor.label);
      }
    }
    await q.query(`UPDATE cases SET status='RESOLVED', resolution=$2, resolved_by=$3, resolved_at=NOW() WHERE id=$1`, [id, resolution, t.actor.label]);
    await event(q, id, t.actor, 'resolve', note, { resolution });
    await audit(q, t.actor, 'case.resolve', { tenantId: t.tenant.id, target: id, detail: { resolution, kind: c.kind, sessionId: c.session_id } });
  });
}

export async function reopenCase(db: Db, t: TenantContext, id: string, note: string | null) {
  t.require('cases');
  return db.tx(async (q) => {
    const c = await loadCase(q, t.tenant, id, true);
    if (c.status !== 'RESOLVED') throw conflict('This case is not resolved.');
    if (c.resolution === 'approve' || c.resolution === 'reject') throw conflict('A released or rejected payment cannot be undone; open a new case on the payment instead.');
    await q.query(
      `UPDATE cases SET status='INVESTIGATING', resolution=NULL, resolved_by=NULL, resolved_at=NULL, overdue_notified_at=NULL,
         due_at=GREATEST(due_at, NOW() + interval '24 hours') WHERE id=$1`,
      [id],
    );
    await event(q, id, t.actor, 'reopened', note);
    await audit(q, t.actor, 'case.reopen', { tenantId: t.tenant.id, target: id });
  });
}

/** Opens a case by hand on any payment (an appeal, a suspicion). */
export async function openManualCase(db: Db, t: TenantContext, sessionId: string, note: string | null) {
  t.require('cases');
  const [s] = await db.query<{ order_ref: string; verdict: string | null }>(
    `SELECT order_ref, verdict FROM tx_sessions WHERE id=$1 AND tenant_id=$2 AND livemode=$3`,
    [sessionId, t.tenant.id, t.livemode],
  );
  if (!s) throw notFound('Payment not found.');
  return openCase(db, t.tenant, { kind: 'MANUAL', sessionId, title: `Review: ${s.order_ref}${s.verdict ? ` (${s.verdict})` : ''}`, note }, t.actor);
}

/* --------------------------------------------------- evidence pack ---- */

/** Facts for a chargeback response, taken only from what NoosGuard recorded.
    Anything not recorded is listed under `missing`, never guessed. */
export async function evidencePack(q: Queryable, s: Scope & { name?: string }, id: string) {
  const c = await loadCase(q, s, id);
  if (!c.session_id) throw badRequest('This case is not about a payment.');
  const [x] = await q.query<{
    order_ref: string; payment_ref: string | null; amount_cents: number; currency: string; created_at: string; decided_at: string | null;
    verdict: string | null; review_status: string | null; reviewed_at: string | null; approval_method: string | null; action: string | null;
    customer_ref: string; device_id: string | null; card_brand: string | null; card_issuer: string | null; card_bin: string | null; card_last4: string | null;
    card_country: string | null; geo_country: string | null; geo_city: string | null; customer_email_domain: string | null; tenant_name: string;
  }>(
    `SELECT s.*, t.name AS tenant_name FROM tx_sessions s JOIN tenants t ON t.id=s.tenant_id WHERE s.id=$1`,
    [c.session_id],
  );
  const missing: string[] = [];
  let device: Record<string, unknown> | null = null;
  if (x.approval_method === 'device_key' && x.device_id) {
    const [d] = await q.query<{ enrolled_at: string; thumbprint: string; status: string }>(`SELECT enrolled_at, thumbprint, status FROM devices WHERE id=$1`, [x.device_id]);
    const [prior] = await q.query<{ n: string }>(
      `SELECT COUNT(*) AS n FROM tx_sessions WHERE device_id=$1 AND id<>$2 AND created_at < $3 AND approval_method='device_key' AND verdict='ALLOW'`,
      [x.device_id, c.session_id, x.created_at],
    );
    if (d) device = { enrolledAt: d.enrolled_at, keyThumbprint: d.thumbprint.slice(0, 16), status: d.status, earlierApprovedPayments: Number(prior.n) };
  }
  let noosid: Record<string, unknown> | null = null;
  if (x.approval_method === 'passkey') {
    const [a] = await q.query<{ decided_at: string; credential_id: string | null; user_agent: string | null; status: string }>(
      `SELECT decided_at, credential_id, user_agent, status FROM noosid_approvals WHERE session_id=$1 AND status IN ('APPROVED','DENIED') ORDER BY decided_at DESC LIMIT 1`,
      [c.session_id],
    );
    if (a) noosid = { status: a.status, decidedAt: a.decided_at, credential: a.credential_id ? `${a.credential_id.slice(0, 12)}…` : null, userAgent: a.user_agent };
  }
  if (!x.approval_method) missing.push('customer_authentication');
  const [hist] = await q.query<{ first_seen: string; paid: string; fraud: string }>(
    `SELECT MIN(s.created_at) AS first_seen,
            COUNT(*) FILTER (WHERE s.id<>$4 AND s.created_at < $5 AND (s.verdict='ALLOW' OR s.review_status='RELEASED')) AS paid,
            COUNT(*) FILTER (WHERE s.id<>$4 AND EXISTS (SELECT 1 FROM ai_labels l WHERE l.session_id=s.id AND l.label='fraud')) AS fraud
     FROM tx_sessions s WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.customer_ref=$3`,
    [s.id, s.livemode, x.customer_ref, c.session_id, x.created_at],
  );
  if (!x.payment_ref) missing.push('payment_reference');
  if (!x.geo_country) missing.push('shopper_location');
  if (!x.card_country) missing.push('card_country');
  const evidence = await q.query<{ id: string; actor_label: string; body: string | null; detail: { url?: string | null }; file_name: string | null; created_at: string }>(
    `SELECT id, actor_label, body, detail, file_name, created_at FROM case_events WHERE case_id=$1 AND kind='evidence' ORDER BY created_at`,
    [c.id],
  );
  if (!evidence.length) missing.push('merchant_evidence (shipping proof, customer messages)');
  const labels = await q.query(`SELECT source, label, actor, created_at FROM ai_labels WHERE session_id=$1 ORDER BY created_at`, [c.session_id]);
  return {
    generatedAt: new Date().toISOString(),
    case: { id: c.id, number: Number(c.number), kind: c.kind },
    merchant: x.tenant_name,
    transaction: {
      orderRef: x.order_ref, paymentRef: x.payment_ref, amountCents: x.amount_cents, currency: x.currency, createdAt: x.created_at,
      decidedAt: x.decided_at, verdict: x.verdict, review: x.review_status, reviewedAt: x.reviewed_at,
    },
    authentication: { method: x.approval_method, customerAction: x.action, device, noosid },
    card: { brand: x.card_brand, issuer: x.card_issuer, bin: x.card_bin, last4: x.card_last4, country: x.card_country },
    location: { country: x.geo_country, city: x.geo_city, cardCountry: x.card_country, matchesCard: x.geo_country && x.card_country ? x.geo_country === x.card_country : null },
    customer: { emailDomain: x.customer_email_domain, firstSeen: hist.first_seen, earlierPaidOrders: Number(hist.paid), otherPaymentsLabelledFraud: Number(hist.fraud) },
    evidence: evidence.map((e) => ({ at: e.created_at, by: e.actor_label, text: e.body, url: e.detail?.url ?? null, file: e.file_name })),
    labels,
    missing,
  };
}
