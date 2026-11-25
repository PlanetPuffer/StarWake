# Allies 4: the distress call Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A freighter you can save. In a sector that is not a planet sector, from sector 2, one time in 4, a wave after the first opens with "DISTRESS CALL · PROTECT THE FREIGHTER": an allied freighter drops out of warp about 350 off your side, and a raid group of two to four arrives with it, drawn only from the roles that take a quarry and held on the freighter. The freighter has no guns and flies a straight line away from the fight at about 25. Kept alive for 40 s, it jumps ("FREIGHTER SAFE"): it pays 50 + 50 × the sector in credits (half a bounty), banked like a bounty even if you die later, drops a hull patch, and gives one consumable straight into your carry (or the stock, with no room). A warp before its jump counts as safe. Lost, it pays nothing. An ion storm slows its shield as it does the wing's.

**Architecture:** The event is planned from the sector seed, `createRng(seed).fork('distress')`, by a pure `planDistress` in a new `src/sim/distress.js` (whether, which wave, which side, the raid's groups, the freighter's look, its consumable), so no other stream shifts and a sector with none planned is exactly today's. The raid's mix is `roleMix` filtered to `QUARRY_ROLES` (exported from `ai.js`) and renormalised, darts when it holds none, built by `run.js`'s `planWave` (exported). The same module holds the freighter's numbers and its pure controls (`freighterControls`: its fixed course, rocks and bodies avoided, full throttle). `world.js` builds it as a ship on your side (`wing: true`, `freighter: true`, role `freighter`) in `sim.freighter`, never in `sim.wing` (so the beacon, the roster's wingmen and the leg carry don't see it), and makes it a foe of the enemies' shots (`foesOf('enemy')`), a candidate in their quarry (`pickQuarry`) and a rammer's mark. The raid's quarry is held on it (`quarryT = Infinity`) until it jumps or dies. A hunting wingman counts an enemy on the freighter at 0.8× its distance. Its jump banks `sim.rescue`, which `run.js` carries as it does `sim.bounty` (`advanceRun`, `foldLeg`, `earnings`), shown in the summary as "From rescues". The consumable arrives through `deliver(id, from)`, whose `supply` event now names its source so `main.js` times each. `shipplan.js` gains a `freighter` design; the view draws it from its spawn event in the ally livery; the HUD gives it a bracket with its hull, an edge arrow at any range, a roster line with its seconds to the jump, and a radar blip.

**Spec:** `docs/superpowers/specs/2026-11-23-allies-design.md`, Delivery item 4, "The Distress call", with its rulings: it stays a space event; its raid only from the roles that take a quarry; it may come with any twist, and an ion storm slows allies' shields too. The consumables design (`2026-11-24-consumables-design.md`), "Drops" and "Built: PR 3", for the delivery seam.

## Global Constraints

- No distress call, no change: for a seed with none planned, a sector's waves, enemies and the sim's own stream are exactly as before. A test pins sectors traced on main before the change.
- The event's every draw comes from `fork('distress')`, made once as the sim is built; no existing stream (`sim`, `waves`, `drops`, `supply drops`, `wing`…) moves for it. Spawning the raid's ships still draws each one's AI state from the sim's stream, as every spawn does.
- Planet sectors never have one; its raid holds only darts, strafers, rammers, gunboats and frigates.
- The freighter is yours: your shots and the wing's pass through it; the enemies' bolts, missiles, mines, blasts and rammers hurt it.
- Its credits never touch the score, and are banked even if you die after its jump.
- The encounters show (`show.js`) builds bare sims with no sector, so it plans no distress call; its test still stages every encounter.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]`, README, the spec's "Built: PR 4". Semver: minor.

## Review Focus

1. Determinism: the event comes only from `fork('distress')`; with none planned the pinned sectors are unchanged; with one planned the waves' plan, the drops and the supply drops are the same as without.
2. The raid: only quarry roles, renormalised, darts with none; part of its wave (the wave does not clear while it flies); its quarry held on the freighter until the freighter jumps or dies, then re-picked as usual.
3. Friend and foe for the freighter on every damage path (bolts, missiles, flak, mines, blasts, rammers, beams, nova, EMP), and nothing of yours or the wing's hurting it.
4. The reward: paid once, at the jump or at a warp before it, banked through `run.js` like a bounty (a warp, a leg, the end of the run, a death after the jump); nothing when it dies; the consumable to the carry or, with no room, the stock.
5. The ion storm slows its shield; the wingmen's nudge toward its attackers; the HUD and the messages.

### Task 1: The pinned sectors
- `tests/distress.test.js` traces sectors for a few seeds through their waves (each wave skipped after a few seconds), pinned on main before any change.

### Task 2: The plan
- `src/sim/distress.js` `planDistress(rng, sector, environment, { planet, waves })`; `ai.js` exports `QUARRY_ROLES`; `run.js` exports `planWave`.
- Tests: none before sector 2 or in a planet sector; the odds over many seeds near 1 in 4; never the first wave; the raid two to four and only quarry roles, renormalised; darts when the mix has none; deterministic per seed.

### Task 3: The freighter in the sim
- `shipplan.js` the `freighter` design and radius; `world.js` `sim.freighter`, spawning it and the raid at the wave's start, its flight, `foesOf`, the quarry candidate and held quarry, rammers, its death and its jump; `wing.js` the 0.8× nudge.
- Tests: it spawns about 350 off your side with its raid in the wave; the raid flies at it; enemy fire hurts it, yours and the wing's pass through; it flies away at about 25; an ion storm halves its regen; the wingmen's nudge.

### Task 4: The reward
- `world.js` the jump (`sim.rescue`, a hull patch, `deliver(kind, 'freighter')`), safe at a warp; `run.js` banks `rescue` in `advanceRun`, `foldLeg` and `earnings`; `mergeSummary` and `screens.js` its line.
- Tests: saved, it banks the reward and delivers the consumable, to the stock with the carry full; lost, it pays nothing; a warp first counts as safe; a death after the jump keeps the credits.

### Task 5: The look and the HUD
- `render` draws it from its spawn (no change if spawn events cover it); the jump's flash; `hud.js` its bracket, edge arrow and roster line; `radarmodel.js` its blip; `main.js` the messages and their timing, and a debug key.
- Tests: the roster line and messages; the radar blip; the design's size and draw.

### Task 6: Docs
- CHANGELOG, README, the spec's "Built: PR 4", the backlog's "Allies, part 4".
