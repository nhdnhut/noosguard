---
name: NoosGuard
description: Security and transaction-risk trust layer by Noosforge, drawn as one continuous blueprint drafting sheet.
colors:
  sky-accent: "#0ea5e9"
  sky-bright: "#38bdf8"
  sky-pale: "#7dd3fc"
  sky-deep: "#0284c7"
  sky-ink: "#0369a1"
  stage-navy: "#082f49"
  button-ink: "#04131f"
  icy-sheet: "#f6faff"
  sheet-top: "#f1f8ff"
  sheet-bottom: "#edf5fd"
  paper-white: "#ffffff"
  icy-inset: "#edf6ff"
  icy-elevated: "#e2f0fe"
  slate-ink: "#0f172a"
  slate-secondary: "#334155"
  slate-muted: "#475569"
  drafting-border: "#cfe0f2"
  drafting-border-strong: "#93b8dc"
  rail-line: "#c5d9ed"
  corner-pin: "#7da8d1"
  navy-sheet: "#0b111b"
  navy-sheet-top: "#0d1624"
  navy-sheet-bottom: "#09101a"
  navy-surface: "#111927"
  navy-inset: "#080d15"
  navy-elevated: "#172234"
  frost-ink: "#f8fafc"
  frost-secondary: "#cbd5e1"
  frost-muted: "#94a3b8"
  navy-border: "#1e2d42"
  navy-border-strong: "#314866"
  navy-rail: "#1b2a3e"
  navy-corner-pin: "#3b597d"
  ink-dust: "#a7c1da"
  ink-line: "#5b93c4"
  ink-heavy: "#143f66"
  ink-cyan: "#0a8fc0"
  ink-hot: "#00a6d6"
  ink-violet: "#7a5bd8"
  ink-teal: "#0f9a8a"
  ink-label: "#2a5682"
  ink-dust-dark: "#2f4a66"
  ink-line-dark: "#44759f"
  ink-heavy-dark: "#9cc2e3"
  ink-hot-dark: "#86f0ff"
  ink-violet-dark: "#a594f9"
  ink-teal-dark: "#2dd4bf"
  ink-label-dark: "#a9c6df"
  status-available: "#065f46"
  status-available-bg: "#ecfdf5"
  status-dev: "#1e40af"
  status-dev-bg: "#eff6ff"
  status-roadmap: "#075985"
  status-roadmap-bg: "#e0f2fe"
  status-tech: "#9f1239"
  status-tech-bg: "#fff1f2"
typography:
  display:
    fontFamily: "Inter, Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Inter, Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "2.35rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  button:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.01em"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.08em"
    fontFeature: "tnum"
  caption:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "10px"
    fontWeight: 600
    letterSpacing: "0.06em"
  schematic-glyph:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "10px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0em"
rounded:
  none: "0px"
  md: "0.5rem"
  lg: "1rem"
  pill: "9999px"
spacing:
  grid-dot: "24px"
  grid-major: "96px"
  gutter: "16px"
  gutter-md: "24px"
  gutter-lg: "32px"
  section-y: "48px"
  section-y-lg: "72px"
  content-max: "1200px"
  rail-max: "1320px"
  nav-max: "1440px"
components:
  button-primary:
    backgroundColor: "{colors.sky-bright}"
    textColor: "{colors.button-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.sky-pale}"
    textColor: "{colors.button-ink}"
  button-stage:
    backgroundColor: "{colors.stage-navy}"
    textColor: "{colors.paper-white}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.slate-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.icy-elevated}"
    textColor: "{colors.slate-ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.slate-secondary}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.slate-secondary}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  nav-item-active:
    backgroundColor: "{colors.icy-elevated}"
    textColor: "{colors.sky-ink}"
    rounded: "{rounded.pill}"
  card:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.none}"
    padding: "24px"
  card-elevated:
    backgroundColor: "{colors.icy-elevated}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.none}"
    padding: "24px"
  input-field:
    backgroundColor: "{colors.icy-inset}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "44px"
  status-chip-available:
    backgroundColor: "{colors.status-available-bg}"
    textColor: "{colors.status-available}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  status-chip-roadmap:
    backgroundColor: "{colors.status-roadmap-bg}"
    textColor: "{colors.status-roadmap}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  schematic-caption:
    textColor: "{colors.slate-muted}"
    typography: "{typography.caption}"
---

# Design System: NoosGuard

## Overview

