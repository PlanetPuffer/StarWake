# Aimed guns 3: the gunboat, the launch tubes and the drone. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- the gunboat's domes gain twin barrels that turn and aim;
- the frigate's pods and the dreadnought's tubes launch along their tubes, with a kick or a hatch popping out;
- the drone's shot leaves its nose.

**Architecture:**
- **Gunboat:** each dome is a PR 1 gun mount. Its AI turns every mount after the lead and fires once the next gun's
  mount is on aim. With that, no enemy controls carry `aim` any more, so `fireEnemy` drops the parameter.
- **Frigate and dreadnought:** their launchers become fixed mounts. PR 2's launch path already sends a mounted gun's
  missile along its barrel and stamps its kick.
- **Drone:** it fires from one craft radius ahead along the shot.

**Tech Stack:** three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-25-aimed-guns-design.md` ("Each thing", "Built: PR 1", "Built: PR 2").

## Global Constraints

- **Gunboat domes:** 1.4 / 1.0 rad/s, pitch −20° to 80° (raised to 90° by PR 1's overhead rule), kick 0.2, fire within ON_AIM.
- **Frigate pods and dreadnought tubes:** fixed. The pods kick 0.15 back; the hatches pop out 0.3 (kick −0.3).
  Missiles leave along the pod or tube within RAIL_SPREAD, then home.
- **Drone:** its shot leaves its nose, DRONE_RADIUS ahead along the shot.
- **Planning draws nothing new:** gunboat, frigate and dreadnought keep their pins, taken at origin/main 0abf48d.
- **Determinism and difficulty:** the sim stays deterministic; the dreadnought fight harness bands keep passing.

## Review Focus

1. A player below a gunboat's dome floor. Expected: that dome holds fire; a gunboat flying beside the player still
   fires. Test: task 2.
2. A bastion's two domes, one each side. Expected: each turns on its own, about its own centre. Test: task 1 (view) and task 2.
3. A dreadnought's salvo from its spine. Expected: the missiles go up out of the hatches and still reach the player. Test: task 3.
4. A frigate's kit secondary. Expected: the kit's own launch is unchanged. Test: the existing elites tests.
5. A hatch's negative kick. Expected: the view slides the hatch out along its face. Test: task 1 (pivotview).

---

### Task 1: the plans' mounts

**Files:** `src/gen/shipplan.js`, `tests/pivotplans.test.js`, `tests/pivotview.test.js`, `tests/shipplan.test.js`.

- **Constants:** `GUNBOAT_MOUNT`, `POD_MOUNT` (fixed, kick 0.15) and `HATCH_MOUNT` (face +Y, up +Z, fixed, kick −0.3).
- **Gunboat:** each dome is mount k, with its sphere and eye on it and twin barrels from `cannon(…, { pivot: k })`,
  `at` on the barrels' axis. A bastion's mirrored dome becomes two explicit ones, one at +x and one at −x.
- **Frigate:** its pods and tubes slide on one fixed mount.
- **Dreadnought:** its three hatches pop on one fixed mount.
- **Tests:**
  - pivotplans: a fixed mount needs no turning body;
  - pivotview: a negative kick slides out along the barrel;
  - the gunboat has 4 guns;
  - the pins hold.

### Task 2: the gunboat's domes turn and fire on aim

**Files:** `src/sim/ai.js` (`gunboat`, `track`), `src/sim/world.js` (`fireEnemy`).

- **`track`:** it turns every mount the ship has toward the lead from that mount's centre, and returns the next
  gun's angle left.
- **Firing:** the gunboat fires while `track(ship, sim, dt) < ON_AIM`.
- **Delete:** `ai.turret`, the `aim` on controls, and `fireEnemy`'s `aim` parameter.
- **Tests:**
  - each dome turns at its rate;
  - the shots leave the turned muzzles along the barrels;
  - it holds fire until on aim;
  - a bastion's two domes turn apart.

### Task 3: the frigate's and the dreadnought's missiles leave along their tubes

**Files:** tests only, unless the launch path needs a change.

- **Tests:**
  - the frigate's missiles leave each pod's mouth along the pod, and the pods kick;
  - the dreadnought's missiles leave each hatch straight up its tube, the hatches popping out;
  - the flash is at each mouth;
  - the dreadnought harness still passes.

### Task 4: the drone's shot leaves its nose

**Files:** `src/sim/world.js` (`stepDrone`).

- **Test:** the shot's `pos` is the drone's position plus DRONE_RADIUS along its `dir`.

### Task 5: numbers, determinism, docs

- Two runs of a seed agree.
- The harness and fight numbers before and after, in the spec's "Built: PR 3".
- The CHANGELOG entry.
- The full suite.
