---
version: 1
slug: "src-app-layouts-publiclayout-tsx"
primary_target: "src/app/layouts/PublicLayout.tsx"
related_targets: ["src/app/routes/public/HomePage.tsx","src/app/layouts/AdminLayout.tsx","src/app/layouts/OpsLayout.tsx","src/console/ui.tsx"]
---

# Surface: NoosGuard 2.0 world — public site (Persuade), dash + admin (Operate), NoosID (Operate, mobile)

Mode: Persuade for site.*; Operate for dash (/admin), admin (/ops) and NoosID (/id). One world across all.
Audience: Vietnamese small sellers and individual sellers (sign up, protect checkout), enterprise evaluators and hackathon judges.
Job: make "every payment is checked, explained and approved by a human when it matters" legible in one viewport, then get the seller into a free Test account.
Constraints: vi default + en parity; honest status badges; never a payment processor; demo numbers labelled; content dominant; light default with dark parity in consoles; reduced motion = static.
Replaces: the "Continuous Drafting Sheet" ASCII world (retired; the AsciiField background is removed everywhere).

## Direction contract

THESIS: NoosGuard as a gridded specimen sheet: every decision is a figure built cell by cell on a visible construction grid, and one blue diagonal is the only gesture, marking the moment of approval. Refuses the fintech default of gradient hero, screenshot and card row.

OWN-WORLD: White grid paper (#FFFFFF with #E6EBF2 hairline grid, offset dot texture) and Ink #111111; one Crouwel-blue accent #0A5CFF (dark: #4D8BFF on #0B0E14); chamfered display Chakra Petch, uppercase, tight; neutral text Be Vietnam Pro; values in JetBrains Mono. Square frames with 1px blue or ink rules, buttons as ruled boxes with a trailing diagonal. Status by palette law: allow #12A150, review #D98E04, deny #E5484D; violet #7A5BD8 only for AI.

STORY: Visitor reads "MỖI GIAO DỊCH / ĐƯỢC KIỂM / BẰNG LOGIC" built on the grid, watches a live specimen panel decide a test payment (stolen card blocked, layer named), sees the four modules as ruled cells, and starts a free account or opens the dashboard.

FIRST VIEWPORT: 12-column ruled grid. Left 7 cols: three-line chamfered headline at ~9vw, one blue diagonal crossing the last line, one-line sub, primary "TẠO TÀI KHOẢN MIỄN PHÍ ⁄" filled blue box + secondary ruled "XEM DEMO". Right 5 cols: "LIVE SPECIMEN" ruled panel cycling real Lab decision lines (synthetic, labelled) with a cell-built verdict figure. Bottom strip: four mono figures as ruled cells.

FORM: Wim Crouwel gridded type specimen (catalog challenger, chosen by the user); seed: seed:b44b95d702485b34.
Signature interaction: verdict figures assemble cell by cell when a decision lands; the diagonal draws once. Motion grammar: snap to cells, 180ms steps, no easing flourishes.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
