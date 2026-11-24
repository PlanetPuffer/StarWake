# Consumables 1: the kit and the keys Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Single-use consumables, carried into a run and spent with one key. Modules move to Q and E; F uses the selected consumable and R switches between the ones you carry. Four to start: the repair kit, shield cell, overcharge cell and scanner pulse. The hangar sells them, the Loadout tab picks which kinds you carry, the HUD shows them, and whatever is left when the run banks goes back to your stock, dying included.

**Architecture:** `consumable` is a fifth kind in `ITEMS` with only a `base` (no levels), and `PRICES.consumable` prices each. Saved progress gains `stock: { [id]: count }`, which `mergeProgress` repairs; the level paths (`mergeProgress`'s items, `quote`'s `level` and `unlock`, `ownedIds`) skip the kind, and a new `consumable` purchase adds one to the stock. The loadout gains `consumables`, one kind (or none) per kind slot. At launch `launchCarry` takes up to the cap of each chosen kind you hold; the run records what it took (`run.took`) and carries the live counts (`run.consumables`, `run.pick`) across warps and legs, as it carries the hull and the selected secondary. The stock is never touched mid-run: `endRun` banks `stock − took + left`, so a crash leaves the stock as it was at launch. In the sim the player holds `consumables` and `pick`; the controls hand over one F press (`use`) and one R press (`next`) per step, and the sim applies or refuses the use. The overcharge feeds the primary's damage multiplier beside overdrive; the scanner sets `sim.scan`, and the HUD marks every free-flying enemy while it runs, hidden ones dashed. Both run on across a descent (`foldLeg`'s carry) and end at a warp.

**Spec:** `docs/superpowers/specs/2026-11-24-consumables-design.md`, Delivery item 1: "The keys", "The starter set" (all but the wing beacon and the decoy), "Carrying them", "The HUD", "The hangar", and the calls for the owner. The keys of `docs/superpowers/specs/2026-11-23-ships-design.md` (the Tender's third module on C; Shift+C stays a debug key).

## Global Constraints

- `MODULE_KEYS` is `['KeyQ', 'KeyE', 'KeyC']`; a ship with two module slots never reads C. F uses, R switches; both are presses handed over once per step (holding F uses one).
- Consumables: repair kit 150 (+40% of the maximum hull, refused at full), shield cell 100 (shield to full, regen delay cleared, works in an ion storm; refused at full), overcharge cell 150 (primary damage ×2 for 8 s through `primaryShot`'s `damageMul`, stacking with overdrive by multiplying; refused while one runs), scanner pulse 120 (every enemy marked for 10 s, hidden ones dashed and still untargetable, boss parts not marked; refused while one runs).
- Usable alive in flight, in any phase and leg. A refused use spends nothing and says why.
- Carry: 3 kinds of at most 3 each (from `shipStats`). A kind slot is held only while its kind has one left; using the last frees it and the selection moves to the next kind.
- Saved stock: whole counts of known consumables, no cap; an old save holds none; merging twice changes nothing. Reset progress clears it.
- The sim stays deterministic: using a consumable is input and draws nothing from any stream.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]` and README (controls, hangar, loadout).

## Review Focus

1. The level paths never take a consumable: `mergeProgress`'s items, `level` and `unlock` purchases, `ownedIds`, `armedLoadout` and the hangar's item cards.
2. The banking: `stock − took + left`, dying included, and never touched mid-run (Shift+C saves progress mid-run).
3. The carry through warps and legs: counts and the selection carried; the overcharge and scan carried across a descent and ended by a warp.
4. One press, one use; a refused use spends nothing; using the last of a kind frees its slot and moves the selection.
5. The keys: every place that names the module keys (HUD, Loadout tab, the shop's slot cards, pause screen, README) follows `MODULE_KEYS`, and no old E/F module key is left.

### Task 1: The catalogue, the stock and the loadout
- `arsenal.js` the four consumables, `CONSUMABLE_IDS`, `LEVELLED_IDS`; `statsFor` takes an item with no levels.
- `progress.js` `PRICES.consumable`, `stock` in `startingProgress` and `mergeProgress`, the `consumable` purchase, `level`/`unlock` refusing a consumable, the carry caps in `shipStats`, `launchCarry`.
- `loadout.js` `consumables` in the loadout, repaired by `mergeLoadout`.
- Tests: the kind and its ids; `mergeProgress` repairs the stock and keeps consumables out of `items`; `level` and `unlock` refuse one, `consumable` buys one; `launchCarry` caps kinds and counts and skips kinds you hold none of; `mergeLoadout` repairs the kinds.

### Task 2: The run
- `run.js` `createRun` takes the carry and records `took`; `advanceRun` and `foldLeg` carry the counts and the selection, `foldLeg` the running overcharge and scan; `sectorOptions` passes them on; `endRun` banks the stock.
- Tests: carried across a warp and a leg; running effects across a descent, not a warp; unused ones return on banking, dying included; the stock is unchanged until then.

### Task 3: The sim and the keys
- `input.js` `MODULE_KEYS`, F and R presses handed over once; `world.js` the player's carry, `use` and `next`, the four effects and their refusals, the overcharge in the primary's boost, `sim.scan`.
- Tests: the module keys; one press is one use; refused uses spend nothing; each effect; the last one frees its slot and moves the selection; the overcharge stacks with overdrive.

### Task 4: HUD, hangar, Loadout tab, docs
- `hud.js` the consumables panel, use messages and refusals, the scan's markers; `view.js` the guns' glow under overcharge; `hangar.js` the Consumables section; `ui/loadout.js` and `dock.js` the Consumables row; `main.js` events, launch, the debug fill (Shift+R); the pause screen's keys; CHANGELOG, README, the spec's "Built: PR 1".
- Tests: panel rows; messages; which enemies the scan marks; the shop section and its cards; the Consumables row between runs and mid-run.
