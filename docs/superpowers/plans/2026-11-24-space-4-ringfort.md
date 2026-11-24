# Space 4: the ringfort Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The fourth boss, a built one. A ring-walled station that holds its ground: a core with two counter-turning rings round it (flat, or crossed), four turrets on each ring along three quarters of its round (the empty quarter is its gap), and three shield pylons on spokes between the rings. The pylons are its guards (armour while one stands, a 12% tear as each dies) and keep the core's shield refilling. Its rings speed up at 60% and lock at 30%, when the core starts sowing shells of the tender's mines. It joins the boss pool from sector 4.

**Architecture:** `ringfort` is a boss role on the shared frame (`boss.js`, `bossparts.js`). Its plan's mounts are its two rings and three pylons; each ring is a part with a plan of its own (planned at a share of the host's radius), whose own mounts carry its turrets (`on` the ring, as a leviathan's node rides its segment). A ring's mount keeps its `spin` and `turn`; the world turns the rings by the phase's rate before it pins the parts, and `pin` turns a ring about its axis by its spin. Hull boxes may carry a yaw about the ship's upright axis, so a ring's band is boxes laid round it. A ring takes hits (it stops shots) but never breaks and passes nothing on (`relay: 0`), and is never targeted. A ring turret fires only inside a cone round its mount's normal, so the gap is blind. The core's shield refills only while a pylon stands (`shieldFrom`). In phase 3 its AI sows (`act: 'sow'`) mines sent out as a tender's are.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, "The ringfort (PR 4): a built boss", the boss pool, the Encounters paragraph, the Draw cost row, "Left to the builder", and calls 14 and 15.

## Global Constraints

- ringfort: class structure, hull 1500, shield 200, radius 55–65, 3000 points; holds station, turning slowly, drifting to keep the player within 500.
- Rings: two parts that turn with the fight, their own hit boxes; never break, pass nothing to the core.
- Turrets: the carrier's `turret`, 4 on each ring along three quarters of its round; fires only at a player on its own side.
- Pylons: 3, class structure, hull 150, shield 50, 250 points, guards; while any stands the core's shield refills at 10/s, 3 s after its last hit. A beam joins each to the core.
- Phases: rings 10°/s, 18°/s, locked; turret fire ×1, ×0.7, ×0.5; in phase 3 a shell of the tender's mines every 8 s. Messages `RINGFORT · RINGS ACCELERATING`, `RINGFORT · CORE BREACHED`.
- HUD: `RINGFORT`, `ARMORED` while a pylon stands, marks at 60% and 30%. Pool from sector 4.
- Draw cost: 1 host + 2 rings + 8 turrets + 3 pylons = 14 ships.

## Review Focus

1. Rings turn their hit boxes with them, stop bolts, blasts and missiles, take no damage and pass none on; they are never a target.
2. The gaps are blind and line up: where both gaps point, no turret fires; elsewhere one does.
3. The guard rule holds without a hard gate: the core can always be hit, armoured while a pylon stands; its shield refills only then.
4. The phases: ring rates, the fire scale, the lock, and the phase-3 mines (capped, the tender's mines).
5. The other bosses are unchanged (their parts, looks and hit boxes), and the dock seats the ringfort's parts where the sim does.

### Task 1: The frame
- `boss.js` hull boxes with a yaw; `createMount` and `pin` carry a ring's `spin`, `turn` and a turret's `cone`; SEAT for rings and pylons.
- `bossparts.js` a part's own mounts ride it (`on`); `shipplan.js` keeps a mount's extra fields and a design's `reach`.
- Tests: a yawed box hits, gaps and pushes out along its own axes; a spun ring's mount turns about its axis; a ring's turrets ride it.

### Task 2: The ringfort
- `shipplan.js` ringfortDesign (flat or crossed), ringDesign (band boxes round it, the gap dark, turret mounts), pylonDesign; `ai.js` ROLE_STATS ringfort, ring, pylon; the ringfort's station keeping and sowing; ring turrets' cone; `boss.js` BOSS_PHASES.ringfort; `world.js` POINTS, turnRings, a ring's hit (`relay: 0`), the shield refill (`shieldFrom`), push out of ring hulls, the rings grind rocks, sowMines; `run.js` bossPool from sector 4.
- Tests: the plan; the parts and their seating; ring rates by phase and the lock; gaps line up and open a blind lane; ring hits; guards and tear; the refill; the mines; the pool; the fight ends under a pilot.

### Task 3: Drawing, HUD, encounters, docs
- `view.js` LOOKS ringfort, ring, pylon; `lines.js` the pylon beams; `palettes.js` gold; `hud.js` BOSS_NAMES; `main.js` the phase notes and a debug key (`Shift+=`); encounters Bosses + ringfort and the ring and pylon entries; CHANGELOG, README, spec Built notes.
