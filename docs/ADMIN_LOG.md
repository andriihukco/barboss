# Admin Log
Format: YYYY-MM-DD HH:MM | [TYPE] | [SCOPE: SMALL|BIG] | Release: vX.Y.Z-unreleased | Summary | Files touched

2026-12-08 16:23 | [FEAT] | [SCOPE: SMALL] | Release: v1.0.1-unreleased | Claude workflow: one-task rules, release log, minigame and Telegram agents, .env hook | CLAUDE.md, AGENTS.md, .claude/, docs/releases/, CHANGELOG.md
2026-12-08 | [3D] | [SCOPE: BIG] | Release: v1.0.1-unreleased | Four interior fixes: cellar stairs hole, glass doors, back-wall layout, bar counter ends | src/game/layout.ts, src/game/stairs.test.ts, src/scene/backrooms.ts, src/scene/doors.ts, src/scene/swingdoor.ts, src/scene/Engine.ts, src/scene/InteriorWorld.ts, src/scene/room.ts, src/scene/bargate.ts, src/game/bar.test.ts
2026-12-08 | [3D] | [SCOPE: BIG] | Release: v1.0.1-unreleased | Two straight stairs (up warm, down dark with spiders) replace the shared spiral; fade between floors; hint says where a stair leads | src/game/flights.ts, interior.ts, layout.ts, floor-layout.ts, stairs.test.ts, src/scene/InteriorWorld.ts, stairdecor.ts, backrooms.ts, Engine.ts, Stage.ts, Sim.ts, remotes.ts, scripts/bundle-size.mjs
2026-12-08 | [FEAT] | [SCOPE: SMALL] | Release: v1.1.0 | Cut v1.1.0 for production | CHANGELOG.md, package.json
2026-12-08 | [GAME] | [SCOPE: BIG] | Release: v1.2.0-unreleased | Full bar menu (22 new drinks), visible preparation, redesigned glassware, interior-designer agent | src/game/content.ts, src/game/logic.ts, src/scene/prepare.ts, src/scene/glass.ts, src/scene/goods.ts, src/scene/Engine.ts, src/ui/Modals.tsx, server/migrations/049_full_bar.sql, server/halls.ts
2026-12-08 | [UI] | [SCOPE: BIG] | Release: v1.3.0 | One full-screen game shell, player seats, in-game voice controls, redesigned launcher and mode chooser | src/ui/{GameScreen,GameVoice,Seat,gameLink,Match,Games,TableGame,Party,Durak,Duel,Launcher}, games.css, party.css, launcher.css, src/App.tsx, src/net/voice.ts, src/scene/Engine.ts
2026-12-08 | [UI] | [SCOPE: BIG] | Release: v1.3.0 | Full-screen bar menu with sections and a fixed order bar | src/ui/DrinkMenu.tsx, drinkmenu.css, menuSections.ts, DrinkMenu.stories.tsx, Modals.tsx
2026-12-08 | [UI] | [SCOPE: SMALL] | Release: v1.3.0 | Machines open the launcher; shops keep the buy button fixed at the bottom on phones | src/App.tsx, src/ui/{Shop,Zoo,Modals}.tsx, lowpoly.css
2026-12-08 | [FIX] | [SCOPE: SMALL] | Release: v1.1.1-unreleased | Umami is not loaded on /admin | server/seo.ts, tests/analytics.test.ts
2026-12-08 | [GAME] | [SCOPE: BIG] | Release: v1.2.0-unreleased | Live order queue for a player behind the bar, pouring game for every drink, pay on delivery, wage capped at the price | server/halls.ts, server/app.ts, server/migrations/050_bar_tending.sql, src/game/barorders.ts, src/ui/Shift.tsx, src/ui/OrderTicket.tsx, src/App.tsx, src/net/hall.ts
2026-12-08 | [FEAT] | [SCOPE: SMALL] | Release: v1.2.0 | Cut v1.2.0 for production | CHANGELOG.md, package.json
2026-12-08 | [FEAT] | [SCOPE: SMALL] | Release: v1.3.0 | Cut v1.3.0 for production | CHANGELOG.md, package.json
2026-12-08 | [GAME] | [SCOPE: BIG] | Release: unreleased | Seven board games with settings and computer rival; launcher tiles show real boards | src/game/board/, src/ui/BoardPlay.tsx, src/ui/Preview.tsx, server/matches.ts, 051_board_games.sql
2026-12-08 | [HOTFIX] | [SCOPE: SMALL] | Release: v1.3.0 | Production build failed: stories imported a helper from .storybook, which the upload leaves out | src/ui/testing/inBar.tsx
2026-12-08 | [FEAT] | [SCOPE: SMALL] | Release: v1.4.0 | Cut v1.4.0 for production | CHANGELOG.md, package.json
2026-12-09 | [HOTFIX] | [SCOPE: SMALL] | Release: unreleased | A browser could claim the dice and board-game prizes without playing; only 'dishes' can be claimed now | server/social.ts, tests/trust.test.ts
2026-12-09 | [GAME] | [SCOPE: BIG] | Release: unreleased | Nine company games with host settings; one shared screen; launcher split into team and free-for-all shelves | src/game/company/, src/ui/Company.tsx, server/party.ts, 052_company_games.sql
2026-12-09 | [HOTFIX] | [SCOPE: SMALL] | Release: v1.4.1 | Cut v1.4.1 for production | CHANGELOG.md, package.json
2026-12-09 | [3D] | [SCOPE: SMALL] | Release: unreleased | Performance check passes again: stair spiders instanced (131 to 119 draws); draw baseline set to the new content | src/scene/stairdecor.ts, src/scene/InteriorWorld.ts, scripts/perf.json
2026-12-09 | [3D] | [SCOPE: SMALL] | Release: v1.4.2 | Cut v1.4.2 for production | CHANGELOG.md, package.json
2026-12-09 | [FEAT] | [SCOPE: SMALL] | Release: v1.6.0 | Cut v1.6.0 for production | CHANGELOG.md, package.json
2026-12-09 | [FEAT] | [SCOPE: BIG] | Release: unreleased | WC in the old staff spot, staff door moved past the lounge, open security room with cameras, lounge TV with admin-set YouTube links (migration 052) | src/game/layout.ts, src/scene/, src/ui/Cameras.tsx, src/ui/Telly.tsx, src/admin/TvAdmin.tsx, server/app.ts, server/migrations/052_bar_tv.sql
2026-12-09 | [FEAT] | [SCOPE: SMALL] | Release: v1.5.0 | Cut v1.5.0; shipped without a staging preview at the owner's request | CHANGELOG.md, package.json
2026-12-09 | [GAME] | [SCOPE: BIG] | Release: unreleased | Eight server-judged puzzles with settings, records and a capped prize | src/game/puzzle/, server/puzzles.ts, src/ui/PuzzlePlay.tsx, 053_puzzles.sql
2026-12-09 | [FIX] | [SCOPE: SMALL] | Release: unreleased | railway.toml (never read by uploads) replaced by .railway/railway.ts, applied with `railway config apply`; one replica kept | .railway/railway.ts, scripts/deploy.sh, scripts/ship.sh, DEPLOY.md
2026-12-09 | [FEAT] | [SCOPE: SMALL] | Release: v1.7.0 | Cut v1.7.0 for production | CHANGELOG.md, package.json
2026-12-09 | [FIX] | [SCOPE: SMALL] | Release: unreleased | perf check skips CPU and load-time comparisons when load average is above the core count | scripts/perf.mjs, scripts/perf-check.sh
2026-12-09 | [FIX] | [SCOPE: SMALL] | Release: v1.7.0 | CI size limit: the company table screen now loads when first opened; invitation card in its own file | src/App.tsx, src/ui/TableCall.tsx
2026-12-09 | [FIX] | [SCOPE: SMALL] | Release: v1.6.1 | Cut v1.6.1 for production | CHANGELOG.md, package.json
2026-12-09 | [GAME] | [SCOPE: BIG] | Release: unreleased | Smoking things upgrade three times, looks only; heater and vape designs seen by others | src/game/upgrades.ts, src/scene/skins.ts, src/ui/Upgrades.tsx, 053_gear_upgrades.sql
