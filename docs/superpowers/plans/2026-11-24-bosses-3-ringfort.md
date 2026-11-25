# Bosses 3: the ringfort reworked — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the ringfort a flak cannon built into its core's caps (bursting shells that lead the player), held to the boss harness's ringfort bands.

**Architecture:** The cannon is an act of the ringfort's AI on its own clock (`act: 'flak'`), carried out in `world.js` by the same shell the player's flak cannon fires (`sendFlak`, shared with `launchFlak`). Its look is two groups of the core's own plan parts (`cannon: 0 | 1`, pivots in `plan.cannons`) that the renderer faces along the sim's per-cap aim. The harness is PR 1's `tests/fightkit.js`, extended with the ringfort's sector, its ace and its shell tallies.

**Tech Stack:** Three.js 0.170, ES modules, esbuild, `node --test`; the sim deterministic through `createRng(seed).fork(label)`.

**Spec:** `docs/superpowers/specs/2026-11-24-bosses-rework-design.md` — The ringfort *(PR 3)*, The harness (the ringfort's pilot and bands), Delivery 3.

**Order:** PR 1's harness (`tests/fightkit.js`) is not on main as this starts. Tasks 2–4 and 6 go first; Task 1 (the harness) is written as soon as PR 1 lands, run against the ringfort with the cannon's act switched off (`CORE_FLAK.every = Infinity` in a setup) to stand for today's fort and watched failing there, then Task 5 tunes to it.

## Global Constraints

- Health stays: ringfort hull 1500, shield 200, regen 10/s, pylons 150/50 — unchanged.
- Every new damage multiplies by `sim.difficulty.damage`.
- Harness at `difficulty(4)` (damage 1.18×), stock Wayfarer, 60 s a phase, seeds 1–6.
- The cannon fires only while the player is visible, within its reach and outside the fort's radius (the pulse's gate, `d > ship.radius`).
- The ringfort stays at 14 ships; the cannon is core plan parts, not a ship.
- The cannon takes no plan draws: a given seed's ringfort keeps its design, `C`, rings and pylons.
- One cannon look for both designs: no new variant; the Encounters show stages every variant.
- Turret curve unchanged (`fire` 1, 0.7, 0.5 on the 0.9 s interval) unless a band needs it; phase 3 mines unchanged.
- CHANGELOG `[Unreleased]` entries; semver **minor** named in the PR body, no version file edits.
- No new sounds: `flakFire` and `burst` cues.

## Review Focus

1. **A player just outside the fort's radius, over a cap:** the shell leaves from the cap's muzzle, outside the hull, and flies out; inside the radius the cannon holds. Test: Task 3, "a player beside the cap is shot from the cap's muzzle, outside the hull" and "inside its radius the cannon holds".
2. **A player out of sight** (cloaked, `visible` false) or dead: the clock holds at the tell, no shell, no glow. Test: Task 3.
3. **A lead with no solution** (`leadTarget` null: a player outrunning the shell): aim at where they are, life capped at reach / speed. Test: Task 3.
4. **The player exactly in the core's middle plane** (flat design, the ring plane): one cap is chosen, deterministically, and fires. Test: Task 3.
5. **The boss dying with shells in flight:** shells keep flying and bursting as any enemy flak does (no orphan state). Test: Task 4.

---

### Task 1: The harness, watched failing on today's ringfort

