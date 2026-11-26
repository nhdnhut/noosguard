export function RouteLoader() {
  return (
    <div
      className="flex min-h-[60vh] items-center justify-center bg-[var(--ng-bg-page)] px-6 py-24"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--ng-border-subtle)] border-t-[#38BDF8]" />
        <span className="font-mono-tabular text-xs font-medium uppercase tracking-[0.14em] text-[var(--ng-text-muted)]">
          NoosGuard
        </span>
      </div>
    </div>
  );
}
