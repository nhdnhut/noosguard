---
name: NoosGuard
description: Transaction-risk trust layer by Noosforge, set as a gridded type specimen where every decision is a figure built cell by cell.
colors:
  crouwel-blue: "#0a5cff"
  crouwel-blue-deep: "#0040c2"
  crouwel-blue-text: "#0047d6"
  crouwel-blue-tint: "rgba(10, 92, 255, 0.08)"
  crouwel-blue-night: "#4d8bff"
  ink: "#111111"
  ink-secondary: "#3a4250"
  ink-muted: "#5b6474"
  paper: "#ffffff"
  paper-inset: "#f5f7fa"
  paper-elevated: "#eef2f7"
  grid-hairline: "#e9eef5"
  rule-subtle: "#dfe5ee"
  console-bg: "#f7f9fc"
  night-page: "#0b0e14"
  night-surface: "#10141c"
  night-ink: "#eef1f6"
  night-rule: "#232b38"
  allow-green: "#0f8a45"
  allow-tint: "#e8f6ee"
  review-amber: "#b26e00"
  review-tint: "#fdf3e0"
  deny-red: "#d4343a"
  deny-tint: "#fdecec"
  ai-violet: "#6d4fd0"
  ai-tint: "#f1edfc"
  roadmap-grey: "#9aa4b2"
typography:
  display:
    fontFamily: "Chakra Petch, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(2.4rem, 5.6vw, 5.25rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Chakra Petch, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4.4vw, 3.5rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Chakra Petch, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  console-title:
    fontFamily: "Chakra Petch, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.25
  body-lead:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Chakra Petch, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.04em"
  value-mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum, zero"
rounded:
  none: "0px"
spacing:
  cell: "8px"
  grid: "24px"
  panel: "16px"
  gutter: "20px"
  gutter-wide: "32px"
  section: "64px"
  section-wide: "96px"
  page-max: "1320px"
components:
  button-primary:
    backgroundColor: "{colors.crouwel-blue}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 56px 0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.crouwel-blue-deep}"
    textColor: "{colors.paper}"
  button-ruled:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 56px 0 20px"
    height: "48px"
  button-ruled-hover:
    backgroundColor: "{colors.crouwel-blue-tint}"
    textColor: "{colors.crouwel-blue-text}"
  console-button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "34px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "36px"
  pill-allow:
    backgroundColor: "{colors.allow-tint}"
    textColor: "{colors.allow-green}"
    rounded: "{rounded.none}"
    padding: "1px 6px"
  pill-review:
    backgroundColor: "{colors.review-tint}"
    textColor: "{colors.review-amber}"
    rounded: "{rounded.none}"
    padding: "1px 6px"
  pill-deny:
    backgroundColor: "{colors.deny-tint}"
    textColor: "{colors.deny-red}"
    rounded: "{rounded.none}"
    padding: "1px 6px"
  pill-ai:
    backgroundColor: "{colors.ai-tint}"
    textColor: "{colors.ai-violet}"
    rounded: "{rounded.none}"
    padding: "1px 6px"
  panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "{spacing.panel}"
  nav-item-active:
    backgroundColor: "{colors.crouwel-blue-tint}"
    textColor: "{colors.crouwel-blue-text}"
    rounded: "{rounded.none}"
    height: "36px"
  ops-nav-item-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    height: "36px"
---

# Design System: NoosGuard

## Overview

**Creative North Star: "The Gridded Specimen"**

NoosGuard is drawn as a Wim Crouwel type specimen: white grid paper with a 24px hairline construction grid, black ink, and one Crouwel blue. Every decision the product makes (allow, review, deny) is shown as a figure built cell by cell on that grid, and a single heavy blue diagonal, kept in its own strip beside the headline, is the only expressive gesture on a hero. The surface reads like a technical sheet someone ruled by hand, never like a fintech landing page.

Density is honest and structural. Content sits in ruled cells divided by 1px blue or ink rules, not in floating cards. Display type is Chakra Petch, uppercase and tight; reading text is Be Vietnam Pro; JetBrains Mono appears only where the content is a value, an ID or code. Vietnamese is the default language and the system is tuned for it: display leading leaves room for stacked diacritics on capitals.

Motion snaps to cells. Transitions use stepped timing (140-180ms, `steps()`), figures assemble in about 14 frames, the hero diagonal draws once, and reduced-motion shows every finished state immediately. Light is the default theme; dark keeps parity on near-black paper with a lifted blue.

