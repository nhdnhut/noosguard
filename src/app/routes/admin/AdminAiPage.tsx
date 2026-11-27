import { useState } from 'react';
import { api, type Proposal, type TrustSession, type WindowCounts, type WindowPrediction } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import {
  Btn,
  ErrorNote,
  Field,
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
  const { can } = useConsole();
  const tp = useTenantPath();
  const ai = usePoll<AiData>(tp('/ai'), 4000);
  const sessions = usePoll<{ sessions: TrustSession[] }>(tp('/sessions'), 4000);
  const act = useAction();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState('500');
  const [rationale, setRationale] = useState('');

  useDocumentMeta({ title: `${c.ai.title} | NoosGuard Console`, description: c.ai.subtitle, canonicalPath: ROUTES.adminAi });

  const refresh = () => {
    void ai.reload();
    void sessions.reload();
  };

  const held = (sessions.data?.sessions ?? []).filter((s) => s.review?.status === 'PENDING');
  const live = ai.data?.live;

  return (
    <div className="space-y-6">
      <PageHeader title={c.ai.title} subtitle={c.ai.subtitle} aside={<Pill tone="info">{c.common.live}</Pill>} />
      <ErrorNote error={act.error} />

      {/* Held orders: the human decision */}
      <Panel title={c.ai.queueTitle} aside={<Pill tone={held.length ? 'warn' : 'neutral'}>{held.length}</Pill>}>
        {held.length === 0 ? (
          <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.ai.queueEmpty}</p>
        ) : (
          <ul className="space-y-3">
            {held.map((s) => (
              <li key={s.id} className="rounded-lg border border-[var(--ng-admin-border)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-sm font-semibold text-[var(--ng-admin-text)]">
                      {s.orderRef} · {fmtMoney(s.amountCents, s.currency, locale)}
                    </p>
                    <p className="text-xs text-[var(--ng-admin-text-muted)]">
                      {s.customerRef} · {fmtTime(s.createdAt, locale)}
                    </p>
                  </div>
                  <Pill tone="warn">{c.review.PENDING}</Pill>
                </div>
                <ul className="mt-2 space-y-0.5 font-mono-tabular text-[11px] text-[var(--ng-admin-text-secondary)]">
                  {s.reasons.map((r) => (
                    <li key={r}>· {r}</li>
                  ))}
                </ul>
                {can('MERCHANT_APPROVER') && (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-[220px] flex-1">
                      <Field
                        label={c.common.note}
                        value={notes[s.id] ?? ''}
                        onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))}
                      />
                    </div>
                    <Btn
                      variant="primary"
                      busy={act.busy === `rel-${s.id}`}
                      onClick={() =>
                        act.run(`rel-${s.id}`, async () => {
                          await api.post(tp(`/sessions/${s.id}/review`), { decision: 'release', note: notes[s.id] || undefined });
                          refresh();
                        })
                      }
                    >
                      {c.ai.release}
                    </Btn>
                    <Btn
                      variant="danger"
                      busy={act.busy === `rej-${s.id}`}
                      onClick={() =>
                        act.run(`rej-${s.id}`, async () => {
                          await api.post(tp(`/sessions/${s.id}/review`), { decision: 'reject', note: notes[s.id] || undefined });
                          refresh();
                        })
                      }
                    >
                      {c.ai.rejectOrder}
                    </Btn>
                  </div>
                )}
              </li>
            ))}
          </ul>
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
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--ng-admin-elevated)]">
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
                    {p.effective_status === 'DRAFT' && can('FRAUD_ANALYST') && (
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
                    {p.effective_status === 'SUBMITTED' && can('MERCHANT_APPROVER') && (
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

          {can('FRAUD_ANALYST') && (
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
