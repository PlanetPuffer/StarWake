# Weapon Matchups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each player weapon deals a damage kind, each enemy and breakable structure has a class, and one table of
multipliers, applied where the player's damage lands, makes weapons better against some targets than others.

**Architecture:** A new `src/sim/matchups.js` holds the kinds, the classes, the table and the lookups the sim, the
UI and later the codex share. The arsenal names each weapon's kind, the role stats and the structures name each
class. `applyDamage` takes a shield and a hull multiplier and splits a hit across the layers; `hurt`,
`hurtStructure` and the blast and beam sweeps take the hit's kind, which shots, missiles, shells and mines carry
from the weapon that made them. Hit events say whether a hit was strong or weak; the view and the sound show it,
and the loadout and hangar say what each weapon is strong and weak against.

**Tech Stack:** Three.js 0.170, plain ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-weapon-matchups-design.md`

## Global Constraints

- Kinds: `energy` (pulse, lance, drone, nova), `kinetic` (scatter, rail), `explosive` (seeker, swarm, flak, mines,
  a fuel tank's or spore pod's blast). The EMP deals no damage and has no kind.
- Classes: `light` (dart, strafer, sniper, minelayer, frigate, shielder, rammer); `armoured` (gunboat, carrier,
  dreadnought, turret, hangar, vent); `creature` (leech, jelly, spore, mimic, hive, leviathan, coil, node, and the
  spore pod structure); `structure` (generator, flak, and the tank, mast and silo structures).
- The table, kind × layer (shield, light, armoured, creature, structure): energy 1.5, 1.25, 1, 1, 1; kinetic 0.75,
  1, 1.25, 1.5, 1; explosive 1, 0.75, 1.5, 1, 1.5.
- A hit that breaks a shield carries its raw remainder into the hull at the hull's multiplier.
- The table multiplies with a ward, a boss's armour and a blast's fall-off; a ward is not a shield layer.
- Untyped damage (crashes, ground, lava, star heat, enemy fire) and any damage to the player take no multiplier.
- A hit is strong above 1, weak below 1, by the entry of the layer it lands on first (the shield's while it has one).
- No weapon's or enemy's numbers change.

## Review Focus

1. **A hit that breaks a shield** carries the raw remainder at the hull's multiplier, not the shield-scaled amount:
   Task 1 tests a kinetic hit on a shield of 10 with 30 to spare.
2. **A fuel tank's blast catching the player** hurts the player exactly as today: Task 2 tests it.
3. **A leviathan segment's relay** passes the kind to the head, which takes it as a creature: Task 2 tests a kinetic
   bolt on a segment.
4. **A warded ship** takes its class entry times the ward, and its hit reads by the class entry: Task 2 tests a
   warded light ship under an energy bolt.
5. **A rock** (an asteroid, not a structure) takes a hit exactly as today, whatever the kind: Task 2 tests it.

---

### Task 1: The table and layered damage

**Files:** Create `src/sim/matchups.js`. Modify `src/sim/damage.js`, `src/sim/arsenal.js` (each weapon's
`damage`), `src/sim/ai.js` (each role's `class`), `src/gen/sites.js` (each breakable structure's `class`). Test:
`tests/matchups.test.js`.

**Interfaces:**
- Produces, in `src/sim/matchups.js`: `KINDS` (`['energy', 'kinetic', 'explosive']`), `CLASSES` (`['light',
  'armoured', 'creature', 'structure']`), `multiplier(kind, layer) → number` (layer `'shield'` or a class; 1 when
  either is null), `effectOf(m) → 'strong' | 'weak' | null`, `kindOf(itemId) → kind | null` (from
  `ITEMS[id].damage`), `classOf(role) → class` (from `ROLE_STATS[role].class`), `structureClass(kind) → class |
  null` (from `STRUCTURES[kind].class`), `matchupLine(kind) → string | null`.
- Produces `applyDamage(d, amount, mult = { shield: 1, hull: 1 })`, same result shape as today.

- [ ] **Step 1: Failing tests:**
  - every weapon (`pulse`, `scatter`, `rail`, `seeker`, `swarm`, `lance`, `flak`, `mines`, `nova`, `drone`) has its
    kind and nothing else does; every role in `ROLE_STATS` has a class from `CLASSES`; `tank`, `mast`, `silo` are
    `structure`, `pod` is `creature`, and the unbreakable ones have none;
  - `multiplier` returns the table above for every pair, and 1 for a null kind or layer;
  - the starter's kinds (`kindOf('pulse')`, `kindOf('seeker')`) are never below 1 against `shield` or the class of
    `generator`, `flak`, `hive`, `carrier`, `dreadnought`, `leviathan`, `turret`, `hangar`, `vent`, `node`;
  - `applyDamage` with `{ shield: 0.75, hull: 1.25 }`: 40 on shield 10, hull 100 takes the shield (10 after 13.33
    raw) and 26.67 × 1.25 = 33.33 off the hull; with no multipliers it matches today's results.
- [ ] **Step 2–4:** FAIL, implement, PASS (`node --test tests/matchups.test.js`).
- [ ] **Step 5:** commit "Weapon matchups: the table".

### Task 2: Every damage path carries its kind

**Files:** Modify `src/sim/world.js`, `src/sim/projectiles.js`, `src/sim/ordnance.js`, `src/sim/guns.js`. Test:
`tests/matchups.test.js`.

**Interfaces:**
- Consumes Task 1's `multiplier`, `effectOf`, `kindOf`, `classOf`, `structureClass`.
- Produces: shots and ordnance carry `damageKind`; `hurt(ship, amount, hitPos, fromDir, byPlayer, kind = null)`;
  the strike and blast sweeps and `hurtStructure(s, amount, kind = null)` pass a kind; `hit` events carry
  `effect: 'strong' | 'weak' | null`.

- [ ] **Step 1: Failing tests** (a surface or space sim, an enemy spawned of a known role with its shield set as
  the case needs, damage read off its `dmg`):
  - a player bolt from each primary deals its kind's entry (rail on a shieldless gunboat ×1.25, pulse on a
    shieldless dart ×1.25, scatter pellets on a leech ×1.5) and its `hit` event's effect says so;
  - a player missile, a flak burst and a mine deal explosive entries; the lance, the drone's bolt and the nova's
    shockwave deal energy entries; a fuel tank's blast deals explosive to an enemy and today's amount to the player;
  - a structure takes its class entry from a bolt, a missile, a lance beam and a blast (an explosive hit on a silo
    ×1.5, on a spore pod ×1);
  - an enemy bolt on the player, a crash and the ground deal today's amounts; a rock takes today's amount;
  - a kinetic bolt on a leviathan segment hurts the head by relay × 1.5; a warded dart under an energy bolt takes
    ×1.25 × the ward and reads strong.
- [ ] **Step 2–4:** FAIL, implement, PASS. The kind comes from the weapon: a primary's shot from its id (guns.js),
  the drone and the nova from their items, missiles, shells and mines from the secondary that launched them, a
  fuel blast `explosive`. Damage to the player and enemy fire pass no kind.
- [ ] **Step 5:** commit "Weapon matchups: every path carries its kind".

### Task 3: Reading it in play

**Files:** Modify `src/render/view.js`, `src/render/effects.js`, `src/audio/audio.js`, `src/main.js`,
`src/ui/loadout.js`, `src/ui/hangar.js`, and the hangar and loadout styles in `src/index.template.html`. Test:
`tests/render-pure.test.js` (or the UI's own test file, as the repo has them).

**Interfaces:** Consumes `hit` events' `effect` and `matchupLine`. Produces `loadoutRows(...)` rows and hangar item
cards with a `matchup` string or null.

- [ ] **Step 1: Failing tests:** `matchupLine('energy')` is `'Strong vs shields, light ships'`,
  `matchupLine('kinetic')` is `'Strong vs armour, creatures · Weak vs shields'`, `matchupLine('explosive')` is
  `'Strong vs armour, structures · Weak vs light ships'`; a loadout row and a hangar card for each weapon carry its
  line, and for the shields (but the nova), the cloak, repair, overdrive and the EMP none.
- [ ] **Step 2–4:** FAIL, implement, PASS. A strong hull hit: a bigger, hotter spark than `hullHit`; a weak one a
  small grey puff; a shield hit keeps its flash. The hit sound pitched up for strong, down for weak.
- [ ] **Step 5:** commit "Weapon matchups: strong and weak hits, and the loadout line".

### Task 4: The report, the bench and the docs

- [ ] A test computes, for every weapon kind and every role, the damage to kill it (shield and hull) today and with
  the table, reports the table through the test's diagnostics, and asserts the starter invariant again from it.
- [ ] By eye at the bench: strong and weak hits read apart; the loadout line shows; no console errors.
- [ ] CHANGELOG `[Unreleased]` "Weapon matchups"; this plan's Built section; any deferred finding in
  `docs/backlog.md`. Commit.

## Built

- Weapons name their kind as `damageKind` (an item-level `damage` beside the level stats' numeric `damage` read as a
  number); shots and ordnance carry the same field, apart from `kind`, which is how a shot is drawn.
- `applyDamage(d, amount, { shield, hull })` splits a hit across the layers; a hit the shield soaks whole leaves the
  hull exactly as it was (a remainder computed as `amount − shieldDamage / m` left float crumbs of ±1e-17, and a
  negative one would have healed).
- The kind is read where the shot is made: a primary's from its item (guns.js), the drone's and the nova's from
  theirs, a secondary's from the secondary that fired, a tank's or pod's blast from `STRUCTURES[kind].blast`. Rocks
  take the raw amount; the player has no class, so `hurt` strips the kind for the player.
- A hit's `effect` is read by the layer it lands on first; a ward is not a layer, so a warded light ship reads strong
  under energy. A structure hit reads by its class, cover by none.
- A structure hit reads too: a bolt's through its own hit event, and a missile's, a blast's or the lance's by a hit
  event only when it reads strong or weak (a plain one stays unmarked as before). `hurtStructure` returns the
  reading; it is the one place the structure's multiplier is looked up.
- The loadout rows do not carry the line: the panel's cards read it from the item (`matchupLine(kindOf(id))`), as
  the hangar's do.
- Flak on a dart no longer kills it in one burst (×0.75): `secondaries.test.js` now checks the burst hurt the dart.
- The report test prints the raw damage to kill every role, today's and each kind's share: the pulse blasters take
  91% on a generator, kinetic 109%, explosive 76%.
- A strong hull hit: a flash twice as big and 24 white-hot sparks (12 orange today); a strong shield hit 20 blue
  sparks; a strong structure hit a flash and a white-hot spray over its dust; any weak hit 3 grey sparks and a grey
  wisp. A strong hit's sound adds a falling sawtooth crack and a highpass snap; a weak one is a short muffled tap
  (a triangle thud for the hull, soft sines for a shield) over lowpassed noise.
