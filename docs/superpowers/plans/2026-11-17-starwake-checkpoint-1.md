# Starwake Checkpoint 1 (Flight and Combat Sandbox) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable single-file sandbox: fly the ship (arcade flight, boost) through a generated asteroid belt with a planet and star, and fight Darts, Strafers and Rammers, with HUD, sound, a tuning panel and debug keys.

**Architecture:** A pure simulation layer (`src/core`, `src/gen`, `src/sim`) has no DOM, WebGL or Web Audio, so Node tests can run it headless, including a bot-piloted smoke test. Each frame it emits events. A view layer (`src/render`, `src/ui`, `src/audio`) mirrors sim state into a Three.js scene and turns events into effects and sound. esbuild bundles `src/main.js` into one inline module inside `dist/starwake.html`. Three.js stays external and loads from a CDN through an import map.

**Tech Stack:** JavaScript (ES modules), Three.js 0.170.0, esbuild (build only), Node 24 built-in test runner (`node --test`), Web Audio API.

**Spec:** `docs/2026-11-17-space-game-design.md`. This plan covers the spec's checkpoint 1 only.

## Global Constraints

- The playable output is exactly one file, `dist/starwake.html`. No image, model or audio files at runtime.
- Three.js `0.170.0` loads from `https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js`, with addons from `https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/`, via an import map. The devDependency is the same version.
- Desktop only, mouse and keyboard.
- The game must work when pointer lock is refused and when `localStorage` is missing or throws.
- Target 60 fps on a typical laptop. Caps: at most 8 active enemies in the sandbox, 400 projectiles and 3000 particles.
- Ship axes everywhere: forward = −Z, up = +Y, right = +X.
- `src/core`, `src/gen` and `src/sim` must never touch `window`, `document`, WebGL or Web Audio.
- Ship and creature designs are original, with no franchise likenesses.
- The page follows the Artifact page contract (load the `artifact-design` skill before writing the HTML template).
- No git repository and no commits; the user hasn't asked for one.

## Review Focus

1. **Tab switch or window blur mid-flight.** The game pauses and resumes without teleporting the ship or flooding the screen with catch-up frames. *Pinned in Task 7 (`advanceAccumulator` clamp test) and verified in the browser pane.*
2. **Pointer lock refused** (the Artifact frame may block it). Steering still works from the plain cursor, with no console errors. *Pinned in Task 7 (`aimFromPointer` tests, `pointerlockerror` handled).*
3. **Storage missing or throwing.** Settings fall back to defaults and nothing throws. *Pinned in Task 7 (storage tests).*
4. **Degenerate vectors.** A zero velocity, a target exactly behind, or a lead shot with no solution never puts NaN into positions. *Pinned in Tasks 2 and 5 (NaN tests, `leadTarget` null case, smoke test NaN scan).*
5. **Long sessions.** Projectile and particle pools don't leak, and the enemy count stays capped. *Pinned in Task 5 (120 s smoke test bounds).*

---

### Task 1: Tooling, seeded RNG and noise

**Files:**
- Create: `package.json`, `build.mjs`, `serve.mjs`, `.claude/launch.json`
- Create: `src/index.template.html`, `src/main.js` (a placeholder boot that draws one spinning cube, so the build can be checked)
- Create: `src/core/rng.js`, `src/core/noise.js`
- Test: `tests/rng.test.js`, `tests/noise.test.js`, `tests/build.test.js`

**Interfaces:**
- Produces: `hashSeed(...parts: (number|string)[]) -> number` (uint32)
- Produces: `createRng(seed: number) -> Rng`, where `Rng` has:
  - `next(): number` in [0,1)
  - `range(min, max): number`
  - `int(min, maxInclusive): number`
  - `pick(arr)`
  - `chance(p): boolean`
  - `fork(label: string|number): Rng` (an independent, deterministic sub-stream)
