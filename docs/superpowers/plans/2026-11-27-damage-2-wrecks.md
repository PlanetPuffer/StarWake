# Damage 2: wrecks that break apart — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** A destroyed ship breaks into chunks of its own model that drift and tumble away with its momentum and fade; a big wreck's largest chunks linger as drifting sim hulks that block shots and can be flown into.

**Architecture:** The sim decides the cut (`src/sim/wreck.js`: seed points in the ship's frame from its own `wrecks` rng fork, and each cell's centre and reach measured from the plan's parts) and, for a big wreck, makes wreck hulks: unbreakable spheres in the obstacle grid, stepped each step (drift, drag, life, a shrinking fade) in `world.js`. The `explode` event carries the cut. The view (`src/render/wreckage.js`) cuts the ship's drawn mesh triangle by triangle into those cells and flies each chunk: a visual chunk on its own, a hulk's chunk on its sim sphere.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-27-damage-and-wrecks-design.md` (section 2)

## Global Constraints

- Chunks: 3 (small), 4 (big: radius ≥ 4), 6 (capital: radius ≥ 15).
- Big only in space, never a boss part (`mount`), never the player; needlefins break into nothing (they only burst).
- Hulks per wreck: 2 (big), 3 (capital), the cells of largest reach; sphere radius 0.8 × reach; never born overlapping the player.
- Hulk drift: 0.5 × the ship's velocity + 3 u/s outward, drag 0.35/s; life 20 s (big) or 40 s (capital); shrinks over its last 2 s.
- At most 12 wreck hulks; past that the oldest starts its fade.
- Visual chunks: life 2.5–3.5 s, shrink over the last 0.6 s, at most 32 (past that the oldest goes at once); fall on a surface.
- One shared vertex-coloured material for every chunk, present from the view's build (compiled once).
- Sim randomness only from `createRng(seed).fork('wrecks')`.

## Review Focus

- A big ship destroyed right beside the player: no hulk on top of the player (test, Task 2).
- A boss's death destroys all its parts in one step: chunk pool stays at its bound (test, Task 3).
- A hulk fading out: its sphere shrinks with its drawn chunk, then leaves the grid (test, Task 2).
- The player's wreck (no despawn follows): it breaks once, its hidden mesh stays intact for the run's end (test, Task 3).
- A ship that dies the frame it spawned (never posed): the cut still uses its own frame (test, Task 3).

---

### Task 1: The cut (`src/sim/wreck.js`)

**Interfaces — produces:** `wreckClass(ship, inSpace) -> 'small'|'big'|'capital'`; `WRECK_CHUNKS`, `WRECK_HULKS`, `HULK_LIFE`, `HULK_FADE`, `MAX_WRECK_HULKS`, `HULK_FILL`; `cutPlan(plan, rng, count) -> [{ seed: Vector3, center: Vector3, reach: number }]` (ship frame).

- [x] Tests (`tests/breakup.test.js`): classes by radius, space, mount, player; `cutPlan` same rng → same cells, `count` cells, seeds spread along the plan's longest extent, every part sample nearest its own cell's seed, reaches > 0 for a frigate.

### Task 2: Wreck hulks in the sim (`src/sim/world.js`)

- [x] `destroy` builds the cut (`breakUp`) and emits it on `explode` as `wreck: { quaternion, velocity, cells: [{ seed, center, hulk }] }`; `sim.wreckHulks` list; `stepWrecks(dt)` before the projectiles step; `rebuildObstacleGrid` includes them.
- [x] Tests (`tests/breakup.test.js`): a frigate's death leaves 2 hulks in the grid; a bolt fired through one stops on it (`hit` with `targetId: null`); a ship flown into one is pushed out; a dart leaves none; a boss leaves 3; none on a surface; none on the player; hulks drift and slow; they fade, shrink and leave; never more than 12; two sims of one seed break the same.

### Task 3: The chunks drawn (`src/render/wreckage.js`, `actors.js`)

- [x] `cutMesh(mesh, cells) -> (BufferGeometry | null)[]`, one per cell, relative to its centre — every triangle of the ship's drawn meshes (not its sprites or additive flames), in the ship's frame, to the cell whose seed is nearest its centroid, coloured from its material, scorched.
- [x] `createWreckage(group, effects)` → `{ break(entry, ev), update(dt, fall), get visual, get hulks, dispose() }`; actors call `break` on `explode` with a `wreck` (before the despawn), `update` per frame.
- [x] Tests: the chunks' triangles are exactly the ship's (counts add up, each chunk triangle is one of the mesh's); the visual pool stays ≤ 32 under a boss's death; a hulk's chunk sits at its sim sphere and scales with it; visual chunks fade and go.
- [x] Browser check; CHANGELOG; full suite.
