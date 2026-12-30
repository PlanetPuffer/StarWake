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
# on that (on GitHub from the start, and here `npm run test:quick`, then the timing tests), and tidies the branch and the worktree
# away however it ends, stopped (Ctrl+C, a kill) too. Nothing is merged unless all of them can be: not if merge-pr.sh would refuse one, two do not fit
# together, a test fails, or a PR or main moves on meanwhile. If GitHub fails between two merges it says what went in and what is left.
#
# A PR may be stacked on one named before it, or on several: its branch holds that one's last commit, with what clashed settled
# there. It is tried and tested as scripts/restack.sh would leave it, and once the other is squashed its branch gets a merge
# of main whose files are those that were tested, pushed, and is squashed in its turn. So is one that GitHub would call
# CONFLICTING only over lists that merge here (scripts/lists.sh).
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lists.sh"

refuse() { echo "land: $*" >&2; exit 1; }
ghp() { GH_TOKEN="$token" gh "$@"; }
# What `gh` reads, asked again where GitHub does not answer.
ask() { local i; for i in 1 2 3; do ghp "$@" 2>/dev/null && return 0; sleep "${LAND_WAIT:-5}"; done; ghp "$@"; }
fields() { ask pr view "$1" --json mergeable,headRefName,headRefOid --jq '[.mergeable,.headRefName,.headRefOid]|@tsv'; }
# Waits a minute for GitHub to work out whether PR $1 fits, which it does afresh each time main moves. With $2, the head it
# is known to fit with: five, till GitHub says so of that head, as it can go on answering for the one before.
settled() {
  local i said
  for ((i = 0; i < (${2:+48} + 12); i++)); do
    said="$(fields "$1" 2>/dev/null)" || said=UNKNOWN # GitHub did not answer: not yet, then
    if [ -n "${2:-}" ]; then [[ "$said" != MERGEABLE*"$2" ]] || return 0; else [[ "$said" == UNKNOWN* ]] || return 0; fi
    sleep "${LAND_WAIT:-5}"
  done
}
# Refuses unless merge-pr.sh would take every one of the PRs.
can() {
  local n
  for n in "$@"; do
    settled "$n"
    [ "$(ask pr view "$n" --json isDraft --jq .isDraft)" = false ] || refuse "PR #$n is a draft: nothing was merged"
    bash "$here/merge-pr.sh" "$n" --dry >/dev/null || refuse "PR #$n cannot be merged: nothing was"
  done
}

