#!/usr/bin/env bash
# Runs ON the server, from the current release's deploy/ directory. Swaps the
# current release with the one kept by remote-deploy.sh (noosguard.prev /
# amazoo.prev), carries deploy/.env, backups/ and backup.log across, and rebuilds.
#   cd ~/noosguard-stack/noosguard/deploy && ./rollback.sh
# Database migrations are forward-only: rolling code back does not undo schema
# changes. If the release being rolled back added a migration, the older code may
# not run against the newer schema; restore the pre-deploy backup instead
# (deploy/README.md, sections 3 and 5).
set -euo pipefail
STACK="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$STACK"
for app in noosguard amazoo; do
  [ -d "$app.prev" ] || { echo "No previous release at $STACK/$app.prev — nothing to roll back to." >&2; exit 1; }
done

for app in noosguard amazoo; do
  mv "$app" "$app.rollback-tmp"
  mv "$app.prev" "$app"
  mv "$app.rollback-tmp" "$app.prev"
done
for item in .env backups backup.log; do
  if [ -e "noosguard.prev/deploy/$item" ]; then
    rm -rf "noosguard/deploy/$item"
    mv "noosguard.prev/deploy/$item" "noosguard/deploy/$item"
  fi
done

echo "[rollback] now running: $(cat noosguard/deploy/RELEASE 2>/dev/null || echo 'unknown release (deployed before RELEASE files existed)')"
cd noosguard/deploy
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
echo "[rollback] done. Running ./rollback.sh again returns to the newer release."
