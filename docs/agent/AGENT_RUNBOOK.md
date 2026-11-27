# Agent runbook — NoosGuard

How any agent (or person) resumes this work safely.

## Repositories
| Repo | Path | Branch | Remote |
|---|---|---|---|
| NoosGuard (service + console + NoosID app) | `/home/nhut-nguyen/noosguard` | `platform-v2` | GitHub (pushed after every phase) |
| Amazoo (reference merchant) | `/home/nhut-nguyen/amazoo` | `noosguard-integration` | `github.com/nhdnhut/amazoo` |

## Resume procedure
1. Read `AGENT_PROGRESS.md` (current phase, last checkpoint) and `AGENT_TASKS.md` (statuses).
2. `git status` in both repos. Uncommitted changes are work in progress — never discard them; finish or commit them.
3. Verify the baseline before changing anything:
   - `npx tsc --noEmit && npx tsc --noEmit -p tsconfig.server.json`
   - `npm run test:server` (expects all green) and `npx vitest run`
   - Amazoo: `npx tsc --noEmit && npx vitest run`
4. Continue with the first task marked `IN_PROGRESS`, then `TODO` in dependency order.
5. Update `AGENT_PROGRESS.md` before every phase transition and after every commit.

## Rules
- Commit + push after each completed, verified unit of work (user instruction: "nhớ lưu các session lên github").
- Commit messages end with the Co-Authored-By line given by the harness.
- Never commit `.env`, secrets, `.claude/`, `.gemini/`, `skills-lock.json`.
- Never deploy, buy services, or change DNS without explicit authorization (VPS SSH + domain not yet provided).
- Never mark something verified that was not run. Record evidence in `QA_REPORT.md`.
- Security testing only against these two local projects.

## Local run
- NoosGuard: `NG_DATABASE_URL=memory:// NG_SERVE_SPA=true PORT=8787 npx tsx server/index.ts` (after `npx vite build`)
- Amazoo: `npx next dev -p 3000` (uses its `.env`; live key + test key)
- Demo data: `NG_BASE_URL=http://localhost:8787 npx tsx server/scripts/demoBootstrap.ts` (~40 s, idempotent)
- Screenshot/E2E scripts used during development live in the session scratchpad (not in repo).

## Rate limits / quota
This environment is an interactive Claude Code session. It cannot sleep through a hard quota and resume on
its own; when the session is interrupted, the next session resumes from these files. No supervisor or
auto-restart wrapper is installed (see `ARCHITECTURE_DECISIONS.md`, ADR-009).
