#!/usr/bin/env bash
# Tests finished PRs together, as main will be with all of them in, and if everything passes merges them one by one.
# Like scripts/merge-pr.sh, which does the merging, it never decides to: the owner, or the coordinating session on the
# owner's say, runs it. Run from any checkout, in the background: a full suite is waited for.
#
#   scripts/land.sh <n> [<n> ...]     the PRs, in the order to merge them; each merges under its PR title
#   scripts/land.sh --dry <n> ...     only says, in seconds, whether each can merge and whether they fit onto main one
#                                     after another; nothing is made, run or merged
#
# It squashes each PR in turn onto a branch `land-<n>-<n>` cut from main, in a worktree of its own, runs the full suite
# on that (`npm run test:quick` first, then `npm run test:queue -- --remote`: GitHub, and meanwhile the timing tests here), and tidies the branch and the worktree
# away however it ends, stopped (Ctrl+C, a kill) too. Nothing is merged unless all of them can be: not if merge-pr.sh would refuse one, two do not fit
# together, a test fails, or a PR or main moves on meanwhile. If GitHub fails between two merges it says what went in.
set -euo pipefail

refuse() { echo "land: $*" >&2; exit 1; }
ghp() { GH_TOKEN="$token" gh "$@"; }
fields() { ghp pr view "$1" --json mergeable,headRefName,headRefOid --jq '[.mergeable,.headRefName,.headRefOid]|@tsv'; }
# Waits for GitHub to work out whether PR $1 fits, which it does afresh each time main moves.
settled() { local i; for i in 1 2 3 4 5 6 7 8 9 10 11 12; do [[ "$(fields "$1")" == UNKNOWN* ]] || return 0; sleep "${LAND_WAIT:-5}"; done; }
# Refuses unless merge-pr.sh would take every one of the PRs.
can() {
  local n
  for n in "$@"; do
    settled "$n"
    [ "$(ghp pr view "$n" --json isDraft --jq .isDraft)" = false ] || refuse "PR #$n is a draft: nothing was merged"
    bash "$here/merge-pr.sh" "$n" --dry >/dev/null || refuse "PR #$n cannot be merged: nothing was"
  done
}

