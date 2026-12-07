#!/usr/bin/env bash
# Sets up a build's worktree: a sibling folder StarWake-<slug> on a new branch <branch> cut from current origin/main,
# with dependencies installed and the commit identity set. Run from any checkout of the repo.
#
#   scripts/new-build.sh <branch> [slug]      e.g. scripts/new-build.sh ground-shields gshields
set -euo pipefail
branch="${1:?usage: scripts/new-build.sh <branch> [slug]}"
slug="${2:-$branch}"
root="$(git rev-parse --show-toplevel)"
dir="$(dirname "$root")/StarWake-$slug"
git -C "$root" fetch -q origin
git -C "$root" worktree add -q -b "$branch" "$dir" origin/main
cd "$dir"
git config user.name PlanetPuffer
git config user.email "$(git log -1 --format=%ae origin/main)"
npm ci --silent
echo "$dir"
