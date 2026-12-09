#!/bin/bash
# One command per step of a release, so a chat session can drive it.
#   scripts/ship.sh preview        checks the branch, then uploads it to staging (barboss-staging.up.railway.app)
#   scripts/ship.sh live --yes     merges branch -> staging -> main through PRs with green CI, then uploads main to production
# `live` changes production, so it refuses to run without --yes: say yes in chat first.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=andriihukco/barboss
BRANCH=$(git rev-parse --abbrev-ref HEAD)
# stage.barboss.bar has no DNS record yet and the bare barboss.bar is not on Railway: use the URLs that answer.
STAGING_URL=https://barboss-staging.up.railway.app PROD_URL=https://www.barboss.bar

latest_deploy() { # latest_deploy <environment>: "<id> <status>" of the newest Railway deployment
  local out; out=$(npx -y @railway/cli@5.77.1 deployment list --environment "$1" --service barboss 2>&1) || { echo "Railway CLI failed (is this folder linked? run: npx @railway/cli link):" >&2; echo "$out" >&2; return 1; }
  awk -F'|' '/\|/{gsub(/ /,"",$1); gsub(/ /,"",$2); print $1, $2; exit}' <<<"$out"
}
wait_deploy() { # wait_deploy <environment> <id before the upload>: block until a NEWER deployment succeeds or fails
  for i in $(seq 1 60); do
    read -r id st <<<"$(latest_deploy "$1")"
    echo "[$1] deployment: ${st:-?}${id:+ ($id)}"
    if [ -n "$id" ] && [ "$id" != "${2:-}" ]; then
      case "$st" in SUCCESS) return 0;; FAILED|CRASHED|REMOVED) echo "Deployment $st: check Railway logs." >&2; return 1;; esac
    fi
    sleep 10
  done; echo "No new successful deployment appeared: the upload probably failed." >&2; return 1
}
check_settings() { # check_settings <environment>: a deploy does not read .railway/railway.ts, so say when Railway differs. Never applies.
  local out rc=0; out=$(npx -y @railway/cli@5.77.1 config plan --environment "$1" --detailed-exit-code 2>&1) || rc=$?
  [ "$rc" = 0 ] || { echo "$out"; echo "WARNING [$1]: Railway settings differ from .railway/railway.ts, or could not be checked (see DEPLOY.md)." >&2; }
}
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
  npm run typecheck && npm run lint && npm run test:ci && scripts/perf-check.sh || { echo "Checks failed: nothing pushed." >&2; exit 1; }
  git push -u origin "HEAD:refs/heads/$BRANCH"
  BEFORE=$(latest_deploy staging | cut -d' ' -f1)
  check_settings staging
  scripts/deploy.sh staging --detach
  wait_deploy staging "$BEFORE"
  echo "PREVIEW READY: $STAGING_URL  (login: STAGING_AUTH from Railway staging variables)"
  echo "Branch $BRANCH is what staging shows now; the next preview replaces it."
  ;;
live)
  [ "${2:-}" = --yes ] || { echo "Refusing: production changes need the user's yes in chat, then run: scripts/ship.sh live --yes" >&2; exit 1; }
  feature_branch; need_clean
  git push -u origin "HEAD:refs/heads/$BRANCH"
  merge_pr "$BRANCH" staging "Release: $BRANCH"
  merge_pr staging main "Release staging to main"
  check_settings production
  git fetch origin main
  TMP=$(mktemp -d); trap 'git worktree remove --force "$TMP" 2>/dev/null || true' EXIT
  git worktree add --detach "$TMP" origin/main >/dev/null
  BEFORE=$(latest_deploy production | cut -d' ' -f1)
  (cd "$TMP" && scripts/deploy.sh production --detach)
  wait_deploy production "$BEFORE"
  for i in 1 2 3 4 5 6; do sleep 10; curl -fsS "$PROD_URL/api/health" && { echo; echo "LIVE: $PROD_URL"; exit 0; }; done
  echo "Deployed, but $PROD_URL/api/health did not answer: check Railway logs." >&2; exit 1
  ;;
wait) wait_deploy "${2:-staging}" "${3:-}";;
*) echo "Usage: $0 preview | live --yes | wait [environment]" >&2; exit 1;;
esac
