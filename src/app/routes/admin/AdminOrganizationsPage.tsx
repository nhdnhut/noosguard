import { useState } from 'react';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, Field, fmtTime, PageHeader, Panel, Pill, Table, Td, useAction, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface DeviceRow {
  id: string;
  customer_ref: string;
  thumbprint: string;
  status: string;
  enrolled_at: string;
  last_signed_at: string | null;
}

export default function AdminOrganizationsPage() {
  const { t, locale } = useI18n();
  const c = t.console;
  const o = c.orgs;
  const { tenants, refreshTenants, can } = useConsole();
  const tp = useTenantPath();
  const devices = usePoll<{ devices: DeviceRow[] }>(tp('/devices'), 6000);
  const act = useAction();
  const [form, setForm] = useState({ slug: '', name: '', origins: '', webhookUrl: '' });

  useDocumentMeta({ title: `${o.title} | NoosGuard Console`, description: o.subtitle, canonicalPath: ROUTES.adminOrganizations });

  return (
    <div className="space-y-6">
      <PageHeader title={o.title} subtitle={o.subtitle} />
      <ErrorNote error={act.error} />
      <Panel title={o.title}>
        <Table head={Object.values(o.columns)}>
          {tenants.map((tn) => (
            <tr key={tn.id}>
              <Td>
                <span className="font-semibold text-[var(--ng-admin-text)]">{tn.name}</span>
                <span className="block font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">{tn.slug}</span>
              </Td>
              <Td>
                <Pill tone="info">{tn.status}</Pill>
              </Td>
              <Td mono>{tn.active_keys}</Td>
              <Td mono>{tn.active_devices}</Td>
              <Td mono>{tn.sessions_24h}</Td>
              <Td mono className="text-[11px]">{tn.allowed_origins.join(', ') || '—'}</Td>
              <Td mono className="max-w-[220px] break-all text-[11px]">{tn.webhook_url ?? '—'}</Td>
            </tr>
          ))}
        </Table>
      </Panel>

      {can('PLATFORM_ADMIN') && (
        <Panel title={o.createTitle}>
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void act.run('create', async () => {
                await api.post('/tenants', {
                  slug: form.slug.trim(),
                  name: form.name.trim(),
                  allowedOrigins: form.origins.split(',').map((s) => s.trim()).filter(Boolean),
                  webhookUrl: form.webhookUrl.trim() || null,
                });
                setForm({ slug: '', name: '', origins: '', webhookUrl: '' });
                await refreshTenants();
              });
            }}
          >
            <Field label={o.slug} value={form.slug} pattern="[a-z0-9-]{2,40}" onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            <Field label={o.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Field label={o.origins} value={form.origins} placeholder="https://shop.example.com" onChange={(e) => setForm({ ...form, origins: e.target.value })} />
            <Field label={o.webhookUrl} value={form.webhookUrl} type="url" onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })} />
            <div className="md:col-span-2">
              <Btn type="submit" variant="primary" busy={act.busy === 'create'} disabled={!form.slug || form.name.length < 2}>
                {o.create}
              </Btn>
            </div>
          </form>
        </Panel>
      )}

      <Panel title={o.devicesTitle}>
        <Table head={Object.values(o.deviceColumns)} empty={devices.data && devices.data.devices.length === 0 ? c.common.empty : false}>
          {(devices.data?.devices ?? []).map((d) => (
            <tr key={d.id}>
              <Td mono>{d.customer_ref}</Td>
              <Td mono className="max-w-[200px] truncate">{d.thumbprint}</Td>
              <Td>
                <Pill tone={d.status === 'ACTIVE' ? 'ok' : verdictTone(d.status)}>{d.status}</Pill>
              </Td>
              <Td mono>{fmtTime(d.enrolled_at, locale)}</Td>
              <Td mono>{d.last_signed_at ? fmtTime(d.last_signed_at, locale) : c.common.never}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
