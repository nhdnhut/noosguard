# AGENTS.md — rules for any coding agent in this repo

Start by reading **`docs/HANDOFF.md`**. It covers the product, live deployment, accounts,
code map, feature status, known issues and next steps. Read `DESIGN.md` before UI work.

## Hard rules (the user set these; do not relax them)
1. **Secrets:**
   - Secrets live only in `deploy/.env` (gitignored). Never print, log, commit, or send
     any value from it to an outside service.
   - Do not put credentials in docs. The submitted guide PDF is filled from a gitignored
     local copy (see HANDOFF §9).
2. **No fake metrics, ever.** Every number in UI, docs, slides or film comes from real
   data or a real test.
3. **Honesty:**
   - Never call something verified unless you ran it.
   - Report failures with their output.
4. **Authorization limits:**
   - Allowed: deploying to *this machine* and Cloudflare `workers.dev`.
   - Needs the user's explicit OK: paid cloud resources, DNS changes, deploys anywhere
     else, security testing of systems we do not own.
   - Commit freely. Push only to the existing branches (`platform-v2`, and Amazoo's
     `noosguard-integration`) when the user asks.
   - Never merge to `main` without being asked.
5. **Maker-checker stays:**
   - Never act as both people. Policies and models need a second approver; releasing a
     held payment needs `sessions.review`.
   - The AI assistant only **proposes**; actions run after the same user clicks Agree,
     with their permissions.
6. **Accounts:**
   - Do not enforce staff 2FA.
   - Shared jury accounts (`*@judges.local`) must keep working; never change their
     credentials.
7. **E2E cleanup:** after any *manual* Playwright run against the live sites, run
   `e2e/cleanup.mjs` (inside `e2e-runner`), or Amazoo stock stays reserved.
8. **Never run `~/Downloads/ClaudeKeyTool.sh`** (third-party reseller tool).

## Conventions
- **Migrations:**
  - Add a new `server/migrations/NNN_name.sql` and its sha256 in
    `server/migrations.lock.json`.
  - Never edit an applied migration.
- **Dockerfile:** if server code imports a file from `src/`, add a COPY to the Dockerfile.
  `server/dockerfile.test.ts` checks this.
- **i18n:** every UI string goes in both `src/i18n/locales/vi` and `.../en`.
- **Build and deploy one service at a time** (about 6 GB RAM):
  ```bash
  cd deploy
  C="docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml -f docker-compose.local.yml --env-file .env"
  $C build <svc> && $C up -d <svc>
  ```
- **Before saying done:**
  - Run both typechecks, then `env -u ANTHROPIC_API_KEY npm run -s test:server` and
    `npx vitest run`.
  - Deploy, then queue E2E (HANDOFF §7) and wait for PASSED.
- **Commits:** conventional style (`feat(scope): …`, `fix(scope): …`), explaining *why*.

## Jury login check (run after any auth change)
```bash
set -a; . deploy/.env; set +a; P="$NG_JUDGE_PASSWORD"
j(){ python3 -c "import json,sys;print(json.dumps({sys.argv[1]:sys.argv[2],'password':sys.argv[3]}))" "$1" "$2" "$3"; }
curl -s -X POST https://$NG_HOST_ADMIN/api/auth/login -H 'content-type: application/json' -d "$(j email momotech-admin-site "$P")" | head -c 120; echo
curl -s -X POST https://$NG_HOST_DASH/api/auth/login  -H 'content-type: application/json' -d "$(j email momotech-admin-dash "$P")" | head -c 120; echo
curl -s -X POST https://$NG_HOST_ID/noosid/api/judge-login -H 'content-type: application/json' -H 'x-noosid: 1' -d "$(j username momotech-admin-noosid "$P")" | head -c 120; echo
curl -s -X POST https://$SHOP_DOMAIN/api/auth/login -H 'content-type: application/json' -d "$(j email momotech-admin-amazoo "$P")" | head -c 120; echo
curl -s -X POST https://$SHOP_DOMAIN/api/auth/login -H 'content-type: application/json' -d "$(j email momotech-user-amazoo "$P")" | head -c 120; echo
curl -s -X POST https://$MERCH_DOMAIN/api/admin/login -H 'content-type: application/json' -d "$(j username momotech-admin-merch "$P")"; echo
```
