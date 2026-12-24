# Checklist fragments

A PR puts the things it wants the owner to check in a browser in its own file here, `docs/verify/<slug>.md`, instead
of editing `docs/verify-checklist.md`. Parallel PRs then never conflict over the list. Headings and items are the
checklist's own: what to look at, and how to reach it (the debug key or steps).

```markdown
## The thing built (branch-name)

- [ ] What to look at, and how to reach it.
```

The owner ticks an item or notes what was wrong, in its file. `docs/verify-checklist.md` holds the older items.
