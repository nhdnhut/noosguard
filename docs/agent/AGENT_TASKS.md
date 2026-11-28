# Task inventory

Status: TODO · IN_PROGRESS · DONE · BLOCKED

| ID | Task | Status | Depends on |
|---|---|---|---|
| P5-1 | Merchant risk overview API + Amazoo admin page | DONE | — |
| P5-2 | Production seed + judge demo mode + demo bootstrap | DONE | — |
| P5-3 | Production compose, Caddy HTTPS, bootstrap + remote deploy scripts | DONE | P5-2 |
| P5-4 | Validate deploy config locally (prod boot, next build done; caddy/compose validate on server) | DONE (partial, see QA) | P5-3 |
| P5-5 | Judge guide | DONE | P5-3 |
| P5-6 | Deploy to VPS | BLOCKED (SSH + domain) | P5-4 |
| D-1 | Persistent agent checkpoint files | DONE | — |
| D-2 | Project inventory + discrepancy record (directive vs. product) | DONE (ADR-010, completion report) | — |
| A-1 | Infrastructure research with sources (INFRASTRUCTURE_RESEARCH.md) | DONE (Team A) | D-2 |
| A-2 | Repo-side infra: CI, ops guide, rollback, verified backups, NG_ROLE, leased webhooks, AI lock, graceful shutdown | DONE | A-1 |
| B-1 | Design system audit: Callout/toneText, theme bug, DESIGN.md component system | DONE | D-2 |
| C-1 | Inventory every admin surface (NoosGuard console, NoosID app, Amazoo admin) | DONE | D-2 |
| C-2 | Gaps: per-business permissions in old pages, review queue, system health, exports, catalog | DONE | C-1 |
| D-3 | Config with real effect: retention, Lab concurrency, trust proxy, webhook allowlist, demo mode | DONE (notifications: not built — no mail provider) | C-1 |
| E-1 | QA + security review; QA_REPORT.md | DONE (15 findings; 14 fixed, E-15 partly) | C-2, D-3 |
| F-1 | Final completion report | DONE (COMPLETION_REPORT.md) | all |
