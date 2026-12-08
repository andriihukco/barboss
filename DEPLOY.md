# Deploying BarBoss

One server (HTTP + WebSocket), Postgres, one host: Railway. Nothing else is needed.

## How a release gets out

From a Claude Code session: `/feature <task>` builds and previews, `/go-live` ships after your yes. Under the hood:

```bash
scripts/ship.sh preview        # checks, push branch, upload to staging  -> https://barboss-staging.up.railway.app
scripts/ship.sh live --yes     # PR branch -> staging -> main (green CI), upload main to production, health check
```

Merging to `main` does **not** deploy by itself: the models and music are licensed, git-ignored, and `scripts/check-env.mjs` stops any build without `dist/models.pack`. So uploads go from a computer that has `public/models.pack` and `public/music/` (`scripts/deploy.sh` borrows them from the main checkout). Closing that gap is ROADMAP P0.2.

First time on a computer: `npx @railway/cli login`, then `npx @railway/cli link`.

## Service settings

`.railway/railway.ts` holds the build, start, pre-deploy, restart, replica and health check settings. A deploy does **not** read it: change the file, preview, then write it to Railway (run `npm ci` first):

```bash
npx @railway/cli@5.77.1 config plan --environment staging
npx @railway/cli@5.77.1 config apply --environment staging
```

- Production needs your yes, and only after the change is on `main`: the pre-deploy command needs a `scripts/deploy.sh` that uploads `check-env.mjs`.
- Keep `export const partial`: without it, `apply` deletes every resource the file does not list, databases included.
- Read the plan before applying. It must say `0 to destroy`.

## Rules

- One server replica only: halls live in memory (`.railway/railway.ts` pins one replica).
- Required variables: `DATABASE_URL`, `ADMIN_PASSWORD`. Staging also needs `STAGING_AUTH`, `APP_ENV=staging`, `VITE_APP_ENV=staging`; production must not have them as `staging`.
- Migrations in `server/migrations/` run at start; never edit an applied one.
- Any Postgres works through `DATABASE_URL`. If it is Supabase, use the direct or session connection, not the transaction pooler.

## Not used

Supabase (only Postgres is used, through `DATABASE_URL`), Vercel and Cloudflare Workers. See [docs/STACK.md](docs/STACK.md).
