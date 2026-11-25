# Hyperspace Arrival Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bosses, kitted enemy elites and allies (wingmen, the distress freighter) arrive from hyperspace over 0.8 s, untouchable and inert until they have arrived, drawn as a braking slide with a light streak, a flash, a ripple and a sound.

**Architecture:** A pure module `src/sim/hyperspace.js` holds the timer and the rule (`HYPERSPACE_TIME`, `arriving`, `holdCourse`). `world.js` starts an arrival with one function `warpIn(ship)` from the three spawn paths and ticks it in `step`; the rule is enforced at the sim's existing choke points (`targetable`, `foesOf`, `hurt`, the controls, the kit/creature steps, the rammer blast). The view reads `ship.arrival` each frame (actors.js) and the `warpIn` / `arrived` events.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-25-hyperspace-arrival-design.md`

## Global Constraints

- `HYPERSPACE_TIME = 0.8` seconds, every kind.
- Deterministic: the arrival draws from no rng stream.
- No extra full-screen pass: the effect uses the existing light particle pool, flash and ring.
- Elite = an enemy the director spawns with a kit (lone elite, kitted elite-wave ship, ace). Creatures without kits do not jump.
- Boss parts arrive on the host's clock; only the host emits events.

## Review Focus

- A boss part (turret, bay, ring) fires or is hit during the arrival → parts carry `arrival` too; test a part is not in `foesOf`/not hurt.
- A wingman called mid-arrival of another, or a carried wing on a later leg → `addWingman` is the single path; covered by the wing test.
- A rammer elite detonating during its arrival → `detonateRammers` skips arriving.
- The step count: the ship must act on the first step after 0.8 s of sim time, not one later from float error → epsilon snap; test with 1/60 steps.
- The encounters show's elite variant → `stageGroup` calls `sim.warpIn`; test in showsim.

---

### Task 1: The rule in the sim

**Files:**
- Create: `src/sim/hyperspace.js`
- Modify: `src/sim/ai.js` (`targetable`), `src/sim/world.js` (makeShip, foesOf, hurt, step, stepEnemyKits, stepWingKits, stepCreatures, detonateRammers, stepFreighter, spawnBoss, addWingman, arriveDistress, direct, public `warpIn`, EVENT_TYPES), `src/sim/show.js` (stageGroup)
- Test: `tests/hyperspace.test.js`; update `tests/wing.test.js`, `tests/patrol.test.js` (`wingIn` → `warpIn`)

**Interfaces:**
- Produces: `HYPERSPACE_TIME`, `arriving(ship) -> boolean` (`ship.arrival > 0`), `holdCourse(ship) -> controls`; ship field `arrival` (seconds left, 0 once here); events `{ type: 'warpIn', id, pos, radius }` and `{ type: 'arrived', id, pos, radius }`; `sim.warpIn(ship)`.
- `wingIn` is removed (its only consumer was the view's flash, now the shared arrival's).

- [ ] **Step 1: Write the failing tests** in `tests/hyperspace.test.js`:
  - `a boss arrives over HYPERSPACE_TIME`: `spawnBoss` → `boss.arrival === HYPERSPACE_TIME`, every part's too; a `warpIn` event for the boss only; after `round(0.8*60) - 1` steps of 1/60 still arriving, after one more `arrival === 0` and one `arrived` event.
  - `nothing hurts or targets an arriving ship`: an arriving boss: `targetable(boss) === false`; player bolts fired straight at it pass (boss hull unchanged, no `hit` event with its id) while arriving; after arrival the same shots hurt it.
  - `an arriving ship deals no damage`: an arriving wingman/elite next to an enemy/the player: no `shot` events from its id during the arrival; after it, it fires.
  - `all three kinds jump in, ordinary enemies do not`: `callWing()` wingmen arriving; `callDistress()` freighter arriving; director elite (a sector wave with a lone elite: run the director until an `eliteArrive` and check the kitted enemy is arriving and its non-kitted mates are not); `spawnEnemy('dart')` not arriving.
- [ ] **Step 2: Run** `node --test tests/hyperspace.test.js` — expect FAIL (module missing).
- [ ] **Step 3: Implement.** hyperspace.js; `targetable` adds `&& !arriving(ship)`; `foesOf` drops arriving ships for every owner; `hurt` returns for an arriving ship; `step`: tick arrivals first (snap ≤ 1e-9 to 0, emit `arrived` for a non-part), controls `holdCourse` for arriving enemies, wingmen (no `think`) and the freighter; skip arriving in stepEnemyKits, stepWingKits, stepCreatures, ward's shielder, detonateRammers. Calls: spawnBoss (host + parts), addWingman (replacing `wingIn`), arriveDistress, director (`if (e.kit) warpIn(e)` after arming), show stageGroup elite.
- [ ] **Step 4: Run** `node --test tests/hyperspace.test.js` then `npm test`; fix tests that assumed instant action (step them past the arrival, not weaken the rule).
- [ ] **Step 5: Commit** `Hyperspace arrival: the sim's rule`.

### Task 2: The look and the sound

**Files:**
- Modify: `src/render/actors.js` (per-frame slide + streak, `arrived` flash + ripple, drop `wingIn`/`distress` from the warpFlash case), `src/render/effects.js` (`arrivalStreak(from, to, radius, carry) -> carry`, `arrivalFlash(pos, radius)`), `src/render/ordnance.js` (`ripple(pos, radius)`), `src/audio/audio.js` (`arrival(gain)` + silent NOOP), `src/main.js` (`warpIn` → `audio.arrival(falloff(ev.pos))`)
- Test: `tests/hyperspace.test.js` — `slideOffset(left, radius)` pure helper exported from actors.js or a small render helper: `slideOffset(HYPERSPACE_TIME, r) === 24*r + 60`, `slideOffset(0, r) === 0`, monotone.

- [ ] **Step 1: Failing test** for `slideOffset` (exported from `src/render/arrival.js`).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `slideOffset(left, radius) = (24 * radius + 60) * (left / HYPERSPACE_TIME) ** 4`; actors keeps `prevArrival` per entry (set in beforeStep), lerps by alpha, offsets the mesh back along its lead's (host's) heading, lays the streak for non-parts.
- [ ] **Step 4: Run** `npm test`, `npm run build`.
- [ ] **Step 5: Commit** `Hyperspace arrival: the look and the sound`.

### Task 3: Bench check, changelog, review

- [ ] Browser check on port 5193 (own launch config, not committed): screenshot mid-arrival of a boss (debug key) or the encounters show.
- [ ] CHANGELOG `## [Unreleased]` entry.
- [ ] Fresh opus reviewer on the branch diff; fix confirmed findings failing-first; deferred minors to `docs/backlog.md`.
