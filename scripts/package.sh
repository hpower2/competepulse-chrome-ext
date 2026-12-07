#!/usr/bin/env bash
set -euo pipefail

log() {
  printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"
}

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_ZIP="${1:-$HOME/Downloads/competepulse-chrome-ext-v1.0.0.zip}"

log "Packaging CompetePulse Chrome Extension from $ROOT_DIR"
mkdir -p "$(dirname "$OUT_ZIP")"
rm -f "$OUT_ZIP"

cd "$ROOT_DIR"
zip -r "$OUT_ZIP" \
  manifest.json \
  background.js \
  content.js \
  popup.html \
  popup.css \
  popup.js \
  lib/ \
  icons/ \
  -x "*.DS_Store"

SIZE_BYTES="$(wc -c < "$OUT_ZIP" | tr -d ' ')"
log "Created $OUT_ZIP (${SIZE_BYTES} bytes)"
log "Archive contents:"
unzip -l "$OUT_ZIP"
