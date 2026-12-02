import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../../console/api';
import { useConsole } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, fill, fmtTime, LoadState, PageHeader, Panel, Pill, Select, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* Messages sent from the public site's contact / enterprise form. Staff read
   them, reply by email, and mark them contacted or closed (audited). */

interface Inquiry {
  id: string;
  reference: string;
  company: string;
  email: string;
  industry: string;
  role: string;
  volume: string | null;
  interests: string[];
  requirement: string;
  message: string;
  locale: string | null;
  status: 'NEW' | 'CONTACTED' | 'CLOSED';
  note: string | null;
  handled_by_email: string | null;
  handled_at: string | null;
  created_at: string;
}

const TONE = { NEW: 'warn', CONTACTED: 'info', CLOSED: 'neutral' } as const;

export default function OpsInquiriesPage() {
  const { t, locale } = useI18n();
  const x = t.platform.inquiries;
  const { user } = useConsole();
  const isAdmin = user?.role === 'PLATFORM_ADMIN';
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = usePoll<{ inquiries: Inquiry[]; open: number }>(`/ops/inquiries${status ? `?status=${status}` : ''}`, 30_000);
  const act = useAction();
  useDocumentMeta({ title: `${x.title} | ${t.platform.title}`, description: x.subtitle, canonicalPath: ROUTES.opsInquiries });
  const mark = (row: Inquiry, next: Inquiry['status']) =>
    act.run(row.id + next, async () => {
      await api.patch(`/ops/inquiries/${row.id}`, { status: next });
      reload();
    });

  return (
    <div className="space-y-5">
      <PageHeader
        title={x.title}
        subtitle={x.subtitle}
        aside={
          <div className="w-44">
            <Select
              label={x.filter}
              value={status}
              onChange={setStatus}
              options={[{ value: '', label: x.all }, ...(['NEW', 'CONTACTED', 'CLOSED'] as const).map((s) => ({ value: s, label: x.status[s] }))]}
            />
          </div>
        }
      />
      <ErrorNote error={act.error} />
      {!data ? (
        <LoadState loading={loading} error={error} onRetry={reload} />
      ) : (
        <Panel title={fill(x.openCount, { n: data.open })}>
          {data.inquiries.length === 0 ? (
            <p className="text-sm text-[var(--ng-admin-text-muted)]">{x.empty}</p>
          ) : (
            <ul className="divide-y divide-[var(--ng-admin-border)]">
              {data.inquiries.map((r) => (
                <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ng-admin-text)]">
                        {r.company} <span className="font-normal text-[var(--ng-admin-text-secondary)]">· {r.requirement === 'password_reset' ? x.resetRequest : r.role}</span>
                      </p>
                      <p className="mt-0.5 break-all font-mono-tabular text-xs">
                        <a className="text-[var(--ng-admin-accent-text)] hover:underline" href={`mailto:${r.email}?subject=${encodeURIComponent(`NoosGuard ${r.reference}`)}`}>
                          {r.email}
                        </a>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Pill tone={TONE[r.status]}>{x.status[r.status]}</Pill>
                      <span className="font-mono-tabular text-[11px] text-[var(--ng-admin-text-muted)]">
                        {r.reference} · {fmtTime(r.created_at, locale)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">
                    {[r.industry, r.requirement, r.volume, r.interests.join(', '), r.locale].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-2 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-[var(--ng-admin-text-secondary)]">{r.message}</p>
                  {r.handled_by_email && (
                    <p className="mt-2 text-[11px] text-[var(--ng-admin-text-muted)]">
                      {fill(x.handled, { who: r.handled_by_email, when: fmtTime(r.handled_at!, locale) })}
                    </p>
                  )}
                  {isAdmin && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link to={`${ROUTES.opsMailCustom}?to=${encodeURIComponent(r.email)}`} className="cf-admin-keycap inline-flex min-h-[34px] items-center px-3.5 text-[12px]">
                        {t.platform.customMail.writeTo}
                      </Link>
                      {r.requirement === 'password_reset' && (
                        <Link to={`${ROUTES.opsUsers}?q=${encodeURIComponent(r.email)}`} className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-[var(--ng-admin-accent-text)] hover:underline">
                          {x.openUser}
                        </Link>
                      )}
                      {r.status !== 'CONTACTED' && (
                        <Btn busy={act.busy === r.id + 'CONTACTED'} onClick={() => void mark(r, 'CONTACTED')} title={x.contactedHint}>
                          {x.markContacted}
                        </Btn>
                      )}
                      {r.status !== 'CLOSED' && (
                        <Btn busy={act.busy === r.id + 'CLOSED'} onClick={() => void mark(r, 'CLOSED')} title={x.closedHint}>
                          {x.markClosed}
                        </Btn>
                      )}
                      {r.status !== 'NEW' && (
                        <Btn busy={act.busy === r.id + 'NEW'} onClick={() => void mark(r, 'NEW')}>
                          {x.reopen}
                        </Btn>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
