# Changelog

Versions follow SemVer. Entries come from `docs/releases/NEXT_RELEASE.md` via `/cut-release`.

## v1.7.0 - 2026-12-09

### [GAME]
- Вісім головоломок на самоті: Слово дня, Судоку, Сапер, 2048, Нонограми, П’ятнашки, Анаграми, Математичний спринт. Зі складністю, рекордами та призом.

## v1.6.1 - 2026-12-09

### [FIX]
- Railway service settings moved from the deprecated `railway.toml` to `.railway/railway.ts`; the pre-deploy environment check is now uploaded with the game
- The performance check does not compare timings while the computer is busy, so a release is not blocked by other work.

## v1.6.0 - 2026-12-09

### [GAME]
- Дев’ять нових ігор компанією: Кодові слова, Своя гра, Міста, Шпигун, Шибениця, Хто я, Смішні відповіді, Вірю — не вірю, Скидай. Господар столу обирає правила й час.

## v1.5.0 - 2026-12-09

### [FEAT]
- Кімната охорони: камери холу, бару, ігрової, лаунжу та вулиці з живими картинками на стіні й у списку, відкриваються на весь екран.
- Телевізор у лаунжі зі старою рекламою з YouTube; посилання задає адмін.

### [3D]
- На місці службового входу тепер вбиральня; службовий вхід переїхав у кінець коридору за лаунжем.

## v1.4.2 - 2026-12-09

### [3D]
- Павуки біля сходів тепер легші для відеокарти; вигляд не змінився.

## v1.4.1 - 2026-12-09

### [HOTFIX]
- Виграш у грі нараховує лише сервер: запит із браузера на приз за шахи, шашки чи кості більше не проходить.

## v1.4.0 - 2026-12-08

### [GAME]
- Сім нових ігор на двох із власними налаштуваннями: шахи (класичні чи Фішера), шашки (або піддавки), реверсі, п’ять у ряд, морський бій, калах і гекс; проти людини чи комп’ютера

### [UI]
- Картки ігор показують справжню дошку кожної гри; ігри на двох поділені на дошки та спритність і удачу

## v1.3.0 - 2026-12-08

### [UI]
- Ігрові автомати спершу відкривають вибір гри; в автоматі, аптеці й зоомагазині кнопка покупки завжди внизу екрана
- Меню бару на весь екран, як справжня барна карта: розділи, рецепт і дія напою; замовлення однією рукою з панелі внизу
- Ігри на весь екран на телефоні й комп’ютері: картки гравців із чергою та часом, мікрофон і голоси гравців прямо в грі, новий вибір гри й режиму

## v1.2.0 - 2026-12-08

### [FIX]
- Umami no longer counts the /admin panel

### [GAME]
- Коли за стійкою стоїть гравець, замовлення інших стають до нього в чергу: він наливає, додає прикрасу, струшує й подає; гість платить після подачі
- Повне меню бару: кава (і апельсинова), чай, соки, лимонад, пиво, сидр, вино, міцне; бармен готує кожен напій на очах: кавомашина, кран, пляшка, шейкер

### [UI]
- Меню бару за розділами; на зміні некоктейль подається одним вибором і оплачується як проста подача

### [3D]
- Новий посуд: власна форма склянки чи чашки для кожного напою

## v1.1.0 - 2026-12-08

### [FEAT]
- Claude workflow: one task per turn, release log, minigame and Telegram agents, .env edit guard

### [3D]
- Two separate stairs instead of the spiral: a warm lit one up, a dark one with cobwebs and spiders down; a short fade between floors, nothing drawn through anything
- Upstairs and the cellar are joined only through the ground floor
- Games room: glass doors to the corridor (a saved «Лише рамка» plan no longer spins the frame into the passage); doors close 0.5 s behind you
- Bar back wall: logo centred over the kitchen door, clear of the shelves, doors and ad board; wall lamp off the games door frame
- Bar counter: every item has its own place; solid end on the left, half-door on the right that opens for the barman

## v1.0.0

Baseline before this changelog. History is in git and merged PRs.
