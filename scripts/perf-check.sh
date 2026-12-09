#!/bin/bash
# Measures the built game in a real browser, on a phone-sized screen with a slow CPU and on a desktop one, and fails when draws, triangles,
# CPU per frame, the longest task while loading or the first-screen JavaScript are worse than scripts/perf.json (20 %; CPU time 50 %, it is the noisiest).
# When the load average is above the number of cores, CPU and load times are not compared (a warning says so); draws, triangles and JavaScript still are.
#   scripts/perf-check.sh            check
#   scripts/perf-check.sh --update   measure again and store the numbers as the new baseline (after a change that is meant to move them)
# It needs the licensed public/models.pack (git-ignored: only the main checkout has it), so CI cannot run it; scripts/ship.sh preview does.
set -euo pipefail
cd "$(dirname "$0")/.."
MAIN=$(cd "$(git rev-parse --git-common-dir)/.." && pwd)
PACK=public/models.pack; [ -e "$PACK" ] || PACK="$MAIN/public/models.pack"
[ -e "$PACK" ] || { echo "Performance check skipped: models.pack is not on this computer."; exit 0; }
VITE_APP_ENV=staging npm run build >/dev/null
cp "$PACK" dist/models.pack
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
GUESTS=0,24
# Another checkout's dev server may hold the default port: PERF_PORT picks a free one.
P=--port=${PERF_PORT:-3195}
if [ "${1:-}" = --update ]; then
  node scripts/perf.mjs $P --cpu=4 --guests=$GUESTS --json="$OUT/phone.json" >/dev/null
  node scripts/perf.mjs $P --cpu=1 --guests=$GUESTS --json="$OUT/desktop.json" >/dev/null
  node -e '
    const fs = require("fs"), keep = (r) => ({ firstScreenJs: r.firstScreenJs, longest: r.load.longest, guests: Object.fromEntries(Object.entries(r.guests).map(([n, g]) => [n, { draws: g.draws, triangles: g.triangles, cpuP50: g.cpuP50 }])) });
    fs.writeFileSync("scripts/perf.json", JSON.stringify({ phone: keep(JSON.parse(fs.readFileSync(process.argv[1]))), desktop: keep(JSON.parse(fs.readFileSync(process.argv[2]))) }, null, 2) + "\n");
  ' "$OUT/phone.json" "$OUT/desktop.json"
  echo "Stored scripts/perf.json"; exit 0
fi
node scripts/perf.mjs $P --cpu=4 --guests=$GUESTS --check=scripts/perf.json >/dev/null
node scripts/perf.mjs $P --cpu=1 --guests=$GUESTS --check=scripts/perf.json >/dev/null
echo "Performance check passed."
