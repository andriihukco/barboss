#!/bin/bash
# Uploads the game to Railway. Only the files listed here leave this computer.
# Usage: scripts/deploy.sh staging|production [arguments for "railway up"]; with --copy DIR it only prepares the files.
set -euo pipefail
cd "$(dirname "$0")/.."
FILES=(index.html package.json package-lock.json tsconfig.json vite.config.ts public server src)
if [ "${1:-}" = --copy ]; then mkdir -p "$2"; cp -R "${FILES[@]}" "$2"; exit; fi
ENV=${1:-}; case "$ENV" in staging|production) shift;; *) echo "Usage: $0 staging|production [railway up args]" >&2; exit 1;; esac
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
cp -R "${FILES[@]}" "$DIR"
npx -y @railway/cli@5.77.1 up "$DIR" --path-as-root --environment "$ENV" "$@"
