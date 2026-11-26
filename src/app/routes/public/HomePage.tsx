import { useState } from 'react';
import {
  ArrowRight,
  Buildings,
  CheckCircle,
  Cpu,
  Cube,
  LockKey,
  PlugsConnected,
  Shield,
  ShieldCheck,
  UsersThree,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { AiWindowInspector } from '../../../components/architecture/AiWindowInspector';
import { AsciiExplainableAiObservatory } from '../../../components/ascii/AsciiExplainableAiObservatory';
import {
  AsciiBrainCortex,
  AsciiCryptoLock,
  AsciiGuardianScale,
} from '../../../components/ascii/AsciiEmblems';
import {
  AsciiProcessFlow,
  AsciiTriageSignature,
} from '../../../components/ascii/AsciiIllustrations';
import {
  AsciiBentoLiveTerminal,
  AsciiLivePipelineBus,
  AsciiLiveTelemetryMicroStrip,
  type AsciiModuleId,
  AsciiModuleBlueprint,
  AsciiSectionDividerRibbon,
  AsciiStageWings,
} from '../../../components/architecture/AsciiArtPrimitives';
import { FragmentedVsUnifiedDiagram } from '../../../components/architecture/FragmentedVsUnifiedDiagram';
import { TrustNetworkHeroDiagram } from '../../../components/architecture/TrustNetworkHeroDiagram';
import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { AnimatedTabPill, RevealSection } from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ROUTES } from '../../../config/brand';
import { PRODUCT_CATALOG } from '../../../config/products';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';
import type { ProductId } from '../../../types/product';

const PRODUCT_ICONS: Record<ProductId, typeof Cpu> = {
  noosid: LockKey,
  noosai: Cpu,
  api: PlugsConnected,
  noosshield: Shield,
  noospulse: ShieldCheck,
};

