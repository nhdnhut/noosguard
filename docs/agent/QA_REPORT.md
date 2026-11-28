# QA report

Evidence only — everything listed was actually run. Dates are 2026-11-27/28.

## Automated
| Suite | Command | Result |
|---|---|---|
| NoosGuard server (API, NoosID, Lab, NoosAI, platform, security, ops, egress) | `npm run test:server` | 63/63 pass |
| NoosGuard frontend | `npx vitest run` | 12/12 pass |
| NoosGuard typecheck (SPA + server) | `npx tsc --noEmit`, `-p tsconfig.server.json` | pass |
| NoosGuard production SPA build | `VITE_APP_ENV=production npx vite build` | pass |
| Amazoo tests | `npx vitest run` | 5/5 pass |
| Amazoo typecheck | `npx tsc --noEmit` | pass |
| Amazoo production build | `npx next build` | pass (55 pages; /admin/risk 7.7 kB) |

## Browser end-to-end (Chrome via Playwright, real servers)
| Flow | Result |
|---|---|
| Self-serve signup → onboarding → first API call auto-verifies | pass, 0 page errors |
| NoosID passkey (CDP virtual authenticator): sign-up, link, approve, freeze card, re-sign-in | pass |
| Amazoo checkout → NoosID app approval → order PAID | pass |
| Sandbox Lab: 10,000-card generation (6.1 s), botnet, skimmer, cash-out | pass |
| NoosAI loop: train (owner) → shadow → request → approve (approver, separate session) | pass; botnet live cards 42→5, real-shopper friction 4→0 |
| Amazoo admin Fraud & risk: live/test switch, release held order | pass; queue 8→7 then settles via webhook |

## Production hardening (NoosGuard booted with NG_MODE=production)
| Check | Result |
|---|---|
| Boot refused without seed secrets | pass (exit 1, explicit message) |
| Boot refused with the development secrets key | pass |
| Dev password / dev live API key rejected | pass (401 / 401) |
| Session cookie flags | `HttpOnly; Secure; SameSite=Strict` |
| Demo accounts hidden unless NG_DEMO_MODE=true | pass (`{"enabled":false}`) |

## Not verified (and why)
- `deploy/docker-compose.prod.yml` and `deploy/Caddyfile` were checked for YAML/shell syntax only. Docker is
  not installed here, and downloading the `caddy`/`docker-compose` binaries to validate them was denied by
  the session's permission policy. First real validation will be `docker compose config` + `caddy validate`
  on the server (bootstrap.sh fails fast on errors).
- Real-phone passkeys across devices: need the HTTPS domain (passkeys are bound to the RP ID).
- No deployment yet: SSH host + domain not provided.

## Fixed during QA (Phase 5)
- Amazoo admin header clock caused a hydration mismatch on every admin page → rendered client-side only.
- Amazoo NoosGuard client crashed on non-JSON responses → reported as `bad_response`.
- Risk chart columns had no height (empty chart) and one busy hour filled the width → 24 fixed slots.
- Production seed silently used a development live publishable key and a localhost shop origin → required from env.

## Security review (Team E, 2026-11-28)
Independent read-only review with proof-of-concept scripts against local servers. 15 findings; status after fixes:

| ID | Severity | Finding | Status | Evidence |
|---|---|---|---|---|
| E-08 | High | Device-binding swap bypassed NoosID (ATO) | Fixed (NoosGuard + Amazoo) | noosid.test.ts "device-key bypass protections" |
| E-01 | High | Demo endpoint exposed platform-admin password | Fixed | prod-mode run: demo lists owner/approver only; admin rejects demo password (401); demo locks 403 |
| E-02 | Medium | ADMIN could demote/remove OWNER, appoint APPROVER | Fixed | security.test.ts E-02 |
| E-05 | Medium | Webhook SSRF / internal port oracle | Fixed (residual: DNS rebinding between check and connect) | egress.test.ts, security.test.ts E-05 |
| E-04 | Low–Med | Idempotency replay across Test/Live | Fixed (migration 006) | security.test.ts E-04 |
| E-13 | Low–Med | Pending approval survived re-link | Fixed | code path; covered by link/approval flow tests |
| E-07 | Low–Med | Rate-limit gaps (XFF spoof, targeted lockout, no caps) | Fixed (per-process limits; multi-node needs shared store) | manual + unit |
| E-03 | Low | Cross-tenant Lab run stop | Fixed | security.test.ts E-03 |
| E-09 | Low | Test console could modify Live objects | Fixed | security.test.ts E-09 |
| E-10 | Low | Forged Shield telemetry with public key | Fixed (Origin required; CSP by document URL) | noosguard.test.ts Shield |
| E-12 | Low | Lab email squatting | Fixed (reserved domain) | — |
| E-14 | Low | Playbooks bypassed maker-checker | Fixed (loosening needs `approve`) | security.test.ts E-14 |
| E-06 | Low/Info | Link-code oracle not throttled | Fixed | — |
| E-11 | Info | Non-finite page param → 500 | Fixed | — |
| E-15 | Info | Design notes | Partly fixed: password change ends other sessions; recovery-code regeneration needs fresh sign-in. Open: Amazoo card fingerprint is sha256(BIN+last4) (collisions; PAN never reaches Amazoo's server by design); merchant-API release bypasses NoosGuard's APPROVER (by design, documented); app-level CSP not set | — |

## Additional checks this round
| Check | Result |
|---|---|
| Graceful shutdown (`node --import tsx`, SIGTERM) | exit 0, DB closed |
| Page-by-page console review (owner light, approver dark, platform analyst, owner 390 px) | 0 page errors, 0 horizontal overflow on all routes |
| Permission UI fix (approver sees release/approve; owner manages keys) | verified in browser screenshots |
| Money formatting (VND minor units) and per-currency totals | verified in browser |
| System health / retention / CSV export | ops.test.ts + browser (download parsed, retention saved) |
| CI workflow steps run locally (Team A) | all pass (Node 26 locally; CI pins 22) |

## Known gaps
- ESLint has no flat config in this repo (`npx eslint` fails to start) — pre-existing; CI does not lint.
- Webhook egress DNS-rebinding window (check-then-connect).
- Rate limits and the live event bus are per process (fine on one node; multi-node plan in INFRASTRUCTURE_RESEARCH.md).
- `pg_try_advisory_xact_lock` path verified only by typecheck (no real PostgreSQL here; PGlite path tested).