**Key Characteristics:**
- White grid paper, ink, one blue accent; status colors only by palette law.
- Square corners everywhere: radius is zero by token.
- Ruled frames and cell grids instead of cards and shadows.
- Uppercase chamfered display, max 5.25rem on the hero, line-height 1.08.
- Cell-built figures for verdicts, step numbers and scores.
- One large diagonal per hero or closing plate, in a reserved strip that never crosses letters; small trailing diagonals on buttons and links.

## Colors

One accent on white paper; every other hue is a status with a fixed meaning.

### Primary
- **Crouwel Blue** (`crouwel-blue`): the one accent. Primary buttons, frame rules between grid cells, the hero diagonal, the closing plate, focus rings, selection, active nav. In dark mode it lifts to **Night Blue** (`crouwel-blue-night`).
- **Deep Crouwel** (`crouwel-blue-deep`): hover and pressed state of filled blue buttons; text color on white buttons sitting on the blue plate.
- **Blue Text** (`crouwel-blue-text`): blue used as type (labels, links, figures) where the base blue would lose contrast.
- **Blue Wash** (`crouwel-blue-tint`): hover fill of ruled buttons, module cells and specimen case rows, active nav background, Test-mode banner and toggle fill.

### Tertiary (status by palette law)
- **Allow Green** (`allow-green` on `allow-tint`): allowed, released, delivered, available. Never Live mode, never "active" or "connected" as decoration.
- **Review Amber** (`review-amber` on `review-tint`): hold, pending, challenge, risk scores awaiting review.
- **Deny Red** (`deny-red` on `deny-tint`): deny, block, failed, technical faults, destructive buttons.
- **AI Violet** (`ai-violet` on `ai-tint`): model output only: AI feature attributions, model drafts, demo/synthetic data badges.
- **Roadmap Grey** (`roadmap-grey`): the border of roadmap status badges and neutral chart series.

### Neutral
- **Ink** (`ink`): primary text, strong rules (table heads, Live banner, ops header rule, chart baselines), ink-filled active states in the platform console, Live-mode pills (neutral tone).
- **Ink Secondary / Muted** (`ink-secondary`, `ink-muted`): supporting copy, metadata, table cells.
- **Paper** (`paper`): page and surface. **Paper Inset / Elevated** (`paper-inset`, `paper-elevated`): track fills, code chips, small insets.
- **Grid Hairline** (`grid-hairline`): the 24px construction grid behind sheets. **Rule Subtle** (`rule-subtle`): quiet dividers inside panels.
- **Console Ground** (`console-bg`): the slightly cool ground of the dashboards, under white panels.
- **Night** (`night-page`, `night-surface`, `night-ink`, `night-rule`): the dark theme's paper, surface, text and rule; the code block keeps night colors in both themes.

### Named Rules
**The Palette Law Rule.** Green means allow, amber means review, red means deny, violet means AI. No status color is ever decoration, and no other hue carries meaning.

**The One Blue Rule.** Blue is the only accent. Mode, selection, primary action and structure all speak in it; nothing else competes.

**The Violet Is AI Rule.** Violet appears only on model-derived content. The platform (ops) console identifies itself with ink, never violet.

**The Test Is Blue Rule.** Test mode is blue everywhere: a dashed blue rule on a blue wash for banners and the mode toggle, the info (blue) tone for Test pills in tables. Live mode is neutral ink: a solid ink rule, a neutral pill. Green is reserved for allow and amber for review; neither ever marks a mode.

## Typography

**Display Font:** Chakra Petch 500-700 (fallback Be Vietnam Pro, system-ui), self-hosted with Vietnamese subsets
**Body Font:** Be Vietnam Pro 400-700 (fallback system-ui), self-hosted with Vietnamese subsets
**Label/Mono Font:** Chakra Petch for labels; JetBrains Mono for values, IDs and code

**Character:** A chamfered, engineered display face set in caps against a plain, generous Vietnamese-first text face. The mono is a tool, not a voice.

