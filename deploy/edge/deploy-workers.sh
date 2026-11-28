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

deploy() { # worker-name tunnel-url
  echo "[edge] $1 → $2"
  "${WRANGLER[@]}" deploy edge/worker.js --name "$1" --compatibility-date 2025-06-01 \
    --var "TUNNEL_URL:$2" --keep-vars >/dev/null
  printf '%s' "$NG_EDGE_SECRET" | "${WRANGLER[@]}" secret put EDGE_SECRET --name "$1" >/dev/null
}

deploy "${NG_WORKER_GUARD:-noosguard}" "$(tunnel_url tunnel-guard)"
deploy "${NG_WORKER_SHOP:-amazoo}" "$(tunnel_url tunnel-shop)"
echo "[edge] https://${NG_DOMAIN}  ·  https://${SHOP_DOMAIN}"
