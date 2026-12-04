# BarBoss

Симулятор українського бару: React, Three.js і один сервер на Node.js з Postgres.

```bash
npm install
npm run dev     # http://localhost:3177, адміністрування: /admin, перевірка напливу гостей: /?test
npm test
npm run build && npm start
```

## Швидкий старт

```bash
npm install
npm run dev
```

Відкрийте http://localhost:3177 у браузері.

**Якщо виникають проблеми з підключенням:**
```bash
./scripts/reset-dev.sh   # Скидає локальну базу даних
```

Більше інформації: [TROUBLESHOOTING.md](TROUBLESHOOTING.md)

Без `DATABASE_URL` база працює всередині програми: `npm run dev` зберігає її в `.data`, а `npm start` забуває після зупинки.

## Розміщення на Railway

Повний порядок випуску: [DEPLOY.md](DEPLOY.md).

Гра працює на https://barboss-production.up.railway.app. Оновити її:

```bash
scripts/deploy.sh production --service barboss --detach   # or: staging
```

Перед першим запуском на новому комп'ютері: `npx @railway/cli login`, потім `npx @railway/cli link`. Staging (stage.barboss.bar) має окрему базу, пароль доступу `STAGING_AUTH` і засоби налагодження (`VITE_APP_ENV=staging`, `APP_ENV=staging`); у production їх немає. Сервер потребує змінних `DATABASE_URL` та `ADMIN_PASSWORD` (пароль для `/admin`). Запускайте одну копію сервера: зали живуть у його пам'яті. Таблиці створюються самі під час запуску.

## Зали

У залі до 24 гравців. Кімната розсувається, коли людей стає 10, 15 і 20. Коли місць немає, відкривається нова зала.

## Реклама

Гравець надсилає картинку й ставку, адміністратор схвалює її та підтверджує оплату. Найбільша оплачена ставка показується 24 години. Рахунок і оплата поки що поза грою.

## Моделі

Люди, тварини й меблі з polymolly.dev. Ліцензія дозволяє використання в іграх, але не роздавання самих файлів, тому оригінали лежать у `.models` поза Git. Список у `scripts/models.json`, `npm run models` завантажує їх і збирає `public/models.pack`.

## Репозиторій

Моделі (`public/models.pack`) і музика (`public/music`) не входять до публічного репозиторію через ліцензії. Без них гра збирається, але не показує людей і меблі. Моделі збирає `npm run models`.
