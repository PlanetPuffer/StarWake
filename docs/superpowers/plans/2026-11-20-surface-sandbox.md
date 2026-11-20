# Surface Sandbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The first of planet descent's three PRs: fly a planet's surface (atmospheric flight, streamed terrain,
sky, fog, clouds, ground collision), reached by a debug key. Nothing in the run changes.

**Architecture:** One sim, two arenas. `createSim` takes `surface: { biome }`; with it the sim has a heightfield
(`sim.terrain`) instead of rocks, hulks and bodies, a square arena with a ceiling, and flies ships with
`stepAtmosphere`. Every weapon and damage rule is reused. `createView` builds a surface world (terrain chunks,
sky, liquid, clouds) in place of the space one.

**Tech Stack:** Three.js 0.170, esbuild single file, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-planet-descent-design.md`

## Global Constraints

- The space flight model stays exactly as it is: `stepFlight`'s existing tests pass unchanged.
- Everything is generated in code: no asset files. The build may grow toward about 300 KB.
- Surface: 4000 × 4000 (half 2000), ceiling 900 above the mean ground, drawn to a fog distance of about 1500.
- Biomes: `rocky`, `ice`, `desert`, `lava`, `ocean`. Ocean water and lava are liquids that count as ground.
- Stall below 40% of the ship's top speed; yaw at half its space rate; the autopilot banks up to 60°.
- Files are CRLF. Commits as PlanetPuffer, no attribution lines.

## Review Focus

1. **A ship far from the origin** (near the arena's corner) still finds terrain under it: heights are defined
   everywhere, not only inside the square.
2. **A dive straight down at full boost** never tunnels through the ground in one step (the ground check is by
   height, not by sphere overlap, so any depth below the surface is a contact).
3. **Flying inverted or vertically** gives no NaN: lift uses the up vector's height, and the weathervane skips a
   zero velocity.
4. **The camera at the ceiling or beyond the square** still has terrain chunks under it (streaming follows the
   camera, not the arena).
5. **Leaving the surface by the debug key** disposes the chunks, sky and clouds (no geometry left in the scene).

---

### Task 1: Atmospheric flight

**Files:** Modify `src/sim/flight.js`; Test `tests/flight.test.js`

**Interfaces — produces:**
- `ATMOSPHERE = { gravity: 30, stall: 0.4, yaw: 0.5, weathervane: 1.5, authority: 0.3, bank: 60° }`
- `liftOf(speed, p) → [0, 1]`: `min(1, (speed / (p.maxSpeed × stall))²)`
- `stepAtmosphere(s, c, p, dt)`: the space step with yaw × `yaw`, control authority × `authority + (1 −
  authority) × lift`, velocity alignment × lift; then gravity down less lift × max(0, up.y); then, in a stall,
  the nose turned toward the velocity at `weathervane × (1 − lift)` rad/s.
- `steerTo(s, aimDir, aimUp, gain, bank = BANK)`: the bank angle becomes a parameter.

Steps: tests first — level flight at cruise keeps its height within a few units over 5 s; at minimum throttle
the ship sinks and its nose drops below the horizon; banked 90° it sinks faster than level; `liftOf` is 1 at
top speed and 0 at rest; a vertical climb and an inverted ship stay finite. Watch them fail, refactor
`stepFlight`'s body into a shared core taking `(yawScale, authority, align)`, add `stepAtmosphere`, run the whole
suite (the old flight tests must not change). Commit.

### Task 2: Terrain

**Files:** Create `src/gen/terrain.js`; Test `tests/terrain.test.js`

**Interfaces — produces:**
- `BIOMES`, `SURFACE = { half: 2000, ceiling: 900, fog: [300, 1500] }`
- `planSurface(seed, biome)` → `{ seed, biome, sky: { zenith, horizon }, ground: [colours], liquid: { kind:
  'water'|'lava', level } | null, sunElevation }`
- `createTerrain(plan)` → `{ plan, heightAt(x, z), surfaceAt(x, z), normalAt(x, z, out), liquidAt(x, z),
  ceiling, mean }`; `surfaceAt` is the height of the ground or the liquid over it, whichever is higher.

Biome shapes (layered `fbm3(noise, x, 0, z)`): rocky ridged mountains to ~350 cut by canyons; ice gentle fields
with narrow crevasses; desert dunes along a wind direction plus terraced mesas; lava plains with lava filling
the lows; ocean mostly below a water level of 0, islands rising to ~120.

Tests: the same seed and biome give the same heights, another seed differs; heights are finite and within each
biome's band across the square and beyond it; ocean has both water and land; `surfaceAt ≥ heightAt` and ≥ the
liquid level; `normalAt` is unit length with a positive y; `planSurface` throws on an unknown biome. Commit.

### Task 3: The surface arena in the sim

**Files:** Modify `src/sim/world.js`; Test `tests/surface.test.js`

**Interfaces:**
- Consumes: Task 1's `stepAtmosphere`, `ATMOSPHERE.bank`; Task 2's `planSurface`, `createTerrain`, `SURFACE`.
- Produces: `createSim({ …, surface: { biome } })`; `sim.terrain` (null in space); `sim.phase === 'surface'`;
  constants `GROUND_CRASH = 30` (closing speed that destroys), `SCRAPE_DPS = 40`, `LAVA_DPS = 60`.

Behaviour: no rocks, hulks or bodies; the player starts 250 above the ground at the centre, level, throttle 0.7;
every ship flies by `stepAtmosphere` except creatures, which keep `stepFlight`; the player's autopilot banks at
`ATMOSPHERE.bank`; ground contact (by height, normal from `normalAt`, the liquid counts) shoves the ship out,
destroys it above `GROUND_CRASH`, otherwise hurts it by the impact and scrapes `SCRAPE_DPS`; lava burns
`LAVA_DPS`; bolts, ordnance and beams stop at the ground (a bolt's stop emits a `hit` with no target); outside
the square or above the ceiling counts as outside (turned home as at the boundary); the wave director does not
run.

Tests: a surface sim has no rocks or bodies and the player starts above the ground; diving into the ground at
speed destroys the player; a shallow scrape hurts but leaves them alive; a bolt fired at the ground stops there;
flying past the square's edge turns the ship home; a creature does not fall; a space sim is unchanged (the
suite). Commit.

### Task 4: The surface world in the view

**Files:** Create `src/render/surface.js`; Modify `src/render/view.js`, `src/render/textures.js` if needed; Test
`tests/render-pure.test.js`

**Interfaces — produces:** `createSurfaceWorld(sim, root, scene)` → `{ update(time, camera), dispose() }`;
pure helpers `chunkKey(i, j)`, `chunksAround(x, z, radius, size)` (nearest first).

Terrain in chunks of 160 units, 20 cells a side, coloured per vertex by height and slope from the biome's
palette, normals from the heights (one cell of border, so chunks meet without seams), built nearest first, at
most 3 a frame, dropped beyond the view radius plus a chunk. A sky dome (horizon to zenith gradient, sun glow)
that follows the camera; `THREE.Fog` in the horizon colour; a liquid plane following the camera (water: blue,
glossy, slightly see-through; lava: glowing orange); about 120 cloud sprites in two layers drifting with a wind.
Lights: a sun from the star's colour at the plan's elevation, a hemisphere light in the sky and ground colours.

`createView` builds this world when `sim.terrain` is set and the space one (backdrop, fog, nebula clouds,
planets, star, lights, asteroids, wrecks, space dust) otherwise; both are disposed with the view.

Tests: `chunksAround` covers the radius, is nearest first, and keys are unique. Visual check in the browser.
Commit.

### Task 5: The debug key, altitude readout, wind, aim levelling

**Files:** Modify `src/main.js`, `src/input/aimframe.js`, `src/ui/hud.js`, `src/audio/audio.js`; Tests
`tests/aimframe.test.js`, `tests/hud.test.js`

- `aim.level(up, rate, dt)`: rolls the frame about its forward so its up turns toward `up` (skipped when the
  forward is within a few degrees of vertical). `main.js` levels the aim each step on the surface.
- Debug key **L**: rebuild this sector as a surface, its biome from the sector's descendable planet (rocky or
  ice; otherwise rocky); on a surface, the next biome in order. **N** goes back to space as before. Marks the run
  assisted. Help line added.
- HUD: on the surface an altitude readout (`ALT 123`, height above the surface below).
- Audio: `setWind(level)`, filtered noise rising with speed in atmosphere, silent in space.

Tests: `level` brings a rolled frame's up to the sky's up and leaves a vertical frame alone; the HUD shows the
altitude on a surface and not in space. Commit.

### Task 6: Docs, review, PR

CHANGELOG `[Unreleased]`, README debug keys, the spec's "built:" notes. Fresh-subagent review, fixes with tests,
PR, merge, refresh the server and the artifact.

## Built

- Chunks are 320 units of 32 cells (fewer draw calls than 160 of 20), two built a frame, kept within 1900 of the
  camera; the ground and liquid are fogged by distance from the camera, not by depth, so the far edge stays in
  the fog at the sides of the screen.
- The fog runs from 450 to 1600 (the plan said about 1500); the sky is drawn at 60% of its colours.
- `groundHit` walks a segment in steps of at most 8 units, so long beams (the lance, a sniper's line, the
  dreadnought's beam) stop at the first hill on their way.
- `planSurface` takes no planet colours yet: matching the planet seen from space comes with planet sectors.
