# NoosGuard — Complete handoff (state as of 2026-12-01)

**English** · [Tiếng Việt](TAI-LIEU-KY-THUAT.md) (a Vietnamese technical document for people, without internal notes)

This file is the single source of truth for an agent (Codex or any other) taking over.
Read `AGENTS.md` (hard rules) first, then this file top to bottom. Everything below was
checked against the code and the running system on 2026-12-01; where something is not
verified it says so.

---

## 0. TL;DR

- **What it is:** NoosGuard is an anti-fraud trust layer that runs *next to* a shop's
  payment provider (Stripe / PayPal). Every order is checked before money moves:
  - velocity and botnets (NoosPulse);
  - the device signing the exact order, or the owner approving with a passkey (NoosID);
  - foreign scripts on the checkout page (NoosShield);
  - ML models and fraud-ring graphs (NoosAI).

  The result is **ALLOW / HOLD for a human / DENY**, always with reasons. A Claude
  assistant analyses the business's real data and **performs actions only after the user
  clicks "Đồng ý" (Agree)**, with that user's permissions, audited.
- **Competition:** "Imagine the Future Workspace (Human Centered. AI Powered)". Topics:
  AI assistant / cybersecurity / anti-fraud. The product must be usable online by judges;
  AI must be core.
- **Status:**
  - Deployed and working on public `*.workers.dev` addresses.
  - E2E 9/9 passed on the live system (2026-12-01).
  - Server tests 211, frontend 14, merch 19, Amazoo 6, all green (2026-12-02).
  - Full UI crawl 2026-12-02: 124 pages on 6 hosts, desktop + mobile, 0 JS errors; the bugs it found were fixed the same day.
  - Real sandbox payments verified with Stripe (test mode) and PayPal (sandbox) on both
    demo shops.
- **Submission deliverables:** all built, in `~/Downloads/NoosGuard-NopBai/` (see §9).

---

## 1. Product

### Modules
| Module | What it does | Where |
|---|---|---|
| **NoosGuard API** | `/v1` for shops: create a session per order, device enrolment, decision, payment link, events, Pulse check, hosted checkout pages | `server/routes/v1.ts`, `server/services/trust.ts` |
| **NoosPulse** | Velocity / card-testing / botnet / block lists before the bank | `server/services/pulse.ts` |
| **Device binding** | Non-extractable P-256 key in the browser signs a 10-field canonical payload of the order | `public` SDK `noosid.js`, `trust.ts` |
| **NoosID** | Passwordless app (passkeys/WebAuthn, Web Push): the account owner approves a payment seeing amount, shop, order | `src/app/routes/noosid/`, `server/routes/noosid.ts`, `server/services/noosid.ts` |
| **NoosShield** | Checkout-page script monitoring (DOM input listeners, new scripts, CSP reports) | `server/services/shield.ts`, `/v1/shield/*` |
| **NoosAI** | Feature capture, logistic + GBDT models trained on human labels, shadow → second-person approval → champion, playbooks, anomaly windows, transaction network (union-find rings, risk propagation), map analysis, explanations | `server/services/ml/*`, `noosai.ts`, `graph.ts`, `anomaly.ts`, `insight.ts`, `copilot.ts` |
| **Advisory baseline** | Platform model trained only on Sandbox Lab ground truth; scores businesses without an approved champion. **Advisory:** never holds, never waives, never alone suggests "reject" | `server/services/ml/baseline.ts`, `playbooks.ts`, `copilot.ts` (`ruleSuggestion`) |
| **AI assistant (dashboard)** | Claude with read-only tools on non-identifying data + `propose_action` (Agree to run) | `server/services/assistant.ts`, `assistantActions.ts`, `server/routes/assistant.ts`, `src/console/Assistant.tsx` |
| **Staff assistant (admin)** | Platform-wide read tools + staff proposals (platform admins only) | `server/services/staffAssistant.ts`, `server/routes/opsPlatform.ts` |
| **Cases** | Manual/auto fraud cases, assign, notes, mentions, evidence pack (chargeback), resolve | `server/services/cases.ts`, `server/routes/cases.ts` |
| **Connectors** | Stripe + PayPal dispute webhooks → fraud label + DISPUTE case | `server/routes/connectors.ts`, `server/services/connectors.ts` |
| **Webhooks out** | HMAC-SHA256 signed (`session.held/released/rejected`, `policy.activated`, `ping`), rotation, replay, test | `server/services/webhooks.ts` |
| **Sandbox Lab** | Simulated attacks in TEST mode (baseline, card_testing, skimmer, ato, cashout, auto_order) with step-by-step layer results and one-click responses | `server/services/lab/*`, `server/routes/lab.ts` |
| **SDK / plugins** | `@noosguard/node` 1.3.0 (served as tgz from the site), WooCommerce plugin, hosted checkout page `/pay/:id` | `sdk/node`, `integrations/woocommerce`, `server/routes/pay.ts` |

