#!/usr/bin/env bash
# Points the two public Workers (noosguard / amazoo on <account>.workers.dev) at
# the current Quick Tunnel URLs. Run after the stack starts, and again whenever
# the tunnel containers restart (their trycloudflare.com URLs change).
# Needs: `npx wrangler login` done once on this machine; deploy/.env with NG_EDGE_SECRET.
set -euo pipefail
cd "$(dirname "$0")/.."
WRANGLER=(npx -y wrangler@4.20.0)
DC=(docker compose -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env)
set -a; . ./.env; set +a

tunnel_url() {
  local url=""
  for _ in $(seq 1 60); do
    url=$("${DC[@]}" logs --no-log-prefix "$1" 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)
    [ -n "$url" ] && { echo "$url"; return; }
    sleep 2
  done
  echo "no tunnel URL from $1 (see: ${DC[*]} logs $1)" >&2; exit 1
}

deploy() { # worker-name tunnel-url [extra --var args]
  local name=$1 url=$2; shift 2
  echo "[edge] $name → $url"
  "${WRANGLER[@]}" deploy edge/worker.js --name "$name" --compatibility-date 2025-06-01 \
    --var "TUNNEL_URL:$url" "$@" >/dev/null
  printf '%s' "$NG_EDGE_SECRET" | "${WRANGLER[@]}" secret put EDGE_SECRET --name "$name" >/dev/null
}

GUARD_TUNNEL=$(tunnel_url tunnel-guard)
SHOP_TUNNEL=$(tunnel_url tunnel-shop)
first() { echo "${1%%.*}"; }   # worker name = first label of its hostname

if [ -n "${NG_HOST_SITE:-}" ] && [ -n "${NG_HOST_DASH:-}" ] && [ -n "${NG_HOST_ID:-}" ]; then
  # Split addresses: site / dash / id all front the same NoosGuard tunnel.
  HOSTVARS=(--var "SITE_HOST:$NG_HOST_SITE" --var "DASH_HOST:$NG_HOST_DASH" --var "ID_HOST:$NG_HOST_ID")
  [ -n "${NG_HOST_ADMIN:-}" ] && HOSTVARS+=(--var "ADMIN_HOST:$NG_HOST_ADMIN")
  for h in "$NG_HOST_SITE" "$NG_HOST_DASH" "$NG_HOST_ID" ${NG_HOST_ADMIN:-} ${NG_HOST_LEGACY:-}; do
    deploy "$(first "$h")" "$GUARD_TUNNEL" "${HOSTVARS[@]}"
  done
else
  deploy "$(first "$NG_DOMAIN")" "$GUARD_TUNNEL"
fi
deploy "$(first "$SHOP_DOMAIN")" "$SHOP_TUNNEL"
if [ -n "${MERCH_DOMAIN:-}" ]; then
  deploy "$(first "$MERCH_DOMAIN")" "$(tunnel_url tunnel-merch)"
  echo "[edge] merch https://${MERCH_DOMAIN}"
fi
echo "[edge] site https://${NG_HOST_SITE:-$NG_DOMAIN} · dash https://${NG_HOST_DASH:-$NG_DOMAIN}/admin · id https://${NG_HOST_ID:-$NG_DOMAIN}/id · admin https://${NG_HOST_ADMIN:-$NG_DOMAIN}/ops · shop https://${SHOP_DOMAIN}"
