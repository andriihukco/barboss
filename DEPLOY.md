# Deploying BarBoss

One server (HTTP + WebSocket), Postgres, one host: Railway. Nothing else is needed.

## How a release really gets out

1. Branch `feat/*`, `fix/*` or `art/*` from `staging`; PR into `staging` with green CI.
2. PR `staging` into `main` (protected) with green CI.
3. Upload from a computer that has `public/models.pack` and `public/music/`:

```bash
scripts/deploy.sh staging --service barboss --detach      # stage.barboss.bar
scripts/deploy.sh production --service barboss --detach   # barboss.bar
```

Merging to `main` does **not** deploy by itself. The models and music are licensed, so
they are git-ignored, and `scripts/check-env.mjs` stops any build that lacks `dist/models.pack`.
Closing that gap (a private place for Railway to fetch the files) is ROADMAP P0.2.

First time on a computer: `npx @railway/cli login`, then `npx @railway/cli link`.

## Rules

- One server replica only: halls live in memory (`railway.toml` pins `numReplicas = 1`).
- Required variables: `DATABASE_URL`, `ADMIN_PASSWORD`. Staging also needs `STAGING_AUTH`, `APP_ENV=staging`, `VITE_APP_ENV=staging`; production must not have them as `staging`.
- Migrations in `server/migrations/` run at start; never edit an applied one.
- Any Postgres works through `DATABASE_URL`. If it is Supabase, use the direct or session connection, not the transaction pooler.

## Not used

Vercel and Cloudflare Workers cannot run this server (no long-lived WebSockets, no shared memory). Cloudflare may sit in front of Railway as DNS/CDN only.
