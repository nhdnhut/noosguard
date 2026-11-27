# QA report

Evidence only — everything listed was actually run. Dates are 2026-11-27/28.

## Automated
| Suite | Command | Result |
|---|---|---|
| NoosGuard server (API, NoosID, Lab, NoosAI, platform) | `npm run test:server` | 50/50 pass |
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
