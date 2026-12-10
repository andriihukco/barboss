# Next release

One line per finished task, under its type. `/cut-release` moves these into CHANGELOG.md.

## [FEAT]

## [FIX]

## [GAME]
- Рейд у Задзеркаллі (вимкнено, RAID_ON=1): арена 9×9 кімнат, стрілянина, монстри, лут, аптечки, бомби, шторм, вихід за 80 ₴ (R1–R3 з 9; HUD, команди і PvP далі).
- Рейд: ящики, дробовик, панель HUD зі звуками, команди до 4 людей із запрошеннями й чергою (старт за 45 с або з чотирма командами); усе під RAID_ON=1 (R4–R6).
- Рейд: стрілянина між командами (дружньої шкоди немає), купа з речами на місці смерті, боти доповнюють рейд до трьох команд, картка смерті називає вбивцю (R7).
- Рейд: верстат за уламки (пістолет, броня, перезарядка по 3 рівні), уламки зберігаються після виходу, три досягнення (R8).
- [3D] Службовий коридор: луг із травою, квітами й метеликами біля сходів угору, печера з камінням і павуками, що бігають, біля сходів у підвал. Кнопка «Рейд» з'являється лише біля сходів у підвал (під час пошуку лишається видимою).
- [3D] Сходи вгору й у підвал тепер гвинтові: прямий марш крізь стіну й виток навколо шахти (близько десяти секунд ходу), камера летить за героєм. Вхід у підвал освітлений лампою, підсвіченою перемичкою й доріжкою світла.
- [3D] Зал зі сходами за коридором: широкий вхід, сходи вгору (тепле дерево, з лівого боку) і вниз (холодний камінь, у круглу яму, з правого) стоять навпроти одне одного. На стінах рухомі портрети в золотих рамах: люди кліпають, дивляться за героєм і виходять із картини.
- [GAME] Зал слави на стінах зали зі сходами: вісім гравців з найбільшою аурою за весь час, з їхніми героями, місцем, ніком і аурою в рамі. Біля портрета є кнопка «Профіль».
- [UI] Поверхи називаються Haven (вгору) і Hell (вниз). Синього кола перед сходами більше немає: на сходи заходять просто ногами й ходять по них вільно, вихід з будь-якої сходинки без катсцени.
- [GAME] Сходи проходить сам гравець: вперед іде вгору або вниз гвинтом, назад іде в зворотний бік, відступ з першої сходинки виходить назад. Без катсцени й меню. Запальничка в руці героя з піднятою рукою.
- [GAME] Світло в підвалі дає лише куплена запальничка (бензинова, кліпер або звичайна): у руці модель із кришкою й полум'ям. Без неї підказка каже, що потрібна запальничка; сірники підвал не освітлюють.
- [3D] Портрети в залі слави — справжні герої гравців у повному вбранні (капелюхи, волосся, окуляри, одяг), а не малюнки. Кімнати біля входу в Haven і Hell тепер з оточенням: у Haven трава, квіти, метелики й промені, у Hell каміння, тріщини, павуки й холодне світло.
- Пивний насос ламається, пива немає, доки команда до 4 гравців не віднесе три деталі з підвалу вантажним ліфтом за 3 хвилини; нагорода 120 ₴, досягнення «Сантехнік»; вимкнено, доки на сервері не задано PUMP_ON=1

- Автомат: нагрівач, вейп, запальнички та пачку цигарок можна покращити тричі (дизайни «Малахіт», «Нічне небо», «Золото»); лише вигляд.

## [UI]

## [3D]
- Lighter sits in the fist with the flame over the thumb, can be taken out on every floor, and the empty niche opposite the stair hall is walled in
- Stair hall and corridor dressed: grass and rocks in the hall, runner, sconces and frames in the corridor, gates and soffits on the stairs, camera kept inside walls, no stairs sign

## [CHAR]

## [TG]