- Produces: `createNoise3D(rng) -> (x, y, z) => number` in [−1, 1] (simplex)
- Produces: `fbm3(noise3, x, y, z, { octaves = 5, lacunarity = 2, gain = 0.5 }) -> number`, normalized to [−1, 1]
- Produces: `npm run build` → `dist/starwake.html`, `npm test`, and `npm run serve` (a static server for `dist/` on port 5173)

- [ ] **Step 1: Load the `artifact-design` skill**, then write `package.json`:
  - `"type": "module"`
  - devDependencies: `three@0.170.0`, `esbuild` (exact current version)
  - scripts:
    - `build`: `node build.mjs`
    - `test`: `node --test tests/*.test.js`
    - `serve`: `node serve.mjs`
  - Run `npm install`.
- [ ] **Step 2: Write the failing tests.**
  - `tests/rng.test.js`:
    - `same seed gives same sequence`: the first 5 `next()` values are equal.
    - `different seeds differ`.
    - `next stays in [0,1)` over 10,000 samples.
    - `int(1,6) yields only 1..6 and all of them` over 10,000 samples.
    - `fork is deterministic and label-specific`: `fork('a')` twice gives equal sequences, and `fork('b')` gives a different one.
  - `tests/noise.test.js`:
    - `deterministic per seed`.
    - `bounded`: |n| ≤ 1 and |fbm| ≤ 1 over 10,000 random points.
    - `continuous`: |n(p) − n(p + 1e-4)| < 1e-2.
  - `tests/build.test.js`: runs `node build.mjs`, then checks that `dist/starwake.html`:
    - exists;
    - contains `"three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"`;
    - contains exactly one `<script type="module">`;
    - contains no `<script src=`;
    - contains no `from "./`.
- [ ] **Step 3: Run `npm test`.** Expected: FAIL (the modules are missing).
- [ ] **Step 4: Implement `rng.js` (mulberry32 plus a string hash for `hashSeed`) and `noise.js`.**
  - Build `build.mjs`: esbuild bundles `src/main.js` with `format: 'esm'`, `minify: true`, `external: ['three', 'three/addons/*']`. It injects the output in place of `/*BUNDLE*/` inside the template's single module script.
  - Write the template: an import map, full-viewport canvas, a HUD root `div`, and `<title>Starwake</title>`.
  - Write `serve.mjs`: a zero-dependency `node:http` static server.
  - Write `.claude/launch.json`: a `starwake` config that runs `npm run serve` on port 5173.
- [ ] **Step 5: Run `npm test`.** Expected: PASS. Then open `starwake` in the browser pane. Expected: a spinning cube, and no console errors.

### Task 2: Arcade flight model

**Files:**
- Create: `src/sim/flight.js`
- Test: `tests/flight.test.js`

**Interfaces:**
- Consumes: `three` (`Vector3`, `Quaternion`)
- Produces: `FLIGHT_DEFAULTS`, a frozen object:
  - `{ maxSpeed: 60, minSpeed: 8, accel: 40, boostSpeed: 150, pitchRate: 1.9, yawRate: 1.6, rollRate: 2.6, alignRate: 2.2,`
  - `boostMax: 100, boostDrain: 40, boostRefill: 22, boostRefillDelay: 0.7, boostMinStart: 20, boostFov: 18 }`
- Produces: `createFlightState({ position?, quaternion? }) -> FlightState`, with fields:
  - `position: Vector3`, `quaternion: Quaternion`, `velocity: Vector3`
  - `throttle` (0..1), `boost` (energy), `boosting: boolean`, `refillTimer: number`
- Produces: `stepFlight(state, controls, params, dt)`, where `controls` = `{ pitch, yaw, roll` (each −1..1)`, throttle` (−1|0|1)`, boost: boolean }`
- Produces: `forwardOf(quaternion, out) -> Vector3`, `rightOf(…)` and `upOf(…)`, using the axis constraint.

