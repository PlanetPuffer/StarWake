# Ships 2: the new ships, traits and gun numbers — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Six ships with roles: the Tender, Nightjar and Mattock join; every ship gets its traits, signature track, gun
numbers (fire rate, range, damage) and three gun tracks of its own; the hangar shows each ship's stats and specialty on
a ship sheet.

**Architecture:** All ship data lives on `SHIPS` in `src/sim/progress.js`; `shipStats(progress, id)` folds the ship's
base numbers, its tracks and its traits into one flat record, which is the only thing the sim, the dock and the ship
sheet read. Each rule is applied where its system already lives (`guns.js`, `modules.js`, `weapons.js`, `damage.js`,
`flight.js`, `world.js`, `run.js`), reading the record. The sheet is a pure model in `dockmodel.js` drawn by `dock.js`.

**Tech Stack:** plain ES modules, Three.js 0.170, `node --test`, esbuild single-file build.

**Spec:** `docs/superpowers/specs/2026-11-23-ships-design.md` (Delivery item 2). PR 1's notes: PlanetPuffer/StarWake#102.

## Global Constraints

- Sim, gen and progress stay node-testable with no DOM or WebGL; the dock stays UI over pure models (`hangar.js`, `dockmodel.js`).
- No new dependencies, no import cycles (`tests/imports.test.js`).
- **The three existing hulls stay identical for the same seed** (same rng draws in `wayfarerDesign`, `interceptorDesign`, `gunshipDesign`, same `ROLE_RADIUS`); new designs are new functions; `SHIP_IDS` only grows, at the end, in the order `tendership`, `nightjar`, `mattock`.
- Saved progress is repaired field by field by `mergeProgress`; merging twice changes nothing; a PR 1 save gains the gun and signature tracks at level 1.
- The sim stays deterministic (`createRng(seed).fork(label)`); no new rng draws in existing streams.
- PR 2 does not touch `run.js`'s constants or the difficulty curve's bands.
- Gun numbers scale the **primary only**; range stretches a shot's life, never its speed.
- No mastery, perks or mastery panel (PR 3).
- CHANGELOG `[Unreleased]` entry, README update; semver **minor** (recommended in the PR, version files untouched).

## Decisions (the builder's, recorded in the spec when built)

- **Track ids:** `hull`, `engines`, `boost`, `rate` (Fire rate), `range`, `damage`, and one signature track per ship:
  `tractor` (Wayfarer), `afterburner` (Interceptor), `plating` (Gunship), `workshop` (Tender), `baffles` (Nightjar),
  `loaders` (Mattock). `trackIds(shipId)` lists a ship's seven; the exported `TRACK_IDS` goes (its callers move to `trackIds`).
- **Per-level steps** (spec): rate +4%, range +5%, damage +4%, tractor +20% pull reach, afterburner +4% boost top speed,
  plating +6% shield, workshop −5% module cooldowns (multiplicative: 1 − 0.05·(L−1)), baffles +0.5 s cloak,
  loaders −5% secondary recharge (1 − 0.05·(L−1)).
- **Prices:** `PRICES.gunTrack = [200, 400, 700, 1100]`; signature tracks on `PRICES.track`; `PRICES.slot =
  { secondary: [600, 1400, 2200], module: [1000, 1800] }` indexed by the ship's open count − 1;
  `PRICES.ship = { interceptor: 1200, gunship: 1200, tendership: 1800, nightjar: 2200, mattock: 2600 }`.
- **Milestones:** `SHIPS[id].milestone` is a boss role (`carrier`, `dreadnought`, `leviathan`) or null; `buy`/`priceOf`
  refuse with `'milestone'` until `progress.defeated[milestone] > 0`.
