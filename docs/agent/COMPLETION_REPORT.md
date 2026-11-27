# NoosGuard — engineering completion report

_2026-11-28 · branches: NoosGuard `platform-v2`, Amazoo `noosguard-integration` (both pushed)_

## 1. Starting point
Roadmap (docs/PLATFORM_V2.md) phases 0–4 were done; Phase 5 was in progress (Amazoo risk panel shipped,
production seed/judge mode/demo bootstrap uncommitted). The directive of 2026-11-28 describes a website
security-scanning product; NoosGuard is a payment-trust / anti-fraud platform with no scanner. Its sections were
mapped to the real product (ADR-010); no scanner was built — it is not the product and scanning third-party
sites is not authorized.

## 2. Work completed from Phase 5 onward
| Area | What | Commits |
|---|---|---|
| Phase 5 | Merchant risk API `/v1/risk/overview`; Amazoo `/admin/risk` (KPIs, decisions/hour, review queue with release/reject, alerts, Lab runs, Live/Test switch) | a47f46c · amazoo 7273ce7 |
| Phase 5 | Production stack: compose (Postgres + NoosGuard + Amazoo + Caddy HTTPS), bootstrap (generates secrets), remote deploy over SSH, verified backups, rollback, ops guide | 2d18dda · 5910472 |
| Phase 5 | Judge access: demo mode, demo bootstrap (Lab world + trained, two-person-approved model in ~40 s), JUDGES.md | 2d18dda |
| Security | 15-finding independent review; 14 fixed, 1 partly (see §10) | 2a9c313 · amazoo 268dffb · edf412c |
| Platform | Multi-node safety: NG_ROLE, leased webhook claims, AI-cycle advisory lock, graceful shutdown as PID 1 | c2b6e81 · edf412c |
| Admin | Per-business permissions in older pages, dense bulk review queue, currency-correct money, System health, retention, CSV exports, catalog accuracy | c7f087f · 8a09949 |
| Design | Callout/toneText vocabulary, theme bug fix, component-system documentation | 0b37439 |
| Infra | Sourced infrastructure research, CI workflow | 5910472 (Team A) |

## 3. Administrative interfaces (all accounted for)
| Surface | Users | State |
|---|---|---|
| NoosGuard console `/admin` — Overview, Analytics, Security events, NoosAI & review, Models & training, Shield & Pulse, Sandbox Lab, Customers, Cards & banks (+ Blocked devices), Connections, API & webhooks, Members, Settings (+ Data retention) | business owners, admins, analysts, approvers, viewers | Live data; per-business permission matrix in UI and server |
| Console platform section — All businesses, Staff users, **System health** (new), Product modules | NoosGuard staff | Live data; staff-only |
| Console public — login (demo accounts in demo mode), signup, onboarding wizard | merchants, judges | Verified end to end |
| NoosID app `/id` (PWA) — approvals, passkeys, cards, linked shops, account | shoppers | Verified with a virtual authenticator |
| Amazoo admin `/admin/risk` (new) and existing Amazoo admin | shop staff | Release/reject verified; settlement via signed webhook |

## 4. Infrastructure
- **Current (implemented):** one VPS, docker compose, Caddy automatic HTTPS, PostgreSQL 16, nightly verified
  `pg_dump` with 14-day retention, release-swap deploys with rollback, CI on GitHub Actions.
- **Evaluated:** VPS/PaaS (DigitalOcean, Hetzner, Lightsail, Fly.io, Render, Vietnamese providers), managed
  Postgres (DO, Neon, Supabase, FPT), object storage (R2, B2), queues (pg-boss, Upstash), cache, auth (Auth0 vs.
  in-house), observability (Grafana Cloud, Sentry, UptimeRobot) — `docs/agent/INFRASTRUCTURE_RESEARCH.md`, every
  price with source and access date; unverifiable figures marked "unverified".
- **Recommended:** judged demo on a 2 vCPU / 4 GB Singapore VPS (~$24–29/month; ~27–31 ms to HCMC). Production
  path: 2 web nodes + 1 worker behind a load balancer, managed Postgres with standby/PITR, event bus on
  LISTEN/NOTIFY (~$230–260/month for HA). The first server step for that path is already in the code (NG_ROLE,
  leased webhooks, AI lock); remaining: shared rate-limit store, LISTEN/NOTIFY bus, Lab jobs table.

