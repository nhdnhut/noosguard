import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle, Circle, CircleNotch } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { SnippetTabs, type Platform } from '../../../console/snippets';
import { Btn, CopyValue, ErrorNote, Field, fill, PageHeader, Panel, Pill, Select, useAction, Callout, toneText, calloutOk } from '../../../console/ui';
import { usePoll } from '../../../console/usePoll';
import { useLiveStream } from '../../../console/useLiveStream';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Three steps for a small seller: say where you sell, connect (or skip), and
   watch a real test checkout get protected. Every step can be revisited. */
const STEPS = ['shop', 'connect', 'try'] as const;
type Step = (typeof STEPS)[number];
const TRY_KINDS = ['legit', 'stolen_card', 'takeover', 'bot'] as const;
type TryKind = (typeof TRY_KINDS)[number];

interface LabStep {
  seq: number;
  actor: string;
  action: string;
  outcome: string;
  layer: string;
  detail: { orderRef?: string; sessionId?: string; amount?: number; reasons?: string[]; code?: string };
}

interface Connection {
  checks: { api: { status: string; lastSeen: string | null }; sdk: { status: string; lastSeen: string | null }; events: { status: string } };
  sites: Array<{ id: string; name: string; domain: string; platform: Platform }>;
}

function NewBusinessForm({ onCreated }: { onCreated: (id: string) => void }) {
  const { t } = useI18n();
  const s = t.console.signup;
  const act = useAction();
  const [form, setForm] = useState({ name: '', website: '', industry: '' });
  return (
    <Panel title={t.console.nav.addBusiness}>
      <form
        className="grid gap-3 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          void act.run('create', async () => {
            const res = await api.post<{ id: string }>('/tenants', {
              name: form.name.trim(),
              website: form.website.trim() || undefined,
              industry: form.industry.trim() || undefined,
            });
            onCreated(res.id);
          });
        }}
      >
        <Field label={s.company} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field label={s.website} value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
        <Field label={s.industry} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
        <div className="sm:col-span-3">
          <ErrorNote error={act.error} />
          <Btn type="submit" variant="primary" busy={act.busy === 'create'} disabled={form.name.trim().length < 2}>
            {t.console.onboarding.next}
          </Btn>
        </div>
      </form>
    </Panel>
  );
}

