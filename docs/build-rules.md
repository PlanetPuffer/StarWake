# Build rules

The rules every build session or agent follows on this repository. A build brief (`docs/build-brief.md`) names the
goal, its tier, its branch and its browser port; everything else is here. See `CLAUDE.md` for the commands and
`docs/roadmap-status.md` for what is built and what is next.

## Tiers

The brief names one. When unsure, the coordinating session picks *full*.

- **Small**: a bug fix, a tuning change, a UI tweak, a doc or a spec. No plan file (a few lines in the PR body
  instead). Test-first still. Targeted tests while working; the full suite runs as the PR lands. The review is a fresh `starwake-reviewer` on model **sonnet**, or none for a
  doc-only or spec-only PR. No spec "Built" section unless the PR builds part of a spec.
- **Full**: a new system, a spec's PR, or anything that moves the difficulty harness. Everything below, with the
  review on model **opus**.

## Rules


You are working alone; nobody can answer questions. Make rulings, state them in the spec's Built section and your report, and carry on. Do not wait on the owner for anything (they are away): if something cannot be checked (a browser look, frame rate), say so plainly, add a backlog line for the owner to check it on the bench build, and continue.

- Repo: Starwake (Three.js 0.170, ES modules, esbuild, `node --test`), GitHub PlanetPuffer/StarWake, base branch `main`. You are in your own git worktree: `git fetch`, then create your branch from current `origin/main`.
- Setup: `scripts/new-build.sh <branch> <slug>` (worktree, branch, identity, `npm ci`), unless the brief already made
  the worktree. Never junction or symlink node_modules from the main checkout.
- Temp files go in your scratchpad directory, never /tmp.
- Commits: set repo-local identity `git config user.name PlanetPuffer` and the repo's existing PlanetPuffer email (`git log -1 --format=%ae origin/main`). No attribution or Co-Authored-By lines in commits or PR bodies.
- First push of a branch: `git push -q -u origin <branch>`.
- gh: always its own Bash command, `GH_TOKEN=$(gh auth token --user PlanetPuffer) gh ...`. Never combine gh with a heredoc or a push in one command. Never switch or touch the global gh account. PR bodies via `--body-file <scratchpad file>` (on Windows, `"$(cygpath -w <file>)"`).
- Never commit `.claude/launch.json`.
- Browser: do not open, reload or touch any browser tab on ports 5173, 5182 or 5183, never use the preview tool's start-by-name, and never change saved tuning, quality or loadout storage there. To check a look, first use `npm run shot -- <scenario>` (headless, its own port, PNGs in `shots/`; see `CLAUDE.md`), and add a scenario to `scripts/shot-scenarios.mjs` when yours is missing; read the PNGs. The shared browser is for what a still cannot show (feel, motion). A browser check is optional; if you do one, build and serve your own build on the port your brief names.
- Before you open the PR, `npm run test:quick` passes: the quick files, among them ones you would not think to run.
- The full suite is run as your PR lands, by the coordinating session (`scripts/land.sh`), together with other finished
  PRs: do not start one. Hand over with every test your change can reach green: the files you touched, those that cover
  what you touched (grep for who imports it), the difficulty bands (`tests/curve*.js`) if you moved a number a fight feels, and
  the timing tests (`tests/*perf.test.js`) if you added per-frame work, by `npm run t -- ...`; name them in the PR.
  Leave `scripts/test-times.json` as it is: a new test's time is a guess until the coordinating session refreshes them all.
  If the suite then finds a failure of yours, it comes back to you. Long measurements (many seeds or fights) run on GitHub with `npm run remote` (see
  `CLAUDE.md`); this machine is for focused tests. Never wait or poll for a quiet machine, and never run `npm test` beside another build's.
- A failure seen only on GitHub is reproduced on its Node before it is mended: `npx node@22.23.5 --test tests/<name>.test.js`
  (GitHub's is the one in `.github/workflows/tests.yml`; a figure of memory or time may differ from this computer's).
- Waiting: run the slow command itself in the background and let its finish notify you (one of over four minutes is not
  waited for: it ends your part, see `docs/build-brief.md`). Never loop on `pgrep -f <pattern>`: the
  loop's own command line often matches it, and it never ends (16 such loops ran for a day). Any loop that waits has a limit.
  Before you report, stop every server, browser and waiting command you started.