### Demo shops (separate repos)
- **Amazoo** (`~/amazoo`, Next.js 15 + Drizzle) is the large reference marketplace.
  - Payment adapters: STRIPE (Checkout), **PAYPAL (Orders v2, new)**, CARD and PAYQR.
    CARD and PAYQR are simulated and only used when Stripe is not configured.
  - Has its own admin and roles.
  - Uses NoosGuard in **LIVE** mode for real shop checkouts; Sandbox Lab data is in TEST mode.
- **NoosForge Merch** (`~/noosforge-store`, Hono + React/Vite) is the small-shop example.
  - Payments: Stripe Checkout + PayPal JS SDK buttons.
  - The store admin connects NoosGuard by pasting keys.
  - The storefront branding is "CORTIS merch · TEST STORE" with a test-store disclaimer bar.
- **WP Test Shop** (WordPress + WooCommerce + plugin) is a separate compose project
  (`deploy/wp-test`) used by E2E journey 6.

---

## 2. Live deployment

### Public addresses
| What | URL |
|---|---|
| Marketing site | https://site.noosguard.workers.dev |
| Business dashboard | https://dash.noosguard.workers.dev/admin |
| Platform admin (staff) | https://admin.noosguard.workers.dev/ops |
| NoosID | https://id.noosguard.workers.dev |
| Amazoo | https://amazoo.noosguard.workers.dev |
| Merch | https://merch.noosguard.workers.dev |
| NoosGuard connector (PayPal/Stripe) | `https://site.noosguard.workers.dev/connectors/{stripe,paypal}/<token>` |

The host variables are `NG_HOST_SITE`, `NG_HOST_DASH`, `NG_HOST_ADMIN`, `NG_HOST_ID`,
`SHOP_DOMAIN` and `MERCH_DOMAIN`.

**Host rules:**
- Staff may sign in only at the admin host.
- Businesses may sign in only at dash.
- There is no automatic sign-in hand-off between hosts.

### Topology (single machine, no open ports)
```
Visitor → Cloudflare Worker (*.workers.dev, deploy/edge/worker.js; adds X-Ng-Edge-Secret + client IP)
        → Cloudflare Quick Tunnel (cloudflared containers: tunnel-guard, tunnel-shop, tunnel-merch)
        → Caddy (Caddyfile.edge: serves only requests carrying NG_EDGE_SECRET)
        → noosguard:8787 | amazoo:3000 | merch
        → postgres:16 (databases: noosguard, amazoo, merch)
```
- **Containers:** `noosguard`, `amazoo`, `merch`, `postgres`, `caddy`, `tunnel-*` and
  `e2e-runner`. Compose project `noosguard`.
- **WordPress:** WordPress test shop is the separate project `noosguard-wptest`.
- **Quick-tunnel URLs** change whenever a tunnel container restarts.
  - `deploy/edge/watchdog.sh` (cron every 3 min) detects this and runs
    `deploy/edge/deploy-workers.sh`, which uses `wrangler` and needs a one-time `npx wrangler login`.
  - Watchdog events appear in `/ops/status`.
- **Cron** (`crontab -l`, tagged `# noosguard-ops`):
  - `backup.sh` at 03:15 (pg_dump of all DBs into `deploy/backups/`);
  - `restore-check.sh` at 03:45;
  - the watchdog every 3 minutes.

### Deploy commands (exactly as used)
```bash
cd ~/noosguard/deploy
C="docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml -f docker-compose.local.yml --env-file .env"
$C build noosguard && $C up -d noosguard      # likewise: amazoo, merch, e2e-runner
```
- **Never `$C up -d` without a service name, and never `$C up -d caddy`:**
  - `docker-compose.local.yml` swaps Caddy to `Caddyfile.local`, an https redirect.
  - Every public address then answers 308 to itself. This happened on 2026-12-02 for about 5 minutes.
  - Caddy, tunnels and plain restarts use the edge set only:
    `docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env`.
- **After a reboot or crash:**
  - Run `deploy/recover.sh`: database → apps one at a time → edge → public check → Worker redeploy if needed.
  - It is idempotent: on a healthy stack it recreates nothing.
  - Runbook in Vietnamese: `docs/VAN-HANH-KHAN-CAP.md`.
- **RAM is ~6 GB:** build **one service at a time**. Amazoo's Next.js build is the peak.
- **NoosGuard image:** runs `node --import tsx server/index.ts`. The Dockerfile copies
  `server/` plus specific `src/` files the server imports (`src/modules/ai/windowModel.ts`,
  `src/console/guides.ts`). `server/dockerfile.test.ts` fails if a server import from
  `src/` is not copied. A missing copy caused a production crash once.
- **Migrations** run at start: `server/migrations/NNN_*.sql`, currently 001–038.
  - Each needs a sha256 entry in `server/migrations.lock.json`.
  - Use `npm run migrations:lock` or add it by hand; a test enforces the lock.
  - **Never edit an applied migration.**
- **At start, judge accounts are synced** from env: NoosGuard `server/services/judges.ts`,
  Amazoo `src/db/judges.ts`, merch from env. Amazoo also **suspends sample accounts still
  on their README password** unless `AMAZOO_PUBLIC_SAMPLE_ACCOUNTS=true`.
