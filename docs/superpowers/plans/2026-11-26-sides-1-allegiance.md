# Sides, PR 1: allegiance, standing and refits — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** You fly for a side (the Meridian Compact or the Corvane Hegemony): the save remembers it and a standing per
side, a run earns the side flown standing as it earns the ship mastery, the side's refit changes the ship's numbers,
and your ship and your wingmen wear the side's paint. A save with no side is asked on first launch; the dock switches.

**Architecture:** A new data module `src/sim/sides.js` holds the playable sides, their refits (edits in the perks'
`[path, op, value]` form), the standing ranks and the copy. `progress.js` saves and repairs `side` and `standing`,
and `shipStats` applies the flown side's refit after the perks. `run.js` carries the run's side as it carries its
ship and banks standing at the end. The refit's damage-kind lean is one record field (`kinds`) read where the
player's typed damage lands in `world.js`. Paint: `palettes.js` gets per-side worn palettes behind `wornPalette`.
UI: a side-choice face on the existing screen, a Side section in the Shop, a standing row in the run summary.

**Tech Stack:** ES modules, Three.js 0.170, `node --test`, esbuild.

**Spec:** `docs/superpowers/specs/2026-11-26-sides-design.md`, §1 only.

## Global Constraints

- Playable sides: `'compact'` and `'hegemony'`; `'bloom'` is not playable yet (an NPC side): a saved `'bloom'` is unset.
- An unknown or missing `side` is unset (null), so the game asks; standing points whole and ≥ 0.
- Existing saves keep everything they own.
- Standing at run end: sectors cleared plus bosses downed (`masteryGained`); none for an assisted run. The front-line
  point waits for PR 3.
- Five ranks per side. Thresholds (the builder's call): `STANDING_RANKS = [10, 30, 60, 100, 150]`.
- Refits, applied after the ship record and its perks: Compact +15% shield, −5% hull, energy weapons +10%; Hegemony
  +15% hull, −5% speed, kinetic and explosive weapons +10%.
- A wingman's lights and rim stay `ALLY_COLOR`.
- Deterministic: no new rng draws; palette picks consume the same draws as before.
- Not in this PR: enemy sides, hostility, territory, enemy looks, abilities, gear.

## Rulings (the builder's, stated)

- **No side yet = no refit and the independents' paint** (today's three worn palettes, kept as `none`). Only a save
  before its first choice, and tests and the harness, fly unaligned.
- **Reset keeps the side and standing**, as it keeps mastery: neither is bought.
- **The distress freighter** wears your side's ally paint, as it wore the ally paint before.
- **The weapons lean** multiplies the player's own typed damage (its shots, missiles, blasts, beams, Nova, drone) on
  ships, structures and derelict satellites. The wing's fire is not the flown ship's and gets none.
- **The run's side is fixed at launch** (`run.side`), like `run.ship`; standing goes to it.

## Review Focus

- A pre-sides save mid-summary (`lastRun` set): Continue must ask for a side before the hangar opens (Task 6 test on
  the gate in `main.js` is manual; `needsSide(progress)` is unit-tested).
- A saved `side: 'bloom'`, `'rogue'`, `7` or `null`: unset, standing kept (Task 1).
- A run banked by pagehide from a run launched before a side existed (`run.side` null): no standing, no crash (Task 2).
- An assisted run: no standing line in the summary (Task 2).
- Harness: both sides' stock, maxed and gunned pilots hold every band (Task 3).

---

### Task 1: Sides data, save and repair

**Files:**
- Create: `src/sim/sides.js`
- Modify: `src/sim/progress.js` (startingProgress, resetProgress, mergeProgress, new `chooseSide`, `standingOf`)
- Test: `tests/sides.test.js`

**Interfaces — Produces:**
- `sides.js`: `SIDE_IDS = ['compact', 'hegemony']`; `SIDES[id] = { name, short, blurb, fights, refitLine, refit: [[path, op, value]...] }`;
  `STANDING_RANKS = [10, 30, 60, 100, 150]`; `standingRank(points) → 0..5`.
- `progress.js`: `progress.side` (`'compact' | 'hegemony' | null`), `progress.standing` (`{ [side]: { points } }`,
  only sides with points > 0); `chooseSide(progress, id) → progress` (unknown or same → the one passed in);
  `standingOf(progress, side) → points` (0 for none).

- [ ] Tests: a fresh progress has `side: null, standing: {}`; `mergeProgress` keeps a known side, unsets `'bloom'`,
  `'rogue'`, `7`, missing; standing floors 12.7 → 12, drops −3, NaN, unknown sides and 0; a pre-sides save keeps its
  credits, fleet, items, mastery; `resetProgress` keeps side and standing; `chooseSide` sets, ignores `'bloom'`;
  `standingRank` at 0, 9, 10, 149, 150, 999 → 0, 0, 1, 4, 5, 5.
