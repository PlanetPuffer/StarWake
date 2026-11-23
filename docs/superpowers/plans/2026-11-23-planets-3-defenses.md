# Planets PR 3: Ground Defenses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Five new ground defenses (missile battery, beam tower, mine mortar, point defense, radar dish) that stand
on every planet like the flak gun, each with a tell and an answer from the player's roster.

**Architecture:** Each defense is a `ROLE_STATS` entry with class `structure`, a design in `src/gen/shipplan.js`, an
AI behaviour in `src/sim/ai.js` that returns an `act`, and a world handler in `src/sim/world.js` (`ACTS`) that reuses
what the frigate, minelayer and sniper already do. Sites stand them as optional guards by sector; the objective's
mix gains the battery and the beam tower. The view adds each one's tell (glows in `LOOKS`, the beam tower's aim
line in `lines.js`, the dish's turn). The Encounters tab lists them in the Ground section.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-planets-design.md`, section "PR 3: Ground defenses".

## Global Constraints

- Role ids: `battery`, `beamtower`, `mortar`, `pointdef`, `radar` (the radar is a *dish*; the breakable `mast` structure keeps its name and job).
- Each is `class: 'structure'`, `big: true`, grounded via `sim.spawnGround`, not counted toward MAX_ENEMIES.
- Numbers (intent, tunable with a ledgered ruling): battery salvo of 3 frigate missiles every ~6 s within ~600; beam tower aims ~1.5 s with lag then a heavy beam ~0.6 s; mortar mines hang 30–120 above its site, at most ~6 of its own alive; point defense kills player missiles and mines within ~250 and never fires at the player; radar: surface waves' gap × 0.6 and ground guns' spread halved while any radar stands, several don't stack, HUD line `RADAR ACTIVE`.
- Unlocks as site guards: battery from sector 3, radar 4, mortar 5, beam tower 6, point defense 7. Required-target mix gains battery and beam tower from the same sectors.
- Flak's guard rule stays (sector < 4: 0, < 9: 1, else 2); new guards add to it.
- Determinism: all draws from the sim's rng or the site's rng; no new dependencies; no import cycles.
- CHANGELOG `[Unreleased]` entry and README's planet paragraph in this PR.

## Review Focus

1. **A defense that can't be answered:** flares must decoy battery missiles exactly as frigate missiles (Task 2 test "battery missiles take a flare").
2. **The beam through a rock:** a beam tower behind a prop, formation or ground must not hurt the player (Task 3 test "the beam stops at the ground and at props").
3. **Point defense hitting the player or enemy ordnance:** it only ever removes `owner: 'player'` missiles and mines (Task 3 test "point defense leaves the player and enemy ordnance alone").
4. **Radar stacking or outliving its dishes:** two dishes give the same gap as one; the gap returns once all are down (Task 4 test).
5. **A crowded pad:** new guards must fit the ring past the targets without displacing required targets; a site that has no room goes without (Task 5 test "guards never displace targets").

---

### Task 1: The five roles: stats, designs, points and Encounters entries

**Files:**
- Modify: `src/sim/ai.js` (ROLE_STATS), `src/gen/shipplan.js` (ROLE_RADIUS, five designs, DESIGNS), `src/sim/world.js` (POINTS), `src/sim/encounters.js` (Ground ids), `src/sim/encounterfacts.js` (ENTRIES, GROUND_PLACES)
- Test: `tests/ground.test.js`, `tests/encounters.test.js`, `tests/matchups.test.js` (the structure lists)

**Interfaces:**
- Produces: `ROLE_STATS.{battery,beamtower,mortar,pointdef,radar}`; `POINTS` for each; designs whose `plan.guns` are the battery's 3 rails, the beam tower's 1 emitter, the point defense's 1 barrel, the mortar's 1 tube (radar: none); `plan.foot`.

- [ ] **Step 1: Write the failing tests.** In `tests/ground.test.js`, extend `GROUND` to the eight ground roles and change the guns assertion to `assert.equal(plan.guns.length, GUNS[role])` with `GUNS = { generator: 0, flak: plan-dependent (>0), hive: 0, battery: 3, beamtower: 1, mortar: 1, pointdef: 1, radar: 0 }` (flak keeps `> 0`). In `tests/encounters.test.js`, assert the Ground section is `['generator', 'flak', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'hive', 'tank', 'pod', 'mast', 'silo']` and every new id has a name, description and tip, class `structure`, and a "where found" naming its guard sector.
- [ ] **Step 2: Run** `node --test tests/ground.test.js tests/encounters.test.js` — Expected: FAIL (unknown roles).
- [ ] **Step 3: Implement.** Stats: battery hull 130, mortar 120, beamtower 150, pointdef 90, radar 100; shields 0; `fireInterval: Infinity` (they act through `act`). Radii: battery [4.5, 5.5], beamtower [5, 6] (tall), mortar [4, 5], pointdef [3.5, 4.2], radar [5, 6]. POINTS: battery 275, beamtower 300, mortar 250, pointdef 200, radar 300. Designs follow `flakDesign`'s kit (plinth, ring base, eye, `sink`): battery a tilted box of 3 rails (`material: 'accent'` rail glows, the tell); beam tower a mast with a lens at its top (the emitter is its gun); mortar a squat drum with a wide upright tube; point defense a small turret with one long thin barrel; radar a mast with a dish (`ring` + `disc`) on a yoke. Encounters words, plain and short, with the tell and the answer as the tip.
- [ ] **Step 4: Run** the full suite `bash $S/t.sh` — Expected: PASS.
- [ ] **Step 5: Commit** `Ground defenses: the five roles, their looks and entries`.

