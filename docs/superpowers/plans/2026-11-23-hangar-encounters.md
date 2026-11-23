# Encounters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third dock tab, Encounters, with an entry for each of the 22 enemies and breakable structures, locked
as "???" until you've destroyed one, then showing its model, class and traits, the times you've destroyed it, a
description, its weaknesses (derived from the matchup table), where it's found, and a tip.

**Architecture:** Progress gains `defeated: { [id]: count }`, counted by the sim from player kills and structures
brought down, carried across warps with the run and banked by `endRun`. `src/sim/encounters.js` holds the 22
entries' hand-written text and derives everything else (class, traits, weaknesses, where found) from the game's own
tables. The boss's part placement moves out of `world.js` into a shared function so the dock's preview can show a
boss whole. The dock gains the tab; the preview gains `showModel` for anything that isn't the player's ship.

**Tech Stack:** Three.js 0.170, plain ES modules, esbuild single file, `node --test`.

**Spec:** docs/superpowers/specs/2026-11-23-hangar-dock-design.md (PR 3 of 3: "Encounters").

## Global Constraints

- The 22 entries, in four sections: Ships (dart, strafer, rammer, sniper, minelayer, frigate, shielder, gunboat),
  Creatures (leech, jelly, spore, mimic), Ground (generator, flak, hive, tank, pod, mast, silo), Bosses (carrier,
  dreadnought, leviathan; parts turret, hangar, vent, coil, node listed inside their boss's entry).
- A defeat is a player kill (the sim's `kill` event) or a `structureDown`. A boss counts when the boss itself dies.
- `mergeProgress` keeps only known ids with a whole, non-negative count; an older save starts empty.
- Reset progress keeps `defeated`; its prompt says "Encounters are kept."
- A locked tile shows only "???": no name, shape or hint.
- Weaknesses are derived from `matchups.js`, never hand-written: the shield layer when the role has a shield, then
  its class, each kind with its multiplier, green for strong, red for weak.
- The header reads "N / 22 defeated". The Encounters accent is `--boost` violet.
- The sim's boss result must not change (the placement moves; no plan changes).
- CHANGELOG `[Unreleased]` entry in this PR; the release is a **minor** bump (recommend; don't edit versions).

## Review Focus

1. **An older or hand-edited save** (`defeated` missing, an array, unknown ids, `-1`, `2.5`, `"3"`, `NaN`): the
   game loads, and only valid counts survive. Task 1 tests it.
2. **A run left by closing the page mid-sector:** that sector's defeats are banked with its credits. Task 1 tests
   `endRun` with defeats in both the run and the live sim.
3. **Kills the player didn't make** (a rammer that crashes into a rock, an enemy killed by a fuel tank the player
   never touched, boss parts dying with the boss): only player kills count. Task 1 tests a non-player death and a
   boss part.
4. **Everything defeated, or nothing:** the header and the tiles hold up at 0 / 22 and 22 / 22. Task 4 checks both
   in the browser; Task 2 tests that every id has complete facts.
5. **The Encounters tab mid-run:** it opens and reads (it buys nothing), and Resume and Esc behave as on the
   Loadout tab. Task 4 checks it in the browser.

---

### Task 1: The record

**Files:**
- Create: `src/sim/encounters.js` (the ids and sections; the text comes in Task 2)
- Modify: `src/sim/progress.js` (`startingProgress`, `mergeProgress`, new `resetProgress`)
- Modify: `src/sim/world.js` (`sim.defeated`, counted in `destroy` and `structureDown`)
- Modify: `src/sim/run.js` (`run.defeated` carried like `kills`; `endRun` banks into `progress.defeated`)
- Modify: `src/main.js` (Reset uses `resetProgress`), `src/ui/dock.js` (the reset prompt)
- Test: `tests/encounters.test.js`

**Interfaces:**
- Produces: `ENCOUNTER_SECTIONS: [{ title, ids }]` (the four above, in order), `ENCOUNTER_IDS` (all 22, in that
  order), `isEncounter(id) → boolean` (own-property safe).
- Produces: `addDefeats(a, b) → { [id]: count }`, the sum of two records (neither changed).
- Produces: progress `defeated` (`{}` to start); `resetProgress(progress, shipSeed)` = `startingProgress(shipSeed)`
  with `progress.defeated` kept.
- Produces: `sim.defeated` (`{}` per sector), `run.defeated` (carried by `nextSector` / `nextLeg` as `kills` is).

- [ ] **Step 1: Write the failing tests:**
  - `an older save starts with nothing defeated, and bad counts are dropped` (the Review Focus 1 inputs; a valid
    `{ dart: 3, silo: 1 }` survives; `toString`/`__proto__` keys are dropped).
  - `reset keeps the encounters`: `resetProgress({ ...p, credits: 900, defeated: { dart: 2 } }, 5)` has credits 0
    and `defeated` `{ dart: 2 }`.
  - `a player kill and a structure brought down are defeats`: a sim with a dart and a tank; the player's damage
    kills the dart and downs the tank (use the simkit helpers the existing kill tests use); `sim.defeated` is
    `{ dart: 1, tank: 1 }`.
  - `a death the player did not cause is not a defeat`, and `a boss part is not a defeat, its boss is`.
  - `defeats cross the warp and bank with the run`: `nextSector` carries them; `endRun` adds run + sim into
    `progress.defeated` on top of what was there.
- [ ] **Step 2: Run** `node --test tests/encounters.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the interfaces above; `destroy(ship, byPlayer)` counts `ship.role` when `byPlayer` and
  `isEncounter(role)`; `structureDown` counts `s.kind` when `isEncounter(kind)`.
- [ ] **Step 4: Run** the new tests plus `tests/progress.test.js tests/run.test.js tests/world.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** "Encounters: defeats counted, carried and banked; reset keeps them".

### Task 2: The entries

**Files:**
- Modify: `src/sim/encounters.js` (the text, `encounterFacts`)
- Modify: `src/sim/matchups.js` (`layerHits`)
- Modify: `src/sim/run.js` (export what `encounterFacts` reads: `CREATURES`, `PLANET_FROM` if not exported)
- Test: `tests/encounters.test.js`

**Interfaces:**
- Produces: `layerHits(layer) → [{ kind, multiplier, effect }]` over `KINDS`, from the table.
- Produces: `ENTRIES[id] = { name, description, tip }` (hand-written; the description two short sentences: what it is
  and how it fights; the tone of the item blurbs).
- Produces: `encounterFacts(id) → { id, section, name, description, tip, class, traits, weaknesses, found, parts }`:
  `traits` from the class plus `shielded` (shield > 0) and `big`; `weaknesses: [{ layer, hits }]` (shield first
  when shielded); `found: { places: [string], from: number | null }` derived: raiders from `roleMix` (first sector
  they appear, every environment), creatures from `roleMix` (environments that add them, from sector 2) — the spore
  from its jelly and hive; ground targets on planet surfaces from `PLANET_FROM` (the hive where creatures are);
  structures from the site layouts that hold them; bosses from `bossOf` (the first sector each ends);
  `parts: [{ role, name, weaknesses }]` for bosses.

- [ ] **Step 1: Write the failing tests:**
  - `every entry is complete`: all 22 have a name, a description, a tip and at least one weakness layer.
  - `weaknesses are the matchup table's`: for every entry, layer and kind, `multiplier(kind, layer)` equals the
    listed one, and the effect is `effectOf` of it.
  - `a shielded ship lists its shield first`: strafer `['shield', 'light']`; dart `['light']`; generator
    `['shield', 'structure']`.
  - `where they are found`: dart from 1, gunboat from 4, jelly from 2 in nebula and corona; carrier from 1,
    dreadnought from 3, leviathan from 5; tank in outposts and camps, pod in nests.
  - `a boss lists its parts with their own weaknesses`: carrier `['turret', 'hangar']`, dreadnought `['vent']`
    (plus its turrets if it mounts them — read `plan.mounts` kinds), leviathan `['coil', 'node']`.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** "Encounters: the 22 entries, with weaknesses and places from the game's tables".

### Task 3: A boss whole, outside the sim

**Files:**
- Create: `src/gen/bossparts.js`
- Modify: `src/sim/world.js` (`spawnBoss` and `layBody` use it)
- Test: `tests/bossparts.test.js`

**Interfaces:**
- Produces: `bossParts(hostPlan, look, hostRadius) → [{ role, plan, mount }]`: every part's plan and mount in the
  order the sim adds them today — the mounts' parts (one look per mount kind from `createRng(look).fork('parts')`),
  then for a leviathan its coils (`mount: { kind: 'coil', dist }`) and nodes (`mount: { kind: 'node', on: index,
  pos, normal }`). The sim turns `on: index` into the segment it added.
- Produces: `partOffset(part, parts) → [x, y, z]`: where a part sits on its host at rest (a coil `dist` behind the
  head along +z; a node on its coil), for the preview.

- [ ] **Step 1: Write the failing test** `the boss the sim builds is unchanged`: before touching `world.js`, record
  for each boss and seeds 0–4 the sim's parts (`role`, `JSON` of `plan`, mount kind/pos/normal/dist) as
  fingerprints in the test (as `hardware.test.js` pinned today's plans); then assert `bossParts` and the sim match.
- [ ] **Step 2: Run.** Expected: FAIL (no module). **Step 3: Implement** and switch the sim to it.
- [ ] **Step 4: Run** the new test plus `tests/carrier.test.js tests/dreadnought.test.js tests/leviathan.test.js`.
  Expected: PASS.
- [ ] **Step 5: Commit** "Bosses: the part placement shared, so a boss can be shown whole".

### Task 4: The Encounters tab

**Files:**
- Modify: `src/ui/dockmodel.js` (`dockTabs` gains `encounters`), `src/ui/dock.js`, `src/render/preview.js`
  (`showModel`), `src/index.template.html` (violet accent, tiles), `src/main.js` (pass `defeated`), `CHANGELOG.md`
- Test: `tests/dock.test.js`, `tests/preview.test.js`

**Interfaces:**
- Consumes: `ENCOUNTER_SECTIONS`, `encounterFacts` (Tasks 1–2), `bossParts`, `partOffset` (Task 3).
- Produces: `dockTabs({ midRun })` → shop, loadout, encounters ("Encounters", never disabled).
- Produces: `encounterTiles(defeated) → [{ title, tiles: [{ id, locked, label }] }]` and
  `encounterHeader(defeated) → 'N / 22 defeated'`; a locked tile's `label` is `???` and carries no other field.
- Produces: `preview.showModel(object3D, radius)`: shows a built model turning, disposing the last one; the
  ship-plan `show` stays for the player's ship.
- Produces: `encounterModel(id, step) → { object, radius }` in `src/render/preview.js` or a new
  `src/render/encountermodel.js`: a role's design number `step % designs` (the first seed of each distinct
  `plan.design`), a boss with its parts at `partOffset`, a structure from `render/sites.js`'s builders.

- [ ] **Step 1: Write the failing tests:** `the encounters tab never closes`; `a locked tile gives nothing away`
  (for `defeated = {}` every tile is `{ id, locked: true, label: '???' }` — and the rendered text has no name);
  `the header counts what is defeated` (0, a few, all 22; unknown ids don't count); `every entry has a model`
  (`encounterModel(id, 0)` builds for all 22 with a finite radius, and a role with three designs gives three
  different models over steps 0–2).
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement** the tab: violet accent; header; sections of tiles;
  the selected entry's facts (class and traits, times destroyed, description, weaknesses as coloured multipliers,
  where found, tip; for a boss its parts with their weaknesses); the preview pane shows the selected model,
  stepping designs every 4 s.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Check it in the browser** at 1280×800 and 375×812: 0 / 22 (all ???), a few defeated, all 22 (seed
  them in the bench's own storage), mid-run, no console errors.
- [ ] **Step 6: CHANGELOG** `[Unreleased]` / Added. **Step 7: Commit** "Encounters: the dock's third tab".