- **Health:** `/api/health` needs auth (401 without it is normal); the dashboard login page
  returns 200.

### Repositories
| Repo | Path | Branch | Remote | State |
|---|---|---|---|---|
| NoosGuard | `~/noosguard` | `platform-v2` | github.com/nhdnhut/noosguard | pushed (`main` is the PR base, not merged) |
| Amazoo | `~/amazoo` | `noosguard-integration` | github.com/nhdnhut/amazoo | pushed |
| Merch | `~/noosforge-store` | (local) | **none** | committed locally only; one untracked image `s-l1200.jpg` that is not ours |

---

## 3. Secrets and configuration

All secrets live **only** in `~/noosguard/deploy/.env`, which is gitignored and also sourced
by bash, so values with spaces or `|` must be quoted. Never print, log, commit or paste a
value from it. `deploy/.env.production.example` lists every variable with blank values.
Variable groups:
- **Hosts:**
  - `NG_DOMAIN`, `SHOP_DOMAIN`, `MERCH_DOMAIN`;
  - `NG_HOST_SITE`, `NG_HOST_DASH`, `NG_HOST_ADMIN`, `NG_HOST_ID`;
  - `NG_PUBLIC_URL`, `NG_RP_ID`, `NG_RP_ORIGINS`.
- **Core secrets:**
  - `POSTGRES_PASSWORD`, `NG_SECRETS_KEY` (AES-256-GCM for stored secrets);
  - `NG_SEED_PASSWORD` (seeded console users, e.g. `owner@amazoo.local`) and `NG_SEED_ADMIN_PASSWORD`;
  - `NG_EDGE_SECRET`, `NG_RUNNER_TOKEN` (E2E runner → `/api/internal`).
- **Staff:** `NG_STAFF_EMAIL`, `NG_STAFF_PASSWORD`.
- **Amazoo:**
  - NoosGuard keys: `NG_AMAZOO_*`;
  - shop secrets: `AMAZOO_SESSION_SECRET`, `AMAZOO_SECRETS_KEY`, `AMAZOO_SUPERADMIN_PASSWORD`, `AMAZOO_STAFF_PASSWORD`;
  - Stripe: `AMAZOO_STRIPE_SECRET_KEY`, `AMAZOO_STRIPE_PUBLISHABLE_KEY`;
  - PayPal: `AMAZOO_PAYPAL_CLIENT_ID`, `AMAZOO_PAYPAL_CLIENT_SECRET`, `AMAZOO_PAYPAL_WEBHOOK_ID`.
