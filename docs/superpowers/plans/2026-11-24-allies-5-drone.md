# Allies 5: the Wingman drone, redrawn — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** The Wingman drone stops being a spinning octahedron and becomes a small craft of the ship kit: a dark
fuselage tapering to a lit sensor eye, two swept stub wings, two small tail fins, one engine whose glow and flame
follow its own speed, and `DRONE_COLOR` glow lines along its spine and the wings' leading edges. Radius 1.2, about 2.4
long, unrimmed, its halo kept and smaller. It faces along its motion and turns onto your target while it can fire on
it. The cradle on your ship docks the same craft, scaled down. Nothing in `src/sim/` changes.

**Architecture:** The craft is plain data in a new `src/gen/droneplan.js`: `planDrone()` (the fixed design, no rng,
scaled to `DRONE_RADIUS` by the measure `planShip` uses), `DRONE_PALETTE` (its dark livery, glow `DRONE_GLOW`) and
`dockedDrone()` (the craft scaled into the cradle, its mirrored parts spelled out both sides, since a cradle sits off
the ship's centre line, and its materials `droneHull` and `droneGlow`). `DRONE_COLOR` moves out of `render/drone.js`
into it as `DRONE_GLOW`, so `render/drone.js` can build its mesh with `buildShipMesh` without an import cycle
(`ships.js` read the colour from `drone.js`). `render/drone.js` keeps the view: position as today, its heading and
thrust worked out from `sim.drone` and the player (`droneHeading`, `droneThrust`, both exported and pure), the halo.
`hardware.js` docks `dockedDrone()` on the cradle; its placer scales a plate's outline with the item unit, as it
scales sizes. `ships.js` gives the cradle's craft its two materials and `setDocked` shows or hides both.

**Spec:** `docs/superpowers/specs/2026-11-23-allies-design.md`, "The Wingman drone, redrawn", Delivery item 5, and
the call for the owner 13.

## Global Constraints

- Render-only. `stepDrone`, `sim.drone`, its station, bolts and scoring untouched; a pinned trace of the sim's drone
  (taken before the change) still matches.
- Radius 1.2 ± 0.05, length about 2.4, smaller than every player ship.
- Draw calls bounded: hull, dark trim and glow lines are one merged mesh each, plus the engine sprite, the flame and
  the halo: **6**.
- Unrimmed; a dark hull; glow lines, eye and nozzle in `DRONE_GLOW`.
- No import cycles; delete the octahedron code; CHANGELOG `[Unreleased]` under Changed; the spec's "Built: PR 5".
- Stay in the drone's own drawing: `gen/droneplan.js`, `render/drone.js`, the cradle in `gen/hardware.js` and its
  materials in `render/ships.js`, and the one call in `render/actors.js` (it now passes the player and `dt`; it was in `render/view.js` until Encounters 3 moved it).

## Review Focus

1. The sim is unchanged, and the view's "can fire" rule for turning onto the target matches `stepDrone`'s.
2. The heading: along the drone's motion, onto your target when it may fire, held when it is still; no flips or NaN
   when the motion is along your up.
3. The cradle's craft is the flying craft scaled, mirrored parts reflected correctly (rotations and outlines), inside
   the hardware bounds tests.
4. The draw-call bound and the materials disposed.

### Task 1: The craft as data
- `src/gen/droneplan.js`: `DRONE_GLOW`, `DRONE_RADIUS`, `DRONE_PALETTE`, `planDrone()`, `dockedDrone()`.
- Tests (`tests/dronecraft.test.js`): radius and length; the parts present (hull, wings, fins, engine and its
  nozzle, the eye at the nose, glow lines); one engine at the back; no rng (two plans equal); smaller than the
  player ships; the docked craft is the plan scaled, both sides spelled out, on the droneHull and droneGlow
  materials.

### Task 2: The view
- `src/render/drone.js`: the mesh from `buildShipMesh(planDrone(), DRONE_PALETTE)` plus the halo; `droneHeading`,
  `droneThrust`; `update(drone, player, alpha, time, dt)`; the octahedron deleted. `actors.js` passes the player and dt.
- Tests: draw calls ≤ 6 and unrimmed; the heading follows motion, turns onto a target in range, not one past range
  or while cloaked, holds when still; the flame grows with speed; dispose frees what it built.

### Task 3: The cradle
- `hardware.js` docks `dockedDrone()`; its placer scales outlines; `ships.js` `droneHull` and `droneGlow` replace the
  `drone` material, `setDocked` toggles both.
- Tests: the docked-drone test in `hardware.test.js` finds both meshes and hides and shows them; the hardware bounds
  tests still pass.

### Task 4: The sim trace and the docs
- A pinned trace of `sim.drone` over a flight with a target, taken on main before the change.
- CHANGELOG, the spec's "Built: PR 5", `docs/backlog.md` "Allies, part 5" for deferred minors.