**Files:**
- Modify: `tests/fightkit.js` (PR 1's)
- Create: `tests/ringfortfight.test.js`

**Interfaces:**
- Consumes: PR 1's `fight(role, phase, name, seed, setup)`, `averaged`, `PILOTS`, `FIGHT_SECTORS`.
- Produces: `FIGHT_SECTORS.ringfort = 4`; the ace's ringfort branch; tallies `shells` (enemy `flakFire` events), `landed` (enemy flak `burst` events with the player within `radius + player.radius` of `pos`), `mines` (mine bursts that reach the player), `bolts`.

- [ ] **Step 1:** Add `ringfort: 4` to `FIGHT_SECTORS`; the ace's ringfort branch: for 1.5 s after each `flakFire` it flies square to its own velocity and the line to the core (the cross product, sign kept from the last jink) with boost; otherwise it shoots the nearest standing turret within its view (nose within `FIRE_CONE`), turning back to the ring within `NEAR` of the core, and circles when none stands. The tallies above.
- [ ] **Step 2:** `tests/ringfortfight.test.js`: a table test printing pilot, phase, taken, hull, shells, landed, bolts, mines; then the bands:
  - `the strafer loses at least 40 hull a minute, over the three phases`
  - `at least half the shells fired at the strafer land, in every phase` (`landed / shells >= 0.5`, `shells > 0`)
  - `at most 15% of the shells fired at the ace land` (summed over phases, `shells > 0`)
  - `the ace loses at most 10 hull a minute, in every phase`
  - `hurt, it gets harder: the strafer loses as much hull in phase 3 as in 2, and in 2 as in 1`
- [ ] **Step 3:** Run `node --test tests/ringfortfight.test.js`. Expected on today's ringfort: the 40-hull, shell and ace-shell bands FAIL (no shells; hull 0). Record the table.
- [ ] **Step 4:** Commit `Bosses 3: the ringfort's harness, failing on today's ringfort`.

### Task 2: The cannon in the core's plan

**Files:**
- Modify: `src/gen/shipplan.js` (`ringfortDesign`)
- Test: `tests/ringfort.test.js`

**Interfaces:**
- Produces: `plan.cannons: [{ pivot: [0, y, 0], barrel: number }, { pivot: [0, -y, 0], barrel }]` (upper first), in the core's unit frame like every plan point; parts of each cannon carry `cannon: 0 | 1` and are drawn about its pivot.

- [ ] **Step 1: failing tests** in `tests/ringfort.test.js`:
  - `a ringfort's core carries a flak cannon in each cap: a drum and a wide barrel on its pivot, upper and lower` — for seeds 0–29: `p.cannons.length === 2`; pivots on the upright axis, `pivot[1] > 0` then `< 0`, mirror images; every part with `cannon === k` lies within `barrel * 1.5` of its pivot; at least one `barrel` part and one glow `muzzle` part per cannon; `barrel` > 0.
  - `the cannon takes no draws: a seed's ringfort keeps its design, its radius and the stream after it` — for seeds 0–5, `[p.design, p.radius (4 places), r.next() after planShip (6 places)]` equals the values recorded at ab7d88e: `[["crossed",56.462,0.467328],["crossed",64.8105,0.968378],["crossed",60.3796,0.875288],["crossed",55.7493,0.763005],["crossed",55.8184,0.233997],["flat",61.2318,0.085137]]`.
  - The ship count stays 14 (existing parts test unchanged).
- [ ] **Step 2:** Run `node --test tests/ringfort.test.js`; expected FAIL (`cannons` undefined).
- [ ] **Step 3:** In `ringfortDesign`: `CANNON_*` shares of `C`/`H` (no `r.` calls): a drum (`sphere`, `body`) seated in each `tower` at `[0, ±(H * 1.2 + H * 0.225), 0]`, a dark band round it, a barrel (`cylinder`, `dark`, wide bore about `C * 0.14`, length about `C * 0.5`) along the cannon's local −Z from the drum, a muzzle ring (`ring`, `glow`) at its end; each part `cannon: k`, positioned relative to the plan (the renderer re-bases them on the pivot, as `sac` parts). Return `cannons`. Grow the core's `boxes` only if the drum stands out of `hitBoxes(parts)` today (it is a hit on the core).
- [ ] **Step 4:** Run the ringfort, shipplan and encountervariants tests: PASS.
- [ ] **Step 5:** Commit.

### Task 3: The cannon's act

**Files:**
- Modify: `src/sim/ai.js` (`ringfort`, `createAiState`, constants), `src/sim/world.js` (`ACTS.flak`, `sendFlak`, `launchFlak`)
- Test: `tests/ringfort.test.js`

**Interfaces:**
- Produces in `ai.js`: `export const CORE_FLAK = Object.freeze({ every: 3, tell: 0.8, speed: 200, reach: 650, blast: 28, fuse: 10, damage: 16 })` (the spec's "about" numbers; tuned in Task 5); ringfort AI state `cannon` (seconds to the next shell), `cap` (0 upper, 1 lower: the cap that fires next, the player's side of the core's middle plane, upper when exactly in it), `aims: [Vector3, Vector3]` (each cap's aim, world direction, held when the other fires); `export const cannonGlow = (ship) => 0..1` (1 − `cannon / tell`, 0 while above the tell).
- Produces in `world.js`: `sendFlak(shooter, from, dir, st, life, kind)` (spawns the `flak` shell and emits `flakFire`; returns false with no room); `launchFlak` becomes `sendFlak` from its nose; `ACTS.flak` fires the core's shell.

- [ ] **Step 1: failing tests:**
  - `a ringfort's core cannon fires a flak shell at the player's intercept, every CORE_FLAK.every times its phase's fire` — spawn in `arena()`, player 400 off moving across at 60, step: first `flakFire` from the cap facing the player within `CORE_FLAK.every + DT`; the shell's velocity direction is within 1° of `leadTarget` at `CORE_FLAK.speed`; its life is the flight time to that point (±DT); in phase 3 the gap between shells is `every * 0.5`.
  - `its shell bursts where the player was heading, hurting them CORE_FLAK.damage times the damage scale at most` — player holding course: a `burst` of kind flak within `fuse` of their position, player hurt ≤ `damage * sim.difficulty.damage` and > half of it.
  - `a player who changes course after the shell leaves is clear of its burst` — after `flakFire`, the player turns 90° and boosts: the burst is more than `blast` from them; no hurt.
  - `its muzzle glows over the last CORE_FLAK.tell before each shell, and only before a shell it fires` — `cannonGlow` 0 until `tell` before the shell, rising to 1; a cloaked/out-of-reach player: the clock holds at `tell`, glow 0, no shell.
  - `the cap on the player's side fires; one exactly in the middle plane is shot from the upper` — player above: shell from `pivot` upper's muzzle (world `hullPoint`), below: lower, in plane: upper.
  - `inside its radius the cannon holds` — player 40 from the core for 10 s: no `flakFire`, glow 0.
  - `a player beside the cap is shot from the cap's muzzle, outside the hull` — player 80 above the core: the shell spawns where `hullGap(fort, pos) > 0`, and flies out.
  - `a shell, a pulse and a sowing due in one step go on successive steps` — force all three due: the acts come one a step.
  - `with no lead to be had it aims at the player and bursts at its reach` — player fleeing at 300: aim at their position, life `reach / speed`.
- [ ] **Step 2:** Run; expected FAIL (`CORE_FLAK` undefined).
- [ ] **Step 3:** Implement: the clock in `ringfort` (runs only while `visible`, within `reach` of the core and beyond its radius, else held at `max(cannon, tell)`; one act a step: pulse first, then the shell, then the sowing — a due shell waits a step behind a pulse, a due sowing behind a shell), interval `CORE_FLAK.every * phase.fire`; the aim per cap from the cap's muzzle (the pivot plus the barrel's length along the aim) to the lead. In `world.js`, `ACTS.flak(ship)`: `sendFlak(ship, muzzle, aim, { damage: CORE_FLAK.damage * sim.difficulty.damage, blast, fuse, speed }, life, 'explosive')`, life the flight time to the lead point capped at `reach / speed`.
- [ ] **Step 4:** Run `node --test tests/ringfort.test.js tests/kits.test.js tests/weapons*.test.js`: PASS (the player's and kit enemies' flak unchanged).
- [ ] **Step 5:** Commit.

