#!/usr/bin/env bash
# Runs on YOUR machine. Ships the committed code of both repos to the server
# over SSH and runs bootstrap.sh there. The server needs Docker; it does not
# need GitHub access.
#   NG_DOMAIN=guard.example.com SHOP_DOMAIN=shop.example.com ACME_EMAIL=you@x \
#     deploy/remote-deploy.sh user@server [--demo-data]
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

echo "[deploy] shipping NoosGuard ($(git -C "$HERE" rev-parse --short HEAD)) and Amazoo ($(git -C "$AMAZOO_LOCAL" rev-parse --short HEAD))…"
ssh "$HOST" "mkdir -p $REMOTE_DIR/noosguard $REMOTE_DIR/amazoo"
git -C "$HERE" archive --format=tar HEAD | ssh "$HOST" "tar -xf - -C $REMOTE_DIR/noosguard"
git -C "$AMAZOO_LOCAL" archive --format=tar HEAD | ssh "$HOST" "tar -xf - -C $REMOTE_DIR/amazoo"

ssh -t "$HOST" "cd $REMOTE_DIR/noosguard/deploy && chmod +x bootstrap.sh && \
  NG_DOMAIN='${NG_DOMAIN:-}' SHOP_DOMAIN='${SHOP_DOMAIN:-}' ACME_EMAIL='${ACME_EMAIL:-}' NG_DEMO_MODE='${NG_DEMO_MODE:-false}' AMAZOO_DIR=../../amazoo ./bootstrap.sh $*"
