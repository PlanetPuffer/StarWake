# Consumables 4: the decoy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The last consumable. A press of F throws a small beacon out behind you, which drifts on with your speed and slows. For 6 s every enemy that takes a quarry (darts, strafers, rammers, gunboats and frigates) within 800 of it goes for it instead of you, the wing or the freighter, cloaked or not, and fires at it; every enemy homing missile within 250 of it turns for it. Nothing can shoot it down. One at a time: a press while one is out says "DECOY OUT" and spends nothing. 120 in the hangar, 150 in the warp shop.

**Architecture:** The decoy is `sim.decoy`, null or `{ id, alive, left, reach, pull, radius, flight: { position, velocity } }`: shaped like a ship for the ordnance pool's homing (`targetable`, `id`, `flight`), but never in `foesOf`, so no bolt, missile, mine or blast hurts it. Its id comes from the world's ship counter, so no missile's `targetId` can mistake it for a ship. Its numbers (`duration`, `reach`, `pull`) are the item's `base` in `ITEMS`, copied onto it when thrown, so `ai.js` reads the reach from the decoy and imports nothing new.

**The quarry is an override, not a pick.** `wingQuarry(ship)` becomes `sideQuarry(ship, sim)`: a live decoy within its reach of `ship`, for a role in `QUARRY_ROLES`; else the wingman or freighter its pick holds, as today. Everything that reads the quarry (`quarry`, `visible`, `goalOf`, the frigate's missiles and roster seeker, the wingmen's nudge for an enemy on the freighter) reads `sideQuarry`. `ai.quarry`, its 1.5 s re-pick and a distress raid's hold on its freighter run on underneath, untouched, so the override takes hold the step the decoy is out, lets go the step an enemy leaves its reach or the decoy ends, and what was there before comes back exactly.

**The missile pull** is the flares redesign's clean shape: no lure flag. Each step, before the ordnance pool homes, every live enemy missile with a target, within the decoy's `pull`, has its `target` and `targetId` set to the decoy; from then the pool homes it there as on any ship. A missile homing on the decoy that reaches it goes off on it harmlessly (`ordnanceHit` with no target); a rammer that reaches it goes off on it as on you, its blast hurting whatever ship is near, the decoy unhurt. When the decoy ends, `alive` goes false and the pool's `home` drops it (`targetable`), so the missiles still on their way fly on unguided.

**Spec:** `docs/superpowers/specs/2026-11-24-consumables-design.md`, Delivery item 4 and "How each one works: Decoy"; it builds on the allies design's per-enemy quarry (`2026-11-23-allies-design.md`, "Friend and foe in the sim" and its Built notes) and the seeking flares (`2026-11-24-flares-seek-design.md`, "What goes").

## Global Constraints

- Numbers: 6 s, a reach of 800, a pull of 250, price 120 (warp 150). Thrown from your tail at your velocity plus `DECOY_THROW` back, keeping `DECOY_DRAG` of its speed each second; over a surface held `DECOY_LIFT` above the ground.
- Only `QUARRY_ROLES` are fooled. Snipers, minelayers, creatures, bosses and their parts, satellites and ground targets stay on you. Every enemy homing missile within the pull turns for it, a boss's too.
- The decoy outranks you (cloaked or not), the wing and the freighter for an enemy within its reach, whatever the distances.
- A refused use (one already out, or nothing carried) spends nothing; one press is one use.
- Deterministic: the decoy draws no random numbers. With no decoy thrown nothing changes: the wing's pinned paths still match.
- The encounters show (`src/sim/show.js`) builds bare sims with no consumables and stays as it is.
- The list reaches six kinds, so the warp shop now offers a fourth kind one time in two (PR 2's `FULL_LIST`), and drops' kinds are drawn over six.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]`, README (the hangar's list), the spec's "Built: PR 4".

## Review Focus

1. The override: a decoyed enemy flies at, fires at and launches at the decoy, cloaked player or not, inside the reach only, and reverts exactly (the pick and a raid's hold untouched) when it leaves the reach or the decoy ends.
2. The pull: only enemy homing missiles, only within the pull, re-targeted the step they come in range; they never hurt the decoy, go off harmlessly on reaching it, and fly on unguided once it ends. No lure flag or lure path revived.
3. The decoy is never a foe: no shot, missile, mine, blast or flare touches it; a rammer reaching it goes off.
4. One press is one use; "DECOY OUT" refuses and spends nothing; the carry, the warp shop and drops take the sixth kind.
5. Nothing shifts with no decoy: the pinned no-wing paths, the show, the bosses.

### Task 1: The item and its numbers
- `arsenal.js` `ITEMS.decoy` (`base: { duration: 6, reach: 800, pull: 250 }`), before the scanner; `progress.js` `PRICES.consumable.decoy` 120.
- Tests: the list of six in order; the price 120 and the warp price 150; the warp shop's fourth offer now drawn.

### Task 2: The decoy in the sim
- `world.js` `CONSUMABLES.decoy` (refused 'decoy' while one is out; `throwDecoy`), `sim.decoy`, `stepDecoy` (drift, drag, lift, the clock), `pullMissiles` before the pool homes, the decoy in `collideOrdnance` and `detonateRammers`.
- `ai.js` `sideQuarry(ship, sim)` replacing `wingQuarry`, read by `quarry`, `visible` and `goalOf`; `world.js` the frigate's prey; `wing.js` the nudge.
- Tests: enemies within 800 take it and fire at it, while you cloak too; those outside keep their quarry; missiles within 250 turn for it and go off on it harmlessly, those outside don't; a rammer goes off on it; nothing hurts it; after 6 s everything reverts (the quarry, a raid's hold, new missiles on you); one press one use, "DECOY OUT" spends nothing; deterministic.

### Task 3: The HUD, the look and the docs
- `hud.js` the icon, "DECOY OUT", "DECOY · 6 S"; `radarmodel.js` the decoy's blip; `render/decoy.js` the beacon and `view.js` wiring; CHANGELOG, README, the spec's "Built: PR 4".
- Tests: the messages; the icon; the radar blip; the beacon's pulse.
