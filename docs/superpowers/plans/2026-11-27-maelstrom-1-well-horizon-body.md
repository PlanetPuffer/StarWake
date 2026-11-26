# Maelstrom 1: the well, the bend, the horizon and the body — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reusable gravity well (pull, swirl, pulse, shot bending) and danger zone, and the Maelstrom boss built from them, held to the harness's PR 1 bands.

**Architecture:** `src/sim/wells.js` and `src/sim/zones.js` are pure modules (state objects plus functions). The world gives any enemy whose `ROLE_STATS` carries `well` / `zone` a `ship.well` / `ship.zone` at `addEnemy`, gathers them each step into `sim.wells` / `sim.zones`, adds the wells' pull in `pull()`, bends unguided shots before they move, and drains the player inside a zone. The Maelstrom is a role whose stats carry both, with a design of arcs round a core, turrets and a new guard part, the clamp.

**Tech Stack:** Three.js 0.170, ES modules, esbuild, `node --test`; deterministic sim (no new draws in this PR).

**Spec:** `docs/superpowers/specs/2026-11-27-maelstrom-boss-design.md`

## Global Constraints

- No new rng draws in PR 1. The well, the bend and the zone are functions of sim state.
- Every new damage multiplies by `sim.difficulty.damage`.
- A boosting ship always gains on the well: `strength` < 120 (a stock ship's boost accel) is pinned by a test.
- The Maelstrom: radius 95–105; 10 ships (hull, 6 turrets, 3 clamps); hull 1700, no shield; clamp hull 150; points 3200 / 250; `BOSS_FROM` 5.
- Harness at `difficulty(5)`, stock Wayfarer, 60 s a phase, seeds 1–6, strafer ring 450.
- No new sounds: `wellSurge` plays the beam charge's cue.
- CHANGELOG `[Unreleased]`; semver **minor** in the PR body; no version file edits.
- Keep the other bosses' entries in every shared list (the Prism and Ironmaw land in parallel).

## Review Focus

1. **The carrier jumping in** (`arriving`): its well pulls nothing and its zone hurts nothing until it lands. Test: Task 3.
2. **The carrier destroyed:** its well and zone end the same step (no pull from a dead boss). Test: Task 3.
3. **A shot from the carrier's own turret** is never bent by its well; a wingman's bolt is. Test: Task 3.
4. **A player sitting at the well's exact centre** (distance 0): the pull is finite (no NaN). Test: Task 1.
5. **Two wells overlapping:** pulls add, the zone drain takes the highest, once a step. Test: Tasks 1 and 3.

---

### Task 1: The well

**Files:** Create `src/sim/wells.js`; Test `tests/wells.test.js`

**Interfaces:**
- Produces: `createWell(spec)` → `{ spec, clock: 0, level, center: Vector3, axis: Vector3 (0,1,0), carrier: null }`; `pulseLevel(pulse, clock, period = pulse.period)` → 0..1 share (rest share at rest; smoothstep rise, hold 1, linear fall; the cycle starts at rest and ends with the fall); `stepWell(well, dt, period)` → bool (true on the step the clock enters the rise); `placeWell(well, ship)` (centre = `hullPoint(ship, spec.at)`, axis = ship's up, `carrier` = ship); `wellPull(well, pos, out, scale = 1)` → out (inward `strength·level·shape(d)`, plus `swirl` of it along `axis × inward`; 0 at d < 1e-6 or d ≥ reach); `pullOfWells(wells, pos, out, { shot = false, except = null } = {})` (adds each well's pull, times its `bend` when `shot`, skipping a well whose `carrier` is `except`).

- [ ] **Step 1: failing tests** in `tests/wells.test.js`:
  - `a well pulls with its full strength inside its core, falling evenly to nothing at its reach` — steady well `{ strength: 80, core: 100, reach: 500, swirl: 0, bend: 0, at: [0,0,0], pulse: null }` at the origin: at 50 → 80 toward it; at 300 → 40; at 500 and 600 → 0.
  - `its swirl runs round its axis, by the right hand, on top of its pull inward` — swirl 0.5, point at +X 300: the pull is (−40, 0, −20)·… i.e. inward 40 and 20 along `axis × inward` (= −Z for axis +Y, inward −X).
  - `at its exact centre it pulls nothing, and never NaN` — pos = centre: out is (0,0,0).
  - `a pulse rests, rises over its tell, holds and falls, every period` — `{ period: 10, rest: 0.3, rise: 1.5, hold: 2.5, fall: 1 }`: level 0.3 at clock 0 and 4.9; 0.3 < level < 1 at 5.75; 1 at 6.6 and 8.9; 0.65 at 9.5; back to 0.3 at clock 10 (and at 10 + 2 as at 2).
  - `stepping a pulsed well reports the step its rise begins, once a cycle` — step at 1/60 for 20 s with period 10: exactly 2 trues, at about 5 and 15 s.
  - `a period of the carrier's phase replaces the spec's` — `stepWell(w, dt, 6)`: the rise starts at 6 − 5 = 1 s.
  - `wells add their pulls, a shot's times each one's bend, and a carrier's own well skips it` — two wells; `pullOfWells(..., { shot: true })` = sum of bend × pull; `except: carrierA` drops A's.
  - `boosting always gains on the Maelstrom's well, and cruising holds at its rest` — for `ROLE_STATS.maelstrom.well` (skipped with `{ todo }` until Task 6): `strength < FLIGHT_DEFAULTS.accel * 3` and `strength * pulse.rest * (1 + swirl) < FLIGHT_DEFAULTS.accel`.
- [ ] **Step 2:** `node --test tests/wells.test.js` — FAIL (module missing).
- [ ] **Step 3:** implement `src/sim/wells.js` (header comment as the house style; frozen nothing: spec is the carrier's frozen data).
- [ ] **Step 4:** run — PASS (the Maelstrom one todo).
- [ ] **Step 5:** commit `Maelstrom 1: a gravity well, its swirl and its pulse`.

### Task 2: The danger zone

**Files:** Create `src/sim/zones.js`; Test `tests/zones.test.js`

**Interfaces:**
- Produces: `createZone(spec, radius)` → `{ spec, radius, center: Vector3, carrier: null }` (radius in units: the world passes `spec.radius * ship.radius` when `spec.share`); `placeZone(zone, ship)`; `zoneDps(zone, pos)` → `dps · (1 + (core − 1)(1 − d/radius))` inside, 0 at d ≥ radius; `zonesDps(zones, pos)` → the highest of them.

- [ ] **Step 1: failing tests:** `a zone hurts its dps at its rim, rising evenly to core times that at its centre, and nothing outside` (radius 100, dps 10, core 4: at 99.999 ≈ 10, at 50 → 25, at 0 → 40, at 100 and 150 → 0); `of overlapping zones the highest counts, not their sum`; `a zone follows its carrier and its radius can change` (placeZone with a fake ship `{ flight: { position, quaternion } }`, `spec.at` offset).
- [ ] **Step 2:** run — FAIL. **Step 3:** implement. **Step 4:** run — PASS.
- [ ] **Step 5:** commit `Maelstrom 1: a danger zone`.

### Task 3: The world carries wells and zones

**Files:** Modify `src/sim/world.js` (`addEnemy`, `pull`, `step`, `destroy`), Test `tests/wellsworld.test.js`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: `ship.well` / `ship.zone` (null unless the role's stats carry `well` / `zone`; a test may set them on any enemy); `sim.wells`, `sim.zones` (the live, landed carriers' this step, placed); event `{ type: 'wellSurge', id, pos }`; `pull(ship, dt)` (was `pull(flight, dt)`): the bodies' gravity plus `pullOfWells(sim.wells, pos, _w, { except: ship })`; `bendShots(dt)`: every projectile and every `flak`/`glob` ordnance `vel += pullOfWells(..., { shot: true, except: carrierOf(source) }) · dt`, where `carrierOf(id)` is the ship of that id, or its mount's host; `stepZones(dt)`: drain `zonesDps(sim.zones, player pos) · damage scale · dt` once.
- Order in `step`: `stepWells(dt)` (gather, place, run each pulse with its carrier's phase `pulse` period when `BOSS_PHASES[role]` has one, emit surges) right after `stepArrivals`; `bendShots` right before `sim.projectiles.step`; `stepZones` beside `stepCloud`.

- [ ] **Step 1: failing tests** (in `arena()`, a dart stunned 1e6 s and held as the carrier, its `well`/`zone` set by hand — any host, by data):
  - `a carrier's well pulls the player toward it, and never its carrier` — steady well strength 30 on a dart 200 ahead: after 1 s with throttle 0 the player's velocity has gained toward the dart; the dart's own velocity is unchanged by it.
  - `a carrier still jumping in pulls nothing, and a dead one stops pulling the step it dies` — `sim.warpIn(dart)`: no pull while `arriving`; `destroy`: `sim.wells` empty next step.
  - `a player's bolt fired past a swirling well curves round it, the same way every time` — two identical sims, one bolt each across the well: same end position (deterministic), and it is off its straight line by more than 10.
  - `a carrier's own bolts fly straight through its well; a wingman's bend` — bolt with `source` = carrier id: straight; with a wing source: bent.
  - `flak shells and globs bend; missiles and mines don't` — spawn one of each through `sim.ordnance.spawn`: flak/glob velocity changed, missile/mine not by the well.
  - `the player inside a zone is drained its damage a second times the damage scale, once a step` — zone radius 100 dps 10 core 4 on the dart, player at 50: 1 s drains 25 × `sim.difficulty.damage` (shield first), `invincible` off; two overlapping zones drain the higher.
  - `a pulsed well announces each surge` — `wellSurge` events at the rise.
- [ ] **Step 2:** run — FAIL. **Step 3:** implement. **Step 4:** run this test and `node --test tests/physics*.test.js tests/gravity*.test.js` (whichever exist) — PASS.
- [ ] **Step 5:** commit `Maelstrom 1: the world pulls ships by any carrier's well, bends unguided shots in it, and drains the player in a zone`.

### Task 4: The Maelstrom's body

**Files:** Modify `src/gen/shipplan.js` (`ROLE_RADIUS`, `maelstromDesign`, `clampDesign`, `DESIGNS`), `src/sim/ai.js` (`ROLE_STATS.maelstrom` without well/zone yet, `ROLE_STATS.clamp`, `maelstrom` behaviour, `roleState`), `src/sim/boss.js` (`BOSS_PHASES.maelstrom`, `SEAT.clamp`, `UPRIGHT` has clamp), `src/sim/world.js` (`POINTS`); Test `tests/maelstrom.test.js`

**Interfaces:**
- Produces: plan `{ design: 'crown' | 'rail', parts, boxes, mounts, guns: [], engines: [], reach: 1 }`, mounts 6 `turret` (`size` 0.04, normal ±Y on the arc, `cone` 0) and 3 `clamp` (normal radial out); parts `disc` parts carry `turns: true`; `BOSS_PHASES.maelstrom` `[{ at: 1, pulse: 10, fire: 1, range: 600 }, { at: 0.6, pulse: 8, fire: 0.7, range: 600 }, { at: 0.3, pulse: 7, fire: 0.5, range: 600 }]`; `MAELSTROM_TURN` = 2°/s in `ai.js`.

- [ ] **Step 1: failing tests:** `a maelstrom is 95–105 across its radius, the biggest ship there is` (seeds 0–19; > ringfort's max 65); `its hull is three arcs round a core, crown or rail, with a turret on top and below each arc and a clamp on its outer face` (6 turret + 3 clamp mounts; each turret's normal ±Y; clamp normals radial; both designs over seeds); `its hit shape holds its arcs and its core` (a point on each arc's middle and the centre are inside `hullGap < 0`; a point at 0.5 radius in the plane between core and arc is outside); `it arrives with 9 parts: 10 ships, and while a clamp stands its hull is armoured` (`landed(sim.spawnBoss(...,'maelstrom'))`; hurt the host 100 → hull drops 40; kill all 3 clamps → each tears `GUARD_TEAR`); `it holds station: far off it drifts after the player, near it turns slowly`; `its turrets fire faster as it is hurt` (`fireInterval` reads phase `fire`).
- [ ] **Step 2:** run — FAIL. **Step 3:** implement. **Step 4:** run `tests/maelstrom.test.js tests/shipplan.test.js tests/bossparts.test.js` — PASS.
- [ ] **Step 5:** commit `Maelstrom 1: its body: arcs round a captive core, turrets and containment clamps`.

### Task 5: The harness, failing on the Maelstrom without its well

**Files:** Modify `tests/fightkit.js` (`FIGHT_SECTORS.maelstrom = 5`, `RINGS.maelstrom = 450`, the ace's maelstrom branch, tallies `horizon` and `inside`), Create `tests/maelstromfight.test.js`, `tests/bentaim.js`? — no: the aim helper `bentLead(sim, from, target, speed, life)` lives in `tests/fightkit.js`.

**Interfaces:**
- `bentLead(sim, from, targetPos, targetVel, speed, life, out)`: the aim dir whose shot, flown at DT under `sim.wells` (`pullOfWells` with `shot`), passes nearest the target's straight-line motion; a few Newton steps from the straight lead; null with no lead.
- Tallies: `horizon` (damage taken in steps the player ends inside any zone), `inside` (seconds inside any zone).

- [ ] **Step 1:** the ace's branch: while any well's `level` is above its rest by 0.05 or its clock is in the rise, fly straight away from the boss boosting; else shoot the nearest standing clamp then turret with `bentLead`, turning back to the ring inside `NEAR`, and circle when none stands.
- [ ] **Step 2:** `tests/maelstromfight.test.js`: the table and the bands (strafer ≥ 40 hull/min averaged; strafer `inside > 0` every phase; ace `inside ≤ 2` every phase; ace ≤ 10 hull/min every phase; strafer hull 3 ≥ 2 ≥ 1).
- [ ] **Step 3:** run — FAIL (no well, no zone: strafer hull ≈ 0, never inside). Record the table.
- [ ] **Step 4:** commit `Maelstrom 1: its harness, failing before its well and horizon`.

### Task 6: The well and horizon on, tuned

**Files:** Modify `src/sim/ai.js` (`ROLE_STATS.maelstrom.well`, `.zone`), the todo test in `tests/wells.test.js`; Test `tests/maelstrom.test.js`

- [ ] **Step 1: failing tests:** `its well pulls a cruiser in at its peak and lets a booster out` (player 450 off flying straight away at cruise through a peak: closer after the hold; boosting: farther); `a bolt aimed straight at its core misses it, and one led round the pull hits` (bentLead); `the player inside its horizon burns, more the deeper` (drain at 0.9 vs 0.5 of the zone's radius); the Task 1 todo made a real test.
- [ ] **Step 2:** run — FAIL. **Step 3:** the spec's numbers: well `{ strength: 85, core: 150, reach: 900, swirl: 0.5, bend: 4, at: [0,0,0], pulse: { period: 10, rest: 0.3, rise: 1.5, hold: 2.5, fall: 1 } }`, zone `{ radius: 1.4, share: true, dps: 12, core: 4, at: [0,0,0] }`.
- [ ] **Step 4:** run `tests/maelstromfight.test.js`; tune the "about" numbers until every band holds, record each move and why for Built: PR 1.
- [ ] **Step 5:** `npm test` — PASS. Commit `Maelstrom 1: its well and horizon, tuned to the bands`.

### Task 7: Its place in the game

**Files:** Modify `src/sim/run.js` (`BOSS_FROM.maelstrom = 5`), `src/sim/encounterfacts.js` (maelstrom, clamp), `src/sim/encounters.js` (Bosses ids), `src/ui/hud.js` (`BOSS_NAMES`), `src/main.js` (`BOSS_PHASE_NOTES` `{ 2: 'PULL SURGING', 3: 'HORIZON BURNING' }`, `BOSS_KEYS` a free Shift key, `DEBUG_KEYS` line, `wellSurge` → the beam charge's sound), `src/gen/palettes.js` (maelstrom 'gold'); tests that enumerate bosses (`encounters`, `run`, `score`, `dock`, `matchups`, `bossparts`, `show`).

- [ ] **Step 1: failing test** in `tests/encounters.test.js`: the maelstrom's entry names its pull, its curving shots and its horizon, and its tip says to boost away when the core flares and to aim against the swirl; the clamp has a part entry; the show stages 8 variants.
- [ ] **Step 2:** run — FAIL. **Step 3:** implement. **Step 4:** `npm test` — fix the lists that enumerate bosses (keep every other boss). PASS.
- [ ] **Step 5:** commit `Maelstrom 1: its entry, sector, HUD, debug key and livery`.

### Task 8: Its look

**Files:** Create `src/render/zones.js`; Modify `src/render/actors.js` (`maelstrom` pose: `setTurn` the disc by an angle advanced at `DISC_SPIN · (1 + 2·level)` per second, `setGlow(0.3 + 0.7·surge)`; create and sync the zone view), Test `tests/render-pure.test.js` or a new `tests/zoneview.test.js` (pure parts only: the rim colour ramp function).

- [ ] **Step 1: failing test:** `the horizon's colour runs amber at its rim to red at its middle` — `zoneColour(t)` exported from `src/render/zones.js` (t 0 rim, 1 centre): r high throughout, g falling from about 0.55 to about 0.1.
- [ ] **Step 2:** run — FAIL. **Step 3:** implement (one sphere mesh per zone, a fresnel ShaderMaterial, additive, `depthWrite: false`, `DoubleSide`; brightness `0.6 + 0.6·level` of its carrier's well). **Step 4:** run — PASS; `npm run build`.
- [ ] **Step 5:** browser check on port 5196 (`PORT=5196 node serve.mjs` from the worktree, `preview_start {url}`): stage it with its debug key, screenshot in play (the rim, the disc, a surge) and the Encounters tab; confirm the hyperspace jump at its size. Commit `Maelstrom 1: its horizon's rim and its turning disc`.

### Task 9: Docs and hand-off

- [ ] CHANGELOG `[Unreleased]` → Added: the Maelstrom; gravity wells, shot bending and danger zones as reusable parts. Spec: "Built: PR 1" (numbers, before/after table, moves). Backlog: deferred minors. `npm test`; review; merge.
