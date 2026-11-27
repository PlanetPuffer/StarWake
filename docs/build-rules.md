# Build rules

The rules every build session or agent follows on this repository. A build brief names its branch and its browser
port; everything else is here. See `docs/roadmap-status.md` for what is built and what is next.


You are working alone; nobody can answer questions. Make rulings, state them in the spec's Built section and your report, and carry on. Do not wait on the owner for anything (they are away): if something cannot be checked (a browser look, frame rate), say so plainly, add a backlog line for the owner to check it on the bench build, and continue.

- Repo: Starwake (Three.js 0.170, ES modules, esbuild, `node --test`), GitHub PlanetPuffer/StarWake, base branch `main`. You are in your own git worktree: `git fetch`, then create your branch from current `origin/main`.
- Setup: `npm ci` in the worktree. Never junction or symlink node_modules from the main checkout.
- Temp files go in your scratchpad directory, never /tmp.
- Commits: set repo-local identity `git config user.name PlanetPuffer` and the repo's existing PlanetPuffer email (`git log -1 --format=%ae origin/main`). No attribution or Co-Authored-By lines in commits or PR bodies.
- First push of a branch: `git push -q -u origin <branch>`.
- gh: always its own Bash command, `GH_TOKEN=$(gh auth token --user PlanetPuffer) gh ...`. Never combine gh with a heredoc or a push in one command. Never switch or touch the global gh account. PR bodies via `--body-file "$(cygpath -w <scratchpad file>)"`.
- Never commit `.claude/launch.json`.
- Browser: do not open, reload or touch any browser tab on ports 5173, 5182 or 5183, never use the preview tool's start-by-name, and never change saved tuning, quality or loadout storage there. A browser check is optional; if you do one, build and serve your own build on the port your brief names.
- Determinism: the sim is seeded via `createRng(seed).fork(label)`; keep it deterministic. Seeds from before the sides project may replay differently; that is accepted.
- Process: write a short implementation plan to `docs/superpowers/plans/` first, then build test-first (each test seen failing before the code that passes it), continuously. Targeted tests while building; the full suite (`npm test`) before review and after fixes. The harness bands (tests/curve*.js) must hold; if one cannot hold within the spec's shapes, prefer tuning a number the spec leaves to the builder over loosening a band, and record it. Never loosen a band the owner set without saying so prominently in your report.
- Working agreements: fix from the root, keep scope tight, state assumptions, delete dead code.
- Before merging: spawn a fresh `general-purpose` subagent on model opus to review the whole branch diff, giving it the code and the spec, not your conclusions. Treat findings as claims: verify each, fix confirmed ones with a test that failed first, say which you dismissed and why. Deferred minors go in `docs/backlog.md` under a new section for this PR.
- CHANGELOG.md: an entry under `## [Unreleased]` for anything a player would notice. Recommend the semver bump in the PR body; never edit version files.
- Add a "Built" section for this PR to its spec: what was built and every ruling.
- Merge: rebase on `origin/main` right before merging (other builds merge in parallel; resolve conflicts properly, keeping both sides' intent, and rerun the full suite), then `gh pr merge <n> --squash --delete-branch`. If a permission check blocks the PR or the merge, say so in your final report and stop; do not try another route.
- Final report: the PR link, what changed, how the owner tries it, the review's findings and what you fixed or dismissed, test count, semver recommendation, and anything the owner must decide.
- Servers: before your final report, stop every local server you started (dev server, static server, anything listening on a port) and confirm the port is free (`netstat -ano | grep LISTENING | grep :<port>` prints nothing). Never stop anything on ports 5173, 5182 or 5183: those are the owner's.
- Browser pane: it is shared between builds. Confirm your tab shows your own port before every browser step.
- Verify checklist: the owner cannot use a browser until about 2026-12-05. For everything your PR adds or changes that a player sees or feels and that you did not confirm in a browser, append a line to `docs/verify-checklist.md` under the fitting heading, in the same PR: what to look at and how to reach it (the debug key or steps). This replaces "add a backlog line for the owner to check it".
