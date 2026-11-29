#!/usr/bin/env bash
# Nightly logical backup of every database (run on the server from deploy/).
#   crontab: 15 3 * * * cd <repo>/deploy && ./backup.sh >> backup.log 2>&1
# Each dump is written to a .partial file and renamed only after pg_dump succeeds
# and the archive's table of contents can be read back, so a failed run never leaves
# a truncated file that looks like a good backup. The result (ok or failed) is
# recorded in NoosGuard (ops_backups) and shown in /ops/status.
# Off-machine copy: set BACKUP_REMOTE (an rclone remote:path or user@host:dir for scp)
# in .env. A backup on the same disk does not survive losing the machine.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
DC=(docker compose -f docker-compose.prod.yml --env-file .env)
BACKUP_REMOTE=$(grep -E '^BACKUP_REMOTE=' .env 2>/dev/null | cut -d= -f2- || true)
mkdir -p backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
record() { # kind ok json
  "${DC[@]}" exec -T postgres psql -U noosguard -d noosguard -v ON_ERROR_STOP=1 -q \
    -c "INSERT INTO ops_backups (kind, ok, detail) VALUES ('$1', $2, '$3'::jsonb)" >/dev/null || true
}
current=""
trap 'record backup false "{\"stamp\":\"'"$stamp"'\",\"failed\":\"'"$current"'\"}"; echo "[backup] ${stamp} FAILED at ${current}" >&2' ERR
files=()
for db in noosguard amazoo merch; do
  current=$db
  "${DC[@]}" exec -T postgres psql -U noosguard -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 || continue
  out="backups/${db}-${stamp}.dump"
  "${DC[@]}" exec -T postgres pg_dump -U noosguard -Fc "$db" > "${out}.partial"
  # pg_restore --list fails on a truncated or corrupt custom-format archive.
  "${DC[@]}" exec -T postgres pg_restore --list < "${out}.partial" > /dev/null
  mv "${out}.partial" "$out"
  files+=("{\"db\":\"$db\",\"bytes\":$(stat -c %s "$out")}")
done
current=""
trap - ERR
record backup true "{\"stamp\":\"$stamp\",\"files\":[$(IFS=,; echo "${files[*]}")]}"
# Keep 14 days; drop leftovers of failed runs.
find backups -name '*.dump' -mtime +14 -delete
find backups -name '*.partial' -mtime +1 -delete
if [ -n "$BACKUP_REMOTE" ]; then
  if command -v rclone >/dev/null && [[ "$BACKUP_REMOTE" == *:* && "$BACKUP_REMOTE" != *@* ]]; then
    ok=true; rclone copy backups "$BACKUP_REMOTE" --include "*-${stamp}.dump" || ok=false
  else
    ok=true; scp -q -o BatchMode=yes backups/*-"${stamp}".dump "$BACKUP_REMOTE" || ok=false
  fi
  record offsite "$ok" "{\"stamp\":\"$stamp\",\"remote\":\"configured\"}"
fi
echo "[backup] ${stamp} ok"