**Creative North Star: "The Continuous Drafting Sheet"**

Every public page sits on one blueprint drafting sheet: an icy-white (light, the first-visit default) or deep-navy (dark, at full parity) wash ruled with a 96px major grid and a 24px dot lattice, pinned to the viewport so the distant grid holds still while the work moves over it. On that sheet the platform is drawn, not illustrated: ASCII schematics in a single light box-drawing alphabet, rasterised to canvas, one per section, connected by a signal trunk that enters at the hero, rides two dashed drafting rails down the page, branches into each section's drawing, and ends in the footer's title block. The interface (pill buttons, square corner-pinned frames, Inter headings) floats above it and always wins the read.

The system is engineered rather than decorative. Schematic labels state only mechanisms the product actually has (P-256, `extractable=false`, the 10-field payload, `ng-window-v1` with T = 1.25, the < 5 order lock, 15 m policy snapshots, the C4 five layers, the status matrix). Sample data is marked as sample. Density is calm: art is cut back under the reading column, sits at roughly 72% ink, and appears once per section, never twice in a viewport.

Light blue carries the brand on both themes: sky accents on the sheet, a full sky-blue blueprint stage for the hero and the closing call to action. Violet is reserved for AI, turquoise for verified states, amber and rose for review and technical-risk markers.

**Key Characteristics:**
- One drafting sheet, one schematic alphabet, one signal trunk per page.
- Light theme is the default; dark is a parity theme, not an afterthought.
- Square, corner-pinned frames for content; full pills for every control.
- Mono labels state product facts only; sample values say SAMPLE.
- All ASCII is aria-hidden, pointer-events none, and degrades to a static frame.

## Colors

A cool, single-hue blueprint palette: sky blues for brand and line work, slate and navy neutrals, and a small set of semantic inks used only where they mean something.

