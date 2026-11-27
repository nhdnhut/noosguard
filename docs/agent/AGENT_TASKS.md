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
| D-2 | Project inventory + discrepancy record (directive vs. product) | TODO | — |
| A-1 | Infrastructure research with sources (INFRASTRUCTURE_RESEARCH.md) | TODO | D-2 |
| A-2 | Implement repo-side infra improvements chosen in A-1 (CI, backups, observability) | TODO | A-1 |
| B-1 | Design system audit + tokens/components consolidation | TODO | D-2 |
| C-1 | Inventory every admin surface (NoosGuard console, NoosID app, Amazoo admin) | TODO | D-2 |
| C-2 | Fill real gaps found in C-1 (settings, audit, reports/export, system health) | TODO | C-1 |
| D-3 | Configuration capabilities with real effect (retention, notifications, rate limits) | TODO | C-1 |
| E-1 | QA + security review; QA_REPORT.md | TODO | C-2, D-3 |
| F-1 | Final completion report | TODO | all |