export default function AdminOnboardingPage() {
  const { t, locale } = useI18n();
  const o = t.console.onboarding;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { tenant, tenantId, setTenantId, refreshTenants, setMode, mode } = useConsole();
  const tp = useTenantPath();
  const act = useAction();
  const creating = params.get('new') === '1';

  useDocumentMeta({ title: `${o.steps.shop} | NoosGuard`, description: o.subtitle, canonicalPath: ROUTES.adminOnboarding });

  // Onboarding always happens in test mode.
  useEffect(() => {
    if (mode !== 'test') setMode('test');
  }, [mode, setMode]);

  const done = tenant?.onboarding ?? {};
  const [step, setStep] = useState<Step>(STEPS.find((x) => !done[x]) ?? 'try');
  useEffect(() => setStep(STEPS.find((x) => !(tenant?.onboarding ?? {})[x]) ?? 'try'), [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const conn = usePoll<Connection>(tenantId && !creating ? tp('/connection') : null, 4000);
  const { events } = useLiveStream(20);
  const sawTraffic =
    conn.data?.checks.api.status === 'connected' ||
    conn.data?.checks.events.status === 'connected' ||
    conn.data?.checks.sdk.status === 'connected' ||
    events.some((e) => e.type === 'api.request' || e.type === 'sdk.beacon');

  const [site, setSite] = useState({ name: '', domain: '', platform: 'custom' as Platform });
  const [secret, setSecret] = useState<string | null>(null);

  const mark = async (patch: Record<string, unknown>, st: Step) => {
    await api.patch(`/tenants/${tenantId}`, { ...patch, onboarding: { [st]: true } });
    await refreshTenants();
    const next = STEPS[STEPS.indexOf(st) + 1];
    if (next) setStep(next);
  };

  /* ---- "Try it now": a real checkout through the public API (Test mode) */
  const [runId, setRunId] = useState<string | null>(null);
  const [kind, setKind] = useState<TryKind | null>(null);
  const run = usePoll<{ run: { status: string; error: string | null }; steps: LabStep[] }>(runId ? tp(`/lab/runs/${runId}`) : null, 900);
  const runDone = run.data && run.data.run.status !== 'RUNNING';
  useEffect(() => {
    if (runDone && !done.try && tenantId) {
      void api.patch(`/tenants/${tenantId}`, { status: 'SANDBOX', onboarding: { try: true } }).then(refreshTenants);
    }
  }, [runDone]); // eslint-disable-line react-hooks/exhaustive-deps
  const startTry = (k: TryKind) =>
    act.run(`try-${k}`, async () => {
      setKind(k);
      setRunId(null);
      const res = await api.post<{ id: string }>(tp('/lab/try'), { kind: k });
      setRunId(res.id);
    });

  const platform: Platform = (conn.data?.sites[0]?.platform as Platform) ?? site.platform;
  const doneCount = useMemo(() => STEPS.filter((x) => done[x]).length, [done]);

  if (creating) {
    return (
      <div className="space-y-6">
        <PageHeader title={t.console.nav.addBusiness} subtitle={o.subtitle} />
        <NewBusinessForm
          onCreated={async (id) => {
            await refreshTenants();
            setTenantId(id);
            params.delete('new');
            setParams(params, { replace: true });
            setStep('shop');
          }}
        />
      </div>
    );
  }
  if (!tenant) return null;

  const lastSeen = conn.data?.checks.api.lastSeen ?? conn.data?.checks.sdk.lastSeen;
  const steps = [...(run.data?.steps ?? [])].reverse();
  const outcomeTone = (x: string) => (x === 'approved' ? 'ok' : x === 'held' ? 'warn' : x === 'declined' ? 'neutral' : 'bad');

  return (
    <div className="space-y-6">
      <PageHeader
        title={fill(o.title, { name: tenant.name })}
        subtitle={o.subtitle}
        aside={<span className="font-mono-tabular text-xs text-[var(--ng-admin-text-muted)]">{fill(o.progress, { done: doneCount, total: STEPS.length })}</span>}
      />
      <ErrorNote error={act.error} />
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <ol className="cf-admin-panel h-fit space-y-1 rounded-xl p-2">
          {STEPS.map((x, i) => {
            const isDone = Boolean(done[x]);
            const active = x === step;
            return (
              <li key={x}>
                <button
                  type="button"
                  onClick={() => setStep(x)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium ${
                    active ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle size={18} weight="fill" className={`shrink-0 ${toneText('ok')}`} aria-hidden="true" />
                  ) : (
                    <Circle size={18} className="shrink-0 text-[var(--ng-admin-text-muted)]" aria-hidden="true" />
                  )}
                  <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{i + 1}</span>
                  {o.steps[x]}
                </button>
              </li>
            );
          })}
        </ol>

        <Panel title={o.steps[step]}>
          <p className="mb-4 max-w-2xl text-sm text-[var(--ng-admin-text-secondary)]">{o.stepHelp[step]}</p>

          {step === 'shop' && (
            <div className="max-w-2xl space-y-4">
              {(conn.data?.sites ?? []).length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {conn.data!.sites.map((x) => (
                    <li key={x.id} className="flex items-center gap-2 rounded-lg border border-[var(--ng-admin-border)] px-3 py-2">
                      <CheckCircle size={15} weight="fill" className={toneText('ok')} aria-hidden="true" />
                      <span className="font-semibold">{x.name}</span>
                      <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{x.domain}</span>
                      <span className="ml-auto text-[var(--ng-admin-text-muted)]">{o.platforms[x.platform] ?? x.platform}</span>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="grid gap-3 sm:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act.run('site', async () => {
                    await api.post(`/tenants/${tenantId}/sites`, { ...site, name: site.name.trim() || site.domain.trim() });
                    setSite({ name: '', domain: '', platform: site.platform });
                    await conn.reload();
                    await mark({}, 'shop');
                  });
                }}
              >
                <Field label={o.domain} value={site.domain} placeholder="shop.example.vn" onChange={(e) => setSite({ ...site, domain: e.target.value })} />
                <Field label={o.siteName} value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} />
                <Select
                  label={o.platform}
                  value={site.platform}
                  onChange={(v) => setSite({ ...site, platform: v as Platform })}
                  options={(Object.keys(o.platforms) as Platform[]).map((x) => ({ value: x, label: o.platforms[x] }))}
                />
                <div className="flex flex-wrap gap-2 sm:col-span-3">
                  <Btn type="submit" variant="primary" busy={act.busy === 'site'} disabled={site.domain.trim().length < 3}>
                    {o.addSite}
                  </Btn>
                  <Btn busy={act.busy === 'noSite'} onClick={() => void act.run('noSite', () => mark({}, 'shop'))}>
                    {o.noSite}
                  </Btn>
                </div>
              </form>
            </div>
          )}

          {step === 'connect' && (
            <div className="max-w-3xl space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 font-semibold">{o.publishableTest}</p>
                  <CopyValue value={tenant.publishable_key} />
                </div>
                <div>
                  <p className="mb-1 font-semibold">{o.secretTest}</p>
                  {secret ? (
                    <Callout tone="warn" title={o.secretShownOnce}>
                      <CopyValue value={secret} />
                    </Callout>
                  ) : (
                    <Btn
                      variant="primary"
                      busy={act.busy === 'key'}
                      onClick={() =>
                        act.run('key', async () => {
                          const res = await api.post<{ key: string }>(`/tenants/${tenantId}/keys`, { label: 'Server · test', livemode: false });
                          setSecret(res.key);
                        })
                      }
                    >
                      {o.createTestKey}
                    </Btn>
                  )}
                </div>
              </div>
              <SnippetTabs publishable={tenant.publishable_key} secret={secret} platform={platform} />
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${
                  sawTraffic ? calloutOk : 'border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text-secondary)]'
                }`}
              >
                {sawTraffic ? <CheckCircle size={20} weight="fill" aria-hidden="true" /> : <CircleNotch size={20} className="animate-spin" aria-hidden="true" />}
                {sawTraffic
                  ? fill(o.received, { when: lastSeen ? new Date(lastSeen).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US') : '' })
                  : o.waiting}
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn variant="primary" busy={act.busy === 'connect'} onClick={() => void act.run('connect', () => mark({}, 'connect'))}>
                  {sawTraffic ? o.next : o.connectLater}
                </Btn>
              </div>
            </div>
          )}

          {step === 'try' && (
            <div className="space-y-5">
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {TRY_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={Boolean(act.busy) || (Boolean(runId) && !runDone)}
                    onClick={() => void startTry(k)}
                    className={`rounded-xl border p-3 text-left transition-colors disabled:cursor-wait disabled:opacity-60 ${
                      kind === k ? 'border-[var(--ng-accent)] bg-[var(--ng-accent)]/10' : 'border-[var(--ng-admin-border)] hover:bg-[var(--ng-admin-hover)]'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-[var(--ng-admin-text)]">{o.tries[k].title}</span>
                    <span className="mt-1 block text-[11px] leading-snug text-[var(--ng-admin-text-muted)]">{o.tries[k].hint}</span>
                  </button>
                ))}
              </div>
              {act.busy?.startsWith('try-') && (
                <p role="status" className="flex items-center gap-2 text-xs text-[var(--ng-admin-text-muted)]">
                  <CircleNotch size={15} className="animate-spin" aria-hidden="true" /> {o.preparing}
                </p>
              )}
              {runId && (
                <div className="space-y-2" aria-live="polite">
                  {steps.length === 0 && !runDone && (
                    <p className="flex items-center gap-2 text-xs text-[var(--ng-admin-text-muted)]">
                      <CircleNotch size={15} className="animate-spin" aria-hidden="true" /> {o.running}
                    </p>
                  )}
                  <ol className="space-y-1.5">
                    {steps.map((x) => (
                      <li key={x.seq} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--ng-admin-border)] px-3 py-2 text-xs">
                        <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">#{x.seq}</span>
                        <span className="font-semibold text-[var(--ng-admin-text)]">{x.actor}</span>
                        <span className="text-[var(--ng-admin-text-secondary)]">{x.action}</span>
                        <Pill tone={outcomeTone(x.outcome)}>{o.outcomes[x.outcome as 'held'] ?? x.outcome}</Pill>
                        <span className="text-[var(--ng-admin-text-muted)]">{o.layers[x.layer as 'pulse'] ?? x.layer}</span>
                        {x.detail.reasons && x.detail.reasons.length > 0 && (
                          <span className="w-full truncate font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{x.detail.reasons.join(' · ')}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                  {run.data?.run.error && <ErrorNote error={run.data.run.error} />}
                  {runDone && (
                    <Callout tone="ok" live>
                      <span>{o.tryDone}</span>{' '}
                      <button type="button" onClick={() => navigate(ROUTES.adminAi)} className="font-semibold underline">{o.openReview}</button>
                      {' · '}
                      <button type="button" onClick={() => navigate(ROUTES.admin)} className="font-semibold underline">{o.openOverview}</button>
                    </Callout>
                  )}
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
