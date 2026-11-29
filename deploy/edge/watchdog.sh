#!/usr/bin/env bash
# Keeps the public addresses working when Quick Tunnels change.
# Every few minutes (cron): if a tunnel container's trycloudflare URL differs
# from the one the Workers were last pointed at, or a public address answers
# with a Cloudflare tunnel error (530/1033/502), redeploy the Workers once
# (at most every 5 minutes). Every action is recorded in NoosGuard
# (ops_alerts, source "watchdog") and shown in /ops/status. A wrangler login
# that expired is reported, not retried in a loop.
#   crontab: */3 * * * * cd <repo>/deploy && ./edge/watchdog.sh >> edge/watchdog.log 2>&1
set -uo pipefail
cd "$(dirname "$0")/.."
DC=(docker compose -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env)
set -a; . ./.env; set +a
STATE=edge/.tunnels
LAST=edge/.last-redeploy
now=$(date +%s)
log() { echo "[watchdog] $(date -u +%FT%TZ) $*"; }
alert() { # state target text
  local json
  json=$(printf '{"text":"%s"}' "$(echo "$3" | tr -d '"\\' | head -c 400)")
  "${DC[@]}" exec -T postgres psql -U noosguard -d noosguard -q -v ON_ERROR_STOP=1 \
    -c "INSERT INTO ops_alerts (source, target, state, detail) VALUES ('watchdog', '$2', '$1', '$json'::jsonb)" >/dev/null 2>&1 || true
}

tunnels() {
  for t in tunnel-guard tunnel-shop tunnel-merch; do
    "${DC[@]}" ps --status running --services 2>/dev/null | grep -qx "$t" || continue
    echo "$t=$("${DC[@]}" logs --no-log-prefix "$t" 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)"
  done
}
# Command substitution strips the trailing newline on both sides, so they compare equal.
current=$(tunnels)

reason=""
if [ ! -f "$STATE" ] || [ "$(cat "$STATE")" != "$current" ]; then
  reason="tunnel address changed"
fi
for h in ${NG_HOST_SITE:-} ${NG_HOST_DASH:-} ${SHOP_DOMAIN:-} ${MERCH_DOMAIN:-}; do
  code=$(curl -s -o /tmp/wd-body -w '%{http_code}' --max-time 20 "https://$h/" || echo 000)
  if [ "$code" = 530 ] || [ "$code" = 502 ] || grep -q 'error code: 1033' /tmp/wd-body 2>/dev/null; then
    reason="${reason:+$reason; }$h answered $code"
  fi
done

# Close a watchdog alert that is still open once the edge is healthy again.
resolve_open() {
  for target in edge "wrangler login"; do
    last=$("${DC[@]}" exec -T postgres psql -U noosguard -d noosguard -tA \
      -c "SELECT state FROM ops_alerts WHERE source='watchdog' AND target='$target' AND state IN ('down','recovered') ORDER BY created_at DESC LIMIT 1" 2>/dev/null)
    if [ "$last" = down ]; then alert recovered "$target" "Edge healthy again"; fi
  done
  return 0
}

if [ -z "$reason" ]; then
  resolve_open
  exit 0
fi
if [ -f "$LAST" ] && [ $((now - $(cat "$LAST"))) -lt 300 ]; then
  log "needs redeploy ($reason) but redeployed less than 5 min ago; waiting"
  exit 0
fi
echo "$now" > "$LAST"
log "redeploying Workers: $reason"
if out=$(./edge/deploy-workers.sh 2>&1); then
  printf '%s' "$current" > "$STATE"
  log "redeployed"
  alert info "edge" "Workers redeployed: $reason"
  resolve_open
else
  if echo "$out" | grep -qiE 'not logged in|authentication|login|oauth|token'; then
    log "wrangler login expired"
    alert down "wrangler login" "Workers could not be redeployed: the wrangler login on this machine expired. Run: npx wrangler login"
  else
    log "redeploy failed: $(echo "$out" | tail -3 | tr '\n' ' ')"
    alert down "edge" "Workers redeploy failed: $(echo "$out" | tail -2 | tr '\n' ' ')"
  fi
  exit 1
fi
