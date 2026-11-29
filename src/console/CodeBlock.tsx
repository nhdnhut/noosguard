import { CopyButton } from './ui';

/** A copyable code block (console). */
export function CodeBlock({ code, label }: { code: string; label?: string }) {
  return (
    <div className="min-w-0 border border-[var(--ng-admin-border)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--ng-admin-border)] bg-[var(--ng-admin-card)] px-2 py-1">
        <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.05em] text-[var(--ng-admin-text-muted)]">{label ?? ''}</span>
        <CopyButton value={code} />
      </div>
      <pre className="max-h-[420px] overflow-auto bg-[var(--ng-admin-elevated)] p-3 font-mono-tabular text-[11.5px] leading-relaxed text-[var(--ng-admin-text)]">{code}</pre>
    </div>
  );
}
