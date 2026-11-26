# Maelstrom 2: the debris and the collapse — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two reusable parts, orbiting debris any host can hold and fling and a collapse a boss phase can run, put on the Maelstrom and held to the harness's debris bands.

**Architecture:** `src/sim/debris.js` is a pure pool (`createDebris`, `holdDebris`, `stepDebris`, `pickFling`, `fling`, `dropHold`). Its orbiting and telling pieces are breakable obstacles in the world's obstacle grid (rocks by every rule a rock meets). Its flung pieces are the world's own missiles, striking the player and breaking on rocks, hulks and bodies; the player's bolts and blasts hurt them. `src/sim/collapse.js` is pure (`stepCollapse`): it drags obstacles toward a zone's centre, grows the zone, and returns what came inside. The world crumbles those (a rock unsplit, a hulk crushed). The grid is rebuilt once a step, after everything that moves it.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`; deterministic (a new `createRng(seed).fork('debris')` stream).

**Spec:** `docs/superpowers/specs/2026-11-27-maelstrom-boss-design.md` ("Orbiting debris", "The collapse", "Its debris", "Its last phase", the harness, "Built: PR 1").

## Global Constraints

- **Determinism:** all draws come from the world's `debris` fork, and nothing else shifts.
- **Damage:** every new damage multiplies by `sim.difficulty.damage`. Debris breaks are unscored.
- **The debris spec:** `ROLE_STATS.maelstrom.debris = { count 10, size [4, 9], orbit [1.7, 2.4], share true, tilt 20°, turn 0.25, hp 40, every 6, tell 0.8, speed 140, reach 700, damage ~14 (tuned to the bands), life 5, refill 4 }`. A phase's `fling` overrides `every`, at 6 / 4.5 / 3.5 s.
- **The collapse spec:** phase 3's `collapse = { drift 25, reach 1500, grow 3, most 2.4 }`.
- **The harness:** `difficulty(5)`, stock Wayfarer, 60 s a phase, seeds 1–6.
- **Release:** a CHANGELOG `[Unreleased]` entry, and semver **minor** in the PR body.

## Review Focus

1. **The host dies or despawns.** Its held pieces break, and its flung ones fly on and break when spent. Test: Task 3.
2. **A piece tells and the player has left reach or died.** It goes back to its orbit and nothing is thrown. Test: Task 3.
3. **A flung piece leaving through its own ring.** It never breaks on its sibling orbiters. Test: Task 3.
4. **The collapse crumbles a rock.** It breaks whole and leaves no fragments to crumble again. Test: Task 3.
5. **A full pool.** A refill waits for a slot and nothing is dropped from orbit. Test: Task 1.

---

### Task 1: The debris pool (`src/sim/debris.js`, `tests/debris.test.js`)

- **Produces:**
  - `createDebris(max)` → `{ pieces, holds }`. Each piece is `{ alive, hold, pos, prev, vel, radius, base, grow, hp, hpMax, mode, angle, orbit, u, v, tell, life, serial }`.
  - `holdDebris(pool, host, spec, rng)` → a hold `{ host, spec, rng, due: [] }`, with `count` pieces filled, full grown.
  - `stepDebris(pool, dt)`: turns orbiters by `turn`, placing them on the host's frame; counts tells and lives down; flies the flung; grows new pieces in; refills each `due` once a slot is free.
  - `pickFling(pool, hold, at)` → the orbiting piece nearest `at`, now telling, or null.
  - `fling(piece, dir, speed)`: sets it flung and schedules its refill.
  - `dropHold(pool, hold, out = [])` → its held pieces, dead, with the hold gone.
- **Tests:** sizes, orbits and tilts in range; the orbit radius kept as it turns at `turn`; it follows the host moving and turning; the nearest piece is picked and tells for `tell`; a flung piece flies straight for `life`; a refill comes after `refill` and grows in; a full pool waits; `dropHold`.

### Task 2: The collapse (`src/sim/collapse.js`, `tests/collapse.test.js`)

- **Produces:** `stepCollapse(spec, zone, obstacles, dt, out = [])`.
  - Moves each obstacle toward `zone.center` by `drift·(1 − d/reach)·dt`, never past the centre.
  - Grows `zone.radius` by `grow·dt`, up to `most × zone.carrier.radius`.
  - Pushes the obstacles inside the zone into `out`.
- **Tests:** the drift falls evenly to 0 at reach; nothing moves beyond reach; growth stops at `most`; obstacles inside are returned.

### Task 3: The world

- **The debris** (`tests/debrisworld.test.js`):
  - A landed maelstrom holds its pieces lazily, from the `debris` fork; one still jumping in holds none.
  - The pieces are in the grid: a ship crashes on one, and a player bolt hurts and breaks one, unscored (`debrisBreak`).
  - The AI clock (`ai.fling`, reading the player's turn) picks a piece; when its tell ends the world flings it at `leadCurve` (`debrisFling`).
  - A flung piece strikes the player for `damage × difficulty` (`debrisStrike`), and breaks on a rock or a body, never on its own ring. A player bolt and a player blast hurt it.
  - The host's death breaks its held pieces.
- **The collapse:** the `stepCollapses` world step drags rocks and wreck hulks in phase 3 only. A rock crumbles whole (`shatter(a, byPlayer, split = false)`), a hulk is crushed (`hulkCrush`), and the zone grows to 2.4 R.
- **The grid:** `crumble(a, byPlayer)` sends grind and hurtRock to the piece or the rock. The obstacle grid is rebuilt once, after the debris, the collapse and the wrecks move (`stepWrecks` marks it).

### Task 4: The look, the entry, the note

- **The look:** `src/render/debris.js`, `createDebrisView(scene, sim, max)`. It draws one rock InstancedMesh plus an additive glow shell for telling and flung pieces, in the host's type colour. Test: `tests/debrisview.test.js`.
- **Events:** actors handle `debrisBreak`, `hulkCrush` and `debrisFling`, and main.js plays their audio.
- **Words:** `BOSS_PHASE_NOTES.maelstrom[3] = 'COLLAPSE'`. The entry and tip gain the debris and the collapse.

### Task 5: The harness

- **Tally:** `fight` counts `flung` (`debrisFling`) and `struck` (`debrisStrike`).
- **The ace:** jinks square to a newly flung piece's line and its own motion, boosting for JINK.
- **Bands, written failing first:**
  - the strafer loses ≥ 40 hull a minute, averaged over the three phases;
  - its hull loss rises each phase (1 ≤ 2 ≤ 3);
  - ≥ 50% of the pieces flung at the strafer strike it;
  - ≤ 15% of the pieces flung at the ace strike it;
  - PR 1's bands are kept.
- **Tuning:** tune `damage` (and any other "about") until the bands hold, and record the numbers in the spec's "Built: PR 2".

### Task 6: Docs and hand-off

- The CHANGELOG entry and the spec's "Built: PR 2".
- Backlog the deferred items.
- The full suite, the review, and the browser check on port 5197.
