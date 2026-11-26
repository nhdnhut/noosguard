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
  splitCenterNodes = false,
  borderClassName = 'border-[var(--ng-border-subtle)]',
  surfaceClassName = 'bg-[var(--ng-bg-surface)]',
}: CornerFrameProps) {
  const Tag = as;

  return (
    <Tag className={`relative border ${borderClassName} ${surfaceClassName} ${className}`}>
      {/* Four architectural corner registration squares */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[4.5px] -top-[4.5px] z-20 h-2 w-2 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[4.5px] -top-[4.5px] z-20 h-2 w-2 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[4.5px] -left-[4.5px] z-20 h-2 w-2 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[4.5px] -right-[4.5px] z-20 h-2 w-2 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)]"
      />

      {splitCenterNodes && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[4.5px] left-1/2 z-20 hidden h-2 w-2 -translate-x-1/2 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)] lg:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[4.5px] left-1/2 z-20 hidden h-2 w-2 -translate-x-1/2 border border-[var(--ng-corner-border)] bg-[var(--ng-corner-bg)] lg:block"
          />
        </>
      )}

      {children}
    </Tag>
  );
}
