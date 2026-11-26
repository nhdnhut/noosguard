import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle,
  Cpu,
  LockKey,
  PlugsConnected,
  Shield,
  ShieldCheck,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import {
  AsciiLiveTelemetryMicroStrip,
  AsciiModuleBlueprint,
  useAsciiTick,
} from '../../../components/architecture/AsciiArtPrimitives';
import { Button } from '../../../components/common/Button';
import { CornerFrame } from '../../../components/common/CornerFrame';
import { GlassCard } from '../../../components/common/GlassCard';
import {
  AnimatedTabPill,
  RevealSection,
  useEffectiveReducedMotion,
} from '../../../components/common/MotionPrimitives';
import { SectionHeader } from '../../../components/common/SectionHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { ROUTES } from '../../../config/brand';
import { PRODUCT_CATALOG } from '../../../config/products';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';
import type { ProductId, ProductStatus } from '../../../types/product';

const ICONS: Record<ProductId, typeof Cpu> = {
  noosid: LockKey,
  noosai: Cpu,
  api: PlugsConnected,
  noosshield: Shield,
  noospulse: ShieldCheck,
};

export default function ProductsHubPage() {
  const { t, pick } = useI18n();
  const { hub, hubMeta } = t.products;
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProductStatus>('ALL');
  const reduce = useEffectiveReducedMotion();
  const tick = useAsciiTick(true);

  const heroModuleId =
    statusFilter === 'IN_DEVELOPMENT'
      ? 'api'
      : statusFilter === 'ROADMAP'
        ? 'noosshield'
        : statusFilter === 'AVAILABLE'
          ? Math.floor(tick / 12) % 2 === 0
            ? 'noosid'
            : 'noosai'
          : (['noosid', 'noosai', 'api', 'noosshield', 'noospulse'] as const)[
              Math.floor(tick / 14) % 5
            ];

  useDocumentMeta({
    title: hubMeta.title,
    description: hubMeta.description,
    canonicalPath: ROUTES.products,
  });

  const filtered =
    statusFilter === 'ALL'
      ? PRODUCT_CATALOG
      : PRODUCT_CATALOG.filter((item) => item.status === statusFilter);

  return (
    <div>
      <section className="px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
            <div className="min-w-0">
              <SectionHeader
                as="h1"
                eyebrow={hub.eyebrow}
                title={hub.title}
                description={hub.description}
              />
            </div>
            <div className="min-w-0">
              <AsciiModuleBlueprint moduleId={heroModuleId} />
            </div>
          </RevealSection>

          {/* Status Legend & Rounded Pill Filter */}
          <CornerFrame className="mt-8 flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono-tabular text-xs font-semibold text-[var(--ng-text-muted)]">
                {hub.statusLegendTitle}:
              </span>
              <StatusBadge variant="AVAILABLE" />
              <StatusBadge variant="IN_DEVELOPMENT" />
              <StatusBadge variant="ROADMAP" />
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter products by status">
              {(['ALL', 'AVAILABLE', 'IN_DEVELOPMENT', 'ROADMAP'] as const).map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(status)}
                    className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold ${
                      active ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
                    }`}
                  >
                    {active && (
                      <AnimatedTabPill
                        layoutId="ng-products-filter"
                        className="rounded-full bg-transparent"
                      />
                    )}
                    <span className="relative z-10">
                      {status === 'ALL' ? hub.filterAll : t.common.statuses[status]}
                    </span>
                  </button>
                );
              })}
            </div>
          </CornerFrame>

          {/* Product Grid */}
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product, index) => {
              const Icon = ICONS[product.id];
              return (
                <motion.div
                  key={product.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: reduce ? 0 : index * 0.03 }}
                  className="min-w-0"
                >
                  <GlassCard
                    as="article"
                    interactive
                    className="flex h-full flex-col justify-between p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex h-11 w-11 items-center justify-center border border-[var(--ng-accent-border)] bg-[var(--ng-bg-tint)] text-[var(--ng-accent-text)]">
                          <Icon size={20} weight="duotone" aria-hidden="true" />
                        </div>
                        <StatusBadge variant={product.status} />
                      </div>
                      <h2 className="mt-4 font-display text-xl font-bold text-[var(--ng-text-primary)]">
                        {product.name}
                      </h2>
                      <p className="mt-1 text-xs font-semibold text-[var(--ng-accent-text)]">
                        {pick(product.tagline)}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                        {pick(product.shortDescription)}
                      </p>

                      <ul className="mt-4 space-y-2 border-t border-[var(--ng-border-subtle)] pt-4 text-xs text-[var(--ng-text-secondary)]">
                        {product.capabilities.slice(0, 3).map((cap) => (
                          <li key={cap.id} className="flex items-start gap-2">
                            <CheckCircle
                              size={14}
                              weight="fill"
                              className="mt-0.5 shrink-0 text-[var(--ng-accent-text)]"
                              aria-hidden="true"
                            />
                            <span>{pick(cap.title)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4">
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
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ng-border-subtle)] pt-4">
                        <span className="font-mono-tabular text-[11px] text-[var(--ng-text-muted)]">
                          {product.releaseStage}
                        </span>
                        <Link
                          to={product.route}
                          className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[var(--ng-accent-text)] hover:underline"
                        >
                          <span>{hub.viewDetails}</span>
                          <ArrowRight size={13} weight="bold" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Architectural Link Map */}
      <section className="border-t border-[var(--ng-border-subtle)] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1200px]">
          <RevealSection>
            <CornerFrame className="p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-[var(--ng-text-primary)]">
                {hub.architectureMapTitle}
              </h2>
              <p className="mt-2 text-sm text-[var(--ng-text-muted)]">{hub.architectureMapDesc}</p>

              <div className="mt-6 grid divide-y divide-[var(--ng-border-subtle)] border border-[var(--ng-border-subtle)] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
                {PRODUCT_CATALOG.map((item, idx) => (
                  <Link
                    key={item.id}
                    to={item.route}
                    className="p-4 transition-colors hover:bg-[var(--ng-bg-elevated)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[10px] font-bold text-[var(--ng-accent-text)]">
                        0{idx + 1}
                      </span>
                      <StatusBadge variant={item.status} />
                    </div>
                    <div className="mt-2.5 font-display text-sm font-bold text-[var(--ng-text-primary)]">
                      {item.name}
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--ng-text-muted)]">
                      {pick(item.tagline)}
                    </div>
                  </Link>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button to={`${ROUTES.enterprise}#inquiry`}>{hub.requestImplementation}</Button>
                <Button to={ROUTES.adminProducts} variant="outline">
                  {hub.inspectInAdmin}
                </Button>
              </div>
            </CornerFrame>
          </RevealSection>
        </div>
      </section>
    </div>
  );
}
