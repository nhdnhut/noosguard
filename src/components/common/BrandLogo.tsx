import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/brand';
import { usePreferences } from '../../hooks/usePreferences';

interface BrandLogoProps {
  showParent?: boolean;
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md';
  to?: string;
}

export function BrandLogo({
  showParent = true,
  tone,
  size = 'md',
  to = ROUTES.home,
}: BrandLogoProps) {
  const { adminTheme } = usePreferences();
  const resolvedTone = tone ?? adminTheme;
  const isLightSurface = resolvedTone === 'light';
  const textColor = isLightSurface ? 'text-[#0F172A]' : 'text-[#F8FAFC]';
  const subColor = isLightSurface ? 'text-[#475569]' : 'text-[#94A3B8]';
  const imgSrc = isLightSurface ? '/noos-mark-sky-deep.png' : '/noos-mark-sky.png';
  const imgSize = size === 'sm' ? 'h-6 w-auto' : 'h-7 w-auto';

  return (
    <Link
      to={to}
      className="group inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-full pr-2 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--ng-accent)]"
      aria-label="NoosGuard by Noosforge"
    >
      <img
        src={imgSrc}
        alt=""
        aria-hidden="true"
        className={`${imgSize} shrink-0 object-contain transition-transform duration-200 group-hover:scale-[1.04]`}
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[15px] font-extrabold uppercase tracking-[0.08em] ${textColor}`}
        >
          NoosGuard
        </span>
        {showParent && (
          <span
            className={`mt-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] ${subColor}`}
          >
            by Noosforge
          </span>
        )}
      </span>
    </Link>
  );
}
