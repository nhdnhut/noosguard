import { useState } from 'react';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, CopyValue, ErrorNote, Field, fmtTime, PageHeader, Panel, Pill, Table, Td, useAction, verdictTone, fill } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface KeyRow {
  id: string;
  label: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  expires_at?: string | null;
}
interface Delivery {
  id: string;
  event: string;
  status: 'PENDING' | 'RETRYING' | 'DELIVERED' | 'FAILED';
  attempts: number;
  last_status_code: number | null;
  last_error: string | null;
  created_at: string;
}

export default function AdminIntegrationsPage() {
  const { t, locale } = useI18n();
  const c = t.console;
  const g = c.integrations;
  const { tenants, tenantId, allowed, refreshTenants } = useConsole();
  const tp = useTenantPath();
  const tenant = tenants.find((x) => x.id === tenantId);
  const keys = usePoll<{ keys: KeyRow[] }>(tenantId ? `/tenants/${tenantId}/keys` : null, 0);
  const deliveries = usePoll<{ deliveries: Delivery[] }>(tp('/webhooks'), 5000);
  const act = useAction();
  const [label, setLabel] = useState('');
  const [hook, setHook] = useState<string | null>(null);
  const [origins, setOrigins] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<{ kind: 'key' | 'secret'; value: string } | null>(null);

  useDocumentMeta({ title: `${g.title} | NoosGuard Console`, description: g.subtitle, canonicalPath: ROUTES.adminIntegrations });

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const snippet = tenant
    ? `<script src="${origin}/sdk/noosid.js" async></script>\n<script src="${origin}/sdk/shield.js" data-pk="${tenant.publishable_key}" async></script>`
    : '';

  return (
    <div className="space-y-6">
      <PageHeader title={g.title} subtitle={g.subtitle} />
      <ErrorNote error={act.error} />
      {revealed && (
        <div role="status" className="cf-admin-panel space-y-2 rounded-xl border-amber-300 p-4 text-xs">
          <p className="font-semibold text-amber-800 [[data-admin-theme=dark]_&]:text-amber-200">{g.shownOnce}</p>
          <CopyValue value={revealed.value} />
        </div>
      )}

      <Panel
        title={g.keysTitle}
        aside={
          allowed('manage') && tenantId ? (
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('key', async () => {
                  const res = await api.post<{ key: string }>(`/tenants/${tenantId}/keys`, { label });
                  setRevealed({ kind: 'key', value: res.key });
                  setLabel('');
                  await keys.reload();
                });
              }}
            >
              <Field label={g.newKeyLabel} value={label} minLength={2} onChange={(e) => setLabel(e.target.value)} />
              <Btn type="submit" variant="primary" busy={act.busy === 'key'} disabled={label.trim().length < 2}>
                {g.createKey}
              </Btn>
            </form>
          ) : undefined
        }
      >
        <Table head={[...Object.values(g.keyColumns), c.common.actions]}>
          {(keys.data?.keys ?? []).map((k) => (
            <tr key={k.id}>
              <Td>{k.label}</Td>
              <Td mono>{k.prefix}…</Td>
              <Td mono>{fmtTime(k.created_at, locale)}</Td>
              <Td mono>{k.last_used_at ? fmtTime(k.last_used_at, locale) : c.common.never}</Td>
              <Td>
                {k.revoked_at || (k.expires_at && new Date(k.expires_at).getTime() < Date.now()) ? (
                  <Pill tone="bad">{g.revoked}</Pill>
                ) : k.expires_at ? (
                  <Pill tone="warn">{fill(g.expires, { when: fmtTime(k.expires_at, locale) })}</Pill>
                ) : (
                  <Pill tone="ok">{g.active}</Pill>
                )}
              </Td>
              <Td>
                {!k.revoked_at && !k.expires_at && allowed('manage') ? (
                  <span className="flex flex-wrap gap-1.5">
                  <Btn
                    title={g.rollHint}
                    busy={act.busy === `roll-${k.id}`}
                    onClick={() => act.run(`roll-${k.id}`, async () => {
                      const res = await api.post<{ key: string }>(`/tenants/${tenantId}/keys/${k.id}/roll`, { graceHours: 24 });
                      setRevealed({ kind: 'key', value: res.key });
                      await keys.reload();
                    })}
                  >
                    {g.roll}
                  </Btn>
                  <Btn
                    variant="danger"
                    busy={act.busy === `rv-${k.id}`}
                    onClick={() => act.run(`rv-${k.id}`, async () => {
                      await api.post(`/tenants/${tenantId}/keys/${k.id}/revoke`);
                      await keys.reload();
                    })}
                  >
                    {g.revoke}
                  </Btn>
                  </span>
                ) : (
                  '—'
                )}
              </Td>
            </tr>
          ))}
        </Table>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={g.webhookTitle}>
          {allowed('manage') && tenantId ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('hook', async () => {
                  await api.patch(`/tenants/${tenantId}`, { webhookUrl: (hook ?? tenant?.webhook_url ?? '').trim() || null });
                  await refreshTenants();
                  setHook(null);
                  setSaved('hook');
                });
              }}
            >
              <Field label={g.webhookUrl} type="url" placeholder="https://shop.example.vn/api/noosguard/webhook" value={hook ?? tenant?.webhook_url ?? ''} onChange={(e) => setHook(e.target.value)} hint={g.webhookUrlHint} />
              <div className="flex items-center gap-2">
                <Btn type="submit" variant="primary" busy={act.busy === 'hook'}>{g.save}</Btn>
                {saved === 'hook' && <span className="text-xs text-[var(--ng-allow)]">{g.saved}</span>}
              </div>
            </form>
          ) : (
            <p className="break-all font-mono-tabular text-xs text-[var(--ng-admin-text)]">{tenant?.webhook_url ?? '—'}</p>
          )}
          {allowed('manage') && tenantId && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn
                busy={act.busy === 'ping'}
                onClick={() => act.run('ping', async () => {
                  await api.post(`/tenants/${tenantId}/webhook-test`);
                  await deliveries.reload();
                })}
              >
                {g.testWebhook}
              </Btn>
              <Btn
                variant="danger"
                busy={act.busy === 'rot'}
                title={g.rotateHint}
                onClick={() => act.run('rot', async () => {
                  const res = await api.post<{ secret: string }>(`/tenants/${tenantId}/webhook-secret`, { graceHours: 24 });
                  setRevealed({ kind: 'secret', value: res.secret });
                })}
              >
                {g.rotateSecret}
              </Btn>
            </div>
          )}
          {allowed('manage') && <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">{g.rotateHint}</p>}
        </Panel>
        <Panel title={g.originsTitle}>
          <p className="mb-2 text-xs text-[var(--ng-admin-text-muted)]">{g.originsBody}</p>
          {allowed('manage') && tenantId ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('origins', async () => {
                  const list = (origins ?? (tenant?.allowed_origins ?? []).join('\n'))
                    .split(/[\s,]+/)
                    .map((x) => x.trim().replace(/\/$/, ''))
                    .filter(Boolean);
                  await api.patch(`/tenants/${tenantId}`, { allowedOrigins: list });
                  await refreshTenants();
                  setOrigins(null);
                  setSaved('origins');
                });
              }}
            >
              <textarea
                aria-label={g.originsTitle}
                rows={3}
                className="w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] p-2 font-mono-tabular text-xs text-[var(--ng-admin-text)]"
                placeholder="https://shop.example.vn"
                value={origins ?? (tenant?.allowed_origins ?? []).join('\n')}
                onChange={(e) => setOrigins(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <Btn type="submit" variant="primary" busy={act.busy === 'origins'}>{g.save}</Btn>
                {saved === 'origins' && <span className="text-xs text-[var(--ng-allow)]">{g.saved}</span>}
              </div>
            </form>
          ) : (
            <p className="font-mono-tabular text-xs">{(tenant?.allowed_origins ?? []).join(', ') || '—'}</p>
          )}
        </Panel>
        <Panel title={g.sdkTitle}>
          <p className="mb-2 text-xs text-[var(--ng-admin-text-muted)]">{g.sdkBody}</p>
          <pre className="overflow-x-auto rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] p-3 font-mono-tabular text-[11px] text-[var(--ng-admin-text)]">
            {snippet}
          </pre>
          {tenant && (
            <div className="mt-3 text-xs">
              <span className="mr-2 text-[var(--ng-admin-text-muted)]">{g.publishableKey}</span>
              <CopyValue value={tenant.publishable_key} />
            </div>
          )}
        </Panel>
      </div>

      <Panel title={g.deliveriesTitle}>
        <Table head={Object.values(g.deliveryColumns)} empty={deliveries.data && deliveries.data.deliveries.length === 0 ? c.common.empty : false}>
          {(deliveries.data?.deliveries ?? []).map((d) => (
            <tr key={d.id}>
              <Td mono>{d.event}</Td>
              <Td>
                <Pill tone={verdictTone(d.status)}>{c.deliveryStatus[d.status]}</Pill>
              </Td>
              <Td mono>{d.attempts}</Td>
              <Td mono>{d.last_status_code ?? '—'}</Td>
              <Td mono className="max-w-[260px] truncate">{d.last_error ?? '—'}</Td>
              <Td mono>{fmtTime(d.created_at, locale)}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
