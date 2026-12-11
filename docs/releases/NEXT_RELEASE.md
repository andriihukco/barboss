# Next release

One line per finished task, under its type. `/cut-release` moves these into CHANGELOG.md.

## [FEAT]
- Вільна їзда містом з OpenStreetMap: бриф готовий (docs/briefs/city-ride.md); сервер і сцена далі, по кроках.
- Місто з OpenStreetMap, крок 1 (сервер): двійковий формат тайлів, завантаження з Overpass з кешем і захистом від збоїв, маршрут GET /api/osm/:z/:x (місто з профілю гравця, не з адреси).
- Місто з OpenStreetMap, крок 2 (офлайн-тайли): скрипт build-osm-tiles.mjs перетворює PBF-дамп у 360 готових тайлів Києва; сервер спочатку звертається до .data/osm-prebuilt/, Overpass більше не потрібен.
- Місто з OpenStreetMap, крок 3 (3D-сцена): buildTileMesh рендерить будівлі, дороги й воду за 3 draw calls на тайл, вершинні кольори, спільні матеріали; citylab.html дає ізольоване тестування 3×3 тайлів із перемикачем Зима/Літо, статистикою трикутників і підписом © OpenStreetMap contributors.
- Місто з OpenStreetMap, крок 4 (стримінг і цикл їзди): CityRide — самодостатній модуль із потоковою підгрузкою тайлів (3×3 вікно, 3 паралельні запити, авто-ретраї з бекофом, відкат за межею 2 км), плавне рульування та камерою-переслідувачем; citylab.html отримав режим їзди (?ride=1, ?fixture=1); 12 unit-тестів; 3×3 центральних тайлів Києва = 14 674 трикутники.
- Місто з OpenStreetMap, крок 5 (інтеграція Engine + HUD + виправлення): переїзд через бар'єр на велосипеді переходить у 3D-місто (затемнення 300 мс, звук cityConfirm), повернення — Escape або кнопка «Вийти з міста»; CityRideHud: підпис © OpenStreetMap contributors, стан завантаження з тайм-аутом 5 с і кнопкою «Повторити», чіп межі міста 1,5 с, джойстик на сенсорних пристроях; сервер приймає floor:'city' лише з CITY_ON=1, транслює з pose='away' — інші клієнти ховають гравця; прапор CITY_ON (сервер) і VITE_CITY_ON (клієнт), за замовчуванням вимкнено у продакшені, ввімкнено при npm run dev; виправлення: увесь HUD бару прихований у міському режимі і відновлюється при виході; освітлення міста виправлено (NeutralToneMapping вимкнено під час рендерингу міста, кольори тайлів відповідають палітрі); велосипедист — процедурний силует (два колеса-тор, рама, кермо, сідло, тіло), без залежності від Pack.
- Місто з OpenStreetMap, крок 6 (гейт продуктивності): scripts/perf.mjs --scenario=city; вимірює 3×3 вікно реальних тайлів Києва у браузері (CPU ×4, 390×844 px); p50 = 2.5 мс (ліміт 33 мс), 23 draw calls, 13 k трикутників; перевірка витоку буферів (enter/exit × 3 і телепорт — відхилення ≤ 60); perf-check.sh розширено окремим кроком міста.
- [UI] Місто в профілі обирають зі списку всіх міст, селищ і сіл України (понад 26 тисяч назв, підказка за кількома літерами, «Яцьки, Київ» звужує за областю). Місто зберігається за номером, а не текстом. Джерело даних: GeoNames (CC-BY 4.0).
- [UI] Створення героя: чотири кроки з іконками замість десяти (хто ти, супутник, захоплення, де ти), паспорт наприкінці. Готові герої за професіями (студент, бариста, рокер, айтівець та інші) і редактор «Свій образ» з кубиком. Захоплення, мета й характер із low-poly іконками, характер і мета списком. До двох власних захоплень.

- [UI] Карта «Звідки гравці»: низькополігональна Україна з групами гравців за областями, а при наближенні за містами та селами; сусідні групи зливаються в одну. Показано в кроці «Де ти» (з позначкою твого міста) і на сторінці «Звідки» в куточку споживача. Місце з’являється на карті лише коли в ньому троє і більше людей; менші групи тільки в загальній кількості. Дані: GET /api/player-map.
- [UI] Карта «Звідки гравці» поділена на 27 областей зі справжніми кордонами (Natural Earth, суспільне надбання, спрощені до малого числа кутів): область тим тепліша, чим більше в ній гравців. Торкнись області або рядка зі списку, щоб побачити її число. Кордони: scripts/build-oblasts.py.

## [FIX]
- [FIX] Сходи між поверхами: гвинтові сходи піднімаються на цілий поверх (3,8 м) і лишають місце над головою, герой більше не «тоне» в щаблях, підхід до першого щабля без невидимої стіни, вихід угору й униз у правильному місці, перехід між поверхами без затемнення й спалаху. На сходах камера завжди зі сторони (не від першої особи), тож рух відгукується; підказка про запальничку лише в підвалі.
- У караоке співак тримає мікрофон у піднятому кулаку біля рота (раніше була лише стиснута рука без мікрофона).
- [GAME] У «Дзеркальному барі» ворога видно лише з прямої видимості (до 28 м, без диму) або через «Відлуння»; решту сервер не надсилає. Звуки закладки, знешкодження, виграшу, програшу, зміни сторін і здібності

