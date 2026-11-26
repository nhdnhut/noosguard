import { CheckCircle, Info } from '@phosphor-icons/react';
import {
  AsciiLiveTelemetryMicroStrip,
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

export default function SolutionsPage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { solutions } = t.pages;
  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: solutions.meta.title,
    description: solutions.meta.description,
    canonicalPath: ROUTES.solutions,
  });

  return (
    <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
          <div className="min-w-0">
            <SectionHeader
              as="h1"
              eyebrow={solutions.eyebrow}
              title={solutions.title}
              description={solutions.description}
            />
          </div>
          <div className="min-w-0">
            <AsciiPageHeroBanner variant="solutions" />
          </div>
        </RevealSection>

        <GlassCard
          variant="cyan"
          className={`mt-6 flex items-start gap-2.5 p-4 text-xs leading-relaxed ${
            isLight ? 'text-[#0C4A6E]' : 'text-sky-200'
          }`}
        >
          <Info
            size={18}
            className={`mt-0.5 shrink-0 ${isLight ? 'text-[#0284C7]' : 'text-sky-300'}`}
            aria-hidden="true"
          />
          <p>{solutions.honestyNote}</p>
        </GlassCard>

        <StaggerContainer className="mt-8 space-y-6">
          {solutions.sectors.map((sector) => (
            <StaggerItem key={sector.id}>
              <CornerFrame as="article" className="p-6 sm:p-8">
                <div
                  id={sector.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ng-border-subtle)] pb-4"
                >
                  <h2 className="font-display text-2xl font-bold text-[var(--ng-text-primary)]">
                    {sector.title}
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {sector.modules.map((mod) => (
                      <span
                        key={mod}
                        className="cf-pill rounded-full px-3 py-1 font-mono-tabular text-xs font-semibold"
                      >
                        {mod}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 grid gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-text-muted)]">
                      Operational Bottlenecks
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm text-[var(--ng-text-secondary)]">
                      {sector.challenges.map((c) => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                      NoosGuard Architectural Fit
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm text-[var(--ng-text-primary)]">
                      {sector.noosguardFit.map((fit) => (
                        <li key={fit} className="flex items-start gap-2">
                          <CheckCircle
                            size={16}
                            weight="fill"
                            className="mt-0.5 shrink-0 text-[var(--ng-accent-text)]"
                            aria-hidden="true"
                          />
                          <span>{fit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <AsciiLiveTelemetryMicroStrip channel="sector" label={sector.id.toUpperCase()} />

                <p className="mt-4 border-t border-[var(--ng-border-subtle)] pt-3 text-xs font-medium text-[var(--ng-text-muted)]">
                  {sector.regulatoryAlignment}
                </p>
              </CornerFrame>
            </StaggerItem>
          ))}
        </StaggerContainer>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button to={`${ROUTES.enterprise}#inquiry`}>{t.common.nav.deployCta}</Button>
          <Button to={ROUTES.architecture} variant="outline">
            {t.common.footer.links.architecture}
          </Button>
        </div>
      </div>
    </section>
  );
}
