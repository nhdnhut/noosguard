# NoosGuard Admin Console — Light-Blue Dual-Theme Console Specification

## 1. Synced Theme Modes (Dark Sky Default + Daylight Sky Toggle)
- **Dark Mode (`[data-admin-theme='dark']`)**: `--ng-admin-bg: #0B111B`, `--ng-admin-card: #111927`, `--ng-admin-sidebar: #090F18`, `--ng-admin-border: #1E2D42`, `--ng-admin-text: #F8FAFC`, accent `#38BDF8` / `#7DD3FC`.
- **Light Mode (`[data-admin-theme='light']`)**: `--ng-admin-bg: #F4F9FF`, `--ng-admin-card: #FFFFFF`, `--ng-admin-sidebar: #FFFFFF`, `--ng-admin-border: #CFE0F2`, `--ng-admin-text: #0F172A`, accent `#0284C7` / `#0369A1`.
- Both public website (`data-theme`) and Admin Console (`data-admin-theme`) stay synchronized via `usePreferences` in `localStorage` (`ng_admin_theme`).

## 2. Structural Conventions
- Interactive filter tabs and utility controls use Cloudflare `rounded-full` pills (`.cf-admin-keycap`, `.cf-admin-keycap-active` with `#061826` ink on `#7DD3FC -> #38BDF8`).
- `StatusBadge` adapts cleanly to `adminTheme` across `/admin/*`.
