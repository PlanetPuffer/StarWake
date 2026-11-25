# Aimed guns 1: pivots and the bosses' guns — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gun mounts that turn in the sim at a limited rate, fire from their turned muzzle along their barrel, and are drawn from that state with a recoil kick. This PR covers the carrier's and the ringfort's turrets, the dreadnought's batteries and the ringfort's core cannons.

**Architecture:** A new pure module `src/sim/pivots.js` holds the mount math. Plans declare `pivots`, and parts carry `pivot`/`elevates` flags. Ships carry `ship.pivots` state `{ yaw, pitch, fired }`. The AI turns the pivots; the world fires through `gunPoint`/`barrel`. `render/ships.js` builds a yaw group, a pitch group and a slide per pivot, and `render/actors.js` poses them every frame.

**Tech Stack:** Three.js 0.170 math, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-25-aimed-guns-design.md`

## Global Constraints

- The sim stays deterministic. Turning draws no random numbers; the spread keeps its one draw per shot.
- `ON_AIM` = 3° (radians: `3 * Math.PI / 180`). A pivoted gun fires only within it.
- Recoil: back over `RECOIL_IN` = 0.04 s, home over `RECOIL_OUT` = 0.25 s.
- Rates and limits, as `[yaw, pitch]` in rad/s, with limits in degrees:

  | Gun | Rate | Yaw limit | Pitch limit | Kick |
  | --- | --- | --- | --- | --- |
  | Turret | 1.5, 1.0 | none | −5 to 85 | 0.25 |
  | Battery | 1.0, 1.0 | ±60 | ±60 | 0.3 |
  | Ringfort cannon | 1.2, 0.8 | none | −droop to 85 | `D * 0.3` (D the drum radius) |

  Plan units, scaled with the ship.
- Delete what this supersedes:
  - `plan.cannons`, part `cannon`, `setCannon`, `ai.aims`, `cannonAim`, `cannonMuzzle`, `bear`;
  - `boss.js`'s `AIMS` whole-part turn;
  - `ai.aim` on `turret` and `broadside`.
- Fix from the root, keep the scope tight, no dead code.
- Boss harness bands: tune a rate, never weaken a band.

## Review Focus

1. **A target straight along a pivot's up** (a player directly over a turret): the yaw must hold, not spin to 0. Pinned by a test in Task 1.
2. **A target outside the limits** (behind a battery): the pivot turns to the nearest limit, never past it, and the gun holds fire. Pinned in Tasks 1 and 3.
3. **The ringfort's lower cannon** (its up is −Y): the droop limit must apply on its side, not mirrored the wrong way. Pinned in Task 2 (its frame) and Task 3 (its aim).
4. **A turret riding a turning ring:** its pivot is in the part's own frame, so the barrel turns with the ring and is re-turned toward the player. Pinned in Task 3: a ringfort turret still fires on aim while its ring spins.
5. **The view's barrel agrees with the sim's** for a non-identity rest frame (the lower cannon, a battery on a flank). Pinned in Task 4.

---

### Task 1: `src/sim/pivots.js`

**Files:**
- Create: `src/sim/pivots.js`
- Test: `tests/pivots.test.js`

**Interfaces:**
- Produces:
  - `ON_AIM` (radians), `restOf(spec) -> Quaternion` (the rest frame from `face` and `up`, cached on nothing: pure);
  - `createPivots(plan) -> [{ yaw: 0, pitch: 0, fired: -Infinity }]` (`[]` with no `plan.pivots`);
  - `pivotOf(plan, g) -> k | -1`;
  - `gunPoint(ship, g, out) -> out`;
  - `barrel(ship, k, out) -> out`;
  - `turnPivot(ship, k, want, dt) -> angle left (rad)`;
  - `aimPivot(ship, k, want) -> angle left`.
- `ship` is `{ plan, pivots, flight: { position, quaternion } }`.
- A pivot spec is `{ at, up = [0,1,0], face = [0,0,-1], guns, yaw: [min,max] | null, pitch: [min,max], rate: [yaw,pitch], kick, lit = false }`.

Math: the rest frame is the basis `(face × up, up, −face)`. A pivot's frame is `shipQ · rest · Ry(yaw) · Rx(pitch)`, and its barrel is that frame applied to (0, 0, −1). The gun point is `pos + shipQ·at + shipQ·rest·Ry·Rx·(rest⁻¹·(gun − at))`. The wanted yaw is `atan2(−l.x, −l.z)` and the wanted pitch `atan2(l.y, hypot(l.x, l.z))` of `l = (shipQ·rest)⁻¹·want`. Both are clamped to the limits. An unlimited yaw takes the short way, its difference wrapped to (−π, π]. A step is at most `rate·dt`. With `hypot(l.x, l.z) < 1e-6`, the yaw holds.

- [ ] **Step 1: Write the failing tests** in `tests/pivots.test.js`:
  - `a pivot at rest fires its guns from their planned points along its face`. A ship at a non-trivial pose; a pivot with `face [0,0,-1]` and `up [0,1,0]`. Assert that `gunPoint` equals `hullPoint` of the planned gun, and that `barrel` equals the ship's forward.
  - `turnPivot turns at its rate and no faster, and reports the angle left`. Want 90° to the right at yaw rate 1.5 with dt 0.1: the yaw is −0.15 after one step, and the angle left is about π/2 − 0.15. After 11 steps, the angle left is < 1e-9.
  - `an unlimited yaw takes the short way round`. From yaw 3, wanting yaw −3, it steps up through π.
  - `a target outside its limits takes it to the nearest limit, and the angle left stays`. Yaw ±60°, target behind: the yaw ends at ±60°, and the angle left is > 1 rad.
  - `straight along its up, the yaw holds`. Yaw 0.7, target along `up`: the yaw stays 0.7, and the pitch rises to its max.
  - `the muzzle stays on the barrel's line from the pivot at any pose`. For random yaw and pitch within the limits, `gunPoint − at_world` rotated back gives the rest offset. And for a gun on the axis through `at` along `face`, the gun point minus the pivot point is parallel to `barrel`.
  - `a lower frame (up −Y) mirrors pitch`. Positive pitch turns the barrel toward −Y in the ship's frame.
  - `aimPivot sets it at once`. And `pivotOf` maps guns to pivots, −1 otherwise.
