import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { ArrowClockwise, Copy, Check } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nProvider';

/* Console primitives on the existing admin tokens (--ng-admin-*). Operate-mode
   surfaces: dense, scannable, one accent; status carries its own color. */

export function PageHeader({ title, subtitle, aside }: { title: string; subtitle: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[26px] font-bold leading-tight text-[var(--ng-admin-text)]">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--ng-admin-text-muted)]">{subtitle}</p>
      </div>
      {aside}
    </div>
  );
}

export function Panel({
  title,
  aside,
  children,
  className = '',
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`cf-admin-panel min-w-0 ${className}`}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] px-4 py-2.5">
          <h2 className="font-display text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--ng-admin-text)]">{title}</h2>
          {aside}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({ label, value, tone = 'neutral' }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className="cf-admin-panel h-full p-4">
      <div className="text-xs font-medium text-[var(--ng-admin-text-muted)]">{label}</div>
      <div className={`mt-2 font-display text-[28px] font-bold leading-none tabular-nums ${TONE_TEXT[tone]}`}>{value}</div>
    </div>
  );
}

export type Tone = 'neutral' | 'ok' | 'warn' | 'bad' | 'info' | 'ai';

/* Palette law: allow / review / deny / AI / accent, from theme tokens. */
const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-[var(--ng-admin-text)]',
  ok: 'text-[var(--ng-allow)]',
  warn: 'text-[var(--ng-review)]',
  bad: 'text-[var(--ng-deny)]',
  info: 'text-[var(--ng-accent-text)]',
  ai: 'text-[var(--ng-ai)]',
};

