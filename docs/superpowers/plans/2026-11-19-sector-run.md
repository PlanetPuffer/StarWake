# Sector Run and Hangar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the sandbox into the game's core loop: title → hangar → a run of sectors (waves, then a warp gate) → death → run summary → hangar, with scoring, drops, saved progress and purchases.

**Architecture:** Two new pure modules, `src/sim/progress.js` (what you own, prices, buying, arming, ship stats) and `src/sim/run.js` (sector seeds, wave plans, difficulty, carrying a run across sectors, banking it). `createSim` gains `ship` and `sector` options; inside the sim a wave director replaces the sandbox spawner, and the sim adds the gate, scoring and drops and announces each as events. `main.js` holds the run and rebuilds one sim per sector, as the N key already does. New UI: a hangar panel, a summary screen, HUD score, wave and gate. The loadout panel only offers what you own.

**Tech Stack:** Plain ES modules, Three.js 0.170 (import map), esbuild single-file build, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-19-sector-run-design.md`

## Global Constraints

- `npm run build` gives one `dist/starwake.html` under 200 KB.
- `src/sim` and `src/gen` stay pure: no DOM, WebGL, audio, `Math.random` or clock reads. Everything random comes from a seeded `createRng` fork, so a sector replays from its seed.
- Saved data goes through `createStorage` (never throws); the game plays without storage.
- Glow (additive) materials set `fog: false`.
- No new per-step allocations in the sim's hot paths; use module scratch vectors.
- Files are CRLF in the working tree (git `autocrlf`); edit with the Edit tool or the scratchpad `rep.cjs` helper, never `node -e` with backticks.
- Numbers exactly as the spec: waves `round(4 + 1.2·(s−1) + 1.5·w)` capped at 18; 2/3/3/4+ waves; hull +12%/sector (cap ×2.5), bolt damage +6%/sector (cap ×2); points dart 100, strafer 150, rammer 120; combo ×1–×8 in a 3 s window; clear 500×s, flawless +300×s; drops 10% hull patch (15% max hull), 12% credit chip (+25); credits `floor(score/10) + 100·cleared + chips`; warp repairs 20% of max hull; the price table; ship and track multipliers.
- CHANGELOG `## [Unreleased]` is updated in this branch; no version file is edited.
- Browser checks: use a fresh background tab; snapshot every `starwake:*` localStorage key before and restore them exactly afterwards (the hangar writes `starwake:progress`); never change saved tuning or quality; close the tab and reset the viewport.

## Review Focus

1. **An old sandbox save.** A browser that has a level-5, three-slot `starwake:loadout` and no `starwake:progress` must arm only what the starting progress owns at its levels, and the hangar must open with starting progress. (Task 1 test: `armedLoadout never arms more than you own`.)
2. **A run banked twice.** Death followed by `pagehide`, or End run during the death beat, must pay credits once. (Task 2 test: `a run banks once`.)
3. **Warping and dying in the same moment.** A dead ship never warps, and a warp never happens after death. (Task 4 test: `a dead ship cannot warp`.)
4. **A gate with nowhere obvious to go.** With the player facing the corona's star, a hulk, or the sector edge when the last wave dies, the gate still opens clear of all of them and inside the sector. (Task 4 test: `the gate opens clear of rocks, hulks, bodies and the edge`.)
5. **Score across a warp.** The carried score keeps counting in the next sector, and the combo starts at ×1 there. (Task 2 test: `advanceRun carries score, kills and hull...`; Task 5 test: `a new sector starts the combo at ×1 on top of the carried score`.)

---

## File Structure