## [HOTFIX]
2026-12-10 | [UI] | [SCOPE: BIG] | Release: unreleased | Raid UI step 0-2: raid icon set, IconButton/Bar/Chip primitives, raid tokens, door with queue timer, result card with «Ще раз» | src/ui/RaidIcons.tsx, src/ui/RaidKit.tsx, src/ui/RaidLobby.tsx, src/ui/RaidHud.tsx, src/ui/raid.css, src/ui/tokens.ts, src/App.tsx, docs/raid-ui-audit.md
2026-12-10 | [UI] | [SCOPE: BIG] | Release: unreleased | Raid UI step 3: bottom of the raid HUD in the menu skin: health bar, weapon, switch, medkit and bomb slots with key hints and states | src/ui/RaidHud.tsx, src/ui/RaidKit.tsx, src/ui/raid.css, src/ui/RaidKit.stories.tsx, src/ui/RaidHud.stories.tsx
2026-12-10 | [UI] | [SCOPE: BIG] | Release: unreleased | Raid UI step 4: top of the raid HUD in the menu skin (time, storm countdown, scrap, kills chips, storm and low-health strips, exit bar) and a KillFeed component (not wired to the server yet) | src/ui/RaidHud.tsx, src/ui/RaidKit.tsx, src/ui/RaidIcons.tsx, src/ui/raid.css, src/App.tsx
2026-12-10 | [GAME] | [SCOPE: BIG] | Release: unreleased | Raid kill feed: the server announces every fall (players and bots; cause: pistol, shotgun, bomb, storm, monster) as message rx with a per-receiver you flag; the HUD shows the last 4 for 6 seconds | server/raidgame.ts, src/game/raid/net.ts, src/net/hall.ts, src/App.tsx, src/ui/RaidKit.tsx, tests/raid.test.ts, docs/raid-killfeed-plan.md
2026-12-10 | [GAME] | [SCOPE: BIG] | Release: unreleased | Raid UI step 5: minimap of the arena (rooms, walls, storm edge, exit, you and your team) and teammate health bars; the snapshot rw now carries the body's position and its living teammates | server/raidgame.ts, src/game/raid/net.ts, src/ui/RaidMap.tsx, src/ui/raid.css, src/scene/raid.ts, src/App.tsx, tests/raid.test.ts
2026-12-10 | [GAME] | [SCOPE: BIG] | Release: unreleased | Raid UI step 6: the lobby is a full menu screen with four player cards (face, name, leader, ready), a ready check (members press Готовий, the leader cannot start until all are ready), invite list with faces, one main button that follows the state | server/raidlobby.ts, src/game/raid/net.ts, src/ui/RaidLobby.tsx, src/ui/RaidCards.tsx, src/ui/raid.css, tests/raid.test.ts
2026-12-10 | [UI] | [SCOPE: SMALL] | Release: unreleased | Raid UI step 7: the workbench is a grid of gear cards (icon, tier frame common/rare/epic by level, pips, effect, cost button, Повний at the top); tier colours are raid tokens | src/ui/RaidLobby.tsx, src/ui/raid.css, src/ui/tokens.ts, src/game/raid/bench.ts
2026-12-10 | [UI] | [SCOPE: SMALL] | Release: unreleased | Raid UI step 8: the achievements page has a filter «Рейд» (Усі, Отримані, Рейд); Рейдер and Ветеран рейдів got pictures that can be told apart (a door with an arrow, a shield with a star) | src/ui/Achievements.tsx, src/game/ranks.ts, src/ui/Achievements.stories.tsx
2026-12-10 | [UI] | [SCOPE: SMALL] | Release: unreleased | Raid HUD: a chip with the workbench armour (−10 % damage per level; the snapshot rw carries armor) and a chip with the way and distance to the exit (north up, as on the minimap) | server/raidgame.ts, src/game/raid/net.ts, src/ui/RaidHud.tsx, src/App.tsx, tests/raid.test.ts
