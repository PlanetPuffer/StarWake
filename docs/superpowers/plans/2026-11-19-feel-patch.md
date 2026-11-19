# Starwake feel patch — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Point-to-fly mouse controls, aim help, and enemies that stay in view.
Together these should bring a first kill within about a minute.

**Architecture:**
- An *aim frame* lives in the input layer. It is a quaternion the mouse turns
  directly, and the camera follows it.
- Each fixed step, the controls hand the sim an aim direction and up. The sim's
  autopilot turns the player's nose toward them at the ship's own rates.
- Targeting, gun convergence and aim assist move into the sim, so the HUD and
  the guns agree on one target.
- The enemy AI changes stay inside `ai.js` and the spawner.

**Tech Stack:** Plain ES modules, Three.js 0.170.0 (math only in the sim),
esbuild single-file build, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-19-feel-patch-design.md`

## Global Constraints

- `src/core`, `src/gen` and `src/sim` stay free of DOM, WebGL and audio. The
  aim frame module is pure math, so Node can test it.
- One HTML file, `dist/starwake.html`, with no doctype/html/head/body tags.
  Three.js comes from jsDelivr, pinned to 0.170.0.
- Every new feel number goes on the tuning panel and through `mergeTuning`.
  Defaults:
  - `mouseSensitivity` 0.1 (degrees per pixel);
  - `aimAssist` 2.5 (degrees; 0 means off).
- Delete what point-to-fly supersedes: `aimFromPointer`, `JOYSTICK_RADIUS`,
  the cursor clamp, and the HUD's centre ring, reticle and aim line.
- Space boosts. W/S throttle, A/D roll, Esc pause, M mute and `` ` `` tuning
  are unchanged.

## Review Focus

1. **Mouse movement while paused, on the title screen or in the tuning panel
   must not turn the aim.** Resuming must not swing the ship.
2. **Respawn, launch and a new sector reset the aim frame to the ship's nose.**
   There must be no instant swing up to the leash angle.
3. **A long session must not drift.** The aim quaternion stays normalised and
   finite after many thousands of turns and rolls.
4. **Pointer lock refused:** edge push still turns the aim, and resizing the
   window doesn't break it.
5. **Loops and flying straight up or down:** no world-up singularity in the
   aim frame, the autopilot or the camera.

Each item gets a test in the task that owns the code. Items 1 and 4 are
browser behaviour, checked in Task 7.

---

### Task 1: Aim frame

**Files:**
- Create: `src/input/aimframe.js`
- Test: `tests/aimframe.test.js`

**Interfaces:**
- Produces: `createAimFrame()` →
  `{ quaternion, forward(out), up(out), turn(dxPx, dyPx, degPerPx, invertY), roll(radians), leash(noseDir, maxRad), reset(quaternion) }`.
  - `turn`: +dx turns right, +dy (mouse down) pitches down, and `invertY`
    flips the pitch.
  - Rotation is about the frame's *own* up and right axes (post-multiply).
  - Every mutating call renormalises the quaternion.

- [ ] Write tests:
  - `turning right by N px at d °/px yaws the forward by N·d degrees about the frame's up`;
  - `moving the mouse down pitches the aim down, and invertY flips it`;
  - `roll rotates up about forward and leaves forward unchanged`;
  - `leash pulls forward back to exactly maxRad from the nose and keeps the frame orthonormal`;
  - `turning 400 times by 90 px pitches through vertical loops with no NaN and unit length` (Review Focus 5 and 3);
  - `reset copies the ship's orientation`.
- [ ] Run `node --test tests/aimframe.test.js`. Expected: FAIL (module missing).
- [ ] Implement it with the three `Quaternion.multiply(setFromAxisAngle)`
  calls. The leash rotates about `cross(forward, nose)` by
  `angle - maxRad` with a pre-multiply, so the frame stays orthonormal.
- [ ] Run `node --test tests/aimframe.test.js`. Expected: PASS.
- [ ] Commit: `Aim frame: the mouse-turned direction the ship flies toward`.

### Task 2: Autopilot and the player's controls in the sim

**Files:**
- Modify: `src/sim/flight.js` (add `steerTo`), `src/sim/world.js` (player
  step, boundary)
- Test: `tests/flight.test.js`, `tests/world.test.js`

**Interfaces:**
- Consumes: nothing from Task 1. The sim only sees vectors.
- Produces:
  - `steerTo(flight, aimDir, aimUp, gain = AUTOPILOT_GAIN) → { pitch, yaw, roll }`
    in `flight.js`, each in [-1, 1].
  - Player controls become `{ aimDir: Vector3, aimUp: Vector3, throttle, boost, fire }`.
  - While the player is outside the boundary, the sim replaces `aimDir` with
    the direction home. The boundary's direct quaternion override stays for
    enemies only.
