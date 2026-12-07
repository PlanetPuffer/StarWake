# Changelog fragments

A PR records what a player will notice in its own file here, `changes/<branch>.md`, instead of editing
`CHANGELOG.md`. Parallel PRs then never conflict over the changelog. The format is the changelog's own, one or more
of these headings with entries under them:

```markdown
### Added

- **Bold one-line summary.** A sentence or two on what the player sees.

### Fixed

- **...**
```

Headings: Added, Changed, Fixed, Removed. When cutting a release, `node scripts/fold-changes.mjs` moves every fragment
into the top of `CHANGELOG.md`'s `## [Unreleased]` and deletes the fragments (`--dry` prints the result instead).
