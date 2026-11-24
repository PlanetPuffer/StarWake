# Consumables 3: drops Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The fight becomes a source of consumables. Elites and aces drop one 1 time in 3 beside the chip they always drop; a derelict whose drop would be a chip turns it into a consumable 3 times in 8 (a quarter of all derelicts); in a salvage field those odds double and one drifting piece of salvage in six is a consumable; a sector's boss always delivers one straight into the carry. A consumable drop is a pickup like a hull patch or a chip; collected, it joins the carry if there is room, and otherwise goes to the stock when the run banks, dying included. A drop is never wasted.

**Architecture:** Every consumable roll and every kind is drawn from one new stream, `createRng(seed).fork('supply drops')`, so `drops`, `derelict drops` and `salvage` are drawn exactly as now: the derelict's hull roll and the salvage piece's hull-or-chip roll are still made, and the supply stream only then decides whether it becomes a consumable. The kind is even over `CONSUMABLE_IDS`. A consumable pickup is `kind: 'consumable'` with the consumable's id in `item`. Where a consumable goes is one function in the world, `supply(id)`: into the carry when `carryRefusal` (moved into `consumables.js` from the warp shop's check, which now calls it too) finds room for it under `ship.carry`, a new kind at the end with the selection unchanged; else into `sim.stowed` (`{ [id]: count }`). The boss's delivery is `deliver(id)`: `supply` and a `supply` event, called by the director when the stage boss is down, after the clear is paid. The allies design's saved freighter will call `deliver` the same way; nothing is written for it now. The run record folds `sim.stowed` into `run.stowed` across warps and legs, as it folds the chips, and `endRun`'s `bankStock` adds it to the stock.

**Spec:** `docs/superpowers/specs/2026-11-24-consumables-design.md`, Delivery item 3, "Drops", and the call for the owner 9.

## Global Constraints

- Odds: elites and aces (`ship.kit`) 1 in 3, in a salvage field ×`SALVAGE_DROPS` (2 in 3). A derelict's chip becomes a consumable 3 times in 8, ×`SALVAGE_DROPS` in a salvage field (3 in 4, so 1 in 2 of all derelicts). A drifting salvage piece is a consumable 1 time in 6. The boss always. All rolls and kinds from `supply drops`.
- Existing streams untouched: for a seed, every kill's, derelict's and salvage piece's drop happens where and when it did, of the kind it was, except a derelict's chip or a salvage piece turned into a consumable; an elite's consumable is a second pickup beside its chip.
- A consumable pickup fades after `DROP_LIFE` and is pulled in by the magnet like the others; the pool's `MAX_PICKUPS` applies as to any drop.
- Into the carry when its kind is under the cap of each, or a kind slot is free (`ship.carry`, which `main.js` passes as `shipStats(progress)`); otherwise to the stock when the run banks, dying included.
- The boss's is delivered only when the sector boss's death clears the sector (a debug boss clears nothing and delivers nothing), with a message, no pickup.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]`, README (drops), the spec's "Built: PR 3".

## Review Focus

1. No existing stream shifts: `drops`, `derelict drops` and `salvage` draw exactly as before for a seed, and the supply stream is drawn only after them.
2. The odds: 1 in 3 and 2 in 3 for elites and aces; a quarter and a half of derelicts; one salvage piece in six; the kinds even.
3. Never wasted: a full carry (each kind at its cap, or every kind slot taken by others) sends the drop to `stowed`, which survives warps and legs and reaches the stock on banking, dying included; a pickup with room joins the carry where `advanceRun`, `foldLeg` and `endRun` read it.
4. The boss delivers once per cleared sector, in space and on a planet sector's orbit leg, and the freighter's seam is `deliver` with no dead code.
5. The warp shop's refusals are unchanged now that its carry check lives in `consumables.js`.

### Task 1: Room in the carry
- `consumables.js` `carryRefusal(carry, id, caps)` and `addOne(carry, id)`; `warpshop.js` `offerRefusal` and `buyOffer` use them.
- Tests: room under the cap and in a free slot; 'full' and 'slots'; a new kind joins at the end; the warp shop's refusals unchanged.

### Task 2: The drops in the sim
- `world.js` the `supply drops` stream, `ELITE_SUPPLY`, `DERELICT_SUPPLY`, `SALVAGE_SUPPLY`; the `consumable` pickup with its `item`; `supply`, `deliver` and `sim.stowed`; the elite, ace, derelict, salvage and boss rules; the `supply` event.
- Tests: today's drops unchanged for a seed (pinned from main before the change); the odds over many seeds; the kinds even; a full carry sends a pickup to `stowed`, a free slot takes a new kind; the boss's delivery straight into the carry (or `stowed`), once, and none from a debug boss.

### Task 3: The run, the HUD and the look
- `run.js` `stowed` in `createRun`, `advanceRun`, `foldLeg` and `bankStock`; `hud.js` `supplyText`; `main.js` the pickup and supply messages; `pickups.js` the consumable's colour; CHANGELOG, README, the spec's "Built: PR 3".
- Tests: `stowed` survives warps and legs and banks into the stock, dying included; the messages; the pickup's colour.
