---
description: Preflight, classify SMALL FIX or BIG CHANGE, Telegram check, route to one agent
---
Task: $ARGUMENTS

1. Preflight: `git status --short`, `git branch -vv`, `git fetch origin`. If unrelated files are dirty or the branch is behind its remote, report it and stop.
2. Read the code the task touches. Classify it as `SMALL FIX` or `BIG CHANGE` using the rules in CLAUDE.md, with one line of reason.
3. Telegram: does it touch sign-in, linking, invites, HUD controls or the bot? If yes, name what `tg-controls-expert` must check; if no, say "Telegram: not applicable".
4. Pick ONE agent from AGENTS.md and say why. A second only if their folders do not overlap.
5. `SMALL FIX`: state the fix in 2 lines and do it after the user says yes; verify (typecheck, lint, related tests); add a line to `docs/releases/NEXT_RELEASE.md` and `docs/ADMIN_LOG.md`.
   `BIG CHANGE`: write atomic steps, each with its check, and stop for approval. Then one step per turn; fix or revert a failed step before the next.
