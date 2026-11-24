# Encounters 2: the show's sim Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In node only, with nothing on screen: a staged show of any encounter variant, a tiny sim of its own in which the encounter fights a stand-in (the player's ship and draft loadout) with its real behaviour, and neither side can die except where dying is the act. PR 3 draws it.

**Architecture:** Four seams in the sim, each off by default so every existing call behaves as today: `createSim({ bare: { rocks } })` (a field with none of its sector's surroundings), `sim.placeStructure(kind, x, z, yaw)`, an optional `look` on `spawnGroup` and `spawnBoss`, and a hull `floor` on `createDamageable` (and on a structure's `hp`). Two pure modules on top: `src/sim/show.js` (`stageShow({ id, variant, phase, ship, loadout, tuning })` → `{ sim, step(dt), ended }`) stages each section the way the sim already brings it in, and `src/sim/showpilot.js` (`showControls(show)`) flies the stand-in from the sim's state alone, drawing no random numbers.

**Spec:** `docs/superpowers/specs/2026-11-24-encounters-show-design.md`, "The show" (the pieces, the stand-in, Health, Staging, the sim's new seams, Bosses: phases, Lifecycle, Isolation) and Delivery item 2; calls 3–7, 10, 11, 18–20.

## Global Constraints

- **No existing draw moves.** A look omitted from `spawnGroup` or `spawnBoss` is drawn exactly where it is today (`spawnGroup` after its `limit` check; `spawnBoss` inside `spawnEnemy`, after `findBossSpot`).
- **The floor is a share of the hull, default 0.** `applyDamage` never takes the hull under `floor × hullMax` and never reports the ship destroyed while it holds; a guard's tear (`tearHull`) goes through the same floor. A structure's `floor` holds its `hp` the same way.
- **Floors** *(spec)*: the stand-in and every ship staged as the encounter 0.25; a boss's parts 0.25; a boss's hull the next band's `at` + 0.02 (phase 3: 0.05), staged at the top of its band. Mast and silo 0.25. Launched ships (fighters, spores), tanks, pods and derelicts are not floored.
- **Staging** by section, at the variant's look: a group by `spawnGroup` (darts three, fins six, spores a brood of `BROOD`, the shield drone with a dart pack, the rest alone); an elite's lead kitted by `planKit(createRng(hashSeed('encounter show', id, key)).fork('kit'), id)`; a satellite by `spawnEnemy`; a derelict as one bare rock of its design; a ground role by `spawnGround(role, 0, 0, look, { objective: false })` on a bare surface; a tank or pod row of three, a mast or silo alone, by `placeStructure`; a boss by `spawnBoss(undefined, role, look)`, then its phase.
- **The seed:** `hashSeed('encounter show', id, variant.key, phase)`. The pilot draws nothing; the same staging gives the same states.
- **Lifecycle constants** in `show.js`: `OPENING` 3 s, `SHOW_LOOP` 40 s, `SHOW_GAP` 2 s, `FLOOR` 0.25. `ended` is true at `SHOW_LOOP`, or `SHOW_GAP` after every staged thing is gone.
- **Isolation:** `stageShow` takes ship, loadout and tuning by value, never progress or the run; its sim is its own.
- **No CHANGELOG entry** (nothing on screen yet). Semver: minor, recommended in the PR, no version file edited.

## Review Focus

1. **The defaults:** with no `bare`, no look, no floor and no `placeStructure`, every sim draws and behaves exactly as before (the full suite unchanged; the draw order in `spawnGroup` and `spawnBoss`).
2. **The floor** holds on every damage path: `applyDamage`, the guard's tear, ground crashes (`hurt(…, Infinity)`), the leech's drain and blasts; and no path that should kill (a rammer's blast, a spore's pop, a lure's burn) is stopped by it. The `destroy(` ledger in the spec's "Built: PR 2".
3. **Staging fidelity:** each section staged as the sim brings it in, the design exact (the variant's look), elites kitted as the director kits `group[0]`, a boss's phase entered through the sim's own phase change.
4. **The tests' strength:** every id at every variant stages and acts within 20 s by its own kind of act; nothing staged dies but by its act; a boss stays in its phase for 30 s; the isolation test would catch shared module state.
5. **The pilot:** no random draws, no cloak, controls from the sim's state alone; nothing per enemy.

### Task 1: The sim's seams
- [ ] Tests first (`tests/showsim.test.js`): the floor in `damage.js` (a hit never takes the hull under it and never destroys; default 0 unchanged); a floored ship survives a crash into the ground and a guard's tear; `spawnGroup` and `spawnBoss` build the given look and, without one, draw as before (same states as a sim built before the change would: the same looks for the same seed); `bare` in space (only the given rocks, no hulks or bodies, a derelict rock by its design) and on a surface (no props, hazards or landmark, the centre level); `placeStructure` (a structure on a site with its pad, a row joining one site, a floored mast holding).
- [ ] `damage.js` floor; `world.js` `bare`, `placeStructure`, the looks, the structure floor, the guard's tear through the floor, the boss's phase seam.

### Task 2: The show and its pilot
- [ ] Tests first (`tests/show.test.js`): every id in `ENCOUNTER_IDS`, at every variant (elites met), stages; every one acts within 20 s; nothing staged dies but by its act, a boss never in any phase; same staging, same states; the isolation test; a boss stays in its staged phase 30 s; `ended` at `SHOW_LOOP` and `SHOW_GAP` after an act that ends it; the pilot draws nothing and never cloaks.
- [ ] `src/sim/show.js`, `src/sim/showpilot.js`.

### Task 3: Ledger and hand-off
- [ ] The spec's "Built: PR 2": the `destroy(` ledger and any new rulings.
- [ ] Full suite twice (before the review and after its fixes); deferred minors in `docs/backlog.md` under "Encounters, part 2".
