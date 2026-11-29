# NoosGuard deployment: operations guide

One VPS runs everything: PostgreSQL 16, NoosGuard (console + `/v1` API + NoosID + SDKs),
Amazoo (reference merchant) and Caddy, which terminates HTTPS and renews certificates
by itself. Only Caddy publishes ports (80, 443, 443/udp).

For the reasoning, costs and the production path, see `docs/agent/INFRASTRUCTURE_RESEARCH.md`.

```
deploy/
  docker-compose.prod.yml       the stack (postgres, noosguard, amazoo, caddy)
  docker-compose.managed-db.yml override: managed PostgreSQL instead of the container
  Caddyfile                     two hostnames, security headers, unbuffered SSE
  bootstrap.sh                  ON the server: generate .env once, build, start, wait for health
  remote-deploy.sh              on YOUR machine: ship committed code over SSH, then bootstrap
  rollback.sh                   ON the server: swap back to the previous release
  backup.sh                     ON the server: nightly pg_dump of both databases
  .env.production.example       variables for the bundled-database stack
  .env.managed-db.example       variables for the managed-database variant
```

Server layout after a deploy (default `REMOTE_DIR=noosguard-stack`):

```
~/noosguard-stack/
  noosguard/        current NoosGuard release (deploy/.env, deploy/backups/ live here)
  amazoo/           current Amazoo release
  noosguard.prev/   previous releases, used by rollback.sh
  amazoo.prev/
```

## 0. Prerequisites (once)

