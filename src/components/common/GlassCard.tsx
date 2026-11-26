import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { usePreferences } from '../../hooks/usePreferences';

type GlassVariant = 'default' | 'elevated' | 'cyan' | 'amber';
type GlassTag = 'div' | 'article' | 'section' | 'aside';

interface GlassCardProps {
  as?: GlassTag;
  id?: string;
  variant?: GlassVariant;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<GlassVariant, string> = {
  default: 'cf-card',
  elevated: 'cf-card-elevated',
  cyan: 'cf-card-blue',
  amber: 'cf-card-sky',
};

export function GlassCard({
  as = 'div',
  id,
  variant = 'default',
  interactive = false,
  className = '',
  children,
}: GlassCardProps) {
  const osReduce = useReducedMotion();
  const { reducedMotion } = usePreferences();
  const shouldReduce = Boolean(osReduce || reducedMotion);

  const Component = motion[as];

  return (
    <Component
      id={id}
      whileHover={
        interactive && !shouldReduce
          ? { y: -2, transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] } }
          : undefined
      }
      className={`relative min-w-0 transition-all duration-150 ${VARIANT_CLASSES[variant]} ${
        interactive ? 'hover:border-[var(--ng-accent)]' : ''
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3.5px] -top-[3.5px] z-20 h-1.5 w-1.5 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[3.5px] -top-[3.5px] z-20 h-1.5 w-1.5 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[3.5px] -left-[3.5px] z-20 h-1.5 w-1.5 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[3.5px] -right-[3.5px] z-20 h-1.5 w-1.5 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      {children}
    </Component>
  );
}
