#!/usr/bin/env bash
# Runs on YOUR machine. Ships the committed code of both repos to the server
# over SSH and runs bootstrap.sh there. The server needs Docker; it does not
# need GitHub access.
#   NG_DOMAIN=guard.example.com SHOP_DOMAIN=shop.example.com ACME_EMAIL=you@x \
#     deploy/remote-deploy.sh user@server [--demo-data]
#
# Each deploy unpacks into a fresh directory, so files deleted from the repo do
# not linger on the server. The previous release is kept as noosguard.prev /
# amazoo.prev for deploy/rollback.sh. Server-only state (deploy/.env, backups/,
# backup.log) is carried into the new release.
set -euo pipefail
HOST="${1:?usage: remote-deploy.sh user@host [--demo-data]}"; shift || true
HERE="$(cd "$(dirname "$0")/.." && pwd)"
AMAZOO_LOCAL="${AMAZOO_LOCAL:-$HERE/../amazoo}"
REMOTE_DIR="${REMOTE_DIR:-noosguard-stack}"

for repo in "$HERE" "$AMAZOO_LOCAL"; do
  if [ -n "$(git -C "$repo" status --porcelain --untracked-files=no)" ]; then
    echo "warning: $repo has uncommitted changes — only committed code (HEAD) is deployed." >&2
  fi
done

ssh -o BatchMode=yes "$HOST" true || { echo "Cannot SSH to $HOST without a password prompt (use an SSH key)." >&2; exit 1; }
ssh "$HOST" "command -v docker >/dev/null" || { echo "Docker is not installed on $HOST. Install it first: https://docs.docker.com/engine/install/" >&2; exit 1; }

NG_REV="$(git -C "$HERE" rev-parse --short HEAD)"
AZ_REV="$(git -C "$AMAZOO_LOCAL" rev-parse --short HEAD)"
echo "[deploy] shipping NoosGuard (${NG_REV}) and Amazoo (${AZ_REV})…"
ssh "$HOST" "rm -rf $REMOTE_DIR/.incoming && mkdir -p $REMOTE_DIR/.incoming/noosguard $REMOTE_DIR/.incoming/amazoo"
git -C "$HERE" archive --format=tar HEAD | ssh "$HOST" "tar -xf - -C $REMOTE_DIR/.incoming/noosguard"
git -C "$AMAZOO_LOCAL" archive --format=tar HEAD | ssh "$HOST" "tar -xf - -C $REMOTE_DIR/.incoming/amazoo"

# Swap releases: current -> .prev, incoming -> current; carry server-only state.
ssh "$HOST" "set -e; cd $REMOTE_DIR
  for app in noosguard amazoo; do
    rm -rf \"\$app.prev\"
    if [ -d \"\$app\" ]; then mv \"\$app\" \"\$app.prev\"; fi
    mv \".incoming/\$app\" \"\$app\"
  done
  rmdir .incoming
  for item in .env backups backup.log; do
    if [ -e \"noosguard.prev/deploy/\$item\" ]; then mv \"noosguard.prev/deploy/\$item\" \"noosguard/deploy/\$item\"; fi
  done
  printf 'noosguard=%s amazoo=%s deployed=%s\n' '${NG_REV}' '${AZ_REV}' \"\$(date -u +%Y-%m-%dT%H:%M:%SZ)\" > noosguard/deploy/RELEASE"

ssh -t "$HOST" "cd $REMOTE_DIR/noosguard/deploy && chmod +x bootstrap.sh backup.sh rollback.sh && \
  NG_DOMAIN='${NG_DOMAIN:-}' SHOP_DOMAIN='${SHOP_DOMAIN:-}' ACME_EMAIL='${ACME_EMAIL:-}' NG_DEMO_MODE='${NG_DEMO_MODE:-false}' AMAZOO_DIR=../../amazoo ./bootstrap.sh $*"