## [GAME]
- [3D] Підлога зали на рівні «Висока»: дубові дошки з річками, сучками й щілинами (нормалі, шорсткість) і м'яке відбиття кімнати; слабкі телефони лишаються на плоскому вигляді (перемикач `bb-graphics`). Перший етап «реалістичніших матеріалів».
- [3D] На рівні «Висока» хром, латунь і залізо меблів, стільниці бару, кран, шейкер і джезва стали справжніми металевими й лакованими матеріалами, що ловлять світло; вони темніють разом із часом доби.
- [3D] На рівні «Висока» стіни й меблі мають ледь помітну фактуру штукатурки та м'яке затемнення біля підлоги й стелі (рахується з висоти поверху, без текстур).
- [UI] У телефоні з'явився застосунок «Графіка»: Авто, Висока, Низька; вибір зберігається на пристрої, а кнопка «Перезавантажити гру» застосовує його.
- [3D] На рівні «Висока» посуд виглядає інакше: скло чистіше в центрі й помітне по краях із відбиттям кімнати, мідна кружка, латунь і метал блищать, кераміка глазурована, рідина глянцева. Форми, трикутники й спільні матеріали ті самі.
- [CHAR] На рівні «Висока» одяг має м'які складки, дрібне плетіння й легкий відблиск на краях (зникає здалеку), а собаки й коти мають хутро з шести шарів без зміни моделей і одягу.
- [3D] На рівні «Висока» два тканих килими мають ворс (шари хутра), складки одягу виразніші, стільниця бару темніша й матовіша, а дубова підлога малюється після першого кадру, тож гра відкривається не повільніше.
- [GAME] «Дзеркальний бар» (вимкнено, RAID_ON=1 RAID_MODE=round): матч 3 на 3 у ручній дзеркальній карті, атака закладає пристрій, захист знешкоджує, до 7 перемог із зміною сторін після 6-го раунду; боти добирають склад; чотири ролі (Караокіст, Бармен, Картяр, Більярдист) із двома здібностями, що відкриваються досягненнями в барі; вхід через дошку в першій кімнаті за дзеркалом замість кнопки в холі; рейд лише для цього режиму тактує 20 разів на секунду (міграція 060)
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
- Company games and lobby: cut-corner cards and choices; the letter keyboard takes 12 columns on a lying phone
- Board games: on Gomoku, Hex and Sea battle, where cells are smaller than a finger, the first tap aims and the second plays
- Drawing and alias games: the drawing page and its colours sit beside each other on a lying phone and a wide screen, the way on («Готово», «Далі») stays in reach, low-poly cards
- Arcade machines (Вишнепад, Змійка, Пінбол): the screen fills the phone or desk in one of two fixed shapes, low-poly redraw in a cabinet frame, start card as a bottom sheet, visible flipper zones and control hints

## [3D]
- Вид від першої особи: телефон і запальничка в руці гравця (права рука тримає, ліва підтримує телефон, полум'я запальнички світить із руки); порожні руки при ході, бігу, сидінні й спокої (src/scene/bareHands.ts); права рука тягнеться вперед, коли натиснуто «E» біля цілі; зброя рейду в руках від першої особи: пістолет у правій, дробовик у двох, віддача, перезарядка (src/scene/weaponHand.ts, видно лише у виді від першої особи); кидок бомби рукою: дістає, ліва висмикує чеку, замах, відпускає (src/scene/bombHand.ts); рейд від першої особи: перемикач «Від першої особи» (V), приціл, кнопка «Вогонь», постріл і бомба по напрямку погляду, вибір запам'ятовується; зброя рейду на тілі від третьої особи: поза прицілювання, хват у руці, віддача, інших гравців видно зі зброєю кілька секунд після пострілу (Sim.holdWeapon); план у docs/first-person-plan.md.
- Lighter sits in the fist with the flame over the thumb, can be taken out on every floor, and the empty niche opposite the stair hall is walled in
- Stair hall and corridor dressed: grass and rocks in the hall, runner, sconces and frames in the corridor, gates and soffits on the stairs, camera kept inside walls, no stairs sign

## [CHAR]
- [CHAR] Свій колір: під кольорами верху, шару, низу, взуття, куртки, волосся і нового кольору головного убору є кругла кнопка з палітрою, тож можна вибрати будь-який відтінок. Це безкоштовно, платні готові кольори лишаються. Сервер приймає лише шестизначний hex.
- [CHAR] Нові зачіски і бороди: 8 зачісок (під нуль, їжачок, чуб, ірокез, афро, два пучки, зачіс набік, дві кіски) і 6 борід та вусів (козяча борідка, козацькі вуса, бакенбарди, мушка, довга і густа борода). Вони у кольорі волосся героя, ціни як у решти, перші безкоштовні в наборі.
- [CHAR] Налаштування тіла: нова вкладка «Тіло» в редакторі героя і сторінка «Тіло» в профілі. Зріст (±8 %, показано в сантиметрах), статура XS, S, M, L, XL, м’язи від −100 до 100 і плавний тон шкіри. Форма змінюється самою сіткою тіла, тож ходьба, сидіння і верхній одяг працюють без змін. Усе безкоштовно; сервер залишає лише цілі числа від −100 до 100.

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
2026-12-10 | [FIX] | [SCOPE: SMALL] | Release: unreleased | First-screen JavaScript limit raised from 565 to 568 kB gzip: the raid HUD wiring in App (map, team bars, kill feed, lobby events) added about 2 kB; the raid screens themselves stay lazy | scripts/bundle-size.mjs, .github/workflows/ci.yml
