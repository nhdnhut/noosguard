import {
  AsciiBentoLiveTerminal,
  AsciiPageHeroBanner,
} from '../../../components/architecture/AsciiArtPrimitives';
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
        <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
          <div className="min-w-0">
            <SectionHeader
              as="h1"
              eyebrow={page.eyebrow}
              title={page.title}
              description={page.description}
            />
          </div>
          <div className="min-w-0">
            <AsciiPageHeroBanner variant="ecosystem" />
          </div>
        </RevealSection>

        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <CornerFrame
            surfaceClassName="cf-stage-feature"
            borderClassName={isLight ? 'border-[#38BDF8]' : 'border-sky-300/45'}
            className="flex min-w-0 flex-col justify-between p-6 sm:p-7"
          >
            <div>
              <div>
                <span
                  className={`font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] ${
                    isLight ? 'text-[#075985]' : 'text-sky-100'
                  }`}
                >
                  {amazooCard.role}
                </span>
                <div className="mt-2">
                  <StatusBadge
                    variant="DEMO"
                    surface={isLight ? 'light' : 'dark'}
                    customLabel={amazooCard.badge}
                  />
                </div>
              </div>
              <h2 className="cf-stage-heading mt-3 font-display text-2xl font-bold">
                {amazooCard.name}
              </h2>
              <p className="cf-stage-body mt-3 text-sm leading-relaxed">{amazooCard.description}</p>
            </div>
            <div className="mt-6 space-y-4">
              <AsciiBentoLiveTerminal mode="amazoo-sandbox" />
              <div
                className={`border border-l-2 p-4 text-xs leading-relaxed ${
                  isLight
                    ? 'border-[#0284C7]/30 border-l-[#0284C7] bg-white/85 text-[#082F49]'
                    : 'border-sky-200/30 border-l-sky-200 bg-[#062840]/58 text-sky-50'
                }`}
              >
                {amazooCard.scopeBoundary}
              </div>
            </div>
          </CornerFrame>

          <CornerFrame className="min-w-0 p-6 sm:p-7">
            <h2 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
              {taxonomyTitle}
            </h2>
            <div className="mt-4 divide-y divide-[var(--ng-border-subtle)] border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)]">
              {taxonomy.map((item) => (
                <div key={item.type} className="p-4">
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