```mermaid
flowchart LR
  U[Shoppers / judges] -->|HTTPS| C[Caddy :443]
  C --> NG[NoosGuard\nconsole · API · NoosID · SDK]
  C --> AZ[Amazoo shop + admin]
  AZ -->|secret key| NG
  NG -->|signed webhooks\n(internal allowlist)| AZ
  NG --> PG[(PostgreSQL)]
  AZ --> PG
  PG -. nightly pg_dump .-> B[backups/ (+ off-site recommended)]
```

## 5. Design system and branding
Existing NoosGuard identity kept (sky-blue accent, Inter/JetBrains Mono, light/dark admin themes, Test=amber /
Live=green). This round: one `Callout` + `toneText` vocabulary on the shared tone tokens replacing ad-hoc colour
boxes, a contrast bug fixed (OS dark mode leaking into a light console), and `DESIGN.md` → "Console & app
component system" (components, tones, themes, permission rule, per-page states checklist).

## 6. Configuration with real effect
Per-business: data retention (Test/Live days, enforced hourly), playbooks (with checker rule for loosening),
Pulse limits, webhook URL (validated), modules, sites/origins. Platform: `NG_DEMO_MODE`, `NG_TRUST_PROXY`,
`NG_WEBHOOK_INTERNAL_HOSTS`, `NG_LAB_MAX_CONCURRENT`, `NG_ROLE`, `NG_RP_ID/ORIGINS`, seed secrets (required in
production). Not built: email/SMS notifications (no mail provider configured) — the console uses live in-app
events and webhooks.

## 7. Security improvements
See QA_REPORT.md §Security review. Highlights: account-takeover path via device re-binding closed on both sides;
platform credentials can no longer leak through demo mode; SSRF-safe webhook egress; owner/approver governance;
Test/Live isolation completed (idempotency, console writes); forged Shield telemetry refused; rate limits keyed
by account+IP with trusted-proxy handling; caps on heavy jobs.

## 8. Test results
NoosGuard server 63/63, frontend 12/12, typecheck (SPA + server) clean, production SPA build OK; Amazoo
typecheck, 5/5 tests and `next build` OK; production-mode hardening checks; browser E2E for every major flow and
a page-by-page review across four roles and phone width (0 page errors, 0 horizontal overflow).

## 9. Remaining tasks and blockers
| Task | Blocker |
|---|---|
| Deploy to a VPS; issue certificates; real-phone passkeys | **SSH host + domain** from the owner (`NG_DOMAIN=… SHOP_DOMAIN=… NG_DEMO_MODE=true deploy/remote-deploy.sh user@host --demo-data`) |
| Validate compose + Caddyfile with real tools | Docker not installed here; binary download denied by session policy — run `docker compose config` / `caddy validate` on the server (bootstrap fails fast) |
| ESLint configuration | none exists in the repo (pre-existing) |
| Multi-node: shared rate limits, LISTEN/NOTIFY bus, Lab jobs table | not needed for one VPS; plan in INFRASTRUCTURE_RESEARCH.md §2.2 |
| Email/SMS notifications | needs a provider + credentials |
| `ng-window-v1` retraining | out of scope so far (fixed reference model) |

## 10. Known limitations (honest)
- Sandbox only: no real money, simulated gateway and issuer; AI metrics on Lab data are optimistic (UI warns).
- Webhook egress has a DNS-rebinding window between check and connect.
- Amazoo's card fingerprint is BIN+last4 (collisions possible) because the PAN never reaches Amazoo's server.
- A merchant may release held payments through its API key without NoosGuard's APPROVER (by design; documented).
- No app-level Content-Security-Policy yet (Caddy adds HSTS and other headers).
- `NG_SECRETS_KEY` cannot be rotated yet; losing it makes stored webhook secrets unrecoverable (back it up).

## 11. Deployment readiness
Ready to deploy once a host and domain exist; every step is scripted and the production server boot is
verified locally. Not deployed.

## 12. Operating the platform
- Deploy/update: `deploy/remote-deploy.sh user@host [--demo-data]` · rollback: `deploy/rollback.sh` on the server
- Backups: `deploy/backup.sh` (cron line in the script header); restore drill in `deploy/README.md`
- Health: console → Platform → System health; `GET /healthz` for uptime monitors
- Logs: `docker compose -f deploy/docker-compose.prod.yml logs -f noosguard`
- Demo data: `docker compose … exec noosguard node --import tsx server/scripts/demoBootstrap.ts`
- Judges: `docs/JUDGES.md`; agent recovery: `docs/agent/AGENT_RUNBOOK.md`