const TONE_PILL: Record<Tone, string> = {
  neutral: 'border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] text-[var(--ng-admin-text-secondary)]',
  ok: 'border-[var(--ng-allow)] bg-[var(--ng-allow-tint)] text-[var(--ng-allow)]',
  warn: 'border-[var(--ng-review)] bg-[var(--ng-review-tint)] text-[var(--ng-review)]',
  bad: 'border-[var(--ng-deny)] bg-[var(--ng-deny-tint)] text-[var(--ng-deny)]',
  info: 'border-[var(--ng-accent)] bg-[var(--ng-accent-tint)] text-[var(--ng-accent-text)]',
  ai: 'border-[var(--ng-ai)] bg-[var(--ng-ai-tint)] text-[var(--ng-ai)]',
};

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap border px-1.5 py-px font-display text-[11px] font-semibold uppercase tracking-[0.04em] ${TONE_PILL[tone]}`}
    >
      {children}
    </span>
  );
}

/** Classes of a tone-coloured block, for custom layouts (same tokens as Callout). */
export const calloutOk = TONE_PILL.ok;

/** Text colour for a tone (inline status text, icons). */
export const toneText = (tone: Tone) => TONE_TEXT[tone];

/** Bordered message block in a status tone — the one way to show notices,
    one-time secrets, confirmations and cautions in the console. */
export function Callout({
  tone = 'info',
  title,
  children,
  live = false,
  className = '',
}: {
  tone?: Tone;
  title?: ReactNode;
  children: ReactNode;
  /** Announce changes to screen readers (role=status). */
  live?: boolean;
  className?: string;
}) {
  return (
    <div role={live ? 'status' : undefined} className={`border p-3 text-xs leading-relaxed ${TONE_PILL[tone]} ${className}`}>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export const verdictTone = (v: string | null | undefined): Tone =>
  v === 'ALLOW' || v === 'RELEASED' || v === 'AUTHORIZED' || v === 'DELIVERED' || v === 'normal'
    ? 'ok'
    : v === 'HOLD' || v === 'PENDING' || v === 'CHALLENGE' || v === 'SUBMITTED' || v === 'review' || v === 'RETRYING' || v === 'UNREVIEWED' || v === 'medium'
      ? 'warn'
      : v === 'DENY' || v === 'BLOCK' || v === 'REJECTED' || v === 'BLOCKED' || v === 'FAILED' || v === 'technical' || v === 'high'
        ? 'bad'
        : v === 'APPROVED'
          ? 'info'
          : v === 'DRAFT'
            ? 'ai'
            : 'neutral';

export function Btn({
  variant = 'default',
  busy,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'danger'; busy?: boolean }) {
  const look =
    variant === 'primary'
      ? 'cf-admin-keycap-active'
      : variant === 'danger'
        ? 'cf-admin-keycap !border-[var(--ng-deny)] !text-[var(--ng-deny)]'
        : 'cf-admin-keycap';
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={`${look} inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 px-3.5 text-[12px] disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block min-w-0 text-xs font-medium text-[var(--ng-admin-text-secondary)]">
      <span>{label}</span>
      <input
        {...rest}
        className="mt-1 h-9 w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 text-sm text-[var(--ng-admin-text)] outline-none hover:border-[var(--ng-admin-text-muted)] focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)]"
      />
    </label>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block min-w-0 text-xs font-medium text-[var(--ng-admin-text-secondary)]">
      <span>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-9 w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2.5 text-sm text-[var(--ng-admin-text)] outline-none hover:border-[var(--ng-admin-text-muted)] focus-visible:border-[var(--ng-accent)] focus-visible:ring-1 focus-visible:ring-[var(--ng-accent)]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: string | false }) {
  return (
    <div className="-mx-4 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--ng-admin-text)] font-display text-[11px] uppercase tracking-[0.05em] text-[var(--ng-admin-text-muted)]">
            {head.map((h, i) => (
              <th key={typeof h === 'string' && h ? h : `col-${i}`} scope="col" className="px-4 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ng-admin-border)] text-[13px] text-[var(--ng-admin-text-secondary)] [&>tr:hover]:bg-[var(--ng-admin-hover)]">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-6 text-center text-xs text-[var(--ng-admin-text-muted)]">{empty}</p>}
    </div>
  );
}

export const Td = ({ children, mono, className = '' }: { children: ReactNode; mono?: boolean; className?: string }) => (
  <td className={`px-4 py-2 align-top ${mono ? 'font-mono-tabular text-[12px]' : ''} ${className}`}>{children}</td>
);

export function LoadState({ loading, error, onRetry }: { loading: boolean; error: Error | null; onRetry: () => void }) {
  const { t } = useI18n();
  if (error)
    return (
      <div role="alert" className="cf-admin-panel flex items-center justify-between gap-3 !border-[var(--ng-deny)] p-4 text-sm">
        <span className="text-[var(--ng-deny)]">
          {t.console.common.loadError} {error.message}
        </span>
        <Btn onClick={onRetry}>
          <ArrowClockwise size={14} aria-hidden="true" /> {t.console.common.retry}
        </Btn>
      </div>
    );
  if (loading) return <p className="text-sm text-[var(--ng-admin-text-muted)]">{t.console.common.loading}</p>;
  return null;
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-2 text-xs font-medium text-[var(--ng-deny)]">
      {error}
    </p>
  );
}

export function CopyValue({ value }: { value: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <code className="min-w-0 truncate border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-2 py-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text)]">
        {value}
      </code>
      <button
        type="button"
        className="cf-admin-keycap inline-flex h-7 shrink-0 items-center gap-1 px-2 text-[11px]"
        onClick={() => {
          void navigator.clipboard?.writeText(value);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        }}
      >
        {done ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
        {done ? t.console.common.copied : t.console.common.copy}
      </button>
    </span>
  );
}

export function fmtTime(v: string | null | undefined, locale: string) {
  if (!v) return '—';
  return new Date(v).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** Formats an amount in minor units (ISO 4217): 2 decimals for USD, 0 for VND/JPY, 3 for KWD… */
export function fmtMoney(minor: number, currency: string, locale: string) {
  const fmt = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { style: 'currency', currency });
  const digits = fmt.resolvedOptions().maximumFractionDigits ?? 2;
  return fmt.format(minor / 10 ** digits);
}

export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
}

/** Runs an async action, exposing busy + error for inline feedback. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, run };
}

export function CopyButton({ value, label }: { value: string; label?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="cf-admin-keycap inline-flex h-8 items-center gap-1.5 px-3 text-[11px] font-semibold"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setDone(true);
        window.setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
      {done ? t.console.common.copied : (label ?? t.console.common.copy)}
    </button>
  );
}