- Pins:
  - `AUTOPILOT_GAIN` = 6.
  - Up to 25° of bank into turns at full yaw command.

- [ ] Write tests in `flight.test.js`:
  - `steerTo settles the nose within 0.1° of a fixed aim 40° away and never overshoots it by more than 0.5°`.
    Step `stepFlight` at 1/60 for 3 s and record the minimum signed angle.
  - `steerTo rolls the ship's up onto aimUp when the nose is already on target`.
  - `steerTo works with the aim straight up or straight down` (Review Focus 5).
- [ ] Update `world.test.js`:
  - Its `idle` becomes `hold(sim)`, which returns the player's current
    forward and up.
  - The `bot` returns `aimDir`/`aimUp`.
- [ ] Keep the boundary test asserting `inside:true` within 12 s.
- [ ] Run `node --test tests/flight.test.js tests/world.test.js`. Expected:
  the new tests FAIL.
- [ ] Implement `steerTo`.
  - Pitch and yaw come from the aim direction in the ship's local frame, as
    in `ai.steerToward`, but with gain 6.
  - Roll is the signed angle from the ship's up to `aimUp`, both projected
    onto the plane perpendicular to the nose, plus the bank term.
- [ ] Wire it into `step()` for the player, along with the boundary home
  override.
- [ ] Run `npm test`. Expected: all PASS.
- [ ] Commit: `The player's ship flies toward an aim direction`.

### Task 3: Input, controls, camera and wiring

**Files:**
- Modify: `src/input/input.js`, `src/render/camera.js`,
  `src/render/view.js`, `src/main.js`, `src/sim/tuning.js`,
  `src/ui/tuning.js`
- Test: `tests/input.test.js`, `tests/tuning.test.js`

**Interfaces:**
- Consumes:
  - `createAimFrame` (Task 1);
  - player controls `{ aimDir, aimUp, … }` (Task 2).
- Produces:
  - `createInput(element, { tuning, aim })`. Mouse movement turns `aim`
    immediately, but only while `input.active`; `main` sets that from the
    mode (Review Focus 1). It exposes `locked`, `isDown`, `fire` and
    `cursor`, with the cursor kept only for edge push.
  - `edgePush(cursorX, cursorY, width, height) → { x, y }` in [-1, 1]. It is
    non-zero only inside `EDGE_ZONE` (8% of each side) and scales with depth.
  - `controlsFromInput(input, aim, player, tuning, dt) → { aimDir, aimUp, throttle, boost, fire }`.
    It applies edge push (when unlocked), roll at the ship's `rollRate`, and
    then the leash (`AIM_LEASH` = 70°) against the player's nose.
  - `updateChaseCamera(camera, rig, position, aimQuaternion, dt, boostT, boostFov)`.
    The rig slerps toward the aim at `FOLLOW_RATE` 14.
  - `view.frame(dt, alpha, aimQuaternion)`.
  - `main` resets `aim` to the player's quaternion on launch, `playerRespawn`
    and every `build()` (Review Focus 2).
  - Tuning keys `mouseSensitivity` (0.1) and `aimAssist` (2.5) are added;
    `aimAssist` goes in `TUNING_ZERO_OK`. A new panel group, `Aim`, holds
    both.
- Pins:
  - `EDGE_RATE` = 1.6 rad/s at full depth.

- [ ] Rewrite `input.test.js`:
  - drop the `aimFromPointer` tests;
  - `controls aim along the aim frame's forward and up`;
  - `edge push is zero away from the edges and points toward the nearer edge inside the zone`;
  - `unlocked, a cursor in the right edge zone turns the aim right over a step`;
  - `locked, the cursor position is ignored`;
  - `D rolls the aim frame`;
  - `the leash holds the aim within 70° of the nose`;
  - keep the Space boost tests.
- [ ] In `tuning.test.js`: the panel-group test passes with `Aim` added, and
  `aimAssist` may be 0.
- [ ] Run `node --test tests/input.test.js tests/tuning.test.js`. Expected:
  FAIL.
- [ ] Implement:
  - mousemove uses `movementX/Y` in both modes;
  - the camera and view take the aim quaternion;
  - `main` creates the aim frame, passes it to input, the loop and the view,
    sets `input.active` in `setMode`, and resets the aim.
- [ ] Run `npm test`. Expected: all PASS.
- [ ] Commit: `Point-to-fly: the mouse turns the aim, the camera follows it`.

### Task 4: Targeting, converging guns, aim assist and hit radius

**Files:**
- Modify: `src/sim/world.js`
- Test: `tests/world.test.js`