- Never print whole command lines of processes (`ps` with arguments): they hold secrets.
- Determinism: the sim is seeded via `createRng(seed).fork(label)`; keep it deterministic. Seeds from before the sides project may replay differently; that is accepted.
- Solid and drawn agree: everything the sim makes solid is drawn, and what is drawn as solid is solid.
- Replacing an old place, ship or sound: first list what it has, then show each of those again in the new one.
- Seeds: a fight measured over 24 seeds can hide or invent a fault, and even 144 cannot show a gain of 5 in 100.
- A test red because its premise changed (more vehicles, another planet) is given the premise by hand; what it checks
  stays, and is seen failing.
- A new name in a long function can hide an import (a local `const works` did, and a battle threw): grep the file for it.
- Squad numbers: after changing a mate's numbers (Training, the Wing kit, `MATE_LEVEL`, squadron perks), run
  `node tests/tools/squadmix.mjs <side> [0|1]` for each side, with and without a capital, before you hand over.
- Process (full tier): write a short implementation plan to `docs/superpowers/plans/` first, then build test-first (each test seen failing before the code that passes it), continuously. Targeted tests while building; the full suite runs as the PR lands. The harness bands (tests/curve*.js) must hold; if one cannot hold within the spec's shapes, prefer tuning a number the spec leaves to the builder over loosening a band, and record it. Never loosen a band the owner set without saying so prominently in your report.
- Tools: if you write a script or check and use it more than once, commit it (`scripts/` or `tests/tools/`, with a
  header comment) and add it to `docs/tools.md`, beside the tools of its subject, not to `CLAUDE.md`. If you hit a rule that is missing or wrong in `CLAUDE.md` or
  here, fix it in your PR and say so in your report.
- Computer only (the owner, 25 December 2026): keyboard and mouse, desktop windows; no phone or touch work or checks. What the
  code already has for phones stays unless it gets in the way.
- Performance: anything adding per-frame work (meshes, particles, shaders, post-processing, per-ship AI) must keep
  the perf tests green; for a large change run `npm run bench` and put the numbers in the PR. Never raise a perf
  baseline without saying why. Reuse geometry and materials, pool short-lived objects, no allocations in the frame
  loop.
- Working agreements: fix from the root, keep scope tight, state assumptions, delete dead code.
- Before opening the PR: spawn a fresh `starwake-reviewer` (where the computer has no such type, a `general-purpose` subagent) on the tier's model to review the whole branch diff, giving it the code and the spec, not your conclusions, with the diff set out by area. One fresh review a PR; a second look checks only the fixes. Treat findings as claims: verify each, fix confirmed ones with a test that failed first, say which you dismissed and why. Deferred minors go in `docs/backlog.md` under a new section for this PR.
- Changelog: for anything a player would notice, write `changes/<branch>.md` (see `changes/README.md`); do not edit
  `CHANGELOG.md` itself. Recommend the semver bump in the PR body; never edit version files.
- Add a "Built" section for this PR to its spec: what was built and every ruling. Update the PR's line in
  `docs/roadmap-status.md` to "built in PR #n" if it has one.
- Merging: **a build never merges.** Rebase on `origin/main` before opening the PR (resolve conflicts keeping both
  sides' intent, rerun the touched tests), open it, and stop. The owner approves and the coordinating session merges
  (`scripts/land.sh`). If a permission check blocks the PR, say so and stop; do not try
  another route.
- Final report: at most 25 lines, in this order: the PR link; what works now; numbers against target; tests; what was
  not checked; questions for the owner. Everything else (what changed, how to try it, the review's findings and what was
  fixed or dismissed, the semver recommendation) goes in the PR body, which has a "Not checked" section.
- Servers: before your final report, stop every local server you started (dev server, static server, anything listening on a port) and confirm the port is free (`lsof -iTCP:<port> -sTCP:LISTEN` on macOS, `netstat -ano | grep LISTENING | grep :<port>` on
Windows, prints nothing). Never stop anything on ports 5173, 5182 or 5183: those are the owner's.
- Browser pane: it is shared between builds. Confirm your tab shows your own port before every browser step.
- Verify checklist: for everything your PR adds or changes that a player sees or feels and that you did not confirm in a browser, add a line in `docs/verify/<slug>.md` (see `docs/verify/README.md`), in the same PR: what to look at and how to reach it (the debug key or steps). This replaces "add a backlog line for the owner to check it".
