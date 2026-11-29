import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../../console/api';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, fill, fmtMoney, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { type CaseRow, kindTone, priorityLevel, span, statusTone } from './cases/shared';

interface ListPayload {
  cases: CaseRow[];
  counts: { open: number; mine: number; overdue: number; unassigned: number };
  can: { work: boolean; review: boolean };
  me: string;
}

function Priority({ value }: { value: number }) {
  const n = priorityLevel(value);
  return (
    <span className="inline-flex items-center gap-0.5" title={String(value)} aria-label={String(value)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden="true" className={`h-3 w-1.5 ${i <= n ? (n >= 4 ? 'bg-[var(--ng-deny)]' : n === 3 ? 'bg-[var(--ng-review)]' : 'bg-[var(--ng-admin-text-muted)]') : 'bg-[var(--ng-admin-elevated)]'}`} />
      ))}
    </span>
  );
}

/** The case queue: who owns what, what is due first. */
export default function AdminCasesPage() {
  const { t, locale } = useI18n();
  const c = t.console.cases;
  const tp = useTenantPath();
  const navigate = useNavigate();
  const [status, setStatus] = useState('active');
  const [kind, setKind] = useState('');
  const [owner, setOwner] = useState('');
  const [overdue, setOverdue] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const act = useAction();
  const q = new URLSearchParams({ status, ...(kind ? { kind } : {}), ...(owner ? { assignee: owner } : {}), ...(overdue ? { overdue: '1' } : {}) });
  const list = usePoll<ListPayload>(tp(`/cases?${q}`), 20_000);
  const rows = useMemo(() => list.data?.cases ?? [], [list.data]);
  const tableRef = useRef<HTMLDivElement>(null);
  useDocumentMeta({ title: `${c.title} | NoosGuard`, description: c.subtitle, canonicalPath: ROUTES.adminCases });

  const assign = (ids: string[]) =>
    act.run('assign', async () => {
      for (const id of ids) await api.post(tp(`/cases/${id}/assign`), { assigneeId: list.data!.me });
      setPicked(new Set());
      list.reload();
    });
  const close = (ids: string[]) =>
    act.run('close', async () => {
      for (const id of ids) await api.post(tp(`/cases/${id}/resolve`), { resolution: 'no_action' });
      setPicked(new Set());
      list.reload();
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable) return;
      if (!rows.length) return;
      if (e.key === 'j') setCursor((i) => Math.min(rows.length - 1, i + 1));
      else if (e.key === 'k') setCursor((i) => Math.max(0, i - 1));
      else if (e.key === 'Enter' && rows[cursor]) navigate(`${ROUTES.adminCases}/${rows[cursor].id}`);
      else if (e.key === 'a' && rows[cursor] && list.data?.can.work && rows[cursor].status !== 'RESOLVED') void assign([rows[cursor].id]);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, cursor, list.data]);
  useEffect(() => {
    tableRef.current?.querySelector(`[data-row="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const counts = list.data?.counts;
  const quick: Array<{ key: keyof ListPayload['counts']; on: boolean; apply: () => void }> = [
    { key: 'open', on: status === 'active' && !owner && !overdue, apply: () => (setStatus('active'), setOwner(''), setOverdue(false)) },
    { key: 'mine', on: owner === 'me', apply: () => (setStatus('active'), setOwner('me'), setOverdue(false)) },
    { key: 'overdue', on: overdue, apply: () => (setStatus('active'), setOwner(''), setOverdue(true)) },
    { key: 'unassigned', on: owner === 'none', apply: () => (setStatus('active'), setOwner('none'), setOverdue(false)) },
  ];
  const selectable = rows.filter((r) => r.status !== 'RESOLVED');
  const pickedRows = rows.filter((r) => picked.has(r.id));
  const closable = pickedRows.filter((r) => r.kind !== 'HOLD').map((r) => r.id);

  return (
    <div className="space-y-5">
      <PageHeader title={c.title} subtitle={c.subtitle} />
      <div className="grid grid-cols-2 gap-px border border-[var(--ng-admin-border)] bg-[var(--ng-admin-border)] sm:grid-cols-4">
        {quick.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={x.on}
            onClick={x.apply}
            className={`bg-[var(--ng-admin-card)] p-3 text-left hover:bg-[var(--ng-admin-hover)] ${x.on ? 'outline outline-2 -outline-offset-2 outline-[var(--ng-accent)]' : ''}`}
          >
            <span className="block text-xs font-medium text-[var(--ng-admin-text-muted)]">{c.counts[x.key]}</span>
            <span className={`mt-1 block font-display text-2xl font-bold tabular-nums ${x.key === 'overdue' && (counts?.overdue ?? 0) > 0 ? 'text-[var(--ng-deny)]' : 'text-[var(--ng-admin-text)]'}`}>
              {counts ? counts[x.key] : '—'}
            </span>
          </button>
        ))}
      </div>

      <Panel>
        <div className="mb-3 grid gap-3 sm:grid-cols-3 lg:max-w-3xl">
          <Select
            label={c.filters.status}
            value={status}
            onChange={setStatus}
            options={[
              { value: 'active', label: c.filters.active },
              { value: 'OPEN', label: c.status.OPEN },
              { value: 'INVESTIGATING', label: c.status.INVESTIGATING },
              { value: 'RESOLVED', label: c.status.RESOLVED },
              { value: 'all', label: c.filters.all },
            ]}
          />
          <Select label={c.filters.kind} value={kind} onChange={setKind} options={[{ value: '', label: c.filters.all }, ...(['HOLD', 'DISPUTE', 'ANOMALY', 'MANUAL'] as const).map((k) => ({ value: k, label: c.kinds[k] }))]} />
          <Select
            label={c.filters.owner}
            value={owner}
            onChange={setOwner}
            options={[
              { value: '', label: c.filters.anyone },
              { value: 'me', label: c.filters.me },
              { value: 'none', label: c.filters.none },
            ]}
          />
        </div>
        {picked.size > 0 && list.data?.can.work && (
          <div className="mb-3 flex flex-wrap items-center gap-2 border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-3 py-2 text-xs" role="region" aria-label={fill(c.bulk.selected, { n: picked.size })}>
            <span className="font-semibold">{fill(c.bulk.selected, { n: picked.size })}</span>
            <Btn busy={act.busy === 'assign'} onClick={() => assign([...picked])}>{c.bulk.assignMe}</Btn>
            <Btn busy={act.busy === 'close'} disabled={!closable.length} onClick={() => close(closable)}>{c.bulk.close}{closable.length !== picked.size ? ` (${closable.length})` : ''}</Btn>
            <Btn onClick={() => setPicked(new Set())}>{c.bulk.clear}</Btn>
          </div>
        )}
        <ErrorNote error={act.error} />
        {!list.data ? (
          <LoadState loading={list.loading} error={list.error} onRetry={list.reload} />
        ) : (
          <div ref={tableRef}>
            <Table
              head={[
                list.data.can.work ? (
                  <input
                    key="all"
                    type="checkbox"
                    aria-label={c.filters.all}
                    checked={selectable.length > 0 && selectable.every((r) => picked.has(r.id))}
                    onChange={(e) => setPicked(e.target.checked ? new Set(selectable.map((r) => r.id)) : new Set())}
                  />
                ) : (
                  ''
                ),
                c.columns.case,
                c.columns.kind,
                <span key="p" title={c.priorityHint}>{c.columns.priority}</span>,
                c.columns.owner,
                c.columns.due,
                c.columns.status,
              ]}
              empty={rows.length === 0 ? c.empty : false}
            >
              {rows.map((r, i) => {
                const due = new Date(r.due_at).getTime() - Date.now();
                return (
                  <tr key={r.id} data-row={i} className={i === cursor ? 'bg-[var(--ng-admin-hover)] shadow-[inset_3px_0_0_var(--ng-accent)]' : ''} onMouseEnter={() => setCursor(i)}>
                    <Td className="w-8">
                      {list.data!.can.work && r.status !== 'RESOLVED' && (
                        <input
                          type="checkbox"
                          aria-label={`#${r.number}`}
                          checked={picked.has(r.id)}
                          onChange={(e) => {
                            const next = new Set(picked);
                            if (e.target.checked) next.add(r.id);
                            else next.delete(r.id);
                            setPicked(next);
                          }}
                        />
                      )}
                    </Td>
                    <Td className="min-w-[260px]">
                      <Link to={`${ROUTES.adminCases}/${r.id}`} className="font-semibold text-[var(--ng-admin-text)] hover:underline">
                        <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">#{r.number}</span> {r.order_ref ? `${c.kinds[r.kind]} · ${r.order_ref}` : r.title}
                      </Link>
                      {r.order_ref && (
                        <span className="mt-0.5 block font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                          {r.order_ref}
                          {r.amount_cents != null && r.currency ? ` · ${fmtMoney(r.amount_cents, r.currency, locale)}` : ''}
                        </span>
                      )}
                    </Td>
                    <Td><Pill tone={kindTone[r.kind]}>{c.kinds[r.kind]}</Pill></Td>
                    <Td><Priority value={r.priority} /></Td>
                    <Td className="whitespace-nowrap">{r.assignee_name ?? <span className="text-[var(--ng-admin-text-muted)]">{c.unassigned}</span>}</Td>
                    <Td mono className="whitespace-nowrap">
                      {r.status === 'RESOLVED' ? (
                        <span className="text-[var(--ng-admin-text-muted)]">—</span>
                      ) : r.overdue ? (
                        <span className="font-semibold text-[var(--ng-deny)]">{fill(c.overdueBy, { t: span(due, locale) })}</span>
                      ) : (
                        fill(c.dueIn, { t: span(due, locale) })
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <Pill tone={statusTone[r.status]}>{r.status === 'RESOLVED' && r.resolution ? c.resolutions[r.resolution] : c.status[r.status]}</Pill>
                    </Td>
                  </tr>
                );
              })}
            </Table>
            {rows.length > 0 && <p className="mt-3 hidden text-[11px] text-[var(--ng-admin-text-muted)] lg:block">{c.keys}</p>}
          </div>
        )}
      </Panel>
    </div>
  );
}
