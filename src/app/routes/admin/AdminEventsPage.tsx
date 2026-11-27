import { useState } from 'react';
import { Pause, Play } from '@phosphor-icons/react';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { describeLive, liveTone, useLiveStream } from '../../../console/useLiveStream';
import { Btn, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, type Tone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

type Kind = 'session' | 'pulse' | 'shield' | 'payment';
interface FeedEvent {
  id: string;
  kind: Kind;
  at: string;
  severity: 'info' | 'low' | 'medium' | 'high';
  title: string;
  detail: Record<string, unknown>;
}

const sevTone: Record<FeedEvent['severity'], Tone> = { info: 'ok', low: 'neutral', medium: 'warn', high: 'bad' };

function summarize(e: FeedEvent): string {
  const d = e.detail;
  if (e.kind === 'session') {
    const card = d.card_last4 ? ` · ${d.card_brand ?? ''} ${d.card_issuer ?? ''} ••${d.card_last4}` : '';
    return `${d.customer_ref ?? ''}${card} · ${(d.reasons as string[] | undefined)?.join('; ') ?? ''}`;
  }
  if (e.kind === 'pulse') return `${d.device_ref} · ${(d.reasons as string[] | undefined)?.join('; ') ?? ''}`;
  if (e.kind === 'shield') return Object.entries((d.detail as Record<string, unknown>) ?? {}).map(([k, v]) => `${k}: ${String(v)}`).join(' · ');
  return `${d.card_bin ? `BIN ${d.card_bin}` : ''} ${d.amount_cents ? `· ${Number(d.amount_cents) / 100}` : ''}`;
}

export default function AdminEventsPage() {
  const { t, locale } = useI18n();
  const ev = t.console.events;
  const tp = useTenantPath();
  const [kind, setKind] = useState<'all' | Kind>('all');
  const [paused, setPaused] = useState(false);
  const feed = usePoll<{ events: FeedEvent[] }>(tp(`/events${kind === 'all' ? '' : `?type=${kind}`}`), 6000);
  const live = useLiveStream(80, paused);

  useDocumentMeta({ title: `${ev.title} | NoosGuard Console`, description: ev.subtitle, canonicalPath: ROUTES.adminEvents });

  return (
    <div className="space-y-6">
      <PageHeader title={ev.title} subtitle={ev.subtitle} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel
          title={ev.title}
          aside={
            <div role="group" className="inline-flex flex-wrap gap-1 text-xs">
              {(['all', 'session', 'pulse', 'shield', 'payment'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                  className={`rounded-md px-2.5 py-1 font-semibold ${kind === k ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-muted)]'}`}
                >
                  {ev.filters[k]}
                </button>
              ))}
            </div>
          }
        >
          {!feed.data && <LoadState loading={feed.loading} error={feed.error} onRetry={feed.reload} />}
          {feed.data && (
            <Table head={[ev.columns.time, ev.columns.kind, ev.columns.severity, ev.columns.event]} empty={feed.data.events.length === 0 ? ev.empty : false}>
              {feed.data.events.map((e) => (
                <tr key={e.id}>
                  <Td mono className="whitespace-nowrap">{fmtTime(e.at, locale)}</Td>
                  <Td>
                    <Pill tone="info">{ev.filters[e.kind]}</Pill>
                  </Td>
                  <Td>
                    <Pill tone={sevTone[e.severity]}>{e.severity}</Pill>
                  </Td>
                  <Td mono className="min-w-[240px] text-[var(--ng-admin-text)]">
                    {e.title}
                    <span className="mt-0.5 line-clamp-2 block break-all text-[10.5px] text-[var(--ng-admin-text-muted)]" title={summarize(e)}>
                      {summarize(e)}
                    </span>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        <Panel
          title={ev.liveTail}
          aside={
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ng-admin-text-muted)]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${live.connected && !paused ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}`}
                />
                {live.connected && !paused ? ev.liveOn : ev.liveOff}
              </span>
              <Btn onClick={() => setPaused((p) => !p)} className="!min-h-[28px] !px-2.5">
                {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
                {paused ? ev.resume : ev.pause}
              </Btn>
            </div>
          }
        >
          {live.events.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ng-admin-text-muted)]">{ev.liveEmpty}</p>
          ) : (
            <ol className="max-h-[640px] space-y-1 overflow-y-auto pr-1" aria-live="polite">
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
    </div>
  );
}
