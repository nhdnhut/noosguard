import { CheckCircle } from '@phosphor-icons/react';
import {
  AsciiLiveTelemetryMicroStrip,
  AsciiPageHeroBanner,
} from '../../../components/architecture/AsciiArtPrimitives';
import { Button } from '../../../components/common/Button';
import { GlassCard } from '../../../components/common/GlassCard';
import {
  RevealSection,
  StaggerContainer,
  StaggerItem,
} from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

export default function PlatformPage() {
  const { t } = useI18n();
  const { platform } = t.pages;

  useDocumentMeta({
    title: platform.meta.title,
    description: platform.meta.description,
    canonicalPath: ROUTES.platform,
  });

  return (
    <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
          <div className="min-w-0">
            <SectionHeader
              as="h1"
              eyebrow={platform.eyebrow}
              title={platform.title}
              description={platform.description}
            />
          </div>
          <div className="min-w-0">
            <AsciiPageHeroBanner variant="platform" />
          </div>
        </RevealSection>

        <StaggerContainer className="mt-10 grid gap-6 md:grid-cols-2">
          {platform.pillars.map((pillar) => (
            <StaggerItem key={pillar.id}>
              <GlassCard as="article" id={pillar.id} interactive className="flex h-full min-w-0 flex-col justify-between p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                      {pillar.title}
                    </h2>
                    <StatusBadge variant={pillar.status} />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                    {pillar.summary}
                  </p>
                  <ul className="mt-4 space-y-2 border-t border-[var(--ng-border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ng-text-secondary)]">
                    {pillar.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle
                          size={15}
                          weight="fill"
                          className="mt-0.5 shrink-0 text-[var(--ng-accent-text)]"
                          aria-hidden="true"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <AsciiLiveTelemetryMicroStrip channel="product" label={pillar.status} />
              </GlassCard>
            </StaggerItem>
          ))}
        </StaggerContainer>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button to={ROUTES.enterprise}>{t.common.nav.deployCta}</Button>
          <Button to={ROUTES.products} variant="outline">
            {t.common.footer.columns.products}
          </Button>
        </div>
      </div>
    </section>
  );
}