- [ ] **Step 1: Write the failing tests** in `tests/flight.test.js`:
  - `cruise converges to maxSpeed`: throttle held at +1 → speed within 2% of 60 after 3 s.
  - `boost exceeds maxSpeed and drains at boostDrain`: after 1 s of boosting, speed > 60 and energy ≈ 60 (±1).
  - `boost cuts out at empty and needs boostMinStart to restart`.
  - `refill waits boostRefillDelay, then refills at boostRefill/s`.
  - `turn rates`:
    - yaw=+1 for 1 s rotates forward ≈ 1.6 rad toward +X (±5%);
    - pitch=+1 raises forward.y;
    - roll=+1 lowers right.y.
  - `drift`: right after a 90° yaw, velocity still points mostly along the old heading. After 2 s, the angle between velocity and forward is < 10°.
  - `throttle clamps to [0,1]`, and `speed never drops below minSpeed`.
  - `no NaN`: dt = 0, and zero initial velocity.
- [ ] **Step 2: Run `node --test tests/flight.test.js`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Rotate the quaternion by the local-axis rates × dt.
  - Target speed = boosting ? boostSpeed : lerp(minSpeed, maxSpeed, throttle).
  - Move the speed toward the target at `accel` (and 3 × `accel` while boosting).
  - Velocity direction slerps toward forward at `1 − exp(−alignRate·dt)`.
- [ ] **Step 4: Run the tests.** Expected: PASS.

### Task 3: Damage, projectiles and collision

**Files:**
- Create: `src/sim/damage.js`, `src/sim/projectiles.js`, `src/sim/collision.js`
- Test: `tests/damage.test.js`, `tests/projectiles.test.js`, `tests/collision.test.js`

**Interfaces:**
- Produces: `createDamageable({ hull, shield = 0, regenDelay = 3, regenRate = 25 }) -> Damageable`, with fields `{ hull, hullMax, shield, shieldMax, regenTimer, dead }`
- Produces: `applyDamage(d, amount) -> { shieldDamage, hullDamage, destroyed, shieldBroken }`. `destroyed` is true only on the hit that kills; damage to a dead target is ignored.
- Produces: `stepDamageable(d, dt)`
- Produces: `createProjectiles(max = 400) -> Projectiles`, with:
  - `spawn({ pos, vel, damage, owner: 'player'|'enemy', life, radius }) -> boolean` (false when full)
  - `step(dt)`, `forEachActive(fn(p))`, `kill(p)`, `activeCount`
  - Each `p` has `prev: Vector3` (its position before the last step) for swept hits.
- Produces: `createSpatialGrid(cellSize) -> { clear(), insert(item, pos, radius), query(pos, radius, out = []) -> out }`
- Produces: `segmentSphereHit(p0, p1, center, r) -> number|null`, the t value in [0,1] of the first contact.

- [ ] **Step 1: Write the failing tests.**
  - Damage:
    - shields absorb first: shield 10 + 25 damage → shield 0, hull −15 from max, `shieldBroken` true.
    - `destroyed` is reported once.
    - no regen before `regenDelay`; regen at `regenRate` after it, capped at max.
    - damage resets the regen timer.
  - Projectiles:
    - spawn is refused at `max`.
    - `step` moves by vel × dt and sets `prev`.
    - expired projectiles free their slots.
    - `activeCount` stays accurate across 1,000 spawn/expire cycles.
  - Collision:
    - grid query returns nearby items without duplicates and excludes far ones.
    - `segmentSphereHit` cases:
      - through the sphere → t in [0,1];
      - miss → null;
      - starting inside → 0;
      - zero-length segment outside → null.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.** Projectiles use preallocated typed slots, not per-shot objects.
- [ ] **Step 4: Run the tests.** Expected: PASS.

### Task 4: Procedural plans (ships, palettes, sandbox scene)

**Files:**
- Create: `src/gen/shipplan.js`, `src/gen/palettes.js`, `src/gen/scene.js`
- Test: `tests/shipplan.test.js`, `tests/scene.test.js`

