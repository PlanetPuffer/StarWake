# Surface Fight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The second of planet descent's three PRs: the fight on a surface. Ground targets to destroy (the
objective), enemies that follow you down and fly without flying into the ground, and the low-flying bonus. Still
reached by debug key L; the run does not visit surfaces yet.

**Architecture:** Ground targets are enemies of three new roles that sit on the ground (`e.grounded`): anchored,
never counted toward MAX_ENEMIES, hurt and scored like any enemy. A surface sim with a sector places them, keeps
`sim.objective`, and runs a surface director that sends groups drawn from the sector's own role mix while the
objective stands. Every flier's controls pass through a pull-up in `aiControls` on a surface.

**Tech Stack:** Three.js 0.170, esbuild single file, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-planet-descent-design.md`

## Global Constraints

- Ground targets: 4–6 per surface, scaling with the sector. Shield generator (tough, no weapon), anti-air turret
  (fires up at you in a cone), creature hive (spawns spores; only where the sector's creatures would appear).
- The objective is done when every ground target is destroyed; each scores when destroyed, and all of them pay a
  surface bonus. It can be skipped (PR 3 lets you climb out); nothing here forces it.
- Fliers come from the sector's own role mix (`roleMix(sector, environment)`), raiders and creatures alike;
  bosses stay in space. A dormant mimic lies on the ground as a boulder.
- Low flight: below 40 over the surface at over 70% of top speed, a meter fills and scores each second into the
  combo.
- Space play is unchanged.

## Review Focus

1. **A target on a slope or an island edge** sits on the ground, not floating or buried (placed on flat dry ground,
   at the surface height).
2. **A flier diving at the player near the ground** pulls up instead of crashing, without the pull-up making it
   unable to attack a player flying low.
3. **The last target destroyed by a blast that also kills others** pays the surface bonus once.
4. **A hive's spores** never exceed the enemy cap, and stop when the hive dies.
5. **Low flight over water or lava** counts the height over the liquid, not over the sea floor.

---

### Task 1: Ground target roles

`src/sim/ai.js` ROLE_STATS: `generator` (hull 320, shield 120, no fire), `flak` (hull 110, fireInterval 0.5),
`hive` (hull 220, brood-like spawner). Behaviours: `flak` fires at the player inside 650 and within 70° of its up,
leading the shot; `hive` sends a spore every 5 s while the player is within 800 and fewer than 4 of its spores live
(act `'brood'`); `generator` holds. `src/gen/shipplan.js`: designs and ROLE_RADIUS (generator [7, 9], flak
[4.5, 5.5], hive [8, 10]). Points in world.js: generator 300, flak 250, hive 350. Tests: designs plan for each
role; the flak AI fires only in its cone and range; the hive AI's cadence and cap.

### Task 2: Placing the targets and the objective

`createSim` with `surface` and a `sector`: `count = clamp(3 + ceil(sector / 3), 4, 6)` targets at spots at least
350 apart within 1500 of the centre, on dry ground whose normal's y is at least 0.85, the first at least 500 from
the start; a hive in the mix only when the sector's role mix has creatures. `sim.objective = { total, left, done }`;
`targetDown` (with `left`, `total`) when one dies and `objectiveDone` (with `bonus = SURFACE_BONUS × sector`,
SURFACE_BONUS 400) when the last does. Mimics in the mix lie dormant on the ground (one or two). Tests: counts and
spacing per sector, every target on dry flat ground at the surface height, the bonus paid once even when a blast
kills the last two, no targets without a sector.

### Task 3: The surface director and the pull-up

World: while the objective stands, a group from the mix every 6–10 s when it fits under MAX_ENEMIES, spawned
400–600 from the player and SPAWN_HEIGHT over the ground; after it is done, none. ai.js: on a surface,
`aiControls` passes non-creature controls through `pullUp`: if the ship's path over the next 2 s comes within its
radius plus 35 of the surface, it steers to climb (a blend of its heading and the sky's up, by how close), and its
throttle never lets it fall below 1.3× its stall speed. Tests: groups keep arriving while targets stand and stop
after; a dart chasing a player flying 30 over the ground survives 20 s; a flier never stalls.

### Task 4: Low flight

World: `sim.low = { time, on }`; each full second below 40 over the surface (the liquid counts) at over 70% of top
speed scores LOW_POINTS (20) × the combo and keeps the combo alive; `lowFlight` events when it starts and stops.
Tests: flying low and fast scores each second; slow or high does not; over water the height is over the water.

### Task 5: HUD, look and sound

HUD: the phase line `TARGETS 2/5 · ALT 124`; a marker with distance on each standing ground target (an edge arrow
when off screen), drawn like the gate's; `LOW FLIGHT` beside the combo while it counts. Messages: `TARGET
DESTROYED · 3 LEFT`, `GROUND TARGETS DESTROYED · +1,200`. View: the generator's core pulses, the hive's pores
glow. Audio: reuse the existing tones (gate chime for the objective). Tests: the HUD's pure helpers.

### Task 6: Docs, review, PR

CHANGELOG, the spec's built notes. Fresh-subagent review, fixes with tests, PR, merge, server and artifact.

## Built

- Every target is at least 500 from the start, not just the first: a target next to the arrival point is
  destroyed before the fight starts.
- Placement walks a shuffled, jittered 40-unit grid over the field instead of random tries, and a spot also needs
  a level footprint (dry, and within 6 of its height out to 16, checked on 4 rings of 16 points), so a target never
  sits on a ledge by a crevasse wall. Every biome fits 6 targets.
- The pull-up applies to every free flier, creatures included (woken mimics and leeches flew into hills without
  it); the stall floor applies only to raiders, since creatures do not fly on wings. The path is sampled every 8
  units or less, because samples 26 apart missed sharp ridges.
- The chase test follows a flyable path 30 over the ground rather than teleporting the player up cliffs.
- Hive spores leave nose first within about 42° of the sky's up (not the hive's tilted up), so they clear the slope
  they hatch on.
- Ground targets and dormant mimics start at rest: the spawn speed from `createFlightState` was carried into the
  spores they hatched.
- The objective counts any destruction of a target, including a rammer's blast and the debug `K`.
- The status line counts targets destroyed (`TARGETS 1/4`), so it rises as you go.
- `CREATURE_LOOKS` in the view became `LOOKS`, since the generator and the hive animate too.
- After review, the pull-up was reworked. Its clearance is 35 or the player's own height over the ground (less the
  ship's radius, never under 6), whichever is lower, and a path that meets the player ends there: before this, the
  band under 40 that low flight pays for was out of reach for leeches, spores and rammers. It steers with the sky
  as up, so a ship rolled over levels its wings as it climbs, and it climbs out from the slope it would hit as well
  as up, so it turns from a mesa wall too tall to climb. A blend that let the ship's own steering share control near
  the margin was tried and dropped: it caught a fast low player more often but lost ships to mesa walls.
- A hive's timer runs only while it could send a spore, and a spore it sends in the step it is destroyed does not
  hatch. With no spot for any target, a surface has no objective.
- Dormant mimics count toward MAX_ENEMIES on a surface, as they do in space.
- Not fixed, outside this PR: dormant mimics in space keep their spawn speed, as before.
