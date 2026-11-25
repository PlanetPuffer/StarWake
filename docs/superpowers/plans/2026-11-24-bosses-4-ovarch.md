# Bosses 4: the ovarch reworked — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the ovarch real reach (acid lobs that burst into the leviathan's acid cloud ahead of the player), shoals born already running at the player, eggs that hatch in half the time, and a long sweeping stream in phase 3, held to the boss harness's ovarch bands.

**Architecture:** The lob is an act of the ovarch's AI on its own clock (`act: 'hurl'`), carried out in `world.js` as the leviathan's `glob` ordnance with a `blast`: a glob with a blast bursts (`burst`, kind `acid`) where it meets the player, ends its life, is shot or is caught in a blast, and lays its cloud as 7 of `cloud.js`'s unchanged puffs. The stream replaces the spray: the AI times it and holds still through it (`ai.stream`, seconds left), the world's `spray` act fixes its line and sweep plane (from the ovarch's own fork), and the world's per-step `traceStream` sweeps, stops it on rocks and hurts once a stream, as `traceBeam` does the dreadnought's. The harness is PR 1's `tests/fightkit.js`, extended with the ovarch's sector, rings, far strafer, ace branch and tallies.

**Tech Stack:** Three.js 0.170, ES modules, esbuild, `node --test`; the sim deterministic through `createRng(seed).fork(label)`.

**Spec:** `docs/superpowers/specs/2026-11-24-bosses-rework-design.md` — The ovarch *(PR 4)*, The harness (the ovarch's pilots and bands), Delivery 4.

## Global Constraints

- Health stays: ovarch hull 1500, plates 140, glands 120 — unchanged; phases at 60% and 30%.
- Every new damage multiplies by `sim.difficulty.damage`.
- Harness at `difficulty(6)` (damage 1.3×), stock Wayfarer, 60 s a phase, seeds 1–6.
- The puff is the leviathan's, unchanged: `PUFF_RADIUS` 9, `CLOUD_LIFE` 5, `CLOUD_DPS` 12, `MAX_PUFFS` 48. The ovarch's bands move only its own numbers (lob rate, splash, puffs a cloud has).
- The lob is the leviathan's `glob` (same kind, same `MAX_GLOBS` 16 pool share, drawn in the globs' InstancedMesh), larger.
- The ovarch stays at 9 ships; no new ship, design or variant: the Encounters show stages every variant as today.
- New draws only from the world's `ovarchRng` (`'ovarch'` fork); no new draws on the main stream, so seeds' looks and the other streams keep.
- One act a step; a due act waits a step behind another.
- No new sounds: launch on the `spit` cue, the burst on `burst`, the stream's start on `acid`.
- CHANGELOG `[Unreleased]`; semver **minor** named in the PR body; no version file edits.

## Rulings (my calls, recorded in the Built section)

- **Flares and a lob:** a flare neither seeks a lob nor stops one. Flares (#94) seek threats that home or hunt (missiles on their thrower, leeches, spores, running needlefins); what a flare stops in passing goes by ordnance kind (enemy bolts and mines are soaked; globs, eggs and flak shells are not), and a lob's counter is a change of course or a shot. It is the leviathan's glob, and PR 2 ruled that globs pass flares (`collideOrdnance`: "no flare takes it"); one ordnance kind keeps one rule, and the leviathan's fight doesn't move.
- **The lob's lead** reads the player's turn as the leviathan's does (`readTurn`: their rotation over the step, smoothed at `TURN_TRACK`), fed to `leadCurve`. A velocity difference would read a shove (a fin's nip, a splash) as a turn.
- **The maw is busy:** the lob's clock holds through the spray's tell and the stream, so the maw lights for one thing at a time.

## Review Focus

1. **A lob that meets nothing:** it bursts at the end of its life into its cloud, and its splash hurts only what is in reach then. Test: Task 2, "a lob that meets nothing bursts where it was led, at its life's end".
2. **A lob shot down or caught in the player's blast:** it bursts there, its cloud with it (not a silent kill). Test: Task 2.
3. **A player cloaked, dead or past `reach`:** the lob clock holds a tell's length off, no glow, no lob. Test: Task 2.
4. **The stream at a player sitting still** (no motion across its view): the sweep plane is drawn from `ovarchRng`, the line still starts `behind` off them and crosses them. Test: Task 4.
5. **A rock between the maw and the player:** the stream stops at it and does not hurt. Test: Task 4.
6. **The boss dying mid-stream or with lobs in flight:** the stream ends with it; its lobs go as its eggs and globs do (`bossDown`), no burst. Test: Task 4.

---

### Task 1: The harness, watched failing on today's ovarch

**Files:**
- Modify: `tests/fightkit.js`
- Create: `tests/ovarchfight.test.js`

**Interfaces:**
- Consumes: `fight`, `averaged`, `PILOTS`, `FIGHT_SECTORS`.
- Produces: `FIGHT_SECTORS.ovarch = 6`; each boss's ring (`RINGS`: ovarch 260, others 400); a `far` pilot (the strafer at 500); the ace's ovarch branch; tallies `lobs` (`spit` events from the boss), `splashed` (`burst` kind `acid` with the player inside its radius), `cloud` (damage taken in steps with no hit event), `fins` (needlefin nips: `playerHit` in a step a running fin of the boss's touched them — counted from hits by the fins), `streams` and `crossed` (from `ai.stream` starting and `ai.burned`).

- [ ] **Step 1:** In `fightkit.js`: `ovarch: 6`; `roundTheRing(sim, boss, out, ring)` with `ringOf(boss)` (260 for the ovarch, else 400); pilot `far` (circles at 500); the ace's ovarch branch: for `JINK` after it sees a new lob of the boss's in flight (a `glob` with `blast > 0` and `source` the boss, by `serial`), it flies square to the lob's velocity and its own, boosting; while `ai.stream > 0` it flies along `±ai.sweep` (the side it leans) boosting; otherwise it shoots the nearest of the boss's running fins (not past) or eggs within 350, leading them, and circles. Tallies above.
- [ ] **Step 2:** `tests/ovarchfight.test.js`: a table test printing pilot, phase, taken, hull, lobs splashed/fired, cloud, streams crossed/fired; then the bands:
  - `the strafer loses at least 40 hull a minute, over the three phases`
  - `the far strafer loses at least 25 hull a minute, over the three phases`
  - `the ace loses at most 10 hull a minute, in every phase`
  - `the stream crosses the strafer on at least half its streams` (phase 3, `streams > 0`)
  - `the stream crosses the ace on at most 15% of its streams` (phase 3, `streams > 0`)
  - `the stream bites: the strafer loses at least as much hull in phase 3 as in 2`
- [ ] **Step 3:** Run `node --test tests/ovarchfight.test.js` on today's ovarch. Expected: the strafer, far strafer and both stream bands FAIL (no streams). Record the table.
- [ ] **Step 4:** Commit `Bosses 4: the ovarch's harness, failing on today's ovarch`.

### Task 2: The lob and its cloud

**Files:**
- Modify: `src/sim/ai.js` (`ovarch`, `createAiState`, constants), `src/sim/boss.js` (`BOSS_PHASES.ovarch` `lob`), `src/sim/world.js` (`ACTS.hurl`, `hurlAcid`, `burst`, `collideOrdnance`, `expireOrdnance`, the bolt and blast shoot-downs)
- Test: `tests/ovarch.test.js`

**Interfaces:**
- Produces in `ai.js`: `export const ACID_LOB = Object.freeze({ first: 2, tell: 0.5, reach: 650, speed: 180, fuse: 6, blast: 18, splash: 10, size: 2 })`; ovarch AI state `lob` (seconds to the next), `seen`, `turn` (as the leviathan's); `BOSS_PHASES.ovarch[].lob` 6, 5, 4.
- Produces in `world.js`: `hurlAcid(ship)`: a `glob` from the maw (`muzzle(ship, 0)`) at `leadCurve(maw, p.pos, p.vel, ai.turn, speed)` (or `p.pos`), `life` the flight time there capped at `reach / speed`, `fuse`, `blast`, `damage: splash × scale`, `source`; emits `spit`. `splashAcid(o, at)`: `burst(o, at, 'acid')` then 7 puffs (`sim.cloud.lay`): `at`, and `at ± PUFF_RADIUS` along the lob's velocity, a square to it and their cross. Every place that kills a glob of the player's doing (bolt, blast) or its fuse/life calls `splashAcid` when `o.blast > 0`.
- [ ] **Step 1: failing tests:**
  - `it lobs acid every 6, 5 and 4 s by phase at a player within 650, its maw lit for ACID_LOB.tell first` — clock gaps per phase; `mawLit` over the tell only.
  - `a lob flies at 180 for the player's lead along their turn, and bursts on them: a splash of 10 × the damage scale and a cloud of 7 puffs` — player circling: burst within `fuse + radius`, hull+shield loss within [5, 10] × 1.3 from the splash, `sim.cloud.activeCount` 7, puffs 9 apart along a frame.
  - `a lob that meets nothing bursts where it was led, at its life's end` — player turns after launch: `burst` kind `acid` at the led point ± 1, player untouched, 7 puffs.
  - `a lob shot down or caught in the player's blast bursts there, its cloud with it`.
  - `a player out of sight or past its reach holds its clock a tell off, unlit`.
  - `a flare neither seeks a lob nor stops one` — a flare thrown across its line: lob flies on, flare keeps its target null.
  - `no lob through the spray's tell or its stream; a lob due with another act goes the step after`.
  - `the leviathan's cloud is unchanged by the ovarch's` — `PUFF_RADIUS` 9, `CLOUD_LIFE` 5, `CLOUD_DPS` 12.
- [ ] **Step 2:** Run `node --test tests/ovarch.test.js`; expected FAIL (`ACID_LOB` undefined).
- [ ] **Step 3:** Implement as the Interfaces say. The clock runs only while `visible`, within `reach` of the maw, and not in the spray's tell or a stream; else held at `max(lob, tell)`. Acts in priority: spray, birth, clutch, hurl.
- [ ] **Step 4:** Run `node --test tests/ovarch.test.js tests/leviathan*.test.js tests/flares*.test.js`: PASS.
- [ ] **Step 5:** Commit.

### Task 3: Shoals sent at the player; eggs that hatch sooner

**Files:**
- Modify: `src/sim/ai.js` (`createShoal`), `src/sim/world.js` (`spawnShoal`, `birth`, `EGG_HATCH`)
- Test: `tests/ovarch.test.js`

**Interfaces:**
- Produces: `createShoal(fins, axis, running = false)` — a running shoal starts in `run` (`timer` `SHOAL_RUN`, `run` 1); `spawnShoal(at, quaternion, look, aimAt = null)` — given `aimAt`, the fins face it, leave at their boost speed toward it, and the shoal starts running. `EGG_HATCH` 1.5.
- [ ] **Step 1: failing tests:**
  - `a shoal it births bursts from its sac already running at the player: every fin nips a still player in its first run` — fins' noses within 5° of the line to the player at birth; `mode === 'run'`; each fin nips (`FIN_NIP × scale`) before `SHOAL_RUN` is out; then it circles.
  - `an egg hatches EGG_HATCH 1.5 s after it is lobbed, 100–170 off` — existing span test with `EGG_HATCH === 1.5`.
  - A wave's shoal (not born) still starts circling.
- [ ] **Step 2:** Run; FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `node --test tests/ovarch.test.js tests/needlefin*.test.js tests/show.test.js`: PASS.
- [ ] **Step 5:** Commit.

### Task 4: The stream

**Files:**
- Modify: `src/sim/ai.js` (`ovarch`), `src/sim/world.js` (`sprayAcid` → `startStream`, `traceStream`, `ACID_*` removed), `src/sim/world.js` `EVENT_TYPES` (`acidStream`)
- Test: `tests/ovarch.test.js`

**Interfaces:**
- Produces in `ai.js`: `export const ACID_STREAM = Object.freeze({ time: 2.5, reach: 450, behind: 20°, sweep: 30°/s, width: 4, damage: 25 })`; ovarch AI state `stream` (seconds left, 0 idle), `line` and `sweep` (world unit vectors), `reach`, `burned`. In a stream it holds (no turn, no move) and its maw stays lit.
- Produces in `world.js`: `startStream(ship)` (act `spray`): `line` = the line to the player turned `behind` back about `sweep` = line × their motion across it (relative to the ovarch), or line × `randomUnit(ovarchRng)` with none; emits `acid`. `traceStream(ship)` each step `ai.stream > 0`: turns `line` by `sweep × dt` (not on its first step), traces `reach` (or to the first rock, `hitsTerrain`), hurts a player within `width + radius × HIT_SCALE` once a stream (`damage × scale`), emits `acidStream { id, pos, dir, reach }`.
- [ ] **Step 1: failing tests:**
  - `in phase 3, after its ACID_TELL, it streams acid for 2.5 s, out to 450, sweeping 30°/s from 20° behind the player through them` — angle at start, at the end, `acidStream` each step, `acid` once.
  - `the stream hurts a drifter it crosses once a stream, 25 × the damage scale; one who turns square to its plane and boosts is clear`.
  - `with the player still, its plane is drawn from its own fork, and it still crosses them`.
  - `a rock on the line stops it: no hurt past it`.
  - `it holds still through the stream, and its maw stays lit`.
  - `it dies mid-stream: the stream ends; its lobs in flight go with it, unburst`.
  - Rewrite the old spray test (`ACID_CONE`, `ACID_REACH`, `ACID_DAMAGE` removed).
- [ ] **Step 2:** Run; FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `node --test tests/ovarch.test.js tests/show.test.js`: PASS.
- [ ] **Step 5:** Commit.

### Task 5: Drawn

**Files:**
- Modify: `src/render/ordnance.js` (a lob drawn `size` × a glob), `src/render/actors.js` (`burst` of kind `acid` as an acid splash; `acidStream`), `src/render/effects.js` (`acidStream(pos, dir, reach)`: a few droplets along the line a step), `src/render/ships.js` (`mawLit`: lob tell, spray tell, stream)
- Test: `tests/ovarch.test.js` (the draw tests)

- [ ] **Step 1: failing tests:** `its lob draws among the globs, larger`; `a lob's burst splashes acid, and its stream draws droplets along its line`; `mawLit` before a lob and through a stream.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit.

### Task 6: Tune to the bands

- [ ] **Step 1:** `node --test tests/ovarchfight.test.js`; move only the ovarch's numbers (`lob` gaps, `splash`, the puffs a cloud has, the stream's) until every band holds; record what moved and why.
- [ ] **Step 2:** `npm test`: PASS. **Step 3:** Commit.

### Task 7: Entry, show, changelog, spec, backlog

**Files:** `src/sim/encounterfacts.js`, `tests/encounters.test.js`, `tests/show.test.js`, `CHANGELOG.md`, the spec (Built: PR 4), `docs/backlog.md`.

- [ ] **Step 1:** Failing tests: the entry names the lobs and their clouds, the shoals sent at you and the stream; its tip says to change course when a lob leaves or shoot it down, meet a shoal head-on, and turn square to the stream and boost. `the ovarch lobs acid that clouds in its show, at every variant, in every phase; it streams in phase 3`.
- [ ] **Step 2:** Update the entry; PASS.
- [ ] **Step 3:** CHANGELOG `[Unreleased]` → Changed; spec "Built: PR 4" with the settled numbers, the before/after tables and the rulings; backlog "Bosses rework, part 4".
- [ ] **Step 4:** `npm test`, commit.