export default function HomePage() {
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const { home } = t;
  const [activeApproachId, setActiveApproachId] = useState<string>(
    home.approach.cards[0]?.id ?? 'noosid',
  );

  const isLight = adminTheme === 'light';

  useDocumentMeta({
    title: home.meta.title,
    description: home.meta.description,
    canonicalPath: ROUTES.home,
  });

  const activeApproach =
    home.approach.cards.find((c) => c.id === activeApproachId) ?? home.approach.cards[0];

  return (
    <div className="pb-14">
      {/* SECTION 1 — CLOUDFLARE-STYLE LIGHT-BLUE PIXEL-GRID HERO STAGE */}
      <section className="px-4 pt-4 pb-14 sm:px-6 lg:px-8 lg:pb-20">
        <CornerFrame
          surfaceClassName="cf-sky-stage"
          borderClassName={isLight ? 'border-[#93C5FD]' : 'border-sky-300/40'}
          className="mx-auto max-w-[1320px]"
        >
          <div className="relative overflow-hidden px-6 py-14 text-center sm:py-24 lg:py-28">
            <AsciiStageWings />
            <div className="relative z-10 mx-auto max-w-3xl">
              <span className="cf-stage-badge inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.12em] backdrop-blur-xs">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${isLight ? 'bg-[#0284C7]' : 'bg-[#E0F2FE]'}`}
                  aria-hidden="true"
                />
                {home.hero.eyebrow}
              </span>

              <h1 className="cf-stage-heading mt-6 font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl lg:text-[3.75rem] lg:leading-[1.06]">
                {home.hero.headline}
              </h1>

              <p className="cf-stage-body mx-auto mt-6 max-w-2xl text-base leading-relaxed sm:text-lg">
                {home.hero.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Button variant="white" to={`${ROUTES.enterprise}#inquiry`}>
                  <span>{home.hero.primaryCta}</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </Button>
                <Button variant="outlineLight" to={ROUTES.platform}>
                  {home.hero.secondaryCta}
                </Button>
              </div>

              <div className="cf-stage-badge mt-7 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium">
                <ShieldCheck
                  size={15}
                  weight="fill"
                  className={`shrink-0 ${isLight ? 'text-[#0284C7]' : 'text-[#E0F2FE]'}`}
                  aria-hidden="true"
                />
                <span>{home.hero.boundaryPill}</span>
              </div>
            </div>
          </div>
        </CornerFrame>
      </section>

      {/* SECTION 2 — ASCII EARTH TRUST SPHERE + 3-COLUMN CORNER-PINNED MATRIX */}
      <AsciiSectionDividerRibbon variant="crypto" />
      <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-18">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              align="center"
              eyebrow={home.hero.diagram.title}
              title={home.hero.diagram.subtitle}
            />
          </RevealSection>

          <RevealSection delay={0.05} className="mt-10">
            <TrustNetworkHeroDiagram />
          </RevealSection>

          {/* 3-Column Architectural Grid with Corner Nodes */}
          <CornerFrame className="mt-8">
            <dl className="grid divide-y divide-[var(--ng-border-subtle)] md:grid-cols-3 md:divide-x md:divide-y-0">
              {home.hero.trustPoints.map((pt, idx) => (
                <div key={pt.label} className="flex min-w-0 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                        {pt.label}
                      </dt>
                      <span className="font-mono-tabular text-[11px] text-[var(--ng-text-muted)]">
                        0{idx + 1}
                      </span>
                    </div>
                    <dd className="mt-2 font-display text-base font-bold text-[var(--ng-text-primary)]">
                      {pt.value}
                    </dd>
                    <dd className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                      {pt.detail}
                    </dd>
                    <div aria-hidden="true" className="ng-ascii-console mt-4 p-2.5">
                      {idx === 0 && (
                        <AsciiCryptoLock compact size="xs" caption="P - 2 5 6   ·   K E Y   L O C K" />
                      )}
                      {idx === 1 && (
                        <AsciiBrainCortex compact size="xs" caption="N O O S A I   ·   B R A I N" />
                      )}
                      {idx === 2 && (
                        <AsciiGuardianScale compact size="xs" caption="H I T L   ·   G U A R D I A N" />
                      )}
                    </div>
                  </div>
                  <AsciiLiveTelemetryMicroStrip
                    channel={idx === 0 ? 'p256' : idx === 1 ? 'brain' : 'shield'}
                    label={`0${idx + 1}`}
                  />
                </div>
              ))}
            </dl>
          </CornerFrame>
        </div>
      </section>

      {/* SECTION 3 — 50/50 OPERATIONAL SILOS VS LIGHT-BLUE UNIFIED SPLIT + 3 TRIAGE SITUATIONS */}
      <AsciiSectionDividerRibbon variant="triage" />
      <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-18">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              align="center"
              eyebrow={home.problem.eyebrow}
              title={home.problem.title}
              description={home.problem.description}
            />
          </RevealSection>

          <RevealSection delay={0.05} className="mt-10">
            <FragmentedVsUnifiedDiagram />
          </RevealSection>

          <div className="mt-10">
            <h3 className="mb-4 font-display text-lg font-bold text-[var(--ng-text-primary)]">
              {home.problem.situationsTitle}
            </h3>
            <CornerFrame>
              <div className="grid divide-y divide-[var(--ng-border-subtle)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                {home.problem.situations.map((item) => (
                  <article key={item.key} className="flex min-w-0 flex-col justify-between p-6">
                    <div>
                      <StatusBadge variant={item.key} />
                      <h4 className="mt-4 font-display text-lg font-bold text-[var(--ng-text-primary)]">
                        {item.title}
                      </h4>
                      <p className="mt-2.5 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                        {item.description}
                      </p>
                    </div>
                    <div className="mt-4">
                      <AsciiTriageSignature variant={item.key} />
                      <p className="mt-3.5 border-t border-[var(--ng-border-subtle)] pt-3 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                        {item.riskIfConfused}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </CornerFrame>
          </div>
        </div>
      </section>

      {/* SECTION 4 — TABBED PLATFORM, INLINE PIPELINE & 5-STAGE DEPLOYMENT MATRIX */}
      <AsciiSectionDividerRibbon variant="pipeline" />
      <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-18">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              align="center"
              eyebrow={home.approach.eyebrow}
              title={home.approach.title}
              description={home.approach.description}
            />
          </RevealSection>

          {/* Centered Tablist Bar */}
          <div className="mt-8 flex justify-center">
            <div
              role="tablist"
              aria-label={home.approach.eyebrow}
              className="inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)] p-1.5"
            >
              {home.approach.cards.map((card, idx) => {
                const isSelected = card.id === activeApproach?.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveApproachId(card.id)}
                    className={`min-h-[40px] cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold ${
                      isSelected ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
                    }`}
                  >
                    {isSelected && (
                      <AnimatedTabPill
                        layoutId="ng-approach-tab"
                        className="rounded-full bg-transparent"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-2">
                      <span className="font-mono-tabular opacity-75">0{idx + 1}</span>
                      <span>{card.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Framed Architectural Showcase + 5-Stage Grid */}
          <CornerFrame className="mt-6">
            {activeApproach && (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-6 border-b border-[var(--ng-border-subtle)] p-6 sm:p-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.2fr)] lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                      {activeApproach.name}
                    </h3>
                    <StatusBadge variant={activeApproach.status} />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                    {activeApproach.valueProp}
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-[var(--ng-text-secondary)]">
                    {activeApproach.capabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2">
                        <CheckCircle
                          size={14}
                          weight="fill"
                          className="mt-0.5 shrink-0 text-[var(--ng-accent-text)]"
                          aria-hidden="true"
                        />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Button to={activeApproach.to}>{activeApproach.ctaLabel}</Button>
                    <Button variant="outline" to={`${ROUTES.enterprise}#inquiry`}>
                      {home.deployment.cta}
                    </Button>
                  </div>
                </div>

                {/* Living Process Topology + Dynamic ASCII Module Blueprint */}
                <div className="min-w-0 space-y-4">
                  <div className="ng-ascii-console p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between font-mono-tabular text-[11px]">
                      <span className="text-[var(--ng-text-muted)]">Customer App & Devices</span>
                      <span className="font-semibold text-[var(--ng-accent-text)]">
                        Core Banking / PSP
                      </span>
                    </div>
                    <AsciiProcessFlow
                      mode="platform"
                      activeStage={Math.max(
                        0,
                        home.approach.cards.findIndex((c) => c.id === activeApproach.id),
                      )}
                      status={
                        activeApproach.status === 'ROADMAP'
                          ? 'warning'
                          : activeApproach.status === 'AVAILABLE'
                            ? 'ok'
                            : 'active'
                      }
                      caption="T R U S T   ·   O R C H E S T R A T I O N"
                    />
                    <div className="mt-3">
                      <AsciiLivePipelineBus
                        mode="six-step"
                        activeStepIndex={Math.max(
                          1,
                          home.approach.cards.findIndex((c) => c.id === activeApproach.id) + 1,
                        )}
                      />
                    </div>
                    <p className="mt-3 text-center font-mono-tabular text-[11px] text-[var(--ng-text-muted)]">
                      {home.deployment.nonReplacementNote}
                    </p>
                  </div>

                  <AsciiModuleBlueprint moduleId={activeApproach.id as AsciiModuleId} />
                </div>
              </div>
            )}

            {/* 5-Column Stage Matrix */}
            <div className="grid divide-y divide-[var(--ng-border-subtle)] md:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
              {home.deployment.stages.map((stage) => (
                <div key={stage.step} className="flex min-w-0 flex-col justify-between p-5">
                  <div>
                    <span className="font-mono-tabular text-xs font-bold text-[var(--ng-accent-text)]">
                      STAGE {stage.step}
                    </span>
                    <h4 className="mt-1.5 font-display text-sm font-bold text-[var(--ng-text-primary)]">
                      {stage.title}
                    </h4>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                      {stage.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {stage.modules.map((mod) => (
                        <span
                          key={mod}
                          className="rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-elevated)] px-2.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ng-text-secondary)]"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                    <AsciiLiveTelemetryMicroStrip channel="stage" label={`S${stage.step}`} />
                  </div>
                </div>
              ))}
            </div>
          </CornerFrame>
        </div>
      </section>

      {/* SECTION 5 — CLOUDFLARE ASYMMETRIC BENTO GRID + LIVE AI MATCHING WORKBENCH + PRODUCTS */}
      <AsciiSectionDividerRibbon variant="governance" />
      <section className="px-4 py-12 sm:px-6 lg:px-8 lg:py-18">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <SectionHeader
              align="center"
              eyebrow={home.productsSection.eyebrow}
              title={home.productsSection.title}
              description={home.productsSection.description}
            />
          </RevealSection>

          {/* Bento Row 1: Wide Deployment Pipeline Card (Left) + Sky-Blue Ecosystem Card (Right) */}
          <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <CornerFrame className="flex min-w-0 flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--ng-accent-border)] bg-[var(--ng-bg-tint)]">
                    <img
                      src={isLight ? '/noos-mark-sky-deep.png' : '/noos-mark-sky.png'}
                      alt=""
                      aria-hidden="true"
                      className="h-5 w-auto"
                    />
                  </div>
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                    01–04 · ENTERPRISE INTEGRATION
                  </span>
                </div>

                <h3 className="mt-3 font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {home.deployment.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ng-text-muted)]">
                  {home.deployment.description}
                </p>

                <div className="mt-5 border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] divide-y divide-[var(--ng-border-subtle)]">
                  {home.deployment.stages.slice(0, 4).map((st, idx) => (
                    <div
                      key={st.step}
                      className="flex items-center justify-between gap-3 px-3.5 py-2 font-mono-tabular text-xs"
                    >
                      <span className="font-semibold text-[var(--ng-accent-text)]">
                        {st.step} · {st.modules[0] ?? 'NoosGuard'}
                      </span>
                      <span className="hidden text-[var(--ng-text-muted)] sm:inline">{st.title}</span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold ${
                          isLight ? 'text-emerald-700' : 'text-emerald-400'
                        }`}
                      >
                        {idx === 0 ? 'Active' : 'Ready'}
                        <CheckCircle size={13} weight="fill" aria-hidden="true" />
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <AsciiBentoLiveTerminal mode="deploy-relay" />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--ng-border-subtle)] pt-4">
                {home.deployment.integrationTargets.map((target) => (
                  <span
                    key={target}
                    className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-elevated)] px-2.5 py-1 font-mono-tabular text-[11px] text-[var(--ng-text-secondary)]"
                  >
                    {target}
                  </span>
                ))}
              </div>
            </CornerFrame>

            {/* Square Corner-Pinned Sky-Blue Ecosystem Panel */}
            <CornerFrame
              surfaceClassName="cf-stage-feature"
              borderClassName={isLight ? 'border-[#38BDF8]' : 'border-sky-300/45'}
              className="flex min-w-0 flex-col justify-between p-6 sm:p-8"
            >
              <div>
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] ${
                      isLight ? 'text-[#075985]' : 'text-sky-100'
                    }`}
                  >
                    <UsersThree size={16} weight="bold" aria-hidden="true" />
                    <span>{home.ecosystem.amazooCard.role}</span>
                  </span>
                  <div className="mt-2">
                    <StatusBadge
                      variant="DEMO"
                      surface={isLight ? 'light' : 'dark'}
                      customLabel={home.ecosystem.amazooCard.badge}
                    />
                  </div>
                </div>
                <h3 className="cf-stage-heading mt-4 font-display text-2xl font-bold">
                  {home.ecosystem.amazooCard.name}
                </h3>
                <p className="cf-stage-body mt-2.5 text-sm leading-relaxed">
                  {home.ecosystem.amazooCard.description}
                </p>
              </div>

              <div className="mt-6 space-y-4">
                <AsciiBentoLiveTerminal mode="amazoo-sandbox" />
                <div
                  className={`border border-l-2 p-3.5 text-xs leading-relaxed ${
                    isLight
                      ? 'border-[#0284C7]/30 border-l-[#0284C7] bg-white/85 text-[#082F49]'
                      : 'border-sky-200/30 border-l-sky-200 bg-[#062840]/58 text-sky-50'
                  }`}
                >
                  {home.ecosystem.amazooCard.scopeBoundary}
                </div>
                <Button variant="white" to={ROUTES.ecosystem} className="w-full">
                  <span>{home.ecosystem.title}</span>
                  <ArrowRight size={15} weight="bold" aria-hidden="true" />
                </Button>
              </div>
            </CornerFrame>
          </div>

          {/* Bento Row 2: Narrow Security Governance Card (Left) + Wide AI Telemetry Card (Right) */}
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
            <CornerFrame className="flex min-w-0 flex-col justify-between p-6 sm:p-8">
              <div>
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                  {home.securityPrinciples.eyebrow}
                </span>
                <h3 className="mt-2 font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {home.securityPrinciples.title}
                </h3>
                <ul className="mt-4 space-y-2.5 text-xs text-[var(--ng-text-secondary)]">
                  {home.securityPrinciples.principles.map((pr, idx) => (
                    <li key={pr.title} className="flex items-start gap-2">
                      <span className="font-mono-tabular font-bold text-[var(--ng-accent-text)]">
                        0{idx + 1}
                      </span>
                      <span>
                        <strong className="text-[var(--ng-text-primary)]">{pr.title}:</strong>{' '}
                        {pr.detail}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  <AsciiBentoLiveTerminal mode="zero-trust-radar" />
                </div>
              </div>

              <div className="mt-6 space-y-3 border-t border-[var(--ng-border-subtle)] pt-4">
                <p className="text-[11px] leading-relaxed text-[var(--ng-text-muted)]">
                  {home.securityPrinciples.regulatoryNote}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" to={ROUTES.architecture} className="text-xs">
                    {home.securityPrinciples.architectureLink}
                  </Button>
                  <Button variant="primary" to={ROUTES.security} className="text-xs">
                    {home.securityPrinciples.securityLink}
                  </Button>
                </div>
              </div>
            </CornerFrame>

            <CornerFrame className="flex min-w-0 flex-col justify-between p-6 sm:p-8">
              <div>
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                  {home.aiSection.eyebrow}
                </span>
                <h3 className="mt-2 font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {home.aiSection.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ng-text-muted)]">
                  {home.aiSection.description}
                </p>

                {/* Interactive Explainable AI & HITL Observatory + Guardrail Matrix */}
                <div className="mt-5 space-y-3">
                  <AsciiExplainableAiObservatory />

                  <div className="grid border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] divide-y divide-[var(--ng-border-subtle)] font-mono-tabular text-[10.5px] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <div className="p-3">
                      <div className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                        CALIBRATION
                      </div>
                      <div className="mt-1 font-semibold text-[var(--ng-text-primary)]">
                        Softmax T = 1.25 · 3 Classes
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                        SAMPLE GUARD
                      </div>
                      <div className="mt-1 font-semibold text-[var(--ng-text-primary)]">
                        Lock &lt; 5 Signed Orders
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                        GOVERNANCE
                      </div>
                      <div className="mt-1 font-semibold text-[var(--ng-text-primary)]">
                        15m Snapshot · Human Approval
                      </div>
                    </div>
                  </div>

                  <p className="px-1 text-xs font-medium text-[var(--ng-text-secondary)]">
                    ↳{' '}
                    <span className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-elevated)] px-1.5 py-0.5 font-mono-tabular text-[var(--ng-text-primary)]">
                      normal / review / technical
                    </span>{' '}
                    → {home.aiSection.accountabilityStatement}
                  </p>
                </div>
              </div>

              {/* Flush 5-Column Square HITL Step Matrix */}
              <div className="mt-5 grid border border-[var(--ng-border-strong)] bg-[var(--ng-bg-inset)] divide-y divide-[var(--ng-border-subtle)] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
                {home.aiSection.hitlSteps.map((step) => (
                  <div key={step.step} className="p-3">
                    <span className="font-mono-tabular text-[10px] font-bold text-[var(--ng-accent-text)]">
                      {step.step}
                    </span>
                    <div className="mt-1 text-xs font-bold text-[var(--ng-text-primary)]">
                      {step.title}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[var(--ng-text-muted)]">
                      {step.actor}
                    </div>
                  </div>
                ))}
              </div>
            </CornerFrame>
          </div>

          {/* Interactive AI Triage & Continuous Matching Simulator */}
          <div className="mt-8">
            <AiWindowInspector />
          </div>

          {/* Product Catalog + Industry Sectors inside Corner-Pinned Matrices */}
          <div className="mt-12 space-y-8">
            <CornerFrame>
              <div className="border-b border-[var(--ng-border-subtle)] px-6 py-4">
                <h3 className="font-display text-base font-bold text-[var(--ng-text-primary)]">
                  {home.productsSection.title}
                </h3>
              </div>
              <div className="grid divide-y divide-[var(--ng-border-subtle)] md:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
                {PRODUCT_CATALOG.map((product) => {
                  const Icon = PRODUCT_ICONS[product.id] ?? Cube;
                  return (
                    <article
                      key={product.id}
                      className="flex min-w-0 flex-col justify-between p-5 transition-colors hover:bg-[var(--ng-bg-elevated)]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex h-8 w-8 items-center justify-center border border-[var(--ng-accent-border)] bg-[var(--ng-bg-tint)] text-[var(--ng-accent-text)]">
                            <Icon size={17} weight="duotone" aria-hidden="true" />
                          </span>
                          <StatusBadge variant={product.status} />
                        </div>
                        <h4 className="mt-3 font-display text-base font-bold text-[var(--ng-text-primary)]">
                          {product.name}
                        </h4>
                        <p className="mt-1 text-[11px] font-medium text-[var(--ng-accent-text)]">
                          {pick(product.tagline)}
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                          {pick(product.shortDescription)}
                        </p>
                      </div>
                      <div>
                        <AsciiLiveTelemetryMicroStrip
                          channel={
                            product.id === 'noosid'
                              ? 'p256'
                              : product.id === 'noosai'
                                ? 'brain'
                                : product.id === 'api'
                                  ? 'zero-replace'
                                  : product.id === 'noosshield'
                                    ? 'shield'
                                    : 'pulse'
                          }
                          label={product.id.toUpperCase()}
                        />
                        <Link
                          to={product.route}
                          className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline"
                        >
                          <span>{home.productsSection.learnMore}</span>
                          <ArrowRight size={13} weight="bold" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </CornerFrame>

            <CornerFrame>
              <div className="border-b border-[var(--ng-border-subtle)] px-6 py-4">
                <h3 className="font-display text-base font-bold text-[var(--ng-text-primary)]">
                  {home.whoWeServe.title}
                </h3>
              </div>
              <div className="grid divide-y divide-[var(--ng-border-subtle)] md:grid-cols-2 lg:divide-x">
                {home.whoWeServe.industries.map((ind, idx) => (
                  <article key={ind.id} className="flex min-w-0 flex-col justify-between p-6">
                    <div>
                      <div className="flex items-center gap-2 text-[var(--ng-accent-text)]">
                        <Buildings size={18} weight="duotone" aria-hidden="true" />
                        <h4 className="font-display text-base font-bold text-[var(--ng-text-primary)]">
                          {ind.title}
                        </h4>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                        {ind.summary}
                      </p>
                    </div>
                    <div className="mt-3">
                      <AsciiLiveTelemetryMicroStrip
                        channel={(['shield', 'brain', 'earth', 'zero-replace'] as const)[idx % 4]}
                        label={ind.id.toUpperCase()}
                      />
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {ind.relevantModules.map((mod) => (
                          <span
                            key={mod}
                            className="cf-pill rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold"
                          >
                            {mod}
                          </span>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </CornerFrame>
          </div>
        </div>
      </section>

      {/* SECTION 6 — CLOUDFLARE LIGHT-BLUE BOTTOM CALLOUT STAGE + FLOATING TILES + TICKER */}
      <AsciiSectionDividerRibbon variant="ecosystem" />
      <section className="px-4 pt-4 sm:px-6 lg:px-8">
        <CornerFrame
          surfaceClassName="cf-sky-stage"
          borderClassName={isLight ? 'border-[#93C5FD]' : 'border-sky-300/40'}
          className="mx-auto max-w-[1320px]"
        >
          <div className="relative overflow-hidden">
            <AsciiStageWings variant="cta" />

            <div className="relative z-10 mx-auto max-w-2xl px-6 py-20 text-center sm:py-24">
              <h2 className="cf-stage-heading font-display text-3xl font-extrabold tracking-[-0.025em] sm:text-5xl">
                {home.finalCta.title}
              </h2>
              <p className="cf-stage-body mx-auto mt-4 max-w-xl text-base leading-relaxed">
                {home.finalCta.description}
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3.5">
                <Button variant="white" to={`${ROUTES.enterprise}#inquiry`}>
                  <span>{home.finalCta.primaryCta}</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </Button>
                <Button variant="outlineLight" to={ROUTES.contact}>
                  {home.finalCta.secondaryCta}
                </Button>
              </div>
            </div>

            {/* Bottom Stage Ticker Strip */}
            <div className="cf-stage-ticker relative z-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 px-6 py-3.5 font-mono-tabular text-[11px] font-medium">
              <span className="inline-flex items-center gap-1.5">
                <LockKey size={13} aria-hidden="true" />
                ECDSA P-256 · Extractable=false Sandbox
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Cpu size={13} aria-hidden="true" />
                ng-window-v1 Explainable Margin Scoring
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={13} aria-hidden="true" />
                Human-in-the-Loop Policy Snapshots
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PlugsConnected size={13} aria-hidden="true" />
                Non-Replacement Complementary Trust Layer
              </span>
            </div>
          </div>
        </CornerFrame>
      </section>
    </div>
  );
}
