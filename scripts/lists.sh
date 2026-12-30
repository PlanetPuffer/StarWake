# Sourced by scripts/land.sh and scripts/merge-pr.sh. GitHub does not honour .gitattributes' `merge=union`, so two PRs
# that only added lines to such a list read CONFLICTING there though they merge here (git 2.41 or later).
# True where $1 (main) and $2 (a PR's head) clash without the attributes and not with main's.
lists_only() {
  ! git --attr-source="$(git hash-object -t tree /dev/null)" merge-tree --write-tree "$1" "$2" >/dev/null &&
    git --attr-source="$1" merge-tree --write-tree "$1" "$2" >/dev/null
}
