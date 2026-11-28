import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, type Proposal, type TrustSession, type WindowCounts, type WindowPrediction } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import {
  Btn,
  ErrorNote,
  Field,
  fill,
  fmtMoney,
  fmtTime,
  LoadState,
  PageHeader,
  Panel,
  Pill,
  Table,
  Td,
  useAction,
  verdictTone,
} from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface AiData {
  live: { counts: WindowCounts; prediction: WindowPrediction };
  windows: Array<{ id: string; window_end: string; counts: WindowCounts; predicted_class: 'normal' | 'review' | 'technical' | null; prediction: WindowPrediction }>;
  proposals: Proposal[];
}

export default function AdminAiPage() {
  const { t, locale } = useI18n();
  const c = t.console;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const ai = usePoll<AiData>(tp('/ai'), 4000);
  const sessions = usePoll<{ sessions: TrustSession[] }>(tp('/sessions?review=PENDING'), 4000);
  const act = useAction();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkNote, setBulkNote] = useState('');
  const [page, setPage] = useState(0);
  const [cursor, setCursor] = useState(0);
  const navigate = useNavigate();
  const [amount, setAmount] = useState('500');
  const [rationale, setRationale] = useState('');

  // Keyboard review: J/K move, Enter opens, R releases, X rejects (focused row).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const rows = pageRowsRef.current;
      if (!rows.length) return;
      const k = e.key.toLowerCase();
      if (k === 'j') setCursor((n) => Math.min(rows.length - 1, n + 1));
      else if (k === 'k') setCursor((n) => Math.max(0, n - 1));
      else if (k === 'enter') navigate(`${ROUTES.adminSessions}/${rows[cursorRef.current]?.id}`);
      else if ((k === 'r' || k === 'x') && allowed('review') && rows[cursorRef.current]) decideOneRef.current(rows[cursorRef.current].id, k === 'r' ? 'release' : 'reject');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, allowed]);

  useDocumentMeta({ title: `${c.ai.title} | NoosGuard Console`, description: c.ai.subtitle, canonicalPath: ROUTES.adminAi });

  const refresh = () => {
    void ai.reload();
    void sessions.reload();
  };

  const held = (sessions.data?.sessions ?? []).filter((s) => s.review?.status === 'PENDING');
  const PAGE = 25;
  const pages = Math.max(1, Math.ceil(held.length / PAGE));
  const pageRows = held.slice(Math.min(page, pages - 1) * PAGE, Math.min(page, pages - 1) * PAGE + PAGE);
  /** Short label for a hold reason; the full text stays in the row's tooltip. */
  const reasonTag = (r: string) =>
    r.startsWith('noosai:') ? `NoosAI ${r.match(/risk ([0-9.]+)/)?.[1] ?? ''}`.trim() : r.startsWith('pulse:') ? 'NoosPulse' : r.split(/[:(—]/)[0].trim().slice(0, 28);
  const decideOne = (id: string, decision: 'release' | 'reject') =>
    act.run(`${decision === 'release' ? 'rel' : 'rej'}-${id}`, async () => {
      await api.post(tp(`/sessions/${id}/review`), { decision });
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      refresh();
    });
  const decideMany = (decision: 'release' | 'reject') =>
    act.run(`bulk-${decision}`, async () => {
      for (const id of selected) {
        await api.post(tp(`/sessions/${id}/review`), { decision, note: bulkNote || undefined });
      }
      setSelected(new Set());
      setBulkNote('');
      refresh();
    });
  const live = ai.data?.live;
  const pageRowsRef = useRef(pageRows);
  pageRowsRef.current = pageRows;
  const cursorRef = useRef(cursor);
  cursorRef.current = Math.min(cursor, Math.max(0, pageRows.length - 1));
  const decideOneRef = useRef(decideOne);
  decideOneRef.current = decideOne;
  const waited = (iso: string) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 60 ? `${m}′` : m < 1440 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)}d`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title={c.ai.title} subtitle={c.ai.subtitle} aside={<Pill tone="info">{c.common.live}</Pill>} />
      <ErrorNote error={act.error} />

      {/* Held orders: the human decision — dense, selectable, bulk-actionable */}
      <Panel
        title={c.ai.queueTitle}
        aside={<Pill tone={held.length ? 'warn' : 'neutral'}>{held.length}</Pill>}
      >
        {held.length === 0 ? (
          <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.ai.queueEmpty}</p>
        ) : (
          <>
            {allowed('review') && (
              <div className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-2.5">
                <span className="self-center text-xs font-semibold text-[var(--ng-admin-text-secondary)]">
                  {fill(c.ai.selected, { n: selected.size })}
                </span>
                <div className="min-w-[200px] flex-1">
                  <Field label={c.common.note} value={bulkNote} onChange={(e) => setBulkNote(e.target.value)} />
                </div>
                <Btn variant="primary" disabled={!selected.size} busy={act.busy === 'bulk-release'} onClick={() => decideMany('release')}>
                  {c.ai.releaseSelected}
                </Btn>
                <Btn variant="danger" disabled={!selected.size} busy={act.busy === 'bulk-reject'} onClick={() => decideMany('reject')}>
                  {c.ai.rejectSelected}
                </Btn>
              </div>
            )}
            <p className="mb-2 hidden text-[11px] text-[var(--ng-admin-text-muted)] md:block">{c.ai.keys}</p>
            <Table
              head={[
                allowed('review') ? (
                  <input
                    key="all"
                    type="checkbox"
                    aria-label={c.ai.selectPage}
                    className="h-4 w-4 accent-[var(--ng-accent)]"
                    checked={pageRows.length > 0 && pageRows.every((r) => selected.has(r.id))}
                    onChange={(e) =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        for (const r of pageRows) (e.target.checked ? next.add(r.id) : next.delete(r.id));
                        return next;
                      })
                    }
                  />
                ) : (
                  ''
                ),
                c.ai.colOrder,
                c.ai.colCustomer,
                c.ai.colAmount,
                c.ai.colWhy,
                c.ai.colSuggestion,
                allowed('review') ? c.common.actions : '',
              ]}
            >
              {pageRows.map((s, rowIdx) => (
                <tr
                  key={s.id}
                  aria-current={rowIdx === cursorRef.current ? 'true' : undefined}
                  className={`${selected.has(s.id) ? 'bg-[var(--ng-admin-elevated)]' : ''} ${rowIdx === cursorRef.current ? 'outline outline-1 -outline-offset-1 outline-[var(--ng-accent)]' : ''}`}
                >
                  <Td>
                    {allowed('review') && (
                      <input
                        type="checkbox"
                        aria-label={s.orderRef}
                        className="h-4 w-4 accent-[var(--ng-accent)]"
                        checked={selected.has(s.id)}
                        onChange={(e) =>
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(s.id);
                            else next.delete(s.id);
                            return next;
                          })
                        }
                      />
                    )}
                  </Td>
                  <Td mono className="whitespace-nowrap text-[var(--ng-admin-text)]">
                    <Link to={`${ROUTES.adminSessions}/${s.id}`} className="font-semibold hover:underline">{s.orderRef}</Link>
                    <span className="block text-[10.5px] text-[var(--ng-admin-text-muted)]">
                      {fmtTime(s.createdAt, locale)} · {fill(c.ai.waiting, { t: waited(s.createdAt) })}
                    </span>
                  </Td>
                  <Td mono className="max-w-[180px] truncate">{s.customerRef}</Td>
                  <Td mono className="whitespace-nowrap">{fmtMoney(s.amountCents, s.currency, locale)}</Td>
                  <Td>
                    <span className="flex flex-wrap gap-1" title={s.reasons.join('\n')}>
                      {s.reasons.map((r) => (
                        <Pill key={r} tone={r.startsWith('noosai:') ? 'ai' : r.startsWith('pulse:') ? 'warn' : 'info'}>
                          {reasonTag(r)}
                        </Pill>
                      ))}
                    </span>
                  </Td>
                  <Td>
                    {s.aiSuggestion ? (
                      <Pill tone={s.aiSuggestion === 'release' ? 'ok' : s.aiSuggestion === 'reject' ? 'bad' : 'warn'}>{c.detail.suggestions[s.aiSuggestion]}</Pill>
                    ) : (
                      '—'
                    )}
                  </Td>
                  <Td>
                    {allowed('review') && (
                      <span className="flex gap-1">
                        <Btn variant="primary" className="!min-h-[28px] !px-2.5" busy={act.busy === `rel-${s.id}`} onClick={() => decideOne(s.id, 'release')}>
                          {c.ai.release}
                        </Btn>
                        <Btn variant="danger" className="!min-h-[28px] !px-2.5" busy={act.busy === `rej-${s.id}`} onClick={() => decideOne(s.id, 'reject')}>
                          {c.ai.rejectOrder}
                        </Btn>
                      </span>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
            {pages > 1 && (
              <div className="mt-3 flex items-center justify-end gap-2 text-[11px] text-[var(--ng-admin-text-muted)]">
                <span className="font-mono-tabular">{fill(c.ai.pageOf, { page: page + 1, pages })}</span>
                <Btn className="!min-h-[28px] !px-2.5" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>‹</Btn>
                <Btn className="!min-h-[28px] !px-2.5" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>›</Btn>
              </div>
            )}
          </>
        )}
      </Panel>

      {!ai.data && <LoadState loading={ai.loading} error={ai.error} onRetry={ai.reload} />}

      {live && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Panel
            title={c.ai.liveTitle}
            aside={
              live.prediction.predictedClass ? (
                <Pill tone={verdictTone(live.prediction.predictedClass)}>{c.windowClass[live.prediction.predictedClass]}</Pill>
              ) : undefined
            }
          >
            {live.prediction.isEmpty ? (
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.ai.liveEmpty}</p>
            ) : (
              <div className="space-y-4 text-xs">
                <dl className="grid grid-cols-3 gap-2">
                  {(Object.keys(c.ai.counts) as Array<keyof WindowCounts>).map((k) => (
                    <div key={k} className="rounded-lg border border-[var(--ng-admin-border)] p-2">
                      <dt className="text-[10.5px] text-[var(--ng-admin-text-muted)]">{c.ai.counts[k]}</dt>
                      <dd className="font-mono-tabular text-base font-bold text-[var(--ng-admin-text)]">{live.counts[k]}</dd>
                    </div>
                  ))}
                </dl>
                <div className="space-y-1.5">
                  {(['normal', 'review', 'technical'] as const).map((k) => (
                    <div key={k} className="flex items-center gap-3">
                      <span className="w-24 shrink-0">{c.windowClass[k]}</span>
                      <span className="h-2 flex-1 overflow-hidden bg-[var(--ng-admin-elevated)]">
                        <span
                          className={`block h-full ${k === 'normal' ? 'bg-emerald-500' : k === 'review' ? 'bg-amber-500' : 'bg-rose-500'}`}
                          style={{ width: `${(live.prediction.probabilities[k] * 100).toFixed(1)}%` }}
                        />
                      </span>
                      <span className="w-12 text-right font-mono-tabular">{(live.prediction.probabilities[k] * 100).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
                {live.prediction.isSmallSample && <Pill tone="warn">{c.ai.smallSample}</Pill>}
                <div>
                  <p className="font-semibold text-[var(--ng-admin-text)]">{c.ai.contributors}</p>
                  <ul className="mt-1 space-y-0.5 font-mono-tabular text-[11px]">
                    {live.prediction.topContributors.map((tc) => (
                      <li key={tc.feature}>
                        {tc.feature} = {tc.featureValue.toFixed(3)} → +{tc.marginContribution.toFixed(3)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </Panel>

          <Panel title={c.ai.historyTitle}>
            {ai.data!.windows.length === 0 ? (
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.ai.historyEmpty}</p>
            ) : (
              <ol className="max-h-[320px] space-y-1 overflow-y-auto pr-1 text-xs">
                {ai.data!.windows.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3 border-b border-[var(--ng-admin-border)] py-1.5">
                    <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{fmtTime(w.window_end, locale)}</span>
                    <span className="font-mono-tabular">
                      {w.counts.requests} / {w.counts.rejected} / {w.counts.signedOrders}
                    </span>
                    {w.predicted_class && <Pill tone={verdictTone(w.predicted_class)}>{c.windowClass[w.predicted_class]}</Pill>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      )}

      {ai.data && (
        <Panel title={c.ai.proposalsTitle}>
          <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{c.ai.makerChecker}</p>
          {ai.data.proposals.length === 0 ? (
            <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.ai.proposalsEmpty}</p>
          ) : (
            <ul className="space-y-3">
              {ai.data.proposals.map((p) => (
                <li key={p.id} className="rounded-lg border border-[var(--ng-admin-border)] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[var(--ng-admin-text)]">{c.policyKind[p.kind]}</p>
                    <Pill tone={verdictTone(p.effective_status)}>{c.proposalStatus[p.effective_status]}</Pill>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[var(--ng-admin-text-secondary)]">{p.rationale}</p>
                  <p className="mt-1.5 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                    {JSON.stringify(p.params)} · {c.ai.maker}: {p.submitted_by_email ?? '—'} · {c.ai.checker}: {p.decided_by_email ?? '—'}
                    {p.active_until ? ` · ${c.ai.activeUntil}: ${fmtTime(p.active_until, locale)}` : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {p.effective_status === 'DRAFT' && allowed('propose') && (
                      <Btn
                        variant="primary"
                        busy={act.busy === `sub-${p.id}`}
                        onClick={() => act.run(`sub-${p.id}`, async () => {
                          await api.post(`/policies/${p.id}/submit`);
                          refresh();
                        })}
                      >
                        {c.ai.submit}
                      </Btn>
                    )}
                    {p.effective_status === 'SUBMITTED' && allowed('approve') && (
                      <>
                        <Btn
                          variant="primary"
                          busy={act.busy === `app-${p.id}`}
                          onClick={() => act.run(`app-${p.id}`, async () => {
                            await api.post(`/policies/${p.id}/decide`, { decision: 'approve' });
                            refresh();
                          })}
                        >
                          {c.ai.approve}
                        </Btn>
                        <Btn
                          variant="danger"
                          busy={act.busy === `rjp-${p.id}`}
                          onClick={() => act.run(`rjp-${p.id}`, async () => {
                            await api.post(`/policies/${p.id}/decide`, { decision: 'reject' });
                            refresh();
                          })}
                        >
                          {c.ai.reject}
                        </Btn>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {allowed('propose') && (
            <form
              className="mt-5 grid gap-3 border-t border-[var(--ng-admin-border)] pt-4 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('manual', async () => {
                  await api.post(tp('/policies'), {
                    kind: 'HOLD_ABOVE_AMOUNT',
                    params: { amountCents: Math.round(Number(amount) * 100) },
                    rationale,
                  });
                  setRationale('');
                  refresh();
                });
              }}
            >
              <p className="text-xs font-semibold text-[var(--ng-admin-text)] sm:col-span-3">{c.ai.manualTitle}</p>
              <Field label={c.ai.amountLabel} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
              <Field label={c.ai.rationaleLabel} value={rationale} minLength={10} onChange={(e) => setRationale(e.target.value)} />
              <Btn type="submit" busy={act.busy === 'manual'} disabled={rationale.trim().length < 10}>
                {c.ai.propose}
              </Btn>
            </form>
          )}
        </Panel>
      )}

      <Panel title={c.ai.sessionsTitle}>
        <Table
          head={Object.values(c.ai.sessionColumns)}
          empty={sessions.data && sessions.data.sessions.length === 0 ? c.common.empty : false}
        >
          {(sessions.data?.sessions ?? []).slice(0, 40).map((s) => (
            <tr key={s.id}>
              <Td mono>{s.orderRef}</Td>
              <Td mono>{fmtMoney(s.amountCents, s.currency, locale)}</Td>
              <Td mono>{s.customerRef}</Td>
              <Td>{s.verdict ? <Pill tone={verdictTone(s.verdict)}>{c.verdict[s.verdict]}</Pill> : <Pill>{s.status}</Pill>}</Td>
              <Td mono className="max-w-[320px] text-[11px]">{s.reasons.join(' · ') || '—'}</Td>
              <Td mono>{fmtTime(s.createdAt, locale)}</Td>
              <Td>{s.review ? <Pill tone={verdictTone(s.review.status)}>{c.review[s.review.status]}</Pill> : '—'}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