- Create `src/sim/progress.js`: starting progress, repair on load, prices, buying, choosing a ship, arming a loadout from progress, ship stats.
- Create `src/sim/run.js`: sector seeds, wave plans and sizes, difficulty, the run record, advancing it and banking it.
- Modify `src/gen/scene.js`: export `environmentOf`.
- Modify `src/gen/shipplan.js`: designs `wayfarer` (today's `player`), `interceptor`, `gunship`.
- Modify `src/sim/world.js`: `ship` and `sector` options, player params, the wave director, gate, scoring and drops; respawn, `setLoadout`, `rearm` and the sandbox spawner go.
- Modify `src/sim/tuning.js`, `src/ui/tuning.js`: drop `sandboxEnemies`.
- Create `src/render/gate.js` and `src/render/pickups.js`; modify `src/render/view.js`.
- Modify `src/audio/audio.js`: `waveHorn`, `gateChime`, `warp`, `pickup`.
- Modify `src/ui/hud.js`: run label, phase line, score and combo, gate marker, warp flash.
- Modify `src/ui/screens.js` and `src/index.template.html`: title best, pause End run, summary screen, hangar and summary markup and CSS.
- Create `src/ui/hangar.js`; modify `src/ui/loadout.js` (owned only).
- Modify `src/main.js`: the run flow, saving, `pagehide`, debug keys.
- Tests: create `tests/progress.test.js`, `tests/run.test.js`, `tests/sector.test.js`, `tests/score.test.js`, `tests/hangar.test.js`; update `tests/world.test.js`, `tests/simkit.js`, `tests/secondaries.test.js`, `tests/modules.test.js`, `tests/cloak.test.js`, `tests/shipplan.test.js`, `tests/tuning.test.js`, `tests/asteroids.test.js`, `tests/loadout.test.js`, `tests/hud.test.js`, `tests/render-pure.test.js`, `tests/audio.test.js`.
- Docs: `README.md`, `CHANGELOG.md`, `docs/2026-11-17-space-game-design.md`, the spec's "Calls made while building".

---

### Task 1: Progress

**Files:**
- Create: `src/sim/progress.js`
- Test: `tests/progress.test.js`

**Interfaces:**
- Consumes: `ITEMS`, `PRIMARY_IDS`, `SECONDARY_IDS`, `SHIELD_IDS`, `MODULE_IDS`, `MIN_LEVEL`, `MAX_LEVEL` from `arsenal.js`; `mergeLoadout`, `MAX_SECONDARY_SLOTS`, `MAX_MODULE_SLOTS` from `loadout.js`.
- Produces:
  - `SHIP_IDS = ['wayfarer', 'interceptor', 'gunship']`; `SHIPS[id] = { name, blurb, speed, turn, boost, hull, shield }` (wayfarer all 1; interceptor 1.15/1.15/1.2/0.75/1; gunship 0.88/0.85/1/1.5/1.2).
  - `TRACK_IDS = ['hull', 'engines', 'boost']`; `TRACKS[id] = { name, step }` (0.15, 0.05, 0.12).
  - `PRICES = { track: [150, 300, 550, 900], level: [120, 250, 450, 750], unlock: {…spec table…}, slot: { secondary: [600, 1400], module: [1000] }, ship: { interceptor: 1200, gunship: 1200 } }` (index 0 buys level or count 2).
  - `STARTING_ITEMS = { pulse: 1, seeker: 1, standard: 1, cloak: 1 }`.
  - `startingProgress(shipSeed) -> Progress`, with `Progress = { credits, best, shipSeed, ships: string[], ship, tracks: { hull, engines, boost }, items: { [id]: level }, secondarySlots, moduleSlots }`.
  - `mergeProgress(saved, shipSeed) -> Progress`: field-by-field repair; the starting items and the Wayfarer are always owned; `shipSeed` is used only when the saved one isn't a u32.
  - `priceOf(progress, purchase) -> number | null`, with purchase `{ kind: 'track' | 'unlock' | 'level' | 'slot' | 'ship', id?, group? }`. Null means it can't be bought (owned, maxed, locked, unknown).
  - `buy(progress, purchase) -> { ok: true, progress } | { ok: false, reason: 'max' | 'owned' | 'locked' | 'credits' | 'unknown' }`. The input is never mutated.
  - `chooseShip(progress, id) -> Progress`, unchanged unless the ship is owned.
  - `ownedIds(progress, kind) -> string[]`, in catalogue order.
  - `armedLoadout(progress, loadout) -> Loadout`, a valid loadout using only owned items: levels are the owned levels, slot counts are the owned counts, and an unowned primary or shield falls back to pulse or standard.
  - `BASE_SHIP = { id: 'wayfarer', seed: 0, speed: 1, turn: 1, boost: 1, hull: 1, shield: 1 }`.
  - `shipStats(progress) -> Ship`, the same shape: the chosen ship's multipliers times the tracks (`speed` and `turn` × (1 + 0.05·(engines−1)), `boost` × (1 + 0.12·(boost−1)), `hull` × (1 + 0.15·(hull−1))), with `seed = progress.shipSeed`.

- [ ] **Step 1: Write the failing tests** in `tests/progress.test.js`:
  - `starting progress owns the default loadout and the Wayfarer`: `startingProgress(7)` deep-equals `{ credits: 0, best: 0, shipSeed: 7, ships: ['wayfarer'], ship: 'wayfarer', tracks: { hull: 1, engines: 1, boost: 1 }, items: STARTING_ITEMS, secondarySlots: 1, moduleSlots: 1 }`. `armedLoadout(startingProgress(7), mergeLoadout(null))` deep-equals `mergeLoadout(null)`.
  - `a garbage save repairs to the starting progress`: `null`, `[]`, `'x'` and `{ credits: -5, best: 'a', items: { pulse: 9, bogus: 2 }, tracks: { hull: 0 }, ships: ['gunship', 'nope'], ship: 'nope', secondarySlots: 7, shipSeed: -1 }` all repair. In the last one credits is 0, best is 0, pulse is level 5 (clamped), there is no `bogus`, hull is 1, ships are `['wayfarer', 'gunship']`, the ship is `'wayfarer'`, there is 1 secondary slot and the ship seed is the fallback.
  - `a valid save keeps every field`: a full progress round-trips through `mergeProgress` unchanged.
  - `prices follow the tables`: track hull at 1 → 150, at 4 → 900, at 5 → null; level of seeker at 1 → 120; level of rail while locked → null; unlock rail → 700, unlock pulse → null (owned); slot secondary at 1 → 600, at 2 → 1400, at 3 → null; slot module at 1 → 1000, at 2 → null; ship gunship → 1200, wayfarer → null.
  - `buy deducts credits and raises what you bought`: with credits 1000, buying track engines leaves credits 850 and engines 2; unlocking lance gives `items.lance === 1`; slot secondary gives `secondarySlots === 2`; ship interceptor adds it to `ships` without choosing it.
  - `buy refuses what you cannot afford, already own, have maxed or have not unlocked`: the reasons are `'credits'` (credits 100, track), `'owned'` (unlock pulse), `'max'` (track at 5), `'locked'` (level of lance), `'unknown'` (kind `'x'`). A buy at exactly the price succeeds and leaves 0 credits.
  - `buy never changes the progress passed in`: deep-compare a structured clone before and after.
  - `armedLoadout never arms more than you own` (Review Focus 1): take the loadout `{ primary: { id: 'rail', level: 5 }, secondarySlots: 3, secondaries: [{ id: 'lance', level: 5 }, { id: 'seeker', level: 5 }, { id: 'emp', level: 4 }], shield: { id: 'nova', level: 5 }, moduleSlots: 2, modules: [{ id: 'drone', level: 5 }, { id: 'cloak', level: 5 }] }` with starting progress. It arms pulse 1, secondary slots 1 with seeker 1, standard 1, module slots 1 with cloak 1. The card in an unowned slot 0 is replaced by the seeker (mergeLoadout's slot-0 rule), and the cloak at module slot 1 is beyond the open count.
  - `shipStats combine the ship and the tracks`: gunship with engines 3, hull 5 and boost 2 gives speed 0.88·1.10, turn 0.85·1.10, hull 1.5·1.6, boost 1·1.12 and shield 1.2 (compare within 1e-9). `chooseShip` to an unowned ship changes nothing.

- [ ] **Step 2: Run** `node --test tests/progress.test.js`. Expected: FAIL (cannot find module `progress.js`).
- [ ] **Step 3: Implement `src/sim/progress.js`** to the interfaces above. Repair copies `mergeLoadout`'s style: clean each field and fall back field by field. Items keep known ids with levels clamped 1–5, plus the starting items. Tracks are clamped 1–5. Slot counts are integers within the catalogue maxima, else 1. Ships are known ids, Wayfarer first. The ship falls back to the Wayfarer if not owned. Credits and best are finite numbers ≥ 0, floored, else 0.
- [ ] **Step 4: Run** `node --test tests/progress.test.js` → PASS, then `npm test` → all pass.
- [ ] **Step 5: Commit** `git add src/sim/progress.js tests/progress.test.js && git commit -m "Sector run: progress, prices and arming"`

### Task 2: The run

**Files:**
- Create: `src/sim/run.js`
- Modify: `src/gen/scene.js` (export `environmentOf`)
- Test: `tests/run.test.js`

**Interfaces:**
- Consumes: `hashSeed`, `createRng` (`core/rng.js`); `environmentOf`, `seedFor` (`gen/scene.js`); `Progress` from Task 1.
- Produces:
  - `sectorSeed(runSeed, k, prevEnvironment) -> u32`. For k = 1 it is `seedFor('belt', hashSeed(runSeed, 'sector', 1))`. Otherwise, starting at `hashSeed(runSeed, 'sector', k)`, step `+1 >>> 0` until `environmentOf(seed) !== prevEnvironment`, bounded by 1000 tries, then throw.
  - `waveCount(s) -> 2 | 3 | 4`; `waveSize(s, w) -> number`; `difficulty(s) -> { hull, damage }`.
  - `ROLE_MIX(s)`: `[['dart', 0.6], ['strafer', 0.4]]` for s = 1, else `[['dart', 0.5], ['strafer', 0.3], ['rammer', 0.2]]`.
  - `planWaves(rng, s) -> Array<Array<{ role, count }>>`: each wave's groups sum to `waveSize(s, w)`. A dart group is `min(3, left)`, any other group is 1, and roles are drawn from `ROLE_MIX(s)`.
  - `createRun(seed) -> Run`, with `Run = { seed, sector: 1, environment: null, score: 0, kills: 0, sectorsCleared: 0, chips: 0, hull: null, slot: 0, assisted: false, over: false }`.
  - `advanceRun(run, sim) -> Run`, applied after a warp:
    - sector + 1; `environment = sim.plan.environment`;
    - `score = sim.score`; kills += `sim.kills`; `sectorsCleared` += `sim.cleared ? 1 : 0`; chips += `sim.chips`;
    - `hull = min(max, sim.player.dmg.hull + 0.2·max)`, where `max = sim.player.dmg.hullMax`;
    - `slot` = the selected secondary's slot.
  - `endRun(run, sim, progress) -> { run, progress, summary } | null`: null if `run.over`. It folds in the live sector:
    - totals: score `sim.score`, kills `run.kills + sim.kills`, cleared `run.sectorsCleared + (sim.cleared ? 1 : 0)`, chips `run.chips + sim.chips`;
    - credits: `floor(score/10) + 100·cleared + chips`;
    - progress: credits added; best raised unless assisted;
    - summary: `{ score, best, newBest, sector: run.sector, sectorsCleared, kills, credits, fromScore, fromSectors, fromChips, assisted }`;
    - the returned run has `over: true`.
- Note: `sim.score`, `sim.kills`, `sim.cleared`, `sim.chips`, `sim.player.dmg` and `sim.player.secondaries[sim.player.selected]?.slot` are produced by Tasks 4–5. These tests use a plain stub object with those fields.

- [ ] **Step 1: Write the failing tests** in `tests/run.test.js`:
  - `sector 1 is a belt, and a run is reproducible from its seed`: for run seeds 1–30, `environmentOf(sectorSeed(s, 1, null)) === 'belt'`, and `sectorSeed(9, 4, 'nebula')` is stable across calls.
  - `no environment repeats back to back`: for run seeds 1–50, chain sectors 1–8 (prev = the last sector's environment), and every step differs from the one before.
  - `wave counts and sizes follow the spec`:
    - `waveCount`: 1→2, 2→3, 3→3, 4→4, 9→4.
    - `waveSize`: (1,0)→4, (1,1)→6, (2,2)→8, (20,3)→18.
  - `wave plans`: for sectors 1–6 and rng seeds 1–20, groups sum to the wave size, dart groups are 1–3 and other groups 1. Sector 1 has only darts and strafers, and rammers appear somewhere in sectors ≥ 2 across the seeds.
  - `difficulty grows linearly and caps`: 1→{1,1}, 2→{1.12,1.06}, 14→hull 2.5, 20→damage 2.
  - `advanceRun carries score, kills and hull with the 20% repair, and counts only cleared sectors` (Review Focus 5):
    - Stub `{ score: 1200, kills: 5, cleared: true, chips: 25, plan: { environment: 'belt' }, player: { dmg: { hull: 30, hullMax: 100 }, secondaries: [{ slot: 1 }], selected: 0 } }` gives sector 2, score 1200, kills 5, sectorsCleared 1, chips 25, hull 50, slot 1, environment 'belt'.
    - With `cleared: false`, sectorsCleared stays 0.
    - With hull 95, the repaired hull is capped at 100.
  - `endRun pays score ÷ 10 + 100 per cleared sector + chips, and sets the best`: a run with sectorsCleared 2 and chips 50 and a stub sim at score 3456, kills 3, cleared false, chips 25 pays credits 345 + 200 + 75 = 620. Progress credits go from 100 to 720, the best is 3456 and `newBest` is true. A second run scoring 100 keeps the best and gives `newBest` false.
  - `an assisted run pays credits but sets no best`.
  - `a run banks once` (Review Focus 2): calling `endRun` again on the returned run gives null.
- [ ] **Step 2: Run** `node --test tests/run.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `src/sim/run.js`, and add `export` to `environmentOf` in `scene.js`.
- [ ] **Step 4: Run** `node --test tests/run.test.js` → PASS; `npm test` → all pass.
- [ ] **Step 5: Commit** `git add src/sim/run.js src/gen/scene.js tests/run.test.js && git commit -m "Sector run: run record, sector seeds and wave plans"`

### Task 3: Ships in the sim

**Files:**
- Modify: `src/gen/shipplan.js`, `src/sim/world.js`, `src/main.js` (pass `sim.playerParams` to `controlsFromInput`), `src/ui/hud.js` (boost gauge max)
- Test: `tests/shipplan.test.js`, `tests/world.test.js`

**Interfaces:**
- Consumes: `BASE_SHIP`, `Ship` (Task 1).
- Produces:
  - `planShip(rng, design)`, where design is one of `'wayfarer' | 'interceptor' | 'gunship' | 'dart' | 'strafer' | 'rammer'`. `'player'` is renamed `'wayfarer'`. `ROLE_RADIUS` gains `interceptor: [2.3, 2.8]` and `gunship: [3.3, 3.9]`.
  - `createSim({ …, ship = BASE_SHIP })`:
    - The player's plan and palette come from `createRng(ship.seed).fork('ship')`, via `planShip(r, ship.id)` and `pickPalette(r, 'player')`.
    - `sim.playerParams` is a live copy of the tuning with `maxSpeed`, `boostSpeed` and `accel` × `ship.speed`; `pitchRate`, `yawRate` and `rollRate` × `ship.turn`; `boostMax` and `boostRefill` × `ship.boost`. It is refreshed at the start of every step, and the player's flight steps with it.
    - Hull is `tuning.playerHull × ship.hull`; shield capacity × `ship.shield`.
- Design notes: the Interceptor is longer and narrower, with thin swept wings and one engine. The Gunship has a broad hull, short thick wings, two side pods and four guns. Both reuse the parts shapes `playerDesign` uses; exact shapes are the builder's call.

- [ ] **Step 1: Write the failing tests:**
  - `tests/shipplan.test.js`: replace `'player'` with `'wayfarer'` in its role lists and add `'interceptor'` and `'gunship'`.
    - `each ship design lands in its own size range`: over seeds 0–19, radius within `ROLE_RADIUS`, and the interceptor's radius range lies below the gunship's.
    - `the ships look different`: the three designs at the same seed have different part counts or hull sizes.
  - `tests/world.test.js`:
    - `the ship and its tracks reach speed, turning, boost, hull and shield`: `createSim({ seed: 1, environment: 'belt', ship: { ...BASE_SHIP, speed: 1.2, turn: 1.1, boost: 1.5, hull: 1.6, shield: 1.2 } })`.
      - `playerParams.maxSpeed === TUNING_DEFAULTS.maxSpeed·1.2`, and likewise `pitchRate`·1.1 and `boostMax`·1.5.
      - `player.flight.boost === playerParams.boostMax`.
      - `player.dmg.hullMax === 160`.
      - `player.dmg.shieldMax` is 1.2× the BASE_SHIP sim's.
      - The tuning object passed in deep-equals its copy taken before.
    - `a tuning change still reaches an upgraded ship`: set `tuning.maxSpeed = 80`, step once, and `playerParams.maxSpeed === 80·1.2`.
    - `the player's ship looks the same in every sector for one ship seed`: sims with seeds 1 and 2 and ship seed 7 have deep-equal `player.plan` and `player.palette`.
- [ ] **Step 2: Run** `node --test tests/shipplan.test.js tests/world.test.js`. Expected: FAIL (`interceptor` design missing; `playerParams` undefined).
- [ ] **Step 3: Implement.** In `world.js`, `makeShip` takes the plan and palette from the caller for the player (enemies keep drawing from `rng`). Keep one `playerParams` object and refresh it in place with `Object.assign` plus the multipliers (no per-step allocation). In `main.js`, `controlsFromInput(input, aim, sim.player, sim.playerParams, dt)`. In `hud.js`, the boost gauge uses `sim.playerParams.boostMax`.
- [ ] **Step 4: Run** the two files → PASS; `npm test` → all pass.
- [ ] **Step 5: Commit** `git commit -am "Sector run: three ships and upgrade multipliers in the sim"`, adding any new files.

### Task 4: Sector flow (waves, gate, no respawn)

**Files:**
- Modify: `src/sim/world.js`, `src/sim/tuning.js`, `src/ui/tuning.js`, `src/main.js` (keep it running: `build` passes `sector: { number: 1 }`; the loadout panel no longer calls `setLoadout` or `rearm`, and the next build arms it)
- Test: create `tests/sector.test.js`; update `tests/simkit.js`, `tests/world.test.js`, `tests/secondaries.test.js`, `tests/modules.test.js`, `tests/cloak.test.js`, `tests/tuning.test.js`, `tests/asteroids.test.js`, `tests/input.test.js` if it names respawn

**Interfaces:**
- Consumes: `planWaves`, `waveCount`, `difficulty` (Task 2).
- Produces:
  - `createSim({ …, sector = null })`, with `sector = { number, hull = null, score = 0, slot = 0 }`. Null means no director: nothing spawns on its own, which test arenas use.
  - The sim exposes:
    - `sim.phase`: `'free' | 'arrive' | 'wave' | 'breather' | 'gate' | 'warped'`;
    - `sim.sector`;
    - `sim.waveIndex` and `sim.waveTotal`;
    - `sim.gate`: `{ pos: Vector3, normal: Vector3, radius: 30 } | null`;
    - `sim.difficulty`;
    - `sim.skipWave()`.
  - Events (add to `EVENT_TYPES`): `waveStart { index, total }`, `waveClear { index, total }`, `gateOpen { pos }`, `warp`. Remove `playerRespawn`.
  - Constants: `ARRIVE_TIME = 3`, `BREATHER = 4`, `GATE_AHEAD = 400`, `GATE_RADIUS = 30`, `GATE_CLEAR = 60`.
  - Removed: `respawnPlayer`, `RESPAWN_DELAY`, `sim.respawnTimer`, `sim.setLoadout`, `sim.rearm`, the sandbox `spawner`, `ROLE_WEIGHTS` (the mix now lives in `run.js`), and `tuning.sandboxEnemies` with its slider, its `TUNING_ZERO_OK` entry and its tests. `respawnPoint` is renamed `startPoint`.
- Behaviour:
  - **Arrive:** `ARRIVE_TIME` seconds of nothing, then wave 0.
  - **Waves:** a wave's groups spawn in order every 1–2 s (sim rng) while `room = MAX_ENEMIES − alive ≥ group.count`. The sector's first group uses `findSpawnAhead` (first contact). Director spawns are tagged `ship.wave = index`.
  - **Wave clear:** the queue is empty and no ship tagged with this wave is alive. Then come a `BREATHER` and the next wave, or after the last wave the gate.
  - **The gate:** placed `GATE_AHEAD` along the player's forward when that point is clear: no rock or hulk within `GATE_RADIUS + GATE_CLEAR`, no body within `radius·STAR_HEAT_RANGE + 100`, and inside `BOUNDARY_RADIUS − 200`. Otherwise try the forward direction yawed and pitched by ±30°, ±60°, ±90°, ±135° and 180°, then the point toward `startPoint`. Its normal points from the gate toward the player.
  - **Warp:** when a live player's step segment crosses the gate's plane within `GATE_RADIUS` of its centre, emit `warp` once and set the phase to `warped`. Nothing more happens in that sim.
  - **Difficulty:** enemy hull and shield × `difficulty.hull`; enemy bolt damage × `difficulty.damage`. With no sector, both are 1.
  - **Carried state:** with `sector.hull` set, `player.dmg.hull = min(sector.hull, hullMax)`. `sector.slot` picks the selected secondary when that slot is armed, else the first.
  - **Death:** `playerDestroyed` as now, with no respawn ever.
  - **Debug:** `skipWave()` destroys this wave's live ships (not by the player) and empties its queue.

- [ ] **Step 1: Write the failing tests** in `tests/sector.test.js` (sector sims use `environment: 'belt'` unless a test says otherwise; `sim.invincible = true` where the player must survive):
  - `a sector arrives quietly, then sends wave 1 of 2`: sector 1, step 2.9 s with no `spawn` events; by 3.5 s `waveStart { index: 0, total: 2 }` and at least one spawn.
  - `at most 8 enemies fly at once; the rest of the wave arrives as room frees`: sector 9 (wave 0 is 14). Each second call `killAllEnemies()` and count. The live count never exceeds 8, and director spawns for wave 0 total `waveSize(9, 0)` before `waveClear`.
  - `a wave clears only when all of it has spawned and died`: after the first spawns, `killAllEnemies()` while the queue still holds groups gives no `waveClear`. Keep killing until it comes; it comes once.
  - `debug spawns do not hold a wave open`: a `spawnEnemy('dart', pos)` from the debug key stays alive, and the wave still clears.
  - `waves run in order with a breather, then the gate opens`: via `skipWave()` you see waveClear 0, 4 s without a spawn, waveStart 1, waveClear 1, then `gateOpen`. `sim.phase === 'gate'`, and the gate is about 400 from the player.
  - `the gate opens clear of rocks, hulks, bodies and the edge` (Review Focus 4):
    - for environments belt, corona and wrecks and seeds 1–4, with the player first turned toward the corona star, then beside a hulk, then at 1300 from the centre facing out;
    - each time the gate keeps clear: rocks and hulks beyond `30 + 60`, bodies beyond `radius·1.6 + 100`, and `pos.length() <= 1400`.
  - `flying through the gate warps once; flying past it does not`: place the player 20 in front of the gate, facing through it at speed. Within 1 s there is exactly one `warp` and `phase === 'warped'`. A second sim flies past 40 to the side and gets none.
  - `a dead ship cannot warp` (Review Focus 3): kill the player just in front of the gate, step 2 s, and there is no `warp`.
  - `death ends the flight: there is no respawn`: kill the player, step 10 s, and `player.alive === false`. `EVENT_TYPES` doesn't include `'playerRespawn'`.
  - `hull carries into the sector, capped at the maximum`: `sector: { number: 2, hull: 37 }` gives hull 37; with hull 500 it is `hullMax`.
  - `the selected secondary carries over by slot`: with a loadout that has 2 secondaries and `sector.slot = 1`, the second is selected.
  - `enemies get tougher with the sector`: a dart spawned in sector 6 has `hullMax = 20·1.6`. An enemy bolt fired in sector 6 carries damage `enemyBoltDamage·1.3`.
  - `a sim without a sector spawns nothing on its own`: step 30 s with no spawn.
- [ ] **Step 2: Run** `node --test tests/sector.test.js`. Expected: FAIL (no phases or events).
- [ ] **Step 3: Implement the director, gate, scaling and carried state in `world.js`.** Delete respawn, `setLoadout`, `rearm`, the spawner and `sandboxEnemies` as listed. Keep the existing first-contact helpers. Use `segmentSphereHit` or a plane-crossing test for the gate (the builder's choice), with scratch vectors.
- [ ] **Step 4: Rework the old tests that relied on what was removed.**
  - `simkit.js` drops `sandboxEnemies` and the `respawn` helper; `arena` passes no sector.
  - Tests about arming at respawn become arming at sector start: a new sim with the loadout.
  - Tests whose behaviour is gone are deleted: respawn timing, `setLoadout` waiting for respawn, "a lock does not survive death and respawn", "respawn keeps the selected slot". The respawn half of "a module key held through death or a pause" goes; the pause half stays.
  - The `the enemy count slider` test is deleted. Tests that set `sandboxEnemies: 0` drop it.
  - The existing liveness test (fights happen and kills are credited) runs in a sector-1 sim.
- [ ] **Step 5: Run** `npm test`. Expected: all pass.
- [ ] **Step 6: Commit** `git commit -am "Sector run: waves, warp gate and no respawn"`, adding `tests/sector.test.js`.

### Task 5: Scoring and drops

**Files:**
- Modify: `src/sim/world.js`
- Test: create `tests/score.test.js`

**Interfaces:**
- Consumes: Task 4's sector sim.
- Produces:
  - `POINTS = { dart: 100, strafer: 150, rammer: 120 }`, `COMBO_WINDOW = 3`, `COMBO_MAX = 8`, `CLEAR_BONUS = 500`, `FLAWLESS_BONUS = 300`.
  - `HULL_PATCH = 0.15`, `CHIP_CREDITS = 25`, `DROP_HULL = 0.10`, `DROP_CHIP = 0.12`, `DROP_LIFE = 20`, `MAGNET = 50`, `MAX_PICKUPS = 12`.
  - Sim state:
    - `sim.score`: starts at `sector.score`, else 0;
    - `sim.combo`: starts at 1;
    - `sim.comboTimer`: seconds left in the window;
    - `sim.cleared` and `sim.flawless`;
    - `sim.chips`: credits from chips this sector;
    - `sim.pickups`: `[{ id, kind: 'hull' | 'credits', pos: Vector3, vel: Vector3, life, alive }]`.
  - Events (add to `EVENT_TYPES`): `kill { role, points, combo, pos }`, `sectorClear { bonus, flawless }` (emitted just before `gateOpen`), `drop { kind, pos }`, `pickup { kind }`.
  - Drops roll on `createRng(seed).fork('drops')`, so they never shift the sim's other random streams.
- Behaviour:
  - **Scoring a kill:** only player kills score.
    - `combo = comboTimer > 0 ? min(8, combo + 1) : 1`, then `comboTimer = 3`.
    - Points are `POINTS[role]·combo`.
    - The timer runs down each step, and at 0 the combo returns to 1.
  - **Flawless:** goes false the first time the player's hull (not shield) drops.
  - **Sector clear:** pays `500·n + (flawless ? 300·n : 0)` into the score and sets `cleared`.
  - **Pickups:**
    - a drop starts with 0.3× the dead ship's velocity, and drag slows it;
    - within `MAGNET` it accelerates toward the player (up to 120/s);
    - it is collected within `player.radius + 4`: a hull patch heals 15% of max (capped), a chip adds 25 to `chips`;
    - it dies at `life <= 0`;
    - with 12 already live, no new drop is made.

- [ ] **Step 1: Write the failing tests** in `tests/score.test.js`, using an arena (`arena()` from simkit) given `sector: { number: 1 }`, or a sector sim with director spawns cleared. Kill darts with the player's bolts or by direct `hurt` through a helper that fires at a parked dart (reuse `dartAhead` and `placeAhead`):
  - `chained kills raise the combo to ×8 and score at the raised multiplier`: nine dart kills 1 s apart give points 100, 200, … 800, 800 and a score equal to their sum.
  - `three seconds without a kill reset the combo`: after a kill, wait 3.1 s, kill again, and the points are 100.
  - `only the player's kills score`: `killAllEnemies()` and a rammer blowing itself up leave the score at 0 and emit no `kill`.
  - `clearing a sector pays 500 × sector, plus 300 × sector when the hull took no damage`: sector 3 cleared by `skipWave()` with `flawless` true gives a +2400 bonus; with the hull hurt once first it is +1500. `sectorClear` comes before `gateOpen`.
  - `shield damage keeps a sector flawless; hull damage does not`.
  - `a new sector starts the combo at ×1 on top of the carried score` (Review Focus 5): with `sector: { number: 2, score: 5000 }`, the first kill makes the score 5100 at combo 1.
  - `kills drop hull patches and credit chips at about 10% and 12%`: over 1000 dart kills (each in a fresh spot, pickups collected or cleared each time), hull patches number 70–130 and chips 90–150.
  - `a drop drifts to a nearby ship and is collected`: a patch 30 away is collected within 2 s and heals 15 on a 100-hull ship at 50; a chip adds 25 to `sim.chips`. A drop 200 away stays put (it only drifts).
  - `drops fade after 20 s, and at most 12 float at once`.
- [ ] **Step 2: Run** `node --test tests/score.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `world.js`: in `destroy` (player kills), in `hurt` (flawless), at the last wave clear, and a `stepPickups(dt)` in `step`.
- [ ] **Step 4: Run** `node --test tests/score.test.js` → PASS; `npm test` → all pass.
- [ ] **Step 5: Commit** `git commit -am "Sector run: scoring, combo, sector bonus and drops"`, adding the test.

### Task 6: Gate, drops and warp on screen; sound

**Files:**
- Create: `src/render/gate.js`, `src/render/pickups.js`
- Modify: `src/render/view.js`, `src/audio/audio.js`
- Test: `tests/render-pure.test.js`, `tests/audio.test.js`

**Interfaces:**
- Consumes: `sim.gate`, `sim.pickups`, events from Tasks 4–5.
- Produces:
  - `createGate() -> { object, show(gate), update(time), dispose() }`: a torus of radius 30 and tube 1.6 in a cyan glow, plus a faint additive disc inside, all `fog: false`. It is hidden until `show`, and its local +Z turns to `gate.normal`.
  - `pickupAlpha(life) -> number`: 1 while `life >= 4`; below that it blinks between 0.25 and 1, at 4 Hz.
  - `createPickups(max) -> { object, sync(pickups, time), dispose() }`: pooled small octahedra, green for hull and gold for credits, glowing, bobbing and spinning, with opacity from `pickupAlpha`.
  - `view.js` creates both. On `gateOpen` it calls `gate.show(sim.gate)`, it syncs pickups every frame, and on `pickup` it calls `effects.sparks`.
  - `audio.waveHorn()`, `audio.gateChime()`, `audio.warp()`, `audio.pickup(kind)`. All of them are silent without an AudioContext and are part of `silent()`'s interface.
- [ ] **Step 1: Write the failing tests:**
  - `pickups blink only in their last 4 seconds`: `pickupAlpha(10) === 1` and `pickupAlpha(4) === 1`; below 4, values stay within [0.25, 1] and both ends are reached over a second of samples.
  - `the gate faces along its normal`: after `createGate().show({ pos: new Vector3(1, 2, 3), normal: new Vector3(1, 0, 0), radius: 30 })`, `object.position` is (1, 2, 3), local +Z rotated by `object.quaternion` is (1, 0, 0), and `object.visible` is true.
  - `audio.test.js`: the silent interface includes `waveHorn`, `gateChime`, `warp` and `pickup` (extend the existing full-interface test).
- [ ] **Step 2: Run** `node --test tests/render-pure.test.js tests/audio.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** both render modules, the view wiring and the four sounds. Sounds:
  - the horn: a low saw swell;
  - the chime: rising sines;
  - the warp: a noise sweep with a falling tone;
  - the pickup: a short bright blip, higher for credits.
- [ ] **Step 4: Run** the two files → PASS; `npm test` → all pass; `npm run build` → under 200 KB.
- [ ] **Step 5: Commit** `git commit -am "Sector run: gate, drops and warp on screen; new sounds"`, adding the new files.

### Task 7: HUD and screens

**Files:**
- Modify: `src/ui/hud.js`, `src/ui/screens.js`, `src/index.template.html`
- Test: `tests/hud.test.js`, create `tests/screens.test.js`

**Interfaces:**
- Consumes: sim fields from Tasks 4–5; `Summary` from Task 2.
- Produces:
  - `runLabel(sim) -> string`: `SECTOR ${n} · ${ENVIRONMENT_NAMES[env].toUpperCase()} · SEED ${seed}`. It replaces `sectorLabel`; update its test.
  - `phaseLabel(sim) -> string`: `'ARRIVING'` for `arrive`, `` `WAVE ${i + 1}/${total}` `` for `wave` and `breather`, `'GATE OPEN'` for `gate`, otherwise `''`.
  - `scoreText(n) -> string`: en-US grouping, e.g. `'12,340'`.
  - `comboText(sim) -> string`: `'×3'`, or `''` at ×1.
  - `gateText(distance) -> string`: `` `GATE ${Math.round(d)}` ``.
  - The HUD draws:
    - score top right, with the combo under it and a bar scaled by `comboTimer / 3`;
    - the phase line where `KILLS n` was;
    - the gate as an on-screen diamond with `gateText`, or an edge arrow (class `arrow-gate`, cyan) off screen;
    - `hud.warpFlash()`, which fades a full-screen cyan-white flash out over 0.8 s.
  - `summaryRows(summary) -> Array<[label, value]>`, in order:
    - `['Score', '12,340']`, with `' · NEW BEST'` when `newBest`;
    - `['Best', …]`;
    - `['Sectors cleared', '2']`;
    - `['Kills', '14']`;
    - `['Credits earned', '+654']`;
    - `['From score', '+434']`, `['From sectors', '+200']`, `['From chips', '+20']`;
    - when assisted, a last row `['Assisted run', 'no best score']`.
  - `createScreens(root, { onStart, onResume, onQuality, onMute, onLoadout, onEndRun, onContinue })`, returning `showTitle(best)`, `showPause()`, `showSummary(summary)`, `show()`, `hide()`, `setQuality`, `setMuted`. On the title a click anywhere calls `onStart`. The pause screen adds End run. The summary has a Continue button, and clicking elsewhere does nothing.
  - Template:
    - the title's sub line shows `Best ${score}`, and the "Checkpoint 1 · flight sandbox" line goes;
    - the action reads `CLICK TO START`;
    - the Loadout button shows only on pause;
    - add `#btn-endrun`, a `#summary` block, `#hangar` (an aside, filled by Task 8) and a `#warp-flash` div, each with its CSS.
- [ ] **Step 1: Write the failing tests** for `runLabel`, `phaseLabel` (every phase), `scoreText(0) === '0'`, `scoreText(1234567) === '1,234,567'`, `comboText`, `gateText(399.6) === 'GATE 400'`, and `summaryRows` (normal, new best and assisted).
- [ ] **Step 2: Run** `node --test tests/hud.test.js tests/screens.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the helpers, the HUD elements, the screens and the template.
- [ ] **Step 4: Run** → PASS; `npm test` → all pass.
- [ ] **Step 5: Commit** `git commit -am "Sector run: HUD score, waves and gate; title, pause and summary screens"`, adding new files.

### Task 8: Hangar and the owned-only loadout

**Files:**
- Create: `src/ui/hangar.js`
- Modify: `src/ui/loadout.js`, `src/index.template.html` (hangar CSS)
- Test: create `tests/hangar.test.js`; update `tests/loadout.test.js`

**Interfaces:**
- Consumes: Task 1 (`priceOf`, `ownedIds`, `armedLoadout`, `SHIPS`, `TRACKS`, `PRICES`, `ITEMS`).
- Produces:
  - `hangarSections(progress) -> Array<{ title, cards }>`. The titles in order are Ships, Upgrades, Primaries, Secondaries, Shields, Modules and Slots. Each card is `{ key, name, blurb, level: number | null, maxLevel: number | null, owned: boolean, chosen: boolean, purchase: Purchase | null, price: number | null, affordable: boolean, action: 'buy' | 'choose' | null, label }`, where `label` is the button text: `Unlock 400`, `Level up 250`, `Upgrade 300`, `Buy 1200`, `Fly this`, `Flying`, `Max` or `Owned`.
  - `createHangar(root, { onBuy(purchase), onChooseShip(id), onLoadout(), onReset(), onLaunch() })`, returning `open(progress)`, `refresh(progress)`, `close()` and `isOpen`.
    - The header shows credits and best.
    - Reset is two-step: `Reset progress`, then `Really reset? Yes / No`.
    - Launch is a big button.
  - `loadout.js`:
    - `editLoadout` keeps only the `pick` act (the `slots` and `level` acts go).
    - `createLoadoutPanel(root, { onClose, tuning })` opens with `open(loadout, progress)`. The draft is `armedLoadout(progress, loadout)`, re-armed after every pick. Cards only appear for owned items, and each shows its level as text. The slot-count and level rows go.
    - The note reads "Items you own. Unlock and level them up in the hangar. Changes apply at launch, or at the next sector once you are flying."
- [ ] **Step 1: Write the failing tests:**
  - `the hangar lists ships, tracks, items and slots with their prices`, using starting progress with 500 credits:
    - Ships: Wayfarer `Flying`, Interceptor `Buy 1200` (not affordable);
    - Upgrades: Hull `Upgrade 150` (affordable);
    - Primaries: Pulse `Level up 120`, Scatter `Unlock 500` (affordable), Rail `Unlock 700` (not affordable);
    - Slots: `Secondary slot 2 · Buy 600` (not affordable).
  - `owned and maxed cards offer no purchase`: a track at 5 shows `Max` with a null purchase; an owned ship that isn't flown shows `Fly this` with action `'choose'`.
  - `loadout.test.js`: the `editLoadout` tests drop the slots and level acts. New test: `the loadout panel's draft never holds more than you own`, checking `armedLoadout(progress, editLoadout(draft, { act: 'pick', group: 'secondary', slot: 0, id: 'lance' }))` with lance not owned and the seeker kept.
- [ ] **Step 2: Run** `node --test tests/hangar.test.js tests/loadout.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `hangar.js` (layout in the loadout panel's style, cards in a grid) and the `loadout.js` changes.
- [ ] **Step 4: Run** → PASS; `npm test` → all pass.
- [ ] **Step 5: Commit** `git commit -am "Sector run: hangar and owned-only loadout"`, adding new files.

### Task 9: The run in `main.js`, saving, debug keys, docs and browser check

**Files:**
- Modify: `src/main.js`, `README.md`, `CHANGELOG.md`, `docs/2026-11-17-space-game-design.md`, `docs/superpowers/specs/2026-11-19-sector-run-design.md` (add "Calls made while building")
- Test: the whole suite; a browser check

**Interfaces:**
- Consumes: everything above.
- Produces (DOM wiring, so there are no unit tests; behaviour is checked in the browser):
  - Boot:
    - `progress = mergeProgress(storage.get('progress', null), randomSeed())`, saved at once so the ship seed sticks;
    - the title still is `createSim({ seed: randomSeed() })` (no sector);
    - `screens.showTitle(progress.best)`.
  - Modes: `title`, `hangar`, `playing`, `paused`, `tuning`, `summary`.
  - Title click → hangar.
  - Launch → `run = createRun(randomSeed())`; `buildSector()`; `play()`.
  - `buildSector(seed = sectorSeed(run.seed, run.sector, run.environment))`: `createSim({ seed, tuning, loadout: armedLoadout(progress, loadout), ship: shipStats(progress), sector: { number: run.sector, hull: run.hull, score: run.score, slot: run.slot } })`, then the view and the aim, and the arrival message `SECTOR n · ENVIRONMENT` (on launch and after every warp).
  - `route` messages and sounds:
    - `waveStart`: "WAVE i/n" and the horn;
    - `sectorClear`: "SECTOR CLEAR · +bonus", with " · FLAWLESS" when flawless;
    - `gateOpen`: "WARP GATE OPEN · FLY THROUGH IT" and the chime;
    - `warp`: `hud.warpFlash()`, `audio.warp()`, `run = advanceRun(run, sim)`, then `buildSector()`;
    - `pickup`: "HULL PATCHED" or "+25 CREDITS", with the blip;
    - `playerDestroyed`: `finishRun()` after 2.5 s.
  - `finishRun()`:
    - `r = endRun(run, sim, progress)`; if r is null, return.
    - Save the progress; show the summary; mode `summary`.
    - Continue → hangar.
    - End run on pause → `finishRun()`.
    - `pagehide` → `finishRun()` while a run is live (Review Focus 2; `endRun`'s null guard makes it bank once).
  - Hangar callbacks:
    - `onBuy`: `buy`, then save and refresh when ok;
    - `onChooseShip`: `chooseShip` and save;
    - `onLoadout`: opens the loadout panel over the hangar;
    - `onReset`: progress becomes `startingProgress(randomSeed())` and the loadout `mergeLoadout(null)`; save both;
    - `onLaunch`.
  - The loadout panel's `onClose` saves the loadout and returns to the hangar or the pause screen.
  - Debug keys:
    - `J` calls `sim.skipWave()`.
    - `N`: `run = advanceRun(run, sim)` (`sim.cleared` stays false, so no clear credit), then `buildSector()`.
    - `Shift+N`: rebuild this sector from `seedFor(nextEnvironment(sim.plan.environment), randomSeed())`.
    - `Shift+C`: `progress.credits += 1000`, then save.
    - `I`, `K`, `J`, `N`, `Shift+N`, `Shift+1/2/3`, `Shift+C` and the seed field set `run.assisted = true`.
    - `DEBUG_KEYS` lists them.
  - The seed field rebuilds this sector from its seed with the same carried state.
- [ ] **Step 1: Wire `main.js`** to the above. Delete what it no longer uses (the old `build`, `setLoadout` and `rearm` calls, the title loadout path).
- [ ] **Step 2: Run** `npm test` → all pass; `npm run build` → under 200 KB.
- [ ] **Step 3: Docs:**
  - README: how a run works, the hangar, and the keys (debug keys updated).
  - CHANGELOG `[Unreleased]`:
    - Added: the sector run, scoring, drops, hangar, summary, three ships, saving, End run, and the new debug keys.
    - Changed: the loadout screen only offers what you own; the title leads to the hangar.
    - Removed: the respawn and the sandbox enemy slider.
  - Design doc: a "Built" note under Core loop, A sector, Scoring and Progression, naming the spec.
  - Spec: "Calls made while building" from the ledger's rulings.
- [ ] **Step 4: Browser check** (fresh background tab; snapshot and restore `starwake:*`):
  - The title shows the best.
  - Hangar: buy with `Shift+C` credits; a purchase persists across a reload.
  - Launch: the arrival message appears, then waves 1–2 arrive. `J` skips; the gate opens with a marker; fly through it (`advance` with the aim pointed at the gate); the warp happens and sector 2 is not a belt.
  - Die (turn off invincible, let the hull drop, or set the hull to 0) → summary with the breakdown → Continue → hangar shows more credits.
  - End run from pause banks.
  - No console errors, and frame cost is near today's.
  - Then restore storage and close the tab.
- [ ] **Step 5: Commit** `git commit -am "Sector run: title, hangar, run and summary flow; docs"`.
