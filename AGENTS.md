# Agents

One specialist per active task. Two run together only when the folders they touch do not overlap. Project rules: [CLAUDE.md](CLAUDE.md).

| Work | Agent | File | Model |
|---|---|---|---|
| Cross-system plans, state and sync design, netcode, IK maths, hard bugs, PR review (no edits) | `architect` | `.claude/agents/architect.md` | opus |
| Mechanics, game rules, scene, shaders, networking, API, migrations | `gameplay-engineer` | `.claude/agents/gameplay-engineer.md` | sonnet |
| HUD, menus, tokens, stories, accessibility, canvas pointer safety | `ui-designer` | `.claude/agents/ui-designer.md` | sonnet |
| Rooms, props, rig, IK, seating, sockets, expressions, clothes | `technical-artist` | `.claude/agents/technical-artist.md` | sonnet |
| Glassware, cups, bar props and the look of rooms: written spec, no code | `interior-designer` | `.claude/agents/interior-designer.md` | sonnet |
| Brief, states, feedback, Ukrainian copy, feature review (no code) | `game-designer` | `.claude/agents/game-designer.md` | sonnet |
| Sound, mix, mute, haptics | `audio-director` | `.claude/agents/audio-director.md` | sonnet |
| New minigame: critique, rules, isolated state, rule tests | `minigame-architect` | `.claude/agents/minigame-architect.md` | sonnet |
| Telegram sign-in, linking, bot, Mini App controls, fallbacks | `tg-controls-expert` | `.claude/agents/tg-controls-expert.md` | sonnet |
| Tests, types, lint, PR text, small fixes, release notes | `qa-engineer` | `.claude/agents/qa-engineer.md` | haiku |

Names from older prompts map here: `gameplay-architect` is `architect` (plan) then `gameplay-engineer` (build); `ui-qa-guardian` is `ui-designer` (build) then `/qa-check`; `interior-3d-artist` and `character-rigger` are `technical-artist`; `release-ops` is `qa-engineer` through `/cut-release`.

## Commands

| Command | Does |
|---|---|
| `/start-task <task>` | Preflight, SMALL or BIG, Telegram check, picks one agent; stops for approval on BIG |
| `/new-minigame <idea>` | `minigame-architect` critique and step plan; builds nothing until approved |
| `/plan-feature`, `/game-brief` | Spec or brief before code |
| `/build-ui` | Component with its stories |
| `/qa-check`, `/qa-pass` | Typecheck, lint, tests, stories, Storybook build |
| `/game-review` | Checklist review of a finished feature |
| `/feature` | Branch, build, staging preview |
| `/cut-release <patch\|minor>` | `NEXT_RELEASE.md` into `CHANGELOG.md`, version bump, admin log |
| `/go-live` | Production, after the user's yes |
