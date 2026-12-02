#!/usr/bin/env bash
# Brings the whole stack back after a reboot, a crash or a lost network, without
# rebuilding anything: database first, then the apps one at a time (≈6 GB RAM),
# then Caddy, the tunnels, the E2E runner and the WordPress test shop. Finally
# checks every public address and points the Workers at the tunnels again when
# they answer with a tunnel error. Prints no secret.
#   cd ~/noosguard/deploy && ./recover.sh          # start what is down
#   ./recover.sh --restart                         # restart the apps even if they run
set -uo pipefail
cd "$(dirname "$0")"
# The same files the running edge was started with. Never add docker-compose.local.yml
# here: it swaps Caddy to Caddyfile.local (an https redirect) and every public
# address then answers 308 to itself.
C=(docker compose -p noosguard -f docker-compose.prod.yml -f docker-compose.edge.yml --env-file .env)
set -a; . ./.env; set +a
RESTART=${1:-}
ok() { printf '  \033[32mOK\033[0m   %s\n' "$*"; }
bad() { printf '  \033[31mLỖI\033[0m  %s\n' "$*"; FAILED=1; }
FAILED=0

wait_healthy() { # container seconds
  local s=""
  for _ in $(seq 1 $(($2 / 3))); do
    s=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$1" 2>/dev/null)
    [ "$s" = healthy ] || [ "$s" = running ] && { ok "$1 ($s)"; return 0; }
    sleep 3
  done
  bad "$1 ($s) — xem: ${C[*]} logs --tail 80 ${1#noosguard-}"; return 1
}

echo "1/5 Docker"
if ! docker info >/dev/null 2>&1; then
  sudo systemctl start docker && sleep 3
fi
docker info >/dev/null 2>&1 && ok "docker" || { bad "docker không chạy (sudo systemctl status docker)"; exit 1; }

echo "2/5 Cơ sở dữ liệu"
"${C[@]}" up -d postgres >/dev/null 2>&1
wait_healthy noosguard-postgres-1 90

echo "3/5 Ứng dụng (lần lượt từng cái)"
for s in noosguard amazoo merch; do
  if [ "$RESTART" = --restart ]; then "${C[@]}" restart "$s" >/dev/null 2>&1; else "${C[@]}" up -d "$s" >/dev/null 2>&1; fi
  wait_healthy "noosguard-$s-1" 240
done

echo "4/5 Caddy, tunnel, E2E runner, shop WordPress"
"${C[@]}" up -d caddy tunnel-guard tunnel-shop tunnel-merch e2e-runner >/dev/null 2>&1
for s in caddy tunnel-guard tunnel-shop tunnel-merch e2e-runner; do wait_healthy "noosguard-$s-1" 60; done
for s in noosguard-wptest-wp-db-1 noosguard-wptest-wp-test-1; do
  docker inspect "$s" >/dev/null 2>&1 && { docker start "$s" >/dev/null && ok "$s"; }
done

echo "5/5 Địa chỉ công khai"
check() { curl -s -o /dev/null -w '%{http_code}' --max-time 25 "$1" || echo 000; }
urls=("https://$NG_HOST_SITE/" "https://$NG_HOST_DASH/admin/login" "https://$NG_HOST_ADMIN/ops/login" "https://$NG_HOST_ID/" "https://$SHOP_DOMAIN/" "https://$MERCH_DOMAIN/")
bad_edge=0
for u in "${urls[@]}"; do c=$(check "$u"); [ "$c" = 200 ] || bad_edge=1; done
if [ $bad_edge = 1 ]; then
  echo "  Một số địa chỉ chưa trả 200 → trỏ lại Workers vào tunnel mới (cần wrangler đã đăng nhập)…"
  ./edge/deploy-workers.sh || bad "deploy-workers.sh lỗi — chạy 'npx wrangler login' rồi chạy lại ./edge/deploy-workers.sh"
  sleep 10
fi
for u in "${urls[@]}"; do
  c=$(check "$u")
  [ "$c" = 200 ] && ok "$u" || bad "$u → $c"
done

echo
if [ $FAILED = 0 ]; then echo "Tất cả đã chạy lại. Nên kiểm tra thêm: đăng nhập giám khảo (AGENTS.md) và một lượt E2E ở /ops/tests."; else echo "Còn lỗi ở trên. Xem docs/VAN-HANH-KHAN-CAP.md."; fi
exit $FAILED
