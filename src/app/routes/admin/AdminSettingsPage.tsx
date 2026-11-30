import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AiTab, ConnectorsTab, ListsTab, NotificationsTab, ProtectionTab } from './SettingsTabs';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, Field, PageHeader, Panel, Pill, useAction, toneText } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

const DEFAULTS = { deviceDistinctCards: 4, deviceWindowSeconds: 600, binAttempts: 12, binWindowSeconds: 60 };
type PulseForm = typeof DEFAULTS;

export default function AdminSettingsPage() {
  const { t } = useI18n();
  const c = t.console;
  const s = c.settings;
  const { tenants, tenantId, refreshTenants, allowed } = useConsole();
  const tenant = tenants.find((x) => x.id === tenantId);
  const act = useAction();
  const [pulse, setPulse] = useState<PulseForm>(DEFAULTS);
  const [saved, setSaved] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: '', next: '' });

  useDocumentMeta({ title: `${s.title} | NoosGuard Console`, description: s.subtitle, canonicalPath: ROUTES.adminSettings });

  const [params, setParams] = useSearchParams();
  const TABS = ['general', 'protection', 'lists', 'notifications', 'connectors', 'ai'] as const;
  const tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as (typeof TABS)[number]) : 'general';

  useEffect(() => {
    setPulse({ ...DEFAULTS, ...(tenant?.pulse_config ?? {}) });
  }, [tenant]);

  const tabBar = (
    <div role="tablist" aria-label={s.title} className="flex flex-wrap border-b border-[var(--ng-admin-text)]">
      {TABS.map((k) => (
        <button
          key={k}
          role="tab"
          type="button"
          aria-selected={tab === k}
          onClick={() => setParams(k === 'general' ? {} : { tab: k }, { replace: true })}
          className={`-mb-px border-b-2 px-3.5 py-2 text-xs font-semibold ${tab === k ? 'border-[var(--ng-accent)] text-[var(--ng-admin-text)]' : 'border-transparent text-[var(--ng-admin-text-muted)] hover:text-[var(--ng-admin-text)]'}`}
        >
          {c.prefs.tabs[k]}
        </button>
      ))}
    </div>
  );

  if (tab !== 'general') {
    return (
      <div className="space-y-6">
        <PageHeader title={s.title} subtitle={s.subtitle} />
        {tabBar}
        {tab === 'protection' && <ProtectionTab />}
        {tab === 'lists' && <ListsTab />}
        {tab === 'notifications' && <NotificationsTab />}
        {tab === 'connectors' && <ConnectorsTab />}
        {tab === 'ai' && <AiTab />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={s.title} subtitle={s.subtitle} />
      {tabBar}
      <ErrorNote error={act.error} />
      {saved && <Pill tone="ok">{saved}</Pill>}

      <Panel title={`${s.pulseTitle} · ${tenant?.name ?? ''}`}>
        <form
          className="grid gap-3 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void act.run('pulse', async () => {
              await api.patch(`/tenants/${tenantId}`, { pulseConfig: pulse });
              await refreshTenants();
              setSaved(c.common.saved);
            });
          }}
        >
          {(Object.keys(DEFAULTS) as Array<keyof PulseForm>).map((k) => (
            <Field
              key={k}
              label={s.pulseFields[k]}
              type="number"
              min={1}
              value={pulse[k]}
              disabled={!allowed('manage')}
              onChange={(e) => setPulse({ ...pulse, [k]: Number(e.target.value) })}
            />
          ))}
          {allowed('manage') && (
            <div className="md:col-span-2">
              <Btn type="submit" variant="primary" busy={act.busy === 'pulse'}>
                {act.busy === 'pulse' ? c.common.saving : c.common.save}
              </Btn>
            </div>
          )}
        </form>
      </Panel>

      <Panel title={s.passwordTitle}>
        <form
          className="grid max-w-xl gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void act.run('pw', async () => {
              await api.post('/auth/password', pw);
              setPw({ current: '', next: '' });
              setSaved(s.changed);
            });
          }}
        >
          <Field label={s.current} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <Field label={s.next} type="password" autoComplete="new-password" minLength={12} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <div>
            <Btn type="submit" busy={act.busy === 'pw'} disabled={pw.next.length < 12 || !pw.current}>
              {s.change}
            </Btn>
          </div>
        </form>
      </Panel>
      <RetentionPanel />
    </div>
  );
}

/** Per-business data retention (enforced hourly by the retention job). */
export function RetentionPanel() {
  const { t } = useI18n();
  const o = t.console.ops;
  const tp = useTenantPath();
  const { data, reload } = usePoll<{ test: number; live: number; limits: { min: number; max: number }; canEdit: boolean }>(tp('/retention'), 0);
  const act = useAction();
  const [form, setForm] = useState<{ test: string; live: string } | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (data) setForm({ test: String(data.test), live: String(data.live) });
  }, [data]);
  if (!data || !form) return null;
  return (
    <Panel title={o.retentionTitle}>
      <p className="mb-3 max-w-3xl text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{o.retentionBody}</p>
      <ErrorNote error={act.error} />
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSaved(false);
          void act.run('retention', async () => {
            await api.post(tp('/retention'), { test: Number(form.test), live: Number(form.live) });
            await reload();
            setSaved(true);
          });
        }}
      >
        <div className="w-40">
          <Field label={o.retentionTest} type="number" min={data.limits.min} max={data.limits.max} value={form.test} disabled={!data.canEdit} onChange={(e) => setForm({ ...form, test: e.target.value })} />
        </div>
        <div className="w-40">
          <Field label={o.retentionLive} type="number" min={data.limits.min} max={data.limits.max} value={form.live} disabled={!data.canEdit} onChange={(e) => setForm({ ...form, live: e.target.value })} />
        </div>
        {data.canEdit && (
          <Btn type="submit" variant="primary" busy={act.busy === 'retention'}>
            {o.retentionSave}
          </Btn>
        )}
        {saved && <span role="status" className={`text-xs ${toneText('ok')}`}>{o.retentionSaved}</span>}
      </form>
    </Panel>
  );
}
