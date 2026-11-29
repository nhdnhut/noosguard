import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bug,
  CreditCard,
  Flask,
  Lightning,
  Play,
  Robot,
  ShoppingCart,
  Stop,
  UserFocus,
  Wallet,
  type Icon,
} from '@phosphor-icons/react';
import { BarList } from '../../../console/charts';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import {
  Btn,
  ErrorNote,
  Field,
  fill,
  fmtTime,
  LoadState,
  PageHeader,
  Panel,
  Pill,
  Select,
  Stat,
  Table,
  Td,
  useAction,
  type Tone,
  toneText,
} from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type Scenario = 'baseline' | 'card_testing' | 'skimmer' | 'cashout' | 'auto_order' | 'ato';
type RunStatus = 'RUNNING' | 'DONE' | 'STOPPED' | 'FAILED';

interface Dataset {
  status: 'GENERATING' | 'READY' | 'FAILED';
  seed: number;
  card_count: number;
  user_count: number;
  noosid_count: number;
  progress: number;
  error: string | null;
  created_by: string;
  ready_at: string | null;
}
interface RunRow {
  id: string;
  scenario: Scenario;
  params: Record<string, unknown>;
  status: RunStatus;
  stats: Record<string, number> & { byLayer?: Record<string, number>; steps?: number };
  artifacts?: { exposedCards?: unknown[]; attackerDevices?: string[] };
  error: string | null;
  created_by: string;
  started_at: string;
  finished_at: string | null;
}
interface Step {
  seq: number;
  at?: string;
  actor: string;
  action: string;
  outcome: string;
  layer: string;
}
interface LabSummary {
  dataset: Dataset | null;
  /** Set when the simulated passkeys were made for an address NoosID no longer uses. */
  staleOrigin?: string | null;
  composition: {
    byCondition: Array<{ key: string; count: number }>;
    byIssuer: Array<{ key: string; count: number }>;
    byKind: Array<{ key: string; count: number }>;
    owned: number;
  } | null;
  runs: RunRow[];
  can: { lab: boolean; manage: boolean };
}

const SCENARIOS: Array<{ id: Scenario; icon: Icon; attack: boolean; params: Record<string, number | string> }> = [
  { id: 'baseline', icon: ShoppingCart, attack: false, params: { orders: 40 } },
  { id: 'card_testing', icon: CreditCard, attack: true, params: { attempts: 60, botDevices: 1, legitShare: 0 } },
  { id: 'skimmer', icon: Bug, attack: true, params: { victims: 15 } },
  { id: 'cashout', icon: Wallet, attack: true, params: { fromRun: '', devices: 1 } },
  { id: 'auto_order', icon: Robot, attack: true, params: { orders: 30, devices: 1 } },
  { id: 'ato', icon: UserFocus, attack: true, params: { victims: 12 } },
];

const outcomeTone: Record<string, Tone> = {
  blocked: 'bad',
  denied: 'bad',
  held: 'warn',
  approved: 'ok',
  declined: 'neutral',
  abandoned: 'neutral',
  detected: 'info',
  undetected: 'bad',
};
const statusTone: Record<RunStatus, Tone> = { RUNNING: 'info', DONE: 'ok', STOPPED: 'neutral', FAILED: 'bad' };

function useVnd() {
  const { locale } = useI18n();
  return (v: number) =>
    new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(v);
}

/** Lab events (lab.*) from the live stream, without the rest of the traffic. */
function useLabStream(onEvent: (type: string, data: Record<string, unknown>) => void) {
  const { tenantId } = useConsole();
  const cb = useRef(onEvent);
  cb.current = onEvent;
  useEffect(() => {
    if (!tenantId || typeof EventSource === 'undefined') return;
    const es = new EventSource(`/api/stream?tenant=${tenantId}&mode=test`);
    es.addEventListener('ng', (msg) => {
      try {
        const e = JSON.parse((msg as MessageEvent).data) as { type: string; data: Record<string, unknown> };
        if (e.type.startsWith('lab.')) cb.current(e.type, e.data);
      } catch {
        /* ignore */
      }
    });
    return () => es.close();
  }, [tenantId]);
}