- [ ] **Step 2: Run** `node --test tests/pivots.test.js`. Expect it to fail: the module is missing.
- [ ] **Step 3: Implement** `src/sim/pivots.js` with the interfaces and the math above. Module-level scratch vectors and quaternions only.
- [ ] **Step 4: Run** `node --test tests/pivots.test.js`. Expect a pass.
- [ ] **Step 5: Commit:** `Pivots: gun mounts that turn at a rate inside their limits`.

### Task 2: Plans declare pivots

**Files:**
- Modify:
  - `src/gen/parts.js`: `part()` takes `pivot` (a number) and `elevates`; `cannon()` passes `{ pivot, elevates }` through.
  - `src/gen/shipplan.js`: `turretDesign`, `broadsideDesign`, `fortCannons`/`ringfortDesign`, and `planShip`, which scales `pivots[*].at` and `kick` and drops `cannons`.
- Test: `tests/pivotplans.test.js`; update `tests/ringfort.test.js` (the plan tests at lines 95–140).

**Interfaces:**
- Consumes: Task 1's spec shape.
- Produces:
  - **The turret** (both designs): `pivots: [{ at: [0, yBarrel, 0], guns: all, yaw: null, pitch: [−5°, 85°], rate: [1.5, 1.0], kick: 0.25 }]`. `yBarrel` is the barrels' y: 0.4 for a twin, 0.3 for a quad. The dome or block and the eye carry `pivot: 0`; the cannons carry `pivot: 0, elevates: true`; the base ring carries no flag.
  - **The broadside** (both designs): `pivots: [{ at: [0, 0, 0] (casemate) | [0, 0, 0.1] (sponson), guns: all, yaw: [−60°, 60°], pitch: [−60°, 60°], rate: [1, 1], kick: 0.3 }]`. The block or sphere and the eye carry `pivot: 0`; the cannons carry `pivot: 0, elevates`; the base plate or collar carries no flag.
  - **The ringfort:**
    - `pivots[k]` is `{ at: pivot, up: [0, side, 0], guns: [k], yaw: null, pitch: [−droop, 85°], rate: [1.2, 0.8], kick: D * 0.3, lit: true }`;
    - `guns[k]` is the muzzle `[0, pivot.y, −barrel]`;
    - the drum and drumband carry `pivot: k`; the bore and muzzle carry `pivot: k, elevates`;
    - the plan has no `cannons`.

    Its droop is recorded in `pitch[0]`.
  - Part order and the rng draws are unchanged, so every seed keeps its design.

