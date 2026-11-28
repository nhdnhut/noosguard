
interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  surface?: 'dark' | 'light';
  align?: 'left' | 'center';
  as?: 'h1' | 'h2';
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  surface,
  align = 'left',
  as = 'h2',
  className = '',
}: SectionHeaderProps) {
  const alignClass =
    align === 'center' ? 'mx-auto text-center items-center' : 'text-left items-start';
  const HeadingTag = as;
  const sizeClass =
    as === 'h1'
      ? 'text-3xl sm:text-4xl lg:text-[2.85rem] lg:leading-[1.1]'
      : 'text-2xl sm:text-3xl lg:text-[2.35rem] lg:leading-[1.15]';

  void eyebrow;
  void surface;

  return (
    <div className={`flex max-w-3xl flex-col gap-3 ${alignClass} ${className}`}>
      <HeadingTag
        className={`g-display ${sizeClass} text-[var(--ng-text-primary)]`}
      >
        {title}
      </HeadingTag>
      {description && (
        <p
          className="text-base leading-relaxed text-[var(--ng-text-secondary)] sm:text-[1.0625rem]"
        >
          {description}
        </p>
      )}
    </div>
  );
}
