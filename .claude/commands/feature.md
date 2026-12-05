---
description: Take a task, build it on a branch, put it on the staging preview, and wait for approval
argument-hint: <task, or leave empty and I will ask>
---
Task: $ARGUMENTS

Work in this order. Do not skip the stops.

1. **Ask.** If the task is empty or unclear, ask for it. Read ROADMAP.md and the code involved, say in 2 lines what you understand, and ask at most 3 questions, each with a default.
2. **Suggest.** If the task is small, offer 1 to 3 related improvements from ROADMAP.md or what you saw in the code (one line each, with cost S/M/L). Add only what the user says yes to.
3. **Build.** Branch `feat/*`, `fix/*` or `art/*` from `origin/staging` (a worktree is fine). Follow CLAUDE.md. UI changes need their stories. Commit in small steps. Delegate to a project agent only if CLAUDE.md says to.
4. **Preview.** Run `scripts/ship.sh preview`. It checks types, lint and tests, pushes the branch, and uploads it to staging. If anything fails, fix it and rerun; do not hand over a red preview.
5. **Hand over.** Give: the link https://barboss-staging.up.railway.app, what to click to see the change, what you did not verify, and the one question "Approve for production?".

Never run `scripts/ship.sh live` from this command. That is `/go-live`, after a clear yes.
