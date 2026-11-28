#!/usr/bin/env bash
# Hyper Notepad backup
# Usage: backup.sh [DATA_DIR] [DEST_DIR]
# Creates a timestamped tar.gz of the SQLite database and uploads, keeps 14 copies.
set -euo pipefail

DATA_DIR="${1:-./data}"
DEST_DIR="${2:-./backups}"
KEEP="${KEEP:-14}"

if [ ! -d "$DATA_DIR" ]; then
  echo "Data directory not found: $DATA_DIR" >&2
  exit 1
fi

mkdir -p "$DEST_DIR"
STAMP="$(date +%Y-%m-%d_%H%M%S)"
ARCHIVE="$DEST_DIR/hyper-notepad-$STAMP.tar.gz"

# sqlite3 .dump is safer than copying a live database, but the CLI may not be
# installed. Fall back to a plain copy if it is not available.
if command -v sqlite3 >/dev/null 2>&1 && [ -f "$DATA_DIR/notes.db" ]; then
  TMP="$(mktemp)"
  sqlite3 "$DATA_DIR/notes.db" ".dump" > "$TMP"
  tar -czf "$ARCHIVE" -C "$DATA_DIR" uploads .session-secret -C "$(dirname "$TMP")" "$(basename "$TMP")"
  rm -f "$TMP"
else
  tar -czf "$ARCHIVE" -C "$DATA_DIR" .
fi

echo "Wrote $ARCHIVE"
ls -1t "$DEST_DIR"/hyper-notepad-*.tar.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm --
echo "Kept the $KEEP most recent backups in $DEST_DIR"
