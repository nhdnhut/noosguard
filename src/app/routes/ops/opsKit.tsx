import { useEffect, useState, type ReactNode } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { useSearchParams } from 'react-router-dom';
import { Btn, fill } from '../../../console/ui';
import { useI18n } from '../../../i18n/I18nProvider';

/* Shared pieces of the platform admin: URL-backed filters (so a view can be
   linked and survives reload), a debounced search box and a pager. */

export function useFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ''])) as Record<K, string>;
  const set = (patch: Partial<Record<K | 'page', string>>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch) as Array<[string, string | undefined]>) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = new URLSearchParams(
    Object.entries({ ...values, page: page > 1 ? String(page) : '' }).filter(([, v]) => v) as Array<[string, string]>,
  ).toString();
  return { values, set, page, query: query ? `?${query}` : '' };
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft === value) return;
    const id = window.setTimeout(() => onChange(draft.trim()), 350);
    return () => window.clearTimeout(id);
  }, [draft, value, onChange]);
  return (
    <label className="relative block min-w-[220px] flex-1">
      <span className="sr-only">{placeholder}</span>
      <MagnifyingGlass size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ng-admin-text-muted)]" />
      <input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full border border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] pl-9 pr-3 text-sm text-[var(--ng-admin-text)] outline-none placeholder:text-[var(--ng-admin-text-muted)] focus-visible:border-[var(--ng-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ng-accent)]/30"
      />
    </label>
  );
}

export function Chips<V extends string>({ value, options, onChange }: { value: V | ''; options: Array<{ value: V | ''; label: string }>; onChange: (v: V | '') => void }) {
  return (
    <div className="inline-flex flex-wrap border border-[var(--ng-admin-text)]" role="group">
      {options.map((o) => (
        <button
          key={o.value || 'all'}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-9 border-r border-[var(--ng-admin-text)] px-3.5 font-display text-xs font-semibold uppercase tracking-[0.03em] transition-colors last:border-r-0 ${
            value === o.value
              ? 'bg-[var(--ng-admin-text)] text-[var(--ng-admin-bg)]'
              : 'text-[var(--ng-admin-text-secondary)] hover:bg-[var(--ng-admin-hover)]'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, total, pageSize, onPage }: { page: number; total?: number; pageSize: number; onPage: (p: number) => void }) {
  const { t } = useI18n();
  const c = t.platform.common;
  const pages = total === undefined ? undefined : Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ng-admin-text-muted)]">
      <span>{total === undefined ? '' : fill(c.total, { n: total })}</span>
      <div className="flex items-center gap-2">
        {pages !== undefined && <span>{fill(c.page, { page, pages })}</span>}
        <Btn disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {c.prev}
        </Btn>
        <Btn disabled={pages !== undefined ? page >= pages : false} onClick={() => onPage(page + 1)}>
          {c.next}
        </Btn>
      </div>
    </div>
  );
}

export function KV({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-[160px_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-[var(--ng-admin-text-muted)]">{k}</dt>
          <dd className="min-w-0 break-words text-[var(--ng-admin-text)]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Relative age like "3 min" / "2 h" / "5 d". */
export function ago(v: string | null | undefined, never: string) {
  if (!v) return never;
  const s = Math.max(0, (Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return `${Math.round(s)} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} d`;
}