- [ ] **Step 1: Write the failing tests.**
  - `tests/pivotplans.test.js`, `turrets, batteries and the ringfort's cannons each carry pivots whose guns are their barrels' muzzles` (seeds 0–29):
    - every gun is on exactly one pivot;
    - every `elevates` part has a `pivot`;
    - every pivot's parts lie within 3 plan radii of its `at`;
    - the turret's base ring has no pivot;
    - the ringfort's `pivots[1].up` is `[0, −1, 0]`.
  - Second test, `planning pivots draws nothing`: `planShip` of a turret, a broadside and a ringfort, then `rng.next()`, equals the value before this change. Recorded from origin/main first, for seeds 0–9.
  - In `tests/ringfort.test.js`, rewrite the two plan tests (lines 95–140) on `p.pivots[k].at`, `p.guns[k]` (the barrel is `at.distanceTo(guns[k])`), `−p.pivots[k].pitch[0]` (the droop) and the parts' `pivot === k`.
- [ ] **Step 2: Run** `node --test tests/pivotplans.test.js tests/ringfort.test.js`. Expect them to fail.
- [ ] **Step 3: Implement** the flags and the designs.
- [ ] **Step 4: Run** the same tests, plus `tests/shipplan.test.js tests/carrier.test.js tests/broadside.test.js tests/dreadnought.test.js`. Expect a pass, except for broadside and carrier sim tests that Task 3 rewrites. Note which.
- [ ] **Step 5: Commit:** `Pivots: turrets, batteries and the ringfort's cannons plan their mounts`.

### Task 3: The sim turns and fires through pivots

**Files:**
- Modify:
  - `src/sim/world.js`:
    - `makeShip` sets `ship.pivots = createPivots(plan)`;
    - `muzzle()` becomes `gunPoint`;
    - `fireEnemy` fires a pivoted gun along `barrel` and sets `ship.pivots[k].fired = sim.time` on a spawn;
    - `fireCoreFlak` uses `gunPoint(ship, cap)` and `barrel(ship, cap)` and sets `fired`.
  - `src/sim/ai.js`:
    - `gunAt` becomes `gunPoint`;
    - a new `sights(ship, sim, up, range, minDot) -> bool` and `track(ship, sim, dt) -> angle left`. `track` leads from the next gun's muzzle and turns that gun's pivot;
    - `turret` is `sights ? { ...HOLD, fire: track < ON_AIM } : HOLD`;
    - `broadside`: `ai.sees = sights`; it tracks while it sees, and a volley's bolts fire only while on aim;
    - `flak` keeps `gun()` as it is (PR 2);
    - `aimFortCannon` turns `pivots[cap]` toward the head-corrected lead from its pivot;
    - `fortCannon` returns a due shell only when its angle left is < ON_AIM, and otherwise holds `ai.cannon` at 0;
    - delete `bear`, `cannonAim`, `cannonMuzzle` and `ai.aims`, and drop `aim` from the turret and broadside AI states.
  - `src/sim/boss.js`: `pin` always seats at rest (plus spin); delete `AIMS`.
- Test:
  - add `tests/aimedguns.test.js`;
  - update `tests/broadside.test.js:104` ("faces out … keeps it so") to say the part rests on its mount while its pivot turns;
  - update `tests/ringfort.test.js`: the cannon aim tests at lines 514–700, and the `cannonAim`/`cannonMuzzle` imports, become `barrel`/`gunPoint`, settled by stepping;
  - update `tests/carrier.test.js` as needed.

**Interfaces:**
- Consumes: Task 1 (`gunPoint`, `barrel`, `turnPivot`, `pivotOf`, `ON_AIM`, `createPivots`); Task 2's plans.
- Produces: `ship.pivots[k].fired` (the sim time of the last shot), which Task 4 reads; `ship.pivots[k].yaw` and `.pitch`.

