# Ships 3: mastery and perks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each ship's mastery shows as ranks with two perks each; the player chooses perks in the hangar, the perks
change how the ship flies, the ship sheet's "now" folds them in, and the run summary says what mastery a run earned.

**Architecture:** Perks are data on `SHIPS` (`perks: [[a, b], [a, b], [a, b]]`), each a name, a rule and its effects
as `[path, op, value]` edits of the `shipStats` record, split into `gain` and `cost`. `shipStats` applies the chosen
perks of an owned ship after its tracks and traits, so every system that already reads the ship record (flight,
damage, modules, weapons, guns, the world, the sheet) sees them; the perk rules that need a new hook read new fields
of that record, neutral by default. Mastery stays `{ [ship]: { points, perks } }` in progress, repaired by
`mergeMastery`.

**Tech Stack:** plain ES modules, three.js 0.170, `node --test`, esbuild single-file build.

**Spec:** `docs/superpowers/specs/2026-11-23-ships-design.md` ("Mastery and perks", "The hangar", "The ship sheet",
"Migration" item 4, Delivery item 3).

## Global Constraints

- The sim, gen and progress logic stay node-testable with no DOM or WebGL; the dock stays UI over pure models
  (`hangar.js`, `dockmodel.js`).
- No new dependencies and no import cycles (`tests/imports.test.js`).
- Saved progress is repaired field by field by `mergeProgress`, and running it twice changes nothing.
- Mastery: known ids only, `points` as `cleanAmount`, `perks` one entry per rank reached ('a' or 'b', else 'a').
- Ranks at 10, 30 and 60 mastery. A newly reached rank fits its first perk until you choose. Swapping is free,
  between runs, in the hangar. Every perk carries a cost, and a test checks each has one.
- Assisted runs earn no mastery (already so since PR 1). The run summary shows the mastery gained and any rank reached.
- Reset keeps mastery and perk choices; its prompt says "Encounters and mastery are kept."
- Deterministic sim: no new rng draws.
- CHANGELOG `[Unreleased]` entry and README update. Semver: minor.

## The perk table, as data

Each effect is `[path, op, value]` on the `shipStats` record; `op` is `mul`, `add` or `set`. Constants named here
live in `world.js` (`NEAR_SHOT = 200`, `FAR_SHOT = 600`).

| Ship | Rank | a | b |
|---|---|---|---|
| Wayfarer | 1 | **Ballast** gain hull ×1.1; cost speed ×0.95 | **Trim** gain speed ×1.05, turn ×1.05; cost hull ×0.9 |
| | 2 | **Scrapper** gain drops.patch ×(0.25/0.15); cost drops.chip ×0.6 | **Prospector** gain drops.chip ×1.6; cost drops.patch ×(0.10/0.15) |
| | 3 | **Second wind** gain secondWind set 0.2; cost shield ×0.9 | **Field kit** gain warpRepair set 0.45; cost boostRefill ×0.9 |
| Interceptor | 1 | **Needle** gain rail.pierce +1; cost rail.rate ×0.9 | **Hair trigger** gain lance.charge ×(1/1.2); cost lance.damage ×0.85 |
| | 2 | **Slipstream** gain slipstream set 0.2; cost hull ×0.95 | **Dogfighter** gain turn ×1.08; cost speed ×0.95 |
| | 3 | **Marksman** gain falloff.far ×1.2; cost falloff.near ×0.8 | **Knife fighter** gain falloff.near ×1.2; cost falloff.far ×0.8 |
| Gunship | 1 | **Ablative** gain shield ×1.15; cost shieldDelay +1 | **Quick seals** gain shieldDelay +(−1); cost shield ×0.9 |
| | 2 | **Broadside** gain fireRate ×1.1; cost boost ×0.85 | **Ram plate** gain ram.taken ×0.5, ram.dealt set 1; cost turn ×0.95 |
| | 3 | **Fortress** gain brace.cruising ×0.9; cost brace.boosting ×1.1 | **Momentum** gain brace.boosting ×0.9; cost brace.cruising ×1.1 |
| Tender | 1 | **Long shift** gain modules.run ×1.25; cost modules.cooldown ×1.1 | **Turnaround** gain modules.cooldown ×0.85; cost modules.run ×0.8 |
| | 2 | **Deep weld** gain modules.repair ×1.4; cost modules.drone.damage ×0.8 | **Twin wing** gain modules.drone.rate ×1.3; cost modules.repair ×0.8 |
| | 3 | **Spare parts** gain modules.spare set true; cost secondaries.charges +(−1) | **Steady supply** gain modules.steady ×1.2; cost hull ×0.9 |
| Nightjar | 1 | **Deep shade** gain cloak.time +1; cost cloak.cooldown ×1.2 | **Flicker** gain cloak.cooldown ×0.75; cost cloak.time +(−1) |
| | 2 | **Ambusher** gain cloak.shade.window set 4; cost damage ×0.95 | **Vanish** gain cloak.vanish set true; cost cloak.time +(−0.5) |
| | 3 | **Low signature** gain lockSlow ×1.25; cost hull ×0.9 | **Night run** gain cloak.boost ×1.2; cost shield ×0.9 |
| Mattock | 1 | **Heavy loads** gain secondaries.damage ×1.1; cost secondaries.recharge ×1.1 | **Fast loaders** gain secondaries.recharge ×0.85; cost secondaries.damage ×0.9 |
| | 2 | **Thick skin** gain hull ×1.15; cost boost ×0.9 | **Sprint motors** gain boost ×1.2; cost hull ×0.9 |
| | 3 | **Barrage** gain secondaries.blast ×1.2; cost secondaries.damage ×0.9 | **Hard lock** gain secondaries.lock ×0.75; cost secondaries.blast ×0.9 |

