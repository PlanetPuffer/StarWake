# Manoeuvring thrusters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Small RCS jets that fire from a ship's hull against its turns, rolls, brakes and sideways pushes.

**Architecture:** Thruster points are planned from the scaled plan's parts (no rng) in `src/gen/thrusters.js` and stored
on the plan. The render (`src/render/thrusters.js`) reads each ship's motion over the sim's last step (angular velocity
and acceleration in its own frame), turns it into a level per jet, and draws the lit jets in one pooled InstancedMesh
that the actors own.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-27-thrusters-design.md`

## Global Constraints

- No draws from any rng: thrusters come from the plan's geometry alone.
- Only plans with `engines.length > 0` get thrusters; big = radius ≥ 20 (10 jets), else 14.
- Nozzle width 0.09 R (ship), 0.05 R (big); flame length up to 4.5 widths.
- Turning drive `(τ̂·ω)·R`: dead 0.6, full 3 u/s. Push drive `(F·a)` over scale `min(1, √(3/R))`: dead 4, full 30 u/s².
- Colour `(1.1, 1.25, 1.55)`; decay time 0.05 s; at most 160 jets drawn, the player's first.
- No jets on a ship arriving, cloaked (the player), or dead.

## Review Focus

- A spawn or teleport (velocity set to zero, a respawn) must not light a big lasting flare: the decay keeps it to a puff.
- Frames with no sim step (high refresh) must not flicker jets off: the motion is the last step's, held.
- Zero step time (before the first step) must give no motion, not NaN.
- A ship removed mid-frame (despawn) leaves no jet behind: the pool is rebuilt from the live ships every frame.
- Ships without thrusters (creatures, needlefins, ground targets) cost nothing and never throw.

---

### Task 1: Plan thruster points

**Files:**
- Create: `src/gen/thrusters.js`
- Modify: `src/gen/shipplan.js` (`planShip` return)
- Test: `tests/thrusters.test.js`

**Interfaces:**
- Produces: `planThrusters(parts, radius) → Array<{ at: [x,y,z], dir: [x,y,z], size: number }>`; `BIG_RADIUS = 20`;
  `plan.thrusters` (an array, empty for plans without engines).

- [ ] Test `every design with engines plans thrusters, and those without plan none`: for each role in `ROLE_RADIUS`,
  seeds 0–11 of `planShip(createRng(seed), role)`: `thrusters.length` is 14 (radius < 20) or 10 (≥ 20) when
  `engines.length > 0`, else 0; every `dir` is unit; every `at` lies within `radius`; same seed → deepEqual plan.
- [ ] Test that a fighter's set has jets exhausting each of ±X, ±Y at both fore (z < 0) and aft (z > 0), two exhausting
  −Z, and wingtip jets at the widest |x|.
- [ ] Run, see them fail; implement; run, see them pass; commit.

### Task 2: Jet levels from the flight's motion

**Files:**
- Create: `src/render/thrusters.js`
- Test: `tests/thrusters.test.js`

**Interfaces:**
- Produces: `shipMotion(prevQuat, quat, prevVel, vel, dt, omega, accel)` (writes local-frame ω and a, zeroes both for
  dt ≤ 0); `jetLevels(thrusters, radius, omega, accel, out)` (writes 0–1 per jet into `out`, returns it).

- [ ] Tests driven by `stepFlight` on a real flight state and a real fighter plan:
  - a yaw right lights the nose's −X jet and not its +X jet;
  - a pitch up lights the nose's −Y jet;
  - a roll right lights the right tip's +Y jet;
  - a throttle cut from full lights both retros;
  - a velocity drifting left of the nose (pulled right by the alignment) lights the −X jets fore and aft;
  - straight flight at a steady speed lights none (all exactly 0);
  - dt 0 gives zero motion.
- [ ] Run, fail, implement, pass, commit.

### Task 3: The pooled jets view, wired into the actors

**Files:**
- Modify: `src/render/thrusters.js` (add `createThrusters`), `src/render/actors.js`
- Test: `tests/thrusters.test.js`, `tests/actors.test.js`

**Interfaces:**
- Produces: `MAX_JETS = 160`; `createThrusters(parent, max = MAX_JETS) → { mesh, levelsFor(entry), draw(list, dt, time), dispose() }`
  where `list` items are `{ pose (Object3D: position, quaternion), plan, levels (Float32Array) }`.
- actors: per entry `prevVel`, a `stepDt` from `sim.time` across `beforeStep`; per frame each drawable ship's targets
  from `shipMotion` + `jetLevels`, eased (rise at once, fall over 0.05 s), then `draw`.

- [ ] Test `the pool never draws more than its maximum`: 40 fake ships with every level at 1 → `mesh.count === max`.
- [ ] Test `the jets draw nothing for ships at rest` and the drawn jets sit at the ship's pose.
- [ ] Actors test: a turning player draws jets; one flying straight at a steady speed draws none.
- [ ] Run, fail, implement, pass; full `npm test`; commit.

### Task 4: Changelog, browser check, review

- [ ] CHANGELOG `## [Unreleased]` → `### Added` entry.
- [ ] Build, serve on 5201, screenshots: the player turning and braking, an enemy manoeuvring; tune sizes if needed.
- [ ] Fresh opus subagent review; fix confirmed findings with failing-first tests; deferred minors in `docs/backlog.md`.
