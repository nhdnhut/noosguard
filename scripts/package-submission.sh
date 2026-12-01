#!/usr/bin/env bash
# Builds the source .zip for submission from COMMITTED files only (git archive):
# no .env, node_modules, databases, backups or build output can slip in.
#   scripts/package-submission.sh [out.zip]
set -euo pipefail
OUT="${1:-$HOME/Downloads/NoosGuard-source.zip}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AMAZOO="${AMAZOO_DIR:-$ROOT/../amazoo}"
STORE="${STORE_DIR:-$ROOT/../noosforge-store}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git -C "$ROOT" archive --format=tar --prefix=noosguard/ HEAD | tar -x -C "$TMP"
git -C "$AMAZOO" archive --format=tar --prefix=amazoo/ HEAD | tar -x -C "$TMP"
git -C "$STORE" archive --format=tar --prefix=noosforge-store/ HEAD | tar -x -C "$TMP"
cp "$ROOT/README.md" "$TMP/README.md"
cp "$ROOT/README.en.md" "$TMP/README.en.md"
# Development-only folders that are not part of the product.
rm -rf "$TMP"/noosguard/.claude "$TMP"/noosguard/.gemini "$TMP"/noosguard/.impeccable
rm -f "$OUT"
(cd "$TMP" && zip -qr -9 "$OUT" .)
echo "$OUT $(du -h "$OUT" | cut -f1)"
