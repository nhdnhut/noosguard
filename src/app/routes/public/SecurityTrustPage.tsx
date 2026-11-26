import { ShieldCheck } from '@phosphor-icons/react';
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
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function SecurityTrustPage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { security } = t.pages;
  const { securityPrinciples } = t.home;
  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: security.meta.title,
    description: security.meta.description,
    canonicalPath: ROUTES.security,
  });

  return (
    <div>
      <section className="border-b border-[var(--ng-border-subtle)] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
            <div className="min-w-0">
              <SectionHeader
                as="h1"
                eyebrow={security.eyebrow}
                title={security.title}
                description={security.description}
              />
            </div>
            <div className="min-w-0">
              <AsciiPageHeroBanner variant="security" />
            </div>
          </RevealSection>

          <StaggerContainer className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {securityPrinciples.principles.map((p, idx) => (
              <StaggerItem key={p.title}>
                <GlassCard interactive className="flex h-full min-w-0 flex-col justify-between p-5">
                  <div>
                    <span className="font-mono-tabular text-xs font-bold text-[var(--ng-accent-text)]">
                      0{idx + 1}
                    </span>
                    <h2 className="mt-1.5 font-display text-base font-bold text-[var(--ng-text-primary)]">
                      {p.title}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                      {p.detail}
                    </p>
                  </div>
                  <AsciiLiveTelemetryMicroStrip channel="zero-replace" label={`CTRL_0${idx + 1}`} />
                </GlassCard>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="font-display text-2xl font-bold text-[var(--ng-text-primary)]">
            {security.alignmentTitle}
          </h2>
          <StaggerContainer className="mt-6 space-y-4">
            {security.alignments.map((item) => (
              <StaggerItem key={item.framework}>
                <GlassCard as="article" variant="cyan" interactive className="p-6">
                  <div className="flex items-center gap-2 text-[var(--ng-accent-text)]">
                    <ShieldCheck size={20} weight="bold" aria-hidden="true" />
                    <h3 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
                      {item.framework}
                    </h3>
                  </div>
                  <p className="mt-2 text-sm text-[var(--ng-text-secondary)]">{item.scope}</p>
                  <p
                    className={`mt-3 border-t pt-2.5 text-xs font-semibold ${
                      isLight
                        ? 'border-sky-300/60 text-[#0369A1]'
                        : 'border-sky-400/25 text-sky-300'
                    }`}
                  >
                    {item.phrasingNote}
                  </p>
                </GlassCard>
              </StaggerItem>
            ))}
          </StaggerContainer>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button to={ROUTES.enterprise}>{t.common.nav.deployCta}</Button>
            <Button to={ROUTES.adminAccess} variant="outline">
              {t.admin.access.title}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
