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
      className={`min-w-0 rounded-xl transition-all duration-150 ${VARIANT_CLASSES[variant]} ${
        interactive ? 'hover:border-[var(--ng-accent)]' : ''
      } ${className}`}
    >
      {children}
    </Component>
  );
}