- **Slots:** `SHIPS[id].slots = { secondary: [open, most], module: [open, most] }`; `MAX_SECONDARY_SLOTS` 4,
  `MAX_MODULE_SLOTS` 3, `MAX_CONSUMABLE_KINDS` 4 (the loadout's arrays grow to 4 / 3 / 4; a ship with fewer never arms the rest).
- **Trait data** on `SHIPS[id].traits`: `[{ id, name, rule, ...numbers }]`; `traitOf(shipId, traitId)` returns one or null.
  - Patchwork `{ repair: 0.3 }`; Long reach `{ reach: 4 / 3 }` (rail and Lance); Bulkheads `{ hitCap: 0.2 }`;
    Relay `{ cut: 3, run: 1.25 }`; Quartermaster `{ kinds: 4, each: 4 }`; Shade `{ cooldown: 0.5, window: 2, damageMul: 1.5 }`;
    Deep racks `{ charges: 1 }`.
- **`shipStats(progress, id)` returns** (all multipliers 1 unless a trait or track says otherwise):
  `{ id, seed, speed, turn, boost, boostSpeed, hull, shield, fireRate, range, damage, reach: { rail, lance }, magnet,
  modules: { run, cooldown, relay }, cloak: { cooldown, time, shade }, secondaries: { charges, recharge }, hitCap, carry }`
  where `relay` is seconds cut (0 = none), `cloak.time` seconds added, `cloak.shade` `{ window, damageMul }` or null,
  `secondaries.charges` charges added, `hitCap` a share of the maximum hull (1 = no cap). `BASE_SHIP` becomes the stock
  Wayfarer's `shipStats`, frozen.
- **Repair runs longer, heals more:** a longer module run keeps its effect per second, so the repair module's `amount`
  scales with its duration.
- **Shade window:** opens when the cloak ends any way but death; a shot fired while cloaked (the one that breaks it)
  counts. It multiplies the primary's damage and each secondary's `damage` at the moment it is fired.
- **Bulkheads:** a hull hit is capped at `hitCap · hullMax`; an infinite hit (a ground crash) is not a hit and still destroys.
- **Ship sheet values** are "now" as a percentage of the stock Wayfarer (whose base is 1 everywhere).
- Backlog item from PR 1 taken here: the Shop's pane caption moves into `dockmodel.js` (`paneCaption`) with a test.

## Review Focus

1. **A PR 1 save** (fleet with only hull/engines/boost) loads with every new track at 1, slots unchanged, and arms and flies the same as before (gun numbers 1 on the Wayfarer). → Task 1 test "a PR 1 save gains the new tracks at level 1".
2. **A loadout saved with 3 consumable kinds / 3 secondaries / 2 modules** merges into the longer arrays without losing a pick, and a ship with fewer slots never arms an item in a slot it lacks. → Task 1 test "an old loadout keeps its picks in the longer arrays".
3. **A ground crash in the Gunship** still destroys it (Bulkheads caps hits, not crashes). → Task 3 test "an infinite hit is no hit".
4. **Buying a milestone ship** before the boss is down is refused even with the credits, and a veteran with the boss in `defeated` can buy at once. → Task 1 test "a milestone ship waits for its boss".
5. **The Tender's 4th consumable kind** is carried, shown and picked in the dock, and a 3-kind ship never carries a 4th set in an old loadout. → Task 4 test "a 3-kind ship drops a 4th kind".

---

### Task 1: Ship data, tracks, prices and the record

**Files:**
- Modify: `src/sim/progress.js`, `src/sim/loadout.js`
- Test: `tests/progress.test.js`, `tests/loadout.test.js`, new `tests/ships.test.js`

**Interfaces:**
- Produces: `SHIP_IDS` (6), `SHIPS[id] = { name, role, blurb, speed, turn, boost, hull, shield, fireRate, range, damage, slots, signature, traits, milestone }`, `TRACKS` (all 12 track ids, each `{ name, blurb, step, gun? }`), `GUN_TRACKS`, `trackIds(shipId)`, `traitOf(shipId, traitId)`, `PRICES.gunTrack`, `shipStats` as in Decisions, `BASE_SHIP`, `buy` reason `'milestone'`.

- [ ] Write failing tests: the six ships in order; every ship has a role, at least one trait with a rule, a signature track no other ship has; `trackIds` gives seven; dominance over the eleven numbers (speed, turn, boost, hull, shield, fireRate, range, damage, smaller `ROLE_RADIUS` top, secondary cap, module cap) for every pair; a new ship arrives at its open slots (Tender 1+2, Mattock 2+1); slot prices (Tender's 3rd module 1800, Mattock's 3rd/4th secondary 1400/2200); gun-track ladder 200/400/700/1100; "a milestone ship waits for its boss"; "a PR 1 save gains the new tracks at level 1"; slots outside `[open, most]` repair to `open`; `shipStats` of a maxed Wayfarer: fireRate 1.16, range 1.2, damage 1.16, magnet 1.8; the Tender's carry `{ kinds: 4, each: 4 }`; "an old loadout keeps its picks in the longer arrays".
- [ ] Run `node --test tests/progress.test.js tests/loadout.test.js tests/ships.test.js`: FAIL.
- [ ] Implement; `mergeShip(saved, id)` cleans that ship's `trackIds` and its own slot range; `newShip(id)`; `quote` per ship.
- [ ] Run the three files: PASS. Commit.

### Task 2: The gun numbers through `primaryShot`

**Files:** Modify `src/sim/guns.js`, `src/sim/world.js` (the player's `primaryShot` call), `src/ui/loadout.js` (`numbersOf`); Test `tests/guns.test.js`, `tests/loadout.test.js`.

**Interfaces:** `primaryShot(primary, tuning, boost = null, gun = NO_GUN)`; `gun` is any `{ fireRate, range, damage, reach }` (a `shipStats` record); `NO_GUN` is all 1 with no reach.

- [ ] Failing tests: period divides by fireRate; damage multiplies (with overdrive's); life multiplies by range and speed is unchanged, for pulse, scatter and rail; the Interceptor's rail reaches 1400 × 1.15 × 4/3; elites' kit guns unchanged (no gun given); the Loadout tab's primary numbers follow the ship.
- [ ] Implement, run `node --test tests/guns.test.js tests/loadout.test.js`: PASS. Commit.

### Task 3: Traits and signature tracks in the sim

**Files:** Modify `src/sim/modules.js` (`moduleStats`, `createModule(id, level, slot, stats)`, `relayCooldowns`), `src/sim/weapons.js` (`secondaryStats`), `src/sim/damage.js` (`hitCap`), `src/sim/flight.js` (`boostSpeed` stat), `src/sim/wing.js` (`wingShip` gives `boostSpeed: 1`), `src/sim/world.js` (armLoadout, stepModules, breakCloak, primaryBoost, stepSecondaries, magnet), `src/sim/run.js` (Patchwork via `traitOf`). Test `tests/modules.test.js`, `tests/weapons.test.js`, `tests/damage.test.js`, new `tests/traits.test.js` (sim-level), `tests/run.test.js`.

**Interfaces:**
- `moduleStats(id, level, ship)` → catalogue stats with duration × `ship.modules.run` (repair `amount` too), cooldown × `ship.modules.cooldown`, the cloak's cooldown × `ship.cloak.cooldown` and duration + `ship.cloak.time`.
- `relayCooldowns(modules, ended, seconds)` cuts every other module's cooldown by `seconds` (not below 0).
- `secondaryStats(id, level, ship)` → charges + `ship.secondaries.charges`, recharge × `ship.secondaries.recharge`, the Lance's range × `ship.reach.lance`.
- `createDamageable({ ..., hitCap = 1 })`.

- [ ] Failing tests (pure): each function above; "an infinite hit is no hit"; Patchwork's warp repair 30% for the Wayfarer, 20% for the Gunship.
- [ ] Failing tests (sim, `tests/traits.test.js`): Nightjar's cloak cools in half; Shade window: a bolt fired cloaked and one fired within 2 s carry ×1.5, one after does not; Relay: a module's end cuts the cloak's cooldown 3 s; a Tender module runs 25% longer; Bulkheads caps a big hit at 20%; Tractor pulls a drop at 1.2 × MAGNET at level 2; Mattock secondaries hold one more; Afterburner raises boost top speed only.
- [ ] Implement, run the files: PASS. Commit.

### Task 4: Keys, slots and the fourth consumable kind

**Files:** Modify `src/input/input.js` (Digit 1–4), `src/ui/hud.js` if it caps slots, `src/main.js` only if a cap is hard-coded. Test `tests/input.test.js`, `tests/consumables*.test.js`, `tests/hud.test.js`.

- [ ] Failing tests: key 4 selects secondary slot 4 (Shift+4 does not); "a 3-kind ship drops a 4th kind" (`launchCarry`); the Tender launches carrying 4 kinds of up to 4.
- [ ] Implement, run, commit.

### Task 5: The three new designs

**Files:** Modify `src/gen/shipplan.js` (`tendershipDesign`, `nightjarDesign`, `mattockDesign`, `ROLE_RADIUS` tendership [2.8, 3.4], nightjar [2.2, 2.6], mattock [3.6, 4.2], `DESIGNS`); Test `tests/shipplan.test.js`, `tests/hardware.test.js`.

- [ ] Failing tests: the three old hulls' fingerprints unchanged (existing); each new design is lopsided (one-sided fin/antenna parts), its hardpoints match its ship's most slots (Tender 2 sec / 3 mod, Nightjar 2/2, Mattock 4/1), every slot's hardware sits on the hull for 40 seeds (existing sweep over all six), each radius in range.
- [ ] Implement, run, commit.

### Task 6: The Shop's cards

**Files:** Modify `src/ui/hangar.js`, `src/index.template.html` (the strip); Test `tests/hangar.test.js`.

**Interfaces:** `trackEffect(progress, ship, id)` (in `dockmodel.js`, used by hangar cards as `effect`): `"Engines 3 → 4 · Speed 110% → 115% · Turn 110% → 115%"`; for a signature track outside the eight, its own measure (Pickup reach, Boost speed, Module cooldowns, Cloak time, Secondary recharge).

- [ ] Failing tests: a ship's Upgrades are its seven tracks with the gun tracks on `PRICES.gunTrack`; slot cards run from its open count to its most, keyed 1–4 and Q/E/C; a milestone-locked ship card says "Down the carrier first." with its price disabled; "a track card's effect line matches the next level's shipStats".
- [ ] Implement, run, commit.

### Task 7: The ship sheet

**Files:** Modify `src/ui/dockmodel.js` (`shipSheet`, `paneCaption`, `trackEffect`), `src/ui/dock.js` (Shop pane sheet, Loadout band, hover highlight), `src/index.template.html`; Test `tests/dock.test.js`.

**Interfaces:** `shipSheet(progress, id)` → `{ id, name, role, layout, carry, traits: [{ name, rule }], signature, rows }`, each row `{ stat, label, base, now, most, next: { [track]: value }, scale, mean, above, value }`, rows in order Hull, Shield, Speed, Turn, Boost, Fire rate, Range, Damage. `paneCaption(progress, viewed)`.

- [ ] Failing tests: eight rows for every ship, each bar within its scale; "now" equals `shipStats` for the flown ship; a locked ship's "now" is its base; every ship's traits carry rules; the Tender's header says "carries 4 kinds of 4"; `paneCaption`'s three states.
- [ ] Implement the model; draw it in the Shop pane under the preview, and as a compact band above the blueprint (traits as chips with the rule as title and accessible name, bars two rows of four, no outlines); hovering or focusing a track card lights its rows' next-level part.
- [ ] Run, commit.

### Task 8: The harness check

**Files:** Modify `tests/curvekit.js` (`pilot(level, guns = 1)`, `GUNNED = pilot(5, 5)`), `tests/curve.test.js`.

- [ ] Test: sector 12's attrition for `GUNNED` is at least the reference's (a stock Wayfarer in sector 3). Run `node --test tests/curve.test.js`. If it fails, the gun tracks' steps come down in `progress.js`, never the curve.
- [ ] Commit.

### Task 9: Docs and the check

- [ ] CHANGELOG `[Unreleased]`, README ships/hangar lines, spec Delivery item 2 marked built with the builder's calls, backlog section "Ships, part 2" for deferred minors.
- [ ] `npm test` (all pass), `npm run build`, a browser check on port 5188: the ship sheet in the Shop and Loadout, a flight in the Tender, Nightjar and Mattock.
- [ ] Commit.
