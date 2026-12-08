# BarBoss

Ukrainian online bar: React 19 HUD over a Three.js scene, one Node server (HTTP + WebSocket), Postgres. Live at www.barboss.bar on Railway. Player-facing text is Ukrainian.

## Commands

| | |
|---|---|
| `npm run dev` | Game and real server on :3177, database in `.data` |
| `npm run typecheck` / `npm run lint` | tsc / oxlint + tsc |
| `npm run test:ci` | All tests, one file at a time (use this, not `npm test`: parallel runs are flaky) |
| `npm run storybook` / `npm run build-storybook` | UI workshop on :6006 / static build in `storybook-static/` |
| `npm run check:stories` | Fails when a UI component has no complete story |

## Map

- `src/scene/` Three.js: `Engine` (loop, input), `Stage` (camera, light), `Sim` (one person: walk, sit, hold), `Crowd` (computer guests)
- `src/models/` people: `Person` (one merged skinned mesh), `Animator` (clips + procedural poses), `reach` (arm IK), `look` (appearance schema)
- `src/game/` rules and data without rendering; `layout.ts` holds seats and furniture
- `src/net/` client networking; `src/ui/` React HUD
- `server/` `halls.ts` (who hears whom, in memory), `app.ts` (API), `migrations/` (SQL, applied at start)

## Facts that are easy to get wrong

- The rig has 25 bones: **no finger bones and no morph targets**. Finger curl and facial expressions need generated geometry.
- Halls live in the memory of one process. **Never run more than one server replica.**
- The browser is never trusted: money, clothes, names and ratings are decided in SQL functions and `server/halls.ts`.
- The repository is public. `public/models.pack` and `public/music/*.mp3` may be used in the game but not given away, so they are git-ignored. Never commit them, and never write a secret into a tracked file.
- Never edit a migration that has been applied; add the next number.

## Agents: use the cheapest one that can do the job

| Work | Agent | Model |
|---|---|---|
| Planning, cross-system design, netcode/physics maths, hard bugs, architecture review | `architect` | claude-opus-4-6 |
| Features, shaders, networking, API | `gameplay-engineer` | claude-sonnet-4-6 |
| HUD, menus, design tokens, stories | `ui-designer` | claude-sonnet-4-6 |
| Rig, IK, sockets, expressions, clothes | `technical-artist` | claude-sonnet-4-6 |
| Look of glassware, cups, bar props and rooms: written spec (no code) | `interior-designer` | claude-sonnet-4-6 |
| Brief, states, feedback table, Ukrainian copy, feature review (no code) | `game-designer` | claude-sonnet-4-6 |
| Sound effects, mix, mute and volume, haptics (`src/ui/sound.ts`) | `audio-director` | claude-sonnet-4-6 |
| Tests, types, lint, PR text, small fixes, release notes | `qa-engineer` | claude-haiku-4-5 |
| New minigame: design critique, rules, isolated state | `minigame-architect` | claude-sonnet-4-6 |
| Telegram login, bot, Mini App controls, fallbacks | `tg-controls-expert` | claude-sonnet-4-6 |

Delegate only when the user asks or a slash command does it: `/start-task`, `/new-minigame`, `/plan-feature`, `/build-ui`, `/qa-check` (`/qa-pass`), `/game-brief`, `/game-review`, `/cut-release`. One specialist per task; two only when their folders do not overlap. Small edits stay in the current session. `architect` plans and reviews; it does not write features. Routing details: [AGENTS.md](AGENTS.md).

## Workflow: one task at a time

1. **Preflight**: `git status --short`, `git branch -vv`, `git fetch origin`. Stop and report if unrelated files are dirty or the branch is behind its remote.
2. **One task per turn.** Never bundle unrelated work. Suggest `/clear` between unrelated tasks.
3. **Classify before coding:**
   - `SMALL FIX`: 1 or 2 files, an isolated bug, copy, style or token tweak, one small asset. State the fix, build it, verify, log it.
   - `BIG CHANGE`: new mechanic or minigame, state, schema or socket change, Telegram flow change, multi-file scene, character or rig work. Plan first (plan mode or `/plan-feature`), split into atomic steps, build one step at a time and verify after each.
