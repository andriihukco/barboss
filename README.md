# BarBoss

A Ukrainian online bar you walk around in: a React HUD over a Three.js scene, one Node server (HTTP + WebSocket) and Postgres. Live at [barboss.bar](https://barboss.bar). Player-facing text is Ukrainian; code and docs are English.

## Run it

```bash
npm install
npm run dev        # http://localhost:3177  (admin: /admin, crowd test: /?test)
npm run test:ci    # all tests, one file at a time
npm run build && npm start
```

Without `DATABASE_URL` the server uses an embedded database (PGlite): `npm run dev` keeps it in `.data/`. If dev will not start: `scripts/reset-dev.sh`.

## Documentation

| File | What it answers |
|---|---|
| [docs/STACK.md](docs/STACK.md) | What we run on (Railway + Postgres) and what we do **not** use |
| [docs/GAME.md](docs/GAME.md) | Every mechanic: money, drinks, games, social, admin |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the code is laid out and the rules that keep it healthy |
| [DEPLOY.md](DEPLOY.md) | How a release gets out |
| [ROADMAP.md](ROADMAP.md) | What is next |
| [CLAUDE.md](CLAUDE.md) | Working rules for Claude Code agents |

## Models and music

People, animals and furniture come from polymolly.dev. The licence allows use in a game but not giving the files away, so `public/models.pack` and `public/music/*.mp3` are git-ignored and never committed. `npm run models` downloads the originals (list in `scripts/models.json`) and builds the pack. Without them the game builds but shows no people or furniture.

Adding a model from polymolly.dev (free tier only, the pro licence is not checked for this game):

```bash
node scripts/models.mjs search dog          # find; also --type props --kit <kit> --max-tris 400
node scripts/models.mjs info doghouse       # settings, colourways, size
node scripts/models.mjs add doghouse --label "Будка" --kind decor
```

`add` downloads the model, rebuilds `public/models.pack`, adds it to `scripts/models.json` and to `CATALOG` in `src/game/plan-types.ts`, so the admin can place it in the plan editor. Commit only those two text changes; the model files stay out of Git.
