# Planet Sectors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The third of planet descent's three PRs: planet sectors in the run. About one sector in three from sector 3
centres on a planet: one space wave, a dive into the atmosphere, the surface fight, a climb back to orbit, and the
boss in space.

**Architecture:** A planet sector is played as three sims built one after another from the same sector seed, called
legs: `space` (arrive, one wave, then `descend`), `surface` (the surface fight from PR 2) and `orbit` (the boss
stage next to the planet, then the gate). The sim says when a leg ends (an `atmosphere` event); `main.js` plays the
transition and builds the next leg, the way a warp builds the next sector. The run record carries what crosses a
leg (score, hull, shield, boost, combo, kills, chips, flawless). The leg logic that does not need the DOM lives in
`run.js`, so a test can pilot a whole planet sector.

**Tech Stack:** Three.js 0.170, esbuild single file, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-planet-descent-design.md` ("The run", "The transition", and PR 3 under
"How it would be built").

## Global Constraints

- From sector 3, each sector is a planet sector with a chance of one in three, drawn from the run's seed, never
  two in a row. A planet sector keeps its environment and adds a descendable planet.
- A planet sector's plan always has a descendable planet (rocky, ice, desert, lava or ocean) whose atmosphere is
  inside the arena. Desert, lava and ocean planets appear in space too.
- Phases: arrive, one space wave, then descend (`DESCEND · DESTROY THE GROUND TARGETS`, the planet marked), the
  surface, then climb (`CLIMB TO ORBIT`), then the boss in space, then the gate. The boss warning plays as you leave
  the atmosphere; the boss arrives BOSS_DELAY later.
- The atmosphere shell is the planet's radius plus 15%. Crossing it while diving inward (in the descend phase)
  starts about 2.5 s of heat glow, camera shake and cloud wash; behind the clouds the sim swaps. Climbing above the
  ceiling plays it in reverse, back to space next to the planet.
- The swap keeps hull, shield, boost, modules, score and combo. Enemies alive in space are dropped.
- The objective can be skipped: climbing above the ceiling leaves at any time. Near the ceiling with targets
  standing the HUD warns `OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY`.
- Bosses stay in space. Non-planet sectors play exactly as before.

## Review Focus

1. **The ship destroyed during a transition** (between the trigger and the swap): no swap; the death and the run
   summary go as usual.
2. **Leaving the surface with targets standing:** the orbit leg still brings the boss, the score keeps what was
   earned, no surface bonus is paid.
3. **The descent planet against the arena's edge:** its shell can always be reached without the boundary turning
   the ship back, and the orbit leg's start is inside the arena.
4. **The run banked mid-leg** (End run, leaving the page, death on the surface): kills, chips and score count every
   leg exactly once.
5. **Debug keys during a leg** (`N`, `Shift+N`, `L`): `N` goes to the next sector's space leg; `L` drops to this
   sector's surface leg (making it a planet sector, assisted), again cycling the biome.

---

### Task 1: Planet types and the descent planet

`src/gen/scene.js`: scenic planets pick from `rocky, ice, gas, desert, lava, ocean`; moons stay rocky or ice. A
descendable planet's colours are one of its biome's ground palettes (`[low, high, steep]` from terrain.js, which
exports `groundPalettes(biome)`), and the planet records the index as `ground`; gas giants keep their own palettes.
`planSector(seed, environment = null, { descent = false } = {})`: with `descent`, `plan.descent` is the index of a
descendable planet: the first existing one that qualifies, else a new scenic planet of a descendable type drawn
from its own fork (`'descent'`), so the rest of the plan is the same as without it. It qualifies when its shell's
nearest point is within `BOUNDARY - 200` of the centre (export `ATMOSPHERE_SHELL = 1.15`; take the boundary as a
parameter-free constant 1600 shared with world.js, moved to scene.js as `BOUNDARY_RADIUS` and re-exported by
world.js), and the new one is clear of the star and the other planets. Without `descent`, `plan.descent = null`.
`src/gen/terrain.js`: `planSurface(seed, biome, ground = null)` uses palette `ground` when given.
`src/render/bodies.js`: shader types and atmosphere colours for desert (dunes and banded sand), lava (dark crust
with glowing cracks that stay lit on the night side) and ocean (water with land where the noise is high, the land in
the planet's colours).
Tests (`tests/scene.test.js`): over 100 seeds × every environment with `descent`, the planet is descendable, its
shell's nearest point is inside 1400, and it overlaps no body; the asteroids, hulks and star are identical with
and without `descent`; all six types appear among scenic planets over 200 seeds; a descent planet's colours equal
`groundPalettes(type)[ground]`, and `planSurface(seed, type, ground)` uses that palette.

### Task 2: Planet sectors in the run

`src/sim/run.js`: `isPlanetSector(runSeed, k, prevPlanet)` (false before sector 3 or after a planet sector, else
`createRng(hashSeed(runSeed, 'planet', k)).next() < 1/3`). The run record gains `planet` (this sector is one),
`leg` (`'space' | 'surface' | 'orbit'`) and `carry` (null, or what crosses a leg). `advanceRun` sets the next
sector's `planet`, `leg: 'space'`, `carry: null`. `waveCount(s, planet = false)` is 1 for a planet sector;
`planWaves(rng, s, environment, planet = false)`. Export the dart pack size as `DART_PACK` from run.js (it is
`PACK` today) and import it in world.js in place of world.js's own copy. Tests: never before sector 3, never two in
a row, deterministic per seed, and between 25% and 42% of the eligible sectors over 400 runs × 12 sectors; a planet
sector plans one wave.

### Task 3: Legs in the sim

`src/sim/world.js`, `createSim({ sector })` reads `sector.planet`, `sector.stage` (the leg) and `sector.carry`:
- The plan is `planSector(seed, environment, { descent: sector?.planet })`.
- A planet sector's space leg clears its one wave into phase `descend` (event `descent`) instead of `boss`. In
  `descend`, the player inside the descent planet's shell while closing on it emits `atmosphere` `{ entering: true }`
  and the phase becomes `leaving` (the director does nothing more).
- The surface leg (`stage: 'surface'`): the ceiling turns no player back; above it, `atmosphere`
  `{ entering: false }` and phase `leaving`. Enemies are still turned back under it.
- The orbit leg (`stage: 'orbit'`): no waves; phase `boss` with `phaseTimer = BOSS_DELAY` and a `bossWarning` at the
  start; the player starts `ORBIT_GAP` (60) outside the shell on the side facing the arena's centre, nose away from
  the planet, at cruise speed.
- `carry` (`{ shield, boost, combo, comboTimer, flawless }`) sets those on the player and the sim after arming.
Tests (`tests/legs.test.js`): the space leg goes wave → `descend` with one `descent` event; diving into the shell
during the wave emits nothing, in `descend` emits `atmosphere` once; climbing past the ceiling on a surface leg emits
`atmosphere { entering: false }` once and nothing on a sandbox surface (`sector` without `stage`); the orbit leg
starts in `boss` with a warning, the player outside the shell, inside the arena (Review Focus 3), heading away;
carry is applied.

### Task 4: Leg hand-over in the run

`src/sim/run.js`: `foldLeg(run, sim, leg)` → the run with this leg's score, kills, chips, hull (no repair), slot and
`carry` taken from `sim`, and `leg` set; `sectorOptions(run, biome = null)` → `{ seed, sector, surface }` for
`createSim` (the surface's biome and ground from the descent planet, or `biome` to override it, debug). `src/main.js`
builds every sector through `sectorOptions`. Tests: a fold carries each field and counts kills and chips once when
the run is then advanced or ended (Review Focus 4); `sectorOptions` gives the descent planet's biome for the surface
leg.

### Task 5: The transition, HUD and keys

`src/main.js`: on `atmosphere`, play the transition (TRANSITION 2.5 s): heat glow and cloud wash in a full-screen
overlay and camera shake, ramping in to cover the screen at SWAP_AT 0.6 s, when the next leg is built (`foldLeg`
then `buildSector`), then fading out; the swap is an `after(SWAP_AT, …)` timer, so a death before it drops it (Review
Focus 1). A heat roar from the existing noise voices. Messages: `descent` → `DESCEND · DESTROY THE GROUND TARGETS`;
arriving on the surface → the biome's name; the orbit leg → its boss warning. `L` drops to this sector's surface
leg (setting `planet`, assisted), again the next biome; `N` and `Shift+N` start the space leg.
`src/ui/hud.js`: phase labels `DESCEND · DESTROY THE GROUND TARGETS` in `descend`; on a run surface with the
objective done `CLIMB TO ORBIT · ALT n`, and within CEILING_WARN (150) of the ceiling with targets standing
`OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY`; a marker on the descent planet in `descend` (`PLANET n`, the
distance to its shell, an edge arrow off screen) drawn like the gate's. Tests: the HUD's pure helpers.

### Task 6: A pilot through a planet sector

`tests/planetsector.test.js`: find a run seed whose sector 3 or 4 is a planet sector; pilot it with `sectorOptions`
and `createSim` the way main.js does: clear the wave, dive into the shell, destroy the targets, climb out, kill the
boss, fly through the gate, `advanceRun`. Assert the score holds every leg's kills and the surface bonus, the hull
crossed each leg unrepaired, the sector counts as cleared, and the next sector is not a planet sector. A second
pilot leaves the surface with targets standing (Review Focus 2).

### Task 7: Docs, review, PR

CHANGELOG, README (debug keys, planet sectors), the plan's built notes. Fresh-subagent review, fixes with tests, PR,
merge, server and artifact.

## Built

- Every planet of a descendable type wears one of its biome's ground palettes, so rocky and ice planets in space
  changed colour too, to match the surface under them. The ice shader was written for the old palettes' order
  (light, mid, dark) and spread the ground's near-white high colour over its lows; it now shades like rocky ground,
  steep-blue basins rising through the low colour to the high snow. Checked by eye against main's ice planets
  through the game's renderer (a shader has no unit test here).
- The descent planet is drawn from its own fork, so the rest of a sector's plan is the same with or without it.
- The space leg's atmosphere trigger needs the `descend` phase: diving at the planet during the wave just meets the
  planet, as in any sector.
- A ship on its way down meets no descent planet between the trigger and the swap: at boost the 0.6 s before the swap
  covers more than the shell's margin (15% of a radius of 380–520), and the ship crashed for 60 hull under the clouds.
- A leg goes on with the sector's loadout as it was armed and left: each secondary's charges and recharge, each
  module running or cooling down, and the nova cross with the shield and boost, and the loadout itself crosses, so a
  change at the pause screen still waits for the next sector (each leg re-armed and refilled from the live loadout
  before review).
- The wash rises by 0.45 s and holds to 0.8 s round the swap at 0.6 s. The passage counts sim steps, as the swap's
  timer does (it counted frame time before review, and drifted from the swap below about 8 fps). A new sector ends a
  passage; only the swap carries one on over the new leg, so a debug jump mid-passage drops the wash.
- The run records the sector's seed (`run.sectorSeed`); every leg is built from it, so after a debug rebuild the
  later legs fly the rebuilt sector. `L` forces a planet sector on it.
- Moons are never descent planets (their atmosphere's margin, 10–22, is too thin to hide the way down), and the
  orbit leg starts at the first spot clear of rocks and hulks by CLEAR_RADIUS: straight out from the planet, else
  tilted off it by up to 30°.
- A planet sector's legs keep the sector's music playing: asking for the music already playing changes nothing.
- The spec's heat glow on the ship's nose is a full-screen wash instead, its edges heat-orange round a cloud-white
  middle: it is what covers the swap, and one effect reads as both.
- Not fixed, minor: `scenicPlanet` names the new types as `BIOMES.slice(2)`; the descent planet's body is found by
  its index among the bodies, which list the planets first; a surface leg plans waves it never flies.
- The sim records its leg as `sim.stage`, so the HUD can tell a run's surface leg (left by its ceiling) from the
  sandbox surface (turned back by it).
