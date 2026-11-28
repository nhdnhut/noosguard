import type { ReactNode } from 'react';

interface CornerFrameProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
  splitCenterNodes?: boolean;
  borderClassName?: string;
  surfaceClassName?: string;
}

export function CornerFrame({
  children,
  className = '',
  as = 'div',
  splitCenterNodes: _split = false,
  borderClassName = 'border-[var(--ng-border-subtle)]',
  surfaceClassName = 'bg-[var(--ng-bg-surface)]',
}: CornerFrameProps) {
  const Tag = as;

  return (
    <Tag className={`relative border ${borderClassName} ${surfaceClassName} ${className}`}>
      {children}
    </Tag>
  );
}