**Interfaces:**
- Consumes: `createRng`, `hashSeed`
- Produces: `planShip(rng, role: 'player'|'dart'|'strafer'|'rammer') -> ShipPlan`. A ShipPlan is:
  - `{ role, radius, parts: Part[], engines: [x,y,z][], guns: [x,y,z][] }`
  - `Part` = `{ kind: 'hull'|'cockpit'|'wing'|'fin'|'engine'|'gun'|'spike'|'core', shape: 'box'|'wedge'|'cone'|'cylinder'|'sphere', size: [x,y,z], pos: [x,y,z], rot: [x,y,z], mirror: boolean, material: 'body'|'accent'|'glow'|'dark' }`
- Produces: `pickPalette(rng, faction: 'player'|'raider') -> { body, accent, glow, dark }` (hex numbers)
- Produces: `planSandbox(seed) -> SandboxPlan`:
  - `{ seed, asteroids: AsteroidPlan[], planet: { type: 'rocky'|'ice'|'gas', radius, pos, colors: [hex, hex, hex], rings: boolean }, star: { radius, pos, color }, nebula: { colors: [hex, hex], density } }`
  - `AsteroidPlan` = `{ pos, radius, axis, spin, variant: 0..5, destructible }`
- Role size ranges (radius, world units): player 2.6–3.2, dart 1.5–2.5, strafer 3–4.5, rammer 2–3.
- Asteroid field: 260 asteroids within 900 units of the origin. Nothing inside 60 units of the origin, no overlaps, radius 3–45 skewed small, `destructible` iff radius < 12.

- [ ] **Step 1: Write the failing tests.**
  - `planShip`:
    - deterministic per seed;
    - radius within the role range;
    - player/dart/strafer have ≥ 1 engine and ≥ 2 guns; rammer has 0 guns and a `spike` and a `core` part;
    - mirrored parts have x ≠ 0;
    - variety: 50 dart seeds give ≥ 40 distinct `JSON.stringify(parts)` values.
  - `planSandbox`:
    - deterministic;
    - ≥ 247 asteroids (95% of 260);
    - none within 60 of the origin;
    - no pair overlapping;
    - `destructible` matches radius < 12;
    - more asteroids with radius < 12 than ≥ 12;
    - the planet and star sit beyond 900 + their radius and don't overlap each other.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Each role builds one hull from 1–3 primitives, then adds role-specific parts (Darts: swept wings; Strafers: side pods and a fin; Rammers: a forward spike and a glowing core).
  - Proportions are drawn from rng; mirrored pairs are expanded at mesh time.
  - Asteroid sizes are drawn from a power law; placement uses rejection sampling against the grid from Task 3.
- [ ] **Step 4: Run the tests.** Expected: PASS.

### Task 5: Simulation world and enemy AI

**Files:**
- Create: `src/sim/ai.js`, `src/sim/world.js`, `src/sim/tuning.js`
- Test: `tests/ai.test.js`, `tests/world.test.js`

**Interfaces:**
- Consumes: Tasks 2–4
- Produces: `TUNING_DEFAULTS`, which spreads `FLIGHT_DEFAULTS` and adds:
  - `{ fireRate: 8, boltSpeed: 420, boltDamage: 10, boltLife: 1.1, enemyBoltSpeed: 260, enemyBoltDamage: 6,`
  - `playerHull: 100, playerShield: 100, sandboxEnemies: 6, invertY: false }`
- Produces: `leadTarget(shooterPos, targetPos, targetVel, projectileSpeed, out) -> Vector3|null`
- Produces: `steerToward(flight, worldDir) -> { pitch, yaw, roll }`
- Produces: `aiControls(ship, sim, dt) -> { pitch, yaw, roll, throttle, boost, fire }`
- Produces: `createSim({ seed, tuning = TUNING_DEFAULTS }) -> Sim`, with:
  - `time`, `plan` (SandboxPlan), `player: Ship`, `enemies: Ship[]`, `asteroids: AsteroidBody[]`, `projectiles`
  - `step(dt, controls)`, `drainEvents() -> SimEvent[]`, `spawnEnemy(role, pos?) -> Ship`, `killAllEnemies()`, `invincible: boolean`
  - `Ship` = `{ id, role, plan, flight, dmg, ai, fireCooldown, alive }`
  - `ai.charge` (0..1) is set for rammers.
  - `AsteroidBody` = `{ index, pos, radius, alive, hp }`
