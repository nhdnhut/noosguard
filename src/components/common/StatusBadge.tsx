import {
  CheckCircle,
  Compass,
  Flask,
  GearSix,
  WarningDiamond,
  WarningOctagon,
} from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import type { ProductStatus } from '../../types/product';

export type BadgeVariant = ProductStatus | 'DEMO' | 'normal' | 'review' | 'technical';

interface StatusBadgeProps {
  variant: BadgeVariant;
  surface?: 'dark' | 'light';
  customLabel?: string;
  className?: string;
}

const DARK_STYLES: Record<BadgeVariant, string> = {
  AVAILABLE: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  normal: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  IN_DEVELOPMENT: 'border-blue-400/45 bg-blue-500/15 text-blue-200',
  ROADMAP: 'border-sky-400/45 bg-sky-400/15 text-sky-200',
  review: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
  technical: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
  DEMO: 'border-slate-500/50 bg-slate-500/15 text-slate-200',
};

const LIGHT_STYLES: Record<BadgeVariant, string> = {
  AVAILABLE: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  normal: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  IN_DEVELOPMENT: 'border-blue-300 bg-blue-50 text-blue-800',
  ROADMAP: 'border-sky-300 bg-sky-50 text-[#075985]',
  review: 'border-amber-300 bg-amber-50 text-amber-900',
  technical: 'border-rose-300 bg-rose-50 text-rose-800',
  DEMO: 'border-slate-300 bg-slate-100 text-slate-800',
};

export function StatusBadge({
  variant,
  surface,
  customLabel,
  className = '',
}: StatusBadgeProps) {
  const { t } = useI18n();
  const { adminTheme } = usePreferences();
  const resolvedSurface = surface ?? adminTheme;
  const label = customLabel ?? t.common.statuses[variant];
  const palette = resolvedSurface === 'light' ? LIGHT_STYLES[variant] : DARK_STYLES[variant];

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
    ? 'max-w-full whitespace-normal text-left leading-tight sm:whitespace-nowrap'
    : 'whitespace-nowrap';

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.06em] ${wrapRule} ${palette} ${className}`}
    >
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
}