- [ ] **Step 1: Write the failing tests** in `tests/aimedguns.test.js`, each in a quiet arena with a carrier, a dreadnought or a ringfort, using the existing kits (`tests/bosskit.js`, `tests/simkit.js`):
  - `a turret's shot leaves its turned muzzle along its barrel`. Capture the `shot` event: its `pos` equals `gunPoint(turret, g)` at fire time (< 1e-6), and its `dir` is within the spread (1° plus the role's spread) of `barrel`.
  - `a turret turns toward the player at its rate, and holds fire until on aim`. A player placed 90° round from the barrel: no shot for the first `(π/2 − ON_AIM)/1.5` s; the yaw changes by at most 1.5·dt a step; then shots come.
  - `a turret's base stays on its mount whatever it aims at`. After tracking a player overhead, `turret.flight.quaternion` equals `host · rest` (< 1e-9).
  - `a battery's pivot stops at its 60° limit and holds fire beyond it`.
  - `a ringfort turret riding its spinning ring keeps firing on aim`. Over 5 s with the rings turning, every shot's `dir` is within 3° plus the spread of the line to the player's lead.
  - `the ringfort's lower cannon dips no further than its droop`. A player low beside the lower cap: after settling, its barrel's angle above its cap's plane is `−droop` (< 1e-6).
  - `each shot stamps its pivot's fired time`.
  - `two runs of a seed agree`. A sector-2 carrier fight over 20 s: identical event streams (positions to 1e-9).
- [ ] **Step 2: Run** `node --test tests/aimedguns.test.js`. Expect it to fail.
- [ ] **Step 3: Implement** the world, AI and boss changes above.
- [ ] **Step 4: Run** `node --test tests/aimedguns.test.js tests/broadside.test.js tests/ringfort.test.js tests/carrier.test.js tests/dreadnought.test.js tests/dreadnoughtfight.test.js tests/ringfortfight.test.js`, with the broadside and ringfort tests updated as listed. Expect a pass. If a fight band fails, raise that gun's rate (a turret up to 2.5, a battery up to 1.6) and record it in the spec.
- [ ] **Step 5: Commit:** `Pivots: the bosses' turrets, batteries and cannons turn at their rates and fire along their barrels`.

### Task 4: The view draws the pivots, with a kick

**Files:**
- Modify:
  - `src/render/ships.js`:
    - per pivot `k`, a yaw group `pivot<k>` at `at` (rest × Ry), a pitch group `elev<k>`, and a slide `slide<k>`;
    - geometry keys `<material>@pivot<k>` and `<material>@elev<k>`;
    - meshes placed back by the inverse rest and `−at`;
    - `userData.setPivot(k, yaw, pitch, kick)` (the slide's z is `kick`, in plan units) and `userData.setPivotGlow(k, level)` for a `lit` pivot (the old `setCannon` colour rule);
    - delete the cannon groups and `setCannon`.
  - `src/render/actors.js`:
    - export `recoil(age) -> 0..1`;
    - in `sync`, for every ship with pivots, `setPivot(k, yaw, pitch, pivot.kick * recoil(sim.time − fired))`;
    - the ringfort's LOOKS calls `setPivotGlow(k, k === cap ? cannonGlow(ship) : 0)`.
- Test:
  - add a view test to `tests/aimedguns.test.js`, or `tests/pivotview.test.js`;
  - update the drawn-cannon test at `tests/ringfort.test.js:694`.

**Interfaces:**
- Consumes: `ship.pivots`, the plan's `pivots`, Task 1's `restOf`.

- [ ] **Step 1: Write the failing tests:**
  - `the drawn barrel lies along the sim's barrel`. For a turret, a broadside and the ringfort's lower cannon, set random yaw and pitch on `ship.pivots`, `buildShipMesh` (a flesh finish), call `setPivot`, and take the muzzle part's drawn world position. It equals `gunPoint` in the ship's frame (< 1e-6).
  - `a kick slides the barrels back along the barrel, not the base`: the slide's world offset is parallel to −`barrel`.
  - `recoil rises over RECOIL_IN and is gone after RECOIL_OUT`:
    - `recoil(-Infinity)` is 0;
    - `recoil(0.02)` is 0.5;
    - `recoil(0.04)` is 1;
    - `recoil(0.165)` is 0.5;
    - `recoil(0.3)` is 0.
  - The ringfort drawn-cannon test, rewritten: a `pivot<k>` group at `at`, and its muzzle lit apart from the belt through `setPivotGlow`.
- [ ] **Step 2: Run** them. Expect them to fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** them, plus `tests/actors.test.js tests/showview.test.js tests/render-pure.test.js`. Expect a pass.
- [ ] **Step 5: Commit:** `Pivots: the view turns the mounts and kicks the barrels on each shot`.

### Task 5: Finish PR 1

- [ ] `npm test`: every test passes. Record the count.
- [ ] CHANGELOG `## [Unreleased]`:
  - an entry under Changed: the bosses' turrets and batteries turn at a rate and fire from their barrels; the ringfort's cannons too; a recoil kick;
  - the difficulty note.
- [ ] The spec's `## Built: PR 1`: rates as settled, harness numbers before and after for the strafer and the ace (dreadnought and ringfort), and any ruling.
- [ ] The browser check, on port 5194: the carrier turret mid-turn, and a dreadnought battery firing. Both in play (Shift+[ to stage a boss) and in the encounters tab. Screenshots go in the scratchpad.
- [ ] Review by a fresh opus subagent, then fix (failing-first), then `npm test`, then the PR, a rebase and the merge.
