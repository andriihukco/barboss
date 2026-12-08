# Admin Log
Format: YYYY-MM-DD HH:MM | [TYPE] | [SCOPE: SMALL|BIG] | Release: vX.Y.Z-unreleased | Summary | Files touched

2026-12-08 16:23 | [FEAT] | [SCOPE: SMALL] | Release: v1.0.1-unreleased | Claude workflow: one-task rules, release log, minigame and Telegram agents, .env hook | CLAUDE.md, AGENTS.md, .claude/, docs/releases/, CHANGELOG.md
2026-12-08 | [3D] | [SCOPE: BIG] | Release: v1.0.1-unreleased | Four interior fixes: cellar stairs hole, glass doors, back-wall layout, bar counter ends | src/game/layout.ts, src/game/stairs.test.ts, src/scene/backrooms.ts, src/scene/doors.ts, src/scene/swingdoor.ts, src/scene/Engine.ts, src/scene/InteriorWorld.ts, src/scene/room.ts, src/scene/bargate.ts, src/game/bar.test.ts
2026-12-08 | [3D] | [SCOPE: BIG] | Release: v1.0.1-unreleased | Two straight stairs (up warm, down dark with spiders) replace the shared spiral; fade between floors; hint says where a stair leads | src/game/flights.ts, interior.ts, layout.ts, floor-layout.ts, stairs.test.ts, src/scene/InteriorWorld.ts, stairdecor.ts, backrooms.ts, Engine.ts, Stage.ts, Sim.ts, remotes.ts, scripts/bundle-size.mjs
2026-12-08 | [FEAT] | [SCOPE: SMALL] | Release: v1.1.0 | Cut v1.1.0 for production | CHANGELOG.md, package.json
2026-12-08 | [GAME] | [SCOPE: BIG] | Release: v1.2.0-unreleased | Full bar menu (22 new drinks), visible preparation, redesigned glassware, interior-designer agent | src/game/content.ts, src/game/logic.ts, src/scene/prepare.ts, src/scene/glass.ts, src/scene/goods.ts, src/scene/Engine.ts, src/ui/Modals.tsx, server/migrations/049_full_bar.sql, server/halls.ts
2026-12-08 | [FIX] | [SCOPE: SMALL] | Release: v1.1.1-unreleased | Umami is not loaded on /admin | server/seo.ts, tests/analytics.test.ts
2026-12-08 | [GAME] | [SCOPE: BIG] | Release: v1.2.0-unreleased | Live order queue for a player behind the bar, pouring game for every drink, pay on delivery, wage capped at the price | server/halls.ts, server/app.ts, server/migrations/050_bar_tending.sql, src/game/barorders.ts, src/ui/Shift.tsx, src/ui/OrderTicket.tsx, src/App.tsx, src/net/hall.ts
2026-12-08 | [FEAT] | [SCOPE: SMALL] | Release: v1.2.0 | Cut v1.2.0 for production | CHANGELOG.md, package.json
