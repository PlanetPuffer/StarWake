# Allies 2: elite allies Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sometimes an elite. Each time allies arrive (today, a beacon wing), the arrival is elite one time in four in sector 1, rising to one in two by sector 6 (`min(0.5, 0.25 + 0.05 × (sector − 1))`). An elite arrival brings half the wingmen, rounded up, never fewer than one: a beacon's two become one elite. An elite carries a kit from the player's own roster, a primary, a secondary, a module and a shield at one random level 1–5, drawn by the enemy elites' picker from a new ally pool (never the cloak or the Wingman drone), and fights it by the mirror of the enemy elites' rules with its current enemy in your place. Its hull is 1.5× a plain wingman's. It wears an elite tell in the ally colour (azure wingtip strobes, a pulsing azure rim), carries its kit's hardware, has a doubled chevron, and the HUD names its kit on its roster line and under its chevron within 400.

**Architecture:** Pure rules stay in pure modules. `wing.js` gains `eliteOdds(sector)`, `eliteCount(count)` and `planWing(rng, kitRng, count, sector, taken, elite)`, the arrival every caller uses (the beacon now, the patrol in PR 3): it rolls elite from the wing's stream, halves the count, and gives each elite a kit from its own `wing kits` stream, so a kit never shifts a plain wingman's draws. `kits.js` `planKit` gains the ally pool (`ALLY_KIT`) for role `wingman`, and `ENEMY_SCALE` becomes `KIT_SCALE` (it scales both sides' kit secondaries) with the penetrator in it, which only allies carry. `world.js` arms an elite wingman through the same `armKit` the enemy elites use, made side-aware where it was enemy-only: `ownerOf` names the wing's shots `'wing'`; the kit's damage scale is the wing's growth for a wingman; a kit's turn-taking gap is shared only by enemy elites; an EMP fired by the wing does what yours does; flares, missile luring and soaking go by side (yours and the wing's against the enemies'). A new `stepWingKits` fires each elite wingman's secondaries and module at its enemy. The run's leg carry holds the kit plan. The view builds an elite wingman with its hardware and azure strobes; the HUD doubles its chevron and names its kit.

**Spec:** `docs/superpowers/specs/2026-11-23-allies-design.md`, Delivery item 2, "Elite allies", and its "Elite allies" design section.

## Global Constraints

- No elite, no change for plain wingmen except the one roll per arrival: a plain wingman flies, fires and scores as in PR 1. Enemy elites fight exactly as before (the elites tests and the pinned no-wing paths prove it).
- The elite roll draws from `fork('wing')`; every kit draw from `fork('wing kits')`. No other stream shifts.
- No friendly fire through any kit path: a wing kit's bolts, slugs, pellets, missiles, flak, mines, lance, EMP and nova hurt only enemies, and nothing it does strips your shield or cancels your locks.
- Never the cloak or the drone in an ally kit.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]`, README (elite allies), the spec's "Built: PR 2". Semver: minor.

## Review Focus

1. Friend and foe through every kit path the enemies' code used to assume was theirs: `ownerOf`, `pulse`, `throwFlares`, luring and soaking, `dropMine`'s limit, `fireLance`'s aim, the nova. A wing elite must never hurt you, and an enemy elite must behave exactly as before.
2. The odds, the halving and the streams: one roll per arrival from the wing's stream, kits only from `wing kits`, the count never below one, and a forced elite (debug, tests) drawing the same as a rolled one.
3. The fire rules: each secondary fires at the wingman's current enemy by the mirror of the enemy rules, never at a hidden enemy or a ground target, and never with no enemy; its module runs as the rules say.
4. The numbers: hull 1.5×; shield at the item's numbers × 0.8; primary at `KIT_DPS` × a plain wingman's damage per second; secondaries through `kitSecondaryStats` with the wing's growth, one charge.
5. Across legs the kit goes with the elite.

### Task 1: The pure rules
- `wing.js` `eliteOdds`, `eliteCount`, `planWing`; `kits.js` `ALLY_KIT`, `planKit(rng, 'wingman')`, `KIT_SCALE` (penetrator 0.8).
- Tests: the odds per sector (0.25 at 1, 0.5 at 6 and past); the halving (2 → 1, 4 → 2, 3 → 2, 1 → 1); a kit always has all four pieces at one level in 1–5, each from its pool, every item reachable; never the cloak or the drone; a kit draws only from its own stream.

### Task 2: An elite in the sim
- `world.js` `beaconWing` through `planWing`; `callWing({ elite })` forces the roll for tests and the debug key; `addWingman` arms the kit (hull 1.5×, shield from the item), plans the ship with its kit's hardware; the kit's primary fires through `kitShot` at `KIT_DPS` × a wingman's dps; `run.js` carries the kit plan.
- Tests: an elite arrival is one elite with a kit; its hull, shield and primary's numbers; its hardware; a forced elite draws as a rolled one; across a descent it keeps its kit.

### Task 3: The fire rules and the sides
- `ownerOf` for the wing; `stepWingKits`: seeker/penetrator/swarm lock or paint its enemy in SEEK_RANGE/SEEK_CONE, the lance charges and fires with its enemy ahead, flak fires ahead within FLAK_RANGE, a mine for one behind, an EMP once its enemy has dwelt in the pulse or an enemy missile is on it; repair at half hull, overdrive with its enemy in reach, flares when an enemy missile closes; a wing EMP does what yours does; flares and luring by side; the nova's burst hurts enemies.
- Tests: each rule fires at its enemy and never with none or at a hidden one; none of it hurts you or strips your shield; an enemy missile is lured by a wing flare; enemy elites unchanged.

### Task 4: The look and the HUD
- `render/ships.js` the strobe colour; `render/actors.js` an elite wingman in azure; `render/ordnance.js` the wing's mines and beam; `hud.js` the doubled chevron, the kit line on the roster and under the chevron within 400; `main.js` a debug key for an elite wing; CHANGELOG, README, the spec's "Built: PR 2".
- Tests: the roster's kit line; the label within 400; the strobe in the ally colour; the wing's mine and beam looks exist.
