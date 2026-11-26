import { useState } from 'react';
import { ArrowLeft, CheckCircle, Info, WarningOctagon } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import { AiWindowInspector } from '../../../components/architecture/AiWindowInspector';
import {
  AsciiModuleBlueprint,
  type AsciiModuleId,
  useAsciiTick,
} from '../../../components/architecture/AsciiArtPrimitives';
import { AsciiNeuralSoftmax } from '../../../components/ascii/AsciiIllustrations';
import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { GlassCard } from '../../../components/common/GlassCard';
import { AnimatedTabPill, RevealSection } from '../../../components/common/MotionPrimitives';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { NG_WINDOW_MODEL_SPEC } from '../../../config/adminDemoData';
import { ROUTES } from '../../../config/brand';
import { PRODUCT_CATALOG } from '../../../config/products';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { usePreferences } from '../../../hooks/usePreferences';
import { useI18n } from '../../../i18n/I18nProvider';
import type { ProductId } from '../../../types/product';

function ProductProtocolAsciiTrace({
  mode,
}: {
  mode: 'noosid' | 'api' | 'noosshield' | 'noospulse';
}) {
  const tick = useAsciiTick(true);
  const spin = ['.', ':', '*', '+'][tick % 4];
  const relay = Array.from({ length: 8 }, (_, idx) => (idx === tick % 8 ? '*' : '=')).join('');
  const seq = ((0xa0 + tick) % 256).toString(16).toUpperCase().padStart(2, '0');

  const lines =
    mode === 'noosid'
      ? [
          `[${spin}] P-256 SIGN_TX#0x${seq} :: sha256(10_canonical_fields)`,
          `    ECDSA_VERIFY ==[${relay}]==> key_id#K9F2 [NON_EXTRACTABLE]`,
        ]
      : mode === 'api'
        ? [
            `[${spin}] IDEMPOTENCY_HASH#0x${seq} :: canonical_payload`,
            `    CLIENT ==[${relay}]==> GATEWAY [409 GUARD // WEBHOOK_HMAC]`,
          ]
        : [
            `[${spin}] ROADMAP_TELEMETRY#0x${seq} :: advisory_probe`,
            `    DOM_SRI + BIN_VEL ==[${relay}]==> PSP_CORE_UNTOUCHED`,
          ];

  return (
    <div
      aria-hidden="true"
      className="ng-ascii-scroll ng-ascii-console mt-4 min-w-0 overflow-x-auto px-3 py-2 font-mono-tabular text-[10px] text-[var(--ng-accent-text)]"
    >
      <pre className="ng-ascii-art leading-[1.3]">{lines.join('\n')}</pre>
    </div>
  );
}

