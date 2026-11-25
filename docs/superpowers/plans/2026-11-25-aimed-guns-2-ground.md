# Aimed guns 2: the ground guns turn and aim. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the flak gun, the missile battery, the beam tower and point defense turn on gun mounts and fire from where their
drawn barrels point, and the mortar's tube kicks as a mine leaves it.

**Architecture:** PR 1's `src/sim/pivots.js` mounts (`pivots` on the plan, `ship.pivots` turned by `turnPivot`, drawn by
`setPivot` with a recoil kick) carry each ground gun. The flak gun's AI becomes the turret's. The battery turns its
launcher and fires a due salvo once it is as near the player as its limits allow, its missiles leaving along the rails.
The tower's head is set from its lagging `ai.aim` at once (`aimPivot`). Point defense's world intercept turns its mount,
and its dwell starts once it is on aim.

**Tech Stack:** three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-25-aimed-guns-design.md` ("Each thing", "The PRs", "Built: PR 1").

## Global Constraints

- The rates and limits are the spec's, from its rates table.
  - **Flak:** 1.6 / 1.2 rad/s, pitch 15°–85°, kick 0.3.
  - **Battery:** 0.9 / 0.6 rad/s, pitch 20°–60°, kick 0.35, a salvo within 6°.
  - **Beam tower:** slaved, pitch −30°–85°, no kick.
  - **Point defense:** 5 / 4 rad/s, pitch −10°–85°, kick 0.2.
  - **Mortar:** fixed, kick 0.4.
- Planning draws nothing new: each seed keeps its design, radius and next draw (values pinned at origin/main 5cd0197).
- The sim stays deterministic: turning draws nothing, and the spread still takes one draw per shot or missile.
- The difficulty-curve tests and the surface tests keep passing. Tune a rate, never a band.

## Review Focus

1. A player low on the horizon, below the battery's 20° floor. Expected: the battery still fires once it is as near as it
   can get (missiles home). Test: task 3.
2. A player straight over a flak gun. Expected: it holds its yaw and fires up (PR 1's centre rule). Test: task 2.
3. A tower's aim below its −30° floor. Expected: the beam leaves along its lens, never along an aim it can't point. Test: task 4.
4. Point defense swapping between two missiles. Expected: each new target restarts the dwell from the moment it's on aim. Test: task 5.
5. A flak gun, battery or point defense at rest before anything is in sight. Expected: it starts inside its limits (flak at 15°, the battery at its planned tilt). Test: task 1.

---

### Task 1: pivots.js: start inside the limits, `aimPivot`, `gunLocal`; the ground plans' mounts

**Files:** `src/sim/pivots.js`, `src/gen/shipplan.js`, `tests/pivots.test.js`, `tests/pivotplans.test.js`.

- **Interfaces produced:**
  - `createPivots(plan)` starts each mount at yaw 0 and pitch `spec.stow ?? 0`, clamped into its pitch limits.
  - `aimPivot(ship, k, want)` sets the clamped angles at once.
  - `gunLocal(ship, g, out)` gives gun `g`'s muzzle in the ship's frame; `gunPoint` is `gunLocal` placed by the flight.
- **The plans:**
  - flak: `FLAK_MOUNT`, centred on its barrels' axis;
  - battery: `LAUNCHER_MOUNT`, with the rails planned level and `stow: tilt`;
  - beam tower: `TOWER_MOUNT`, with no rate;
  - point defense: `PD_MOUNT`;
  - mortar: `TUBE_MOUNT`, with face +Y, up +Z and both limits [0, 0].
- **Mount centres:** `sink()` shifts the parts and guns, not the mounts, so each `at` is taken after it.
- **Tests:**
  - pivotplans covers every ground role (every gun on one mount, a body and barrels; base and collar stay put);
  - the drawing pins for flak, battery, beamtower, pointdef and mortar;
  - createPivots starts inside its limits.

### Task 2: the flak gun turns

**Files:** `src/sim/ai.js`; tests in `tests/groundguns.test.js`.

- `flak = (ship, sim, dt) => sights(…) && track(ship, sim, dt) < ON_AIM ? FIRE : HOLD`.
- Delete `gun()`, and flak's `ai.aim` (its role state becomes `{}`).
- **Tests:**
  - it turns at its rate and fires only on aim;
  - its shot leaves the turned muzzle along the barrel, stamping `fired`;
  - with the player straight overhead it holds its yaw and fires.

### Task 3: the battery turns its launcher; missiles along the rails, a flash at each mouth

**Files:** `src/sim/ai.js` (`battery`), `src/sim/world.js` (`launchEnemyMissiles`), `src/render/actors.js` (the `missile` case).

- **AI:** while it can fire, the battery turns toward the player from the mount's centre, with no lead since the missiles home.
- **The salvo:** a due salvo (timer ≤ 0) waits, lit, until `reachLeft < SALVO_AIM` (6°).
- **The world:** a pivoted launcher's missiles leave along `barrel` (spread applied) and stamp `fired`.
- **The event:** every `missile` launch event carries `mouths`, and the view sparks at each.
- **Tests:**
  - it holds a due salvo until on aim;
  - the missiles leave each mouth along the rails;
  - a horizon-low player is still fired on.

### Task 4: the beam tower's head follows its aim

**Files:** `src/sim/ai.js` (`beamtower`), `src/render/lines.js`.

- **AI:** after `ai.want` lerps (or is set at the cue), turn the head toward it with `turnPivot` at TOWER_MOUNT's rate (3 / 2.5 rad/s), and set `ai.aim` to `barrel(ship, 0)`. The beam (world) and the line (view) go along the lens. (The final review found that setting the head at once, `aimPivot`, snapped it at each cue.)
- **Lines:** the tower's line starts at `gunLocal` placed by the pose.
- **Tests:**
  - the lens points along the aim;
  - the beam starts at the turned lens;
  - an aim below −30° gives a beam along the lens.

### Task 5: point defense turns, and its dwell starts on aim

**Files:** `src/sim/world.js` (`intercept`, and `ACTS[c.act](e, dt)`), `src/render/actors.js` (the LOOKS `pointdef` yaw hack removed).

- **Intercept:** it turns with `turnPivot(ship, 0, track, dt)`.
- **The dwell:** `since` is the time it came within ON_AIM of this target (Infinity until it does); a new target, or drifting off aim, resets it.
- **The line:** it leaves the turned muzzle, and the shot stamps `fired`.
- **Tests:**
  - its dwell starts only on aim;
  - its line starts at the turned muzzle;
  - it kicks.

### Task 6: the mortar's kick

**Files:** `src/sim/world.js` (`lobMine`).

- A lob stamps `ship.pivots[0].fired`.
- **Tests:**
  - the kick's time is set on a lob;
  - the view's tube slides down its axis.

### Task 7: determinism, numbers, docs

- **Determinism:** a two-runs-agree test across all five ground guns.
- **Numbers:** run the curve and surface tests and record before and after in the spec's "Built: PR 2".
- **Changelog:** an `[Unreleased]` Changed entry.
- **Tests:** the full suite.
