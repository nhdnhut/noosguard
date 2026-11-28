import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { ArrowClockwise, Copy, Check } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nProvider';

/* Console primitives on the existing admin tokens (--ng-admin-*). Operate-mode
   surfaces: dense, scannable, one accent; status carries its own color. */

export function PageHeader({ title, subtitle, aside }: { title: string; subtitle: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold text-[var(--ng-admin-text)]">{title}</h1>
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
    <section className={`cf-admin-panel min-w-0 rounded-xl ${className}`}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] px-4 py-3">
          <h2 className="text-sm font-semibold text-[var(--ng-admin-text)]">{title}</h2>
          {aside}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({ label, value, tone = 'neutral' }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className="cf-admin-panel rounded-xl p-4">
      <div className={`font-mono-tabular text-2xl font-bold ${TONE_TEXT[tone]}`}>{value}</div>
      <div className="mt-1 text-xs font-medium text-[var(--ng-admin-text-muted)]">{label}</div>
    </div>
  );
}

export type Tone = 'neutral' | 'ok' | 'warn' | 'bad' | 'info' | 'ai';

const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-[var(--ng-admin-text)]',
  ok: 'text-emerald-700 [[data-admin-theme=dark]_&]:text-emerald-300',
  warn: 'text-amber-700 [[data-admin-theme=dark]_&]:text-amber-300',
  bad: 'text-rose-700 [[data-admin-theme=dark]_&]:text-rose-300',
  info: 'text-[#0369A1] [[data-admin-theme=dark]_&]:text-sky-300',
  ai: 'text-violet-700 [[data-admin-theme=dark]_&]:text-violet-300',
};

const TONE_PILL: Record<Tone, string> = {
  neutral:
    'border-slate-300 bg-slate-100 text-slate-700 [[data-admin-theme=dark]_&]:border-slate-500/50 [[data-admin-theme=dark]_&]:bg-slate-500/15 [[data-admin-theme=dark]_&]:text-slate-200',
  ok: 'border-emerald-300 bg-emerald-50 text-emerald-800 [[data-admin-theme=dark]_&]:border-emerald-400/40 [[data-admin-theme=dark]_&]:bg-emerald-500/15 [[data-admin-theme=dark]_&]:text-emerald-200',
  warn: 'border-amber-300 bg-amber-50 text-amber-900 [[data-admin-theme=dark]_&]:border-amber-400/45 [[data-admin-theme=dark]_&]:bg-amber-500/15 [[data-admin-theme=dark]_&]:text-amber-200',
  bad: 'border-rose-300 bg-rose-50 text-rose-800 [[data-admin-theme=dark]_&]:border-rose-400/45 [[data-admin-theme=dark]_&]:bg-rose-500/15 [[data-admin-theme=dark]_&]:text-rose-200',
  info: 'border-sky-300 bg-sky-50 text-[#075985] [[data-admin-theme=dark]_&]:border-sky-400/45 [[data-admin-theme=dark]_&]:bg-sky-400/15 [[data-admin-theme=dark]_&]:text-sky-200',
  ai: 'border-violet-300 bg-violet-50 text-violet-800 [[data-admin-theme=dark]_&]:border-violet-400/45 [[data-admin-theme=dark]_&]:bg-violet-500/15 [[data-admin-theme=dark]_&]:text-violet-200',
};

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.04em] ${TONE_PILL[tone]}`}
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
    <div role={live ? 'status' : undefined} className={`rounded-lg border p-3 text-xs leading-relaxed ${TONE_PILL[tone]} ${className}`}>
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
        ? 'cf-admin-keycap !border-rose-300 !text-rose-700 [[data-admin-theme=dark]_&]:!border-rose-400/50 [[data-admin-theme=dark]_&]:!text-rose-300'
        : 'cf-admin-keycap';
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={`${look} inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 px-3.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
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
        className="mt-1 w-full rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-2 text-sm text-[var(--ng-admin-text)] outline-none focus-visible:border-[var(--ng-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ng-accent)]/30"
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
        className="mt-1 w-full rounded-lg border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-3 py-2 text-sm text-[var(--ng-admin-text)] outline-none focus-visible:border-[var(--ng-accent)]"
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
          <tr className="border-b border-[var(--ng-admin-border)] text-[10.5px] uppercase tracking-[0.06em] text-[var(--ng-admin-text-muted)]">
            {head.map((h, i) => (
              <th key={typeof h === 'string' && h ? h : `col-${i}`} scope="col" className="px-4 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ng-admin-border)] text-[var(--ng-admin-text-secondary)]">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-6 text-center text-xs text-[var(--ng-admin-text-muted)]">{empty}</p>}
    </div>
  );
}

export const Td = ({ children, mono, className = '' }: { children: ReactNode; mono?: boolean; className?: string }) => (
  <td className={`px-4 py-2.5 align-top ${mono ? 'font-mono-tabular' : ''} ${className}`}>{children}</td>
);

export function LoadState({ loading, error, onRetry }: { loading: boolean; error: Error | null; onRetry: () => void }) {
  const { t } = useI18n();
  if (error)
    return (
      <div role="alert" className="cf-admin-panel flex items-center justify-between gap-3 rounded-xl border-rose-300 p-4 text-sm">
        <span className="text-rose-700 [[data-admin-theme=dark]_&]:text-rose-300">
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
    <p role="alert" className="mt-2 text-xs font-medium text-rose-700 [[data-admin-theme=dark]_&]:text-rose-300">
      {error}
    </p>
  );
}

export function CopyValue({ value }: { value: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <code className="min-w-0 truncate rounded border border-[var(--ng-admin-border)] bg-[var(--ng-admin-elevated)] px-2 py-1 font-mono-tabular text-[11px] text-[var(--ng-admin-text)]">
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