### Primary
- **Sky Accent** (#0ea5e9 light accent; Sky Bright #38bdf8 is the dark-theme accent and the primary pill's core): focus rings, active nav borders, hover borders on cards and keycaps, the primary CTA gradient.
- **Sky Ink** (#0369a1): accent text on light surfaces (nav active label, mono data labels, `--ng-accent-text`); dark theme swaps to Sky Pale (#7dd3fc).
- **Sky Deep** (#0284c7): borders of the light-theme primary pill and active keycaps; slider fill; the light stage's dot markers.
- **Stage Navy** (#082f49): headings on the light sky stage and the fill of the stage's primary pill in light theme (it inverts to white-on-navy-text in dark).

### Secondary
- **Schematic Violet** (#7a5bd8 page light / #a594f9 page dark): AI-only ink (NEURAL, HITL, NoosAI tags).
- **Verified Teal** (#0f9a8a / #2dd4bf): verified and sandbox-available states inside schematics.

### Tertiary
- **Review Amber** (#c27a12 / #f2b441) and **Tech Rose** (#d2456a / #f47a93): review and technical-risk markers in the risk radar and AI class outputs only.

### Neutral
- **Icy Sheet** (#f6faff) / **Navy Sheet** (#0b111b): the drafting-sheet base, washed from Sheet Top (#f1f8ff / #0d1624) to Sheet Bottom (#edf5fd / #09101a).
- **Paper White** (#ffffff) / **Navy Surface** (#111927): cards and outline buttons.
- **Icy Inset** (#edf6ff) / **Navy Inset** (#080d15): form fields and recessed wells.
- **Icy Elevated** (#e2f0fe) / **Navy Elevated** (#172234): hover fills, elevated cards, open nav items.
- **Slate Ink / Secondary / Muted** (#0f172a, #334155, #475569) and **Frost Ink / Secondary / Muted** (#f8fafc, #cbd5e1, #94a3b8): text, in that order of importance.
- **Drafting Border** (#cfe0f2 / #1e2d42) and **Drafting Border Strong** (#93b8dc / #314866): hairlines and control borders. **Rail Line** (#c5d9ed / #1b2a3e) draws the dashed page rails. **Corner Pin** (#7da8d1 / #3b597d) outlines the registration squares.
- **Grid line** (rgba(2,132,199,0.055) light / rgba(125,211,252,0.045) dark) and **dot** (rgba(2,132,199,0.14) / rgba(125,211,252,0.12)): the sheet's ruling. They stay below 6% and 15% alpha.

### Schematic Inks
Schematics draw with a closed set of tones (dust, line, ink, cyan, hot, violet, teal, label, amber, rose), resolved per surface and theme from `raster.ts`. Page inks sit on the sheet (light: dust #a7c1da, line #5b93c4, ink #143f66, hot #00a6d6, label #2a5682). Stage inks sit on the sky stage and are translucent navy on light (line rgba(3,105,161,0.62), ink #0c4a6e) and translucent frost on dark (line rgba(224,242,254,0.62), hot #ffffff).

### Named Rules
**The Meaningful Hue Rule.** Violet means AI, teal means verified, amber means review, rose means technical risk. Nothing else uses them, inside or outside a schematic.

**The Quiet Ruling Rule.** The sheet's grid and dots never exceed their token alpha. If the grid is noticeable before the content, it is too loud.

**The Status Is Color Rule.** `AVAILABLE` / `IN_DEVELOPMENT` / `ROADMAP` / technical risk each own a text, tint and border triplet per theme. Never restyle a status chip with an accent color.

## Typography

**Display Font:** Inter (with Plus Jakarta Sans, then system-ui, as fallback)
**Body Font:** Inter (with system-ui)
**Label/Mono Font:** JetBrains Mono (with ui-monospace, SFMono-Regular)

**Character:** Tight, heavy Inter headings give the sheet a confident engineering voice; JetBrains Mono carries every label, value and schematic glyph, so anything mechanical reads as measured.

### Hierarchy
- **Display** (800, 2.25rem → 3rem → 3.75rem at lg, line-height 1.06, -0.03em): the hero headline on the sky stage only. Balanced wrapping.
- **Headline** (700, 1.5rem → 1.875rem → 2.35rem at lg, line-height 1.15, -0.025em): section titles; page h1s step up to 2.85rem.
- **Title** (700, 1rem–1.25rem): card and module titles.
- **Body** (400, 1rem, 1.0625rem in section intros and 1.125rem in the hero, line-height 1.625): max width about 42rem (`max-w-2xl`) in centered intros. Must hold Vietnamese diacritics and longer strings without clipping.
- **Label** (JetBrains Mono 600–700, 11px, 0.08em, uppercase, tabular numerals): data terms, spec rows, status chips.
- **Caption** (JetBrains Mono 600, 10px, 0.06em, uppercase, muted): the one line under an inline schematic.
- **Schematic glyph** (JetBrains Mono 500, 6.5px–11px, line-height 1.2× size, 0 tracking): canvas-rendered ASCII; size is fitted to the column or gutter, never set by hand.

### Named Rules
**The Mono Means Measured Rule.** JetBrains Mono is for values, identifiers, labels and schematic glyphs. Prose and headings are never set in mono.

**The Zero-Tracking Glyph Rule.** Schematic glyphs and schematic labels use no letter-spacing, so every character stays locked to its 1ch cell.

## Layout

The page is a centered column on a fixed, full-bleed drafting sheet. Content sits in a 1200px max column; the hero and CTA stages and the two dashed drafting rails share a 1320px frame; the navbar spans 1440px. Side gutters are 16px on phones, 24px at sm and 32px at lg. Sections breathe at 48px vertical padding, 72px at lg.

Below the interface, the ASCII field places one schematic per section, alternating left and right (or forced per section with `data-ascii-side`). Placement has three regimes:
- **Wide (rails visible, ≥1024px, and at least 230px of gutter outboard of a rail):** schematics hang outboard of the rails, fully on screen, sized to the gutter (glyph 7.5–11px). The trunk branches from the rail to the drawing's port with `├──○`.
- **Mid:** schematics hang inboard of the rails and peek through under the interface (glyph 9.5–10.5px).
- **Phone (<768px):** no side schematics; only pinned art and the footer terminus draw, and the whole field is cut back 62%.

A content mask cuts art under the reading column with a soft-edged band (74% cut in the wide regime, 86% in mid, 50% in the quiet admin variant). The hero stage cuts its art back in a centered ellipse (92% at center) so headline, body and CTAs stay dominant.

Sections opt in with `data-ascii-scene="<kind>"`; `stage` and `none` opt out; `terminus` marks the footer. Untagged routes fall back to a per-route scene list chosen so no viewport repeats the drawing its own banner already shows.

**The One Drawing Per Section Rule.** Each section gets at most one background schematic, and a viewport never shows the same composition twice.

**The Content Wins Rule.** Art never sits on the reading column at full ink. If copy has to compete with a schematic, increase the mask, not the text weight.

## Elevation & Depth

Depth comes from layering on the sheet, not from shadows. The order, back to front, is fixed: sheet wash and ruling, per-section scene tints (radial washes at 7% light / 10% dark), schematics, the trunk, the content mask, then the interface at z-10. Surfaces are flat with hairline borders. Shadows are soft, sky-tinted and low, used for state and for the two stages.

### Shadow Vocabulary
- **Stage lift** (`box-shadow: 0 22px 48px -24px rgba(2,132,199,0.25)` light; `0 24px 60px -22px rgba(2,132,199,0.42)` dark): the hero and CTA sky stages only.
- **Card elevated** (`box-shadow: 0 14px 32px -18px rgba(2,132,199,0.25)`): elevated cards.
- **Control rest** (`box-shadow: 0 1px 2px rgba(15,23,42,0.08)`): outline buttons and keycaps.
- **Control hover** (`box-shadow: 0 6px 16px -4px rgba(14,165,233,0.48)`): primary pill hover; outline hover uses `0 4px 12px -3px rgba(14,165,233,0.22)`.
- **Pill inner highlight** (`inset 0 1px 0 rgba(255,255,255,0.72–0.85)`): the top edge of gradient pills.

### Named Rules
**The Flat Sheet Rule.** Cards and frames are flat at rest. Lift appears only on hover, on elevated cards, and under the two sky stages.

**The Glow Stays On Stage Rule.** Text glow (`text-shadow`) exists only on the sky stage's hot glyphs. Nothing on the sheet glows.

## Shapes

Two shape families, never mixed on one element. Content containers (cards, frames, form fields, multi-line option cards) are square-cornered (0px) and pinned at their corners with small registration squares: 8px squares centered on each corner of a corner frame (plus mid-edge pins at lg), 6px squares on cards, outlined in Corner Pin over the sheet color. Controls (buttons, nav items, keycaps, toggles, chips, badges, sliders) are full pills (9999px). The 0.5rem and 1rem radii exist for incidental surfaces only.

Inside schematics, forms follow the drafting alphabet: `─ │ ┌ ┐ └ ┘ ┼ ├ ┤ ┬ ┴`, dashed `╌ ╎`, rounded `╭ ╮ ╰ ╯` for soft enclosures, diagonals `╱ ╲`, sub-cell `_ ‾` to smooth shallow curves, and nodes `· : ○ ● ◇ ◆`. Strokes choose their glyph from the on-screen angle (cell aspect 1.95) via chain code, so every drawing shares one line weight.

**The Square Content, Round Control Rule.** If it holds content it is square and corner-pinned; if you press it, it is a pill.

**The One Alphabet Rule.** Every schematic is drawn with the drafting alphabet above. No ░▒▓█ shading blocks, no filled masses, no ad-hoc glyphs.

## Components

### Buttons
Tactile, crisp pills with a light sweep.
- **Shape:** full pill (9999px), 44px minimum height, 10px × 20px padding, Inter 600 at 14px.
- **Primary:** vertical sky gradient (#7dd3fc → #38bdf8 → #0ea5e9) with Button Ink (#04131f) text and a pale border (#bae6fd dark, #0284c7 light).
- **Stage primary:** on the sky stage, a white pill with Stage Navy text in dark theme; inverts to a navy pill (#0c4a6e → #082f49) with white text in light theme.
- **Outline:** surface fill, Drafting Border Strong border; hover lifts to Icy/Navy Elevated with a Sky Accent border.
- **Stage outline:** translucent fill with an 8px backdrop blur; white-bordered on dark, sky-bordered on light.
- **Ghost:** transparent, secondary text, elevated fill on hover.
- **Hover / Focus / Active:** lift 1.5px over 160ms `cubic-bezier(0.22,1,0.36,1)`; trailing icon nudges 2.5px right; a skewed highlight sweeps across in 620ms on hover and focus-visible; press drops 1px. Focus ring is a 2px Sky Accent outline at 2px offset.

### Chips
- **Status chips:** pill, JetBrains Mono label, per-status text / tint / border triplet (`AVAILABLE` green, `IN_DEVELOPMENT` blue, `ROADMAP` sky, technical rose). Always present where a capability is named.
- **Keycaps:** pill toggles (theme, VI/EN). Active keycap takes the primary sky gradient and Button Ink text.

### Cards / Containers
- **Corner Style:** square (0px) with corner registration squares.
- **Background:** Paper White / Navy Surface; elevated variant uses Icy / Navy Elevated with the strong border; sky and blue variants use the 10–14% accent tint with an accent border.
- **Shadow Strategy:** flat at rest (see Elevation).
- **Border:** 1px Drafting Border; interactive cards take a Sky Accent border on hover.
- **Internal Padding:** 24px.

### Inputs / Fields
- **Style:** square, 44px minimum height, Inset fill, 1px Drafting Border Strong, 14px horizontal padding, 14px text, muted placeholder.
- **Focus:** border shifts to Sky Accent with a 2px ring at 25% Sky Bright.
- **Error:** message below the field; validation via Zod.

### Navigation
- **Style:** sticky 68px bar on the sheet color at 94% with a medium backdrop blur and a bottom hairline.
- **Items:** 36px pills, 13px Inter 600, secondary text with a transparent border. Hover adds a subtle border and elevated fill; the current section uses the accent tint, accent border and Sky Ink text; an open menu uses the Sky Accent border.
- **Mobile:** below xl the items collapse into a menu; header controls stay as 36px pill keycaps.

### Sky Stage
The hero and the closing call to action sit on a sky-blue blueprint stage: a 24px grid over a radial sky gradient (pastel #e0f2fe → #7dd3fc in light; #0ea5e9 → #075985 in dark), framed by a corner-pinned frame, with Stage lift underneath. The hero stage carries AEGIS (left) and NEURAL (right) flanking the headline, authored conduits between them (≈70% stage ink), and the SIGNAL band across the bottom whose packets hand off to the page trunk. The CTA stage carries SYSTEM (C4 stack) and HANDSHAKE joined by a conduit beneath the call to action. Side drawings only appear when the stage is wide enough for both plus 680px of center.

### ASCII Schematic System
The signature component. Twelve compositions share one drafting grid and one label voice: `aegis`, `neural`, `crypto`, `signal`, `radar`, `system`, `pipeline`, `handshake`, `hitl`, `globe`, plus the structural `conduits` and the footer `terminus` title block. Each composition has a fixed column/row size, a static drawing rasterised once per theme and font size, an optional animated overlay redrawn per frame, and a port row where the trunk attaches. Three hosts render them:
- **Page field** (`AsciiField`): one fixed full-viewport canvas behind every public page, with scene tints, schematics, the rail trunk (packets `···◆` descending at 64px/s, 560px apart, phase-offset on the two rails) and the content mask. The admin console uses a quiet variant: one pinned `system` drawing at 45% ink, half-strength tint, no rails, no parallax.
- **Stage** (`AsciiStage`): the hero and CTA canvases, using stage inks.
- **Inline** (`AsciiSchematic`): a canvas fitted to its column (glyph 6.5–11px) with an optional mono caption, used in module panels, emblems and architecture banners.

**Reveal.** Schematics resolve from dust to detail: unresolved rows render as a sparse `·` silhouette in dust ink; a 1px hot scan line at 55% marks the edge; rows above it are fully drawn. On the page the reveal is driven by scroll as the section arrives; on the stages it plays once on mount over 1.4s, staggered (AEGIS 0.15s, NEURAL 0.35s, SIGNAL 0.55s; conduits appear at 0.9s), with a 0.6s fade.

**Motion budget.** All schematic canvases share one `requestAnimationFrame` ticker that sleeps when the tab is hidden or nothing subscribes. Budgets: page field 30fps (15 on low-power devices, 10 for the quiet admin field); stages 24fps (12 low-power), paused when off screen; inline schematics 18fps (10 low-power), animated only while within 120px of the viewport. Background schematics drift with a parallax factor of 0.2, disabled on low-power devices, in the quiet variant, and under reduced motion. Legacy DOM-span ASCII widgets run on their own 20fps-capped clock and pause while the page scrolls, resuming 160ms after scrolling stops.

**Reduced motion.** With `prefers-reduced-motion` or the in-app setting, every schematic renders one static, fully revealed frame with no overlay; the page field redraws that frame on scroll and resize only. CSS animations and transitions collapse to 0.01ms.

**Honesty.** Labels state product facts that appear elsewhere on the site. Generated hex values are marked `SAMPLE HEX`; status in drawings follows the product status matrix (e.g. `SANDBOX CONTRACT · IN DEV`).

**The Facts Only Rule.** A schematic label is either a real product mechanism or explicitly marked sample. No invented throughput, rates, customers or certifications.

**The Static Frame Rule.** Every schematic must be complete and legible as a single still frame; motion only adds packets, blinks and scans on top.

## Do's and Don'ts

### Do:
- **Do** put every new public section on the drafting sheet and tag it with `data-ascii-scene` (or `none` / `stage`) instead of adding inline decorative art.
- **Do** draw new schematics with the shared painter and drafting alphabet, at zero letter-spacing, with words in `label` or `ink` tone.
- **Do** keep all ASCII `aria-hidden` and `pointer-events: none`, and keep a text or tabular equivalent for any diagram that carries information.
- **Do** subscribe new canvas motion to the shared ticker with an explicit fps budget, a lower low-power budget, an off-screen pause, and a static reduced-motion frame.
- **Do** ship light and dark together; light is the first-visit default and dark must match it token for token.
- **Do** mark generated values `SAMPLE` and carry the status matrix into any drawing that names a capability.
- **Do** use square, corner-pinned containers for content and full pills for controls.

### Don't:
- **Don't** use ░▒▓█ shading, filled glyph masses, Matrix rain or scattered terminal art.
- **Don't** add glows or text-shadow outside the sky stage.
- **Don't** put a schematic on the reading column at full ink or repeat a composition within one viewport.
- **Don't** label a schematic with invented rates, throughput, customers, pilots or certifications.
- **Don't** use violet, teal, amber or rose for anything but AI, verified, review and technical risk.
- **Don't** round content containers or square off controls.
- **Don't** run a separate `requestAnimationFrame` loop per drawing.

## Console & app component system

The operator surfaces (NoosGuard console `/admin`, NoosID app `/id`) share one vocabulary. Pages compose these
pieces from `src/console/ui.tsx` and `src/console/charts.tsx`; they do not invent local styles.

| Need | Use | Notes |
|---|---|---|
| Page title + one-line purpose + right-side controls | `PageHeader` | Subtitle says what the page is *for*, not what it contains. |
| Grouped content | `Panel` (title, optional `aside` for actions/filters) | One panel = one question an operator asks. |
| Headline number | `Stat` (tone) | Tone only when the number has a direction (good/bad). |
| State label | `Pill` (tone) | Uppercase mono, short. Never colour alone: the text carries the meaning. |
| Notice, one-time secret, caution, confirmation | `Callout` (tone, title, `live`) | Replaces ad-hoc amber/emerald boxes. `live` announces to screen readers. |
| Inline status text / status icon colour | `toneText(tone)` | Same palette as Pill/Callout in both admin themes. |
| Records | `Table` + `Td` (`mono` for ids, money, times) | Dense rows; actions in the last column; bulk actions above the table. |
| Actions | `Btn` (`primary` = the one main action, `danger` = destructive/refusal, default otherwise) | Busy state via `useAction`. |
| Inputs | `Field`, `Select` | Labels always visible; validation errors through `ErrorNote`. |
| Loading / failure | `LoadState`, `ErrorNote` | Every data panel has both. |
| Time series | `StackedBars` | Legend for ≥ 2 series, table view toggle, hover detail, 2 px gaps. |
| Ranked magnitudes | `BarList` | Single hue (`--viz-series-1`), direct value labels. |
| Money | `fmtMoney(minor, currency)` | Minor units per ISO 4217 (VND 0 decimals, USD 2). Never sum across currencies. |

**Tones.** `neutral · ok · warn · bad · info · ai`. Verdicts map ALLOW→ok, HOLD→warn, DENY→bad; NoosAI-originated
items use `ai`. Status colours in charts use the reserved `--viz-good/warning/serious/critical` tokens and are never
reused for categorical series.

**Themes.** The console theme is chosen in the app (`data-admin-theme`), independent of the OS setting — never use
Tailwind's `dark:` variant on console surfaces; use `[[data-admin-theme=dark]_&]:` or the CSS variables.

**Mode.** Test mode is always visibly marked (amber switch + banner); Live is green. Lab pages refuse to run in Live.

**Permissions in the UI.** Show or hide actions with `allowed(action)` from `useConsole()` — the same per-business
action matrix the server enforces — never with platform role names.

**States checklist for any new page.** loading · error with retry · empty with a next step · forbidden (role) ·
Test vs Live · narrow screen (390 px, no horizontal scroll) · dark admin theme.
