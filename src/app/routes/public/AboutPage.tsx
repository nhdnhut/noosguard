import {
  AsciiLivePipelineBus,
  AsciiPageHeroBanner,
} from '../../../components/architecture/AsciiArtPrimitives';
import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { GlassCard } from '../../../components/common/GlassCard';
import {
  RevealSection,
  StaggerContainer,
  StaggerItem,
} from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function AboutPage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { about } = t.pages;
  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: about.meta.title,
    description: about.meta.description,
    canonicalPath: ROUTES.about,
  });

  return (
    <div>
      <section className="border-b border-[var(--ng-border-subtle)] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
            <div className="min-w-0">
              <SectionHeader
                as="h1"
                eyebrow={about.eyebrow}
                title={about.title}
                description={about.description}
              />
            </div>
            <div className="min-w-0">
              <AsciiPageHeroBanner variant="about" />
            </div>
          </RevealSection>

          <h2 className="mt-12 font-display text-xl font-bold text-[var(--ng-text-primary)]">
            {about.hierarchyTitle}
          </h2>
          <StaggerContainer className="mt-5 grid gap-5 md:grid-cols-3">
            {about.hierarchy.map((tier, idx) => (
              <StaggerItem key={tier.name}>
                <GlassCard as="article" interactive className="h-full p-6">
                  <span className="font-mono-tabular text-xs font-bold text-[var(--ng-accent-text)]">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-2 font-display text-xl font-bold text-[var(--ng-text-primary)]">
                    {tier.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[var(--ng-accent-text)]">
                    {tier.role}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                    {tier.description}
                  </p>
                </GlassCard>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <RevealSection>
            <CornerFrame
              surfaceClassName="cf-sky-stage"
              borderClassName={isLight ? 'border-[#93C5FD]' : 'border-sky-300/40'}
            >
              <div className="relative overflow-hidden p-8 sm:p-10">
                <img
                  src={isLight ? '/noos-mark-sky-deep.png' : '/noos-mark-sky.png'}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-6 -bottom-6 h-40 w-auto select-none object-contain opacity-[0.16]"
                />
                <span
                  className={`relative z-10 font-mono-tabular text-xs font-bold uppercase tracking-[0.12em] ${
                    isLight ? 'text-[#075985]' : 'text-[#E0F2FE]'
                  }`}
                >
                  NOOSFORGE — WE BEGIN HERE.
                </span>
                <h2 className="cf-stage-heading relative z-10 mt-2 font-display text-3xl font-extrabold">
                  {about.philosophyTitle}
                </h2>
                <p className="cf-stage-body relative z-10 mt-4 text-base leading-relaxed">
                  {about.philosophyBody}
                </p>
                <div className="relative z-10 mt-8 flex flex-wrap gap-3">
                  <Button variant="white" to={ROUTES.enterprise}>
                    {t.common.nav.deployCta}
                  </Button>
                  <Button to={ROUTES.products} variant="outlineLight">
                    {t.common.footer.columns.products}
                  </Button>
                </div>
                <div className="relative z-10 mt-6">
                  <AsciiLivePipelineBus mode="five-stage" activeStepIndex={3} />
                </div>
              </div>
            </CornerFrame>
          </RevealSection>
        </div>
      </section>
    </div>
  );
}
