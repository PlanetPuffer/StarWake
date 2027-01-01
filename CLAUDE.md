# Starwake

A browser space shooter: Three.js 0.170, ES modules, esbuild, `node --test`. GitHub `PlanetPuffer/StarWake`, base
branch `main`. This file is loaded into every Claude session on this repository, on any computer; keep it current
when the way of working changes (edit it in a PR like any other file).

## Commands

- `npm ci`: install (in every worktree; never symlink node_modules from another checkout).
- `npm run build`: builds `dist/starwake.html`.
- `node serve.mjs`: serves the build (`PORT=<n>` to pick the port).
- `npm run t -- <files or patterns> [--test-name-pattern x]`: targeted tests while working: a summary, each failure in full, a log.
  Every test file of `t`, `test:quick` and `test:queue`, and every fight process of a tool in `tests/tools`, takes a slot of
  one pool for the whole machine (timing tests get it to themselves, a landing goes first), so never plain `node --test` beside other builds (`scripts/test-slots.mjs`).
- `npm run test:quick`: the test files of a few seconds (under 12 in `scripts/test-times.json`, GitHub's seconds), the new ones (stopped at 30 s), imports,
  run, shipshape, soundevents, mix and matchups (no timing tests or bands): run it
  before you open a PR. `scripts/land.sh` runs it too.
- `npm run test:queue`: the full suite (what `npm test` runs), about 10 minutes and over 4,000 tests, one at a time
  across every worktree on this machine, first come first served: **the way to run it on this
  machine** (in the background; never wait for a quiet machine yourself). Ten lines of result, the whole output in a
  log it names; a failed timing test is rerun once alone and reported as flaky. A test process gets an 8 GB heap, and a file that runs out of it or past 30 minutes
  fails by name instead of hanging the run. See `scripts/test-queue.mjs`.
- `npm run test:queue -- --remote`: the full suite on GitHub (`.github/workflows/tests.yml`, about 10 minutes) for your
  pushed head, all but the timing tests, which run here in the queue meanwhile; the same ten lines, and what fails is named as
  its job ends. Commit and push first. A file the time limit stopped or a lost machine took is run once more and named; one that failed never is.
  `--fresh` starts a new run instead of reading the one there is. A push starts none, and a build need not ask for one:
- `scripts/land.sh [--dry] <n> ...` (`--dry`: only whether they can merge and fit together): **every PR goes through the full suite here, on its way into main.** The coordinating session
  runs it on finished PRs: two or three are tested together, merged with main, and go in only if everything passes. One may be
  stacked on another named before it (its branch holds that one's last commit): `land.sh` merges main into it between the two.
  A build hands over with its touched tests and the timing tests its change bears on green (`npm run t`). GitHub runs one
  suite at a time (16 of the account's 20 jobs), so one asked for early keeps finished work waiting. The split is by `scripts/test-times.json`. **No branch
  changes that file**, or `scripts/test-runs.json` beside it (`check-pr` says so of one that does): a test it does not know gets a guess. The coordinating session refreshes it from
  landing runs, in a PR of its own, about every ten PRs or when the shards drift apart (`scripts/ci-suite.mjs times`).
  A test over a long sample (battles by seed) flies it with `tests/sample.js`, so that machines can share it.
- `npm run remote -- <tool> --branch <b> -- <args set 1> -- <args set 2>`: **long measurements go here**, not on this
  machine: one of `tests/tools` on a pushed branch, a GitHub job for each argument set, printed back here
  (`scripts/remote.mjs`). A landing's suite goes first, and all measurements share eight machines, four to a run: it says what it
  waits for, up to 20 minutes, so run it in the background. The figures are the same as here.
  Not for `heat`, `gpuframe`, `groundlit` or `simtrace`.
- `npm run bands -- --branch <b>`: the curve bands on GitHub (in the background).
- `npm run shot -- <scenario> [--side compact|hegemony|bloom] [--seed N] [--sector N] [--size WxH] [--out dir] [--fonts]`: headless
  screenshots of a game state (`-- --list` names the scenarios, `scripts/shot-scenarios.mjs` holds them)
  into the gitignored `shots/`, from the installed Chrome (`CHROME`
  overrides it), on its own port (the system's pick, never the owner's), with the web fonts refused unless `--fonts`. **Check a look with this first**, adding a scenario if yours is
  missing, before touching the shared browser. `--sheet` adds one small labelled JPEG of the shots; `--before <dir>`
  (another run's `--out`) puts before beside after on it: look at the sheet, not the PNGs.
  `npm run shot -- --check [scenario ...]`: every scenario played with no picture, to find the ones that throw, log an error or no longer
  reach their state; some minutes, so run it in the background.
- `node tests/tools/modelcheck.mjs [name ...] [--from <module.js>] [--no-tones] [--pictures <dir>]`: drawing mistakes in a
  kit model, at rest and through every moving part's travel (lumps joined to nothing, parts that come away or cut into
  each other, faces inside out, shapes with no area), and how light it reads, for every model in the game or a mockup's
  (`--from`: a module exporting `MODELS`, see `scripts/studio/check.js`). **Run it on any new or changed model.** A part
  meant to float or to pass into another is declared by name with why (`allow`).
- `npm run heat` (`-- --scenes a,b --hz 120 --limit 60,display --html before=x.html,after=y.html`): what the running
  game costs a second, screen by screen: frames drawn, GPU time and watts, CPU time (see `tests/tools/heat.mjs`). For a
  change to how often something runs or is drawn, the HUD included.
- `npm run gpuframe` (`-- --scenes a,b --quality high,low --html before=x.html,after=y.html --shots dir --draws`): the GPU's
  milliseconds a frame, scene by scene at ratio 2 on the real GPU (budget: 12 on High in every scene), and how far two
  builds' pictures differ (see `tests/tools/gpuframe.mjs`). **Run it for any change to a shader, a full-screen or
  see-through layer, or the bloom.** `--turns N`: the pictures of N quick turns in a fight compared too, for a change to
  what is left undrawn out of sight; one scene a run where several in a row break.
- `node tests/tools/simtrace.mjs <other checkout> [name filter] [--seeds n] [--seconds s] [--ignore type.field,...]`: the same fights flown here
  and in a checkout of the base, compared step for step to the last bit, for a change meant to leave the sim's behaviour
  alone (a cheaper step, a refactor); `--ignore` for event fields a change adds; see that file.
- `node scripts/check-pr.mjs <n>`: a PR in 40 lines before merging it: files by area, authors, attribution lines,
  private lines, the open PRs it conflicts with, band, perf and test limit changes, tests, the quick test files that relate to it run
  (two to three minutes, the nearest first; it names those it left), the longer ones that read a changed export
  (`--slow`: run those on GitHub and wait, before a landing), what it did not check (see that file).
- `scripts/merge-pr.sh <n> [title] [--dry]`: squash, pull, rebuild, remove the worktree and branches, after its
  refusals (see that file). Only on the owner's say to merge. It tests nothing: `scripts/land.sh` does, and calls it.
- `node scripts/fold-changes.mjs`: folds `changes/*.md` fragments into `CHANGELOG.md` (see `changes/README.md`).

- **Films** by `npm run film -- <name> <out>` (`--stills` first), **design rounds** by `npm run round -- <design> <out>`, the
  owner's pictures filed by `node scripts/file-design.mjs`: never a script of your own for these.

**The other tools** (some hundred, for one subject each) are in `docs/tools.md`, which is their only index: no name of one is
listed here. Before writing a script or measuring something, look there for your subject, and read only its lines:
`grep -n -i -A4 "<subject>" docs/tools.md`, with a word like *clear, sector, boss, capital, fleet, planet, base, walker, gun,
missile, mine, squad, ace, event, story, radio, model, picture, frame, load, jump, sound, times, test file*.

## Where the state lives (read these, not old chats)

- `docs/roadmap-status.md`: what is built, what is building, the **queue** the owner approved (in order), and what
  is open with the owner. The first thing a new coordinating session reads.
- `docs/build-rules.md`: the rules every build follows, with its tiers. A build agent reads it first.
- `docs/superpowers/specs/`: designs, each with a "Built" section per merged PR. `docs/superpowers/plans/`: plans.
- `docs/backlog.md`: deferred findings and older owner questions. `docs/verify/`: things for the owner to look at in a
  browser, one file a PR (see `docs/verify/README.md`; older ones are in `docs/verify-checklist.md`). `docs/feature-ideas.md`: the owner's picks.

## Two roles

**The coordinating session** (talks to the owner):

- Designs with the owner, writes or commissions specs, dispatches builds, verifies their PRs, and merges only when
  the owner says so (squash), then pulls `main`, rebuilds, and removes the build's worktree and branch. Check with
  `node scripts/check-pr.mjs <n>`, merge with `scripts/land.sh <n>`.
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
- **Helpers:** run them as the agent types `starwake-builder` and `starwake-reviewer` where the computer has them
  (they start at about 12,000 tokens, a general helper at 62,000).
- **One step, then hand over.** Most usage is a long history read again, and paid for in full after a pause of five
  minutes. After a step and some 60 to 80 commands, a build commits, pushes and reports a handover of at most 20 lines
  (done, left, files, traps). A fresh build goes on; it does not start the next PR itself.
- **A run over four minutes ends a helper's part:** it commits, pushes and hands back the command and what to do with each
  outcome (`docs/build-brief.md`); you run it and start a fresh helper. No command waits longer.
- **Print little:** long output to a file, then read the lines needed; files by range; one small sheet, not many
  pictures.
- **One fresh review a PR.** A second look checks only the fixes. The reviewer gets the diff by area, not the whole
  repository.
- **Design rounds:** plain rough models of every choice first; only the owner's pick gets the full finish and a film.
- **Pick the model:** Sonnet for small builds, specs reviews and code reviewers on small builds, for screens and words built to a
  finished spec, and for finishing what is built (its last tests, films, the PR). Opus for full builds and their reviewers, and for
  anything touching balance (`src/sim/`, the curve harness) or the look of a ship.
- **Never sit out a review:** a pause past five minutes pays for the whole history again. Do the pictures, the changelog
  and the PR text meanwhile, or hand over.
- **Brief narrowly:** name the spec file and the section(s) the build needs, the files likely touched, and what
  done looks like. Do not paste specs or code into briefs; the agent reads them.
- **Use the tools in the repo** instead of rebuilding them in a scratchpad: `scripts/new-build.sh` (worktree,
  branch, `npm ci`), `tests/tools/squadmix.mjs`, `scripts/fold-changes.mjs`, `npm run test:queue`,
  `scripts/check-pr.mjs` (instead of reading a PR's whole diff first), `scripts/merge-pr.sh`, `npm run shot --
  <scenario> --sheet`, `npm run remote`.
- **Pictures:** the coordinating session copies them out of a worktree (to its scratchpad) before opening them: opening
  a file inside a worktree loads that worktree's `CLAUDE.md` again each time.
- **Short reports:** a build reports in at most 25 lines (see `docs/build-brief.md`); the rest is in the PR body.
- **Changelog fragments:** builds write `changes/<branch>.md`, not `CHANGELOG.md` directly, so parallel PRs do not
  conflict. Fold them when cutting a release.
- **Checklist fragments:** likewise, builds write `docs/verify/<slug>.md`, not `docs/verify-checklist.md`.
- **Do not poll.** Background agents and `test:queue` tell you.
- No check, test or review is dropped to save tokens.

## Build tools into the codebase

- When a script, check, harness or command is needed a second time (by you, by a build, or across sessions), build it
  into the repository instead of rewriting it in a scratchpad: `scripts/` for workflow tools, `tests/tools/` for
  checks run by hand, an `npm run` entry when it is used often. Give it a header comment (what it does, how to run
  it) and list it in `docs/tools.md`.
- A build that writes such a tool in its scratchpad and uses it more than once commits it in its PR (or says in its
  report that it should be committed).
- A scratchpad is for one-off work only.

## Keep this file current

- This file is the source of truth for how work is run. When the owner changes the process, approves a new rule, or
  a repeated mistake shows a rule is missing, update `CLAUDE.md` (and `docs/build-rules.md` for build rules) in a PR
  in the same session. Do not leave the rule only in chat or local memory: the next session may be on another
  computer.
- When a new tool lands, add it to `docs/tools.md` (`tests/tooldocs.test.js` checks it is there), not here: this file is read into every session and every helper, so it stays short. When a rule here turns out wrong or stale, fix or delete it.
- Keep it short: a rule a session can follow, not history. Detail belongs in `docs/build-rules.md` or the specs.

## Quality and performance, efficiently

Efficiency never buys a weaker result. Spend less by doing less redundant work, not by checking less.

- **Correctness first:** test-first, the full suite before anything merges (`scripts/land.sh`), the difficulty bands held, and a fresh reviewer
  for every code PR (Sonnet on small, Opus on full). A cheaper model is fine for a small build; a skipped check is
  not.
- **Frame rate:** the game must stay smooth. Anything that adds per-frame work (meshes, particles, shaders,
  post-processing, per-ship AI) runs the perf tests (`tests/*perf.test.js`, part of `npm run test:queue`) and, for a large
  change, `npm run bench`, and says the result in the PR. Never raise a perf baseline without saying why in the
  report. Reuse geometry and materials, pool short-lived objects, and avoid allocations in the frame loop.
- **Verify, do not trust:** check a build's diff and test results before telling the owner it is done; say plainly
  what was not checked (a look in the browser, a feel).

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
when the tab is throttled). Keys: I invincible, N next sector, L surface and biome cycle, Y territory, Tab+X,
Tab+Z, Tab+H, Tab+Backspace (the Crescent), Tab+Space (the rogues' cruiser), Tab+F2 (the Hegemony's destroyer), Tab+F4 (the Compact's), Tab+Enter (this sector's surface over a gas giant), Tab+B (call a beacon wing, spending no beacon), Tab+A (an attack on a usual base), Tab+Home (this sector as the rogues' space, laid out anew). The boss keys are Tab+9 0 - [ ] \ ; M (the Arsenal), T (the Storm Fort), S (the Ghost), Q (the Organ), = (the Swarm) and End (the prison barge). Tab works
in flight only (Shift there is the brake); in the dock between runs Shift+C gives credits and Shift+B shows your base in the middle, full, broken, then as it starts. `src/input/debugkeys.js` is
the full list; `warpToRoute()`, `jumpToSector(n)` and `settleJump()` (the jump under way over at once) are hooks for `npm run shot`.
