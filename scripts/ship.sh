#!/bin/bash
# One command per step of a release, so a chat session can drive it.
#   scripts/ship.sh preview        checks the branch, then uploads it to staging (stage.barboss.bar)
#   scripts/ship.sh live --yes     merges branch -> staging -> main through PRs with green CI, then uploads main to production
# `live` changes production, so it refuses to run without --yes: say yes in chat first.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=andriihukco/barboss
BRANCH=$(git rev-parse --abbrev-ref HEAD)
STAGING_URL=https://stage.barboss.bar PROD_URL=https://barboss.bar

need_clean() { [ -z "$(git status --porcelain)" ] || { echo "Uncommitted changes: commit them first." >&2; exit 1; }; }
feature_branch() { case "$BRANCH" in feat/*|fix/*|art/*|docs/*|refactor/*|chore/*) ;; *) echo "Run this from a feat/*, fix/*, art/*, docs/*, refactor/* or chore/* branch (now: $BRANCH)." >&2; exit 1;; esac; }
merge_pr() { # merge_pr <head> <base> <title>
  local n; n=$(gh pr list --repo $REPO --head "$1" --base "$2" --state open --json number --jq '.[0].number // empty')
  [ -n "$n" ] || { gh pr create --repo $REPO --head "$1" --base "$2" --title "$3" --body "Released with scripts/ship.sh." >/dev/null; n=$(gh pr list --repo $REPO --head "$1" --base "$2" --state open --json number --jq '.[0].number'); }
  echo "PR #$n: $1 -> $2"; sleep 5; gh pr checks "$n" --repo $REPO --watch --fail-fast
  gh pr merge "$n" --repo $REPO --merge
}

case "${1:-}" in
preview)
  feature_branch; need_clean
  npm run typecheck && npm run lint && npm run test:ci
  git push -u origin "HEAD:refs/heads/$BRANCH"
  scripts/deploy.sh staging
  echo "PREVIEW READY: $STAGING_URL  (login: STAGING_AUTH from Railway staging variables)"
  echo "Branch $BRANCH is what staging shows now; the next preview replaces it."
  ;;
live)
  [ "${2:-}" = --yes ] || { echo "Refusing: production changes need the user's yes in chat, then run: scripts/ship.sh live --yes" >&2; exit 1; }
  feature_branch; need_clean
  git push -u origin "HEAD:refs/heads/$BRANCH"
  merge_pr "$BRANCH" staging "Release: $BRANCH"
  merge_pr staging main "Release staging to main"
  git fetch origin main
  TMP=$(mktemp -d); trap 'git worktree remove --force "$TMP" 2>/dev/null || true' EXIT
  git worktree add --detach "$TMP" origin/main >/dev/null
  (cd "$TMP" && scripts/deploy.sh production)
  for i in 1 2 3 4 5 6; do sleep 10; curl -fsS "$PROD_URL/api/health" && { echo; echo "LIVE: $PROD_URL"; exit 0; }; done
  echo "Deployed, but $PROD_URL/api/health did not answer: check Railway logs." >&2; exit 1
  ;;
*) echo "Usage: $0 preview | live --yes" >&2; exit 1;;
esac
