#!/usr/bin/env bash
# Tests finished PRs together, as main will be with all of them in, and if everything passes merges them one by one.
# Like scripts/merge-pr.sh, which does the merging, it never decides to: the owner, or the coordinating session on the
# owner's say, runs it. Run from any checkout, in the background: a full suite is waited for.
#
#   scripts/land.sh <n> [<n> ...]     the PRs, in the order to merge them; each merges under its PR title
#
# It squashes each PR in turn onto a branch `land-<n>-<n>` cut from main, in a worktree of its own, runs the full suite
# on that (`npm run test:queue -- --remote`: GitHub, then the timing tests here), and tidies the branch and the worktree
# away however it ends. Nothing is merged if two do not fit together, a test fails, or a PR gets a new commit meanwhile.
# If main moves meanwhile they are still merged, if they fit, and it says to run main's suite again.
set -euo pipefail

refuse() { echo "land: $*" >&2; exit 1; }
ghp() { GH_TOKEN="$token" gh "$@"; }
fields() { ghp pr view "$1" --json state,mergeable,headRefName,headRefOid,baseRefName --jq '[.state,.mergeable,.headRefName,.headRefOid,.baseRefName]|@tsv'; }

main() {
  local root here n i state mergeable branch oid base from tested heads=()
  [ $# -gt 0 ] || refuse 'usage: scripts/land.sh <n> [<n> ...]'
  for n in "$@"; do [[ "$n" =~ ^[0-9]+$ ]] || refuse "$n is no PR number"; done
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  root="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
  cd "$root"
  token="$(gh auth token --user PlanetPuffer)" || refuse 'no gh token for PlanetPuffer'
  name="land-$(IFS=-; echo "$*")"
  tree="$(dirname "$root")/StarWake-$name"

  [ ! -e "$tree" ] && ! git show-ref -q --verify "refs/heads/$name" || refuse "$name is already being landed (or was left behind: remove $tree and its branch)"
  # (name and tree are not local: the trap reads them after this function has ended)
  trap 'git worktree remove --force "$tree" 2>/dev/null || true; git branch -qD "$name" 2>/dev/null || true; git push -q origin --delete "$name" 2>/dev/null || true' EXIT
  bash "$here/new-build.sh" "$name" "$name" >/dev/null
  from="$(git -C "$tree" rev-parse HEAD)"
  for n in "$@"; do
    IFS=$'\t' read -r state mergeable branch oid base < <(fields "$n") || refuse "cannot read PR #$n"
    [ "$state" = OPEN ] || refuse "PR #$n is $state, not OPEN"
    [ "$base" = main ] || refuse "PR #$n is into $base, not main"
    heads+=("$oid")
    git -C "$tree" fetch -q origin "$branch"
    git -C "$tree" merge -q --squash "$oid" >/dev/null || refuse "PR #$n does not fit onto main with those before it: $(git -C "$tree" diff --name-only --diff-filter=U | tr '\n' ' ')"
    git -C "$tree" commit -qm "PR $n"
  done
  tested="$(git -C "$tree" rev-parse 'HEAD^{tree}')"
  git -C "$tree" push -q -u origin "$name"
  (cd "$tree" && npm run --silent test:queue -- --remote) || refuse "the suite failed on $name: nothing was merged"

  i=0
  for n in "$@"; do
    IFS=$'\t' read -r state mergeable branch oid base < <(fields "$n")
    [ "$oid" = "${heads[$i]}" ] || refuse "PR #$n has a new commit since it was tested: nothing was merged"
    i=$((i + 1))
  done
  for n in "$@"; do
    for i in 1 2 3 4 5 6 7 8 9 10 11 12; do # GitHub works out afresh whether it fits each time main moves
      IFS=$'\t' read -r state mergeable branch oid base < <(fields "$n")
      [ "$mergeable" = UNKNOWN ] || break
      sleep "${LAND_WAIT:-5}"
    done
    bash "$here/merge-pr.sh" "$n" "$(ghp pr view "$n" --json title --jq .title)"
  done
  if [ "$(git rev-parse 'origin/main^{tree}')" = "$tested" ]; then echo "land: main is exactly what was tested"
  else echo "land: main moved since $(git rev-parse --short "$from"), so it is not exactly what was tested: run its suite (gh workflow run tests.yml --ref main)"; fi
}

main "$@"; exit # read whole before it runs: a merge may change this file