- Produces: `SimEvent` types (no other types allowed):
  - `shot{owner, pos, dir}`, `hit{targetId, pos, shield}`, `explode{pos, size}`
  - `spawn{ship}`, `despawn{id}`, `asteroidBreak{index, pos, radius}`, `asteroidSpawn{body}`
  - `playerHit{fromDir}`, `shieldDown{}`, `playerDestroyed{}`, `playerRespawn{}`, `boundary{inside}`

Pinned rules:
- **Player blasters:** fire `fireRate`/s, alternating gun points. Bolts inherit ship velocity.
- **Dart:** pursues with lead aim and fires when the lead is within 8° and 250 units. Darts keep separation from other darts and break off and loop when closer than 25. They spawn in packs of 3.
- **Strafer:** orbits the player at 90–120 units and turns in every 3–5 s to fire a 4-shot burst.
- **Rammer:** boosts straight at the player, and `ai.charge` rises as it closes in. It explodes within 6 units of the player: 40 damage within radius 14, and its own death.
- **All AI** steers away from asteroids inside a 2-second lookahead.
- **Enemy stats:** Dart hull 20/shield 0, Strafer 40/20, Rammer 25/0.
- **Asteroid crash:** damage clamp(relSpeed × 0.6, 5, 60), push out, reflect velocity × 0.4.
- **Destructible asteroids:** hp = radius × 4. Radius > 5 splits into 2–3 rocks of half the radius (emits `asteroidSpawn`); otherwise the asteroid is removed.
- **Planet and star:** solid; push out plus 30 damage/s while touching. The star also has a heat zone out to 1.6 × radius: 8 damage/s.
- **Boundary:** past 1600 units from the origin, a steering force turns the ship back, and `boundary{inside:false}` is emitted on crossing.
- **Spawner:** keeps `sandboxEnemies` alive (50% dart packs, 30% strafer, 20% rammer), spawning 400–600 units from the player and clear of asteroids. Hard cap: 8 enemies.
- **Player death:** `playerDestroyed`, then a respawn at the origin with full stats after 2 s. `invincible` skips all player damage.

- [ ] **Step 1: Write the failing tests.**
  - `tests/ai.test.js`, `leadTarget`:
    - stationary target → returns the target position;
    - crossing target → `|intercept − shooter| / speed` equals the target's time to the intercept (±1e-3);
    - target receding faster than the projectile → null.
  - `tests/ai.test.js`, `steerToward`:
    - target to the right → yaw > 0;
    - above → pitch > 0;
    - dead ahead → |pitch|, |yaw| < 0.05;
    - directly behind → a finite, non-zero turn.
  - `tests/world.test.js`:
    - `smoke: 120 s with a bot pilot`. The bot steers to the nearest enemy and fires when within 5°. Checks:
      - no NaN in any position;
      - ≥ 5 enemy `explode` events;
      - `projectiles.activeCount ≤ 400` and `enemies.length ≤ 8` at every step;
      - every drained event type is in the allowed list.
    - `deterministic`: two sims with seed 7 and the same bot → bitwise-equal player position after 30 s.
    - `player kills a stationary dart`: dart spawned at (0,0,−60), fire for 1.5 s → its `explode` event.
    - `asteroid crash damages and pushes out`.
    - `rammer explodes on the player`: the player takes damage and the rammer is gone.
    - `boundary turns the player back`: the player starts at 1700 heading outward → a `boundary` event, and the distance shrinks within 5 s.
    - `invincible blocks damage`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.** The world step order is:
  1. AI controls
  2. flight
  3. fire
  4. projectiles
  5. rebuild grid
  6. collisions (swept bolts via `segmentSphereHit`)
  7. damage/regen
  8. spawner
  9. events
- [ ] **Step 4: Run the tests.** Expected: PASS.

### Task 6: Rendering