# Squashes each PR in turn onto origin's main, in git's objects alone (no worktree), and refuses, naming the pair and
# the files, at the first that does not fit. Sets `from` (main as read), `combined` (the commit with all of them in) and
# `heads` (the commit taken of each).
fit() {
  local n m email mergeable branch oid out code files pair
  git fetch -q origin main
  from="$(git rev-parse origin/main)"
  email="$(git log -1 --format=%ae "$from")"
  combined="$from" heads=()
  for n in "$@"; do
    IFS=$'\t' read -r mergeable branch oid < <(fields "$n") || refuse "cannot read PR #$n"
    git fetch -q origin "$branch"
    code=0
    out="$(git merge-tree --write-tree --name-only --no-messages "$combined" "$oid")" || code=$?
    if [ "$code" = 1 ]; then
      files="$(tail -n +2 <<<"$out")" pair=''
      if git merge-tree --write-tree "$from" "$oid" >/dev/null; then # else it is main it does not fit
        for ((m = 0; m < ${#heads[@]}; m++)); do
          ! git diff --name-only "$from...${heads[$m]}" | grep -qxF "$files" || pair="$pair PR #${@:m+1:1}"
        done
      fi
      refuse "PR #$n does not fit with${pair:- main}: $(tr '\n' ' ' <<<"$files")"
    fi
    [ "$code" = 0 ] || refuse "cannot try PR #$n on main (git merge-tree, exit $code): was it just pushed to?"
    combined="$(git -c user.name=PlanetPuffer -c user.email="$email" commit-tree "$out" -p "$combined" -m "PR $n")"
    heads+=("$oid")
  done
}

# (Not local, as the traps read them: the branch and worktree it makes, what it has made so far, what runs and what is merged.)
name='' tree='' made='' pushed='' running='' merged='' merging=''
tidy() {
  [ -z "$made" ] || { git worktree remove --force "$tree" 2>/dev/null || true; git branch -qD "$name" 2>/dev/null || true; }
  [ -z "$pushed" ] || git push -q origin --delete "$name" 2>/dev/null || true
}
trap tidy EXIT
# Runs a command in the worktree, in the background, as bash hears a signal only between two commands or in a `wait`.
within() {
  local code=0
  (cd "$tree" && exec "$@") & running=$!
  wait "$running" || code=$?
  running=''
  return "$code"
}
# Ends what runs, then this, exit $1; `tidy` is not cut short by a second signal.
stop() {
  trap '' INT TERM HUP
  local run
  [ -z "$running" ] || { kill -TERM "$running" && wait "$running"; } 2>/dev/null || true
  [ -z "$pushed" ] || for run in $(ghp run list --branch "$name" --json databaseId,status --jq '.[]|select(.status!="completed").databaseId' 2>/dev/null); do ghp run cancel "$run" >/dev/null 2>&1 || true; done
  echo "land: stopped.${merged:+ On main now:$merged.}${merging:+ PR #$merging was being merged: look whether it went in.}" >&2 || true
  exit "$1"
}
trap 'stop 129' HUP; trap 'stop 130' INT; trap 'stop 143' TERM

main() {
  local root here n i mergeable branch oid from combined tested why heads=() dry='' bad=0
  [ "${1:-}" != --dry ] || { dry=1; shift; }
  [ $# -gt 0 ] || refuse 'usage: scripts/land.sh [--dry] <n> [<n> ...]'
  for n in "$@"; do [[ "$n" =~ ^[0-9]+$ ]] || refuse "$n is no PR number"; done
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  root="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
  cd "$root"
  token="$(gh auth token --user PlanetPuffer)" || refuse 'no gh token for PlanetPuffer'
  if [ -n "$dry" ]; then
    for n in "$@"; do
      if why="$(can "$n" 2>&1)"; then echo "PR #$n can merge"; else echo "$why"; bad=1; fi
    done
    fit "$@"
    echo 'land: they fit onto main, one after another'
    return "$bad"
  fi
  name="land-$(IFS=-; echo "$*")"
  tree="$(dirname "$root")/StarWake-$name"
  can "$@"
  fit "$@"

  [ ! -e "$tree" ] && [ -z "$(git branch --list "$name")$(git ls-remote --heads origin "$name")" ] || refuse "$name is being landed already, or was left behind: look at $tree and the branch, here and on origin"
  made=1
  bash "$here/new-build.sh" "$name" "$name" >/dev/null
  git -C "$tree" reset -q --hard "$combined"
  git -C "$tree" diff --quiet "$from" HEAD -- package-lock.json || (cd "$tree" && npm ci --silent)
  tested="$(git rev-parse "$combined^{tree}")"
  # The files that take seconds, first: they fail here in two minutes what the suite would in fifteen.
  within npm run --silent test:quick || refuse "the quick tests failed on $name (named above): nothing was merged"
  git -C "$tree" push -q -u origin "$name"
  pushed=1
  within npm run --silent test:queue -- --remote || refuse "the suite failed on $name: nothing was merged"

  i=0
  for n in "$@"; do
    IFS=$'\t' read -r mergeable branch oid < <(fields "$n") || refuse "cannot read PR #$n: nothing was merged"
    [ "$oid" = "${heads[$i]}" ] || refuse "PR #$n has a new commit since it was tested: nothing was merged"
    i=$((i + 1))
  done
  [ "$(git ls-remote origin refs/heads/main | cut -f1)" = "$from" ] || refuse 'main moved since they were tested: nothing was merged, land them again'
  can "$@"
  for n in "$@"; do
    settled "$n"
    merging="$n"
    why="$(bash "$here/merge-pr.sh" "$n" 2>&1)" || {
      [ "$(ghp pr view "$n" --json state --jq .state)" != MERGED ] || merged="$merged #$n" # it stopped after the merge itself
      refuse "stopped at PR #$n: $why"$'\n'"land: on main now:${merged:- none of them}.${merged:+ Main may hold what was not tested as it is: run its suite (gh workflow run tests.yml --ref main)}"
    }
    echo "$why"
    merged="$merged #$n" merging=''
  done
  [ "$(git rev-parse 'origin/main^{tree}')" = "$tested" ] || refuse "merged$merged, but main is not what was tested: run its suite (gh workflow run tests.yml --ref main)"
  echo 'land: main is exactly what was tested'
}

main "$@"; exit # read whole before it runs: a merge may change this file
