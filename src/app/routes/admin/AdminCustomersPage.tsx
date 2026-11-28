import { useState } from 'react';
import { X } from '@phosphor-icons/react';
import { api, type TrustSession } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Field, fill, fmtMoney, fmtTime, LoadState, PageHeader, Panel, Pill, Table, Td, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

interface CustomerRow {
  customer_ref: string;
  sessions: string;
  allow: string;
  hold: string;
  deny: string;
  devices: string;
  cards: string;
  allowed_cents: string | null;
  currency: string;
  currencies: string;
  last_seen: string;
}
interface CardRow {
  id: string;
  bin: string;
  last4: string;
  brand: string;
  issuer: string;
  status: 'OK' | 'WATCH' | 'BLOCKED';
}
interface Detail {
  customerRef: string;
  sessions: TrustSession[];
  devices: Array<{ id: string; thumbprint: string; status: string; enrolled_at: string; last_signed_at: string | null }>;
  cards: CardRow[];
  noosid: { linked: true; since: string; passkeys: number; securityKeys: number } | { linked: false };
}

function CustomerDrawer({ customerRef, onClose }: { customerRef: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const c = t.console;
  const tp = useTenantPath();
  const { data, error, loading, reload } = usePoll<Detail>(tp(`/customers/${encodeURIComponent(customerRef)}`), 0);
  const { allowed } = useConsole();
  const [labelled, setLabelled] = useState<Record<string, 'fraud' | 'legit'>>({});
  const label = async (id: string, l: 'fraud' | 'legit') => {
    await api.post(tp(`/ml/sessions/${id}/label`), { label: l });
    setLabelled((x) => ({ ...x, [id]: l }));
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={c.customers.detail} className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-[var(--ng-admin-bg)] p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[var(--ng-admin-text-muted)]">{c.customers.detail}</p>
            <h2 className="break-all font-mono-tabular text-base font-bold text-[var(--ng-admin-text)]">{customerRef}</h2>
          </div>
          <button type="button" onClick={onClose} className="cf-admin-keycap inline-flex h-9 w-9 items-center justify-center" aria-label={c.customers.close}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
        {data && (
          <div className="space-y-4">
            <Panel title={c.customers.noosidTitle} aside={<Pill tone={data.noosid.linked ? 'ok' : 'neutral'}>{data.noosid.linked ? '✓' : '—'}</Pill>}>
              <p className="text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">
                {data.noosid.linked
                  ? fill(c.customers.noosidLinked, { date: fmtTime(data.noosid.since, locale), n: data.noosid.passkeys, keys: data.noosid.securityKeys })
                  : c.customers.noosidNone}
              </p>
            </Panel>
            <Panel title={c.customers.devices}>
              <ul className="space-y-1.5 text-xs">
                {data.devices.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2">
                    <Pill tone={d.status === 'ACTIVE' ? 'ok' : 'neutral'}>{d.status}</Pill>
                    <code className="truncate font-mono-tabular">{d.thumbprint.slice(0, 22)}…</code>
                    <span className="ml-auto text-[var(--ng-admin-text-muted)]">{fmtTime(d.enrolled_at, locale)}</span>
                  </li>
                ))}
                {data.devices.length === 0 && <li className="text-[var(--ng-admin-text-muted)]">—</li>}
              </ul>
            </Panel>
            <Panel title={c.customers.cards}>
              <ul className="space-y-1.5 text-xs">
                {data.cards.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center gap-2">
                    <code className="font-mono-tabular">
                      {k.bin}••{k.last4}
                    </code>
                    <span>{k.brand}</span>
                    <span className="text-[var(--ng-admin-text-muted)]">{k.issuer}</span>
                    <span className="ml-auto">
                      <Pill tone={k.status === 'BLOCKED' ? 'bad' : k.status === 'WATCH' ? 'warn' : 'ok'}>{c.cards.status[k.status]}</Pill>
                    </span>
                  </li>
                ))}
                {data.cards.length === 0 && <li className="text-[var(--ng-admin-text-muted)]">—</li>}
              </ul>
            </Panel>
            <Panel title={c.customers.sessions}>
              <ul className="space-y-2 text-xs">
                {data.sessions.map((s) => (
                  <li key={s.id} className="rounded-lg border border-[var(--ng-admin-border)] p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold">
                        {s.orderRef} · {fmtMoney(s.amountCents, s.currency, locale)}
                      </span>
                      {s.verdict && <Pill tone={verdictTone(s.verdict)}>{c.verdict[s.verdict]}</Pill>}
                    </div>
                    {allowed('review') && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {(['fraud', 'legit'] as const).map((l) => (
                          <Btn
                            key={l}
                            variant={labelled[s.id] === l ? (l === 'fraud' ? 'danger' : 'primary') : 'default'}
                            className="!min-h-[24px] !px-2 !text-[10.5px]"
                            onClick={() => void label(s.id, l)}
                          >
                            {l === 'fraud' ? c.ml.markFraud : c.ml.markLegit}
                          </Btn>
                        ))}
                      </div>
                    )}
                    <p className="mt-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                      {fmtTime(s.createdAt, locale)}
                      {s.approvalMethod ? ` · ${c.customers.methods[s.approvalMethod as 'passkey' | 'device_key'] ?? s.approvalMethod}` : ''} · {s.reasons.join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminCustomersPage() {
  const { t, locale } = useI18n();
  const cu = t.console.customers;
  const tp = useTenantPath();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, loading, reload } = usePoll<{ customers: CustomerRow[] }>(tp(`/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`), 8000);

  useDocumentMeta({ title: `${cu.title} | NoosGuard Console`, description: cu.subtitle, canonicalPath: ROUTES.adminCustomers });

  return (
    <div className="space-y-6">
      <PageHeader title={cu.title} subtitle={cu.subtitle} />
      <div className="max-w-sm">
        <Field label={cu.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!data && <LoadState loading={loading} error={error} onRetry={reload} />}
      {data && (
        <Panel>
          <Table head={Object.values(cu.columns)} empty={data.customers.length === 0 ? cu.empty : false}>
            {data.customers.map((r) => (
              <tr key={r.customer_ref} className="cursor-pointer hover:bg-[var(--ng-admin-hover)]" onClick={() => setOpen(r.customer_ref)}>
                <Td mono className="max-w-[220px] truncate text-[var(--ng-admin-text)]">
                  <button type="button" className="hover:underline" onClick={() => setOpen(r.customer_ref)}>
                    {r.customer_ref}
                  </button>
                </Td>
                <Td mono>{r.sessions}</Td>
                <Td mono>
                  <span className="text-emerald-700 [[data-admin-theme=dark]_&]:text-emerald-300">{r.allow}</span> /{' '}
                  <span className="text-amber-700 [[data-admin-theme=dark]_&]:text-amber-300">{r.hold}</span> /{' '}
                  <span className="text-rose-700 [[data-admin-theme=dark]_&]:text-rose-300">{r.deny}</span>
                </Td>
                <Td mono>{r.devices}</Td>
                <Td mono>{r.cards}</Td>
                <Td mono>{r.allowed_cents === null || Number(r.currencies) > 1 ? '—' : fmtMoney(Number(r.allowed_cents), r.currency, locale)}</Td>
                <Td mono>{fmtTime(r.last_seen, locale)}</Td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
      {open && <CustomerDrawer customerRef={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
