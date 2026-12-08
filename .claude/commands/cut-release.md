---
description: Bundle NEXT_RELEASE.md into CHANGELOG.md with a SemVer bump (patch or minor)
agent: qa-engineer
context: fork
---
Bump: $ARGUMENTS (default `patch`; `minor` if `NEXT_RELEASE.md` has `[FEAT]` or `[GAME]` entries and no bump was given).

Follow the Release section of your instructions. If `NEXT_RELEASE.md` has no entries, stop and say so. Report the new version, the changelog entry and `git status --short`. Do not commit, tag or push unless asked. Run this before `/go-live`.
