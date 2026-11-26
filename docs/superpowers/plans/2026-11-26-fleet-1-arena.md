# Fleet battles PR 1: the arena as a per-sector size — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the arena's radius a property of the sector (default 1,600; 2,600 for a battle), read from the sector
everywhere the old constant was, with the field thinned at the large size, a debug key to fly it, and a step-time
benchmark holding the large sector to the normal one's cost.

**Architecture:** The arena rides on the run (`run.arena`), into the sector (`sectorOptions` → `sector.arena`), into
the plan (`planSector(..., { arena })` → `plan.arena`). The generator derives the field's radius from it
(`FIELD_RADIUS × arena / ARENA_RADIUS`) and spreads the same rock, hulk, satellite and cloud counts over it; bodies
sit beyond the scaled field as they sit beyond today's. The sim reads `plan.arena` wherever it read
`BOUNDARY_RADIUS`. The constant is renamed `ARENA_RADIUS` (the default) so a stale read fails loudly at import.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-26-fleet-battles-design.md` (PR 1 only).

## Global Constraints

- Default arena 1,600: every existing seed's draws, layouts and tests unchanged (multiplying by `arena / ARENA_RADIUS`
  = 1 is exact; scaled integer constants are written `n * field / FIELD_RADIUS`, exact at the default).
- Battle arena `BATTLE_ARENA_RADIUS = 2600`.
- No second code path for big sectors; no new rng draws.
- Thinned-field rule: counts are the environment's recipe, unchanged by the arena; only where things are placed scales.

## Review Focus

- A saved or restarted run with no `arena` field: builds at the default (sectorOptions passes `undefined`, the
  default parameter applies). Test in Task 2.
- Advancing from a large sector: the next sector is normal size. Test in Task 2.
- The surface leg of a planet sector ignores the arena (its square is `SURFACE.half`). Covered by existing surface tests.
- The gate, boss spot, spawns and the turn-back use the large radius in a large sector: a ship at 2,000 is inside.
  Test in Task 1.
- A large sector's step time against a normal one's. Task 4.

---

### Task 1: The arena on the plan and in the sim

**Files:** `src/gen/scene.js`, `src/gen/field.js`, `src/gen/hulks.js`, `src/gen/satellites.js`, `src/sim/world.js`;
tests `tests/scene.test.js`, `tests/legs.test.js`, `tests/sector.test.js`, `tests/world.test.js`, new `tests/arena.test.js`.

**Produces:** `ARENA_RADIUS = 1600`, `BATTLE_ARENA_RADIUS = 2600` exported from `src/gen/scene.js`;
`planSector(seed, env, { ..., arena = ARENA_RADIUS })` returns `plan.arena` and `plan.field` (the field's radius);
`planField(r, { ..., field = FIELD_RADIUS })`, `planHulks(r, count, field = FIELD_RADIUS)`,
`planSatellites(r, env, { ..., field = FIELD_RADIUS })`; `createSim` passes `sector?.arena` to `planSector`.

- [ ] Tests in `tests/arena.test.js`: default plan has `arena` 1600 and is deep-equal to the plan built with
  `arena: 1600`; a 2600 plan of the same seed has the same rock/satellite/hulk/cloud counts, its rocks within
  `plan.field` (= 900 × 2600/1600) and some beyond 900; bodies beyond the scaled field; a sim with
  `sector.arena = 2600` does not turn back a player at 2,000 (no `boundary` event) and does at 2,700.
- [ ] Run, see them fail.
- [ ] Implement: thread `field` through the samplers (disc/slab/sparse radii, cluster centres 250–700, hulk middles
  200–750, scenic planet/star/ringed/moon/descent offsets, corona edge 550–750, clouds), `DESCENT_REACH` → `arena − 200`;
  in world.js replace each `BOUNDARY_RADIUS` read with `plan.arena` (GATE_ZONE becomes a per-sim value), drop the
  re-export. Existing tests read `sim.plan.arena` / `ARENA_RADIUS`.
- [ ] Targeted tests pass; commit.

### Task 2: The arena on the run

**Files:** `src/sim/run.js`; test `tests/arena.test.js`.

- [ ] Tests: `createRun` has `arena` 1600; `sectorOptions(run).sector.arena` is the run's; `restartSector(run, { arena: 2600 })`
  gives 2600; `advanceRun` from a 2600 run gives 1600; a run object without `arena` builds a sim at 1600.
- [ ] Implement (`arena: ARENA_RADIUS` in createRun and advanceRun; `arena: run.arena` in sectorOptions). Commit.

### Task 3: Debug key `O`

**Files:** `src/main.js`, `README.md`.

- [ ] `O` rebuilds this sector from its space leg at the other size (`restartSector(run, { arena })`), says which
  (`BATTLE ARENA · 2,600` / `NORMAL ARENA · 1,600`), marks the run assisted; nothing once the ship is destroyed.
  README debug-keys line. Commit.

### Task 4: Step-time benchmark

**Files:** new `tests/stepkit.js` (helper), new `tests/arenaperf.test.js`.

- [ ] `busySim(arena)`: seed's belt sector (`sector` object for sector 6 with a boss, so waves run), invincible player,
  MAX_ENEMIES filled by `spawnEnemy` round the player; `stepTime(sim, steps)` ms per step; `stepRatio(base, over, pairs)`
  median of interleaved pairs (as timekit).
- [ ] Test: the large sector's median ratio to the normal one ≤ 1.25. Print both ms/step. Commit.

### Task 5: Browser numbers, spec section, review, PR

- [ ] Build, serve on 5197, FPS with the perf overlay at default quality: a normal sector and the same at `O`.
- [ ] "Built: PR 1" section in the spec; full suite; fresh opus reviewer; fixes; PR; rebase; merge.
