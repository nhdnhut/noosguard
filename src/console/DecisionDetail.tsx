import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CellFigure } from '../components/grid/CellFigure';
import { useI18n } from '../i18n/I18nProvider';
import { Btn, Callout, ErrorNote, fill, fmtMoney, fmtTime, Panel, Pill, Table, Td, type Tone, verdictTone } from './ui';

/* One decision, end to end: the six layers, the model's weighing, the
   copilot's advice and the surrounding history. Shared by the business
   dashboard and the platform admin. */

export type LayerKey = 'pulse' | 'device' | 'noosid' | 'policy' | 'model' | 'review';
export type LayerState = 'pass' | 'stopped' | 'held' | 'skipped' | 'pending';

interface HistoryRow {
  id: string;
  order_ref: string;
  amount_cents: number;
  currency: string;
  verdict: string | null;
  review_status: string | null;
  created_at: string;
}

export interface DetailPayload {
  detail: {
    session: {
      id: string;
      order_ref: string;
      amount_cents: number;
      currency: string;
      verdict: string | null;
      review_status: string | null;
      livemode: boolean;
      created_at: string;
      reasons: string[];
    };
    layers: Array<{ key: LayerKey; state: LayerState; facts: string[] }>;
    model: null | {
      version: string;
      p: number;
      threshold: number | null;
      contributions: Array<{ feature: string; value: number; contribution: number }>;
    };
    labels: Array<{ source: string; label: string }>;
    history: { device: HistoryRow[]; card: HistoryRow[]; customer: HistoryRow[] };
  };
  explanation: null | {
    source: 'model' | 'claude';
    summary: string;
    points: string[];
    suggestion: 'release' | 'reject' | 'verify';
    suggestionReason: string;
  };
}

const STATE_TONE: Record<LayerState, Tone> = { pass: 'ok', stopped: 'bad', held: 'warn', skipped: 'neutral', pending: 'info' };
const SUGGESTION_TONE = { release: 'ok', reject: 'bad', verify: 'warn' } as const;