### Task 2: Missile battery and mine mortar

**Files:**
- Modify: `src/sim/ai.js` (behaviours, createAiState), `src/sim/world.js` (ACTS: `salvo`, `lob`), `src/sim/ordnance.js` (a `source` field, default -1)
- Test: `tests/defenses.test.js` (new)

**Interfaces:**
- Consumes: `launchEnemyMissiles(ship)` (its count is `ship.plan.guns.length`: 3 for a battery); `ENEMY_MISSILE`, `ENEMY_MINE`, `MINE_DRAG`.
- Produces: `act: 'salvo'` (battery), `act: 'lob'` (mortar); battery `ai.timer` (the view's rail glow reads `1 - ai.timer / SALVO_TELL`); ordnance slot `source` (the id of the ship that made it).

- [ ] **Step 1: Write the failing tests** in `tests/defenses.test.js` (a quiet surface `field()` as in ground.test.js):
  - `a battery fires a salvo of three homing missiles at a player within 600, and none beyond` — count `missile` events with `count === 3` over 8 s at 400 away; 0 at 800.
  - `battery missiles take a flare` — a flare dropped by the player in their path lures each (`o.lured` true within 2 s).
  - `a battery holds fire at a cloaked player`.
  - `a mortar's mines hang 30 to 120 over its site, at most six of its own` — after 30 s near it, every `owner: 'enemy'` mine with `source === mortar.id` is within 60 of it in x/z and 30–120 above the ground there once its velocity < 1; count ≤ 6.
  - `a destroyed mortar lobs no more`.
- [ ] **Step 2: Run** `node --test tests/defenses.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.** Battery: timer from `rng.range(2, 4)`; ticks only while the player is visible and within BATTERY_RANGE = 600; at 0 returns `act: 'salvo'` and resets to `rng.range(5.5, 6.5)`. Mortar: every MORTAR_GAP = 3 s while the player is within MORTAR_REACH = 700 and the mortar has fewer than MORTAR_MINES = 6 live mines with its `source`, `act: 'lob'`. `lob` picks a hang point (x/z within 50 of the mortar, height `rng.range(30, 120)` over the ground there) and spawns an enemy mine at the tube's mouth with `vel = (hang − mouth) × (−ln MINE_DRAG)`, so the drag brings it to rest there; `arm` = 1.5 s; emits `mineDrop` (the puff). Mortar mines do not count toward ENEMY_MINES' oldest-goes rule (that rule filters `source === -1`).
- [ ] **Step 4: Run** `bash $S/t.sh` — Expected: PASS.
- [ ] **Step 5: Commit** `Ground defenses: the missile battery and the mine mortar`.

### Task 3: Beam tower and point defense

**Files:**
- Modify: `src/sim/ai.js`, `src/sim/world.js` (ACTS: `focus`, `lance`; per-step trace for an aiming tower; `intercept`)
- Test: `tests/defenses.test.js`

**Interfaces:**
- Consumes: `hitsTerrain(from, to, out)` (already stops at ground, props, site structures, hulks and bodies); `segmentSphereHit`; `hurt`.
- Produces: beam tower `ai.mode` `'idle' | 'aim' | 'fire'`, `ai.aim`, `ai.reach`, `ai.charge` (0–1, for the view's line); event `{ type: 'intercept', from, to }`.

- [ ] **Step 1: Write the failing tests:**
  - `a beam tower aims for 1.5 s, then burns a player still on its line once` — player held still 400 off: one `hurt` (hull/shield drop) of TOWER_DAMAGE within 2.4 s, none in the first 1.4 s.
  - `moving across its aim during the burn dodges it` — the aim locks when the burn starts; a player moved 40 sideways at that moment takes nothing.
  - `the beam stops at the ground and at props` — tower at one side of a ridge/prop sphere placed on the line (insert a test sphere via `sim.obstacles` as existing sniper tests do; reuse their helper): no damage, `ai.reach` < distance.
  - `point defense shoots down player missiles and mines within 250, one every 0.35 s` — spawn 3 player missiles 200 off: all gone within 1.2 s, three `intercept` events.
  - `point defense leaves the player and enemy ordnance alone` — enemy missiles and a player 100 off survive 5 s; player hull unchanged.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Beam tower: idle with `timer` (`rng.range(1, 3)`, then 4–5 s between shots) until the visible player is within TOWER_RANGE = 650; `aim` for TOWER_AIM = 1.5 s, its aim lerping after the player at TOWER_TRACK = 3 /s (the lag); then `fire` for TOWER_BURN = 0.6 s with the aim fixed, the world tracing `ai.reach` each step and hurting a player on the line once per burn for TOWER_DAMAGE = 34 × difficulty. Point defense: every PD_GAP = 0.35 s, the nearest active `owner: 'player'` `missile` or `mine` within PD_RANGE = 250 whose line from the barrel is clear (`hitsTerrain` false) is killed (`ordnance.kill`), emitting `intercept`. It has no `fire` and never targets the player. A stun pauses both (INTERRUPTS: a tower's aim is lost).
- [ ] **Step 4: Run** `bash $S/t.sh` — Expected: PASS.
- [ ] **Step 5: Commit** `Ground defenses: the beam tower and point defense`.

### Task 4: Radar dish

**Files:**
- Modify: `src/sim/world.js` (`sim.radar`, directSurface, fireEnemy for ground guns), `src/ui/hud.js` (a `RADAR ACTIVE` line), `tests/hud.test.js`
- Test: `tests/defenses.test.js`

**Interfaces:**
- Produces: `sim.radar` (boolean, refreshed each step: any alive `radar`); `radarText(sim)` in hud.js → `'RADAR ACTIVE'` or `''`.

- [ ] **Step 1: Write the failing tests:**
  - `while a dish stands, surface groups come 0.6 times as often apart; two dishes the same; none once they fall` — read `sim.spawnTimer` right after a group spawns, over 20 groups each case: means within 5% of 0.6 × the no-radar mean, equal for one and two dishes.
  - `a radar halves a ground gun's spread` — flak shots' angle from the lead line, mean over 200 shots, with and without a dish.
  - `radarText` returns `RADAR ACTIVE` only while `sim.radar`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** `RADAR_GAP = 0.6`, `RADAR_SPREAD = 0.5`; `directSurface` multiplies `rng.range(...SURFACE_GAP)` by RADAR_GAP while `sim.radar`; `fireEnemy` multiplies `tuning.enemySpread` by RADAR_SPREAD for a grounded shooter while `sim.radar`. The HUD shows the line under the phase while set.
- [ ] **Step 4: Run** `bash $S/t.sh` — Expected: PASS.
- [ ] **Step 5: Commit** `Ground defenses: the radar dish`.

### Task 5: Where they stand, their tells, and the docs

**Files:**
- Modify: `src/gen/sites.js` (guards), `src/sim/world.js` (groundRoles mix, placeGround spawns `site.guards`), `src/render/view.js` (LOOKS), `src/render/lines.js` (tower line, intercept), `src/sim/encounterfacts.js` (GROUND_PLACES), `CHANGELOG.md`, `README.md`
- Test: `tests/sites.test.js`, `tests/objective.test.js`, `tests/render-pure.test.js` if a pure helper is added

**Interfaces:**
- Produces: `site.guards: [{ role, x, z }]` replacing `site.flak` (flak becomes one guard role); `GUARD_FROM = { flak: 4, battery: 3, radar: 4, mortar: 5, beamtower: 6, pointdef: 7 }`.

- [ ] **Step 1: Write the failing tests:**
  - `sites stand guards only from their sectors` — over seeds 1–20: sector 2 none; sector 3 only batteries; sector 7 may hold any; every guard's role's GUARD_FROM ≤ sector.
  - `guards never displace targets` — targets are unchanged by the sector (same seed, sector 2 vs 9).
  - `the objective's mix gains the battery from sector 3 and the beam tower from sector 6` — `groundRoles` over seeds.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** `site.flak` → `site.guards`, with flak keeping its count rule and each other unlocked role adding one guard at most (draw which from the site's rng, at most 3 guards a site). The required mix adds `battery` (sector ≥ 3) and `beamtower` (sector ≥ 6) to the kinds dealt in turn. View: battery rails glow over the last 1 s before a salvo; mortar flashes on `lob`; beam tower's aim line (dim, brightening with `ai.charge`) and a beam while firing, as the dreadnought's; point defense `intercept` drawn as a short bright line for 0.1 s; radar mesh turns about its up at 0.8 rad/s. Encounters' GROUND_PLACES name the guard sectors. CHANGELOG entry under `[Unreleased]`; README paragraph.
- [ ] **Step 4: Run** `bash $S/t.sh`, rebuild the bench, and check in tab-3 with debug L on sector ≥ 7 that each defense stands, fights and shows its tell — Expected: PASS and visible.
- [ ] **Step 5: Commit** `Ground defenses: where they stand and their tells`.
