# NoosGuard Design System — Cloudflare Drafting-Grid & Light-Blue Dual-Theme Standard

> Version 4.0 (Cloudflare Drafting-Grid + Light-Blue Dual-Theme Edition) | Ecosystem: **Noosforge** (`Human Centered. AI Powered.`)

## 1. Visual Philosophy
NoosGuard implements Cloudflare's drafting-grid layout architecture paired with a **Light-Blue (`#38BDF8` / `#0EA5E9` / `#7DD3FC` / `#E0F2FE`)** trust infrastructure identity across synced **Dark** and **Light** modes:
- **Canvas**: Dual-theme dotted background (`--ng-bg-page`) framed by vertical `1px` dashed architectural guide rails (`max-w-[1320px]`).
- **Light-Blue Stages (`.cf-sky-stage`)**: Inset rounded (`rounded-2xl`) sky-blue containers with a subtle `5px × 5px` pixel halftone grid overlay and bottom radial bloom (`#0EA5E9 -> #075985` + `#E0F2FE` bloom in dark mode; `#E0F2FE -> #7DD3FC` + `#FFFFFF` bloom with `#082F49` navy ink in light mode).
- **Corner-Pinned Architectural Frames (`<CornerFrame>`)**: `1px` hairline containers accented at vertices with `8px × 8px` square registration markers (`□`) for the 3D rotating Earth ASCII diagram, 50/50 comparison split, Tabbed Pipeline Showcase, and Asymmetric Bento Grid.
- **Brand Mark**: Upright horizontal Noosforge/NoosGuard monoline mark (`/noos-mark-sky.png` for dark surfaces, `/noos-mark-sky-deep.png` for light surfaces).

## 2. Verified Dual-Theme Palette Tokens
| Token | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--ng-bg-page` | `#0B111B` | `#F6FAFF` | Dotted architectural page & footer canvas |
| `--ng-bg-surface` | `#111927` | `#FFFFFF` | Inner cards & panels |
| `--ng-bg-inset` | `#080D15` | `#EDF6FF` | Schematic backdrops & code stages |
| `--ng-border-subtle` | `#1E2D42` | `#CFE0F2` | `1px` structural hairline dividers |
| `--ng-text-primary` | `#F8FAFC` | `#0F172A` | Primary headings & ink (`>= 15:1`) |
| `--ng-text-secondary` | `#CBD5E1` | `#334155` | Body copy & descriptions (`>= 9:1`) |
| `--ng-accent` | `#38BDF8` | `#0EA5E9` | Light-Blue CTA fills & active strokes |
| `--ng-accent-text` | `#7DD3FC` | `#0369A1` | Eyebrows, links & tabular telemetry (`>= 5.9:1`) |

## 3. Typography & Cloudflare Rounded Pill Buttons (`rounded-full`)
- **Display & UI**: `'Inter'`, `'Plus Jakarta Sans'`, system sans-serif (`tracking-[-0.025em]`).
- **Tabular Metrics & Code**: `'JetBrains Mono'` (`font-variant-numeric: tabular-nums`).
- **Cloudflare Pill Geometry (`rounded-full`)**: Primary Light-Blue pills (`#7DD3FC -> #38BDF8` with `#061826` high-contrast ink), stage primary pills, outline pills, theme toggle pills, and tab filters all use `9999px` capsule geometry with subtle elevation and diagonal sheen sweep (`ngAutoSweep`).
