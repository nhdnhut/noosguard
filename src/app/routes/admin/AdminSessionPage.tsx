import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import { api } from '../../../console/api';
import { useTenantPath } from '../../../console/ConsoleAuth';
import { DecisionDetail, type DetailPayload } from '../../../console/DecisionDetail';
import { usePoll } from '../../../console/usePoll';
import { Btn, ErrorNote, fill, fmtMoney, fmtTime, LoadState, PageHeader, Pill, useAction, verdictTone } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/** One payment decision in the business dashboard: layers, model, advice, history, review. */
export default function AdminSessionPage() {
  const { id = '' } = useParams();
  const { t, locale } = useI18n();
  const d = t.console.detail;
  const tp = useTenantPath();
  const { data, error, loading, reload } = usePoll<DetailPayload & { can: { review: boolean; cases?: boolean } }>(tp(`/sessions/${id}/detail?locale=${locale}`), 15_000);
  useDocumentMeta({ title: `${fill(d.title, { order: data?.detail.session.order_ref ?? '' })} | NoosGuard`, description: d.flow, canonicalPath: `${ROUTES.adminSessions}/${id}` });
  const navigate = useNavigate();
  const act = useAction();
  if (!data) return <LoadState loading={loading} error={error} onRetry={reload} />;
  const s = data.detail.session;

  return (
    <div className="space-y-5">
      <Link to={ROUTES.adminAi} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-admin-text-secondary)] hover:underline">
        <ArrowLeft size={13} aria-hidden="true" /> {d.back}
      </Link>
      <PageHeader
        title={`${s.order_ref} · ${fmtMoney(s.amount_cents, s.currency, locale)}`}
        subtitle={`${fmtTime(s.created_at, locale)} · ${s.livemode ? t.console.mode.live : t.console.mode.test}`}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={verdictTone(s.review_status && s.review_status !== 'PENDING' ? s.review_status : s.verdict)}>{s.review_status ?? s.verdict ?? '—'}</Pill>
            {data.can.cases && (
              <Btn
                title={t.console.cases.openCaseHint}
                busy={act.busy === 'case'}
                onClick={() =>
                  void act.run('case', async () => {
                    const r = await api.post<{ id: string }>(tp('/cases'), { sessionId: id });
                    navigate(`${ROUTES.adminCases}/${r.id}`);
                  })
                }
              >
                {t.console.cases.openCase}
              </Btn>
            )}
          </div>
        }
      />
      <ErrorNote error={act.error} />
      <DecisionDetail
        data={data}
        historyHref={(sid) => `${ROUTES.adminSessions}/${sid}`}
        onReview={
          data.can.review
            ? async (decision, note) => {
                await api.post(tp(`/sessions/${id}/review`), { decision, note: note || undefined });
                reload();
              }
            : undefined
        }
      />
    </div>
  );
}
