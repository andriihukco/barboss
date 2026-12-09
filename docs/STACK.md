# Stack

One server, one database, one host.

| Layer | Choice | Where |
|---|---|---|
| Client | React 19 + Three.js, built with Vite 7, Tailwind 4 | `src/` |
| Server | Node 22, plain `http` + `ws` WebSocket, bundled by esbuild | `server/` |
| Database | PostgreSQL via `pg`; embedded PGlite when `DATABASE_URL` is empty | `server/db.ts`, `server/migrations/` |
| Hosting | **Railway**, two environments: `production` (www.barboss.bar) and `staging` (barboss-staging.up.railway.app) | `.railway/railway.ts` |
| UI workshop | Storybook 11, own Railway service on staging | `railway.storybook.toml` |
| CI | GitHub Actions: typecheck, lint, tests, build, stories check | `.github/workflows/ci.yml` |

Optional integrations, all switched on by environment variables: Resend (e-mail), a Telegram bot for the owner, Umami (analytics), a TURN server for voice, a geo lookup.

## Not used

| Service | Why it is not here |
|---|---|
| **Supabase** | Postgres is reached directly through `DATABASE_URL`. Any Postgres works, Supabase included, but we do not use its API, auth or CLI. Its config folder was removed. |
| **Vercel** | Serverless cannot hold long-lived WebSockets or shared memory. |
| **Cloudflare Workers** | Same reason. Cloudflare may sit in front of Railway as DNS/CDN only. |

## Hard constraints

- **One server replica only.** Halls (who is in which room, who hears whom) live in the memory of one process.
- **The browser is never trusted.** Money, clothes, names and ratings are decided in SQL functions and `server/halls.ts`.
- **Licensed assets stay out of Git** (models, music). A deploy is therefore made from a machine that has them: see [DEPLOY.md](../DEPLOY.md).

## Environment variables

| Variable | Needed | Purpose |
|---|---|---|
| `DATABASE_URL` | production, staging | Postgres address |
| `ADMIN_PASSWORD` | production, staging | Opens `/admin` |
| `STAGING_AUTH` | staging | `user:password` that gates staging and Storybook |
| `APP_ENV`, `VITE_APP_ENV` | staging = `staging` | Turns on play money and debug tools. Must **not** be `staging` in production |
| `ADMIN_PIN` | optional | Code on the staff-room door in the 3D world |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | optional | Owner bot |
| `RESEND_API_KEY`, `MAIL_FROM`, `PUBLIC_URL` | optional | Account e-mail |
| `UMAMI_URL`, `UMAMI_ID` | optional | Analytics |
| `VOICE_TURN` | optional | TURN servers for voice chat |
| `GEO`, `GEO_URL`, `IP_SALT` | optional | Visit geography; addresses are stored only as salted hashes |
| `PORT` | set by Railway | HTTP port |

`scripts/check-env.mjs` runs before every Railway deploy and stops it on a missing or dangerous setting. Never put real values in a tracked file; `.env*` is ignored except `.env.example`.

## Domains (checked 2026-12-05)

- Production: `www.barboss.bar` (and `barboss-production.up.railway.app`). The bare `barboss.bar` points at a non-Railway address and answers 404 on `/api/health`.
- Staging: `barboss-staging.up.railway.app`. `stage.barboss.bar` is attached in Railway but has no DNS record yet.
