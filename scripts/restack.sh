#!/usr/bin/env bash
# For a branch stacked on a PR that has since been squashed into main: merging main would show false clashes, as git
# does not know the squash holds what the branch already has. This merges main up to the squash, records the squash as
# merged (keeping the branch's files), then merges the rest of origin/main. Resolve what clashes, and run it again.
#
#   scripts/restack.sh <worktree> <squash commit>
set -euo pipefail
refuse() { echo "restack: $*" >&2; exit 1; }
[ $# -eq 2 ] || refuse 'usage: scripts/restack.sh <worktree> <squash commit>'
cd "$1"
[ -z "$(git status --porcelain --untracked-files=no)" ] || refuse 'uncommitted changes, or a merge under way'
git fetch -q origin main
squash="$(git rev-parse --verify -q "$2^{commit}")" || refuse "no commit $2"
git merge-base --is-ancestor "$squash" origin/main || refuse "$2 is not on origin/main"
n="$(git log -1 --format=%s "$squash" | sed -n 's/.*(#\([0-9][0-9]*\))$/\1/p')"
[ -n "$n" ] || refuse "$2 names no PR: not a squash of one"
git fetch -q origin "refs/pull/$n/head"
base="$(git rev-parse FETCH_HEAD)"
git merge-base --is-ancestor "$base" HEAD || refuse "this branch does not hold the last commit of PR #$n (${base:0:8}): merge it first"
# Keeping the branch's files is only right if the squash brought nothing but what that commit holds.
[ "$(git merge-tree --write-tree "$squash^" "$base" | head -1)" = "$(git rev-parse "$squash^{tree}")" ] || refuse "the squash of PR #$n is not that commit merged: merge by hand"
merge() { git merge -q --no-edit "$@" || refuse "clashes, resolve, commit and run again: $(git diff --name-only --diff-filter=U | tr '\n' ' ')"; }
merge "$squash^"
merge -s ours "$squash"
merge origin/main
echo "restack: origin/main is in, past PR #$n"
