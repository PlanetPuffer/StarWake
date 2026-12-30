#!/usr/bin/env bash
# Merges a build's PR and tidies up after it. It never decides to merge: the owner, or the coordinating session on the
# owner's say, runs it. Run from any checkout of the repository.
#
#   scripts/merge-pr.sh <n> [title] [--dry] [--head=<commit>]      --dry checks and says what it would do, changing nothing;
#                                                                  --head refuses unless the PR is at that commit
#
# The squash's subject is the title given, else the PR's, without a leading "DO NOT MERGE", "WIP" or "Draft".
#
# Refuses unless PR <n> is open, mergeable and into main, a worktree has its branch at the PR's head with nothing
# uncommitted, and the main checkout is on main. Then: squash, confirm MERGED, pull main in the main checkout, rebuild
# it, remove the worktree, delete the local and the remote branch. A step that fails stops the script there.
# One GitHub calls CONFLICTING only over lists that merge here (scripts/lists.sh) is taken: main is merged into its
# branch and pushed first.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lists.sh"

refuse() { echo "merge-pr: $*" >&2; exit 1; }
ghp() { GH_TOKEN="$token" gh "$@"; }
pr_fields() { ghp pr view "$n" --json state,mergeable,headRefName,headRefOid,baseRefName --jq '[.state,.mergeable,.headRefName,.headRefOid,.baseRefName]|@tsv'; }

# $1 without what says a PR is not to be merged yet, which would stay in main's history.
clean_title() {
  local title="$1" before='' tail='[[:space:]]*((:|—|–|-)[[:space:]]+)?(.*)$'
  local marked='^[[:space:]]*(\[(do not merge( yet)?|wip|draft)\]|\((do not merge( yet)?|wip|draft)\)|(do not merge( yet)?|wip|draft)[[:space:]]*(:|—|–|-[[:space:]]))'
  # Without brackets or a mark after them the words may be the title's own, so only in capitals are they cut.
  local shouted='^[[:space:]]*(DO NOT MERGE( YET)?|WIP)([[:space:]]+|$)'
  while [ "$title" != "$before" ]; do
    before="$title"
    shopt -s nocasematch
    [[ ! "$title" =~ $marked$tail ]] || title="${BASH_REMATCH[${#BASH_REMATCH[@]} - 1]}"
    shopt -u nocasematch
    [[ ! "$title" =~ $shouted$tail ]] || title="${BASH_REMATCH[${#BASH_REMATCH[@]} - 1]}"
  done
  printf '%s' "$title"
}

