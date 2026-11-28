# Infrastructure research and target architecture: NoosGuard

Team A (Infrastructure & Platform Architecture) · 2026-11-28

**Scope.** NoosGuard is a payment trust and anti-fraud platform: a Hono/Node 22 API (`/v1`, `/api`, `/noosid/api`,
`/sdk/*`, SSE `/api/stream`), a React SPA served by the same process, PostgreSQL, in-process background
loops, and the Amazoo reference merchant (Next.js 15 + PostgreSQL). It is not a website scanner. The judged
deployment is already chosen (ADR-008): **one VPS + docker compose + Caddy**. This document checks that
choice against current prices and limits, and lays out a production path.

**Evidence rules.**
- Every price or limit has a source URL. All sources were accessed on **2026-11-28**.
- **unverified** means I could not confirm the figure from a primary source.
- **estimate** means my own arithmetic or sizing, not a vendor figure.
- Prices exclude VAT unless stated. EUR and VND are not converted at a verified rate. Where a USD
  figure is shown for VND it uses an assumed ~26,000 VND/USD (**unverified rate**).

---

## 0. Summary

| Question | Answer |
|---|---|
| Keep single VPS for judging? | **Yes.** At demo load, nothing in the evidence justifies more moving parts. |
| Where? | **Singapore**, 2 vCPU / 4 GB. Measured RTT from a Singapore host is ~27–31 ms to Ho Chi Minh City and ~50 ms to Hanoi ([WonderNetwork SIN→HCMC](https://wondernetwork.com/pings/Singapore/Ho%20Chi%20Minh%20City), [SIN→Hanoi](https://wondernetwork.com/pings/Singapore/Hanoi)). Recommended: DigitalOcean SGP1 Basic 4 GB at **$24/mo**, because the production-path pieces (managed Postgres, Spaces, load balancers) are in the same region. |
| Demo cost | **≈ $24–29/mo** (VPS, optional droplet backups, off-site backups on a free tier, free monitoring and CI). |
| ~50 merchants / 1M sessions/mo | Still a small load (**estimate**: ~0.4 sessions/s average, ~20 API req/s at a 10× peak). The real driver for change is **availability and safe deploys**, not throughput. Cost is **≈ $63–260/mo** depending on HA level (section 3). |
| Biggest blockers to horizontal scale | The in-process bus, the webhook dispatcher (no row claiming), the NoosAI loop (runs on every node), Lab runner state and boot recovery, and in-memory login throttles. Details in section 2.2. |
| Minimal next step | (1) Ops, no code: off-site backups, uptime check, CI (done in this change). (2) Code: a `web`/`worker` role split, `FOR UPDATE SKIP LOCKED` claiming for webhooks, an advisory lock around the NoosAI cycle, and DB-backed throttles. |

---

## 1. Component research

Workload facts (from the code, not assumptions):
- One Node process runs everything. In `server/index.ts`, `setInterval` drives the NoosAI cycle every 20 s and webhook dispatch every 3 s.
- The Lab runner holds a `Map` of running runs (`server/services/lab/runner.ts`).
- The SSE bus is an in-memory listener set plus a 500-event ring buffer (`server/lib/bus.ts`).
- Login, signup and NoosID-register throttles are in-memory `Map`s keyed by the left-most `X-Forwarded-For` (`server/routes/console.ts`, `server/routes/noosid.ts`).
- The pg pool is `max: 10` (`server/db.ts`).
- The SDK files are 3–4 KB each (`server/sdk/`). The SPA build is 1.6 MB uncompressed (`dist/`).

### 1.1 Compute / app hosting (VPS)

| Option | What you get | Price (monthly) | Notes | Source |
|---|---|---|---|---|
| **DigitalOcean** Basic Droplet, SGP1 | 2 vCPU / 4 GiB / 80 GiB SSD / 4,000 GiB transfer | **$24** (2 GiB/1 vCPU $12; 8 GiB/4 vCPU $48) | Backups +20 % weekly or +30 % daily. SGP1 has Droplets, Managed PostgreSQL, Spaces and LBs. | [pricing](https://www.digitalocean.com/pricing/droplets), [regions](https://docs.digitalocean.com/platform/regional-availability/) |
| **Hetzner Cloud** CPX22, SIN1 | 2 vCPU / 4 GB / 80 GB NVMe / **1 TB** traffic in SIN (20 TB in EU) | **€26.99** (SIN). CPX32 4 vCPU/8 GB €49.49. | SIN costs ~35 % more than EU and includes far less traffic. Extra traffic in SIN is listed as €7.40 per TB (the page's unit wording is ambiguous: **verify before budgeting**). LB11 €7.49 in SIN. Backup pricing **unverified** (docs: 7 daily slots). | [regular-performance](https://www.hetzner.com/cloud/regular-performance), [LB](https://www.hetzner.com/cloud/load-balancer), [backups](https://docs.hetzner.com/cloud/servers/backups-snapshots/overview/) |
| **AWS Lightsail**, Singapore | 2 vCPU / 4 GB / 80 GB / 4 TB | **$24** ($12 for 2 GB) | Singapore keeps the full transfer allowance (Mumbai, Jakarta and others get half). Free-tier details are not stated on the page. | [pricing](https://aws.amazon.com/lightsail/pricing/) |
| **Vultr** Cloud Compute, Singapore | 1 vCPU / 1 GB from ~$5 | **unverified** (official page returned 403; third-party listings only) | n/a | [vultr.com/pricing](https://www.vultr.com/pricing/) (blocked) |
| **BizFly Cloud** VPS (VN) | "VPS Gói 4": 2 vCPU / 4 GB / 40 GB SSD / 100 Mbps / unlimited transfer | **240,000 VND** ex-VAT (≈ $9, unverified rate) | Cheapest verified option and hosted in Vietnam. The page does not say which DC (Hanoi or HCMC). 100 Mbps port. | [bizflycloud.vn bảng giá](https://bizflycloud.vn/cloud-server/bang-gia) |
| **VNG Cloud / GreenNode** vServer (HCM03, HAN01) | Configurable VMs | **unverified**: prices only via an interactive calculator (VAT included per docs) | n/a | [docs](https://docs.greennode.ai/vserver/compute-hcm03-1a/pricing) |
| **FPT Cloud** Cloud Server | Packages | **"Contact"**: no published price | n/a | [fptcloud.com/en/pricing](https://fptcloud.com/en/pricing/) |
| **Viettel IDC** Cloud Server | Packages | **unverified** (official page gave no figures; third-party listings show 299,000–3,590,000 VND) | Private cloud needs a 12-month term or a 3-month prepay. | [viettelidc dedicated private cloud](https://viettelidc.com.vn/en/dedicated-private-cloud) |

**Assessment.**
- Every option runs the stack. For SEA reach, the differentiators are latency, the managed services in the same region, and operational maturity (API, docs, card billing, snapshots).
- **Vietnamese providers win on price and domestic latency.** They lose on verifiable pricing (two of four publish nothing usable), English docs and API tooling, and on having managed Postgres and LB in the same place at transparent prices.
- They become the right answer if a merchant contract or Vietnamese data-localisation rules require in-country hosting. That is a legal question I have **not verified** here; get legal review before production with real cardholder data.
- **Hetzner SIN** is cheap on CPU but has a 1 TB traffic cap and no managed Postgres on the pages fetched.
- **DigitalOcean SGP1** and **Lightsail Singapore** are equivalent at $24. DO gets the nod because its managed Postgres smallest tier is encrypted. Lightsail's $15 database tier is listed with "no encryption", see 1.4.

**Memory sizing.** 4 GB, not 2 GB. `bootstrap.sh` builds both images on the server, and the Next.js production build is the memory peak (**estimate**, not measured here because Docker is unavailable).

### 1.2 PaaS alternatives (backend hosting)

| Option | Price | Fit | Source |
|---|---|---|---|
| **Fly.io** Machines, `sin` | shared-cpu-1x 1 GB **$8.50** in sin ($6.70 in iad). APAC egress $0.04/GB. Managed Postgres Basic **$38** + $0.28/GB. Developer plan $4. | Always-on machines suit SSE and in-process loops. Multi-region is possible, but the loops would then run on every machine (section 2.2). Proprietary `fly.toml`, medium lock-in. | [docs.fly.io/about/pricing](https://docs.fly.io/about/pricing) |
| **Render** | 512 MB **$7**, 2 GB/1 CPU **$25**, plus a Pro workspace at $25. Postgres from $6. | Free tier spin-down is not described on the page (**unverified**); a spun-down service would break SSE and the loops. Singapore region **unverified**. | [render.com/pricing](https://render.com/pricing) |

Neither PaaS beats the $24 VPS for this demo. Both would need the same horizontal-scaling code changes, so they are no shortcut.

### 1.3 Frontend / CDN

The SPA (1.6 MB uncompressed) and SDKs are served by the Node process, and Caddy compresses them (`encode zstd gzip`). At demo and 1M-session scale, SDK egress is tiny: 1M × ~4 KB ≈ 4 GB/mo (**estimate**), well inside any allowance above.

| Option | What it adds | Price | Caveats | Source |
|---|---|---|---|---|
| None (Caddy direct) | n/a | $0 | Simplest. Correct client IP for throttles. | n/a |
| **Cloudflare Free** (proxied) | CDN, unmetered DDoS protection, Universal SSL, WAF with the Free Managed Ruleset. Pro is $25/mo ($20 annual). Has PoPs in Hanoi and HCMC (announced 2018). | $0 | (1) The server's throttles read the left-most `X-Forwarded-For`. Caddy discards client-supplied XFF unless `trusted_proxies` is set, so behind Cloudflare every client would look like a Cloudflare IP until Caddy trusts Cloudflare ranges. (2) SSE must not be buffered or cut by proxy timeouts (timeout value **unverified**). Add SSE keep-alives before proxying. | [plans/network-cdn](https://www.cloudflare.com/plans/network-cdn/), [Hanoi/HCMC PoPs](https://blog.cloudflare.com/ten-new-data-centers/), [Caddy reverse_proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) |
| Separate static hosting (Cloudflare Pages, S3 + CDN) | Edge-cached SPA | n/a | Splits origins. Console cookies are `SameSite=Strict`, and the SPA calls `/api` on the same origin. Not worth it. | n/a |

**Recommendation.** Demo: Cloudflare as DNS only (or any DNS), no proxy. Production: proxy through Cloudflare Free once `trusted_proxies` and SSE keep-alives are in place.

### 1.4 Database (PostgreSQL)

| Option | Price | Pros | Cons | Source |
|---|---|---|---|---|
| **Bundled `postgres:16-alpine` container** (current) | $0 extra | No network hop, no lock-in. Already wired. | You own backups, upgrades, HA. Same failure domain as the app. | `deploy/docker-compose.prod.yml` |
| **DigitalOcean Managed PostgreSQL**, SGP1 | **$15.15** for 1 GiB / 1 vCPU, 10–30 GiB at $0.215/GiB. Standby-node price, connection limit and PITR retention **unverified** (not on the page). | Same region and private network as the Droplet. Provider backups. | Small tiers have low connection limits (value unverified): budget nodes × pool `max: 10`. | [pricing](https://www.digitalocean.com/pricing/managed-databases), [regions](https://docs.digitalocean.com/platform/regional-availability/) |
| **AWS Lightsail Managed DB** | $15 (1 GB, **no encryption**), $30 (2 GB, encrypted), $60 (4 GB). HA doubles the price. | Simple pricing with HA. | The $15 tier lacks encryption at rest, which is unsuitable for a payment-security product. | [pricing](https://aws.amazon.com/lightsail/pricing/) |
| **Neon** (serverless) | Free: 100 CU-h/project, 1 GB, scales to zero after 5 min (cannot be disabled). Launch: **$0.106/CU-h**, $0.35/GB-mo. | Branching for previews. | Scale-to-zero cold starts on a payment-decision path. The NoosAI loop queries every 20 s, so the DB never idles: **estimate** $19/mo at 0.25 CU, $77/mo at 1 CU, 24/7. Singapore region **unverified** on the page. | [neon.com/pricing](https://neon.com/pricing) |
| **Supabase** | Free: 500 MB, paused after 1 week inactive. Pro: **$25** incl. Micro (1 GB) compute, daily backups kept 7 days, PITR **$100/mo** per 7 days. | Bundled extras. | We would use only Postgres, so the bundle adds nothing. Free tier pausing is unsuitable for judging. | [supabase.com/pricing](https://supabase.com/pricing) |
| **FPT Cloud PostgreSQL** (VN) | Listed **10,000,000 VND/mo** with "contact sales" | In-country. | ~$380/mo at the assumed rate. Far above need. | [fptcloud.com/en/pricing](https://fptcloud.com/en/pricing/) |

**Recommendation.** Demo: keep the bundled container. Production: managed Postgres in the same region (DO SGP1), using `deploy/docker-compose.managed-db.yml` (added in this change, TLS `verify-full` against the provider CA).

**Data growth at 1M sessions/mo is not measured.** Before sizing storage, run a Lab botnet and measure `pg_total_relation_size` per table. A retention policy for `pulse_attempts`, `tx_sessions` and webhook logs is needed either way.

### 1.5 Object storage

**Needed today only for off-site backups and exports.** No user uploads exist.

| Option | Free tier | Paid | Source |
|---|---|---|---|
| **Cloudflare R2** | 10 GB-month, 1M Class A, 10M Class B ops, free egress | $0.015/GB-mo | [R2 pricing](https://developers.cloudflare.com/r2/pricing/) |
| **Backblaze B2** | First 10 GB free | $6.95/TB-mo. Free egress up to 3× stored, then $0.01/GB. | [B2 pricing](https://www.backblaze.com/cloud-storage/pricing) |
| **DigitalOcean Spaces** (SGP1) | n/a | $5 for 250 GiB + 1 TiB out | [Spaces pricing](https://www.digitalocean.com/pricing/spaces-object-storage) |
| FPT Object Storage | n/a | 3,500,000 VND for 2 TB (package) | [fptcloud.com/en/pricing](https://fptcloud.com/en/pricing/) |

**Recommendation.** Use R2 or B2 at a different provider from the VPS, so one account or provider failure cannot take both. Demo dumps are far below 10 GB, so this costs **$0**.

### 1.6 Job queues / background workers

The current loops are correct on one node. Section 2.2 covers why they are not correct on two.

| Option | Pros | Cons | Source |
|---|---|---|---|
| **Postgres job table + `FOR UPDATE SKIP LOCKED`** (hand-rolled; `webhook_deliveries` already is one) | No new infra. Transactional enqueue (already done in `enqueueWebhook`). | Must add claim/lease and stuck-job recovery. | n/a |
| **pg-boss** | Postgres-backed with SKIP LOCKED. Retries with backoff, dead letters, cron, OpenTelemetry. Requires Node ≥ 22.12 and PG ≥ 13 (both met). | New dependency. Migrating `webhook_deliveries` onto it is optional. | [github.com/timgit/pg-boss](https://github.com/timgit/pg-boss) |
| **Redis-based (BullMQ etc.)** | High throughput | New stateful service. Not needed at ~20 req/s. | n/a |

**Recommendation.** Keep Postgres. Add SKIP LOCKED claiming to the webhook dispatcher, move Lab runs and training into a `jobs` table (or pg-boss), and run them in a `worker` role.

### 1.7 Cache / pub-sub

No cache is needed. Hot reads are small tenant-scoped queries. The real need is **cross-node pub/sub for SSE** and **shared throttle counters**.

| Option | Notes | Source |
|---|---|---|
| **Postgres LISTEN/NOTIFY** | Payload must be shorter than 8000 bytes by default. Delivered only on commit and only to sessions currently listening (no durability). The 8 GB queue can fill if a listener sits in a long transaction. Needs a **dedicated, non-pooled** connection per node. Behaviour through PgBouncer transaction pooling is not covered by the PG docs (**unverified** here). | [PG 16 NOTIFY](https://www.postgresql.org/docs/16/sql-notify.html) |
| **Upstash Redis** | Free: 500K commands/mo, 250 MB, 10 GB bandwidth. PAYG $0.20/100K commands. Fixed from $10/mo. Singapore region **unverified** on the page. | [upstash.com/pricing/redis](https://upstash.com/pricing/redis) |
| Self-hosted Redis container | $0 on the VPS. Another stateful service to back up and patch. | n/a |

**Recommendation.** Use LISTEN/NOTIFY for the bus: no new service, and bus events are small. Put a DB row id in the payload when an event is large. Throttles go in a Postgres table with a TTL column. Revisit Redis only if NOTIFY fan-out shows up in metrics.

### 1.8 Authentication

Current state:
- Console: server-side sessions (HttpOnly, Secure, SameSite=Strict, hashed tokens), login throttling, roles, maker-checker.
- NoosID: passkeys via WebAuthn, where the **challenge is SHA-256 of the canonical transaction text** (ADR-004, dynamic linking).

| Option | Price | Assessment | Source |
|---|---|---|---|
| Keep own sessions + WebAuthn (current) | $0 | The dynamic-linking challenge is the product's core security claim. A generic IdP's passkey login does not bind the challenge to a payment, so **NoosID must stay in-house** regardless. | ADR-004 |
| **Auth0** for console staff login | Free: 25,000 MAU, passkeys included, **no MFA**, one custom domain. Essentials **B2B from $150/mo** (500 MAU), B2C from $35/mo. | Adds SSO and enterprise connections. Adds a third-party dependency on the admin path, at a cost out of proportion for ~50 merchants. | [auth0.com/pricing](https://auth0.com/pricing) |
| Self-hosted Keycloak / OIDC | $0 licence, plus RAM and ops | A JVM service on the VPS for features no judge or current merchant needs. | n/a |

**Recommendation.** No managed IdP now. Next:
1. Require passkey MFA for console owners and approvers, reusing the existing WebAuthn code.
2. Add OIDC SSO as an *optional* tenant feature when an enterprise merchant asks for it. That is the point where Auth0, WorkOS or Keycloak is worth pricing.

### 1.9 Logging / monitoring / observability

Current state:
- Container stdout goes to the json-file driver, rotated at 5 × 20 MB per container (`docker-compose.prod.yml`).
- `/healthz` checks the DB.
- The audit trail lives in its own table.
- No metrics endpoint, no error tracking, no alerting.

| Option | Free tier | Paid | Source |
|---|---|---|---|
| **UptimeRobot** | 50 monitors, 5-min interval, commercial use OK | Solo $10/mo | [uptimerobot.com/pricing](https://uptimerobot.com/pricing/) |
| **Grafana Cloud** | 10k metric series, 50 GB logs, 50 GB traces, 14-day retention, 3 users | Pro $19/mo base. Logs $0.40/GB written plus processing and retention. | [grafana.com/pricing](https://grafana.com/pricing/) |
| **Sentry** | Developer: 5k errors, 5M spans, 1 user, 30-day lookback | Team $29/mo ($26 annual), 50k errors, unlimited users | [sentry.io/pricing](https://sentry.io/pricing/) |
| Self-hosted Loki + Prometheus + Grafana | $0 licence | Needs ~1–2 GB RAM on the same VPS (**estimate**) and is a failure domain shared with the app. | n/a |

**Recommendation.**
- Demo: UptimeRobot on `/healthz` and the shop, plus `docker compose logs`. Cost $0.
- Production: Grafana Cloud Free via an agent shipping container logs, and a `/metrics` endpoint (server change, other team). Sentry Developer covers server errors.
- **Never ship PAN, CVV, API keys or webhook secrets to log vendors.** The server stores only BIN + last4 + fingerprint, so keep log lines to IDs.

### 1.10 Backups / DR

Current state: `deploy/backup.sh` runs a nightly `pg_dump -Fc` of both databases and keeps 14 days **on the same disk**.

| Layer | Recommendation | Cost |
|---|---|---|
| Logical dumps | Keep `backup.sh` (now with integrity check and atomic rename) | $0 |
| Off-site copy | `rclone copy` to R2/B2 nightly, lifecycle 30 days (`deploy/README.md` §4) | $0 at demo size |
| VM-level | DO droplet backups +20 % weekly / +30 % daily (optional for demo) | $4.80–7.20/mo |
| Secrets | `deploy/.env` copy in a password manager. **`NG_SECRETS_KEY` loss = all tenant webhook secrets unrecoverable.** | $0 |
| Production DB | Managed PG backups + PITR, plus an independent weekly off-site `pg_dump` (survives losing the provider account) | in DB price |

Targets:
- **Demo:** RPO 24 h, RTO ~1 h (new VPS + deploy + restore, **estimate**).
- **Production with managed PG + PITR:** RPO minutes. RTO is bounded by redeploying stateless app nodes.
- A restore drill procedure is in `deploy/README.md` §5. It has **not been run** (no Docker here).

### 1.11 CI/CD

| Item | Facts | Source |
|---|---|---|
| GitHub Actions | Public repos: free on standard runners. Private repos on GitHub Free: **$12/mo included compute** (≈ 2,000 Linux 2-core minutes at $0.006/min, **estimate**), 500 MB artifacts, 10 GB cache. | [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |

Added `.github/workflows/ci.yml`:
- Runs on push and pull request with Node 22 and npm cache.
- Steps: `npm ci` → SPA typecheck → server typecheck → `npm run test:server` → `npx vitest run` → `vite build` (production).
- No secrets. Read-only token. Concurrency cancels superseded runs.

CD:
- Today: manual `deploy/remote-deploy.sh` from a developer machine. Production credentials never live in CI, which is the right trade-off for a demo.
- Production path: build both images in CI, push to a registry (GHCR pricing **unverified**), and have the server `docker compose pull`. This stops building on the VPS (memory spike, slow deploy) and gives immutable, rollback-able tags.

### 1.12 Secrets / config

| Option | Assessment |
|---|---|
| `deploy/.env` on the server, mode 600, generated by `bootstrap.sh` (current) | Fine for one VPS. Risks: plaintext on disk, and readable by anyone with root or Docker access. Never committed (root `.gitignore` plus the new `deploy/.gitignore`). |
| SOPS + age (encrypted file in git) | $0. Good next step once there are several operators or servers. |
| Cloud secret managers / Doppler / Infisical | Pricing **not researched (unverified)**. Worth it once CI deploys. |

**Known gap.** `NG_SECRETS_KEY` cannot be rotated: no re-encryption routine exists. Track this in the server team's backlog.

---

## 2. Recommended target architecture

### 2.1 (a) Judged demo: keep the single-VPS design

The evidence supports ADR-008. A 2 vCPU / 4 GB Singapore VPS is ~27–51 ms from Vietnam's two main cities. Every component already exists in `deploy/`. Additions in this change: CI, off-site backup guidance, rollback, a backup integrity check, and an operations guide.

```mermaid
flowchart LR
  J["Judges / shoppers (VN)"] -->|HTTPS 443, HTTP/3| C
  subgraph VPS["1 VPS · Singapore · 2 vCPU / 4 GB"]
    C["Caddy · auto TLS · headers · SSE unbuffered"]
    C --> NG["noosguard (Node 22 + Hono)<br/>/v1 · /api · /noosid · /sdk · SPA<br/>in-process: bus, NoosAI 20 s, webhooks 3 s, Lab, training"]
    C --> AZ["amazoo (Next.js 15)"]
    AZ -->|"/v1 API (internal network)"| NG
    NG -->|"signed webhooks (internal)"| AZ
    NG --> PG[("PostgreSQL 16<br/>db: noosguard, amazoo")]
    AZ --> PG
    CR["cron 03:15 backup.sh"] --> PG
  end
  CR -.->|"rclone 03:45"| OS[("R2 / B2 off-site")]
  UR["UptimeRobot 5 min"] -.-> C
  GH["GitHub Actions CI"] -.->|"green build"| DEV["developer: remote-deploy.sh"] -.->|SSH| VPS
```

### 2.2 What must change to run more than one app node

| In-process component | Problem with 2+ nodes | Change |
|---|---|---|
| **SSE bus** (`server/lib/bus.ts`): listener set, 500-event ring, `seq` ids | An event published on node A never reaches SSE clients on node B. `recent` and ids are per node. | `publish()` does `pg_notify('ng_events', json)` (inside the business transaction where possible). Each node holds one dedicated `LISTEN` connection, outside the pool, and fans out to local subscribers. Keep payloads < 8000 bytes, or send an id. Replay on reconnect comes from a DB table (security events) instead of the ring. |
| **Webhook dispatcher** (`services/webhooks.ts`): `running` flag + plain `SELECT … LIMIT 20` | Two nodes select the same due rows, so merchants receive **duplicate deliveries**. | Claim with `UPDATE webhook_deliveries SET status='SENDING', locked_until=NOW()+interval '60 seconds' WHERE id IN (SELECT id … FOR UPDATE SKIP LOCKED LIMIT 20) RETURNING …`. Requeue rows whose lease expired. Receivers should also dedupe on payload `id`, which is already unique. |
| **NoosAI cycle** (`runAiCycle` every 20 s) | Runs on every node: duplicate proposals and duplicate work. | `SELECT pg_try_advisory_lock(<const>)` per cycle (skip if not acquired), or run only in the `worker` role. |
| **Lab runner** (`running` Map, `recoverInterruptedRuns` on boot) | A stop request may land on a node that does not run that Lab run. **Any node booting marks every RUNNING run as STOPPED and revokes its key**, killing runs owned by healthy nodes. | Move Lab runs into a jobs table executed by the worker. Add `owner`/`heartbeat_at` columns, recover only stale heartbeats, and signal stop through a DB column the runner polls. |
| **ML training** (synchronous, in request) | Blocks the event loop of a web node during training (fine at ≤ thousands of rows; **estimate**). | Enqueue as a job and run it on the worker. |
| **Throttles** (login, signup, NoosID register `Map`s) | Per node, so an attacker gets N× the budget. State is lost on restart. | Postgres table `(key, window_start, count)` with upsert, or Redis `INCR`+TTL if Redis ever exists. Behind a CDN, also configure `trusted_proxies` so the client IP is real. |
| **DB pool** `max: 10` per process | Multiplies by node count against managed-PG connection limits (unverified value). | Size from the provider's limit. PgBouncer only after LISTEN is on its own connection. |

**Minimal next step (one small server PR, single node still).**
1. Add an `NG_ROLE=all|web|worker` env var. `web` skips the `setInterval` loops and Lab execution, `worker` serves only `/healthz`.
2. Add SKIP LOCKED claiming in `dispatchWebhooks`.
3. Add an advisory lock around `runAiCycle`.

This PR changes nothing visible in the demo, and webhooks and NoosAI become safe for any number of web nodes. The bus (LISTEN/NOTIFY) and the Lab jobs table are the second PR. Only after both can web nodes scale out.

### 2.3 (b) Production path (~50 merchants, ~1M sessions/month)

```mermaid
flowchart LR
  B["Shopper browsers (SDK)"] --> CF
  M["Merchant servers (/v1, keys)"] --> CF
  CF["Cloudflare Free proxy<br/>(DDoS, WAF managed rules)"] --> LB["Load balancer (or Caddy on an edge VM)"]
  subgraph SGP["Singapore region, private network"]
    LB --> W1["web #1 (NG_ROLE=web)"]
    LB --> W2["web #2 (NG_ROLE=web)"]
    WK["worker (NG_ROLE=worker)<br/>webhooks · NoosAI · Lab jobs · training"]
    W1 --> PGM
    W2 --> PGM
    WK --> PGM
    PGM[("Managed PostgreSQL 16<br/>+ standby · PITR")]
    PGM -. "LISTEN/NOTIFY ng_events" .-> W1
    PGM -. "LISTEN/NOTIFY ng_events" .-> W2
  end
  WK -->|"signed webhooks"| M
  W1 & W2 & WK -.->|logs| GC["Grafana Cloud"]
  W1 & W2 & WK -.->|errors| SE["Sentry"]
  PGM -.->|"weekly pg_dump"| OS[("R2 / B2")]
  CI["GitHub Actions → registry"] -.->|"docker compose pull"| SGP
```

Amazoo is a reference merchant. In production it is just another client and moves to its own VPS or account.

### 2.4 Cost table (monthly, USD unless noted, ex-VAT)

| Line item | (a) Judged demo | (b1) Minimal production: 1 app VPS + managed DB | (b2) HA production (diagram above) | Sources |
|---|---|---|---|---|
| App compute | DO Basic 4 GB **$24** | DO 8 GB/4 vCPU **$48** | 3 × DO 4 GB (2 web + 1 worker) **$72** | [DO droplets](https://www.digitalocean.com/pricing/droplets) |
| Load balancer | n/a (Caddy) | n/a (Caddy) | DO LB **unverified** (~$12, from memory) or Hetzner LB11 €7.49 | [Hetzner LB](https://www.hetzner.com/cloud/load-balancer) |
| Database | bundled **$0** | DO Managed PG 1 GiB **$15.15** (bigger tiers unverified) | DO PG with standby **unverified**. Cross-check: Lightsail 4 GB HA = 2 × $60 = **$120** | [DO DB](https://www.digitalocean.com/pricing/managed-databases), [Lightsail](https://aws.amazon.com/lightsail/pricing/) |
| VM backups | optional +20 % = **$4.80** | +20 % = $9.60 (or $0: stateless) | $0 (stateless) | DO droplets |
| Off-site backups | R2 free tier **$0** | R2 **$0–1** | R2 **$0–1** | [R2](https://developers.cloudflare.com/r2/pricing/) |
| CDN / DNS | **$0** | Cloudflare Free **$0** | Cloudflare Free **$0** (Pro $25 optional) | [Cloudflare](https://www.cloudflare.com/plans/network-cdn/) |
| Monitoring | UptimeRobot Free **$0** | **$0** | Grafana Cloud Free **$0**, Sentry Team **$29** | [UptimeRobot](https://uptimerobot.com/pricing/), [Grafana](https://grafana.com/pricing/), [Sentry](https://sentry.io/pricing/) |
| CI | **$0** (public) or within $12 credit (private) | same | same | [GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |
| Domain | unverified (~$10–15/year) | same | same | n/a |
| **Total (estimate)** | **≈ $24–29** | **≈ $63–74** (+ larger DB tier as data grows) | **≈ $230–260** | sum of the above |

Low-cost Vietnamese alternative for (a): BizFly VPS Gói 4 at **240,000 VND/mo** ex-VAT ([source](https://bizflycloud.vn/cloud-server/bang-gia)). It is viable if the team accepts the 100 Mbps port and an unstated DC location.

### 2.5 Migration steps

0. **Now, no server code.** Merge CI. Deploy the demo with `remote-deploy.sh` on a SGP1 4 GB VPS. Install the backup cron and rclone off-site copy, add UptimeRobot, run the restore drill once, and record it in `QA_REPORT.md`.
1. **Server PR 1** (server team): `NG_ROLE` split, webhook SKIP LOCKED claiming with lease, advisory lock for NoosAI, DB-backed throttles, structured JSON logs. Still one node: run `web` and `worker` as two services from the same image in compose.
2. **Server PR 2**: LISTEN/NOTIFY bus with DB-backed replay. Lab runs and training as jobs with heartbeat-based recovery. SSE keep-alive comments every ~25 s for proxies.
3. **Database**: create managed PG in SGP1, take a final dump, restore, and switch with `docker-compose.managed-db.yml`. The app VMs become stateless.
4. **Images from CI**: build and push to a registry. The server only pulls. Deploys become rolling (one web node at a time behind the LB).
5. **Scale-out**: add web nodes behind the LB and put Cloudflare in front (with `trusted_proxies`). Move Amazoo out of the NoosGuard stack.
6. **Only if metrics demand it**: Redis for pub/sub and throttles, read replicas, regional split.

### 2.6 Operational risks

| Risk | Applies to | Mitigation |
|---|---|---|
| Single VPS is a single point of failure (hardware, provider incident, disk) | (a) | Off-site dumps, a saved `.env`, and a documented ~1 h rebuild. Accept for judging. |
| Building images on the VPS can OOM or be slow | (a), (b1) | Use 4 GB, not 2 GB. Later, build in CI. |
| Loss of `NG_SECRETS_KEY` makes webhook secrets unrecoverable. It cannot be rotated. | all | Store it offline, separately from the dumps. Re-encryption routine on the backlog. |
| Let's Encrypt issuance fails (DNS not propagated, port 80 closed, CDN proxy on during first issuance) | all | Set DNS ≥ 24 h before judging, keep the `caddy_data` volume, check `logs caddy`. |
| CDN in front breaks client-IP throttles and/or SSE | (b) | `trusted_proxies`, SSE keep-alives, `curl -N` test through the CDN. |
| Duplicate webhooks, duplicate NoosAI proposals, or killed Lab runs if someone simply scales the service to 2 replicas | (b) | Do not scale until server PR 1 and 2 land. Section 2.2 lists the exact causes. |
| Vietnam international link degradation (submarine cable incidents) raises SG latency | (a), (b) | Not verified here. Measure from judges' networks before the event. In-country hosting is the fallback. |
| Data-protection / localisation obligations for Vietnamese merchants' customer data | (b) | **Unverified, needs legal review** before Live mode with real merchants. |
| Shared-vCPU noisy neighbours cause latency spikes | all | Monitor p95. Move to dedicated-vCPU plans if needed (Hetzner dedicated from €36.99, [source](https://www.hetzner.com/cloud)). |
| `deploy/` compose and Caddyfile never executed (no Docker in the authoring environment) | (a) | First real check on the server: `docker compose config` and `bootstrap.sh` fail fast. Follow `deploy/README.md` §1 checks. |

---

## 3. Repo changes made with this research

| Path | Change |
|---|---|
| `.github/workflows/ci.yml` | New: Node 22, npm cache, both typechecks, server and frontend tests, production build. |
| `deploy/backup.sh` | Fix: write `.partial`, verify with `pg_restore --list`, then rename. A failed dump previously left a truncated `.dump` that looked valid, and `set -e` then silently skipped the second database. |
| `deploy/remote-deploy.sh` | Fix: unpack into a fresh release directory. Unpacking over the old tree kept files deleted from the repo; for Next.js `app/` routes, a deleted route stayed live. It now keeps `*.prev`, carries `.env`, `backups/` and `backup.log`, and writes `deploy/RELEASE`. |
| `deploy/rollback.sh` | New: swap to the previous release and rebuild. |
| `deploy/docker-compose.managed-db.yml`, `deploy/.env.managed-db.example` | New: managed-Postgres variant with TLS `verify-full` (pg 8.23 / pg-connection-string 2.14 support `sslrootcert`). Needs Compose ≥ 2.24.4. **Not executed** (no Docker). |
| `deploy/.gitignore` | New: never commit `.env`, `backups/`, `certs/`, `RELEASE`. |
| `deploy/README.md` | New: operations guide (deploy, update, rollback, backups, restore drill, logs, secret rotation, TLS, CDN, managed DB). |

Observations outside my paths (for the owning teams, not changed):
- `Dockerfile` runs `npx tsx` as PID 1. Signal forwarding on `docker stop` is **unverified**. Consider `exec node --import tsx server/index.ts` or `init: true` in compose.
- Caddy `encode` together with SSE: the Caddy docs confirm `reverse_proxy` flushes `text/event-stream` immediately. How `encode` interacts with that is **unverified**. Check with the live-events test in `deploy/README.md` §1.
