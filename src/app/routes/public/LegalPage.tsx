import { AsciiPageHeroBanner } from '../../../components/architecture/AsciiArtPrimitives';
import { GlassCard } from '../../../components/common/GlassCard';
import { RevealSection } from '../../../components/common/MotionPrimitives';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

export default function LegalPage({ mode }: { mode: 'privacy' | 'terms' }) {
  const { t } = useI18n();
  const { legal } = t.pages;

  const title = mode === 'privacy' ? legal.privacyTitle : legal.termsTitle;
  const updated = mode === 'privacy' ? legal.privacyUpdated : legal.termsUpdated;
  const sections = mode === 'privacy' ? legal.privacySections : legal.termsSections;

  useDocumentMeta({
    title: `${title} | NoosGuard`,
    description: title,
    canonicalPath: mode === 'privacy' ? ROUTES.privacy : ROUTES.terms,
  });

  return (
    <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-3xl">
        <RevealSection>
          <span className="cf-pill inline-flex rounded-full px-3.5 py-1 font-mono-tabular text-xs font-semibold uppercase tracking-[0.1em]">
            {updated}
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-[var(--ng-text-primary)]">
            {title}
          </h1>
          <div className="mt-6">
            <AsciiPageHeroBanner variant="legal" />
          </div>
        </RevealSection>

        <div className="mt-8 space-y-5">
          {sections.map((sec) => (
            <GlassCard key={sec.heading} as="article" className="p-6">
              <h2 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
                {sec.heading}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                {sec.body}
              </p>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}
