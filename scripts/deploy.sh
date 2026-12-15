#!/bin/bash
# Uploads the game to Railway. Only the files listed here leave this computer.
# Usage: scripts/deploy.sh staging|production [arguments for "railway up"]; with --copy DIR it only prepares the files.
# The game is the Railway service "barboss". The linked service of a checkout may be another one (umami), so the service is always named here;
# set RAILWAY_SERVICE to deploy to a different one. Run it from a clean checkout of main that also holds public/models.pack and public/music.
set -euo pipefail
cd "$(dirname "$0")/.."
FILES=(index.html package.json package-lock.json tsconfig.json vite.config.ts public server src)
# check-env.mjs is the pre-deploy command in .railway/railway.ts, so it goes up too, in its folder.
pack() { cp -R "${FILES[@]}" "$1"; mkdir -p "$1/scripts"; cp scripts/check-env.mjs "$1/scripts/"; }
if [ "${1:-}" = --copy ]; then mkdir -p "$2"; pack "$2"; exit; fi
ENV=${1:-}; case "$ENV" in staging|production) shift;; *) echo "Usage: $0 staging|production [railway up args]" >&2; exit 1;; esac
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
pack "$DIR"
# Licensed assets are git-ignored and live only in the main checkout; a worktree or temporary checkout borrows them from there. A worktree may hold symlinks to them (a folder of them too): those go first, so the real files are copied rather than written through the links.
MAIN=$(cd "$(git rev-parse --git-common-dir)/.." && pwd)
if [ "$MAIN" != "$PWD" ]; then for a in models.pack music; do [ -e "$MAIN/public/$a" ] && { mkdir -p "$DIR/public"; find "$DIR/public/$a" -type l -delete 2>/dev/null || true; { cp -Rn "$MAIN/public/$a" "$DIR/public/" || true; }; }; done; fi
# "cp -n" also fails when the file is already there, so what counts is whether it is there now.
[ -s "$DIR/public/models.pack" ] || { echo "public/models.pack is missing: nothing was uploaded." >&2; exit 1; }
# The project is named explicitly: a temporary checkout has no Railway link, and the CLI would then create a NEW project.
npx -y @railway/cli@5.77.1 up "$DIR" --path-as-root --project "${RAILWAY_PROJECT:-1527d256-58c1-4e82-9047-ab102771224c}" --environment "$ENV" --service "${RAILWAY_SERVICE:-barboss}" "$@"