**Files:**
- Create: `src/render/renderer.js`, `src/render/backdrop.js`, `src/render/bodies.js`, `src/render/asteroids.js`, `src/render/ships.js`, `src/render/effects.js`, `src/render/camera.js`, `src/render/view.js`
- Modify: `src/main.js` (replace the placeholder cube with the sim and view)
- Test: `tests/render-pure.test.js`

**Interfaces:**
- Consumes: the Sim and its events (Task 5), and the plans (Task 4)
- Produces: `computePixelRatio(dpr, quality: 'high'|'low') -> number` (high: min(dpr, 2); low: 1)
- Produces: `createRenderer(canvas, { quality }) -> { renderer, scene, camera, setQuality(q), resize(), render() }`, using an EffectComposer with UnrealBloomPass (bloom is off on `low`)
- Produces: the scenery builders:
  - `createBackdrop(nebulaPlan, seed) -> Mesh`: an inside-out sphere whose shader draws a hashed starfield and an fbm nebula
  - `createPlanet(planetPlan) -> Group` and `createStar(starPlan) -> { object, update(time) }`
  - `createAsteroids(sim) -> { object, update() }`: 6 shared variant geometries (an icosahedron, detail 3, displaced by fbm), one InstancedMesh per variant
- Produces: `buildShipMesh(plan, palette) -> Group`, with geometries merged per material and `userData.engines` (local engine points)
- Produces: `createEffects(scene) -> { explosion(pos, size), sparks(pos, color), syncBolts(projectiles), update(dt) }`. Bolts are an InstancedMesh of additive stretched quads. Particles are one Points pool of 3000 with a custom shader.
- Produces: `updateChaseCamera(camera, flight, dt, boostT)`:
  - offset (0, 3.2, 11) in ship space, critically damped follow;
  - looks 40 units ahead;
  - FOV 70 + `boostFov` × boostT;
  - speed streaks are shown when boostT > 0.
- Produces: `createView(sim, gfx, audio, hud) -> { frame(dt, alpha) }`. It creates and removes meshes on `spawn`/`despawn`, syncs transforms, sets engine glow from the throttle and rammer glow from `ai.charge`, and routes events to effects, audio and HUD.

- [ ] **Step 1: Write the failing test.** `computePixelRatio`: (3, high) → 2, (1.5, high) → 1.5, (3, low) → 1.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement the modules.** Set `renderer.debug.checkShaderErrors = true`.
- [ ] **Step 4: Run `npm test && npm run build`, then reload in the browser pane.** Expected:
  - no console errors or shader errors;
  - a screenshot shows the nebula backdrop, star, planet, asteroid belt, the player ship and enemy ships;
  - explosions appear when enemies die (use `window.starwake.sim.killAllEnemies()`).

### Task 7: Input, loop, HUD, sound, screens, tuning and debug

**Files:**
- Create: `src/core/loop.js`, `src/core/storage.js`, `src/input/input.js`, `src/audio/audio.js`, `src/ui/hud.js`, `src/ui/screens.js`, `src/ui/tuning.js`
- Modify: `src/main.js` (wire everything together and expose `window.starwake = { sim, tuning }` for debug)
- Test: `tests/loop.test.js`, `tests/storage.test.js`, `tests/input.test.js`, `tests/audio.test.js`

**Interfaces:**
- Produces: `advanceAccumulator(acc, elapsed, fixedDt = 1/60, maxSteps = 5) -> { steps, acc }`. Elapsed is clamped to 0.25 s, and the leftover is dropped when the step count is capped.
- Produces: `createLoop({ step(dt), frame(dt, alpha) }) -> { start(), stop(), setPaused(b) }`
- Produces: `createStorage(namespace, backing = globalThis.localStorage) -> { get(key, fallback), set(key, value) }`. Values are JSON, and every access is wrapped in try/catch.
- Produces: `aimFromPointer(x, y, width, height, deadzone = 0.04) -> { x, y }`, clamped to the unit circle, with y positive up.
- Produces: `createInput(element) -> Input`, with:
  - `aim`, `isDown(code)`, `pressed(code)` (edge-triggered, consumed on read), `fire`, `altFire`, `requestLock()`
  - With pointer lock on, a virtual cursor accumulates `movementX/Y` within a radius of 0.4 × min(w, h). `pointerlockerror` falls back silently.
