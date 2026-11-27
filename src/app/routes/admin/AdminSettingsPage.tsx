import { useEffect, useState } from 'react';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { Btn, ErrorNote, Field, PageHeader, Panel, Pill, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

const DEFAULTS = { deviceDistinctCards: 4, deviceWindowSeconds: 600, binAttempts: 12, binWindowSeconds: 60 };
type PulseForm = typeof DEFAULTS;

export default function AdminSettingsPage() {
  const { t } = useI18n();
  const c = t.console;
  const s = c.settings;
  const { tenants, tenantId, refreshTenants, can } = useConsole();
  const tenant = tenants.find((x) => x.id === tenantId);
  const act = useAction();
  const [pulse, setPulse] = useState<PulseForm>(DEFAULTS);
  const [saved, setSaved] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: '', next: '' });

  useDocumentMeta({ title: `${s.title} | NoosGuard Console`, description: s.subtitle, canonicalPath: ROUTES.adminSettings });

  useEffect(() => {
    setPulse({ ...DEFAULTS, ...(tenant?.pulse_config ?? {}) });
  }, [tenant]);

  return (
    <div className="space-y-6">
      <PageHeader title={s.title} subtitle={s.subtitle} />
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
              disabled={!can('PLATFORM_ADMIN')}
              onChange={(e) => setPulse({ ...pulse, [k]: Number(e.target.value) })}
            />
          ))}
          {can('PLATFORM_ADMIN') && (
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
    </div>
  );
}