/* ------------------------------------------------------------- dataset */

function DatasetPanel({ lab, reload }: { lab: LabSummary; reload: () => Promise<void> }) {
  const { t } = useI18n();
  const d = t.console.lab.dataset;
  const tp = useTenantPath();
  const act = useAction();
  const [size, setSize] = useState({ cards: '10000', users: '300', share: '0.15' });
  const [tab, setTab] = useState<'cards' | 'users'>('cards');
  const [page, setPage] = useState(0);
  const ds = lab.dataset;
  const ready = ds?.status === 'READY';
  const cards = usePoll<{ cards: Array<Record<string, string | number | null>>; total: number }>(
    ready && tab === 'cards' ? tp(`/lab/cards?page=${page}`) : null,
    0,
  );
  const users = usePoll<{ users: Array<Record<string, string | number | boolean>>; total: number }>(
    ready && tab === 'users' ? tp(`/lab/users?page=${page}`) : null,
    0,
  );
  const listing = tab === 'cards' ? cards : users;
  const total = listing.data?.total ?? 0;

  const generate = () =>
    act.run('gen', async () => {
      await api.post(tp('/lab/dataset'), { cards: Number(size.cards), users: Number(size.users), noosidShare: Number(size.share) });
      await reload();
    });

  const form = lab.can.lab && (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-32">
        <Select
          label={d.sizeCards}
          value={size.cards}
          onChange={(v) => setSize({ ...size, cards: v })}
          options={['1000', '5000', '10000'].map((v) => ({ value: v, label: Number(v).toLocaleString() }))}
        />
      </div>
      <div className="w-32">
        <Select
          label={d.sizeUsers}
          value={size.users}
          onChange={(v) => setSize({ ...size, users: v })}
          options={['100', '300', '600'].map((v) => ({ value: v, label: v }))}
        />
      </div>
      <div className="w-40">
        <Select
          label={d.noosidShare}
          value={size.share}
          onChange={(v) => setSize({ ...size, share: v })}
          options={['0', '0.15', '0.3', '0.5'].map((v) => ({ value: v, label: `${Math.round(Number(v) * 100)}%` }))}
        />
      </div>
      <Btn variant={ready ? 'default' : 'primary'} busy={act.busy === 'gen'} disabled={ds?.status === 'GENERATING'} onClick={generate}>
        <Flask size={14} aria-hidden="true" />
        {ready ? d.regenerate : d.generate}
      </Btn>
    </div>
  );

  return (
    <Panel title={d.title} aside={ds ? <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fill(d.seed, { seed: ds.seed })}</span> : null}>
      <ErrorNote error={act.error} />
      {!ds && (
        <div className="space-y-4">
          <p className="text-sm text-[var(--ng-admin-text-secondary)]">{d.empty}</p>
          {form}
        </div>
      )}
      {ds?.status === 'GENERATING' && (
        <div role="status" aria-live="polite" className="space-y-2">
          <p className="text-sm font-semibold">{fill(d.generating, { progress: ds.progress })}</p>
          <span className="block h-2 overflow-hidden bg-[var(--viz-track)]">
            <span className="block h-full bg-[var(--viz-series-1)] transition-[width]" style={{ width: `${ds.progress}%` }} />
          </span>
        </div>
      )}
      {ds?.status === 'FAILED' && (
        <div className="space-y-3">
          <ErrorNote error={fill(d.failed, { error: ds.error ?? '' })} />
          {form}
        </div>
      )}
      {ready && lab.composition && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <Stat label={d.cards} value={ds.card_count.toLocaleString()} />
            <Stat label={d.dump} value={(ds.card_count - lab.composition.owned).toLocaleString()} tone="warn" />
            <Stat label={d.users} value={ds.user_count.toLocaleString()} />
            <Stat label={d.phones} value={ds.user_count.toLocaleString()} tone="info" />
            <Stat label={d.noosid} value={ds.noosid_count.toLocaleString()} tone="ok" />
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            <BarList title={d.byIssuer} rows={lab.composition.byIssuer} empty="—" format={(v) => v.toLocaleString()} />
            <BarList title={d.byKind} rows={lab.composition.byKind} empty="—" format={(v) => v.toLocaleString()} />
            <BarList
              title={d.byCondition}
              rows={lab.composition.byCondition.map((r) => ({ ...r, key: d.conditions[r.key as keyof typeof d.conditions] ?? r.key }))}
              empty="—"
              format={(v) => v.toLocaleString()}
            />
          </div>
          <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{d.privacy}</p>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div role="tablist" className="inline-flex gap-1 rounded-lg border border-[var(--ng-admin-border)] p-0.5 text-xs">
                {(['cards', 'users'] as const).map((id) => (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={tab === id}
                    onClick={() => {
                      setTab(id);
                      setPage(0);
                    }}
                    className={`rounded-md px-3 py-1.5 font-semibold ${tab === id ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-muted)]'}`}
                  >
                    {id === 'cards' ? d.browseCards : d.browseUsers}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[var(--ng-admin-text-muted)]">
                <span className="font-mono-tabular">
                  {fill(d.pageOf, { from: total ? page * 50 + 1 : 0, to: Math.min(total, page * 50 + 50), total: total.toLocaleString() })}
                </span>
                <Btn className="!min-h-[28px] !px-2.5" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  {d.prev}
                </Btn>
                <Btn className="!min-h-[28px] !px-2.5" disabled={(page + 1) * 50 >= total} onClick={() => setPage((p) => p + 1)}>
                  {d.next}
                </Btn>
              </div>
            </div>
            {!listing.data && <LoadState loading={listing.loading} error={listing.error} onRetry={listing.reload} />}
            {tab === 'cards' && cards.data && (
              <div className="max-h-80 overflow-auto">
                <Table head={[d.columns.card, d.columns.type, d.columns.issuer, d.columns.exp, d.columns.condition, d.columns.owner, d.columns.registry]}>
                  {cards.data.cards.map((c) => (
                    <tr key={String(c.idx)}>
                      <Td mono className="whitespace-nowrap text-[var(--ng-admin-text)]">
                        {String(c.bin)}••••••{String(c.last4)}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {String(c.brand)} {String(c.kind)}
                      </Td>
                      <Td>{String(c.issuer)}</Td>
                      <Td mono>
                        {String(c.exp_month).padStart(2, '0')}/{String(c.exp_year).slice(-2)}
                      </Td>
                      <Td>
                        <Pill tone={c.condition === 'good' ? 'ok' : c.condition === 'stolen' ? 'bad' : 'warn'}>
                          {d.conditions[c.condition as keyof typeof d.conditions]}
                        </Pill>
                      </Td>
                      <Td>{c.owner ? String(c.owner) : <span className="text-[var(--ng-admin-text-muted)]">{d.dump}</span>}</Td>
                      <Td>
                        {c.registry_status ? (
                          <Pill tone={c.registry_status === 'BLOCKED' ? 'bad' : c.registry_status === 'WATCH' ? 'warn' : 'neutral'}>
                            {t.console.cards.status[c.registry_status as 'OK' | 'WATCH' | 'BLOCKED']}
                          </Pill>
                        ) : (
                          '—'
                        )}
                      </Td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
            {tab === 'users' && users.data && (
              <div className="max-h-80 overflow-auto">
                <Table head={[d.columns.name, d.columns.city, d.columns.phone, d.columns.noosid, d.columns.card, d.columns.sessions]}>
                  {users.data.users.map((u) => (
                    <tr key={String(u.idx)}>
                      <Td className="text-[var(--ng-admin-text)]">{String(u.name)}</Td>
                      <Td>{String(u.city)}</Td>
                      <Td mono>{String(u.device_ref)}</Td>
                      <Td>{u.noosid ? <Pill tone="ok">passkey</Pill> : '—'}</Td>
                      <Td mono>{String(u.cards)}</Td>
                      <Td mono>{String(u.sessions)}</Td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
          </div>
          {form && (
            <details className="text-xs">
              <summary className="cursor-pointer font-semibold text-[var(--ng-admin-text-secondary)]">{d.regenerate}</summary>
              <div className="mt-3">{form}</div>
            </details>
          )}
        </div>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------------- scenarios */

function ScenarioGrid({ lab, onStarted }: { lab: LabSummary; onStarted: (id: string) => void }) {
  const { t } = useI18n();
  const s = t.console.lab.scenarios;
  const tp = useTenantPath();
  const act = useAction();
  const skimmerRuns = lab.runs.filter((r) => r.scenario === 'skimmer' && (r.stats.exposedCards ?? 0) > 0);
  const [params, setParams] = useState<Record<Scenario, Record<string, number | string>>>(
    () => Object.fromEntries(SCENARIOS.map((x) => [x.id, { ...x.params, delayMs: 120 }])) as unknown as Record<Scenario, Record<string, number | string>>,
  );
  const busy = lab.runs.some((r) => r.status === 'RUNNING');
  const ready = lab.dataset?.status === 'READY' && !lab.staleOrigin;
  const fromRun = String(params.cashout.fromRun || skimmerRuns[0]?.id || '');

  return (
    <Panel title={s.title}>
      <ErrorNote error={act.error} />
      {!lab.can.lab && <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">{t.console.lab.noPermission}</p>}
      {lab.staleOrigin && (
        <p role="alert" className="mb-3 border border-[var(--ng-hold)] px-3 py-2 text-xs text-[var(--ng-admin-text)]">
          {fill(t.console.lab.staleDataset, { origin: lab.staleOrigin })}
        </p>
      )}
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {SCENARIOS.map(({ id, icon: Icon, attack }) => {
          const item = s.items[id];
          const p = params[id];
          const disabled = !lab.can.lab || !ready || busy || (id === 'cashout' && !fromRun);
          return (
            <li key={id} className="flex flex-col rounded-xl border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] p-4">
              <div className="flex items-center gap-2.5">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                    attack
                      ? 'bg-rose-500/10 text-rose-700 [[data-admin-theme=dark]_&]:text-rose-300'
                      : 'bg-emerald-500/10 text-emerald-700 [[data-admin-theme=dark]_&]:text-emerald-300'
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold text-[var(--ng-admin-text)]">{item.name}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{item.body}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--ng-admin-text-muted)]">
                <span className="font-semibold text-[var(--ng-admin-text-secondary)]">{s.expect}: </span>
                {item.expect}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {Object.keys(p)
                  .filter((k) => k !== 'delayMs')
                  .map((k) =>
                    k === 'fromRun' ? (
                      <div key={k} className="col-span-2">
                        {skimmerRuns.length ? (
                          <Select
                            label={s.params.fromRun}
                            value={fromRun}
                            onChange={(v) => setParams({ ...params, cashout: { ...p, fromRun: v } })}
                            options={skimmerRuns.map((r) => ({
                              value: r.id,
                              label: `${r.id.slice(0, 6).toUpperCase()} · ${r.stats.exposedCards} ${t.console.lab.run.stats.exposedCards.toLowerCase()}`,
                            }))}
                          />
                        ) : (
                          <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{s.noSkimmer}</p>
                        )}
                      </div>
                    ) : (
                      <Field
                        key={k}
                        label={s.params[k as keyof typeof s.params]}
                        type="number"
                        min={0}
                        value={String(p[k])}
                        onChange={(e) => setParams({ ...params, [id]: { ...p, [k]: Number(e.target.value) } })}
                      />
                    ),
                  )}
              </div>
              <div className="mt-auto pt-3">
                <Btn
                  variant={attack ? 'danger' : 'primary'}
                  className="w-full"
                  busy={act.busy === id}
                  disabled={disabled}
                  onClick={() =>
                    act.run(id, async () => {
                      const res = await api.post<{ id: string }>(tp('/lab/runs'), {
                        scenario: id,
                        params: id === 'cashout' ? { ...p, fromRun } : p,
                      });
                      onStarted(res.id);
                    })
                  }
                >
                  <Play size={13} weight="fill" aria-hidden="true" />
                  {busy ? s.running : s.run}
                </Btn>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ----------------------------------------------------------------- run */

const STAT_ORDER = [
  'attempts',
  'attackStopped',
  'liveCardsConfirmed',
  'liveCardsProtected',
  'exposedCards',
  'shieldAlerts',
  'fraudApproved',
  'fraudLossVnd',
  'lossPreventedVnd',
  'takeoversStopped',
  'takeoversSucceeded',
  'botOrdersPlaced',
  'legitOrders',
  'legitApproved',
  'legitFriction',
  'held',
  'issuerApproved',
  'issuerDeclined',
] as const;

const statTone = (k: string, v: number): Tone => {
  if (['attackStopped', 'liveCardsProtected', 'takeoversStopped', 'lossPreventedVnd', 'legitApproved'].includes(k)) return v ? 'ok' : 'neutral';
  if (['liveCardsConfirmed', 'fraudApproved', 'fraudLossVnd', 'takeoversSucceeded', 'botOrdersPlaced', 'legitFriction', 'exposedCards'].includes(k))
    return v ? 'bad' : 'ok';
  if (k === 'shieldAlerts') return v ? 'info' : 'bad';
  return 'neutral';
};

function RunPanel({
  runId,
  liveSteps,
  canManage,
  onCashout,
}: {
  runId: string;
  liveSteps: Step[];
  canManage: boolean;
  onCashout: (fromRun: string) => void;
}) {
  const { t, locale } = useI18n();
  const r = t.console.lab.run;
  const tp = useTenantPath();
  const vnd = useVnd();
  const act = useAction();
  const [notice, setNotice] = useState<string | null>(null);
  const detail = usePoll<{ run: RunRow; steps: Step[] }>(tp(`/lab/runs/${runId}`), 2000);
  const run = detail.data?.run;
  const steps = useMemo(() => {
    const fetched = detail.data?.steps ?? [];
    const top = fetched[0]?.seq ?? 0;
    return [...liveSteps.filter((s) => s.seq > top), ...fetched].slice(0, 400);
  }, [detail.data, liveSteps]);

  if (!run) return <LoadState loading={detail.loading} error={detail.error} onRetry={detail.reload} />;
  const stats = run.stats ?? {};
  const layers = Object.entries(stats.byLayer ?? {})
    .map(([k, count]) => {
      const [outcome, layer] = k.split(':');
      const o = r.outcome[outcome as keyof typeof r.outcome] ?? outcome;
      return {
        // Issuer outcomes already name the layer ("Declined by issuer").
        key: layer === 'issuer' || layer === 'none' ? o : `${o} · ${r.layer[layer as keyof typeof r.layer] ?? layer}`,
        count,
      };
    })
    .sort((a, b) => b.count - a.count);
  const exposed = run.artifacts?.exposedCards?.length ?? 0;
  const devices = run.artifacts?.attackerDevices?.length ?? 0;

  return (
    <Panel
      title={`${r.title} ${run.id.slice(0, 6).toUpperCase()} · ${t.console.lab.scenarios.items[run.scenario].name}`}
      aside={
        <div className="flex items-center gap-2">
          <Pill tone={statusTone[run.status]}>{r.status[run.status]}</Pill>
          <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{fill(r.steps, { n: stats.steps ?? steps.length })}</span>
          {run.status === 'RUNNING' && (
            <Btn className="!min-h-[28px] !px-2.5" onClick={() => act.run('stop', () => api.post(tp(`/lab/runs/${run.id}/stop`)))}>
              <Stop size={12} weight="fill" aria-hidden="true" />
              {r.stop}
            </Btn>
          )}
        </div>
      }
    >
      <ErrorNote error={act.error ?? run.error} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {STAT_ORDER.filter((k) => stats[k] !== undefined).map((k) => (
          <Stat key={k} label={r.stats[k]} value={k.endsWith('Vnd') ? vnd(stats[k]) : stats[k].toLocaleString()} tone={statTone(k, stats[k])} />
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-5">
          <BarList title={r.outcomes} rows={layers} empty="—" />
          {(exposed > 0 || devices > 0 || run.scenario !== 'baseline') && run.status !== 'RUNNING' && (
            <div>
              <p className="mb-2 text-sm font-semibold text-[var(--ng-admin-text)]">{r.actions}</p>
              {notice && (
                <p role="status" className={`mb-2 text-xs ${toneText('ok')}`}>
                  {notice}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {exposed > 0 && canManage && (
                  <Btn
                    variant="danger"
                    busy={act.busy === 'cards'}
                    onClick={() =>
                      act.run('cards', async () => {
                        const res = await api.post<{ blocked: number }>(tp(`/lab/runs/${run.id}/block-cards`));
                        setNotice(fill(r.done, { n: res.blocked }));
                      })
                    }
                  >
                    <CreditCard size={14} aria-hidden="true" />
                    {fill(r.blockCards, { n: exposed })}
                  </Btn>
                )}
                {exposed > 0 && (
                  <Btn onClick={() => onCashout(run.id)}>
                    <Wallet size={14} aria-hidden="true" />
                    {r.cashout}
                  </Btn>
                )}
                {devices > 0 && canManage && (
                  <Btn
                    busy={act.busy === 'devices'}
                    onClick={() =>
                      act.run('devices', async () => {
                        const res = await api.post<{ blocked: number }>(tp(`/lab/runs/${run.id}/block-devices`));
                        setNotice(fill(r.done, { n: res.blocked }));
                      })
                    }
                  >
                    <Lightning size={14} aria-hidden="true" />
                    {r.blockDevices}
                  </Btn>
                )}
                {(stats.held ?? 0) > 0 && (
                  <Link to={ROUTES.adminAi} className="cf-admin-keycap inline-flex min-h-[34px] items-center px-3.5 text-xs font-semibold">
                    {r.review}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-[var(--ng-admin-text)]">{r.log}</p>
          <ol className="max-h-[420px] space-y-0.5 overflow-y-auto pr-1" aria-live="polite">
            {steps.map((s) => (
              <li key={s.seq} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-start gap-2 border-b border-[var(--ng-admin-border)] py-1.5 text-[11px]">
                <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">#{s.seq}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-[var(--ng-admin-text)]">{s.actor}</span>
                  <span className="block truncate font-mono-tabular text-[var(--ng-admin-text-secondary)]">
                    {s.action}
                    {s.at ? ` · ${new Date(s.at).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US')}` : ''}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-0.5">
                  <Pill tone={outcomeTone[s.outcome] ?? 'neutral'}>{r.outcome[s.outcome as keyof typeof r.outcome] ?? s.outcome}</Pill>
                  {s.layer !== 'issuer' && s.layer !== 'none' && (
                    <span className="text-[10px] text-[var(--ng-admin-text-muted)]">{r.layer[s.layer as keyof typeof r.layer] ?? s.layer}</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- page */

export default function AdminLabPage() {
  const { t, locale } = useI18n();
  const l = t.console.lab;
  const { mode, setMode } = useConsole();
  const tp = useTenantPath();
  const summary = usePoll<LabSummary>(mode === 'test' ? tp('/lab') : null, 4000);
  const [selected, setSelected] = useState<string | null>(null);
  const [liveSteps, setLiveSteps] = useState<Step[]>([]);
  const act = useAction();

  useDocumentMeta({ title: `${l.title} | NoosGuard Console`, description: l.subtitle, canonicalPath: ROUTES.adminLab });

  const reload = summary.reload;
  const lastReload = useRef(0);
  useLabStream(
    useCallback(
      (type: string, data: Record<string, unknown>) => {
        if (type === 'lab.step' && data.runId === selected) {
          setLiveSteps((prev) => [data as unknown as Step, ...prev].slice(0, 200));
        }
        if ((type === 'lab.progress' || type === 'lab.dataset') && Date.now() - lastReload.current > 1000) {
          lastReload.current = Date.now();
          void reload();
        }
      },
      [selected, reload],
    ),
  );

  const runs = summary.data?.runs ?? [];
  const current = selected ?? runs[0]?.id ?? null;
  useEffect(() => setLiveSteps([]), [current]);

  if (mode !== 'test') {
    return (
      <div className="space-y-6">
        <PageHeader title={l.title} subtitle={l.subtitle} />
        <Panel>
          <p className="text-sm text-[var(--ng-admin-text-secondary)]">{l.liveOnly}</p>
          <Btn variant="primary" className="mt-3" onClick={() => setMode('test')}>
            <Flask size={14} aria-hidden="true" />
            {l.switchToTest}
          </Btn>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={l.title} subtitle={l.subtitle} />
      {!summary.data && <LoadState loading={summary.loading} error={summary.error} onRetry={summary.reload} />}
      {summary.data && (
        <>
          <DatasetPanel lab={summary.data} reload={summary.reload} />
          <ScenarioGrid
            lab={summary.data}
            onStarted={(id) => {
              setSelected(id);
              void summary.reload();
            }}
          />
          <ErrorNote error={act.error} />
          {current ? (
            <RunPanel
              key={current}
              runId={current}
              liveSteps={liveSteps}
              canManage={summary.data.can.manage}
              onCashout={(fromRun) =>
                act.run('cashout', async () => {
                  const res = await api.post<{ id: string }>(tp('/lab/runs'), { scenario: 'cashout', params: { fromRun, devices: 1 } });
                  setSelected(res.id);
                  await summary.reload();
                })
              }
            />
          ) : (
            <Panel>
              <p className="text-sm text-[var(--ng-admin-text-muted)]">{l.run.none}</p>
            </Panel>
          )}
          {runs.length > 0 && (
            <Panel title={l.run.history}>
              <Table head={Object.values(l.run.columns)}>
                {runs.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelected(r.id)}
                    className={`cursor-pointer hover:bg-[var(--ng-admin-hover)] ${r.id === current ? 'bg-[var(--ng-admin-elevated)]' : ''}`}
                  >
                    <Td mono className="whitespace-nowrap">
                      <button type="button" className="hover:underline" onClick={() => setSelected(r.id)}>
                        {fmtTime(r.started_at, locale)}
                      </button>
                    </Td>
                    <Td className="text-[var(--ng-admin-text)]">{l.scenarios.items[r.scenario]?.name ?? r.scenario}</Td>
                    <Td>
                      <Pill tone={statusTone[r.status]}>{l.run.status[r.status]}</Pill>
                    </Td>
                    <Td mono>{r.stats.attempts ?? 0}</Td>
                    <Td mono>{(r.stats.attackStopped ?? 0) + (r.stats.takeoversStopped ?? 0)}</Td>
                    <Td className="max-w-[200px] truncate">{r.created_by}</Td>
                  </tr>
                ))}
              </Table>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
