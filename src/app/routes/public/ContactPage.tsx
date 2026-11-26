import {
  AsciiLiveTelemetryMicroStrip,
  AsciiPageHeroBanner,
} from '../../../components/architecture/AsciiArtPrimitives';
import { GlassCard } from '../../../components/common/GlassCard';
import {
  RevealSection,
  StaggerContainer,
  StaggerItem,
} from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { EnterpriseInquiryForm } from '../../../components/enterprise/EnterpriseInquiryForm';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

export default function ContactPage() {
  const { t } = useI18n();
  const { contact } = t.pages;

  useDocumentMeta({
    title: contact.meta.title,
    description: contact.meta.description,
    canonicalPath: ROUTES.contact,
  });

  return (
    <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-[1200px]">
        <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center">
          <div className="min-w-0">
            <SectionHeader
              as="h1"
              eyebrow={contact.eyebrow}
              title={contact.title}
              description={contact.description}
            />
          </div>
          <div className="min-w-0">
            <AsciiPageHeroBanner variant="contact" />
          </div>
        </RevealSection>

        <StaggerContainer className="mt-10 grid gap-5 md:grid-cols-3">
          {contact.channels.map((ch, idx) => (
            <StaggerItem key={ch.detail}>
              <GlassCard interactive className="flex h-full min-w-0 flex-col justify-between p-5">
                <div>
                  <h2 className="font-display text-base font-bold text-[var(--ng-text-primary)]">
                    {ch.title}
                  </h2>
                  <p className="mt-2 font-mono-tabular text-xs font-semibold text-[var(--ng-accent-text)]">
                    {ch.detail}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                    {ch.note}
                  </p>
                </div>
                <AsciiLiveTelemetryMicroStrip channel="stage" label={`CH_0${idx + 1}`} />
              </GlassCard>
            </StaggerItem>
          ))}
        </StaggerContainer>

        <RevealSection delay={0.08} className="mt-10 max-w-4xl">
          <EnterpriseInquiryForm />
        </RevealSection>
      </div>
    </section>
  );
}
