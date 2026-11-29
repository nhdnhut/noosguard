import { useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { fill, LoadState, PageHeader, Panel, Pill, Select, Table, Td } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* How NoosAI decides, with this business's real numbers: the pipeline step by
   step, what drove risk, model health, and what changed by region. Every
   panel says what it was computed from. Nothing here is generated text. */

interface Pipeline {
  days: number;
  steps: Array<{ key: string; count: number; detail: Record<string, number> }>;
}
interface Risk {
  days: number;
  mix: Record<string, number>;
  holdPrecision: number | null;
  drivers: Array<{ feature: string; weight: number; sessions: number }>;
  model: { version: string; auc: number | null; validationN: number | null; trainedAt: string; promotedAt: string | null } | null;
  labels: { fraud: number; legit: number };
}
interface MapA {
  days: number;
  basis: string;
  regions: Array<{ country: string; sessions: number; previous: number; denyRate: number; previousDenyRate: number | null; crossBorder: number; findings: string[] }>;
}

export default function AdminNoosAiPage() {
  const { t } = useI18n();
  const x = t.console.noosai;
  const features = t.console.ml.features as Record<string, string>;
  const tp = useTenantPath();
  const [days, setDays] = useState('7');
  const pipe = usePoll<Pipeline>(tp(`/noosai/pipeline?days=${days}`), 60_000);
  const risk = usePoll<Risk>(tp(`/noosai/risk?days=${days}`), 60_000);
  const map = usePoll<MapA>(tp(`/noosai/map?days=${days}`), 60_000);
  useDocumentMeta({ title: `${x.title} | NoosGuard`, description: x.subtitle, canonicalPath: ROUTES.adminNoosAi });
  const maxDriver = Math.max(1, ...(risk.data?.drivers ?? []).map((d) => d.weight));

  return (
    <div className="space-y-5">
      <PageHeader
        title={x.title}
        subtitle={x.subtitle}
        aside={
          <div className="w-40">
            <Select label={x.window} value={days} onChange={setDays} options={['1', '7', '30'].map((d) => ({ value: d, label: fill(x.days, { n: d }) }))} />
          </div>
        }
      />

      <Panel title={x.pipelineTitle}>
        <p className="mb-4 max-w-3xl text-xs text-[var(--ng-admin-text-muted)]">{x.pipelineIntro}</p>
        {!pipe.data ? (
          <LoadState loading={pipe.loading} error={pipe.error} onRetry={pipe.reload} />
        ) : (
          <ol className="grid gap-px border border-[var(--ng-admin-border)] bg-[var(--ng-admin-border)] sm:grid-cols-3 xl:grid-cols-9">
            {pipe.data.steps.map((s, i) => {
              const step = (x.steps as Record<string, { t: string; d: string }>)[s.key];
              return (
                <li key={s.key} className="relative bg-[var(--ng-admin-card)] p-3">
                  <span className="font-mono-tabular text-[10px] text-[var(--ng-admin-text-muted)]">{i + 1}/9</span>
                  <p className="mt-1 text-xs font-semibold text-[var(--ng-admin-text)]">{step?.t}</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums">{s.count}</p>
                  {Object.keys(s.detail).length > 0 && (
                    <p className="mt-1 text-[10.5px] text-[var(--ng-admin-text-muted)]">
                      {Object.entries(s.detail).map(([k, v]) => `${(x.detail as Record<string, string>)[k] ?? k} ${v}`).join(' · ')}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] leading-snug text-[var(--ng-admin-text-secondary)]">{step?.d}</p>
                  {i < pipe.data!.steps.length - 1 && <ArrowRight size={12} aria-hidden="true" className="absolute right-1 top-3 hidden text-[var(--ng-admin-text-muted)] xl:block" />}
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={x.driversTitle}>
          {!risk.data ? (
            <LoadState loading={risk.loading} error={risk.error} onRetry={risk.reload} />
          ) : (
            <>
              <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{fill(x.driversIntro, { hold: risk.data.mix.hold ?? 0, deny: risk.data.mix.deny ?? 0 })}</p>
              {risk.data.drivers.length === 0 ? (
                <p className="text-xs text-[var(--ng-admin-text-muted)]">{x.noDrivers}</p>
              ) : (
                <ul className="space-y-1.5">
                  {risk.data.drivers.map((d) => (
                    <li key={d.feature} className="grid grid-cols-[minmax(0,1fr)_120px_70px] items-center gap-2 text-xs">
                      <span className="truncate">{features[d.feature] ?? d.feature}</span>
                      <span className="block h-1.5 bg-[var(--ng-admin-elevated)]" aria-hidden="true">
                        <span className="block h-full bg-[var(--ng-deny)]" style={{ width: `${(d.weight / maxDriver) * 100}%` }} />
                      </span>
                      <span className="text-right font-mono-tabular text-[var(--ng-admin-text-muted)]">{fill(x.inN, { n: d.sessions })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Panel>

        <Panel title={x.healthTitle}>
          {!risk.data ? (
            <LoadState loading={risk.loading} error={risk.error} onRetry={risk.reload} />
          ) : (
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
              <dt className="text-[var(--ng-admin-text-secondary)]">{x.model}</dt>
              <dd className="font-mono-tabular text-xs">{risk.data.model ? risk.data.model.version : x.noModel}</dd>
              <dt className="text-[var(--ng-admin-text-secondary)]" title={x.aucHint}>{x.auc}</dt>
              <dd className="font-mono-tabular">{risk.data.model?.auc != null ? `${risk.data.model.auc.toFixed(3)}${risk.data.model.validationN != null ? ` (n=${risk.data.model.validationN})` : ''}` : '—'}</dd>
              <dt className="text-[var(--ng-admin-text-secondary)]" title={x.precisionHint}>{x.precision}</dt>
              <dd className="font-mono-tabular">{risk.data.holdPrecision != null ? `${Math.round(risk.data.holdPrecision * 100)}%` : '—'}</dd>
              <dt className="text-[var(--ng-admin-text-secondary)]">{x.labels}</dt>
              <dd className="font-mono-tabular">{fill(x.labelsValue, { fraud: risk.data.labels.fraud, legit: risk.data.labels.legit })}</dd>
              <dt className="text-[var(--ng-admin-text-secondary)]">{x.mix}</dt>
              <dd className="font-mono-tabular text-xs">{fill(x.mixValue, { a: risk.data.mix.allow ?? 0, h: risk.data.mix.hold ?? 0, d: risk.data.mix.deny ?? 0 })}</dd>
            </dl>
          )}
          <p className="mt-3 text-[11px] text-[var(--ng-admin-text-muted)]">{x.healthNote}</p>
        </Panel>
      </div>

      <Panel title={x.mapTitle}>
        {!map.data ? (
          <LoadState loading={map.loading} error={map.error} onRetry={map.reload} />
        ) : (
          <>
            <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{fill(x.mapIntro, { n: map.data.days })}</p>
            <Table head={[x.cols.country, x.cols.now, x.cols.before, x.cols.declines, x.cols.foreign, x.cols.findings]} empty={map.data.regions.length ? false : x.noRegions}>
              {map.data.regions.slice(0, 30).map((r) => (
                <tr key={r.country}>
                  <Td mono>{r.country}</Td>
                  <Td mono>{r.sessions}</Td>
                  <Td mono>{r.previous}</Td>
                  <Td mono>{`${Math.round(r.denyRate * 100)}%`}{r.previousDenyRate != null ? ` (${Math.round(r.previousDenyRate * 100)}%)` : ''}</Td>
                  <Td mono>{r.crossBorder}</Td>
                  <Td>
                    {r.findings.length ? r.findings.map((f) => <Pill key={f} tone={f === 'declines_up' || f === 'new_country' ? 'warn' : 'info'}>{(x.findings as Record<string, string>)[f] ?? f}</Pill>) : <span className="text-[var(--ng-admin-text-muted)]">—</span>}
                  </Td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Panel>
    </div>
  );
}
