#!/usr/bin/env bash
# Nightly logical backup of both databases (run on the server from deploy/).
#   crontab: 15 3 * * * cd ~/noosguard-stack/noosguard/deploy && ./backup.sh >> backup.log 2>&1
# Each dump is written to a .partial file and renamed only after pg_dump succeeds
# and the archive's table of contents can be read back, so a failed run never leaves
# a truncated file that looks like a good backup. Copy backups/ off this server too
# (see deploy/README.md): a backup on the same disk does not survive losing the VPS.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
for db in noosguard amazoo; do
  out="backups/${db}-${stamp}.dump"
  docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U noosguard -Fc "$db" > "${out}.partial"
  # pg_restore --list fails on a truncated or corrupt custom-format archive.
  docker compose -f docker-compose.prod.yml exec -T postgres pg_restore --list < "${out}.partial" > /dev/null
  mv "${out}.partial" "$out"
done
# Keep 14 days; drop leftovers of failed runs.
find backups -name '*.dump' -mtime +14 -delete
find backups -name '*.partial' -mtime +1 -delete
echo "[backup] ${stamp} ok"