4. **Rollback**: a step that fails verification is fixed or reverted before the next step starts.
5. **Verification gate**: `npm run typecheck`, `npm run lint` and the relevant tests pass, and `git status` shows only the task's files, before calling a task done.
6. **Telegram check**: only when the change touches sign-in, account linking, invites, HUD controls or the bot. Then check the Telegram path and the fallback outside Telegram, or name the gap.

## Release log

- When a task is done, add one line to `docs/releases/NEXT_RELEASE.md` under `[FEAT]`, `[FIX]`, `[GAME]`, `[UI]`, `[3D]`, `[CHAR]`, `[TG]` or `[HOTFIX]`, and one line to `docs/ADMIN_LOG.md`.
- `/cut-release` moves `NEXT_RELEASE.md` into `CHANGELOG.md` with a SemVer version (`patch` for fixes and hotfixes, `minor` for big changes and minigames), bumps `package.json`, and resets the file. Run it before `/go-live`.

## Data and secrets

- Socket messages and hall state stay typed in one shared contract; schema changes come as a new migration that can be undone by the next one.
- Never read, print, log or commit `.env*`, keys or credentials. A hook blocks edits to `.env` files.

## Game design: the `game-studio` skill

Any player-facing change (HUD, minigame, menu, sound, text) follows `.claude/skills/game-studio/SKILL.md`: write the brief first, then build, then review against its checklist. The rules that decide most things:

- Every input answers within 100 ms; a slow server gets a local response first, the real result later.
- Every component has idle, hover/focus, pressed, disabled, loading, success, error and empty states, or says why not. Colour is never the only signal.
- Sound only through `src/ui/sound.ts` (synthesised, no files, one `AudioContext`, silent until the first tap). Every sound has a visual twin; every animation has a reduced-motion form. Known gaps: no master volume or saved mute, no haptics yet.
- Text is Ukrainian, short, verb first on buttons, result first in messages. No emoji, no filler ("Ой", "Чудово"), no exclamation chains. A missing title or accessible name gets written; an unclear one is asked about.
- Minimal: each element must change a decision, or it goes. One primary action per screen, primary controls in the bottom third, 44 px targets, a way out always in the same place.
- Ask the user (one batch, defaults suggested) when the player goal, a price or reward, a shared rule or a known name is unclear.

## Branches

- `main`: production, changed only by a PR from `staging`. (GitHub protection rules are not enabled yet: CI is enforced by `scripts/ship.sh`, not by GitHub.)
- `staging`: integration; its Railway environment is the **preview** (barboss-staging.up.railway.app).
- `feat/*`, `fix/*`, `art/*`: short-lived, cut from `staging`, merged back by PR with green CI.

## Delivery: ask, build, preview, approve, live

`/feature <task>` asks what is needed, suggests related extras, builds on a branch, and runs `scripts/ship.sh preview` (checks, push, upload to staging). The user checks https://barboss-staging.up.railway.app and says yes. `/go-live` then runs `scripts/ship.sh live --yes`: PRs branch to staging to main with green CI, upload to production, health check. Invoking `/feature` allows commits on the feature branch and the staging upload; production changes need the user's yes in chat. Anything else (push, deploy) only when the user asks.

The licensed models and music exist only in the main checkout; `scripts/deploy.sh` borrows them from there, so worktrees can deploy.

## UI rule

No component in `src/ui/` merges to `staging` without a `.stories.tsx` showing Default, Hover, Active, Loading and Error. If a state cannot exist, say so in the story file: `// no Loading: <reason>`. Components older than this rule are listed in `.storybook/legacy.json`; when you change one, write its story and remove it from the list. Colours, spacing, glass and layers come from `src/ui/tokens.ts`.

Priorities and the technical audit: [ROADMAP.md](ROADMAP.md).
