import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePoll } from '../../../console/usePoll';
import { fill, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td } from '../../../console/ui';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import { Chips } from './opsKit';

/* Admin site → Developers & API: the public API across every business —
   volume by day, errors, latency, busiest endpoints, error codes, SDKs, and
   per-business keys, last call and webhook health. From api_request_log and
   webhook_deliveries; nothing estimated. */

interface Data {
  days: number;
  totals: { requests: number | null; serverErrors: number | null; clientErrors: number | null; p50: number | null; p95: number | null; businesses: number | null; live: number | null };
  daily: Array<{ day: string; requests: number; errors: number }>;
  endpoints: Array<{ method: string; path: string; requests: number; errors: number; p95: number | null }>;
  errors: Array<{ code: string; status: number; n: number }>;
  tenants: Array<{ id: string; name: string; requests: number; errors: number; live: number; lastCall: string | null; sdk: string | null; keys: number; webhookFailed: number; webhookOk: number }>;
  sdks: Array<{ sdk: string; n: number }>;
}

export default function OpsDevelopersPage() {
  const { t, locale } = useI18n();
  const x = t.platform.devApi;
  const [days, setDays] = useState<'1' | '7' | '30'>('7');
  const { data, error, loading, reload } = usePoll<Data>(`/ops/api-usage?days=${days}`, 60_000);
  useDocumentMeta({ title: `${x.title} | NoosGuard`, description: x.subtitle, canonicalPath: '/ops/developers' });
  const peak = Math.max(1, ...(data?.daily ?? []).map((d) => d.requests));
  const pct = (a: number | null, b: number | null) => (a != null && b ? `${((a / b) * 100).toFixed(1)}%` : '—');

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} />
      <Chips value={days} onChange={(v) => v && setDays(v)} options={(['1', '7', '30'] as const).map((d) => ({ value: d, label: fill(x.days, { n: d }) }))} />
      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              [x.requests, (data.totals.requests ?? 0).toLocaleString()],
              [x.businesses, String(data.totals.businesses ?? 0)],
              [x.errors5xx, `${data.totals.serverErrors ?? 0} · ${pct(data.totals.serverErrors, data.totals.requests)}`],
              [x.errors4xx, `${data.totals.clientErrors ?? 0} · ${pct(data.totals.clientErrors, data.totals.requests)}`],
              [x.latency, data.totals.p50 == null ? '—' : `${data.totals.p50} / ${data.totals.p95} ms`],
            ].map(([k, v]) => (
              <div key={k} className="cf-admin-panel p-4">
                <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">{k}</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold">{v}</p>
              </div>
            ))}
          </div>

          <Panel title={x.daily}>
            {data.daily.length ? (
              <ul className="space-y-1.5">
                {data.daily.map((d) => (
                  <li key={d.day} className="grid grid-cols-[90px_minmax(0,1fr)_120px] items-center gap-3 text-[12px]">
                    <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{d.day}</span>
                    <span className="flex h-3 w-full items-center bg-[var(--ng-admin-hover)]" title={fill(x.dayTitle, { n: d.requests, e: d.errors })}>
                      <span className="h-3 bg-[var(--ng-accent)]" style={{ width: `${((d.requests - d.errors) / peak) * 100}%` }} />
                      <span className="h-3 bg-[var(--ng-deny)]" style={{ width: `${(d.errors / peak) * 100}%` }} />
                    </span>
                    <span className="font-mono-tabular">
                      {d.requests.toLocaleString()} <span className="text-[var(--ng-deny)]">({d.errors})</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{x.empty}</p>
            )}
            <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">
              <span className="mr-1 inline-block h-2 w-3 bg-[var(--ng-accent)] align-middle" /> {x.ok} <span className="ml-3 mr-1 inline-block h-2 w-3 bg-[var(--ng-deny)] align-middle" /> {x.err}
            </p>
          </Panel>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel title={x.endpoints}>
              <Table head={[x.cols.endpoint, x.cols.requests, x.cols.errors, 'p95']} empty={data.endpoints.length ? false : x.empty}>
                {data.endpoints.map((e) => (
                  <tr key={`${e.method} ${e.path}`}>
                    <Td mono className="text-[11.5px]">
                      <span className="font-semibold">{e.method}</span> {e.path}
                    </Td>
                    <Td mono>{e.requests.toLocaleString()}</Td>
                    <Td mono className={e.errors ? 'text-[var(--ng-deny)]' : ''}>{e.errors}</Td>
                    <Td mono>{e.p95 == null ? '—' : `${e.p95} ms`}</Td>
                  </tr>
                ))}
              </Table>
            </Panel>
            <div className="space-y-5">
              <Panel title={x.errorCodes}>
                <Table head={[x.cols.code, 'HTTP', x.cols.count]} empty={data.errors.length ? false : x.noErrors}>
                  {data.errors.map((e) => (
                    <tr key={`${e.code}-${e.status}`}>
                      <Td mono>{e.code}</Td>
                      <Td mono>{e.status}</Td>
                      <Td mono>{e.n}</Td>
                    </tr>
                  ))}
                </Table>
              </Panel>
              <Panel title={x.sdks}>
                <ul className="space-y-1 font-mono-tabular text-[12px]">
                  {data.sdks.map((s) => (
                    <li key={s.sdk} className="flex justify-between gap-3">
                      <span className="truncate">{s.sdk}</span>
                      <span>{s.n.toLocaleString()}</span>
                    </li>
                  ))}
                  {!data.sdks.length && <li className="text-[var(--ng-admin-text-muted)]">{x.empty}</li>}
                </ul>
              </Panel>
            </div>
          </div>

          <Panel title={x.perBusiness}>
            <Table head={[x.cols.business, x.cols.requests, x.cols.errors, 'Live', x.cols.keys, x.cols.webhooks, x.cols.lastCall, 'SDK']} empty={data.tenants.length ? false : x.empty}>
              {data.tenants.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link to={`/ops/accounts/${r.id}`} className="font-semibold text-[var(--ng-accent-text)] hover:underline">
                      {r.name}
                    </Link>
                  </Td>
                  <Td mono>{r.requests.toLocaleString()}</Td>
                  <Td mono className={r.errors ? 'text-[var(--ng-deny)]' : ''}>{r.errors}</Td>
                  <Td mono>{r.live}</Td>
                  <Td mono>{r.keys}</Td>
                  <Td>
                    {r.webhookFailed ? <Pill tone="bad">{fill(x.failed, { n: r.webhookFailed })}</Pill> : r.webhookOk ? <Pill tone="ok">{fill(x.delivered, { n: r.webhookOk })}</Pill> : <span className="text-[var(--ng-admin-text-muted)]">—</span>}
                  </Td>
                  <Td mono className="whitespace-nowrap text-[11.5px]">{r.lastCall ? fmtTime(r.lastCall, locale) : '—'}</Td>
                  <Td mono className="text-[11px]">{r.sdk ?? '—'}</Td>
                </tr>
              ))}
            </Table>
            <p className="mt-3 text-[11.5px] text-[var(--ng-admin-text-muted)]">
              {x.footer}{' '}
              <Link to="/ops/connections" className="font-semibold text-[var(--ng-accent-text)] hover:underline">
                {x.connections}
              </Link>
            </p>
          </Panel>
        </>
      )}
    </div>
  );
}
