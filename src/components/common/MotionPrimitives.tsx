import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { usePreferences } from '../../hooks/usePreferences';

export function useEffectiveReducedMotion(): boolean {
  const osReduce = useReducedMotion();
  const { reducedMotion } = usePreferences();
  return Boolean(osReduce || reducedMotion);
}

export function RevealSection({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useEffectiveReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.9, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.01 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerContainer({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduce = useEffectiveReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.01 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.06,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduce = useEffectiveReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0.9, y: 12, scale: 0.99 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={`min-w-0 ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedTabPill({
  layoutId,
  className = '',
}: {
  layoutId: string;
  className?: string;
}) {
  const reduce = useEffectiveReducedMotion();

  return (
    <motion.span
      layoutId={layoutId}
      transition={
        reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }
      }
      className={`pointer-events-none absolute inset-0 rounded-full ${className}`}
    />
  );
}
