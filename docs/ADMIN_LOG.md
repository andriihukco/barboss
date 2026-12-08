# Admin Log
Format: YYYY-MM-DD HH:MM | [TYPE] | [SCOPE: SMALL|BIG] | Release: vX.Y.Z-unreleased | Summary | Files touched

2026-12-08 16:23 | [FEAT] | [SCOPE: SMALL] | Release: v1.0.1-unreleased | Claude workflow: one-task rules, release log, minigame and Telegram agents, .env hook | CLAUDE.md, AGENTS.md, .claude/, docs/releases/, CHANGELOG.md
2026-12-08 | [3D] | [SCOPE: BIG] | Release: v1.0.1-unreleased | Four interior fixes: cellar stairs hole, glass doors, back-wall layout, bar counter ends | src/game/layout.ts, src/game/stairs.test.ts, src/scene/backrooms.ts, src/scene/doors.ts, src/scene/swingdoor.ts, src/scene/Engine.ts, src/scene/InteriorWorld.ts, src/scene/room.ts, src/scene/bargate.ts, src/game/bar.test.ts
2026-12-08 | [GAME] | [SCOPE: BIG] | Release: v1.1.0-unreleased | Full bar menu (22 new drinks), visible preparation, redesigned glassware, interior-designer agent | src/game/content.ts, src/game/logic.ts, src/scene/prepare.ts, src/scene/glass.ts, src/scene/goods.ts, src/scene/Engine.ts, src/ui/Modals.tsx, server/migrations/049_full_bar.sql, server/halls.ts
