# Sourced by scripts/land.sh and scripts/merge-pr.sh. GitHub does not honour .gitattributes' `merge=union`, so two PRs
# that only added lines to such a list read CONFLICTING there though they merge here (git 2.41 or later).
# Union is right only for added lines: it would bring back one a side deleted. Commits $1 and $2 clash without the
# attributes:
clashes_plain() { ! git --attr-source="$(git hash-object -t tree /dev/null)" merge-tree --write-tree "$1" "$2" >/dev/null; }
# Neither $2 nor $3 has deleted or changed a line of a union list (by $1's attributes) since they parted.
adds_only() {
  local base side added gone path
  base="$(git merge-base "$2" "$3")" || return 1
  for side in "$2" "$3"; do
    while read -r added gone path; do
      [ "$gone" = 0 ] || [ "$(git --attr-source="$1" check-attr merge -- "$path")" != "$path: merge: union" ] || return 1
    done < <(git diff --numstat --no-renames "$base" "$side")
  done
}
# True where $1 (main) and $2 (a PR's head) clash, merge by union, and neither has removed any line of such a list
# since they parted (even one far from the clash: on the safe side).
lists_only() {
  clashes_plain "$1" "$2" && git --attr-source="$1" merge-tree --write-tree "$1" "$2" >/dev/null && adds_only "$1" "$1" "$2"
}
