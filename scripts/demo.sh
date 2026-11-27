#!/usr/bin/env bash
# One-command local demo without Docker: NoosGuard (console + API + SDKs) on
# :8787 and Amazoo (reference merchant) on :3000, both on embedded PostgreSQL.
#   AMAZOO_DIR=../amazoo npm run demo
set -euo pipefail
cd "$(dirname "$0")/.."
AMAZOO_DIR="${AMAZOO_DIR:-../amazoo}"

if [ ! -d "$AMAZOO_DIR" ]; then
  echo "Amazoo not found at $AMAZOO_DIR — git clone https://github.com/nhdnhut/amazoo.git $AMAZOO_DIR" >&2
  exit 1
fi

[ -d node_modules ] || npm install
echo "[demo] building NoosGuard console…"
npx vite build --logLevel warn

(
  cd "$AMAZOO_DIR"
  [ -d node_modules ] || npm install
  [ -f .env ] || cp .env.example .env
  [ -d .data/postgres ] || npm run db:setup
)

export NOOSGUARD_URL=http://localhost:8787
# Amazoo is the "real" shop: it uses the LIVE key, so its checkouts appear in
# Live mode. Synthetic traffic and the Sandbox Lab use the test key.
export NOOSGUARD_API_KEY=ngk_live_amazoo_local_development_only_key
export NOOSGUARD_WEBHOOK_SECRET=whsec_amazoo_local_development_only_secret
export NEXT_PUBLIC_NOOSGUARD_URL=http://localhost:8787
export NEXT_PUBLIC_NOOSGUARD_PK=ngp_live_amazoo_local_development

pids=()
cleanup() { kill "${pids[@]}" 2>/dev/null || true; }
trap cleanup EXIT INT TERM

NG_SERVE_SPA=true PORT=8787 npx tsx server/index.ts &
pids+=($!)
(cd "$AMAZOO_DIR" && npx next dev -p 3000) &
pids+=($!)

echo
echo "  NoosGuard console  http://localhost:8787/admin   (admin@noosguard.local / NoosGuard!2026-demo)"
echo "  Amazoo store       http://localhost:3000"
echo
wait
