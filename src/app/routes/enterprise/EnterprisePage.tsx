import { ArrowRight, ShieldCheck } from '@phosphor-icons/react';
import { AsciiEnterpriseMeshArt } from '../../../components/architecture/AsciiArtPrimitives';
import { DeploymentStageStepper } from '../../../components/architecture/DeploymentStageStepper';
import { EnterpriseC4Canvas } from '../../../components/architecture/EnterpriseC4Canvas';
import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { GlassCard } from '../../../components/common/GlassCard';
import {
  RevealSection,
  StaggerContainer,
  StaggerItem,
} from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { EnterpriseInquiryForm } from '../../../components/enterprise/EnterpriseInquiryForm';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';

export default function EnterprisePage() {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const { enterprise } = t;
  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: enterprise.meta.title,
    description: enterprise.meta.description,
    canonicalPath: ROUTES.enterprise,
  });

  return (
    <div>
      {/* Enterprise Hero Inset Stage */}
      <section className="px-4 pt-4 pb-14 sm:px-6 lg:px-8">
        <CornerFrame
          surfaceClassName="cf-sky-stage"
          borderClassName={isLight ? 'border-[#93C5FD]' : 'border-sky-300/40'}
          className="mx-auto max-w-[1320px]"
        >
          <div className="overflow-hidden px-6 py-16 sm:px-10 sm:py-20">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] lg:items-center">
              <div className="min-w-0 max-w-3xl">
                <span className="cf-stage-badge inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.1em]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isLight ? 'bg-[#0284C7]' : 'bg-[#E0F2FE]'}`}
                    aria-hidden="true"
                  />
                  {enterprise.hero.eyebrow}
                </span>
                <h1 className="cf-stage-heading mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
                  {enterprise.hero.title}
                </h1>
                <p className="cf-stage-body mt-5 text-base leading-relaxed sm:text-lg">
                  {enterprise.hero.description}
                </p>
                <div className="mt-7 flex flex-wrap gap-3.5">
                  <Button variant="white" href="#inquiry">
                    <span>{enterprise.hero.primaryCta}</span>
                    <ArrowRight size={16} weight="bold" aria-hidden="true" />
                  </Button>
                  <Button variant="outlineLight" href="#workflow">
                    {enterprise.hero.secondaryCta}
                  </Button>
                </div>
                <div className="cf-stage-badge mt-5 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium">
                  <ShieldCheck
                    size={16}
                    weight="fill"
                    className={`shrink-0 ${isLight ? 'text-[#0284C7]' : 'text-[#E0F2FE]'}`}
                    aria-hidden="true"
                  />
                  <span>{enterprise.hero.nonReplacementBadge}</span>
                </div>
              </div>

              <div className="min-w-0">
                <AsciiEnterpriseMeshArt />
              </div>
            </div>
          </div>
        </CornerFrame>
      </section>

      {/* Enterprise Architecture (5-Layer Interactive C4 Canvas) */}
      <section className="border-t border-[var(--ng-border-subtle)] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              eyebrow={enterprise.architecture.eyebrow}
              title={enterprise.architecture.title}
              description={enterprise.architecture.description}
            />
          </RevealSection>
          <RevealSection delay={0.06} className="mt-8">
            <EnterpriseC4Canvas />
          </RevealSection>
        </div>
      </section>

      {/* Conceptual Deployment Models */}
      <section className="border-t border-[var(--ng-border-subtle)] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              eyebrow={enterprise.models.eyebrow}
              title={enterprise.models.title}
              description={enterprise.models.description}
            />
          </RevealSection>

          <StaggerContainer className="mt-10 grid gap-5 md:grid-cols-2">
            {enterprise.models.items.map((model) => (
              <StaggerItem key={model.title}>
                <GlassCard
                  as="article"
                  interactive
                  className="flex h-full flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
                        {model.title}
                      </h3>
                      <StatusBadge variant={model.status} />
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                      {model.description}
                    </p>
                  </div>
                  <p className="mt-4 border-t border-[var(--ng-border-subtle)] pt-3 text-xs font-semibold text-[var(--ng-accent-text)]">
                    {model.fitFor}
                  </p>
                </GlassCard>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* Interactive 5-Stage Integration Workflow */}
      <section
        id="workflow"
        className="border-t border-[var(--ng-border-subtle)] px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      >
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              eyebrow={enterprise.workflow.eyebrow}
              title={enterprise.workflow.title}
              description={enterprise.workflow.description}
            />
          </RevealSection>
          <RevealSection delay={0.06} className="mt-8">
            <DeploymentStageStepper />
          </RevealSection>
        </div>
      </section>

      {/* Enterprise Inquiry Form */}
      <section
        id="inquiry"
        className="border-t border-[var(--ng-border-subtle)] px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
      >
        <div className="mx-auto max-w-4xl">
          <RevealSection>
            <SectionHeader
              eyebrow={enterprise.inquiry.eyebrow}
              title={enterprise.inquiry.title}
              description={enterprise.inquiry.description}
            />
          </RevealSection>
          <RevealSection delay={0.06} className="mt-8">
            <EnterpriseInquiryForm />
          </RevealSection>
        </div>
      </section>
    </div>
  );
}
