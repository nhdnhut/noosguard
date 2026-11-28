import { useEffect, useState } from 'react';
import { Brain, ArrowCounterClockwise, Lightning } from '@phosphor-icons/react';
import { BarList } from '../../../console/charts';
import { api } from '../../../console/api';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Stat, Table, Td, useAction, type Tone, Callout } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type Status = 'CANDIDATE' | 'SHADOW' | 'CHAMPION' | 'RETIRED' | 'REJECTED';
interface Threshold {
  threshold: number;
  precision: number | null;
  recall: number | null;
  falsePositiveRate: number | null;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}
interface Metrics {
  n: number;
  positives: number;
  auc: number | null;
  logLoss: number;
  brier: number;
  ece: number;
  atThreshold: Record<string, Threshold>;
  reliability: Array<{ bin: string; predicted: number; observed: number; count: number }>;
}
interface ModelRow {
  id: string;
  version: string;
  status: Status;
  metrics: {
    validation: Metrics;
    champion: (Metrics & { version: string }) | null;
    calibration: { temperature: number; nllBefore: number | null; nllAfter: number | null } | null;
    weights: Array<{ feature: string; weight: number }>;
  };
  training: { examples: number; fraud: number; legit: number; sources?: Record<string, number>; split: { train: number; validation: number }; algorithm?: string };
  trained_by: string;
  trained_at: string;
  promotion_requested: boolean;
  promotion_requested_by: string | null;
  promotion_requested_label: string | null;
  promoted_by_label: string | null;
  promoted_at: string | null;
}
interface MlData {
  labels: {
    bySource: Array<{ source: string; label: string; count: number }>;
    fraud: number;
    legit: number;
    unlabelled: number;
    minimum: { examples: number; perClass: number };
  };
  models: ModelRow[];
  playbooks: Array<{ key: string; enabled: boolean; params: Record<string, number>; fired24h: number; lastFired: string | null }>;
  runs: Array<{ key: string; target: string; detail: Record<string, unknown>; created_at: string }>;
  can: { propose: boolean; approve: boolean; manage: boolean; review: boolean };
  me: string;
}
interface ShadowReport {
  sessions: number;
  agreement: number | null;
  shadowHolds: number;
  championHolds: number;
  labelled: number;
  threshold: number;
  shadow: Metrics | null;
  champion: Metrics | null;
}

