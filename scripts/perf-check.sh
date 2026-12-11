#!/bin/bash
# Measures the built game in a real browser, on a phone-sized screen with a slow CPU and on a desktop one, and fails when draws, triangles,
# CPU per frame, the longest task while loading or the first-screen JavaScript are worse than scripts/perf.json (20 %; CPU time 50 %, it is the noisiest).
# Also measures the city-ride scenario (3×3 Kyiv tiles, 390×844 phone viewport, CPU ×4) and enforces a p50 < 33 ms hard gate.
# When the load average is above the number of cores, CPU and load times are not compared (a warning says so); draws, triangles and JavaScript still are.
#   scripts/perf-check.sh            check
#   scripts/perf-check.sh --update   measure again and store the numbers as the new baseline (after a change that is meant to move them)
# It needs the licensed public/models.pack (git-ignored: only the main checkout has it), so CI cannot run it; scripts/ship.sh preview does.
set -euo pipefail
cd "$(dirname "$0")/.."
MAIN=$(cd "$(git rev-parse --git-common-dir)/.." && pwd)
PACK=public/models.pack; [ -e "$PACK" ] || PACK="$MAIN/public/models.pack"
[ -e "$PACK" ] || { echo "Performance check skipped: models.pack is not on this computer."; exit 0; }
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
GUESTS=0,24
# Another checkout's dev server may hold the default port: PERF_PORT picks a free one.
P=--port=${PERF_PORT:-3195}
# City check uses a different port so both builds can be measured in sequence.
PC=--port=${PERF_CITY_PORT:-$((${PERF_PORT:-3195} + 1))}

if [ "${1:-}" = --update ]; then
  # ---- Bar baseline --------------------------------------------------------
  VITE_APP_ENV=staging npm run build >/dev/null
  cp "$PACK" dist/models.pack
  node scripts/perf.mjs $P --cpu=4 --guests=$GUESTS --json="$OUT/phone.json" >/dev/null
  node scripts/perf.mjs $P --cpu=1 --guests=$GUESTS --json="$OUT/desktop.json" >/dev/null

  # ---- City baseline -------------------------------------------------------
  VITE_CITY_ON=1 VITE_APP_ENV=staging npm run build >/dev/null
  cp "$PACK" dist/models.pack
  node scripts/perf.mjs $PC --scenario=city --cpu=4 --json="$OUT/city-phone.json" >/dev/null
  node scripts/perf.mjs $PC --scenario=city --cpu=1 --json="$OUT/city-desktop.json" >/dev/null

  node -e '
    const fs = require("fs");
    const keepBar  = (r) => ({ firstScreenJs: r.firstScreenJs, longest: r.load.longest, guests: Object.fromEntries(Object.entries(r.guests).map(([n, g]) => [n, { draws: g.draws, triangles: g.triangles, cpuP50: g.cpuP50 }])) });
    const keepCity = (r) => ({ draws: r.city.draws, triangles: r.city.triangles, cpuP50: r.city.cpuP50, cpuP95: r.city.cpuP95, buffers: r.city.buffers });
    const phone   = JSON.parse(fs.readFileSync(process.argv[1]));
    const desktop = JSON.parse(fs.readFileSync(process.argv[2]));
    const cp      = JSON.parse(fs.readFileSync(process.argv[3]));
    const cd      = JSON.parse(fs.readFileSync(process.argv[4]));
    fs.writeFileSync("scripts/perf.json", JSON.stringify({
      phone:   keepBar(phone),
      desktop: keepBar(desktop),
      city: { phone: keepCity(cp), desktop: keepCity(cd) }
    }, null, 2) + "\n");
  ' "$OUT/phone.json" "$OUT/desktop.json" "$OUT/city-phone.json" "$OUT/city-desktop.json"
  echo "Stored scripts/perf.json"; exit 0
fi

# ---- Bar check ---------------------------------------------------------------
VITE_APP_ENV=staging npm run build >/dev/null
cp "$PACK" dist/models.pack
node scripts/perf.mjs $P --cpu=4 --guests=$GUESTS --check=scripts/perf.json >/dev/null
node scripts/perf.mjs $P --cpu=1 --guests=$GUESTS --check=scripts/perf.json >/dev/null
echo "Bar performance check passed."

# ---- City check --------------------------------------------------------------
VITE_CITY_ON=1 VITE_APP_ENV=staging npm run build >/dev/null
cp "$PACK" dist/models.pack
node scripts/perf.mjs $PC --scenario=city --cpu=4 --check=scripts/perf.json >/dev/null
node scripts/perf.mjs $PC --scenario=city --cpu=1 --check=scripts/perf.json >/dev/null
echo "City performance check passed."