- [ ] Run `node --test tests/sides.test.js` → fails; implement; passes; commit.

### Task 2: Standing at run end

**Files:** Modify `src/sim/run.js` (createRun's `side`, endRun, summary line, mergeSummary), `src/ui/screens.js`
(`summaryRows`). Test: `tests/sides.test.js`, `tests/screens.test.js` if summary rows are tested there.

**Interfaces:** `createRun(seed, consumables, ship, side = null)`; `run.side`; `endRun` adds `masteryGained` to
`progress.standing[run.side]` and the summary gets `standing: { side, gained, points, rank, reached } | null`;
`summaryRows` adds `['Standing · Meridian Compact', '+3 · rank 1 reached' | '+3 · 13 points']` after mastery.

- [ ] Tests: a run for the Hegemony clearing 2 sectors and a boss banks 3 standing (and its ship 3 mastery); an assisted
  run banks none and has no line; a run with `side: null` banks none; reaching 10 says reached; mergeSummary repairs
  the line (unknown side → null).
- [ ] Fail, implement, pass, commit. `main.js` launch passes `progress.side`.

### Task 3: Refits in shipStats and the weapons lean

**Files:** Modify `src/sim/progress.js` (`shipStats`: `side`, `kinds`, refit edits after perks), `src/sim/world.js`
(`hurt`, `hurtStructure`, `hurtRock`: the player's typed damage × `sim.ship.kinds[kind]`), `tests/curvekit.js`
(`pilot(level, guns, side)`), `tests/curve.test.js` (bands per side). Test: `tests/sides.test.js`, a world test.

**Interfaces:** `shipStats(...).side` (the progress's, or null); `.kinds = { energy, kinetic, explosive }` (1 each,
then the refit's).

- [ ] Tests: Compact Wayfarer shield ×1.15, hull ×0.95, kinds.energy 1.1; Hegemony hull ×1.15, speed ×0.95, kinetic
  and explosive 1.1; refit stacks on a perk (Ballast hull 1.1 × 1.15); unaligned neutral. In the sim: a Compact
  player's pulse bolt does 1.1× the unaligned one's damage to the same dart; a Hegemony one does 1×.
- [ ] Harness: for each side, the stock, maxed and gunned pilots against the fixed (unaligned) reference hold the
  bands of `curve.test.js`. If a band breaks, tune the refit numbers, keeping the shape; record any change.
- [ ] Fail, implement, pass, commit.

### Task 4: Per-side paint

**Files:** Modify `src/gen/palettes.js` (`WORN = { compact, hegemony, none }`, `wornPalette(rng, side, ally)`; drop
`player` and `ally` from `PALETTES`/`FINISH`; `RIMMED_FINISHES` still includes `'worn'`), `src/gen/playerlook.js`
(`wornPalette(rng, ship.side)`), `src/sim/world.js` (wingmen and freighter: `wornPalette(look, sim.ship.side, true)`),
tests using `pickPalette(rng, 'player')`.

- Compact: ivory bodies, azure trim. Hegemony: graphite bodies, bronze trim, amber glow clear of the amber type colour.

- [ ] Tests: each side's paint is worn, three palettes, distinct from the other side's; ally glow and rim are
  `ALLY_COLOR`; a Compact sim's player and wingman wear Compact bodies; `RIMMED_FINISHES` unchanged.
- [ ] Fail, implement, pass, commit.

### Task 5: Side choice and the dock

**Files:** Modify `src/ui/screens.js` (`sideCards()`, a `sides` face with a card per side: swatches, name, blurb,
how they fight, the refit, standing and rank; `onChooseSide`), `src/index.template.html` (markup and CSS),
`src/ui/hangar.js` (a `Side` section first in the Shop: a card per side, `action: 'side'`, label `Flying for` /
`Fly for`, blurb with rank and points), `src/ui/dock.js` (`act: 'side'` → `onChooseSide`), `src/main.js`
(`openHangar` asks first when `progress.side` is null; `onChooseSide` saves, refreshes, redraws the backdrop),
reset confirm copy. Tests: `tests/screens.test.js`, `tests/hangar.test.js`, `tests/dockdom.test.js`.

- [ ] Tests: `sideCards(progress)` lists both sides with name, fights, refit line, standing text (`Rank 0 · 0
  standing`, next at 10); the Shop's first section is Side with the chosen side `Flying for`; clicking the other
  calls `onChooseSide('hegemony')`.
- [ ] Fail, implement, pass, commit. Browser check on port 5191.

### Task 6: Docs, changelog, review, PR

- [ ] CHANGELOG under `## [Unreleased]`; "Built: PR 1" in the spec with the rulings above; full suite; fresh opus
  review; fixes; backlog section; PR; rebase; merge.
