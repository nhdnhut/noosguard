import { CheckCircle, CircleDashed, PauseCircle } from '@phosphor-icons/react';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { describeLive, liveTone, useLiveStream } from '../../../console/useLiveStream';
import { fill, LoadState, PageHeader, Panel, Pill, toneText } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type Status = 'connected' | 'idle' | 'never';
interface Check {
  status: Status;
  lastSeen: string | null;
}
interface ConnectionData {
  checks: {
    api: Check & { activeKeys: number };
    events: Check & { last24h: number };
    sdk: Check & { pages: number; scripts: number };
    noosid: Check & { activeDevices: number };
    webhooks: Check & {
      endpoint: string | null;
      hasSecret: boolean;
      successRate24h: number | null;
      avgMs: number | null;
      lastDelivery: { event: string; status: string; last_status_code: number | null; last_error: string | null } | null;
    };
    ai: Check;
  };
  sites: Array<{ id: string; name: string; domain: string; platform: string }>;
}

function StatusIcon({ status }: { status: Status }) {
  if (status === 'connected') return <CheckCircle size={20} weight="fill" className={toneText('ok')} aria-hidden="true" />;
  if (status === 'idle') return <PauseCircle size={20} weight="fill" className={toneText('warn')} aria-hidden="true" />;
  return <CircleDashed size={20} className="text-[var(--ng-admin-text-muted)]" aria-hidden="true" />;
}

function ago(iso: string | null, locale: string) {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  const rtf = new Intl.RelativeTimeFormat(locale === 'vi' ? 'vi' : 'en', { numeric: 'auto' });
  if (s < 60) return rtf.format(-s, 'second');
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}

export default function AdminConnectionsPage() {
  const { t, locale } = useI18n();
  const cn = t.console.connections;
  const tp = useTenantPath();
  const { data, error, loading, reload } = usePoll<ConnectionData>(tp('/connection'), 3000);
  const live = useLiveStream(30);

  useDocumentMeta({ title: `${cn.title} | NoosGuard Console`, description: cn.subtitle, canonicalPath: ROUTES.adminConnections });

  const card = (key: keyof ConnectionData['checks'], extra: string | null) => {
    const c = data!.checks[key];
    return (
      <li key={key} className="cf-admin-panel flex items-start gap-3 rounded-xl p-4">
        <StatusIcon status={c.status} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 text-sm font-semibold text-[var(--ng-admin-text)]">{cn.checks[key]}</p>
            <Pill tone={c.status === 'connected' ? 'ok' : c.status === 'idle' ? 'warn' : 'neutral'}>{cn.status[c.status]}</Pill>
          </div>
          <p className="mt-1 text-xs text-[var(--ng-admin-text-muted)]">{c.lastSeen ? fill(cn.lastSeen, { when: ago(c.lastSeen, locale) }) : cn.never}</p>
          {extra && <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--ng-admin-text-secondary)]">{extra}</p>}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader title={cn.title} subtitle={cn.subtitle} aside={<Pill tone="info">{t.console.common.live}</Pill>} />
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <ul className="grid gap-3 md:grid-cols-2">
              {card('api', fill(cn.activeKeys, { n: data.checks.api.activeKeys }))}
              {card('events', fill(cn.last24h, { n: data.checks.events.last24h }))}
              {card('sdk', fill(cn.pages, { n: data.checks.sdk.pages, scripts: data.checks.sdk.scripts }))}
              {card('noosid', fill(cn.devices, { n: data.checks.noosid.activeDevices }))}
              {card('ai', null)}
              {card(
                'webhooks',
                data.checks.webhooks.endpoint
                  ? `${cn.success}: ${data.checks.webhooks.successRate24h === null ? '—' : `${Math.round(data.checks.webhooks.successRate24h * 100)}%`} · ${cn.latency}: ${data.checks.webhooks.avgMs ?? '—'} ms`
                  : cn.noEndpoint,
              )}
            </ul>
            <Panel title={cn.sites}>
              <ul className="divide-y divide-[var(--ng-admin-border)] text-xs">
                {data.sites.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
                    <span className="font-semibold text-[var(--ng-admin-text)]">{s.name}</span>
                    <span className="font-mono-tabular text-[var(--ng-admin-text-muted)]">{s.domain}</span>
                    <span className="ml-auto">
                      <Pill>{t.console.onboarding.platforms[s.platform as keyof typeof t.console.onboarding.platforms] ?? s.platform}</Pill>
                    </span>
                  </li>
                ))}
                {data.sites.length === 0 && <li className="py-2 text-[var(--ng-admin-text-muted)]">—</li>}
              </ul>
              {data.checks.webhooks.endpoint && (
                <p className="mt-3 break-all font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                  {cn.endpoint}: {data.checks.webhooks.endpoint}
                </p>
              )}
            </Panel>
          </div>
          <Panel title={cn.stream}>
            {live.events.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ng-admin-text-muted)]">{t.console.live.empty}</p>
            ) : (
              <ol className="max-h-[560px] space-y-1 overflow-y-auto" aria-live="polite">
                {live.events.map((e) => (
                  <li key={e.id} className="flex items-start gap-2 border-b border-[var(--ng-admin-border)] py-1.5 text-[11px]">
                    <span className="shrink-0 font-mono-tabular text-[var(--ng-admin-text-muted)]">
                      {new Date(e.at).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US')}
                    </span>
                    <Pill tone={liveTone(e)}>{e.type.split('.')[0]}</Pill>
                    <span className="min-w-0 break-words font-mono-tabular text-[var(--ng-admin-text-secondary)]">{describeLive(e)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