const statusTone: Record<Status, Tone> = { CANDIDATE: 'neutral', SHADOW: 'info', CHAMPION: 'ok', RETIRED: 'neutral', REJECTED: 'bad' };
const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${(v * 100).toFixed(1)}%`);
const num = (v: number | null | undefined, d = 3) => (v === null || v === undefined ? '—' : v.toFixed(d));

function Confusion({ m, t }: { m: Metrics; t: string }) {
  const { t: tr } = useI18n();
  const d = tr.console.ml.detail;
  const c = m.atThreshold[t];
  if (!c) return null;
  const cell = (label: string, v: number, tone: string) => (
    <div className={`rounded-lg border p-2.5 ${tone}`}>
      <div className="font-mono-tabular text-lg font-bold">{v}</div>
      <div className="text-[11px]">{label}</div>
    </div>
  );
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-[var(--ng-admin-text-secondary)]">
        {fill(d.confusion, { t })} · precision {pct(c.precision)} · recall {pct(c.recall)}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {cell(d.tp, c.tp, 'border-emerald-400/50 bg-emerald-500/10')}
        {cell(d.fn, c.fn, 'border-rose-400/50 bg-rose-500/10')}
        {cell(d.fp, c.fp, 'border-amber-400/50 bg-amber-500/10')}
        {cell(d.tn, c.tn, 'border-[var(--ng-admin-border)]')}
      </div>
    </div>
  );
}

function Reliability({ m }: { m: Metrics }) {
  const { t } = useI18n();
  const d = t.console.ml.detail;
  const rows = m.reliability.filter((r) => r.count > 0);
  return (
    <figure>
      <figcaption className="mb-2 text-xs font-semibold text-[var(--ng-admin-text-secondary)]">{d.reliability}</figcaption>
      <ul className="mb-2 flex gap-4 text-[11px] text-[var(--ng-admin-text-secondary)]">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--viz-series-1)]" aria-hidden="true" />
          {d.predicted}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--viz-neutral)]" aria-hidden="true" />
          {d.observed}
        </li>
      </ul>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.bin} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-[11px]">
            <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{r.bin}</span>
            <span className="space-y-0.5">
              <span className="block h-1.5 rounded-full bg-[var(--viz-series-1)]" style={{ width: `${Math.max(2, r.predicted * 100)}%` }} title={`${d.predicted} ${pct(r.predicted)}`} />
              <span className="block h-1.5 rounded-full bg-[var(--viz-neutral)]" style={{ width: `${Math.max(2, r.observed * 100)}%` }} title={`${d.observed} ${pct(r.observed)}`} />
            </span>
            <span className="text-right font-mono-tabular text-[var(--ng-admin-text-muted)]">{r.count}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Weights({ weights }: { weights: Array<{ feature: string; weight: number }> }) {
  const { t } = useI18n();
  const ml = t.console.ml;
  const max = Math.max(0.01, ...weights.map((w) => Math.abs(w.weight)));
  return (
    <figure>
      <figcaption className="mb-2 text-xs font-semibold text-[var(--ng-admin-text-secondary)]">{ml.detail.weights}</figcaption>
      <ul className="space-y-1.5">
        {weights.map((w) => (
          <li key={w.feature} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-2 text-[11px]">
            <span className="truncate text-[var(--ng-admin-text-secondary)]">{ml.features[w.feature as keyof typeof ml.features] ?? w.feature}</span>
            <span className="relative block h-2 rounded-full bg-[var(--viz-track)]">
              <span className="absolute inset-y-0 left-1/2 w-px bg-[var(--ng-admin-border)]" aria-hidden="true" />
              <span
                className="absolute inset-y-0 rounded-full bg-[var(--viz-series-1)]"
                style={
                  w.weight >= 0
                    ? { left: '50%', width: `${(Math.abs(w.weight) / max) * 50}%` }
                    : { right: '50%', width: `${(Math.abs(w.weight) / max) * 50}%` }
                }
              />
            </span>
            <span className="text-right font-mono-tabular text-[var(--ng-admin-text)]" title={w.weight >= 0 ? ml.detail.towardFraud : ml.detail.towardLegit}>
              {w.weight >= 0 ? '+' : ''}
              {w.weight.toFixed(2)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between text-[10.5px] text-[var(--ng-admin-text-muted)]">
        <span>← {ml.detail.towardLegit}</span>
        <span>{ml.detail.towardFraud} →</span>
      </p>
    </figure>
  );
}

interface DriftReport {
  version: string;
  available: boolean;
  sessions?: number;
  days?: number;
  features: Array<{ feature: string; psi: number; level: 'stable' | 'moderate' | 'high' }>;
}

/** Feature drift (PSI) between the model's training data and the last 7 days of traffic. */
function Drift({ model }: { model: ModelRow }) {
  const { t } = useI18n();
  const d = t.console.ml.drift;
  const tp = useTenantPath();
  const r = usePoll<DriftReport>(tp(`/ml/models/${model.id}/drift`), 60_000);
  if (!r.data) return null;
  if (!r.data.available) return <p className="mt-6 text-xs text-[var(--ng-admin-text-muted)]">{d.unavailable}</p>;
  const max = Math.max(0.3, ...r.data.features.map((f) => f.psi));
  const high = r.data.features.filter((f) => f.level === 'high');
  const color = { stable: 'var(--ng-admin-text-muted)', moderate: 'var(--ng-review)', high: 'var(--ng-deny)' } as const;
  return (
    <div className="mt-6">
      <p className="mb-1 text-sm font-semibold text-[var(--ng-admin-text)]">{d.title}</p>
      <p className="mb-3 text-[11px] text-[var(--ng-admin-text-muted)]">{fill(d.subtitle, { n: r.data.sessions ?? 0, days: r.data.days ?? 7 })}</p>
      {high.length > 0 && <Callout tone="warn" className="mb-3">{fill(d.alert, { list: high.map((f) => (t.console.ml.features as Record<string, string>)[f.feature] ?? f.feature).join(', ') })}</Callout>}
      <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {r.data.features.map((f) => (
          <li key={f.feature} className="grid grid-cols-[minmax(0,1fr)_90px_44px] items-center gap-2 text-xs">
            <span className="truncate">{(t.console.ml.features as Record<string, string>)[f.feature] ?? f.feature}</span>
            <span className="block h-1.5 bg-[var(--ng-admin-elevated)]" aria-hidden="true">
              <span className="block h-full" style={{ width: `${Math.min(100, (f.psi / max) * 100)}%`, background: color[f.level] }} />
            </span>
            <span className="text-right font-mono-tabular" style={{ color: color[f.level] }}>{f.psi.toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{d.legend}</p>
    </div>
  );
}

interface AnomalyRow {
  id: string;
  kind: string;
  detail: { text?: string };
  created_at: string;
}

function Anomalies() {
  const { t, locale } = useI18n();
  const a = t.console.ml.anomalies;
  const tp = useTenantPath();
  const r = usePoll<{ alerts: AnomalyRow[] }>(tp('/anomalies'), 60_000);
  const recent = (r.data?.alerts ?? []).filter((x) => Date.now() - new Date(x.created_at).getTime() < 7 * 86_400_000);
  return (
    <Panel title={a.title}>
      <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{a.subtitle}</p>
      {recent.length === 0 ? (
        <p className="text-xs text-[var(--ng-admin-text-muted)]">{a.none}</p>
      ) : (
        <ul className="-my-2 divide-y divide-[var(--ng-admin-border)]">
          {recent.map((x) => (
            <li key={x.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-xs">
              <span>
                <Pill tone={x.kind === 'deny_spike' ? 'bad' : 'warn'}>{(a.kinds as Record<string, string>)[x.kind] ?? x.kind}</Pill>
                <span className="ml-2 text-[var(--ng-admin-text-secondary)]">{x.detail.text}</span>
              </span>
              <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{fmtTime(x.created_at, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ModelDetail({ model }: { model: ModelRow }) {
  const { t } = useI18n();
  const d = t.console.ml.detail;
  const tp = useTenantPath();
  const v = model.metrics.validation;
  const c = model.metrics.champion;
  const cal = model.metrics.calibration;
  const shadow = usePoll<ShadowReport>(model.status === 'SHADOW' || model.status === 'CHAMPION' ? tp(`/ml/models/${model.id}/shadow-report`) : null, 5000);
  return (
    <Panel title={`${model.version} · ${t.console.ml.models.details}`}>
      <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{fill(d.validation, { n: v.n, pos: v.positives })}</p>
      {(model.training.sources?.lab ?? 0) / Math.max(1, model.training.examples) >= 0.5 && (
        <Callout tone="warn" className="mb-3">
          {fill(d.labCaution, { share: Math.round(((model.training.sources?.lab ?? 0) / model.training.examples) * 100) })}
        </Callout>
      )}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={d.auc} value={num(v.auc)} tone={v.auc && v.auc > 0.85 ? 'ok' : 'warn'} />
        <Stat label={d.logLoss} value={num(v.logLoss)} />
        <Stat label={d.brier} value={num(v.brier)} />
        <Stat label={d.ece} value={pct(v.ece)} tone={v.ece < 0.08 ? 'ok' : 'warn'} />
      </div>
      <p className="mt-2 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
        {d.algorithm}: {model.training.algorithm?.startsWith('gbdt') ? d.gbdt : d.logistic}
        {cal && ` · ${fill(d.temperature, { t: cal.temperature, before: num(cal.nllBefore), after: num(cal.nllAfter) })}`}
      </p>
      {c && (
        <p className="mt-1 text-[11px] text-[var(--ng-admin-text-secondary)]">
          {d.vsChampion} ({c.version}): AUC {num(c.auc)} · log loss {num(c.logLoss)} · ECE {pct(c.ece)}
        </p>
      )}
      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <Confusion m={v} t="0.80" />
        <Reliability m={v} />
        <Weights weights={model.metrics.weights} />
      </div>
      <Drift model={model} />
      {(model.status === 'SHADOW' || model.status === 'CHAMPION') && (
        <div className="mt-6">
          <p className="mb-2 text-sm font-semibold text-[var(--ng-admin-text)]">{d.shadow}</p>
          {!shadow.data || shadow.data.sessions === 0 ? (
            <p className="text-xs text-[var(--ng-admin-text-muted)]">{d.shadowEmpty}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
              <Stat label={d.sessions} value={shadow.data.sessions} />
              <Stat label={d.agreement} value={pct(shadow.data.agreement)} tone="info" />
              <Stat label={d.shadowHolds} value={shadow.data.shadowHolds} tone="warn" />
              <Stat label={d.championHolds} value={shadow.data.championHolds} />
              <Stat label={d.labelled} value={shadow.data.labelled} />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

function Playbooks({ data, reload }: { data: MlData; reload: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const p = t.console.ml.playbooks;
  const tp = useTenantPath();
  const act = useAction();
  const [draft, setDraft] = useState<Record<string, { enabled: boolean; params: Record<string, number> }>>({});
  useEffect(() => {
    setDraft(Object.fromEntries(data.playbooks.map((b) => [b.key, { enabled: b.enabled, params: b.params }])));
  }, [data.playbooks]);
  return (
    <Panel title={p.title}>
      <p className="mb-4 max-w-3xl text-xs text-[var(--ng-admin-text-secondary)]">{p.subtitle}</p>
      <ErrorNote error={act.error} />
      <ul className="grid gap-3 lg:grid-cols-2">
        {data.playbooks.map((b) => {
          const item = p.items[b.key as keyof typeof p.items];
          const d = draft[b.key] ?? { enabled: b.enabled, params: b.params };
          return (
            <li key={b.key} className="rounded-xl border border-[var(--ng-admin-border)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-[var(--ng-admin-text)]">
                    <Lightning size={15} aria-hidden="true" />
                    {item?.name ?? b.key}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{item?.body}</p>
                </div>
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--ng-accent)]"
                    checked={d.enabled}
                    disabled={!data.can.manage}
                    onChange={(e) => setDraft({ ...draft, [b.key]: { ...d, enabled: e.target.checked } })}
                  />
                  <Pill tone={d.enabled ? 'ok' : 'neutral'}>{fill(p.fired, { n: b.fired24h })}</Pill>
                </label>
              </div>
              {Object.keys(b.params).length > 0 && (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  {Object.entries(d.params).map(([k, v]) => (
                    <div key={k} className="w-28">
                      <Field
                        label={p.params[k as keyof typeof p.params] ?? k}
                        type="number"
                        step={k === 'threshold' ? 0.05 : 1}
                        value={String(v)}
                        disabled={!data.can.manage}
                        onChange={(e) => setDraft({ ...draft, [b.key]: { ...d, params: { ...d.params, [k]: Number(e.target.value) } } })}
                      />
                    </div>
                  ))}
                </div>
              )}
              {data.can.manage && (
                <Btn
                  className="mt-3"
                  busy={act.busy === b.key}
                  onClick={() =>
                    act.run(b.key, async () => {
                      await api.post(tp(`/ml/playbooks/${b.key}`), d);
                      await reload();
                    })
                  }
                >
                  {p.save}
                </Btn>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mb-2 mt-5 text-sm font-semibold text-[var(--ng-admin-text)]">{p.log}</p>
      {data.runs.length === 0 ? (
        <p className="text-xs text-[var(--ng-admin-text-muted)]">{p.logEmpty}</p>
      ) : (
        <ol className="max-h-64 space-y-0.5 overflow-y-auto text-[11px]">
          {data.runs.map((r, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 border-b border-[var(--ng-admin-border)] py-1.5">
              <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{fmtTime(r.created_at, locale)}</span>
              <Pill tone="ai">{p.items[r.key as keyof typeof p.items]?.name ?? r.key}</Pill>
              <span className="font-mono-tabular text-[var(--ng-admin-text)]">{r.target}</span>
              <span className="min-w-0 truncate font-mono-tabular text-[var(--ng-admin-text-muted)]">
                {Object.entries(r.detail)
                  .filter(([k]) => k !== 'sessionId')
                  .map(([k, v]) => `${k}=${String(v)}`)
                  .join(' · ')}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

export default function AdminModelsPage() {
  const { t, locale } = useI18n();
  const ml = t.console.ml;
  const tp = useTenantPath();
  const { data, error, loading, reload } = usePoll<MlData>(tp('/ml'), 6000);
  const act = useAction();
  const [selected, setSelected] = useState<string | null>(null);

  useDocumentMeta({ title: `${ml.title} | NoosGuard Console`, description: ml.subtitle, canonicalPath: ROUTES.adminModels });

  const doAct = (key: string, path: string, body: unknown = {}) =>
    act.run(key, async () => {
      await api.post(tp(path), body);
      await reload();
    });

  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const champion = data.models.find((m) => m.status === 'CHAMPION') ?? null;
  const current = data.models.find((m) => m.id === (selected ?? champion?.id ?? data.models[0]?.id)) ?? null;
  const sources = data.labels.bySource.map((s) => ({
    key: `${ml.labels.sources[s.source as keyof typeof ml.labels.sources] ?? s.source} · ${s.label === 'fraud' ? ml.labels.fraud : ml.labels.legit}`,
    count: s.count,
  }));
  const enough =
    data.labels.fraud + data.labels.legit >= data.labels.minimum.examples &&
    data.labels.fraud >= data.labels.minimum.perClass &&
    data.labels.legit >= data.labels.minimum.perClass;

  return (
    <div className="space-y-6">
      <PageHeader title={ml.title} subtitle={ml.subtitle} />
      <ErrorNote error={act.error} />
      <Anomalies />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel
          title={ml.labels.title}
          aside={
            data.can.propose && (
              <span className="flex flex-wrap gap-2">
                <Btn variant="primary" busy={act.busy === 'train'} disabled={!enough || act.busy !== null} onClick={() => doAct('train', '/ml/train')}>
                  <Brain size={14} aria-hidden="true" />
                  {act.busy === 'train' ? ml.labels.training : ml.labels.train}
                </Btn>
                <Btn busy={act.busy === 'train-gbdt'} disabled={!enough || act.busy !== null} onClick={() => doAct('train-gbdt', '/ml/train', { algorithm: 'gbdt' })}>
                  {act.busy === 'train-gbdt' ? ml.labels.training : ml.labels.trainGbdt}
                </Btn>
              </span>
            )
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label={ml.labels.fraud} value={data.labels.fraud} tone="bad" />
            <Stat label={ml.labels.legit} value={data.labels.legit} tone="ok" />
            <Stat label={ml.labels.unlabelled} value={data.labels.unlabelled} />
          </div>
          <div className="mt-4">
            <BarList title={ml.labels.bySource} rows={sources} empty="—" />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[var(--ng-admin-text-muted)]">
            {fill(ml.labels.need, data.labels.minimum)} {ml.labels.howTo}
          </p>
        </Panel>
        <Panel title={ml.champion.title}>
          {champion ? (
            <div className="space-y-3">
              <p className="font-mono-tabular text-base font-bold text-[var(--ng-admin-text)]">{champion.version}</p>
              <p className="text-xs text-[var(--ng-admin-text-secondary)]">
                {fill(ml.champion.since, { date: champion.promoted_at ? fmtTime(champion.promoted_at, locale) : '—', by: champion.promoted_by_label ?? '—' })}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Stat label="AUC" value={num(champion.metrics.validation.auc)} tone="ok" />
                <Stat label="Recall @0.8" value={pct(champion.metrics.validation.atThreshold['0.80']?.recall)} />
                <Stat label="FPR @0.8" value={pct(champion.metrics.validation.atThreshold['0.80']?.falsePositiveRate)} />
              </div>
              {data.can.approve && (
                <Btn
                  variant="danger"
                  busy={act.busy === 'rollback'}
                  onClick={() => window.confirm(ml.champion.rollbackConfirm) && doAct('rollback', '/ml/rollback', { modelId: null })}
                >
                  <ArrowCounterClockwise size={14} aria-hidden="true" />
                  {ml.champion.rollback}
                </Btn>
              )}
            </div>
          ) : (
            <p className="text-sm text-[var(--ng-admin-text-secondary)]">{ml.champion.none}</p>
          )}
        </Panel>
      </div>

      {data.models.length > 1 && <ModelTrend models={data.models} />}

      <Panel title={ml.models.title}>
        <Table head={[...Object.values(ml.models.columns), t.console.common.actions]} empty={data.models.length === 0 ? ml.models.empty : false}>
          {data.models.map((m) => {
            const v = m.metrics.validation;
            const at = v.atThreshold['0.80'];
            return (
              <tr key={m.id} className={m.id === current?.id ? 'bg-[var(--ng-admin-elevated)]' : ''}>
                <Td mono className="whitespace-nowrap text-[var(--ng-admin-text)]">
                  <button type="button" className="hover:underline" onClick={() => setSelected(m.id)}>
                    {m.version}
                  </button>
                  {m.promotion_requested && m.status !== 'CHAMPION' && (
                    <span className="block text-[10.5px] text-[var(--ng-admin-text-muted)]">{fill(ml.models.requested, { by: m.promotion_requested_label ?? '' })}</span>
                  )}
                </Td>
                <Td>
                  <Pill tone={statusTone[m.status]}>{ml.models.status[m.status]}</Pill>
                </Td>
                <Td mono>{num(v.auc)}</Td>
                <Td mono>{pct(at?.precision)}</Td>
                <Td mono>{pct(at?.recall)}</Td>
                <Td mono>{pct(v.ece)}</Td>
                <Td mono>
                  {m.training.examples} ({m.training.fraud}/{m.training.legit})
                </Td>
                <Td mono className="whitespace-nowrap">{fmtTime(m.trained_at, locale)}</Td>
                <Td>
                  <span className="flex flex-wrap gap-1">
                    {m.status === 'CANDIDATE' && data.can.propose && (
                      <Btn className="!min-h-[28px] !px-2.5" busy={act.busy === `s${m.id}`} onClick={() => doAct(`s${m.id}`, `/ml/models/${m.id}/shadow`, { on: true })}>
                        {ml.models.startShadow}
                      </Btn>
                    )}
                    {m.status === 'SHADOW' && data.can.propose && (
                      <Btn className="!min-h-[28px] !px-2.5" busy={act.busy === `s${m.id}`} onClick={() => doAct(`s${m.id}`, `/ml/models/${m.id}/shadow`, { on: false })}>
                        {ml.models.stopShadow}
                      </Btn>
                    )}
                    {(m.status === 'SHADOW' || m.status === 'CANDIDATE') && !m.promotion_requested && data.can.propose && (
                      <Btn className="!min-h-[28px] !px-2.5" busy={act.busy === `r${m.id}`} onClick={() => doAct(`r${m.id}`, `/ml/models/${m.id}/request-promotion`)}>
                        {ml.models.requestPromotion}
                      </Btn>
                    )}
                    {(m.status === 'SHADOW' || m.status === 'CANDIDATE') && m.promotion_requested && data.can.approve &&
                      (m.promotion_requested_by === data.me ? (
                        <span className="text-[10.5px] text-[var(--ng-admin-text-muted)]">{ml.models.ownRequest}</span>
                      ) : (
                        <Btn variant="primary" className="!min-h-[28px] !px-2.5" busy={act.busy === `a${m.id}`} onClick={() => doAct(`a${m.id}`, `/ml/models/${m.id}/approve`)}>
                          {ml.models.approve}
                        </Btn>
                      ))}
                    {(m.status === 'SHADOW' || m.status === 'CANDIDATE') && data.can.approve && (
                      <Btn variant="danger" className="!min-h-[28px] !px-2.5" busy={act.busy === `x${m.id}`} onClick={() => doAct(`x${m.id}`, `/ml/models/${m.id}/reject`)}>
                        {ml.models.reject}
                      </Btn>
                    )}
                    {m.status === 'RETIRED' && data.can.approve && (
                      <Btn className="!min-h-[28px] !px-2.5" busy={act.busy === `b${m.id}`} onClick={() => doAct(`b${m.id}`, '/ml/rollback', { modelId: m.id })}>
                        {ml.models.restore}
                      </Btn>
                    )}
                  </span>
                </Td>
              </tr>
            );
          })}
        </Table>
      </Panel>

      {current && <ModelDetail key={current.id} model={current} />}
      <Playbooks data={data} reload={reload} />
    </div>
  );
}

/** How each trained version scored on its own held-out (time-ordered) data. */
function ModelTrend({ models }: { models: Array<{ id: string; version: string; status: string; trained_by?: string; metrics: { validation: { auc: number | null; atThreshold: Record<string, { recall: number | null }> } } }> }) {
  const { t } = useI18n();
  const tr = t.console.ml.trend;
  const rows = [...models].reverse(); // oldest → newest
  const W = 640;
  const H = 180;
  const pad = { l: 34, r: 12, t: 12, b: 26 };
  const x = (i: number) => pad.l + (rows.length === 1 ? 0 : (i * (W - pad.l - pad.r)) / (rows.length - 1));
  const y = (v: number) => pad.t + (1 - v) * (H - pad.t - pad.b);
  const series = [
    { key: 'auc', label: tr.auc, color: 'var(--viz-series-1)', get: (m: (typeof rows)[number]) => m.metrics.validation.auc },
    { key: 'recall', label: tr.recall, color: 'var(--ng-ai)', get: (m: (typeof rows)[number]) => m.metrics.validation.atThreshold['0.80']?.recall ?? null },
  ];
  return (
    <Panel title={tr.title}>
      <ul className="mb-3 flex flex-wrap gap-4 text-[11px] text-[var(--ng-admin-text-secondary)]">
        {series.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={tr.title}>
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--viz-grid)" />
            <text x={pad.l - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="var(--ng-admin-text-muted)">
              {v}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const pts = rows.map((m, i) => [x(i), s.get(m)] as const).filter((p): p is readonly [number, number] => p[1] !== null);
          return (
            <g key={s.key}>
              <polyline fill="none" stroke={s.color} strokeWidth="2" points={pts.map(([px, v]) => `${px},${y(v)}`).join(' ')} />
              {pts.map(([px, v], i) => (
                <circle key={i} cx={px} cy={y(v)} r="4" fill={s.color} stroke="var(--ng-admin-card)" strokeWidth="2">
                  <title>{`${s.label}: ${v.toFixed(3)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {rows.map((m, i) => (
          <text key={m.id} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--ng-admin-text-muted)">
            {m.version.split('-').pop()}
            {m.trained_by === 'NoosAI auto-train' ? ' · auto' : ''}
            {m.status === 'CHAMPION' ? ' ★' : ''}
          </text>
        ))}
      </svg>
      <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{tr.note}</p>
    </Panel>
  );
}

