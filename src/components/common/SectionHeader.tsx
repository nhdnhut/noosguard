import { usePreferences } from '../../hooks/usePreferences';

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
  const { adminTheme } = usePreferences();
  const alignClass =
    align === 'center' ? 'mx-auto text-center items-center' : 'text-left items-start';
  const HeadingTag = as;
  const sizeClass =
    as === 'h1'
      ? 'text-3xl sm:text-4xl lg:text-[2.85rem] lg:leading-[1.1]'
      : 'text-2xl sm:text-3xl lg:text-[2.35rem] lg:leading-[1.15]';

  const isLight = (surface ?? adminTheme) === 'light';

  return (
    <div className={`flex max-w-3xl flex-col gap-3 ${alignClass} ${className}`}>
      <span
        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.1em] ${
          isLight
            ? 'border-sky-300 bg-sky-50 text-[#0369A1]'
            : 'border-sky-400/40 bg-sky-400/12 text-[#7DD3FC]'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${isLight ? 'bg-[#0284C7]' : 'bg-[#38BDF8]'}`}
          aria-hidden="true"
        />
        <span>{eyebrow}</span>
      </span>
      <HeadingTag
        className={`font-display font-bold tracking-[-0.025em] ${sizeClass} ${
          isLight ? 'text-[#0F172A]' : 'text-[#F8FAFC]'
        }`}
      >
        {title}
      </HeadingTag>
      {description && (
        <p
          className={`text-base leading-relaxed sm:text-[1.0625rem] ${
            isLight ? 'text-[#334155]' : 'text-[#CBD5E1]'
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
