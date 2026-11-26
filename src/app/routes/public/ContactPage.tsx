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
        <RevealSection>
          <SectionHeader
            as="h1"
            eyebrow={contact.eyebrow}
            title={contact.title}
            description={contact.description}
          />
        </RevealSection>

        <StaggerContainer className="mt-10 grid gap-5 md:grid-cols-3">
          {contact.channels.map((ch) => (
            <StaggerItem key={ch.detail}>
              <GlassCard interactive className="h-full p-5">
                <h2 className="font-display text-base font-bold text-[var(--ng-text-primary)]">
                  {ch.title}
                </h2>
                <p className="mt-2 font-mono-tabular text-xs font-semibold text-[var(--ng-accent-text)]">
                  {ch.detail}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                  {ch.note}
                </p>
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
