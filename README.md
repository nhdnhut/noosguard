# NoosGuard — Trust Layer, Admin Console & Amazoo Integration

> **Noosforge** (`Organization`) → **NoosGuard** (`Platform`) → **NoosID · NoosAI · NoosGuard API · NoosShield · NoosPulse** (`Modules`)
> Philosophy: **Human Centered. AI Powered.**

NoosGuard is a complementary trust layer that runs **alongside** banks, PSPs and card networks — never in place of them. This repository contains:

1. **Corporate website** (`/`, `/platform`, `/products`, `/solutions`, `/architecture`, `/security`, …) — Vietnamese-first, bilingual, status-badged.
2. **NoosGuard service** (`server/`) — a real backend: merchant API (`/v1`), console API (`/api`), browser SDKs (`/sdk/noosid.js`, `/sdk/shield.js`), PostgreSQL storage, NoosAI window scheduler and signed webhooks.
3. **Admin Console** (`/admin`) — real sign-in, role-scoped (platform admin, FraudOps analyst, merchant approver, auditor), live data.
4. **Amazoo integration** — the reference merchant [nhdnhut/amazoo](https://github.com/nhdnhut/amazoo) calls NoosGuard at card checkout.

Everything runs in **sandbox**: no real money moves. Status per capability is in [`docs/PRODUCT_STATUS_MATRIX.md`](./docs/PRODUCT_STATUS_MATRIX.md).

---

## 1. Run the demo

### Option A — one command, no Docker (verified)

```bash
git clone https://github.com/nhdnhut/amazoo.git ../amazoo   # integration branch: see §5
npm install
npm run demo
```

| | URL |
| --- | --- |
| NoosGuard Console | http://localhost:8787/admin |
| Amazoo store | http://localhost:3000 |

### Option B — Docker Compose

```bash
docker compose up --build        # expects ../amazoo, or set AMAZOO_DIR
```

PostgreSQL 16 hosts both databases; NoosGuard seeds the Amazoo tenant and the console users. The compose file only carries **sandbox development** secrets — replace them before any non-local deployment.

### Console accounts (seeded outside production only)

Password for all: `NoosGuard!2026-demo`

| Email | Role | Can |
| --- | --- | --- |
| `admin@noosguard.local` | Platform admin | Tenants, API keys, webhooks, users, Pulse thresholds |
| `analyst@noosguard.local` | FraudOps analyst (maker) | Submit AI drafts / manual policy proposals |
| `approver@amazoo.local` | Merchant approver (checker) | Activate policies, release / reject held orders, authorize scripts |
| `auditor@noosguard.local` | Auditor | Read everything incl. the audit trail; no writes |

---

## 2. Demo script (≈ 5 minutes)

1. **Signed checkout (NoosID + API).** On Amazoo, buy anything and pay by card. The page runs a NoosPulse check, creates a non-extractable P-256 key in the browser, and asks *“Approve $X to Amazoo?”*. Approving signs the 10-field canonical payload; NoosGuard verifies it and returns **ALLOW** → the order is PAID. *“This wasn’t me”* signs a **deny** → no charge.
2. **NoosAI → maker-checker → human review.**
   - `npm run demo:traffic -- decline_cluster` sends a **synthetic** decline cluster (label it as synthetic on stage).
   - Within ~20 s ng-window-v1 classifies the window as *review* and drafts *“Hold orders from newly enrolled devices”* (Console → **NoosAI & human review**).
   - Sign in as the **analyst** → *Submit*. Sign in as the **approver** → *Approve & activate* (the analyst is refused: maker ≠ checker).
   - Checkout again on Amazoo from a fresh browser profile → verdict **HOLD**; the customer sees *“Your payment is being reviewed”*.
   - Approver → **Release** in the held-order queue → signed webhook → Amazoo marks the payment PAID.
   - `npm run demo:traffic -- gateway_outage` shows the opposite: a *technical* window only drafts an **ops notice** — outages never lock customers.
3. **NoosPulse.** On the card page, *Sandbox Testing Controls → Simulate card-testing bot*: the 4th distinct card from the same device is **BLOCK**ed (Console → Security → NoosPulse).
4. **NoosShield.** Open the card page once, wait ~30 s, then reload it with `?demo_skimmer=1`: a foreign script is injected → **NEW_SCRIPT (high)**, **DOM injection** and **CSP violation** alerts (Console → Security → NoosShield). Authorize or block scripts with a written justification.
5. **Audit.** Sign in as the auditor → Security → Audit trail: every login, key issue, policy decision and release is recorded in a separate store.

---

## 3. Architecture

```text
Browser (Amazoo card page)                 Amazoo server (Next.js)                 NoosGuard (server/)
──────────────────────────                 ──────────────────────                 ───────────────────
/sdk/noosid.js  P-256, extractable=false ─▶ /api/noosguard/session ── API key ──▶ POST /v1/sessions   (Pulse check inline)
/sdk/shield.js  script inventory ─────────────────────────────────── pk ─────────▶ POST /v1/shield/beacon
CSP report-only ──────────────────────────────────────────────────── pk ─────────▶ POST /v1/shield/csp
sign(canonical) ──────────────────────────▶ /api/noosguard/decide ──────────────▶ POST /v1/sessions/:id/decide
                                            sandbox complete → GET /v1/sessions/:id (authoritative verdict)
                                            payment outcome ────────────────────▶ POST /v1/events  → NoosAI windows
                                            /api/webhooks/noosguard ◀── HMAC ──── session.held / released / rejected, policy.activated
Console (/admin) ─── cookie session ────────────────────────────────────────────▶ /api/*   (RBAC, maker-checker, audit_event)
```

| Path | Contents |
| --- | --- |
| `server/` | Hono app, PGlite/PostgreSQL adapter, migrations, services (`trust`, `ai`, `pulse`, `shield`, `webhooks`, `tenants`, `audit`), SDKs, tests |
| `src/console/` | Console API client, auth context, polling, UI primitives |
| `src/app/routes/admin/` | Live console pages |
| `src/modules/ai/windowModel.ts` | ng-window-v1 — shared by the server and the website simulator |
| `scripts/` | `demo.sh` launcher, `demo-traffic.ts` synthetic traffic |

### Merchant API (`/v1`, `Authorization: Bearer ngk_…`)

| Op | Endpoint | Notes |
| --- | --- | --- |
| create | `POST /v1/sessions` | Server-authoritative amount; optional card BIN/last4 fingerprint → inline NoosPulse; `Idempotency-Key` |
| enroll | `POST /v1/devices/enroll` | Public JWK only (private material rejected); one active key per customer, 409 otherwise |
| decide | `POST /v1/sessions/:id/decide` | ECDSA P-256 (IEEE-P1363) over the canonical string → `ALLOW` / `HOLD` / `DENY` |
| unlink | `POST /v1/devices/unlink` | Revokes the active key |
| policy | `GET /v1/policy` | Active 15-minute snapshots + Pulse thresholds |
| merchantDecision | `POST /v1/sessions/:id/merchant-decision` | Release / reject a held session |
| events | `POST /v1/events` | `approved` / `declined` / `gateway_error` telemetry for NoosAI |
| pulse | `POST /v1/pulse/check` | Stand-alone velocity check |

Idempotency: a replay with the same body returns the stored response (`idempotent-replayed: true`); the same key with a different body returns **HTTP 409**.

Webhooks: `X-NoosGuard-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>`, retried with backoff up to 6 times.

---

## 4. Development

Requires Node.js `>= 20.18`.

```bash
npm install
npm run dev:server     # NoosGuard API on :8787 (embedded PGlite in ./.data)
npm run dev            # website + console on :5173 (proxies /api /v1 /sdk to :8787)
npm run typecheck      # SPA + server
npm test               # website tests (jsdom)
npm run test:server    # API tests: signing, idempotency, Pulse, AI maker-checker, Shield, RBAC
npm run build          # production SPA bundle (served by the server with NG_SERVE_SPA=true)
```

See [`.env.example`](./.env.example) for server configuration (`NG_*`). In `NG_MODE=production` the server refuses to boot with the development secrets key or without explicit seed credentials.

---

## 5. Amazoo changes

The integration lives in the Amazoo working copy (not pushed upstream yet):

- `src/lib/noosguard/server.ts` — server client, webhook verification, card fingerprint, customer ref
- `src/lib/noosguard/browser.ts`, `src/components/store/noosguard-checkout.tsx` — SDK loading, device approval dialog, protection panel, card-testing simulator, skimmer demo switch
- `src/app/api/noosguard/{session,enroll,decide}`, `src/app/api/webhooks/noosguard` — routes
- `src/app/api/payments/sandbox/[paymentId]/complete` — requires an **ALLOW** verdict bound to the same payment, order and amount when NoosGuard is configured; **HOLD** leaves the payment pending
- `src/middleware.ts` — CSP report-only on the card page; `Dockerfile` — build args for the public SDK origin / key

Amazoo keeps working unchanged when `NOOSGUARD_URL` is not set.

---

## 6. Honest boundaries

- Sandbox only: no live PSP adapter, no settlement, no raw-body PSP callbacks.
- NoosID keys are browser-level (`extractable=false` in IndexedDB); this does not alone prove unique hardware. StrongBox / App Attest / FIDO2-SPC remain roadmap.
- NoosAI benchmark figures (87.17 % accuracy etc.) come from 600 synthetic windows; live demo traffic from `demo:traffic` is synthetic and labelled so.
- NoosShield is telemetry mapped to the intent of PCI DSS v4.0.1 Req. 6.4.3 / 11.6.1 — not a certification.
- NoosPulse sliding windows run on PostgreSQL; Redis scale-out and bot scoring are roadmap.
- Console sign-in is password-based; OIDC + hardware MFA is roadmap.