export function DecisionDetail({
  data,
  historyHref,
  onReview,
}: {
  data: DetailPayload;
  /** Link for a related session (dash and admin route differently). */
  historyHref: (id: string) => string;
  /** When present and the session is pending review, release/reject buttons appear. */
  onReview?: (decision: 'release' | 'reject', note: string) => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const d = t.console.detail;
  const { session: s, layers, model, history, labels } = data.detail;
  const ex = data.explanation;
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const max = Math.max(0.01, ...(model?.contributions ?? []).map((c) => Math.abs(c.contribution)));
  const num = (v: number) => (locale === 'vi' ? v.toFixed(2).replace('.', ',') : v.toFixed(2));

  const review = async (decision: 'release' | 'reject') => {
    if (!onReview) return;
    setBusy(decision);
    setError(null);
    try {
      await onReview(decision, note);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* The six layers, left to right */}
      <Panel title={d.flow}>
        <ol className="-m-4 grid border-collapse sm:grid-cols-3 xl:grid-cols-6">
          {layers.map((l, i) => (
            <li
              key={l.key}
              className={`border-b border-[var(--ng-admin-border)] p-4 xl:border-b-0 ${i < layers.length - 1 ? 'xl:border-r' : ''} ${
                l.state === 'skipped' ? 'opacity-55' : ''
              } sm:[&:nth-child(3n+1)]:border-r sm:[&:nth-child(3n+2)]:border-r xl:[&:nth-child(n)]:border-r`}
            >
              <p className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{i + 1}/6</p>
              <p className="mt-1 font-display text-sm font-semibold uppercase">{d.layers[l.key]}</p>
              <p className="mt-2">
                <Pill tone={STATE_TONE[l.state]}>{d.states[l.state]}</Pill>
              </p>
              {l.facts.filter((f) => f && f !== '—').length > 0 && (
                <ul className="mt-2 space-y-0.5 break-words font-mono-tabular text-[11px] text-[var(--ng-admin-text-secondary)]">
                  {l.facts.filter((f) => f && f !== '—').slice(0, 3).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Copilot */}
        <Panel title={d.copilot} aside={ex && <span className="text-[11px] text-[var(--ng-admin-text-muted)]">{ex.source === 'claude' ? d.sourceClaude : d.sourceModel}</span>}>
          {ex ? (
            <div className="space-y-3">
              <p className="text-[15px] leading-relaxed text-[var(--ng-admin-text)]">{ex.summary}</p>
              <ul className="space-y-1.5 text-sm text-[var(--ng-admin-text-secondary)]">
                {ex.points.map((p) => (
                  <li key={p} className="border-l-0 border-t border-[var(--ng-admin-border)] pt-1.5">{p}</li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--ng-admin-text)] pt-3">
                <Pill tone={SUGGESTION_TONE[ex.suggestion]}>{d.suggestions[ex.suggestion]}</Pill>
                <span className="text-xs text-[var(--ng-admin-text-secondary)]">{ex.suggestionReason}</span>
              </div>
              <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{d.advisory}</p>
            </div>
          ) : (
            <p className="text-xs text-[var(--ng-admin-text-muted)]">—</p>
          )}
          {onReview && s.review_status === 'PENDING' && !done && (
            <div className="mt-4 space-y-2 border-t border-[var(--ng-admin-border)] pt-4">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={d.note}
                aria-label={d.note}
                className="h-9 w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <Btn variant="primary" busy={busy === 'release'} onClick={() => void review('release')}>
                  {d.release}
                </Btn>
                <Btn variant="danger" busy={busy === 'reject'} onClick={() => void review('reject')}>
                  {d.reject}
                </Btn>
              </div>
              <ErrorNote error={error} />
            </div>
          )}
          {done && (
            <Callout tone="ok" live className="mt-3">
              {d.decided}
            </Callout>
          )}
        </Panel>

        {/* Model */}
        <Panel title={d.factors} aside={model && <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{model.version}</span>}>
          {model ? (
            <>
              {model.version.startsWith('ng-baseline') && <p className="mb-3 text-[11.5px] leading-snug text-[var(--ng-ai)]">{d.baselineNote}</p>}
              <div className="flex items-end justify-between gap-4 border-b border-[var(--ng-admin-border)] pb-4">
                <div>
                  <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.risk}</p>
                  <p className="mt-1 text-[11px] text-[var(--ng-admin-text-muted)]">{fill(d.threshold, { t: num(model.threshold ?? 0.8) })}</p>
                </div>
                <span className={model.p >= (model.threshold ?? 0.8) ? 'text-[var(--ng-review)]' : 'text-[var(--ng-admin-text)]'}>
                  <CellFigure text={num(model.p)} cell={7} />
                </span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {model.contributions.slice(0, 8).map((c) => (
                  <li key={c.feature} className="text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--ng-admin-text)]">
                        {(t.console.ml.features as Record<string, string>)[c.feature] ?? c.feature}{' '}
                        {c.feature !== 'logAmount' && (
                          <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">
                            = {c.feature === 'customerAllowed' ? Math.round(Math.expm1(c.value)) : Number.isInteger(c.value) ? c.value : c.value.toFixed(2)}
                          </span>
                        )}
                      </span>
                      <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">
                        {c.contribution > 0 ? '+' : ''}
                        {c.contribution.toFixed(2)} · {c.contribution > 0 ? d.raises : d.lowers}
                      </span>
                    </div>
                    <span className="mt-1 block h-1.5 bg-[var(--ng-admin-elevated)]">
                      <span
                        className={`block h-full ${c.contribution > 0 ? 'bg-[var(--ng-ai)]' : 'bg-[var(--ng-admin-text-muted)]'}`}
                        style={{ width: `${(Math.abs(c.contribution) / max) * 100}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.noModel}</p>
          )}
          {labels.length > 0 && (
            <p className="mt-4 text-[11px] text-[var(--ng-admin-text-muted)]">
              {d.labels}: {labels.map((l) => `${l.source}:${l.label}`).join(' · ')}
            </p>
          )}
        </Panel>
      </div>

      {/* History */}
      <Panel title={d.history}>
        <div className="grid gap-5 lg:grid-cols-3">
          {(
            [
              [d.sameDevice, history.device],
              [d.sameCard, history.card],
              [d.sameCustomer, history.customer],
            ] as const
          ).map(([label, rows]) => (
            <div key={label}>
              <p className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text-muted)]">
                {label} ({rows.length})
              </p>
              {rows.length ? (
                <Table head={[t.platform.tx.cols.when, t.platform.tx.cols.amount, t.platform.tx.cols.verdict]}>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <Td mono className="whitespace-nowrap">
                        <Link to={historyHref(r.id)} className="hover:underline">{fmtTime(r.created_at, locale)}</Link>
                      </Td>
                      <Td mono>{fmtMoney(r.amount_cents, r.currency, locale)}</Td>
                      <Td>
                        <Pill tone={verdictTone(r.review_status === 'REJECTED' ? 'REJECTED' : r.verdict)}>{r.review_status ?? r.verdict ?? '—'}</Pill>
                      </Td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.none}</p>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
