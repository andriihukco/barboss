---
description: Ship the approved branch to production (merge through staging to main, deploy, health check)
---
Only run this when the user has just said yes to the preview in this chat. If they have not, ask "Approve for production?" and stop.

1. Confirm: current branch, what the preview showed, and that the working tree is clean (`git status`).
2. Run `scripts/ship.sh live --yes`. It opens or reuses the PRs branch to staging and staging to main, waits for green CI on each, merges them, uploads `main` to Railway production, and checks `/api/health`.
3. If CI fails, show the first error, fix it on the branch, run `scripts/ship.sh preview` again, and ask for approval again. If a merge conflicts, stop and ask.
4. Report: PR links, the live URL https://www.barboss.bar, and the health result. If health fails, say so and point to the Railway logs; do not claim success.
5. Rollback if asked: revert the merge commit on `main` through a PR and run this command again.
