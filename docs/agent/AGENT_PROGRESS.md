# Agent progress

_Last updated: 2026-11-28_

## Where we are
Roadmap (docs/PLATFORM_V2.md) phases 0–4 are done, verified and pushed. **Phase 5 in progress.**

| Phase | Scope | State | Evidence |
|---|---|---|---|
| 0 | Service, console, Amazoo integration | done | commits cc6c026, 6c5ec03 |
| 1 | Cloudflare-style dashboard, onboarding, Test/Live | done | 5e73762 |
| 2 | NoosID passkeys, PWA, linking, dynamic-linked approvals | done | 8ff9075 / amazoo 5d87068 |
| 3 | Sandbox Lab | done | c371539 |
| 4 | NoosAI training loop, registry, playbooks | done | 6730465 |
| 5 | Amazoo admin risk panel; VPS deploy; judge access | **in progress** | a47f46c / amazoo 7273ce7 |

## Phase 5 detail
- [x] `/v1/risk/overview` + Amazoo `/admin/risk` (verified in browser: release from queue 8→7, webhook settles)
- [x] Production-safe seed (all keys + shop origin from env; refuses dev constants in production)
- [x] Judge demo mode (`NG_DEMO_MODE`), server-driven demo accounts on login page
- [x] `server/scripts/demoBootstrap.ts` (verified: 36 s, idempotent)
- [x] Amazoo seed password overrides for public deploys
- [x] Production compose + Caddy + bootstrap/remote-deploy/backup scripts (deploy/)
- [x] Validated: production-mode boot (hardening checks), Amazoo `next build`, script/YAML syntax
- [ ] Not validated: `caddy validate` / `docker compose config` (no Docker; binary download denied) — run on server
- [x] Judge guide (docs/JUDGES.md)
- [ ] Commit + push
- [ ] **Blocked:** actual VPS deployment — needs SSH host + domain from the user

## Next after Phase 5
Directive "Multi-team upgrade" (2026-11-28): infrastructure research, design system, admin inventory,
configuration, QA. See AGENT_TASKS.md.
