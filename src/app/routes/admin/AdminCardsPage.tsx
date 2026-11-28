import { useState } from 'react';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, Field, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface CardRow {
  id: string;
  bin: string;
  last4: string;
  brand: string;
  issuer: string;
  status: 'OK' | 'WATCH' | 'BLOCKED';
  status_reason: string | null;
  attempts: number;
  declines: number;
  customers: string;
  last_seen: string;
}
interface BankRow {
  issuer: string;
  brand: string;
  issuer_country: string | null;
  cards: string;
  attempts: string;
  declines: string;
  blocked: string;
}

type Tab = 'cards' | 'banks' | 'directory' | 'devices';

export default function AdminCardsPage() {
  const { t, locale } = useI18n();
  const k = t.console.cards;
  const tp = useTenantPath();
  const { allowed } = useConsole();
  const [tab, setTab] = useState<Tab>('cards');
  const [q, setQ] = useState('');
  const cards = usePoll<{ cards: CardRow[]; summary: { total: string; blocked: string; watch: string } }>(
    tab === 'cards' ? tp(`/cards${q ? `?q=${encodeURIComponent(q)}` : ''}`) : null,
    8000,
  );
  const banks = usePoll<{ banks: BankRow[]; directory: Array<{ prefix: string; brand: string; issuer: string; country: string }> }>(
    tab === 'banks' || tab === 'directory' ? tp('/banks') : null,
    0,
  );
  const act = useAction();
  const blocked = usePoll<{ devices: Array<{ id: string; device_ref: string; reason: string; created_by: string; created_at: string }> }>(
    tab === 'devices' ? tp('/blocked-devices') : null,
    0,
  );
  const [dev, setDev] = useState({ deviceRef: '', reason: '' });
  const bd = t.console.blockedDevices;

  useDocumentMeta({ title: `${k.title} | NoosGuard Console`, description: k.subtitle, canonicalPath: ROUTES.adminCards });

  const setStatus = (id: string, status: CardRow['status']) => {
    const reason = window.prompt(k.reasonPrompt);
    if (!reason || reason.trim().length < 3) return;
    void act.run(`${status}-${id}`, async () => {
      await api.post(tp(`/cards/${id}`), { status, reason: reason.trim() });
      await cards.reload();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={k.title} subtitle={k.subtitle} />
      <div role="tablist" className="inline-flex gap-1 rounded-lg border border-[var(--ng-admin-border)] p-0.5 text-xs">
        {(['cards', 'banks', 'directory', 'devices'] as const).map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-md px-3 py-1.5 font-semibold ${tab === id ? 'bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text)]' : 'text-[var(--ng-admin-text-muted)]'}`}
          >
            {k.tabs[id]}
          </button>
        ))}
      </div>
      <ErrorNote error={act.error} />

      {tab === 'cards' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-full max-w-sm">
              <Field label={k.search} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {cards.data && (
              <p className="font-mono-tabular text-xs text-[var(--ng-admin-text-muted)]">
                {fill(k.summary, { total: cards.data.summary.total, blocked: cards.data.summary.blocked, watch: cards.data.summary.watch })}
              </p>
            )}
          </div>
          {!cards.data && <LoadState loading={cards.loading} error={cards.error} onRetry={cards.reload} />}
          {cards.data && (
            <Panel>
              <Table head={[...Object.values(k.columns), t.console.common.actions]} empty={cards.data.cards.length === 0 ? k.empty : false}>
                {cards.data.cards.map((c) => (
                  <tr key={c.id}>
                    <Td mono className="whitespace-nowrap text-[var(--ng-admin-text)]">
                      {c.bin}••{c.last4}
                    </Td>
                    <Td>{c.brand}</Td>
                    <Td>{c.issuer}</Td>
                    <Td>
                      <Pill tone={c.status === 'BLOCKED' ? 'bad' : c.status === 'WATCH' ? 'warn' : 'ok'}>{k.status[c.status]}</Pill>
                      {c.status_reason && <span className="mt-0.5 block text-[10.5px] text-[var(--ng-admin-text-muted)]">{c.status_reason}</span>}
                    </Td>
                    <Td mono>{c.attempts}</Td>
                    <Td mono>{c.declines}</Td>
                    <Td mono>{c.customers}</Td>
                    <Td mono className="whitespace-nowrap">{fmtTime(c.last_seen, locale)}</Td>
                    <Td>
                      {allowed('manage') ? (
                        <span className="flex gap-1">
                          {c.status !== 'BLOCKED' && (
                            <Btn variant="danger" className="!min-h-[28px] !px-2.5" busy={act.busy === `BLOCKED-${c.id}`} onClick={() => setStatus(c.id, 'BLOCKED')}>
                              {k.block}
                            </Btn>
                          )}
                          {c.status === 'OK' && (
                            <Btn className="!min-h-[28px] !px-2.5" busy={act.busy === `WATCH-${c.id}`} onClick={() => setStatus(c.id, 'WATCH')}>
                              {k.watch}
                            </Btn>
                          )}
                          {c.status !== 'OK' && (
                            <Btn className="!min-h-[28px] !px-2.5" busy={act.busy === `OK-${c.id}`} onClick={() => setStatus(c.id, 'OK')}>
                              {k.clear}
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
          )}
        </>
      )}

      {(tab === 'banks' || tab === 'directory') && !banks.data && <LoadState loading={banks.loading} error={banks.error} onRetry={banks.reload} />}

      {tab === 'banks' && banks.data && (
        <Panel>
          <Table head={Object.values(k.bankColumns)} empty={banks.data.banks.length === 0 ? k.empty : false}>
            {banks.data.banks.map((b) => {
              const att = Number(b.attempts);
              return (
                <tr key={`${b.issuer}-${b.brand}`}>
                  <Td className="text-[var(--ng-admin-text)]">{b.issuer}</Td>
                  <Td>{b.brand}</Td>
                  <Td mono>{b.issuer_country ?? '—'}</Td>
                  <Td mono>{b.cards}</Td>
                  <Td mono>{b.attempts}</Td>
                  <Td mono>{att ? `${((Number(b.declines) / att) * 100).toFixed(1)}%` : '—'}</Td>
                  <Td mono>{b.blocked}</Td>
                </tr>
              );
            })}
          </Table>
        </Panel>
      )}

      {tab === 'directory' && banks.data && (
        <Panel>
          <Table head={Object.values(k.dirColumns)}>
            {banks.data.directory.map((d) => (
              <tr key={d.prefix}>
                <Td mono className="text-[var(--ng-admin-text)]">{d.prefix}</Td>
                <Td>{d.brand}</Td>
                <Td>{d.issuer}</Td>
                <Td mono>{d.country}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}

      {tab === 'devices' && (
        <Panel title={bd.title}>
          {!blocked.data && <LoadState loading={blocked.loading} error={blocked.error} onRetry={blocked.reload} />}
          {blocked.data && (
            <Table head={[bd.deviceRef, bd.reason, k.columns.last, t.console.common.actions]} empty={blocked.data.devices.length === 0 ? bd.empty : false}>
              {blocked.data.devices.map((d) => (
                <tr key={d.id}>
                  <Td mono className="text-[var(--ng-admin-text)]">{d.device_ref}</Td>
                  <Td>
                    {d.reason}
                    <span className="block text-[10.5px] text-[var(--ng-admin-text-muted)]">{d.created_by}</span>
                  </Td>
                  <Td mono className="whitespace-nowrap">{fmtTime(d.created_at, locale)}</Td>
                  <Td>
                    {allowed('manage') ? (
                      <Btn
                        className="!min-h-[28px] !px-2.5"
                        busy={act.busy === d.id}
                        onClick={() =>
                          act.run(d.id, async () => {
                            await api.post(tp(`/blocked-devices/${d.id}/remove`));
                            await blocked.reload();
                          })
                        }
                      >
                        {bd.remove}
                      </Btn>
                    ) : (
                      '—'
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
          {allowed('manage') && (
            <form
              className="mt-4 grid gap-3 md:grid-cols-[1fr_1.4fr_auto] md:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                void act.run('add-device', async () => {
                  await api.post(tp('/blocked-devices'), dev);
                  setDev({ deviceRef: '', reason: '' });
                  await blocked.reload();
                });
              }}
            >
              <Field label={bd.deviceRef} value={dev.deviceRef} onChange={(e) => setDev({ ...dev, deviceRef: e.target.value })} />
              <Field label={bd.reason} value={dev.reason} onChange={(e) => setDev({ ...dev, reason: e.target.value })} />
              <Btn type="submit" variant="danger" busy={act.busy === 'add-device'} disabled={dev.deviceRef.trim().length < 3 || dev.reason.trim().length < 3}>
                {bd.add}
              </Btn>
            </form>
          )}
        </Panel>
      )}
    </div>
  );
}
