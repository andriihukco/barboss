#!/bin/bash
# Uploads the game to Railway. Only the files listed here leave this computer.
# Usage: scripts/deploy.sh staging|production [arguments for "railway up"]; with --copy DIR it only prepares the files.
# The game is the Railway service "barboss". The linked service of a checkout may be another one (umami), so the service is always named here;
# set RAILWAY_SERVICE to deploy to a different one. Run it from a clean checkout of main that also holds public/models.pack and public/music.
set -euo pipefail
cd "$(dirname "$0")/.."
FILES=(index.html package.json package-lock.json tsconfig.json vite.config.ts public server src)
if [ "${1:-}" = --copy ]; then mkdir -p "$2"; cp -R "${FILES[@]}" "$2"; exit; fi
ENV=${1:-}; case "$ENV" in staging|production) shift;; *) echo "Usage: $0 staging|production [railway up args]" >&2; exit 1;; esac
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
cp -R "${FILES[@]}" "$DIR"
# Licensed assets are git-ignored and live only in the main checkout; a worktree or temporary checkout borrows them from there.
MAIN=$(cd "$(git rev-parse --git-common-dir)/.." && pwd)
if [ "$MAIN" != "$PWD" ]; then for a in models.pack music; do [ -e "$MAIN/public/$a" ] && { mkdir -p "$DIR/public"; cp -Rn "$MAIN/public/$a" "$DIR/public/"; }; done; fi
npx -y @railway/cli@5.77.1 up "$DIR" --path-as-root --environment "$ENV" --service "${RAILWAY_SERVICE:-barboss}" "$@"