main() {
  local dry='' title='' want='' a
  n=''
  for a in "$@"; do
    case "$a" in
      --dry) dry=1 ;;
      --head=*) want="${a#--head=}" ;;
      -*) refuse "unknown option $a" ;;
      *) if [ -z "$n" ]; then n="$a"; elif [ -z "$title" ]; then title="$a"; else refuse 'too many arguments (quote the title)'; fi ;;
    esac
  done
  [[ "$n" =~ ^[0-9]+$ ]] || refuse 'usage: scripts/merge-pr.sh <n> [title] [--dry] [--head=<commit>]'

  local root state mergeable branch oid base tree on
  root="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
  cd "$root"
  token="$(gh auth token --user PlanetPuffer)" || refuse 'no gh token for PlanetPuffer'
  IFS=$'\t' read -r state mergeable branch oid base < <(pr_fields) || refuse "cannot read PR #$n"
  [ "$state" = OPEN ] || refuse "PR #$n is $state, not OPEN"
  [ -z "$want" ] || [ "$oid" = "$want" ] || refuse "PR #$n is at ${oid:0:7}, not ${want:0:7}: it has moved on"
  local clash=''
  if [ "$mergeable" = CONFLICTING ] && [ "$base" = main ] && git fetch -q origin main "$branch" && lists_only origin/main "$oid"; then clash=1; fi
  [ "$mergeable" = MERGEABLE ] || [ -n "$clash" ] || refuse "PR #$n is $mergeable, not MERGEABLE (UNKNOWN: GitHub is still working it out; try again)"
  [ "$base" = main ] || refuse "PR #$n is into $base, not main"
  on="$(git rev-parse --abbrev-ref HEAD)"
  [ "$on" = main ] || refuse "the main checkout is on $on, not main"
  tree="$(git worktree list --porcelain | awk -v ref="branch refs/heads/$branch" '/^worktree /{w=substr($0,10)} $0==ref{print w}')"
  [ -n "$tree" ] || refuse "no worktree has $branch"
  [ "$(git -C "$tree" rev-parse HEAD)" = "$oid" ] || refuse "the PR's head is ${oid:0:7}, $tree is at $(git -C "$tree" rev-parse --short HEAD): push or pull first"
  local loose
  loose="$(git -C "$tree" status --porcelain)"
  [ -z "$loose" ] || refuse "$tree is not clean:"$'\n'"$(head -5 <<<"$loose")"

  [ -n "$title" ] || title="$(ghp pr view "$n" --json title --jq .title)" || refuse "cannot read PR #$n's title"
  title="$(clean_title "$title")"
  [ -n "$title" ] || refuse "PR #$n's title says nothing but that it is not to be merged: give one"
  [[ "$title" == *"(#$n)"* ]] || title="$title (#$n)"

  if [ -n "$dry" ]; then
    echo "PR #$n passes: $branch at ${oid:0:7}. Would, in order:"
    [ -z "$clash" ] || echo "  merge main into $branch and push it (GitHub sees a clash in lists that merge here)"
    echo "  squash it as \"$title\" and confirm it is MERGED"
    echo "  pull main in $root and build it (npm run build)"
    echo "  remove the worktree $tree"
    echo "  delete branch $branch, here and on origin"
    return 0
  fi

  step=''
  trap 'code=$?; [ $code -eq 0 ] || echo "merge-pr: failed at: $step. The steps after it were not run." >&2' EXIT
  if [ -n "$clash" ]; then
    step='merge main into the branch'
    local kept
    kept="$(git --attr-source=origin/main merge-tree --write-tree origin/main "$oid")"
    oid="$(git -c user.name=PlanetPuffer -c user.email="$(git log -1 --format=%ae origin/main)" commit-tree "$kept" -p "$oid" -p origin/main -m 'Merge main')"
    git -C "$tree" merge -q --ff-only "$oid"
    git push -q origin "$oid:refs/heads/$branch"
    step='wait for GitHub to see the merge'
    local k
    for ((k = 0; k < 60; k++)); do
      [[ "$(pr_fields)" != *MERGEABLE*"$oid"* ]] || break
      sleep "${LAND_WAIT:-5}"
    done
  fi
  step='squash'
  ghp pr merge "$n" --squash --match-head-commit "$oid" --subject "$title"
  step='confirm MERGED'
  local i after=''
  for i in 1 2 3 4 5; do
    after="$(pr_fields | cut -f1)"
    [ "$after" = MERGED ] && break
    sleep 2
  done
  [ "$after" = MERGED ] || { echo "merge-pr: PR #$n reads $after" >&2; return 1; }
  step='pull main'
  local before
  before="$(git rev-parse HEAD)"
  git pull -q --ff-only origin main
  step='rebuild'
  if ! git diff --quiet "$before" HEAD -- package-lock.json; then npm ci --silent; fi
  npm run --silent build
  step='check nothing was committed meanwhile'
  [ "$(git rev-parse "refs/heads/$branch")" = "$oid" ] || { echo "merge-pr: $branch has commits the PR did not have; they are not merged" >&2; return 1; }
  step='remove the worktree'
  git worktree remove "$tree"
  step='delete the local branch'
  git branch -q -D "$branch"
  step='delete the remote branch'
  local found=0
  git ls-remote --exit-code --heads origin "$branch" >/dev/null || found=$?
  if [ "$found" -eq 0 ]; then
    git push -q --force-with-lease="$branch:$oid" origin ":$branch"
  elif [ "$found" -ne 2 ]; then # 2: already gone (GitHub deletes it when the repository is set to)
    return "$found"
  fi
  echo "merged PR #$n ($(git log -1 --format=%h) is main's head), rebuilt, removed $tree and $branch"
}

main "$@"; exit