- Produces: `controlsFromInput(input, tuning) -> controls & { fire }`:
  - pitch = aim.y (× −1 if `invertY`), yaw = aim.x
  - roll: A = −1, D = +1
  - throttle: W = +1, S = −1
  - boost = ShiftLeft or ShiftRight
- Produces: `createAudio() -> Audio`, with:
  - `{ resume(), blaster(), enemyBlaster(), hit(shield), explosion(size), boost(on), shieldDown(), setEngine(throttle, boosting), setMuted(b), muted }`
  - an ambient drone pad;
  - a silent no-op with the same shape when `AudioContext` is missing.
- Produces: `createHud(root) -> { update(sim, camera, fps), hitFlash(screenAngle), message(text, seconds) }`. It shows:
  - shield, hull and boost bars;
  - the aim reticle and the centre crosshair;
  - a lead marker on the enemy nearest the view centre within 15°;
  - edge arrows for off-screen enemies within 800 units;
  - a kill counter, the boundary warning and FPS.
- Produces: the screens.
  - Title: the name, controls, and "Click to launch". That click resumes audio and requests pointer lock.
  - Pause: opens on Esc, pointer unlock, window blur or a hidden tab. It offers Resume, Quality High/Low and Mute.
- Produces: the tuning panel (Backquote key). It has:
  - sliders for every numeric `TUNING_DEFAULTS` key, and an `invertY` checkbox;
  - a seed field that shows the current seed and rebuilds the sim and scene with the seed you type;
  - "Copy settings" (JSON to clipboard) and "Reset";
  - storage persistence;
  - a list of the debug keys.
- Debug keys: `I` invincible, `1`/`2`/`3` spawn a dart pack / strafer / rammer 150 units ahead, `K` kill all enemies, `N` new seed (rebuilds sim and scene), `M` mute.

- [ ] **Step 1: Write the failing tests.**
  - `advanceAccumulator`:
    - elapsed 1/60 → 1 step;
    - elapsed 1.0 → steps = 5 and acc < 1/60;
    - elapsed 0 → 0 steps.
  - `createStorage`:
    - a backing whose `getItem`/`setItem` throw → `get` returns the fallback and `set` doesn't throw;
    - `backing = undefined` → same;
    - Map-backed fake round-trips objects.
  - `aimFromPointer`:
    - centre → (0, 0);
    - top-right corner → length ≤ 1 with x > 0, y > 0;
    - inside the deadzone → (0, 0).
  - `controlsFromInput`:
    - aim up → pitch > 0; with `invertY` → pitch < 0;
    - D held → roll = 1;
    - Shift → boost true.
  - `createAudio` in Node returns an object whose methods are all callable without throwing.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement**, and wire `main.js` as: title → loop (sim fixed step, view frame) → pause handling.
- [ ] **Step 4: Run `npm test && npm run build`, then check in the browser pane:**
  - The title appears and the click starts the game.
  - Simulated mouse moves steer the ship.
  - The HUD bars, reticle, lead marker and arrows are visible.
  - The tuning panel opens, and a changed slider takes effect live.
  - Blur (switching tabs) pauses the game, and resume doesn't jump.
  - No console errors.

### Task 8: Self-playtest and size check

**Files:**
- Modify: only what the checks below find.

- [ ] **Step 1:** Run `npm test`. Expected: all PASS.
- [ ] **Step 2:** Run `npm run build` and check the size of `dist/starwake.html`. Expected: under 200 KB.
- [ ] **Step 3:** In the browser pane, spawn 8 enemies (`2` ×3, `1`, `3` ×2) while boosting through the belt for 60 s. Expected:
  - FPS readout ≥ 55 (or the pane's limit, noted if it's hidden);
  - no console errors;
  - the particle count stays within 3000 (`window.starwake`).
- [ ] **Step 4:** Make a screenshot set for the hand-off: the title, combat, boost and the tuning panel.
