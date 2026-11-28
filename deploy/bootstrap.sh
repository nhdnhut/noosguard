#!/usr/bin/env bash
# Runs ON the server, from deploy/. Generates secrets once, builds and starts
# the stack, waits for health, optionally populates the judged demo.
#   NG_DOMAIN=guard.example.com SHOP_DOMAIN=shop.example.com ACME_EMAIL=you@x ./bootstrap.sh [--demo-data]
set -euo pipefail
cd "$(dirname "$0")"
DEMO_DATA=false
LOCAL=false
for a in "$@"; do
  [ "$a" = "--demo-data" ] && DEMO_DATA=true
  [ "$a" = "--local" ] && LOCAL=true   # this machine: *.localhost + Caddy local CA
done
COMPOSE=(docker compose -f docker-compose.prod.yml)
[ "$LOCAL" = true ] && COMPOSE+=(-f docker-compose.local.yml)

command -v docker >/dev/null || { echo "Docker is not installed. See https://docs.docker.com/engine/install/" >&2; exit 1; }
docker compose version >/dev/null || { echo "Docker Compose v2 is required." >&2; exit 1; }
command -v openssl >/dev/null || { echo "openssl is required to generate secrets." >&2; exit 1; }

rnd() { openssl rand -hex "${1:-32}"; }
pw() { openssl rand -base64 18 | tr -d '/+=' | cut -c1-16; }

if [ ! -f .env ]; then
  : "${NG_DOMAIN:?Set NG_DOMAIN (e.g. guard.example.com)}"
  : "${SHOP_DOMAIN:?Set SHOP_DOMAIN (e.g. shop.example.com)}"
  umask 077
  cat > .env <<ENV
NG_DOMAIN=${NG_DOMAIN}
SHOP_DOMAIN=${SHOP_DOMAIN}
ACME_EMAIL=${ACME_EMAIL:-}
NG_DEMO_MODE=${NG_DEMO_MODE:-false}
POSTGRES_PASSWORD=$(rnd 24)
NG_SECRETS_KEY=$(rnd 32)
NG_SEED_PASSWORD=Ng-$(pw)
NG_SEED_ADMIN_PASSWORD=Adm-$(pw)
NG_AMAZOO_TEST_KEY=ngk_test_$(rnd 24)
NG_AMAZOO_LIVE_KEY=ngk_live_$(rnd 24)
NG_AMAZOO_TEST_PK=ngp_$(rnd 16)
NG_AMAZOO_LIVE_PK=ngp_live_$(rnd 16)
NG_AMAZOO_WEBHOOK_SECRET=whsec_$(rnd 24)
AMAZOO_SESSION_SECRET=$(rnd 32)
AMAZOO_SECRETS_KEY=$(rnd 32)
NG_RUNNER_TOKEN=$(rnd 32)
AMAZOO_SUPERADMIN_PASSWORD=Az-$(pw)
AMAZOO_STAFF_PASSWORD=Az-$(pw)
AMAZOO_DIR=${AMAZOO_DIR:-../../amazoo}
ENV
  echo "[deploy] generated deploy/.env with fresh secrets (mode 600)"
else
  echo "[deploy] using existing deploy/.env"
fi

set -a; . ./.env; set +a
[ -d "${AMAZOO_DIR}" ] || { echo "Amazoo source not found at ${AMAZOO_DIR}" >&2; exit 1; }

"${COMPOSE[@]}" --env-file .env up -d --build

echo "[deploy] waiting for NoosGuard to become healthy…"
for i in $(seq 1 90); do
  if "${COMPOSE[@]}" exec -T noosguard node -e "fetch('http://127.0.0.1:8787/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    ok=1; break
  fi
  sleep 2
done
[ "${ok:-0}" = 1 ] || { echo "NoosGuard did not become healthy; see: docker compose -f docker-compose.prod.yml logs noosguard" >&2; exit 1; }

if [ "$DEMO_DATA" = true ]; then
  echo "[deploy] populating judged demo data (Sandbox Lab + trained model)…"
  "${COMPOSE[@]}" exec -T -e NG_SEED_PASSWORD="$NG_SEED_PASSWORD" noosguard node --import tsx server/scripts/demoBootstrap.ts
fi

cat <<OUT

NoosGuard is up.
  Console        https://${NG_DOMAIN}/admin          (owner@amazoo.local / approver@amazoo.local …)
  NoosID app     https://${NG_DOMAIN}/id
  Amazoo shop    https://${SHOP_DOMAIN}
  Amazoo admin   https://${SHOP_DOMAIN}/admin         (admin@amazoo.local, finance@amazoo.local)

  NoosGuard demo password : ${NG_SEED_PASSWORD}   (owner@amazoo.local, approver@amazoo.local)
  NoosGuard staff password: in deploy/.env (NG_SEED_ADMIN_PASSWORD) — keep private
  Demo accounts on login  : ${NG_DEMO_MODE}  (set NG_DEMO_MODE=true for judging)
  Amazoo staff password   : ${AMAZOO_STAFF_PASSWORD}
  Amazoo super-admin      : superadmin@amazoo.local — password in deploy/.env (keep private)

HTTPS certificates are issued by Caddy on first request; DNS for both names must point to this server.
OUT
