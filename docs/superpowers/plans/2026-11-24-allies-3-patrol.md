# Allies 3: the Allied patrol Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A sixth route twist, the **Allied patrol** ("ALLIED PATROL"). Two wingmen are with you from the sector's arrival and fly the whole sector: down to a planet's surface and up to its orbit with the hull they had, and one shot down is gone for the sector. Its reward is a cut: −30% of the sector's credits if it is cleared, rounded toward zero, which the card reads as "REWARD · −30% CREDITS" and the HUD tags as "ALLIED PATROL · −30%". A beacon fired in a patrol sector adds its own arrival, up to four wingmen.

**Architecture:** `twists.js` gains `patrol` (reward −30) at the end of `TWIST_IDS`, and `twistReward` truncates toward zero. `routeCards` (`run.js`) draws a card's twist as today from the first five, then a patrol roll from its own stream (`hashSeed(seed, 'patrol', k, route)`) turns one twisted card in six into a patrol, so the six twists share the twisted cards evenly, a card is twisted one time in two as before, and a seed's other twists are unchanged wherever no patrol takes the card. In `world.js` the beacon's arrival becomes `wingArrival(count, marks)`, the one arrival path, which the patrol calls too as the sector's first leg (its space leg) is built: the seam where the elite roll (Allies 2) goes, so it applies to both. Patrol wingmen are wingmen with `beacon: false`, so the beacon's timer, its refusal and its warp-out never touch them, and PR 1's carry (`foldLeg`, `takeCarry`) already takes each one across a descent and a climb-out with its hull and shield. The HUD: `twistNote('patrol')` on the arrival's second line, and `twistTag` and the card's reward line say a signed percentage (`signedText`). The run summary's "From twists" shows whenever it is not zero, so a cut shows as a minus.

**Spec:** `docs/superpowers/specs/2026-11-23-allies-design.md`, Delivery item 3, "The Allied patrol twist", and "The Allied patrol twist (by chance, on the route)"; the routes design (`2026-11-23-routes-design.md`) for how twists are drawn and paid.

## Global Constraints

- Today's twists unchanged for a seed: every card's twist is the one drawn before this change, or a patrol. No other stream shifts: the patrol draws from its own route stream, and its arrival from the sim's `fork('wing')` stream, as a beacon's does.
- One arrival path: the beacon and the patrol both arrive through `wingArrival`, so Allies 2's elite rule lands in one place and applies to both.
- A patrol plays in a sector's space legs as every twist does (`sim.twist` stays null on the surface), but its wingmen come down with you through the carry. It arrives only as the sector's first leg is built, never again on a later leg.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]`, README (the twist), the spec's "Built: PR 3". Semver: minor.

## Review Focus

1. The draw: the patrol's odds (one twisted card in six, from sector 2), that the twisted share stays one in two, and that a seed's other twists are unchanged.
2. The cut: −30% of a cleared sector's credits, nothing if it is not cleared, rounded toward zero; the card's reward line, the HUD tag and the run summary all show it with its minus; the warp shop's wallet counts it as `endRun` does.
3. The arrival: two wingmen at the first leg's arrival through the beacon's arrival path, none again on later legs or after they are shot down; a beacon in a patrol sector still works and adds its own, up to four; the beacon's timer never sends a patrol wingman home.
4. Across legs: the patrol's hull and shield carried space → surface → orbit; it flies on the surface and clears the ground.

### Task 1: The twist and its cut
- `twists.js` `patrol` ("ALLIED PATROL", −30), `twistReward` toward zero; `hud.js` `twistTag`, `twistNote`; `routemodel.js` the reward line; `screens.js` "From twists" when not zero.
- Tests: the twists and rewards; −30% of a cleared sector, truncated, and none if not cleared; the card's line; the tag and note; the summary row.

### Task 2: On the route
- `run.js` `routeCards`: the patrol roll from its own stream over the twisted cards.
- Tests: patrols from sector 2 at about one twisted card in six, on planet cards too; the twisted share still about one in two; for a seed every card's twist is today's (pinned) or a patrol.

### Task 3: The arrival
- `world.js` `wingArrival` (the beacon's arrival, now shared); the patrol arrives in the first leg built.
- Tests: two wingmen at arrival, not the beacon's; none in a sector without the twist; a beacon adds its own, up to four, and its warp-out leaves the patrol; one shot down is gone.

### Task 4: Across legs
- Nothing new in the carry; tests prove it: the patrol's hull and shield space → surface → orbit; no new patrol on the surface or in orbit; one lost in space stays lost; on the surface it flies over the ground.
- `main.js` the debug key's text; README; CHANGELOG; the spec's "Built: PR 3".