holds() { git merge-base --is-ancestor "$2" "$1"; } # commit $1 holds commit $2
commit() { git -c user.name=PlanetPuffer -c user.email="$email" commit-tree "$@"; }
# Merges commit $2 into `tip`, for PR $1, or refuses, naming the files and the PRs of `heads` it clashes with.
join() {
  local out code=0 files m pair=''
  ! holds "$tip" "$2" || return 0
  out="$(git --attr-source="$from" merge-tree --write-tree --name-only --no-messages "$tip" "$2")" || code=$?
  if [ "$code" = 0 ] && clashes_plain "$tip" "$2" && ! adds_only "$from" "$tip" "$2"; then
    code=1 files="$(git diff --name-only "$(git merge-base "$tip" "$2")" "$2" -- | while read -r m; do [[ "$(git --attr-source="$from" check-attr merge -- "$m")" != *': union' ]] || echo "$m"; done)"
  elif [ "$code" = 1 ]; then
    files="$(tail -n +2 <<<"$out")"
  fi
  if [ "$code" = 0 ]; then tip="$(commit "$out" -p "$tip" -p "$2" -m "Merge main for PR #$1")"; return; fi
  [ "$code" = 1 ] || refuse "cannot try PR #$1 on main (git merge-tree, exit $code): was it just pushed to?"
  for ((m = 0; m < ${#heads[@]}; m++)); do
    ! holds "$oid" "${heads[$m]}" || continue
    git --attr-source="$from" merge-tree --write-tree "$from" "$oid" >/dev/null || continue # it is main it does not fit
    ! git diff --name-only "$from...${heads[$m]}" | grep -qxF "$files" || pair="$pair PR #${prs[$m]}"
  done
  refuse "PR #$1 does not fit with${pair:- main}: $(tr '\n' ' ' <<<"$files")"
}

# Refuses where PR $1 and PR ${prs[$2]}, which it does not hold, share a commit that is not on main, nor in a PR it does hold, nor
# in one merged before whose squash both have: one is stacked on an older commit of the other, and squashed one after the
# other it would undo, unseen where nothing clashes, what the other has mended since.
apart() {
  local b k by both
  for b in $(git merge-base --all "$oid" "${heads[$2]}"); do
    ! holds "$from" "$b" || continue
    for ((k = 0; k < ${#heads[@]}; k++)); do ! holds "$oid" "${heads[$k]}" || ! holds "${heads[$k]}" "$b" || continue 2; done
    by="$(ask api "repos/{owner}/{repo}/commits/$b/pulls" --jq '.[]|select(.merged_at != null).merge_commit_sha')" || refuse "cannot ask GitHub which PRs hold ${b:0:8}"
    both=''
    for k in $by; do ! holds "$oid" "$k" || ! holds "${heads[$2]}" "$k" || both=1; done
    [ -n "$both" ] || refuse "PR #$1 and PR #${prs[$2]} share ${b:0:8}, but neither holds the other's last commit: merge the one's branch into the other's first, or scripts/restack.sh both where it is of a PR squashed since, or name the PR both are on before them"
  done
}

# Squashes each PR in turn onto origin's main, in git's objects alone (no worktree), and refuses at the first that does
# not fit. Sets `from` (main as read), `combined` (the commit with all of them in) and, for each, `heads` (the commit
# taken), `branches`, `squashes` (main with it in), `on` (the PRs it is stacked on) and `tips` (its branch as it is to be squashed).
fit() {
  local n m k mergeable branch oid tip under
  prs=("$@")
  git fetch -q origin main
  from="$(git rev-parse origin/main)"
  email="$(git log -1 --format=%ae "$from")"
  combined="$from" heads=()
  for n in "$@"; do
    IFS=$'\t' read -r mergeable branch oid < <(fields "$n") || refuse "cannot read PR #$n"
    git fetch -q origin "$branch"
    tip="$oid" under=''
    for ((m = 0; m < ${#heads[@]}; m++)); do
      ! holds "${heads[$m]}" "$oid" || refuse "PR #$n is held by PR #${prs[$m]}: name it before that one"
      holds "$oid" "${heads[$m]}" || { apart "$n" "$m"; continue; }
      for ((k = 0; k < ${#heads[@]}; k++)); do # one held by another it holds comes with that one
        [ "$k" = "$m" ] || ! holds "$oid" "${heads[$k]}" || ! holds "${heads[$k]}" "${heads[$m]}" || continue 2
      done
      under="$under #${prs[$m]}"
      join "$n" "${tips[$m]}"
      join "$n" "${squashes[$m]}^"
      tip="$(commit "$tip^{tree}" -p "$tip" -p "${squashes[$m]}" -m "Merge main for PR #$n")" # it holds all that squash does
    done
    if [ -n "$under" ]; then join "$n" "$combined"; else tip="$combined"; join "$n" "$oid"; fi
    combined="$(commit "$tip^{tree}" -p "$combined" -m "PR $n")"
    [ -n "$under" ] || tip="$oid"
    heads+=("$oid") branches+=("$branch") tips+=("$tip") squashes+=("$combined") on+=("$under")
  done
}
# Once those that PR $1 (the $2th) is stacked on are on main: merges main into its branch with the files that were tested, in its worktree
# and on origin. Main is the commit looked at after the last merge, not what origin's is by now: these files hold no more
# than that, and would undo what else came. Sets `oid`, its new head.
restack() {
  local branch="${branches[$2]}" home # (not `tree`: `tidy` removes that, and would see this one)
  home="$(git worktree list --porcelain | awk -v ref="branch refs/heads/$branch" '/^worktree /{w=substr($0,10)} $0==ref{print w}')"
  [ -n "$home" ] || refuse "PR #$1 has no worktree to merge main into.$(halfway)"
  oid="$(commit "${squashes[$2]}^{tree}" -p "${heads[$2]}" -p "$now" -m "Merge main${on[$2]:+, with$(sed 's/ #/ PR #/g' <<<"${on[$2]}") in it}")"
  git -C "$home" merge -q --ff-only "$oid" || refuse "$home moved on from what was tested of PR #$1: it could not be merged with main.$(halfway)"
  git push -q origin "$oid:refs/heads/$branch" || refuse "$home is merged with main, but not pushed: look whether $branch moved on, and push it.$(halfway)"
}

# (Not local, as the traps read them: the branch and worktree it makes, what it has made so far, what runs and what is merged.)
name='' tree='' made='' pushed='' running='' merged='' merging='' left='' said=''
tidy() {
  trap '' INT TERM HUP
  local run
  [ -z "$pushed" ] || for run in $(ghp run list --branch "$name" --json databaseId,status --jq '.[]|select(.status!="completed").databaseId' 2>/dev/null); do ghp run cancel "$run" >/dev/null 2>&1 || true; done
  [ -z "$made" ] || { git worktree remove --force "$tree" 2>/dev/null || true; git branch -qD "$name" 2>/dev/null || true; }
  [ -z "$pushed" ] || git push -q origin --delete "$name" 2>/dev/null || true
  [ -z "$said" ] || { grep '^near its limit:' "$said" || true; rm -f "$said"; } # last, however it ended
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
  [ -z "$running" ] || { kill -TERM "$running" && wait "$running"; } 2>/dev/null || true
  echo "land: stopped.${merged:+ On main now:$merged. Left:$left.}${merging:+ PR #$merging was being merged: look whether it went in.}" >&2 || true
  exit "$1"
}
trap 'stop 129' HUP; trap 'stop 130' INT; trap 'stop 143' TERM

went() { merged="$merged #$1" merging='' left="${left# #$1}"; }
halfway() {
  echo
  echo "land: on main now:${merged:- none of them}. Left:${left:- none}.${merged:+ Main may hold what was not tested as it is: run its suite (gh workflow run tests.yml --ref main). One left that is stacked on one that went in: scripts/restack.sh}"
}

main() {
  local root here n i mergeable branch oid from email combined now why state prs heads=() branches=() tips=() squashes=() on=() dry='' bad=0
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
    for ((i = 0; i < $#; i++)); do [ -z "${on[$i]}" ] || echo "PR #${prs[$i]} is stacked on${on[$i]}"; done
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
  pushed=1
  git -C "$tree" push -q -u origin "$name"
  ghp workflow run tests.yml --ref "$name" >/dev/null # test:queue below takes up this run
  for ((i = 0; i < 12; i++)); do # till it is there to be found, by test:queue and by `tidy`
    [ -z "$(ghp run list --branch "$name" --json databaseId --jq '.[].databaseId')" ] || break
    sleep "${LAND_WAIT:-5}"
  done
  # Meanwhile the files that take seconds: they fail here in two minutes what the suite would in fifteen, and `tidy` ends it.
  within npm run --silent test:quick || refuse "the quick tests failed on $name (named above): nothing was merged"
  said="$(mktemp)"
  local code=0
  within npm run --silent test:queue -- --remote >"$said" || code=$?
  cat "$said"
  [ "$code" = 0 ] || refuse "the suite failed on $name: nothing was merged"

  i=0
  for n in "$@"; do
    IFS=$'\t' read -r mergeable branch oid < <(fields "$n") || refuse "cannot read PR #$n: nothing was merged"
    [ "$oid" = "${heads[$i]}" ] || refuse "PR #$n has a new commit since it was tested: nothing was merged"
    i=$((i + 1))
  done
  [ "$(git ls-remote origin refs/heads/main | cut -f1)" = "$from" ] || refuse 'main moved since they were tested: nothing was merged, land them again'
  can "$@"
  left="$(printf ' #%s' "$@")" now="$from"
  for ((i = 0; i < $#; i++)); do
    n="${prs[$i]}" oid="${heads[$i]}"
    if [ -n "${on[$i]}" ] || lists_only "$now" "$oid"; then restack "$n" "$i"; fi
    settled "$n" "$oid"
    merging="$n"
    why="$(bash "$here/merge-pr.sh" "$n" --head="$oid" 2>&1)" || {
      state="$(ask pr view "$n" --json state --jq .state)" || refuse "stopped at PR #$n: $why$(halfway)"$'\n'"land: GitHub does not say whether PR #$n went in: look"
      [ "$state" != MERGED ] || went "$n" # it stopped after the merge itself
      refuse "stopped at PR #$n: $why$(halfway)"
    }
    echo "$why"
    went "$n"
    now="$(git rev-parse origin/main)"
    [ "$(git rev-parse "$now^{tree}")" = "$(git rev-parse "${squashes[$i]}^{tree}")" ] || refuse "PR #$n is merged, but main is not what was tested.$(halfway)"
  done
  echo 'land: main is exactly what was tested'
}

main "$@"; exit # read whole before it runs: a merge may change this file