### Hierarchy
- **Display** (700, clamp(2.4rem, 5.6vw, 5.25rem), 1.08, -0.02em, uppercase): the hero headline, one per page, set in broken lines with 16% right padding reserved for the diagonal. Section headers in subpages use the same `g-display` face at 1.5-2.85rem.
- **Headline** (700, clamp(2rem, 4.4vw, 3.5rem), 1.08, uppercase): section titles; the closing plate goes up to 4.5rem.
- **Title** (700, 1.25rem, uppercase): cell titles in pipelines, module cells, steps.
- **Console Title** (700, 26px): dashboard page headers; panel headers drop to 13px, 600, uppercase, 0.04em.
- **Body Lead** (400, 17px, 1.625): section and hero sub-copy, max about 36rem.
- **Body** (400, 14px): cell copy, console text; tables at 13px.
- **Label** (600, 12px, 0.04em, uppercase, blue text): panel names, data keys, status badges (11px, 0.05em).
- **Value Mono** (400, 11-12px, tabular and slashed zero): card numbers, amounts in lines of data, IDs, keys, endpoints, step counters, code.

### Named Rules
**The Diacritic Leading Rule.** Uppercase display never goes below line-height 1.08; Vietnamese capitals (Ề, Ỗ, Ợ) need a full accent row between lines.

**The Display Ceiling Rule.** Display type never exceeds 6rem; the shipped hero tops out at 5.25rem.

**The Mono Is For Values Rule.** JetBrains Mono sets values, identifiers and code only. Headlines, sentences and labels are never mono.

## Layout

A 12-column ruled grid on a 1320px page. Hero splits 7/5 with a blue vertical rule between the headline and the live specimen panel, which runs the full height of its column; inside the headline column the right 16% is a reserved strip for the diagonal, and a 2px blue baseline rule closes the headline; content sections split 5/7 or 6/6 the same way. Below `lg` the columns stack and the vertical rule becomes a horizontal one.

Every band ends in a 1px blue bottom rule, so the page reads as one continuous ruled sheet. Grids of items (pipeline steps, modules, fact strip) are single outer frames subdivided by internal rules, never gapped card rows. The fact strip goes 2x2 on mobile and 4-up on desktop.

Rhythm: the 8px cell is the base unit, the background grid is 24px. Section padding is 64px, 96px at `lg`. Side gutters are 20px, 32px from `sm`. Console panels pad 16px with 10px header bars. Console stat tiles sit in a 3-column grid (2-up on phones, where an odd last tile spans both columns). Mobile drops the 12-column grid but keeps every rule.

**The Ruled Sheet Rule.** Things are separated by rules, not by gaps and shadows. If two blocks touch, a 1px line sits between them.

## Elevation & Depth

Flat. There are no shadows in the system tokens; every button, panel and card declares `box-shadow: none`. Depth comes from rules (1px subtle, 1px blue, 2px blue or ink for emphasis) and from tonal steps of paper (white over the cool console ground, inset grey for tracks and code chips). The grid paper and offset dot texture provide surface without lift. The sticky navbar, chart tooltips and error panels are ruled and flat too: no blur, no shadow. Pressed buttons move 1px down; nothing rises.

**The No Lift Rule.** Surfaces never float. A state change is a rule color, a fill or a 1px press, never a shadow.

## Shapes

Every corner is square: all Tailwind radius steps resolve to 0 and the radius tokens are 0px. Only avatars and status dots stay circular. The recurring silhouette is the diagonal: a 1.5px stroke at -55deg trailing every primary action and linked cell, and one large 4px stroke rising from the 2px baseline rule to the top corner of a reserved right strip (about 14% of the headline width) on the hero, or across the closing plate. It never crosses letters. Figures are built from square cells with a 1px gap.

**The Square Corner Rule.** Radius is zero. A rounded card is an error, not a variation.

**The One Diagonal Rule.** One large diagonal per hero or plate, drawn once, in space reserved for it; it never crosses type. Small diagonals belong only to buttons and linked cells.

## Components

### Buttons
Ruled boxes with a trailing diagonal.
- **Shape:** square (0px), 1px border, 48px tall on marketing surfaces with 20px left and 56px right padding to hold the diagonal; 34px tall in consoles.
- **Primary:** filled Crouwel Blue with white label in Chakra Petch 600, uppercase, 0.03em tracking.
- **Ruled (secondary):** white with an ink rule; on marketing heroes the rule and label turn blue.
- **Hover / Focus:** stepped 140ms change: primary deepens to Deep Crouwel, ruled fills with Blue Wash and turns blue; the diagonal lengthens 18px to 22px. Focus is a 2px blue outline offset 2px. Active presses 1px down.
- **Danger (console):** ruled button with Deny Red border and label.
- **On the blue plate:** white filled and white ruled variants.

### Chips / Status Badges
- **Style:** square, 1px border in the status color over its tint, Chakra Petch 11px 600 uppercase, optional bold 13px icon.
- **State:** the tone always comes from the palette law; product status is honest (available green, in development blue, roadmap grey, technical red, demo violet).