### Task 4: The cannon drawn

**Files:**
- Modify: `src/render/ships.js` (cannon groups, `setCannon`), `src/render/actors.js` (`ringfort`)
- Test: `tests/render-pure.test.js` (or the ships test that covers `shipGeometries`)

**Interfaces:**
- Consumes: `plan.cannons`, parts' `cannon`, `ai.aims`, `cannonGlow`.
- Produces: `shipGeometries` keys `<material>@cannon0` / `@cannon1`; `mesh.userData.setCannon(k, localDir, glow)` faces cannon `k`'s group's −Z along `localDir` (ship frame) and lights its own muzzle material (a clone of `glow`, so the belt's tell and the cannon's never light each other).

- [ ] **Step 1: failing test:** `a ringfort's cannon parts are drawn in a group of their own per cap, about its pivot` — `shipGeometries(plan)` has `glow@cannon0`, `glow@cannon1` keys and no cannon part lands in the plain keys; the built mesh has two groups named `cannon0`/`cannon1` at the pivots.
- [ ] **Step 2:** Run; FAIL.
- [ ] **Step 3:** Implement (as `sac` is re-based); `actors.ringfort` sets both caps' aims from `ai.aims` (into the ship's frame) and the firing cap's glow from `cannonGlow`. Shells in flight when the fort dies: no change needed (ordnance), covered by the test `a ringfort's shells in flight burst after it dies` in `tests/ringfort.test.js`.
- [ ] **Step 4:** Run the render-pure and ringfort tests: PASS.
- [ ] **Step 5:** Commit.

### Task 5: Tune to the bands

- [ ] **Step 1:** Run `node --test tests/ringfortfight.test.js`; adjust `CORE_FLAK` numbers (and only if needed the turret's interval) until every band holds; record what moved and why for the Built section.
- [ ] **Step 2:** Run the full suite `npm test`: PASS.
- [ ] **Step 3:** Commit.

### Task 6: Entry, show, changelog, spec

**Files:**
- Modify: `src/sim/encounterfacts.js` (ringfort description and tip), `CHANGELOG.md`, the spec (Built: PR 3), `tests/encounters.test.js` / `tests/show.test.js` if they pin the copy.

- [ ] **Step 1:** Failing test in `tests/encounters.test.js`: the ringfort's description names `flak cannon` and its tip says to change course once a shell leaves.
- [ ] **Step 2:** Update the entry; run encounters and show tests (the show stages the ringfort at every variant): PASS.
- [ ] **Step 3:** CHANGELOG `[Unreleased]` → Changed: the ringfort's core flak cannon. Spec: "Built: PR 3" with the settled numbers, the before/after harness tables and what moved.
- [ ] **Step 4:** `npm test`, commit.
