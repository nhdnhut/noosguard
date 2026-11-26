import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type ButtonVariant = 'primary' | 'white' | 'secondary' | 'outline' | 'outlineLight' | 'ghost';

interface CommonProps {
  variant?: ButtonVariant;
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = CommonProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    to?: undefined;
    href?: undefined;
  };

type ButtonAsLink = CommonProps & {
  to: string;
  href?: undefined;
};

type ButtonAsAnchor = CommonProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    to?: undefined;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink | ButtonAsAnchor;

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'cf-btn cf-btn-primary cf-btn-sweep',
  white: 'cf-btn cf-btn-white cf-btn-sweep',
  secondary: 'cf-btn cf-btn-secondary cf-btn-sweep',
  outline: 'cf-btn cf-btn-outline cf-btn-sweep',
  outlineLight: 'cf-btn cf-btn-outline-light cf-btn-sweep',
  ghost: 'cf-btn cf-btn-ghost',
};

const BASE_CLASSES =
  'inline-flex shrink-0 min-h-[44px] items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold leading-snug tracking-[-0.01em] select-none cursor-pointer [&_svg]:shrink-0 disabled:opacity-50 disabled:cursor-not-allowed';

export function Button(props: ButtonProps) {
  const { variant = 'primary', className = '', children } = props;
  const classes = `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`;
  const content = (
    <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
  );

  if ('to' in props && props.to !== undefined) {
    return (
      <Link to={props.to} className={classes}>
        {content}
      </Link>
    );
  }

  if ('href' in props && props.href !== undefined) {
    const { href, variant: _v, className: _c, children: _ch, ...rest } = props;
    return (
      <a href={href} className={classes} {...rest}>
        {content}
      </a>
    );
  }

  const { type = 'button', variant: _v, className: _c, children: _ch, ...rest } = props;
  return (
    <button type={type} className={classes} {...rest}>
      {content}
    </button>
  );
}