- **Merch:**
  - `MERCH_NG_*` (its NoosGuard tenant, key, pk, webhook secret);
  - `STORE_SECRET`, `STORE_ADMIN_PASSWORD`;
  - Stripe: `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`;
  - PayPal: `PAYPAL_ENV`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`.
- **WP test shop:** `WP_*`.
- **Email:** `SMTP_URL`, `MAIL_FROM`. Sign-up OTP codes need these.
- **AI:** `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`, `NG_AI_MODEL`.
  - This is the user's **third-party gateway key**, used as a fallback. The primary
    providers live in the `ai_providers` table (Admin → Platform settings → AI providers),
    with quota checks and failover.
  - **Never run the reseller's `ClaudeKeyTool.sh`.**
- **Judges:**
  - `NG_JUDGE_SITE_USER`, `NG_JUDGE_DASH_USER`, `NG_JUDGE_NOOSID_USER`, `NG_JUDGE_PASSWORD`;
  - `AMAZOO_JUDGE_USER`, `AMAZOO_JUDGE_SHOPPER_USER`, `AMAZOO_JUDGE_PASSWORD`;
  - `STORE_JUDGE_USER`, `STORE_JUDGE_PASSWORD`.
- **Other:** `NG_DEMO_MODE`, `NG_MONITOR_EXTRA`, `AMAZOO_DIR`.

Each payment and AI integration turns itself off cleanly when its keys are missing.

---

## 4. Accounts

### Judge accounts (shared, full rights, password = `NG_JUDGE_PASSWORD`, given to the jury in the guide PDF)
| User name | Where | Role | Verified 2026-12-01 |
|---|---|---|---|
| `momotech-admin-site` | admin host `/ops` | PLATFORM_ADMIN | ✅ |
| `momotech-admin-dash` | dash `/admin` | OWNER of amazoo, noosforge-store, wp-test-shop | ✅ (re-created, see §10) |
| `momotech-admin-noosid` | NoosID → "Đăng nhập dành cho giám khảo" | jury NoosID user; must add its own passkey to approve | ✅ |
| `momotech-admin-amazoo` | Amazoo `/login` → `/admin` | SUPER_ADMIN | ✅ |
| `momotech-user-amazoo` | Amazoo `/login` | CUSTOMER | ✅ |
| `momotech-admin-merch` | merch `/admin` (user name field) | store admin | ✅ |

- **Storage:** user names are stored as `<name>@judges.local`, a reserved domain that
  never receives mail. Sign-in accepts an email or a user name in the same field
  (`input[autocomplete=username]`).
- **Shared-account guard (added 2026-12-01):** jury accounts **cannot change their email,
  password or 2FA** (403 `shared_account`). Before this, one person changed the dash jury
  account's email and locked everybody out.

### Other accounts
- **Staff:** `NG_STAFF_EMAIL` / `NG_STAFF_PASSWORD`. These are also the platform-admin
  credentials the E2E queue uses. Staff 2FA is **not** enforced, by the user's decision.
- **Seeded console users:** `owner@amazoo.local` (OWNER of Amazoo) and
  `approver@amazoo.local` (APPROVER), both using `NG_SEED_PASSWORD`;
  `analyst@noosguard.local` and `auditor@noosguard.local` (staff roles). The login pages
  no longer list any accounts (`/api/public/demo` returns `enabled:false` in production).
- **Owner of the platform:** `contact.noosforgelab@gmail.com` (no 2FA yet).
- **PayPal sandbox:** the business (merchant/payee) account is
  `sb-ma5qm54216821@business.example.com`; the personal (buyer) account is
  `sb-ywjvf54170610@personal.example.com`. Their passwords are **not in the repo**: they
  are only in the submitted guide PDF; ask the user if needed.
  - Paying with the business account fails (`CANNOT_PAY_SELF`).
  - Guest-card checkout in sandbox is declined (`INSTRUMENT_DECLINED`).
  - **Use the personal account.**
- **Stripe test cards:** `4242 4242 4242 4242` (success) and `4000 0000 0000 0259`
  (dispute → NoosGuard DISPUTE case, E2E 7b).

---

## 5. Code map (noosguard repo)

```
server/
  index.ts, app.ts        Hono app: mounts, CSP/security headers, rate limits, /api/public/pv beacon
  env.ts, db.ts           env parsing; Postgres (pg) or PGlite (NG_DATABASE_URL, default pglite://./.data/noosguard; memory:// in tests)
  lib/                    access.ts (TenantContext, can/require), permissions.ts (20 permissions, MEMBER_/STAFF_PERMISSIONS,
                          custom roles), crypto.ts (hash, AES-GCM, tokens), http.ts (ApiError helpers)
  routes/   (19 files, 274 endpoints)
    v1.ts 20 · noosid.ts 25 · console.ts 62 (+ mounts) · insights 17 · lab 13 · ml 12 · ops 5 · settings 18
    assistant 4 · cases 11 · developers 7 · team 4 · transactions 3 · platform 39 · opsPlatform 24
    connectors 2 · pay 4 · inquiries 1 · testruns (internal) 3
    mounts: /v1, /noosid/api, /connectors, /api/internal, /api/public/{pay,inquiries}, /api (console),
            /api/settings, /api/assistant, /api/cases, /api/dev, /api/team, /api/transactions, /api/ops
  services/  trust, pulse, shield, protection, policy, autodecide, cases, webhooks, connectors, integration,
             assistant, assistantActions, staffAssistant, aiProvider, copilot, insight, noosai, graph, anomaly,
             map, analytics, runtime, monitor, opsAlerts, mail/mailer/mailTemplates, notify, push, profile,
             passwords, platformSettings, judges, pages, sandbox, retention, tenants, noosid, cards, lab/, ml/
  migrations/  001–037 + migrations.lock.json
  *.test.ts    33 files / 208 tests (vitest, PGlite memory DB; fake Anthropic gateway in assistant tests)
src/  React 19 + Vite + Tailwind 4 + React Router 7
  app/routes/  public site · admin/ (dashboard) · ops/ (platform admin) · noosid/
  app/layouts/ AdminLayout, OpsLayout, PublicLayout
  console/     ui.tsx (primitives, PasswordField), charts.tsx, Assistant.tsx, DecisionDetail, GeoMap (maplibre 6.20 ESM + module worker), guides.ts
  i18n/locales/{vi,en}/*.ts   every UI string in both languages (keys must exist in both)
sdk/node/              @noosguard/node 1.3.0 (zero deps), built by test:server
integrations/woocommerce/
e2e/  specs/ (journeys 1–6, amazoo-stripe 7/7b, developers 8), cleanup.mjs, promo3/ (film), render-pdf.mjs
deploy/  compose files, Caddyfile(.edge/.local), edge/ (worker, watchdog), backup.sh, restore-check.sh, wp-test/
docs/  HANDOFF.md (this), JUDGES.md, ARCHITECTURE.md, PRODUCT_STATUS_MATRIX.md, agent/*, submission/*
DESIGN.md / PRODUCT.md  design system and product context (impeccable skill)
```

### Dashboard pages (`/admin/...`)
- **Home and setup:** overview, onboarding, integrate, integrations (keys and webhook),
  connections, developers (API reference, explorer, webhooks, hosted pages).
- **Money flow:** transactions, `sessions/:id` (decision detail), analytics.
- **Security and fraud:** events, map, network, noosai ("how NoosAI decides"),
  ai (NoosAI and review queue), models, security (Shield and Pulse), lab, cases,
  `cases/:id`, `cases/:id/evidence`.
- **Data and people:** customers, cards, members (roles and the permission matrix).
- **Settings and account:**
  - settings tabs: protection, lists, notifications, connectors, AI, business;
  - account (profile, avatar, email change by OTP, password, 2FA, sessions).
- **Everywhere:** the top-right user menu (account, appearance, sign out), the TEST/LIVE
  mode switch with a mode banner, and ⌘K search.

### Platform admin pages (`/ops/...`)
- **Overview:** the ops home.
- **Accounts and people:** accounts, `accounts/:id` (suspend, plan), users, `users/:id`,
  noosid, `noosid/:id`.
- **Payments and integrations:** transactions, `transactions/:id`, connections, network,
  map, developers (API usage).
- **Communication:** inquiries, mail (templates, log, test send).
  - `mail/custom` = **customer email**: staff templates (`mail_templates`, migration 038) with
    `{{name}}`/`{{company}}`/`{{email}}`/`{{dashboard}}`, a live preview for the chosen person,
    and a send to one recipient.
  - Admin-only write/send; replies go to the sender.
  - Logged in `mail_log` as kind `custom` with `template_id`, and audited.
  - Inquiries have a "Write an email" link into it.
- **Oversight:** audit, analytics.
- **Health and tests:** system (CPU, RAM, disk, event loop, SQL, backups, jobs), status
  (uptime, watchdog), tests and `tests/:id` (queue an E2E run).
- **Settings:** platform settings and AI providers (import the server key, add, test,
  default, priority, quota, request history, failover), account.

### NoosID app
- **Screens:** welcome (create, sign in, jury sign-in, recover), `approve/:id`,
  `link/:code`, passkeys, cards, shops, account.

### Platform settings keys (`server/services/platformSettings.ts`)
| Key | Default |
|---|---|
| `signupsOpen` | — |
| `signupEmailCode` | — |
| `platformAiForBusinesses` | — |
| `defaultAiDailyCap` | 200 |
| `businessAssistant` | — |
| `assistantPerUserDaily` | **20** |
| `staffAssistant` | — |
| `aiFailover` | — |
| `aiQuotaWarnPct` | — |
| `staffAssistantDailyCap` | — |
| `maxBusinessesPerOwner` | — |
| `dashboardNotice` | — |
| `devQuickstartMail` | — |

---

## 6. Feature status

✅ means verified live or by E2E on 2026-11-30/12-01; 🟡 means implemented and unit-tested
but not exercised end-to-end recently.

| Area | Status | Notes |
|---|---|---|
| Sign-up with 6-digit email OTP, onboarding (site, keys, webhook) | ✅ | E2E journey 1; the runner gets codes via `/api/internal/signup-code` for reserved test addresses only |
| Sign-in (email or user name), show-password, forgot password on dash/admin/Amazoo, no public demo accounts | ✅ | merch admin has show-password; merch has no "forgot" (single env password) |
| Staff suspend/reactivate business | ✅ | E2E journey 2 |
| Held payment + AI explanation (detail page never waits > 6 s on the LLM) | ✅ | E2E journey 3 |
| Amazoo + NoosID passkey approval + Stripe | ✅ | E2E 4 |
| Merch: device-signed checkout, blocked email domain | ✅ | E2E 5 |
| WooCommerce plugin: allow / block / hold → release | ✅ | E2E 6 |
| Amazoo Stripe payment + dispute → case | ✅ | E2E 7, 7b |
| Hosted checkout page from the API explorer, approved on a phone, signed return | ✅ | E2E 8 |
| **PayPal on Amazoo** (create → approve → capture → NoosGuard link) | ✅ | manual run 2026-12-01; order PAID; capture COMPLETED |
| **PayPal on Merch** | ✅ | manual run 2026-12-01; capture COMPLETED |
| PayPal disputes → NoosGuard connector (webhooks repointed) | 🟡 | connectors created (amazoo live, noosforge-store test); no real PayPal dispute delivered yet |
| AI assistant: Q&A, scope refusal, integration guide, timelines, behaviour | ✅ | live Claude via the gateway |
| **Agentic actions** (dashboard): review_payment, open_case (+assignee), assign_case, note_case, list_from_payment, set_protection, send_test_webhook | ✅ | live: open_case + assign_case confirmed; unit tests cover permission refusal, other user, cancel, replay |
| Staff actions: set_platform_setting, suspend/reactivate business, update_inquiry | ✅ / 🟡 | settings proposal + cancel verified live; suspend/inquiry unit-level only |
| Sandbox Lab scenarios + responses (block cards, block attacker devices) | ✅ | film run: card testing 59/60 stopped, ATO 12/12, Shield 3 alerts |
| Models: train, shadow, second-person promote; champion AUC 1.000 on 53 Lab sessions | ✅ | Lab data is synthetic, so the metric is optimistic (stated on slides) |
| Network rings, map (maplibre), NoosAI pipeline page | ✅ | |
| Email templates (OTP, welcome, developer quickstart, case mention, reset), hosted PNG logo | ✅ | SMTP configured |
| Admin analytics, system health, AI provider quota/history/failover | ✅ | headless browsers are filtered as bots by the pv beacon (expected) |
| Profiles: avatar/logo upload (sniffed PNG/JPEG/WebP ≤ 1 MB), email change by code | ✅ | blocked for jury accounts |
| Roles and custom roles, PII masking, 2FA (TOTP + recovery codes), sessions list | ✅ | authz matrix test enforces documented routes |
| Backups + restore check, watchdog | ✅ | cron |

---

## 7. Testing

```bash
cd ~/noosguard
npx tsc --noEmit -p tsconfig.json && npx tsc --noEmit -p tsconfig.server.json
env -u ANTHROPIC_API_KEY npm run -s test:server     # 33 files, 211 tests (~4 min)
npx vitest run                                       # frontend, 14
cd ~/noosforge-store && npx vitest run && npx tsc --noEmit   # 19
cd ~/amazoo && npx vitest run && npx tsc --noEmit -p tsconfig.json   # 6
```

**E2E on the live system.** Queue it as staff:

```bash
set -a; . deploy/.env; set +a
ck=$(curl -s -D - -o /dev/null -X POST https://$NG_HOST_ADMIN/api/auth/login -H 'content-type: application/json' \
  -d "{\"email\":\"$NG_STAFF_EMAIL\",\"password\":\"$NG_STAFF_PASSWORD\"}" | grep -i set-cookie | head -1 | sed 's/^[^:]*: //; s/;.*//')
curl -s -X POST https://$NG_HOST_ADMIN/api/ops/tests/run -H "cookie: $ck" -H 'x-noosguard-console: 1' -H 'content-type: application/json' -d '{}'
# poll: SELECT status, summary FROM test_runs WHERE id='<id>'   (docker exec -i noosguard-postgres-1 psql -U noosguard -d noosguard)
```
- **Cleanup:** the runner cleans up after itself; artifacts are in the `e2e-runner`
  container under `/artifacts/<run-id>/`.
- **Manual Playwright runs** use `docker compose … exec -T -e E2E_RUN=x e2e-runner npx playwright test specs/...`
  and **must be followed by `node cleanup.mjs`**. Otherwise Amazoo stock stays reserved.
- **Test data markers:**
  - `*@example.com` with prefixes `e2e-`, `promo.`, `pptest.` and `thuha.`;
  - tenants `probe-*` and `lumen-merch*`;
  - NoosID `lab*.…@sandbox.noosid.test`.

  The cleanup SQL used is in git history (2026-11-30 commits).

---

## 8. Film (≤ 3 min MP4) pipeline

**Current submitted film = promo4 "launch" vi7 (2026-12-02):** `~/Videos/noosguard-launch-vi7.mp4` (copied as `NoosGuard-Demo.mp4`; the previous vi6 is kept as `NoosGuard-Demo-v6-2026-12-02.mp4`), exactly 3:00, 1080p **60 fps**, recorded with the **jury accounts**, pages zoomed out ~68% (viewport 2200×1238 @ DPR 0.873), stage in NoosGuard's own Gridded Specimen design, 3D fly-in/out transitions, persona chapters (individual → small seller → business → AI assistant → operations).
- Record: `e2e/promo4/record.mjs` (scenes `ind`, `merch`, `biz`, `assist`, `ops`; env `JURY_PW`=NG_JUDGE_PASSWORD, `PP_USER`/`PP_PW` = PayPal sandbox **personal** buyer, ask the user), raw in `~/.cache/noosguard-film4/raw`.
- Compose: `e2e/promo4/compose.mjs` (`LANG_FILM=vi|en`, `TARGET=180`, `DRY=1`, `PREVIEW=scene@sec,…`), audio `e2e/promo4/audio.py`. Screen scenes are stretched so the total is exactly TARGET. Cached scenes: `~/.cache/noosguard-film4/work/<lang>-scene-<id>.mp4` (delete when a scene changes).
- After recording: the jury NoosID gets a virtual passkey + a link to the jury Amazoo shopper — revoke both (SQL in the 2026-12-01 session) so judges start clean; delete `promo.*` merch/Amazoo test shoppers if wanted (the two jury PayPal orders are kept as evidence).
- Two languages: `FILM_LANG=en` records the whole product with an English UI (localStorage `ng_locale`/`nf_lang` preset, `en-US` contexts, every label bilingual via `T(vi, en)` in record.mjs) into `~/.cache/noosguard-film4/raw-en`; compose with `LANG_FILM=en RAW=…/raw-en`. Outputs `~/Videos/noosguard-launch-vi.mp4` and `noosguard-launch-en.mp4`.
- Payments in the film: Amazoo (individual chapter) pays by **Stripe** test card after the NoosID passkey approval; Merch pays with **PayPal** sandbox.
- Before each recording, reset the jury NoosID (revoke its links, delete its credentials) or the link step is skipped.

**LinkedIn promo (English, 75 s):** `CUT=promo` in `e2e/promo4/compose.mjs`.
- Content: hook card, the six layers, one feature per beat on the English take, the real Lab numbers, a CTA.
- Command:
  ```bash
  CUT=promo LANG_FILM=en TARGET=75 RAW=~/.cache/noosguard-film4/raw-en WORK=~/.cache/noosguard-promo-en/work \
    OUT=~/Videos/noosguard-promo-en.mp4 … node e2e/promo4/compose.mjs
  ```
- The English take has no loaded decision page, so the business beat shows the transactions list.
- The presentation script is `docs/submission/THUYET-TRINH.md`.

The older promo3 pipeline below produced the previous film (kept as `~/Videos/noosguard-film*.mp4`).

- **Record** the raw take on the live sites with
  `e2e/promo3/record.mjs` (scenes `merch`, `noosid`, `security`, `ops`, `ai`, `assist`, `opsai`;
  choose with `ONLY=`):
  ```bash
  set -a; . deploy/.env; set +a
  ONLY=assist OUTDIR=$HOME/.cache/noosguard-film/raw OWNER_PW="$NG_SEED_PASSWORD" STAFF_EMAIL="$NG_STAFF_EMAIL" \
    STAFF_PW="$NG_STAFF_PASSWORD" STORE_PW="$STORE_ADMIN_PASSWORD" CHROME=$HOME/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome \
    node e2e/promo3/record.mjs
  ```
- **Compose** with `e2e/promo3/compose.mjs`. It needs `FFMPEG` and `PYTHON` (with PIL)
  paths; the last run used a scratch venv with the `imageio_ffmpeg` binary.
  - `DRY=1` prints scene lengths and the total (keep it ≤ 180 s).
  - Scenes use `fit: <seconds>` target lengths.
  - Cached scenes live in `~/.cache/noosguard-film/work/scene-<id>.mp4`; **delete a scene
    file when its content or subtitles change.**
- **Output:** `~/Videos/noosguard-film.mp4` (2:58, 1080p, with audio, 137 MB). Earlier
  versions are kept as `-v3` … `-v7-draft`.
- **Subtitles must match what is on screen.** Some lines quote numbers from the take
  (ring size, risk score). Re-check them after every re-record.
- **Recording leaves data behind:** a Lumen Merch tenant, a `thuha.*` user and a
  `promo.*` Amazoo shopper. Delete them afterwards.

---

## 9. Submission deliverables

Everything is in `~/Downloads/NoosGuard-NopBai/`:

| File | Source | How to rebuild |
|---|---|---|
| `NoosGuard-Demo.mp4` | promo4 launch film vi7 (vi, 3:00, 60 fps) | §8 |
| `NoosGuard-HuongDan.pdf` (1 page A4, links + all trial accounts incl. PayPal buyer) | `docs/submission/guide.html` | `node e2e/render-pdf.mjs <abs html> <abs pdf>`. The repo HTML has `{{PAYPAL_BUYER}}` / `{{PAYPAL_BUYER_PW}}` placeholders: fill them into a temporary `docs/submission/guide.local.html` (gitignored) for the submitted PDF only |
| `NoosGuard-Slides.pdf` (10 slides, 1600×900, DESIGN.md look: paper grid, Crouwel blue, cell figures) | `docs/submission/slides.html` + `img/` (film-take frames + a live decision screenshot) | same renderer; the old dark deck is kept as `NoosGuard-Slides-v1-2026-12-01.pdf`. Numbers on slide 9 come from the 2026-12-02 test/E2E/crawl runs — refresh them if you re-run |
| `NoosGuard-SoDo.pdf` (6 diagrams: architecture, transaction flow, agentic assistant, API map, code structure, design system) | `docs/submission/diagrams.html` | same renderer |
| `NoosGuard-source.zip` | `scripts/package-submission.sh` | git archive of the 3 repos (committed files only) + README |

**Editable copies** (for the team, not submitted) are in `~/Downloads/NoosGuard-NopBai/ban-chinh-sua/`:
`NoosGuard-Slides.pptx` (same 10 slides as native PowerPoint text/tables, speaker notes from
`THUYET-TRINH.md`), `NoosGuard-ThuyetTrinh.docx`, `NoosGuard-VanHanh-KhanCap.docx` and
`NoosGuard-HuongDan.docx` (1 page; this one has the PayPal buyer filled in, so it stays out of git).
The repo keeps the same files without that secret: `docs/submission/NoosGuard-Slides.pptx`,
`docs/submission/NoosGuard-ThuyetTrinh.docx`, `docs/submission/NoosGuard-HuongDan.docx`
(placeholders) and `docs/VAN-HANH-KHAN-CAP.docx`. They are generated by `scripts/office/*.cjs`
(usage at the top of each file; needs `pptxgenjs`, `docx`, `sharp` installed in a temp folder). The
.pptx/.docx are kept in step with `slides.html` / `guide.html` / the .md files **by hand**: change
both, then rebuild. README images live in `docs/images/` (vi: slide renders; en: frames of the
English promo).

**Deck fonts:** the .pptx uses the deck's own fonts — Chakra Petch (theme heading font: titles,
labels, badges, bold headings), Be Vietnam Pro (body) and JetBrains Mono (numbers, code), all SIL
OFL — and **embeds** their Regular/Bold(/Italic) TTFs (`FONTS=<dir> PYTHON=<python with fontTools>`
on `build-pptx.cjs` → `scripts/office/embed-fonts.py`, uncompressed EOT parts in `ppt/fonts/`), so
it opens right on machines without them. Download list: `scripts/office/fonts.txt`. The TTFs and
an install note (`CAI-FONT.txt`) sit in `ban-chinh-sua/fonts/`; on this machine they are installed
in `~/.local/share/fonts/NoosGuard/`. The .docx files still use Arial.

**Submission requirements (from the user):**
- **Product:** a 1-page A4 PDF guide with links and trial accounts.
- **Source:** a zip with a README covering run, tech, existing assets, OSS libraries and
  AI tools.
- **Slides:** at most 10 pages, PDF, problem → solution; cannot be edited after submission.
- **Video:** at most 3 min, MP4, of the real running product.

---

## 10. Known issues and decisions (honest list)

1. **The baseline scores first orders from a new device high.** `noDevice` is computed
   when the session is created, *before* the browser binds and signs with its device.
   - **Effect:** a legitimate first order shows "risk ~1.00" in the decision view (it is
     still ALLOWed).
   - **Mitigated:** the baseline is advisory, and `ruleSuggestion` will not suggest "reject"
     from the baseline alone.
   - **Proper fix:** recompute features and score after the device signature is verified,
     or drop `noDevice` for tenants that bind at signing.
2. **The dash jury account was converted into a personal account.** On 2026-11-30 17:59 UTC
   someone changed its email to `huynguyennhut.contact@gmail.com` (the user's address).
   - That account is now an **OWNER of amazoo, noosforge-store and wp-test-shop**.
   - A fresh `momotech-admin-dash` was re-created at start.
   - **Ask the user** whether the Gmail account should keep those memberships.
3. **The PayPal app lacks the "Transaction Search" permission**, so `/v1/reporting/*` returns
   NOT_AUTHORIZED. Enable it in the PayPal developer dashboard if reports are needed.
   Verification so far used order and capture APIs plus the sandbox web UI (business
   balance $5,311.64 after the test).
4. **A PayPal dispute has never been delivered end to end** (see §6).
5. **Quick tunnels are ephemeral.** URLs change on container restart; the watchdog
   redeploys the Workers, and a `wrangler` login that expires needs a human.
6. **Single machine with about 6 GB RAM.** Builds must be sequential, and there is no
   off-machine backup target yet.
7. **README AI-tools section** lists Claude Code (the Anthropic CLI) and runtime Claude. A
   `.gemini/` folder exists in the working tree; **confirm with the user** whether other
   AI tools were used. Product photo provenance in the demo shops has not been verified.
8. **The merch store has no PayPal webhook route.** Disputes go to NoosGuard's connector;
   the store's own PayPal state comes from create/capture only.
9. **Staff 2FA is not enforced** (user decision). The platform owner account has no 2FA.
10. **The video is 137 MB.** Compress it if the submission form has a size limit.

---

## 11. Suggested next steps (priority order)

1. **Fix the root cause of item 1:** rescore after device binding. Add a test where a first
   order with a verified device signature gets a low baseline risk; re-record the
   `decision` film scene if it changes.
2. Hide the email/password/2FA forms in `/admin/account` for jury accounts. The API
   already refuses them; the UI should show "shared jury account".
3. Prove the PayPal dispute path: create a sandbox dispute (personal buyer → open a dispute
   in sandbox) and check that a DISPUTE case appears for amazoo (live) or
   noosforge-store (test).
4. Add PayPal (sandbox personal account) to E2E as a journey 9, using a stored env
   secret, and to the cleanup script.
5. Off-machine backups (e.g. object storage) once the user authorizes a provider. **No
   paid resources without approval.**
6. Merge `platform-v2` → `main` via a PR, **only when the user asks.**
7. Optional: a stable named Cloudflare Tunnel (needs the user's Cloudflare account and
   DNS; **do not change DNS without approval**).

---

## 12. Verification checklist before claiming anything is done

- [ ] Both typecheck commands are clean; server, frontend, merch and Amazoo tests pass.
- [ ] Deployed the changed services one at a time; the containers are healthy.
- [ ] E2E run queued and **PASSED** (or a failure explained and fixed).
- [ ] Every jury login re-checked when anything about auth changed. The six-login check
      script is in the 2026-12-01 session; it is reproduced in `AGENTS.md`.
- [ ] No secret in any diff (`git diff | grep -iE "sk-|sk_test_|whsec_|BEGIN .*PRIVATE"`)
      and no value from `deploy/.env`.
- [ ] Test data cleaned up; Amazoo stock not left reserved.
- [ ] i18n keys added to both `vi` and `en`; no fake metrics; claims match what was
      actually verified.
