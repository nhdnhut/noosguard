import { useState } from 'react';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import {
  Btn,
  ErrorNote,
  fill,
  fmtTime,
  LoadState,
  PageHeader,
  Panel,
  Pill,
  Table,
  Td,
  useAction,
  verdictTone,
} from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface ShieldData {
  scripts: Array<{ id: string; page: string; src: string; status: 'UNREVIEWED' | 'AUTHORIZED' | 'BLOCKED'; justification: string | null; first_seen: string; last_seen: string }>;
  alerts: Array<{ id: string; page: string; kind: string; severity: 'low' | 'medium' | 'high'; detail: Record<string, unknown>; acknowledged_at: string | null; created_at: string }>;
}
interface PulseData {
  attempts: Array<{ id: string; card_bin: string; device_ref: string; verdict: 'ALLOW' | 'CHALLENGE' | 'BLOCK'; reasons: string[]; created_at: string }>;
  config: { deviceDistinctCards: number; deviceWindowSeconds: number; binAttempts: number; binWindowSeconds: number };
}
interface AuditData {
  events: Array<{ id: string; actor_label: string; action: string; target: string | null; created_at: string }>;
}

type Tab = 'shield' | 'pulse' | 'audit';

export default function AdminSecurityPage() {
  const { t, locale } = useI18n();
  const c = t.console;
  const s = c.security;
  const { allowed } = useConsole();
  const tp = useTenantPath();
  const [tab, setTab] = useState<Tab>('shield');
  const shield = usePoll<ShieldData>(tab === 'shield' ? tp('/shield') : null, 5000);
  const pulse = usePoll<PulseData>(tab === 'pulse' ? tp('/pulse') : null, 5000);
  const audit = usePoll<AuditData>(tab === 'audit' && allowed('audit') ? tp('/audit') : null, 8000);
  const act = useAction();

  useDocumentMeta({ title: `${s.title} | NoosGuard Console`, description: s.subtitle, canonicalPath: ROUTES.adminSecurity });

  const setScript = (id: string, status: 'AUTHORIZED' | 'BLOCKED') => {
    const justification = window.prompt(s.justification);
    if (!justification || justification.trim().length < 3) return;
    void act.run(`${status}-${id}`, async () => {
      await api.post(tp(`/shield/scripts/${id}`), { status, justification });
      await shield.reload();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={s.title} subtitle={s.subtitle} />
      <div role="tablist" aria-label={s.title} className="inline-flex max-w-full gap-1.5 overflow-x-auto rounded-full border border-[var(--ng-admin-border)] p-1 [&>*]:shrink-0">
        {(['shield', 'pulse', 'audit'] as const).map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-[34px] px-4 text-xs font-semibold ${tab === id ? 'cf-admin-keycap-active' : 'cf-admin-keycap'}`}
          >
            {s.tabs[id]}
          </button>
        ))}
      </div>
      <ErrorNote error={act.error} />

      {tab === 'shield' && (
        <>
          <p className="text-xs text-[var(--ng-admin-text-muted)]">{s.shieldNote}</p>
          {!shield.data && <LoadState loading={shield.loading} error={shield.error} onRetry={shield.reload} />}
          {shield.data && (
            <>
              <Panel title={s.alertsTitle}>
                <Table head={[...Object.values(s.alertColumns), c.common.actions]} empty={shield.data.alerts.length === 0 ? c.common.empty : false}>
                  {shield.data.alerts.map((a) => (
                    <tr key={a.id} className={a.acknowledged_at ? 'opacity-60' : ''}>
                      <Td mono>{a.kind}</Td>
                      <Td>
                        <Pill tone={verdictTone(a.severity)}>{a.severity}</Pill>
                      </Td>
                      <Td mono>{a.page}</Td>
                      <Td mono className="max-w-[340px] break-all text-[11px]">
                        {Object.entries(a.detail)
                          .map(([k, v]) => `${k}: ${String(v)}`)
                          .join(' · ')}
                      </Td>
                      <Td mono>{fmtTime(a.created_at, locale)}</Td>
                      <Td>
                        {a.acknowledged_at ? (
                          <Pill tone="ok">{s.acked}</Pill>
                        ) : allowed('ack') ? (
                          <Btn
                            busy={act.busy === `ack-${a.id}`}
                            onClick={() => act.run(`ack-${a.id}`, async () => {
                              await api.post(tp(`/shield/alerts/${a.id}/ack`));
                              await shield.reload();
                            })}
                          >
                            {s.ack}
                          </Btn>
                        ) : (
                          '—'
                        )}
                      </Td>
                    </tr>
                  ))}
                </Table>
              </Panel>
              <Panel title={s.scriptsTitle}>
                <Table head={[...Object.values(s.scriptColumns), c.common.actions]} empty={shield.data.scripts.length === 0 ? c.common.empty : false}>
                  {shield.data.scripts.map((sc) => (
                    <tr key={sc.id}>
                      <Td mono>{sc.page}</Td>
                      <Td mono className="max-w-[360px] break-all text-[11px]">
                        {sc.src}
                        {sc.justification && <span className="block text-[var(--ng-admin-text-muted)]">↳ {sc.justification}</span>}
                      </Td>
                      <Td>
                        <Pill tone={verdictTone(sc.status)}>{c.scriptStatus[sc.status]}</Pill>
                      </Td>
                      <Td mono>{fmtTime(sc.first_seen, locale)}</Td>
                      <Td mono>{fmtTime(sc.last_seen, locale)}</Td>
                      <Td>
                        {allowed('scripts') ? (
                          <span className="flex gap-1.5">
                            {sc.status !== 'AUTHORIZED' && (
                              <Btn busy={act.busy === `AUTHORIZED-${sc.id}`} onClick={() => setScript(sc.id, 'AUTHORIZED')}>
                                {s.authorize}
                              </Btn>
                            )}
                            {sc.status !== 'BLOCKED' && (
                              <Btn variant="danger" busy={act.busy === `BLOCKED-${sc.id}`} onClick={() => setScript(sc.id, 'BLOCKED')}>
                                {s.block}
                              </Btn>
                            )}
                          </span>
                        ) : (
                          '—'
                        )}
                      </Td>
                    </tr>
                  ))}
                </Table>
              </Panel>
            </>
          )}
        </>
      )}

      {tab === 'pulse' && (
        <>
          {!pulse.data && <LoadState loading={pulse.loading} error={pulse.error} onRetry={pulse.reload} />}
          {pulse.data && (
            <Panel title={s.pulseTitle}>
              <p className="mb-3 text-xs text-[var(--ng-admin-text-muted)]">
                {fill(s.pulseConfig, {
                  cards: pulse.data.config.deviceDistinctCards,
                  deviceWindow: pulse.data.config.deviceWindowSeconds,
                  bin: pulse.data.config.binAttempts,
                  binWindow: pulse.data.config.binWindowSeconds,
                })}
              </p>
              <Table head={Object.values(s.pulseColumns)} empty={pulse.data.attempts.length === 0 ? c.common.empty : false}>
                {pulse.data.attempts.map((a) => (
                  <tr key={a.id}>
                    <Td mono>{fmtTime(a.created_at, locale)}</Td>
                    <Td mono>{a.card_bin}</Td>
                    <Td mono className="max-w-[180px] truncate">{a.device_ref}</Td>
                    <Td>
                      <Pill tone={verdictTone(a.verdict)}>{c.pulseVerdict[a.verdict]}</Pill>
                    </Td>
                    <Td mono className="text-[11px]">{a.reasons.join(' · ') || '—'}</Td>
                  </tr>
                ))}
              </Table>
            </Panel>
          )}
        </>
      )}

      {tab === 'audit' &&
        (allowed('audit') ? (
          <>
            {!audit.data && <LoadState loading={audit.loading} error={audit.error} onRetry={audit.reload} />}
            {audit.data && (
              <Panel
                title={s.auditTitle}
                aside={
                  <a href={tp('/api/export/audit.csv')} download className="cf-admin-keycap inline-flex min-h-[32px] items-center px-3 text-xs font-semibold">
                    {t.console.ops.exportCsv}
                  </a>
                }
              >
                <Table head={Object.values(s.auditColumns)}>
                  {audit.data.events.map((e) => (
                    <tr key={e.id}>
                      <Td mono>{fmtTime(e.created_at, locale)}</Td>
                      <Td mono>{e.actor_label}</Td>
                      <Td mono>{e.action}</Td>
                      <Td mono className="max-w-[260px] truncate">{e.target ?? '—'}</Td>
                    </tr>
                  ))}
                </Table>
              </Panel>
            )}
          </>
        ) : (
          <p className="text-sm text-[var(--ng-admin-text-muted)]">{s.auditForbidden}</p>
        ))}
    </div>
  );
}