### Cards / Containers
- **Corner Style:** square (0px).
- **Background:** Paper on the console ground or the grid sheet.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px subtle rule for console panels; 1px blue for specimen panels and featured frames.
- **Internal Padding:** 16px in consoles, 20-32px on marketing cells. Panel headers are ruled bars with uppercase titles.

### Inputs / Fields
- **Style:** square, 36px tall, 1px subtle rule, white fill, 14px body text, label above at 12px.
- **Focus:** rule turns blue plus a 1px blue ring.
- **Error / Disabled:** errors in Deny Red text under the field; disabled at 55% opacity.

### Navigation
- **Public navbar:** 68px sticky bar on solid paper (no blur, no shadow) with a subtle bottom rule that turns blue once the page scrolls; Chakra Petch 13px uppercase items in ruled boxes, square VI/EN segmented toggle, filled blue sign-up button.
- **Merchant console sidebar:** active item is a blue-ruled row on Blue Wash with blue text; group labels are 11px uppercase muted.
- **Platform (ops) console:** active item is ink-filled with paper text; list filters are a square segmented control in one 1px ink frame, 36px cells divided by ink rules, Chakra Petch 12px uppercase, the selected cell ink-filled. The header carries a 2px ink bottom rule and an ink badge. Never violet.
- **Mode banner and toggle:** Test mode is a dashed blue rule on Blue Wash with blue text and a blue switch track; Live mode is a solid ink rule with an ink track. In tables, Test keys and accounts carry the info (blue) pill and Live the neutral pill.

### Cell Figure (signature)
Text rendered as 5x7 cell glyphs on the construction grid (cell size 6-14px, 1px gap) in the current text color. When the value changes the cells switch on in reading order over about 14 stepped frames; with reduced motion the finished figure shows at once. The text is exposed as `role="img"` with an accessible label. Used for verdicts (ALLOW, REVIEW, DENY in their palette color), step numbers (blue) and risk scores (review amber).

### Live Specimen Panel
A blue-ruled frame that fills the full height of the hero column: a labelled header ("synthetic" disclosure on the right), a dotted interior showing a decision line, the cell-built verdict, a layer/reason key-value list, then a case list of five full-width rows that share the remaining height. Each row is a three-column grid: mono two-digit number, case name, verdict word in Chakra Petch uppercase in its palette-law color. The active row fills Crouwel Blue with white text; others take Blue Wash on hover. Hover pauses the cycle; the region is `aria-live`.

### Console Trend
A 60-minute stacked bar strip, one slot per minute ending now, so sparse traffic keeps its place in time. Bars stack allow green, review amber and deny red over a 1px ink baseline rule; vertical hairlines mark every 5 minutes; an empty minute shows a 3px track mark instead of nothing. Labels under the baseline are mono −60′, −45′, −30′, −15′, 0′, with a plain-language summary as the caption.

## Do's and Don'ts

### Do:
- **Do** keep blue as the only accent and give every status its palette-law color: allow green, review amber, deny red, violet only for AI.
- **Do** keep every corner square (0px) and separate blocks with 1px rules.
- **Do** set display and headlines in Chakra Petch 700 uppercase at line-height 1.08, never above 6rem.
- **Do** use JetBrains Mono, tabular, only for values, IDs, endpoints and code.
- **Do** build verdicts, step numbers and scores as cell figures that assemble on change and show finished under reduced motion.
- **Do** draw one large diagonal per hero or closing plate, once, in a strip reserved so it never crosses letters.
- **Do** label badges honestly: available, in development, roadmap, technical, demo.
- **Do** mark Test mode in blue (dashed blue rule, info pill) and Live mode in neutral ink.
- **Do** write Vietnamese first; check every display line with stacked diacritics.
- **Do** use stepped transitions (140-180ms, `steps()`) instead of eased flourishes.

### Don't:
- **Don't** use color gradients or glows; the grid paper's hairlines and dot texture are the only drawn surface.
- **Don't** round cards, buttons, panels or inputs.
- **Don't** add drop shadows to lift surfaces.
- **Don't** put eyebrow kickers or pill labels above headlines.
- **Don't** set prose, headlines or labels in monospace.
- **Don't** use amber or green for a mode, or violet for anything that is not AI output.
- **Don't** introduce a second accent hue or recolor status for decoration.
- **Don't** stack gapped card rows; subdivide one ruled frame instead.
