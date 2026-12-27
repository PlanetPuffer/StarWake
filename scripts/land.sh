#!/usr/bin/env bash
# Tests finished PRs together, as main will be with all of them in, and if everything passes merges them one by one.
# Like scripts/merge-pr.sh, which does the merging, it never decides to: the owner, or the coordinating session on the
# owner's say, runs it. Run from any checkout, in the background: a full suite is waited for.
#
#   scripts/land.sh <n> [<n> ...]     the PRs, in the order to merge them; each merges under its PR title
#
# It squashes each PR in turn onto a branch `land-<n>-<n>` cut from main, in a worktree of its own, runs the full suite
# on that (`npm run test:quick` first, then `npm run test:queue -- --remote`: GitHub, then the timing tests here), and tidies the branch and the worktree
# away however it ends. Nothing is merged unless all of them can be: not if merge-pr.sh would refuse one, two do not fit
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

# (Not local, as the trap reads them after `main` has ended: the branch and worktree it makes, and what it has made so far.)
name='' tree='' made='' pushed=''
tidy() {
  [ -z "$made" ] || { git worktree remove --force "$tree" 2>/dev/null || true; git branch -qD "$name" 2>/dev/null || true; }
  [ -z "$pushed" ] || git push -q origin --delete "$name" 2>/dev/null || true
}
trap tidy EXIT

main() {
  local root here n i mergeable branch oid from tested why merged='' heads=()
  [ $# -gt 0 ] || refuse 'usage: scripts/land.sh <n> [<n> ...]'
  for n in "$@"; do [[ "$n" =~ ^[0-9]+$ ]] || refuse "$n is no PR number"; done
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  root="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
  cd "$root"
  token="$(gh auth token --user PlanetPuffer)" || refuse 'no gh token for PlanetPuffer'
  name="land-$(IFS=-; echo "$*")"
  tree="$(dirname "$root")/StarWake-$name"
  can "$@"

  [ ! -e "$tree" ] && [ -z "$(git branch --list "$name")$(git ls-remote --heads origin "$name")" ] || refuse "$name is being landed already, or was left behind: look at $tree and the branch, here and on origin"
  made=1
  bash "$here/new-build.sh" "$name" "$name" >/dev/null
  from="$(git -C "$tree" rev-parse HEAD)"
  for n in "$@"; do
    IFS=$'\t' read -r mergeable branch oid < <(fields "$n") || refuse "cannot read PR #$n"
    heads+=("$oid")
    git -C "$tree" fetch -q origin "$branch"
    git -C "$tree" merge -q --squash "$oid" >/dev/null || refuse "PR #$n does not fit onto main with those before it: $(git -C "$tree" diff --name-only --diff-filter=U | tr '\n' ' ')"
    git -C "$tree" commit -qm "PR $n"
  done
  git -C "$tree" diff --quiet "$from" HEAD -- package-lock.json || (cd "$tree" && npm ci --silent)
  tested="$(git -C "$tree" rev-parse 'HEAD^{tree}')"
  # The files that take seconds, first: they fail here in two minutes what the suite would in fifteen.
  (cd "$tree" && npm run --silent test:quick) || refuse "the quick tests failed on $name (named above): nothing was merged"
  git -C "$tree" push -q -u origin "$name"
  pushed=1
  (cd "$tree" && npm run --silent test:queue -- --remote) || refuse "the suite failed on $name: nothing was merged"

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
    why="$(bash "$here/merge-pr.sh" "$n" "$(ghp pr view "$n" --json title --jq .title)" 2>&1)" || {
      [ "$(ghp pr view "$n" --json state --jq .state)" != MERGED ] || merged="$merged #$n" # it stopped after the merge itself
      refuse "stopped at PR #$n: $why"$'\n'"land: on main now:${merged:- none of them}.${merged:+ Main may hold what was not tested as it is: run its suite (gh workflow run tests.yml --ref main)}"
    }
    echo "$why"
    merged="$merged #$n"
  done
  [ "$(git rev-parse 'origin/main^{tree}')" = "$tested" ] || refuse "merged$merged, but main is not what was tested: run its suite (gh workflow run tests.yml --ref main)"
  echo 'land: main is exactly what was tested'
}

main "$@"; exit # read whole before it runs: a merge may change this file