export default function ProductDetailPage({ forcedSlug }: { forcedSlug?: ProductId }) {
  const { slug } = useParams<{ slug: string }>();
  const { t, pick } = useI18n();
  const { adminTheme } = usePreferences();
  const { hub, detailWidgets } = t.products;
  const [noosIdMode, setNoosIdMode] = useState<'individual' | 'enterprise'>('enterprise');
  const isLight = adminTheme === 'light';

  const resolvedSlug = forcedSlug ?? (slug as ProductId | undefined);
  const product = PRODUCT_CATALOG.find((item) => item.slug === resolvedSlug) ?? PRODUCT_CATALOG[0];

  useDocumentMeta({
    title: `${product.name} — ${pick(product.tagline)} | NoosGuard`,
    description: pick(product.shortDescription),
    canonicalPath: product.route,
  });

  return (
    <div>
      <section className="border-b border-[var(--ng-border-subtle)] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <Link
            to={ROUTES.products}
            className="cf-keycap inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <ArrowLeft size={14} weight="bold" aria-hidden="true" />
            <span>{hub.backToEcosystem}</span>
          </Link>

          <RevealSection className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
            <div className="min-w-0 max-w-3xl">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-3xl font-extrabold text-[var(--ng-text-primary)] sm:text-5xl">
                  {product.name}
                </h1>
                <StatusBadge variant={product.status} />
              </div>
              <p className="mt-2 font-mono-tabular text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                {pick(product.tagline)} · {product.releaseStage}
              </p>
              <p className="mt-5 text-base leading-relaxed text-[var(--ng-text-secondary)] sm:text-lg">
                {pick(product.fullDescription)}
              </p>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <Button to={`${ROUTES.enterprise}#inquiry`}>{hub.requestImplementation}</Button>
                <Button to={ROUTES.adminProducts} variant="outline">
                  {hub.inspectInAdmin}
                </Button>
              </div>
            </div>

            <div className="min-w-0">
              <AsciiModuleBlueprint moduleId={product.id as AsciiModuleId} />
            </div>
          </RevealSection>

          <GlassCard
            variant="cyan"
            className={`mt-6 px-4 py-3 text-xs ${isLight ? 'text-[#0C4A6E]' : 'text-sky-200'}`}
          >
            <span className="font-semibold">{pick(product.statusNote)}</span>
          </GlassCard>
        </div>
      </section>

      {/* Capabilities & Boundaries */}
      <section className="border-b border-[var(--ng-border-subtle)] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                {hub.capabilitiesHeading}
              </h2>
              <div className="mt-4 space-y-3">
                {product.capabilities.map((cap) => (
                  <GlassCard key={cap.id} interactive className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[var(--ng-text-primary)]">
                        {pick(cap.title)}
                      </h3>
                      <StatusBadge variant={cap.status} />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                      {pick(cap.detail)}
                    </p>
                  </GlassCard>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <GlassCard variant="amber" className="p-5">
                <div className="flex items-center gap-2 text-[var(--ng-accent-text)]">
                  <WarningOctagon size={18} weight="bold" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em]">
                    {hub.boundariesHeading}
                  </h2>
                </div>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--ng-text-secondary)]">
                  {product.boundaries.map((b) => (
                    <li key={b.en} className="flex items-start gap-2">
                      <span className="text-[var(--ng-accent-text)]">•</span>
                      <span>{pick(b)}</span>
                    </li>
                  ))}
                </ul>
              </GlassCard>

              <CornerFrame className="p-5">
                <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[var(--ng-text-primary)]">
                  {hub.audienceHeading}
                </h2>
                <ul className="mt-3 space-y-2 text-xs text-[var(--ng-text-secondary)]">
                  {product.intendedAudience.map((aud) => (
                    <li key={aud.en} className="flex items-center gap-2">
                      <CheckCircle
                        size={14}
                        weight="fill"
                        className="text-[var(--ng-accent-text)]"
                        aria-hidden="true"
                      />
                      <span>{pick(aud)}</span>
                    </li>
                  ))}
                </ul>
              </CornerFrame>
            </div>
          </div>
        </div>
      </section>

      {/* Module-Specific Technical Deep Dive */}
      <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-[1200px]">
          {product.id === 'noosid' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <CornerFrame className="p-6">
                <div
                  role="group"
                  aria-label={detailWidgets.noosid.modeToggleLabel}
                  className="inline-flex gap-1 rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-1"
                >
                  <button
                    type="button"
                    aria-pressed={noosIdMode === 'individual'}
                    onClick={() => setNoosIdMode('individual')}
                    className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                      noosIdMode === 'individual' ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
                    }`}
                  >
                    {noosIdMode === 'individual' && (
                      <AnimatedTabPill
                        layoutId="ng-noosid-perspective"
                        className="rounded-full bg-transparent"
                      />
                    )}
                    <span className="relative z-10">{detailWidgets.noosid.individualTab}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={noosIdMode === 'enterprise'}
                    onClick={() => setNoosIdMode('enterprise')}
                    className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                      noosIdMode === 'enterprise' ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
                    }`}
                  >
                    {noosIdMode === 'enterprise' && (
                      <AnimatedTabPill
                        layoutId="ng-noosid-perspective"
                        className="rounded-full bg-transparent"
                      />
                    )}
                    <span className="relative z-10">{detailWidgets.noosid.enterpriseTab}</span>
                  </button>
                </div>

                <h3 className="mt-5 font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {noosIdMode === 'individual'
                    ? detailWidgets.noosid.individualTitle
                    : detailWidgets.noosid.enterpriseTitle}
                </h3>
                <ul className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                  {(noosIdMode === 'individual'
                    ? detailWidgets.noosid.individualSteps
                    : detailWidgets.noosid.enterpriseSteps
                  ).map((step) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <CheckCircle
                        size={16}
                        weight="fill"
                        className="mt-1 shrink-0 text-[var(--ng-accent-text)]"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </CornerFrame>

              <CornerFrame className="p-6">
                <h3 className="font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {detailWidgets.noosid.canonicalTitle}
                </h3>
                <p className="mt-1.5 text-xs text-[var(--ng-text-muted)]">
                  {detailWidgets.noosid.canonicalNote}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 font-mono-tabular text-xs">
                  {detailWidgets.noosid.canonicalFields.map((field) => (
                    <div
                      key={field}
                      className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] px-3 py-2 text-[var(--ng-text-secondary)]"
                    >
                      {field}
                    </div>
                  ))}
                </div>
                <ProductProtocolAsciiTrace mode="noosid" />
              </CornerFrame>
            </div>
          )}

          {product.id === 'noosai' && (
            <div className="space-y-8">
              <CornerFrame className="p-6">
                <h2 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                  {detailWidgets.noosai.benchmarkTitle}
                </h2>
                <div
                  className={`mt-3 flex items-start gap-2.5 border border-l-2 p-3.5 text-xs leading-relaxed ${
                    isLight
                      ? 'border-amber-300 border-l-amber-600 bg-amber-50 text-amber-900'
                      : 'border-amber-400/35 border-l-amber-400 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <Info
                    size={18}
                    className={`mt-0.5 shrink-0 ${isLight ? 'text-amber-700' : 'text-amber-300'}`}
                    aria-hidden="true"
                  />
                  <p>{detailWidgets.noosai.benchmarkDisclaimer}</p>
                </div>

                <div aria-hidden="true" className="ng-ascii-console mt-5 p-4">
                  <AsciiNeuralSoftmax size="sm" caption="5 - F E A T U R E   S O F T M A X   P R O J E C T I O N" />
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
                    <span className="text-xs text-[var(--ng-text-muted)]">
                      {detailWidgets.noosai.metricsLabels.accuracy}
                    </span>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--ng-accent-text)]">
                      {NG_WINDOW_MODEL_SPEC.metrics.accuracy}
                    </div>
                  </div>
                  <div className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
                    <span className="text-xs text-[var(--ng-text-muted)]">
                      {detailWidgets.noosai.metricsLabels.baseline}
                    </span>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--ng-text-primary)]">
                      {NG_WINDOW_MODEL_SPEC.metrics.majorityBaseline}
                    </div>
                  </div>
                  <div className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
                    <span className="text-xs text-[var(--ng-text-muted)]">
                      {detailWidgets.noosai.metricsLabels.macroF1}
                    </span>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--ng-accent-text)]">
                      {NG_WINDOW_MODEL_SPEC.metrics.macroF1}
                    </div>
                  </div>
                  <div className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
                    <span className="text-xs text-[var(--ng-text-muted)]">
                      {detailWidgets.noosai.metricsLabels.precision}
                    </span>
                    <div
                      className={`mt-1 font-mono-tabular text-2xl font-bold ${
                        isLight ? 'text-emerald-700' : 'text-emerald-400'
                      }`}
                    >
                      {NG_WINDOW_MODEL_SPEC.metrics.reviewPrecision}
                    </div>
                  </div>
                  <div className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
                    <span className="text-xs text-[var(--ng-text-muted)]">
                      {detailWidgets.noosai.metricsLabels.recall}
                    </span>
                    <div className="mt-1 font-mono-tabular text-2xl font-bold text-[var(--ng-accent-text)]">
                      {NG_WINDOW_MODEL_SPEC.metrics.reviewRecall}
                    </div>
                  </div>
                  <div className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4">
                    <span className="text-xs text-[var(--ng-text-muted)]">
                      {detailWidgets.noosai.metricsLabels.missedBreakdown}
                    </span>
                    <div className="mt-1 font-mono-tabular text-sm font-bold text-[var(--ng-text-primary)]">
                      {NG_WINDOW_MODEL_SPEC.metrics.reviewMissedTotal} (
                      {NG_WINDOW_MODEL_SPEC.metrics.reviewMissedAsNormal} normal /{' '}
                      {NG_WINDOW_MODEL_SPEC.metrics.reviewMissedAsTechnical} technical)
                    </div>
                  </div>
                </div>
              </CornerFrame>

              <AiWindowInspector />
            </div>
          )}

          {product.id === 'api' && (
            <CornerFrame className="p-6">
              <h2 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                {detailWidgets.api.contractTitle}
              </h2>
              <p className="mt-2 text-xs text-[var(--ng-text-muted)]">
                {detailWidgets.api.contractNote}
              </p>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--ng-border-subtle)] font-mono-tabular text-[var(--ng-text-muted)]">
                      <th className="py-2.5 pr-4">Operation (`op`)</th>
                      <th className="py-2.5 pr-4">Responsibility</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailWidgets.api.operations.map((row) => (
                      <tr key={row.op} className="border-b border-[var(--ng-border-subtle)]">
                        <td className="py-3 pr-4 font-mono-tabular font-bold text-[var(--ng-accent-text)]">
                          {row.op}
                        </td>
                        <td className="py-3 pr-4 text-[var(--ng-text-secondary)]">
                          {row.purpose}
                        </td>
                        <td className="py-3">
                          <StatusBadge variant={row.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ProductProtocolAsciiTrace mode="api" />
            </CornerFrame>
          )}

          {(product.id === 'noosshield' || product.id === 'noospulse') && (
            <CornerFrame className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                  {detailWidgets.shieldPulse.roadmapTitle}
                </h2>
                <StatusBadge variant="ROADMAP" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                {detailWidgets.shieldPulse.roadmapNotice}
              </p>

              <h3 className="mt-6 font-display text-sm font-bold uppercase tracking-[0.08em] text-[var(--ng-text-primary)]">
                {detailWidgets.shieldPulse.layersTitle}
              </h3>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                {product.capabilities.map((cap, i) => (
                  <div
                    key={cap.id}
                    className="border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4"
                  >
                    <span className="font-mono-tabular text-xs font-bold text-[var(--ng-accent-text)]">
                      LAYER 0{i + 1}
                    </span>
                    <h4 className="mt-1.5 font-display text-sm font-bold text-[var(--ng-text-primary)]">
                      {pick(cap.title)}
                    </h4>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-muted)]">
                      {pick(cap.detail)}
                    </p>
                  </div>
                ))}
              </div>
              <ProductProtocolAsciiTrace mode={product.id === 'noospulse' ? 'noospulse' : 'noosshield'} />
            </CornerFrame>
          )}
        </div>
      </section>
    </div>
  );
}
