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
# The READMEs also sit at the bundle root, one level above noosguard/: point their
# relative links (images, docs, logo) into noosguard/ and say what the three folders are.
bundle_readme() { # src dst note
  sed -E -e 's#\]\((docs|public|scripts|deploy)/#](noosguard/\1/#g' \
         -e 's#(src|srcset|href)="(docs|public)/#\1="noosguard/\2/#g' "$1" |
    awk -v note="$3" '{print} !done && /^---$/ {print ""; print note; done=1}' > "$2"
}
bundle_readme "$ROOT/README.md" "$TMP/README.md" \
  '> 📦 **Thư mục nộp bài gồm ba repo:** [`noosguard/`](noosguard) (nền tảng) · [`amazoo/`](amazoo) (sàn mẫu, Stripe) · [`noosforge-store/`](noosforge-store) (shop mẫu, PayPal). README này giống `noosguard/README.md`.'
bundle_readme "$ROOT/README.en.md" "$TMP/README.en.md" \
  '> 📦 **This bundle holds three repositories:** [`noosguard/`](noosguard) (the platform) · [`amazoo/`](amazoo) (demo marketplace, Stripe) · [`noosforge-store/`](noosforge-store) (demo shop, PayPal). This README matches `noosguard/README.en.md`.'
# Development-only folders that are not part of the product.
rm -rf "$TMP"/noosguard/.claude "$TMP"/noosguard/.gemini "$TMP"/noosguard/.impeccable
rm -f "$OUT"
(cd "$TMP" && zip -qr -9 "$OUT" .)
echo "$OUT $(du -h "$OUT" | cut -f1)"
