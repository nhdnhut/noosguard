#!/usr/bin/env bash
# Proves the newest backups can be restored: each dump is restored into a
# throwaway database, pg_restore must finish without errors, the number of
# tables must match the live database and every restored table must be
# readable (rows are counted), then the throwaway database is dropped. The result is recorded in
# NoosGuard (ops_backups, kind restore_check) and shown in /ops/status.
#   crontab: 45 3 * * * cd <repo>/deploy && ./restore-check.sh >> backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")"
DC=(docker compose -f docker-compose.prod.yml --env-file .env)
psqlc() { "${DC[@]}" exec -T postgres psql -U noosguard -v ON_ERROR_STOP=1 -tA "$@"; }
record() { psqlc -d noosguard -q -c "INSERT INTO ops_backups (kind, ok, detail) VALUES ('restore_check', $1, '$2'::jsonb)" >/dev/null || true; }
results=()
allok=true
for db in noosguard amazoo merch; do
  dump=$(ls -1t backups/${db}-*.dump 2>/dev/null | head -1 || true)
  [ -n "$dump" ] || continue
  tmp="restore_check_${db}"
  psqlc -d postgres -c "DROP DATABASE IF EXISTS ${tmp}" >/dev/null
  psqlc -d postgres -c "CREATE DATABASE ${tmp}" >/dev/null
  ok=true
  "${DC[@]}" exec -T postgres pg_restore -U noosguard --no-owner -d "$tmp" < "$dump" 2>/tmp/restore-err-$db || ok=false
  count_tables="SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"
  restored_tables=$(psqlc -d "$tmp" -c "$count_tables")
  live_tables=$(psqlc -d "$db" -c "$count_tables")
  rows=$(psqlc -d "$tmp" -c "SELECT COALESCE(SUM((xpath('/row/n/text()', query_to_xml(format('SELECT COUNT(*) AS n FROM %I', table_name), false, true, '')))[1]::text::bigint),0) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")
  [ "$restored_tables" = "$live_tables" ] || ok=false
  [ "$restored_tables" -gt 0 ] || ok=false
  psqlc -d postgres -c "DROP DATABASE ${tmp}" >/dev/null
  $ok || allok=false
  results+=("{\"db\":\"$db\",\"dump\":\"$(basename "$dump")\",\"tables\":$restored_tables,\"liveTables\":$live_tables,\"rows\":$rows,\"ok\":$ok}")
done
[ ${#results[@]} -gt 0 ] || { allok=false; results+=("{\"error\":\"no backups found\"}"); }
record "$allok" "{\"databases\":[$(IFS=,; echo "${results[*]}")]}"
echo "[restore-check] $(date -u +%FT%TZ) ok=$allok"
$allok
