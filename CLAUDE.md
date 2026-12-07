# Starwake

A browser space shooter: Three.js 0.170, ES modules, esbuild, `node --test`. GitHub `PlanetPuffer/StarWake`, base
branch `main`. This file is loaded into every Claude session on this repository, on any computer; keep it current
when the way of working changes (edit it in a PR like any other file).

## Commands

- `npm ci`: install (in every worktree; never symlink node_modules from another checkout).
- `npm run build`: builds `dist/starwake.html`.
- `node serve.mjs`: serves the build (`PORT=<n>` to pick the port).
- `node --test tests/<file>.test.js`: one test file. Use targeted files while working.
- `npm test`: the full suite, about 10 minutes and over 4,000 tests. Always run it in the background.
- `node tests/tools/squadmix.mjs`: checks every reachable squad mix against the wave-sizing rule (see that file).
- `node scripts/fold-changes.mjs`: folds `changes/*.md` fragments into `CHANGELOG.md` (see `changes/README.md`).

## Where the state lives (read these, not old chats)

- `docs/roadmap-status.md`: what is built, what is building, the **queue** the owner approved (in order), and what
  is open with the owner. The first thing a new coordinating session reads.
- `docs/build-rules.md`: the rules every build follows, with its tiers. A build agent reads it first.
- `docs/superpowers/specs/`: designs, each with a "Built" section per merged PR. `docs/superpowers/plans/`: plans.
- `docs/backlog.md`: deferred findings and older owner questions. `docs/verify-checklist.md`: things for the owner
  to look at in a browser. `docs/feature-ideas.md`: the owner's picks.

## Two roles

**The coordinating session** (talks to the owner):

- Designs with the owner, writes or commissions specs, dispatches builds, verifies their PRs, and merges only when
  the owner says so (squash), then pulls `main`, rebuilds, and removes the build's worktree and branch.
- One build agent per PR, each in its own git worktree cut from current `origin/main`, with its own browser port.
  Brief it with `docs/build-brief.md` filled in; never retell `docs/build-rules.md` in the brief.
- Every brief says **DO NOT MERGE**: the agent opens its PR and stops.
- Verify an agent's report before relaying it (open the diff, check the tests and the PR exist). A report is a
  claim, not proof.
- Three to five builds at once. Past that they spend their time rebasing each other (most touch `src/sim/run.js`,
  `world.js`, `ai.js` and `tests/curvekit.js`), and the owner's usage limit runs out.
- Record every owner decision in `docs/roadmap-status.md` (or the spec) in a PR, not only in chat or local memory:
  the next session may be on another computer.
- When the conversation grows long (summarised once already, or the context is mostly full), finish the current
  step, make sure the roadmap queue is current, and tell the owner to start a fresh session. The repository carries
  everything a new session needs.

**A build agent** (one PR): follows `docs/build-rules.md`.

## Spending tokens well

- **Pick the build tier** (defined in `docs/build-rules.md`): *small* for a bug fix, a tuning change, a UI tweak or
  a doc; *full* for a new system, anything that moves the difficulty harness, or a spec's PR. Say the tier in the
  brief.
- **Pick the model:** Sonnet for small builds, specs reviews and code reviewers on small builds; Opus for full builds
  and their reviewers, and for anything touching balance (`src/sim/`, the curve harness).
- **Brief narrowly:** name the spec file and the section(s) the build needs, the files likely touched, and what
  done looks like. Do not paste specs or code into briefs; the agent reads them.
- **Use the tools in the repo** instead of rebuilding them in a scratchpad: `scripts/new-build.sh` (worktree,
  branch, `npm ci`), `tests/tools/squadmix.mjs`, `scripts/fold-changes.mjs`.
- **Changelog fragments:** builds write `changes/<branch>.md`, not `CHANGELOG.md` directly, so parallel PRs do not
  conflict. Fold them when cutting a release.
- **Do not poll.** Background agents and `npm test` notify when done.

## Rules that never bend

- Never loosen a difficulty band the owner set (`tests/curve*.js`, `tests/squadbands.js`). If one cannot hold, stop
  and report.
- Keep the sim deterministic: seed via `createRng(seed).fork(label)`.
- Commits as `PlanetPuffer` (the repo's existing email: `git log -1 --format=%ae origin/main`), with no attribution,
  "Generated with" or Co-Authored-By lines in commits or PR bodies.
- `gh` always as its own command with `GH_TOKEN=$(gh auth token --user PlanetPuffer) gh ...`; never change the
  global gh account.
- Never commit `.claude/launch.json` or anything under `.claude/`.
- Ports **5173, 5182 and 5183 are the owner's**: never open, reload, stop or serve on them. Give each build its own
  port (5190 and up).
- Stop every server you started before reporting.

## Debug keys

`window.starwake` in the browser console (sim, view, gfx, run, progress; `advance(seconds)` steps and draws one frame
when the tab is throttled). Keys: I invincible, N next sector, L surface and biome cycle, Y territory, Shift+X,
Shift+Z, Shift+H, Shift+B. More in `docs/roadmap-status.md`.
