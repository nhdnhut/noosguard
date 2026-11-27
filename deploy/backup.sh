#!/usr/bin/env bash
# Nightly logical backup of both databases (run on the server from deploy/).
#   crontab: 15 3 * * * cd ~/noosguard-stack/noosguard/deploy && ./backup.sh >> backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
for db in noosguard amazoo; do
  docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U noosguard -Fc "$db" > "backups/${db}-${stamp}.dump"
done
# Keep 14 days.
find backups -name '*.dump' -mtime +14 -delete
echo "[backup] ${stamp} ok"
