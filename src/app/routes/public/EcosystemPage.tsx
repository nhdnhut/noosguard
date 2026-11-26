import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { RevealSection } from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function EcosystemPage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { ecosystem: page } = t.pages;
  const { amazooCard, taxonomy, taxonomyTitle } = t.home.ecosystem;
  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: page.meta.title,
    description: page.meta.description,
    canonicalPath: ROUTES.ecosystem,
  });

  return (
    <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <RevealSection>
          <SectionHeader
            as="h1"
            eyebrow={page.eyebrow}
            title={page.title}
            description={page.description}
          />
        </RevealSection>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="cf-stage-feature flex flex-col justify-between rounded-xl p-6 sm:p-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] ${
                    isLight ? 'text-[#075985]' : 'text-sky-100'
                  }`}
                >
                  {amazooCard.role}
                </span>
                <StatusBadge variant="DEMO" customLabel={amazooCard.badge} />
              </div>
              <h2 className="cf-stage-heading mt-3 font-display text-2xl font-bold">
                {amazooCard.name}
              </h2>
              <p className="cf-stage-body mt-3 text-sm leading-relaxed">{amazooCard.description}</p>
            </div>
            <div className="mt-6 rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] p-4 text-xs leading-relaxed text-[var(--ng-text-secondary)]">
              {amazooCard.scopeBoundary}
            </div>
          </div>

          <CornerFrame className="p-6 sm:p-7">
            <h2 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
              {taxonomyTitle}
            </h2>
            <div className="mt-4 space-y-3">
              {taxonomy.map((item) => (
                <div
                  key={item.type}
                  className="rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[var(--ng-text-primary)]">{item.type}</h3>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--ng-accent-text)]">
                      {item.readiness}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </CornerFrame>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button to={ROUTES.contact}>{page.partnerInquiryCta}</Button>
          <Button to={ROUTES.adminOrganizations} variant="outline">
            {t.common.nav.adminConsole}
          </Button>
        </div>
      </div>
    </section>
  );
}