**Interfaces:**
- Consumes: player controls' `aimDir` (Task 2).
- Produces:
  - `sim.player.target`, the enemy ship or null. Each step it picks the alive
    enemy in front with the smallest angle to `aimDir`, inside
    `TARGET_CONE` 20° and `TARGET_RANGE` 800. The current target keeps it
    while inside 1.5× the cone.
  - `sim.player.onTarget`, a boolean. It is true when the target's lead point
    lies within `max(aimAssist, the target's angular hit radius)` of the nose.
  - Player bolts converge: each gun aims at `position + nose × D`, where D is
    the lead-point distance with a target, or `CONVERGE_RANGE` 250 without.
  - With `onTarget` and `aimAssist > 0`, each bolt is aimed at the lead point
    from its gun.
  - `segmentSphereHit` radii add `b.radius` for ships and asteroids.

- [ ] Write tests:
  - `the target is the enemy nearest the aim inside the cone, and keeps it against a slightly nearer rival`;
  - `an assisted bolt hits a crossing dart at 100, 250 and 400 units with the nose 2° off the lead point`;
  - `with aimAssist 0 a bolt leaves along the converged line exactly`
    (direction equals normalised `pos + nose·250 − gun` within 1e-6);
  - `onTarget is false 6° off the lead point and true on it`;
  - `a bolt grazing a ship at its radius plus the bolt radius hits`.
- [ ] Run `node --test tests/world.test.js`. Expected: FAIL.
- [ ] Implement targeting in `step()` before firing. Convergence and assist go
  in `fire()` for the player only, and the hit radius change in
  `collideBolts`.
- [ ] Run `npm test`. Expected: all PASS.
- [ ] Commit: `Aim help: sim targeting, converging guns, aim assist`.

### Task 5: HUD

**Files:**
- Modify: `src/ui/hud.js`, `src/index.template.html`

**Interfaces:**
- Consumes: `sim.player.target` and `sim.player.onTarget` (Task 4).
- Produces:
  - An aim circle at the screen centre.
  - The gun sight with a `hot` class while `onTarget`.
  - Bracket and lead ring on `sim.player.target`, computed from interpolated
    poses as now.
  - HUD-side target selection, the centre ring, the reticle and the aim line
    are removed.
  - `hud.update(sim, view, camera, fps, dt)`; `input` is no longer needed.

- [ ] Run `npm test` (the build test covers the template). Expected: PASS
  after the edit.
- [ ] Browser check, in a background tab:
  - the aim circle is centred;
  - with debug key 1, the bracket and lead ring sit on the nearest dart near
    the aim;
  - the sight warms on target;
  - there are no console messages.
- [ ] Commit: `HUD: aim circle, on-target sight, target from the sim`.

### Task 6: Enemies stay in view; first contact ahead

**Files:**
- Modify: `src/sim/ai.js`, `src/sim/world.js`
- Test: `tests/ai.test.js`, `tests/world.test.js`

**Interfaces:**
- Produces:
  - Darts: `maxSpeed` 62 and no boost.
    - A break-off flies to a waypoint at the player's position + forward×120
      + a lateral offset of 60, on a random side.
    - It ends when within 30 of the waypoint or after 2 s, then the dart
      attacks again.
  - Strafers orbit a point 80 ahead of the player, not the player itself.
  - `spawnEnemy(role, position, quaternion?)`.
  - `sim.firstContact` starts true. The first spawner group spawns
    `FIRST_CONTACT_RANGE` 350 ahead, ±120 lateral, facing across the player's
    path. Then the flag clears.

- [ ] Write tests:
  - `a dart's break-off crosses the player's forward 30° cone without boosting`;
  - `the first group of a fight spawns within 30° of the player's nose and flies across it`
    (heading within 30° of perpendicular to the line to the player);
  - `a human-like bot gets its first kill within 45 s on at least 7 of 8 seeds`.
    The bot updates its aim every 0.2 s with 0.7° of noise from a seeded rng,
    fires only while `onTarget`, and uses default tuning.
  - Update the old `a dart that closes inside 25 units breaks off and opens the range` test to the
    waypoint behaviour.
- [ ] Run `node --test tests/ai.test.js tests/world.test.js`. Expected: FAIL.
- [ ] Implement it.
- [ ] Run `npm test`. Expected: all PASS.
- [ ] Commit: `Enemies cross your view; first contact comes from ahead`.

### Task 7: Docs, build and self-playtest

**Files:**
- Modify: `docs/2026-11-17-space-game-design.md` (controls section, "Calls
  Claude made"), `README.md` (controls), `CHANGELOG.md` (Changed: controls,
  aim help, enemy passes)

- [ ] Run `npm run build`. Expected: `dist/starwake.html` under 200 KB.
- [ ] Browser check, in a background tab, never the user's tab:
  - **Review Focus 1:** mouse movement while paused or with the tuning panel
    open does not change `aim.quaternion`.
  - **Review Focus 4:** with pointer lock refused, a cursor held in the right
    edge zone turns the aim right.
  - Launch, fly, fight with debug spawns, respawn, N (new sector).
  - No console messages.
- [ ] Commit: `Feel patch: docs and changelog`.
