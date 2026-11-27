import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle, Circle, CircleNotch, RocketLaunch } from '@phosphor-icons/react';
import { api, type TenantRow } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { SnippetTabs, type Platform } from '../../../console/snippets';
import { Btn, CopyValue, ErrorNote, Field, fill, PageHeader, Panel, Select, useAction } from '../../../console/ui';
import { usePoll } from '../../../console/usePoll';
import { useLiveStream } from '../../../console/useLiveStream';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

const STEPS = ['profile', 'site', 'keys', 'install', 'verify', 'protect'] as const;
type Step = (typeof STEPS)[number];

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

  useDocumentMeta({ title: `${o.steps.profile} | NoosGuard`, description: o.subtitle, canonicalPath: ROUTES.adminOnboarding });

  // Onboarding always happens in test mode.
  useEffect(() => {
    if (mode !== 'test') setMode('test');
  }, [mode, setMode]);

  const done = tenant?.onboarding ?? {};
  const firstOpen = STEPS.find((s) => !done[s]) ?? 'protect';
  const [step, setStep] = useState<Step>(firstOpen);
  useEffect(() => setStep(STEPS.find((s) => !(tenant?.onboarding ?? {})[s]) ?? 'protect'), [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const conn = usePoll<Connection>(tenantId && !creating ? tp('/connection') : null, 4000);
  const { events } = useLiveStream(20);
  const sawTraffic =
    conn.data?.checks.api.status === 'connected' ||
    conn.data?.checks.events.status === 'connected' ||
    conn.data?.checks.sdk.status === 'connected' ||
    events.some((e) => e.type === 'api.request' || e.type === 'sdk.beacon');

  const [profile, setProfile] = useState({ industry: '', country: 'VN', volume: '', plan: 'starter' });
  useEffect(() => {
    if (tenant)
      setProfile({
        industry: tenant.industry ?? '',
        country: tenant.country ?? 'VN',
        volume: tenant.monthly_volume ?? '',
        plan: tenant.plan ?? 'starter',
      });
  }, [tenant]);
  const [site, setSite] = useState({ name: '', domain: '', platform: 'custom' as Platform });
  const [secret, setSecret] = useState<string | null>(null);
  const [modules, setModules] = useState<TenantRow['modules']>({ noosid: true, pulse: true, shield: true, ai: true });
  useEffect(() => {
    if (tenant?.modules) setModules(tenant.modules);
  }, [tenant]);

  const mark = async (patch: Record<string, unknown>, s: Step) => {
    await api.patch(`/tenants/${tenantId}`, { ...patch, onboarding: { [s]: true } });
    await refreshTenants();
    const next = STEPS[STEPS.indexOf(s) + 1];
    if (next) setStep(next);
  };

  // Auto-complete "verify" the moment traffic is seen.
  useEffect(() => {
    if (step === 'verify' && sawTraffic && !done.verify && tenantId) void mark({}, 'verify');
  }, [step, sawTraffic]); // eslint-disable-line react-hooks/exhaustive-deps

  const platform: Platform = (conn.data?.sites[0]?.platform as Platform) ?? site.platform;
  const doneCount = useMemo(() => STEPS.filter((s) => done[s]).length, [done]);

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
            setStep('profile');
          }}
        />
      </div>
    );
  }
  if (!tenant) return null;

  const lastSeen = conn.data?.checks.api.lastSeen ?? conn.data?.checks.sdk.lastSeen;

  return (
    <div className="space-y-6">
      <PageHeader
        title={fill(o.title, { name: tenant.name })}
        subtitle={o.subtitle}
        aside={<span className="font-mono-tabular text-xs text-[var(--ng-admin-text-muted)]">{fill(o.progress, { done: doneCount, total: STEPS.length })}</span>}
      />
      <ErrorNote error={act.error} />
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ol className="cf-admin-panel h-fit space-y-1 rounded-xl p-2">
          {STEPS.map((s, i) => {
            const isDone = Boolean(done[s]);
            const active = s === step;
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setStep(s)}
                  aria-current={active ? 'step' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium ${
                    active ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle size={18} weight="fill" className="shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Circle size={18} className="shrink-0 text-[var(--ng-admin-text-muted)]" aria-hidden="true" />
                  )}
                  <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{i + 1}</span>
                  {o.steps[s]}
                </button>
              </li>
            );
          })}
        </ol>

        <Panel title={o.steps[step]}>
          <p className="mb-4 max-w-2xl text-sm text-[var(--ng-admin-text-secondary)]">{o.stepHelp[step]}</p>

          {step === 'profile' && (
            <form
              className="grid max-w-2xl gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('profile', () =>
                  mark({ industry: profile.industry || null, country: profile.country, monthlyVolume: profile.volume || null, plan: profile.plan }, 'profile'),
                );
              }}
            >
              <Field label={o.industry} value={profile.industry} onChange={(e) => setProfile({ ...profile, industry: e.target.value })} />
              <Select
                label={o.country}
                value={profile.country}
                onChange={(v) => setProfile({ ...profile, country: v })}
                options={[
                  { value: 'VN', label: 'Việt Nam' },
                  { value: 'SG', label: 'Singapore' },
                  { value: 'TH', label: 'Thailand' },
                  { value: 'ID', label: 'Indonesia' },
                  { value: 'US', label: 'United States' },
                ]}
              />
              <Select
                label={o.volume}
                value={profile.volume}
                onChange={(v) => setProfile({ ...profile, volume: v })}
                options={[{ value: '', label: '—' }, ...o.volumes.map((v) => ({ value: v, label: v }))]}
              />
              <Select
                label={o.plan}
                value={profile.plan}
                onChange={(v) => setProfile({ ...profile, plan: v })}
                options={(['starter', 'business', 'enterprise'] as const).map((p) => ({ value: p, label: o.plans[p] }))}
              />
              <div className="sm:col-span-2">
                <Btn type="submit" variant="primary" busy={act.busy === 'profile'}>
                  {o.next}
                </Btn>
              </div>
            </form>
          )}

          {step === 'site' && (
            <div className="max-w-2xl space-y-4">
              {(conn.data?.sites ?? []).length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {conn.data!.sites.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 rounded-lg border border-[var(--ng-admin-border)] px-3 py-2">
                      <CheckCircle size={15} weight="fill" className="text-emerald-600" aria-hidden="true" />
                      <span className="font-semibold">{s.name}</span>
                      <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{s.domain}</span>
                      <span className="ml-auto text-[var(--ng-admin-text-muted)]">{o.platforms[s.platform] ?? s.platform}</span>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="grid gap-3 sm:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act.run('site', async () => {
                    await api.post(`/tenants/${tenantId}/sites`, site);
                    setSite({ name: '', domain: '', platform: site.platform });
                    await conn.reload();
                    await refreshTenants();
                    setStep('keys');
                  });
                }}
              >
                <Field label={o.siteName} value={site.name} onChange={(e) => setSite({ ...site, name: e.target.value })} />
                <Field label={o.domain} value={site.domain} placeholder="shop.example.vn" onChange={(e) => setSite({ ...site, domain: e.target.value })} />
                <Select
                  label={o.platform}
                  value={site.platform}
                  onChange={(v) => setSite({ ...site, platform: v as Platform })}
                  options={(Object.keys(o.platforms) as Platform[]).map((p) => ({ value: p, label: o.platforms[p] }))}
                />
                <div className="sm:col-span-3">
                  <Btn type="submit" variant="primary" busy={act.busy === 'site'} disabled={site.name.trim().length < 2 || site.domain.trim().length < 3}>
                    {o.addSite}
                  </Btn>
                </div>
              </form>
            </div>
          )}

          {step === 'keys' && (
            <div className="max-w-2xl space-y-4 text-xs">
              <div>
                <p className="mb-1 font-semibold">{o.publishableTest}</p>
                <CopyValue value={tenant.publishable_key} />
              </div>
              {secret ? (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 [[data-admin-theme=dark]_&]:border-amber-400/40 [[data-admin-theme=dark]_&]:bg-amber-500/10 [[data-admin-theme=dark]_&]:text-amber-100">
                  <p className="mb-2 font-semibold">{o.secretShownOnce}</p>
                  <CopyValue value={secret} />
                </div>
              ) : (
                <Btn
                  variant="primary"
                  busy={act.busy === 'key'}
                  onClick={() =>
                    act.run('key', async () => {
                      const res = await api.post<{ key: string }>(`/tenants/${tenantId}/keys`, { label: 'Server · test', livemode: false });
                      setSecret(res.key);
                      await refreshTenants();
                    })
                  }
                >
                  {o.createTestKey}
                </Btn>
              )}
              {(secret || done.keys) && (
                <Btn onClick={() => setStep('install')}>{o.next}</Btn>
              )}
            </div>
          )}

          {step === 'install' && (
            <div className="max-w-3xl space-y-4">
              <SnippetTabs publishable={tenant.publishable_key} secret={secret} platform={platform} />
              <Btn variant="primary" busy={act.busy === 'install'} onClick={() => act.run('install', () => mark({}, 'install'))}>
                {o.markDone}
              </Btn>
            </div>
          )}

          {step === 'verify' && (
            <div className="max-w-2xl space-y-4">
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
                  sawTraffic
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 [[data-admin-theme=dark]_&]:border-emerald-400/40 [[data-admin-theme=dark]_&]:bg-emerald-500/10 [[data-admin-theme=dark]_&]:text-emerald-200'
                    : 'border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text-secondary)]'
                }`}
              >
                {sawTraffic ? (
                  <CheckCircle size={22} weight="fill" aria-hidden="true" />
                ) : (
                  <CircleNotch size={22} className="animate-spin" aria-hidden="true" />
                )}
                {sawTraffic
                  ? fill(o.received, { when: lastSeen ? new Date(lastSeen).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US') : '' })
                  : o.waiting}
              </div>
              <SnippetTabs publishable={tenant.publishable_key} secret={secret} platform={platform} />
              {!sawTraffic && (
                <Btn onClick={() => setStep('protect')}>{o.skip}</Btn>
              )}
            </div>
          )}

          {step === 'protect' && (
            <div className="max-w-2xl space-y-4">
              <ul className="space-y-2">
                {(Object.keys(modules) as Array<keyof TenantRow['modules']>).map((k) => (
                  <li key={k}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--ng-admin-border)] px-3 py-2.5 text-sm">
                      <span>{t.console.business.modules[k]}</span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[var(--ng-accent)]"
                        checked={modules[k]}
                        onChange={(e) => setModules({ ...modules, [k]: e.target.checked })}
                      />
                    </label>
                  </li>
                ))}
              </ul>
              <Btn
                variant="primary"
                busy={act.busy === 'protect'}
                onClick={() =>
                  act.run('protect', async () => {
                    await api.patch(`/tenants/${tenantId}`, { modules, status: 'SANDBOX', onboarding: { protect: true } });
                    await refreshTenants();
                    navigate(ROUTES.admin);
                  })
                }
              >
                <RocketLaunch size={15} aria-hidden="true" />
                {o.finish}
              </Btn>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
