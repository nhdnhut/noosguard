import {
  CheckCircle,
  Compass,
  Flask,
  GearSix,
  WarningDiamond,
  WarningOctagon,
} from '@phosphor-icons/react';
import { useI18n } from '../../i18n/I18nProvider';
import type { ProductStatus } from '../../types/product';

export type BadgeVariant = ProductStatus | 'DEMO' | 'normal' | 'review' | 'technical';

interface StatusBadgeProps {
  variant: BadgeVariant;
  surface?: 'dark' | 'light';
  customLabel?: string;
  className?: string;
}

/* Status by palette law, from tokens (theme-aware without a prop). */
const STYLES: Record<BadgeVariant, string> = {
  AVAILABLE: 'border-[var(--ng-status-available-border)] bg-[var(--ng-status-available-bg)] text-[var(--ng-status-available-text)]',
  normal: 'border-[var(--ng-status-available-border)] bg-[var(--ng-status-available-bg)] text-[var(--ng-status-available-text)]',
  IN_DEVELOPMENT: 'border-[var(--ng-status-dev-border)] bg-[var(--ng-status-dev-bg)] text-[var(--ng-status-dev-text)]',
  ROADMAP: 'border-[var(--ng-status-roadmap-border)] bg-[var(--ng-status-roadmap-bg)] text-[var(--ng-status-roadmap-text)]',
  DEMO: 'border-[var(--ng-ai)] bg-[var(--ng-ai-tint)] text-[var(--ng-ai)]',
  review: 'border-[var(--ng-review)] bg-[var(--ng-review-tint)] text-[var(--ng-review)]',
  technical: 'border-[var(--ng-deny)] bg-[var(--ng-deny-tint)] text-[var(--ng-deny)]',
};

export function StatusBadge({
  variant,
  surface,
  customLabel,
  className = '',
}: StatusBadgeProps) {
  const { t } = useI18n();
  void surface;
  const label = customLabel ?? t.common.statuses[variant];
  const palette = STYLES[variant];

  const renderIcon = () => {
    const props = { size: 13, weight: 'bold' as const, 'aria-hidden': true as const };
    switch (variant) {
      case 'AVAILABLE':
      case 'normal':
        return <CheckCircle {...props} />;
      case 'IN_DEVELOPMENT':
        return <GearSix {...props} />;
      case 'ROADMAP':
        return <Compass {...props} />;
      case 'review':
        return <WarningDiamond {...props} />;
      case 'technical':
        return <WarningOctagon {...props} />;
      case 'DEMO':
        return <Flask {...props} />;
    }
  };

  const wrapRule = customLabel
    ? 'max-w-full whitespace-normal text-left leading-snug py-1'
    : 'shrink-0 whitespace-nowrap py-0.5';

  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 font-display text-[11px] font-semibold uppercase tracking-[0.05em] ${wrapRule} ${palette} ${className}`}
    >
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
}
