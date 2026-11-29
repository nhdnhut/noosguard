import { AsciiPageHeroBanner } from '../../../components/architecture/AsciiArtPrimitives';
import { EnterpriseC4Canvas } from '../../../components/architecture/EnterpriseC4Canvas';
import { Button } from '../../../components/common/Button';
import { GlassCard } from '../../../components/common/GlassCard';
import { RevealSection } from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function ArchitecturePage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { architecture } = t.pages;
  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: architecture.meta.title,
    description: architecture.meta.description,
    canonicalPath: ROUTES.architecture,
  });

  return (
    <div className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
          <div className="min-w-0">
            <SectionHeader
              as="h1"
              eyebrow={architecture.eyebrow}
              title={architecture.title}
              description={architecture.description}
            />
          </div>
          <div className="min-w-0">
            <AsciiPageHeroBanner variant="architecture" />
          </div>
        </RevealSection>

        <RevealSection delay={0.06} className="mt-10">
          <EnterpriseC4Canvas />
        </RevealSection>

        <div className="mt-14">
          <h2 className="font-display text-2xl font-bold text-[var(--ng-text-primary)]">
            {architecture.boundariesTitle}
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {architecture.boundaries.map((b) => (
              <GlassCard key={b.title} interactive className="p-6">
                <h3 className="font-display text-base font-bold text-[var(--ng-accent-text)]">
                  {b.title}
                </h3>
                <div className="mt-4 space-y-3 text-xs leading-relaxed">
                  <div
                    className={`border border-l-2 p-3 ${
                      isLight
                        ? 'border-emerald-300 border-l-emerald-600 bg-emerald-50 text-emerald-950'
                        : 'border-emerald-400/35 border-l-emerald-400 bg-emerald-500/10 text-emerald-100'
                    }`}
                  >
                    <span
                      className={`block font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em] ${
                        isLight ? 'text-emerald-800' : 'text-emerald-300'
                      }`}
                    >
                      {architecture.todayLabel}
                    </span>
                    <span className="mt-1 block">{b.current}</span>
                  </div>
                  <div className="border border-l-2 border-[var(--ng-accent-border)] border-l-[var(--ng-accent)] bg-[var(--ng-bg-tint)] p-3 text-[var(--ng-text-secondary)]">
                    <span className="block font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                      {architecture.limitLabel}
                    </span>
                    <span className="mt-1 block">{b.target}</span>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button to={ROUTES.enterprise}>{t.common.nav.deployCta}</Button>
          <Button to={ROUTES.security} variant="outline">
            {t.common.footer.links.securityPrinciples}
          </Button>
        </div>
      </div>
    </div>
  );
}
