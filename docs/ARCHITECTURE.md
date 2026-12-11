# Architecture

```
Browser (React HUD + Three.js)  <--HTTP /api/* + WebSocket-->  Node server  <--pg-->  Postgres
```

## Layers and what they may import

| Folder | Role | May import |
|---|---|---|
| `src/game/` | Rules and data, no rendering. Prices, rewards, needs, board games, physics | `src/game`, `src/models` (types) |
| `src/models/` | People: `Person` (one merged skinned mesh), `Animator`, `reach` (arm IK), `look` (appearance schema) | `three`, `src/game` |
| `src/scene/` | Three.js world: `Engine` (loop, input), `Stage` (camera, light), `Sim` (one person), `Crowd` (computer guests), rooms, street | `src/game`, `src/models` |
| `src/net/` | Client networking and stores | `src/game` |
| `src/ui/` | React HUD, menus, mini-games. Each component has stories | everything above |
| `src/App.tsx` | Wires scene, net and UI | all |
| `server/` | `app.ts` (API), `halls.ts` (who hears whom, in memory), `matches.ts` (board games), `bot.ts`, `db.ts`, `migrations/` | `src/game`, `src/models` (shared rules) |

Rule of thumb: dependencies point **down** this table. `src/game` never imports `three`, React or the DOM, so the server and the tests can use it.

## Trust boundary

The browser is never trusted. It sends intentions (`buy 'kvas'`, `shot {dx, dy, power}`), and the server answers:

- Money, stock, clothes, nicknames, aura and game results are decided in **SQL functions** (`server/migrations/`) and `server/halls.ts`.
- `src/game` holds the same numbers for display and prediction; the SQL is the authority.
- Migrations run at server start. Never edit an applied one; add the next number (the last is `021`).

## Realtime

- One WebSocket per player. The server keeps halls in memory (so **one replica only**) and relays movement, chat, game moves and voice signalling inside a hall.
- Pool and hockey share deterministic code between client and server, so only inputs travel.

## Testing

| What | Where | How |
|---|---|---|
| Rules, server, load | `tests/*.test.ts`, `src/**/*.test.ts` | `npm run test:ci` (one file at a time) |
| Types and lint | | `npm run lint` |
| UI states | `src/ui/*.stories.tsx` | `npm run storybook`, `npm run check:stories` |

## Conventions

- New or changed `src/ui/` component needs a story with Default, Hover, Active, Loading and Error (or `// no Loading: <reason>`). Legacy components are in `.storybook/legacy.json`.
- Colours, spacing, glass and layers come from `src/ui/tokens.ts`.
- Branches: `feat/*`, `fix/*`, `art/*`, `docs/*` from `staging`, PR back with green CI; `main` only by PR from `staging`.

## OSM tile pipeline

City-ride uses pre-built binary tiles from OpenStreetMap data (ODbL licence).

**To refresh the Kyiv tiles:**

1. Download the latest Ukraine extract from Geofabrik:
   `curl -O https://download.geofabrik.de/europe/ukraine-latest.osm.pbf`
2. Cut the central-Kyiv bbox with complete ways:
   `osmium extract -b 30.48,50.42,30.57,50.48 --strategy=complete_ways ukraine-latest.osm.pbf -o kyiv.osm.pbf`
3. Build the tiles (writes to `server/osm-prebuilt/`):
   `npx tsx scripts/build-osm-tiles.mjs kyiv.osm.pbf --city Київ`
4. Restart the server; it will serve tiles from `server/osm-prebuilt/____/` without any Overpass requests.

**Attribution required** wherever the city-ride scene is visible:
"© OpenStreetMap contributors" (ODbL — https://www.openstreetmap.org/copyright).

The server (`server/osm.ts`) checks for a prebuilt city directory first.  If the
directory exists, missing tiles return `null` (empty ground cell) and Overpass is
never called for that city.  Overpass is used only for cities without a prebuilt
directory.

## Known debt

See [ROADMAP.md](../ROADMAP.md). The main architectural item still open is finishing the split of `src/scene/Engine.ts` (about 750 lines; input, avoidance, ad watching and remote players are already separate files; death, pets, bikes and the click menu still share too much state to move cleanly).