**The builder's readings** (ledgered in the spec when it is marked built):
- *Scrapper/Prospector* scale the world's `HULL_PATCH` (15%) and `CHIP_CREDITS` (25) to the spec's 25%/15 and 40/10%;
  a chip pays a whole number of credits (rounded).
- *Second wind* fires the first time in a sector the hull falls to 20% or below with the ship alive; a planet
  sector's legs share the one use (carried across legs).
- *Field kit* replaces Patchwork's 30% with 45%. The warp repair moves from `run.js` (`WARP_REPAIR`, `traitOf`) into
  `shipStats.warpRepair`, read by `advanceRun` from the sim's ship record (this closes the "Patchwork read" backlog
  entry). Its refill cost is the boost's refill rate alone, not its capacity.
- *Hair trigger* "20% faster" divides the charge time by 1.2.
- *Slipstream* refunds 20% of the boost's capacity on a player kill made while boosting.
- *Marksman/Knife fighter* scale every hit the player deals to a ship (`hurt` with `by === 'player'`: bolts, the
  drone's, ordnance, blasts) by the distance from the player to that ship: beyond 600 by `far`, inside 200 by `near`.
- *Ram plate*: "collisions" are crashes (`crash` into rock or a boss's hull, a body's contact, the ground's knocks) and a
  rammer's blast; they hurt you by `ram.taken`. A crash into a boss's hull also hurts the boss by `ram.dealt` × the
  crash's damage (0 for every other ship), since small enemies never touch you.
- *Fortress/Momentum* scale all damage the player takes in `hurt` and `drain` by `brace.boosting` while boosting, else
  `brace.cruising`, before the shield.
- *Spare parts*: the first module whose cooldown starts in a sector (a run's end, or a flares throw) has it set to 0;
  shared across a planet sector's legs. Its cost leaves every secondary at least 1 charge.
- *Steady supply* multiplies the shield's regen rate while any module is running.
- *Vanish*: as a cloak starts, every enemy missile homing on you loses its target and flies straight.
- *Low signature* slows an enemy kit's lock and paint on you (its `lockT` builds, and `paintT` drains, at ÷1.25), so
  the HUD's lock warning still reads its share right.
- *Night run* multiplies the boost's top speed while cloaked.
- *Barrage/Hard lock*: "blasts" are the secondaries with a `blast` (flak, mines); "lock-ons" are the seeker's and
  penetrator's `lockTime` and the swarm's `paintInterval`.
- Perks apply only to an owned ship (a locked ship's sheet stays its base); a perk can be chosen on any rank reached.

## Review Focus

1. A PR 1/2 save with `mastery: { gunship: { points: 35 } }` (no `perks`) loads with ranks 1–2 on 'a' and 35 points.
   → Task 1 test `mergeMastery fills perks for the ranks a PR 1 save reached`.
2. A banked run that crosses a rank threshold adds an 'a' for it and keeps an earlier 'b'. → Task 2 test.
3. A perk effect path that names no field of `shipStats` (a typo) silently does nothing. → Task 1 test
   `every perk effect names a field of the ship record`.
4. A perk pushing a sheet bar past the fleet scale (Thick skin on a maxed Mattock). → Task 5 test
   `every bar stays within its scale with any perks chosen`.
5. Spare parts' −1 charge on a 1-charge Lance leaves it unusable. → Task 3 test `secondaries keep at least one charge`.

---

### Task 1: Mastery data, ranks, perk choice, and perks in `shipStats`

**Files:**
- Modify: `src/sim/progress.js`
- Test: `tests/mastery.test.js` (new)

**Interfaces:**
- Produces: `RANKS = [10, 30, 60]`; `rankOf(points) -> 0..3`; `SHIPS[id].perks` (3 × `[a, b]`, each
  `{ id, name, rule, gain: Effect[], cost: Effect[] }`); `perksOf(progress, id) -> ('a'|'b')[]`;
  `choosePerk(progress, ship, rank /* 1..3 */, choice /* 'a'|'b' */) -> progress` (unchanged when the rank is unreached,
  the ship or choice unknown, or already chosen); `masteryEntry(points, perks) -> { points, perks }` (normalised);
  new `shipStats` fields: `warpRepair` (0.2, Patchwork 0.3), `boostRefill` 1, `drops {patch 1, chip 1}`, `secondWind`
  0, `rail {pierce 0, rate 1}`, `lance {charge 1, damage 1}`, `slipstream` 0, `falloff {near 1, far 1}`,
  `shieldDelay` 0, `ram {taken 1, dealt 0}`, `brace {cruising 1, boosting 1}`, `modules.{repair 1, drone {damage 1,
  rate 1}, spare false, steady 1}`, `cloak.{vanish false, boost 1}`, `lockSlow` 1, `secondaries.{damage 1, blast 1,
  lock 1}`.

- [ ] **Step 1: Write failing tests** in `tests/mastery.test.js`:
  - `rankOf`: 0→0, 9→0, 10→1, 29→1, 30→2, 60→3, 999→3.
  - `every ship has three ranks of two perks, each with a rule, a gain and a cost` (non-empty arrays; ids unique
    across the fleet).
  - `every perk effect names a field of the ship record`: each path resolves in `BASE_SHIP` to a number or boolean of
    the op's kind.
  - `mergeMastery fills perks for the ranks a PR 1 save reached`: `mergeProgress({ fleet: { wayfarer: {}, gunship: {} },
    mastery: { gunship: { points: 35 } } })` → `mastery.gunship` deep-equals `{ points: 35, perks: ['a', 'a'] }`.
  - garbage repaired: `perks: ['b', 'x', 'b', 'b']` at 30 points → `['b', 'a']`; unknown ship dropped; merging twice
    changes nothing.
  - `choosePerk` swaps rank 2 to 'b' at 30 points, refuses rank 3, a bad choice, an unknown ship; never mutates input.
  - `shipStats folds in the chosen perks`: Wayfarer at 10 points → hull 1.1, speed 0.95; with rank 1 'b' → speed and
    turn 1.05, hull 0.9; Nightjar Ambusher at 30 points 'a','a' → `cloak.shade.window` 4, `damage` 0.95; perks of an
    unowned ship (mastery kept over a reset) do not apply.
  - `resetProgress keeps points and perks`.
- [ ] **Step 2:** `node --test tests/mastery.test.js` → fails (exports missing).
- [ ] **Step 3:** Implement in `progress.js`: the perk data per the table; `mergeMastery` through `masteryEntry`;
  `choosePerk`; `shipStats` builds its record (with the new neutral fields and `warpRepair` from Patchwork), then
  applies `gain` and `cost` of each chosen perk of an owned ship by path. Export `WARP_REPAIR = 0.2` from here.
- [ ] **Step 4:** `node --test tests/mastery.test.js tests/progress.test.js tests/traits.test.js tests/ships.test.js` → pass.
- [ ] **Step 5:** Commit `Mastery: ranks, the perk table, choosing perks, and perks in shipStats`.

### Task 2: Mastery in the bank and the run summary

**Files:**
- Modify: `src/sim/run.js` (`addMastery`, `endRun`, `mergeSummary`, `advanceRun` warp repair), `src/ui/screens.js`
  (`summaryRows`)
- Test: `tests/run.test.js`, `tests/screens.test.js`, `tests/traits.test.js` (Patchwork test gives its fake sim a `ship`)

**Interfaces:**
- Consumes: `masteryEntry`, `rankOf`, `SHIPS` (Task 1).
- Produces: `summary.mastery = { ship, gained, points, rank, reached }` (`reached` true when the rank rose) or null;
  `mergeSummary` repairs it (null when absent or not a record; `ship` must be a known id).

- [ ] **Step 1: Failing tests:** a run banking 2 points on a Wayfarer at 9 with no perks → `{ points: 11, perks: ['a'] }`
  and summary `{ ship: 'wayfarer', gained: 2, points: 11, rank: 1, reached: true }`; at 29 with perks `['b']` banking 3
  → perks `['b', 'a']`; assisted → gained 0, no `perks` change; `summaryRows` gives `['Mastery · Wayfarer', '+2 · rank 1
  reached']` and `['Mastery · Wayfarer', '+2 · 13 points']` when no rank rose; no row when gained is 0;
  `mergeSummary` round-trips it and drops a garbage one; `advanceRun` mends by `sim.ship.warpRepair`.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Implement; `advanceRun` reads `sim.ship.warpRepair`; `createSim` exposes `ship` on the sim record
  (`sim.ship`); `WARP_REPAIR` and the `traitOf` import leave `run.js`.
- [ ] **Step 4:** `node --test tests/run.test.js tests/screens.test.js tests/traits.test.js` → pass.
- [ ] **Step 5:** Commit `Mastery in the bank and the run summary; the warp repair from the ship record`.

### Task 3: Perk rules in the item numbers (modules, secondaries, primary, flight)

**Files:**
- Modify: `src/sim/modules.js` (`moduleStats`), `src/sim/weapons.js` (`secondaryStats`, `stepSecondary` `slow`),
  `src/sim/guns.js` (`primaryShot`), `src/sim/flight.js` (`SHIP_FLIGHT` gains `boostRefill`), `src/sim/wing.js`
  (`wingShip` gains `boostRefill: 1`)
- Test: `tests/perks.test.js` (new)

**Interfaces:**
- Produces: `stepSecondary(s, { held, target, candidates, slow = 1 }, dt)`: lock `lockT += dt / slow`, paint
  `paintT -= dt / slow`.

- [ ] **Step 1: Failing tests** (`perks.test.js`, a `perked(id, points, perks)` helper building `shipStats`):
  repair amount ×1.4 (Deep weld) and drone damage ×0.8; Twin wing drone `fireRate` ×1.3, repair ×0.8; Long shift with
  Relay → duration ×1.5625, cooldown ×1.1; Mattock Heavy loads seeker damage ×1.1, recharge ×1.1; Barrage flak blast
  ×1.2, damage ×0.9; Hard lock seeker lockTime ×0.75, swarm paintInterval ×0.75, mines blast ×0.9; Hair trigger Lance
  chargeTime ÷1.2 and damage ×0.85; `secondaries keep at least one charge` (Spare parts, Lance level 1 → 1); Needle rail
  `shot.pierce` stock+1 and period ÷0.9, pulse unchanged; `slow` 1.25 takes 1.25× as long to lock;
  `scaledParams` with Field kit's `boostRefill` 0.9 → refill ×0.9, `boostMax` unchanged.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Implement each in its file.
- [ ] **Step 4:** `node --test tests/perks.test.js tests/traits.test.js tests/weapons.test.js tests/modules.test.js tests/guns.test.js tests/flight.test.js` → pass.
- [ ] **Step 5:** Commit `Perks in the item numbers`.

### Task 4: Perk rules in the world

**Files:**
- Modify: `src/sim/world.js`, `src/sim/run.js` (`foldLeg` carries `perkUses`)
- Test: `tests/perks.test.js`

**Interfaces:**
- Produces: `player.perkUses = { secondWind: bool, spare: bool }`, carried in `run.carry.perkUses` across a planet
  sector's legs; `NEAR_SHOT = 200`, `FAR_SHOT = 600` exported from `world.js`.

- [ ] **Step 1: Failing sim tests** (built as `traits.test.js`'s `flying`):
  - Scrapper patch mends 25% of the hull; Prospector chip pays 40.
  - Second wind: a hit to 20% refills the shield once; a second time in the sector, no; Wayfarer without it, no.
  - Slipstream: a kill while boosting adds 20% of `boostMax`; not boosting, nothing.
  - Marksman: a 10-damage bolt hit 700 away deals 12, 100 away 8; Knife fighter the reverse; 400 away, 10.
  - Ablative: arm → `dmg.regenDelay` = shield's + 1; Quick seals − 1 (not below 0).
  - Ram plate: a rock crash at the same speed hurts half; Fortress: a hit while cruising ×0.9, boosting ×1.1.
  - Spare parts: the first module run's end leaves cooldown 0, the second its full cooldown; `foldLeg` carries it.
  - Steady supply: regen ×1.2 while a module runs, ×1 after.
  - Vanish: an enemy missile on you loses its target as the cloak starts; without Vanish it keeps it.
  - Low signature: an elite seeker's lock on you takes 1.25× as long.
  - Night run: `playerParams.boostSpeed` ×1.2 while cloaked only.
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Implement in `world.js` where each system lives (`collectPickup`, `afterPlayerDamage`, `destroy`,
  `hurt`/`drain`, `crash`, the rammer blast, `armLoadout`, `ranOut`/flares start, `stepModules`, the cloak's start,
  the kit lock step, `refreshPlayerParams`); `foldLeg` carries `perkUses`, read back at arm.
- [ ] **Step 4:** `node --test tests/perks.test.js tests/traits.test.js tests/cloak.test.js tests/world.test.js tests/run.test.js` → pass.
- [ ] **Step 5:** Commit `Perks in the sim`.

### Task 5: The mastery panel, perk toggles, the sheet with perks, Reset's copy

**Files:**
- Modify: `src/ui/dockmodel.js` (`masteryPanel`, the fleet scale), `src/ui/dock.js` (draw the panel under the pane
  sheet and in the narrow band; `act: 'perk'`; `onChoosePerk`), `src/main.js` (`onChoosePerk`), `src/index.template.html`
  (panel styles), Reset copy
- Test: `tests/dock.test.js`, `tests/dockdom.test.js`

**Interfaces:**
- Produces: `masteryPanel(progress, id) -> { points, rank, next /* threshold or null */, fill /* 0..1 toward next */,
  text /* "Rank 1 · 14 / 30" or "Rank 3 · 72 · mastered" */, ranks: [{ rank, at, reached, perks: [{ choice, name,
  rule, chosen }] }] }`; dock option `onChoosePerk(ship, rank, choice)`.

- [ ] **Step 1: Failing tests:** `masteryPanel` at 0, 14, 30 and 72 points (fill, text, reached flags, chosen 'a' by
  default); the sheet's `now` equals `shipStats` with perks; `every bar stays within its scale with any perks chosen`
  (each ship, all 8 combinations at 60 points, tracks maxed); dockdom: the Shop pane draws three ranks of two toggles
  with `aria-pressed`, unreached disabled with "At 30 mastery", clicking 'b' calls `onChoosePerk('wayfarer', 1, 'b')`;
  the reset prompt reads "Encounters and mastery are kept."
- [ ] **Step 2:** Run → fail.
- [ ] **Step 3:** Implement; the fleet scale takes each ship's best "most" over its perk combinations.
- [ ] **Step 4:** `node --test tests/dock.test.js tests/dockdom.test.js tests/hangar.test.js` → pass.
- [ ] **Step 5:** Commit `The mastery panel: ranks, perk toggles, and the sheet with perks`.

### Task 6: Docs, full suite, browser check

- [ ] CHANGELOG `[Unreleased]`, README (mastery and perks), spec Delivery item 3 marked built with the builder's
  readings, backlog: drop the Patchwork entry.
- [ ] `npm test` → all pass; `npm run build` passes.
- [ ] Browser check on port 5188 (`PORT=5188 node serve.mjs` from the worktree): a save with mastery, the panel, choose
  a perk, fly with it; no console errors.
- [ ] Commit `Ships 3: docs`.