- A VPS with 2 vCPU / 4 GB RAM or more (Amazoo's Next.js build is the memory peak),
  Ubuntu 24.04 LTS or Debian 12, and an SSH key login.
- Docker Engine with the Compose v2 plugin: https://docs.docker.com/engine/install/
  (`docker compose version` must work; the managed-db override needs 2.24.4 or later).
- DNS A (and AAAA if the VPS has IPv6) records for both hostnames pointing at the VPS.
  If Cloudflare proxies the names, see "CDN in front" below first.
- Firewall: allow 22 (preferably from your IP only), 80, and 443 (TCP and UDP). Do not
  publish 5432 or 8787. Compose already keeps them internal.
- Harden SSH: key-only auth (`PasswordAuthentication no`), and enable unattended security
  upgrades (`apt install unattended-upgrades`).

## 1. First deploy

From your machine, with both repositories checked out side by side (`../amazoo`):

```bash
NG_DOMAIN=guard.example.com SHOP_DOMAIN=shop.example.com \
  deploy/remote-deploy.sh user@server --demo-data
```

On the first run, `bootstrap.sh` writes `deploy/.env` with fresh random secrets (mode 600),
builds both images on the server, waits for `/healthz`, and with `--demo-data` fills the judged
demo (Sandbox Lab runs and a trained model, about 40 s). It prints the demo passwords once.

Afterwards, check:

```bash
curl -fsS https://guard.example.com/healthz     # {"ok":true,"mode":"production","driver":"pg"}
curl -sI https://guard.example.com | grep -i strict-transport-security
```

Then sign in to `/admin` and open the dashboard. Live events (`/api/stream`, SSE) must arrive within a
second of a Lab step. If they arrive in bursts, something is buffering the stream.

### 1b. Same stack on one local machine (no domain, behind NAT)

Let's Encrypt cannot reach a laptop or office machine, so the local overlay serves
`https://guard.localhost` and `https://shop.localhost` with certificates from Caddy's own local CA:

```bash
cd deploy
NG_DOMAIN=guard.localhost SHOP_DOMAIN=shop.localhost NG_DEMO_MODE=true ./bootstrap.sh --local --demo-data
# trust the local CA once (browsers on this machine):
docker compose -f docker-compose.prod.yml -f docker-compose.local.yml --env-file .env \
  cp caddy:/data/caddy/pki/authorities/local/root.crt ./local-root.crt
certutil -d sql:$HOME/.pki/nssdb -A -t C,, -n "NoosGuard local CA" -i local-root.crt   # Chrome/Chromium
sudo cp local-root.crt /usr/local/share/ca-certificates/noosguard-local.crt && sudo update-ca-certificates
```

Every later `docker compose` command needs both `-f` files. Passkeys work on this machine only
(`guard.localhost` is the WebAuthn RP ID); phones need the VPS deployment with a real domain.

### 1c. Public, free, from this machine: Cloudflare Workers + Quick Tunnels

No domain and no open ports. Two Workers on `<account>.workers.dev` are the permanent public
addresses; each forwards to a Cloudflare Quick Tunnel that reaches Caddy on the internal network.

```
browser ─https─> noosguard.<account>.workers.dev (Worker) ─> *.trycloudflare.com ─> caddy ─> noosguard
browser ─https─> amazoo.<account>.workers.dev    (Worker) ─> *.trycloudflare.com ─> caddy ─> amazoo
```

- The Worker adds `x-ng-edge-secret` (= `NG_EDGE_SECRET`) and the visitor IP; Caddy refuses any request
  without the secret, so the tunnel URL alone grants nothing and the IP cannot be forged.
- Once: `npx wrangler login` (browser), then set `NG_DOMAIN=noosguard.<account>.workers.dev`,
  `SHOP_DOMAIN=amazoo.<account>.workers.dev` and `NG_EDGE_SECRET=$(openssl rand -hex 32)` in `.env`.
- Start: `docker compose -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env up -d --build`
  then `./edge/deploy-workers.sh`.
- **After every restart of the tunnel containers (e.g. a reboot) run `./edge/deploy-workers.sh` again**:
  Quick Tunnel URLs change; the public workers.dev addresses do not.
- Limits: Quick Tunnels have no uptime guarantee and do not carry Server-Sent Events (the console falls
  back to polling); Workers Free allows 100,000 requests/day; the site is down while this machine sleeps.
- Split addresses (optional): set `NG_HOST_SITE`, `NG_HOST_DASH`, `NG_HOST_ID` (and `NG_DOMAIN` = the
  site host, `NG_PUBLIC_URL=https://<id host>`, `NG_RP_ID=<account>.workers.dev` so passkeys work on every
  subdomain, `NG_RP_ORIGINS` = the three https origins). The SPA and the Workers then send `/admin` to
  dash, `/id` to id and everything else to site; APIs answer on all of them. `NG_HOST_LEGACY` keeps an
  older address redirecting. A bare `amazoo.workers.dev` is not possible: workers.dev names are always
  `<worker>.<account>.workers.dev`.
- Moving an existing database to new hostnames: update `tenants.allowed_origins`, `tenants.website` and
  `sites.domain` for Amazoo (the seed runs only once).

## 2. Update

Commit in both repos, then run the same command without `--demo-data`:

```bash
deploy/remote-deploy.sh user@server
```

Each deploy unpacks into a fresh directory, so files you deleted from the repo are gone on
the server too. The previous release moves to `*.prev`. `deploy/.env`, `backups/` and `backup.log` are
carried over, `.env` is never regenerated, and `deploy/RELEASE` records the deployed commits.
NoosGuard applies new SQL migrations on boot (`server/migrations`, tracked in `schema_migrations`).

Expect a short outage (tens of seconds) while containers are recreated. That is acceptable
for the demo. The production path in the research doc removes it.

## 3. Rollback

```bash
ssh user@server
cd ~/noosguard-stack/noosguard/deploy && ./rollback.sh
```

This swaps the current and previous releases and rebuilds. Run it again to return to the newer one.
Migrations are forward-only, so rolling back code does not undo them. Before deploying a release
that adds a file under `server/migrations/`, run `./backup.sh`. If the older code then fails against
the newer schema, restore that backup (section 5). The existing migrations add tables and columns
and also drop or relax some constraints and indexes, so check before relying on code-only rollback.

## 4. Backups

Install the nightly jobs on the server (backup, restore check, edge watchdog):

```bash
crontab -e
15 3 * * * cd ~/noosguard-stack/noosguard/deploy && ./backup.sh >> backup.log 2>&1
45 3 * * * cd ~/noosguard-stack/noosguard/deploy && ./restore-check.sh >> backup.log 2>&1
*/3 * * * * cd ~/noosguard-stack/noosguard/deploy && ./edge/watchdog.sh >> edge/watchdog.log 2>&1   # workers.dev + Quick Tunnels only
```

Cron runs with a minimal `PATH`: add a `PATH=` line with your Node directory (the watchdog runs `npx wrangler`).

`backup.sh` writes `backups/<db>-<UTC stamp>.dump` (pg_dump custom format) for `noosguard`,
`amazoo` and `merch`, checks that each archive reads back, keeps 14 days, and records the result
(ok or failed, with sizes) in NoosGuard. `/ops/status` shows the last backup, the last restore check,
and whether an off-machine copy is configured.

`restore-check.sh` restores the newest dump of each database into a throwaway database, requires a clean
`pg_restore`, the same number of tables as the live database and every table readable (rows counted),
drops it, and records the result. "Last verified backup" on the public status page is the last passing check.

`BACKUP_REMOTE` in `.env` (an rclone `remote:path`, or `user@host:dir` for scp) makes `backup.sh` copy each
night's dumps off the machine and record that too.

**Off-site copy (required for real disaster recovery).** A backup on the VPS disk does not survive
losing the VPS. Copy `backups/` to object storage in a different provider or region, for example
with `rclone` (install it from your distribution's packages) to Cloudflare R2 or Backblaze B2:

```bash
# after `rclone config` creates a remote named "offsite" with a write-only key
45 3 * * * rclone copy ~/noosguard-stack/noosguard/deploy/backups offsite:noosguard-backups --max-age 48h
```

Use a bucket lifecycle rule (for example 30 days) instead of deleting from the server side. Keep a copy
of `deploy/.env` **separately** (a password manager or an encrypted vault, not the backup bucket).
`NG_SECRETS_KEY` decrypts the tenant webhook secrets stored in the database, so a restore without it
loses them, and the other values are the live API keys.

Caddy's certificates (`caddy_data` volume) do not need backups. Caddy re-issues them.

## 5. Restore drill (do it once before the judging, then monthly)

Restore into a scratch database, never straight over production:

```bash
cd ~/noosguard-stack/noosguard/deploy
f=$(ls -t backups/noosguard-*.dump | head -1)
docker compose -f docker-compose.prod.yml exec -T postgres psql -U noosguard -d postgres -c 'DROP DATABASE IF EXISTS restore_check' -c 'CREATE DATABASE restore_check'
docker compose -f docker-compose.prod.yml exec -T postgres pg_restore -U noosguard -d restore_check --no-owner < "$f"
docker compose -f docker-compose.prod.yml exec -T postgres psql -U noosguard -d restore_check -c 'SELECT count(*) AS tenants FROM tenants' -c 'SELECT max(name) AS last_migration FROM schema_migrations'
docker compose -f docker-compose.prod.yml exec -T postgres psql -U noosguard -d postgres -c 'DROP DATABASE restore_check'
```

Write the date, the dump file, the row counts and the time taken in `docs/agent/QA_REPORT.md`.

**Real restore** (production is lost or corrupted): stop the apps, recreate the database and
restore, then start the apps.

```bash
docker compose -f docker-compose.prod.yml stop noosguard amazoo
docker compose -f docker-compose.prod.yml exec -T postgres psql -U noosguard -d postgres -c 'DROP DATABASE noosguard' -c 'CREATE DATABASE noosguard'
docker compose -f docker-compose.prod.yml exec -T postgres pg_restore -U noosguard -d noosguard --no-owner < backups/noosguard-<stamp>.dump
docker compose -f docker-compose.prod.yml start noosguard amazoo
```

On a brand-new VPS: deploy once (step 1) with the saved `deploy/.env` copied into
`~/noosguard-stack/noosguard/deploy/.env` **before** `bootstrap.sh` runs, so it is reused and not regenerated.
Then restore as above.

## 6. Logs and health

```bash
cd ~/noosguard-stack/noosguard/deploy
docker compose -f docker-compose.prod.yml ps                       # state + health
docker compose -f docker-compose.prod.yml logs -f --tail=200 noosguard
docker compose -f docker-compose.prod.yml logs --since=1h caddy    # TLS issuance / proxy errors
docker stats --no-stream                                           # CPU / memory per container
```

Container logs use the json-file driver with rotation (5 x 20 MB per container).

**Operator alerts.**
- **What is checked:** NoosGuard checks every public address every 5 minutes (`NG_MONITOR_TARGETS`, plus
  `NG_MONITOR_EXTRA="Name|https://…"`).
- **When it alerts:** two failures in a row open a "down" alert, and the first good check closes it ("recovered").
  The edge watchdog records every automatic repair, and a wrangler login that expired.
- **Where alerts go:** set `NG_OPS_TELEGRAM_TOKEN` and `NG_OPS_TELEGRAM_CHAT` (your own bot and chat), or
  `NG_OPS_EMAIL` (needs SMTP). Without them, alerts are only listed in `/ops/status`, and the page says so.

Because the monitor runs on the same machine, it cannot report the machine itself being down: an external
uptime check (for example UptimeRobot) on `https://<site>/healthz` still covers that case.

**Edge watchdog (workers.dev + Quick Tunnels).**
- **What it does:** every 3 minutes, `edge/watchdog.sh` compares each tunnel's trycloudflare address with
  the one the Workers were last pointed at, and probes the public hosts for 530/502/1033.
- **When it acts:** on a change it re-runs `edge/deploy-workers.sh`, at most once every 5 minutes.
- **Tested:** restarting `tunnel-merch` took the store down with HTTP 530; it was back about 2 minutes
  after the next watchdog run, with no manual step.

## 7. Rotating secrets

All secrets live in `deploy/.env` on the server. After editing it, apply with
`docker compose -f docker-compose.prod.yml --env-file .env up -d` (recreates the changed containers).

| Secret | How to rotate | Side effects |
|---|---|---|
| `NG_SEED_PASSWORD`, `AMAZOO_*_PASSWORD` | These are seed values. Change the account passwords in the apps instead. | Editing `.env` alone does not change existing accounts. |
| `AMAZOO_SESSION_SECRET` | New `openssl rand -hex 32` | Logs out every Amazoo session. |
| `POSTGRES_PASSWORD` | First `ALTER USER noosguard PASSWORD '<new>'` via `psql`, then update `.env`, then `up -d` | The postgres image reads the variable only on first init, so the ALTER must come first. |
| Merchant API keys | API & webhook → **Roll**: a new key now, the old one keeps working for 24 h. Deploy the new key, then the old one expires by itself. | **Revoke** instead stops a key at once (leaked key). |
| Merchant webhook secret | API & webhook → **Rotate secret**: for 24 h every webhook carries two `v1` signatures (new and old secret). | Verifiers must accept any matching `v1`: `@noosguard/node` ≥ 1.2.0, the WooCommerce plugin, Amazoo and the dashboard code samples do. Older code that reads one `v1` should be updated first. |
| `NG_SECRETS_KEY` | **Do not rotate in place.** It encrypts tenant webhook secrets in the database. Changing it makes them unreadable. Rotation needs a re-encryption step that does not exist yet. | Track it as a known gap. |
| SSH keys, provider API tokens | Provider console | n/a |

Never paste secrets into issues, chat or CI logs. CI (`.github/workflows/ci.yml`) needs no secrets.

## 8. TLS certificates

Nothing to do manually. Caddy obtains and renews certificates automatically for both hostnames as
long as ports 80 and 443 reach it and DNS points at the VPS. Keep the `caddy_data` volume so
restarts do not re-issue, which avoids hitting Let's Encrypt rate limits. If issuance fails, read
`docker compose ... logs caddy`. The usual causes are DNS not propagated, a closed port 80, or a CDN
proxy in front during first issuance.

## 9. CDN in front (optional)

If you proxy the hostnames through Cloudflare:

- Set SSL mode to **Full (strict)**. Caddy still holds a valid certificate.
- The server reads the left-most `X-Forwarded-For` for login and signup throttling. Behind a CDN,
  Caddy must be told to trust the CDN's ranges, or every client appears as a CDN IP and shares one
  throttle bucket. Add `trusted_proxies` with the provider's published ranges to the `reverse_proxy`
  blocks (https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) before enabling the proxy.
- SSE (`/api/stream`) needs response buffering disabled at the CDN too. Test with `curl -N` through the CDN.

## 10. Managed PostgreSQL variant

When the database should move off the VPS (see the research doc, production path):

1. Create a managed PostgreSQL 16 cluster in the same region as the VPS (for example SGP1), two
   databases (`noosguard`, `amazoo`) and one user each. Restrict trusted sources to the VPS.
2. Download the provider CA to `deploy/certs/db-ca.crt`. It must exist before `up`, or Docker creates a
   directory in its place and TLS fails.
3. Write `deploy/.env` from `.env.managed-db.example` (keep the existing secrets).
4. Move the data: `pg_dump -Fc` each database from the container (`backup.sh`), then
   `pg_restore --no-owner -d "<managed URL>"` from a one-off `postgres:16-alpine` container.
5. Validate and start:
   ```bash
   docker compose -f docker-compose.prod.yml -f docker-compose.managed-db.yml --env-file .env config >/dev/null
   docker compose -f docker-compose.prod.yml -f docker-compose.managed-db.yml --env-file .env up -d --build
   ```
   `bootstrap.sh` and `rollback.sh` call only the base file. Run the two commands above by hand for
   this variant.
6. Backups then come from the provider (daily plus PITR). Keep an independent weekly
   `pg_dump` off-site anyway, because the provider's backups disappear if the provider account does.

## Security-relevant settings (added after the security review)

| Variable | Where | Meaning |
|---|---|---|
| `NG_SEED_ADMIN_PASSWORD` | `deploy/.env` (generated) | Password of the NoosGuard platform staff accounts. Never shown on the demo login page; must differ from `NG_SEED_PASSWORD`. |
| `NG_DEMO_MODE` | `deploy/.env` | `true` lists only the demo business accounts (owner/approver) on the login page and locks them out of password, member, key, webhook and status changes. Default `false`. |
| `NG_TRUST_PROXY` | compose (`true`) | Trust `X-Forwarded-For` from Caddy for rate limiting. Before adding a CDN in front of Caddy, configure Caddy `trusted_proxies`. |
| `NG_WEBHOOK_INTERNAL_HOSTS` | compose (`amazoo`) | The only internal hostnames webhooks may reach; every other private/loopback/metadata destination is refused. |
| `NG_LAB_MAX_CONCURRENT` | optional (default 3) | Platform-wide cap on concurrent Sandbox Lab runs. |

## 11. Your own domain instead of workers.dev (runbook, nothing done automatically)

1. **Add the zone.** Add the domain to Cloudflare, or point its nameservers there.
2. **Switch to a named tunnel.** Replace Quick Tunnels with one named tunnel (`cloudflared tunnel create noosguard`)
   whose ingress maps:
   - `site.<domain>`, `dash.<domain>`, `id.<domain>`, `admin.<domain>` → `http://caddy:80`
   - `shop.<domain>` → Amazoo
   - `merch.<domain>` → the store

   Named tunnels keep a fixed address, so the watchdog is no longer needed.
3. **Set the hosts.** Put the new hostnames in `.env`:
   - `NG_HOST_SITE`, `NG_HOST_DASH`, `NG_HOST_ID`, `NG_HOST_ADMIN`
   - `SHOP_DOMAIN`, `MERCH_DOMAIN`

   Then rebuild: `docker compose … up -d --build`. The SPA bakes its hosts in at build time.
4. **Update dependants:**
   - merchants' allowed origins and webhook URLs, the Stripe/PayPal webhook endpoints (the store registers
     its own on start), and passkeys;
   - NoosID passkeys are bound to the `id.` host's domain, so users enroll again on the new domain.
5. **Keep the old addresses.** Keep the workers.dev Workers running for a while as redirects, then remove them.

Changing DNS or buying a domain is the owner's decision: none of this happens without it.
