# Space 2: hostile satellites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two anchored satellite enemies outside the waves: the relay, which speeds reinforcements, and the mine tender, which keeps a shell of mines round itself. The relay shares one "calls" rule with the planets' radar dish.

**Architecture:** Each is a `structure`-class role in `ai.js` with HOLD controls. `world.js` picks at most one per sector from a fork of its own (`hostile satellites`) and places it with that fork, so sectors without one are unchanged. Roles that call reinforcements carry `calls: true`. One `sim.calls` (the calling role standing, or null) replaces `sim.radar`, and both directors read it. The tender acts through a new `tend` act, laying mines with `source` set to its id (outside the ENEMY_MINES limit, capped at 8 of its own).

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, the "Hostile satellites (PR 2)" section.

## Global Constraints

- Relay: hull 200, shield 60, points 300. Tender: hull 160, shield 30, points 250. Both `structure` class.
- Relay standing: breather 1.5 s (else BREATHER 4); groups 0.6–1 s apart (else 1–2); one extra group a wave from the sector's mix; in the boss stage, a dart pack every 20 s while there is room under MAX_ENEMIES. The calling rule is shared with the radar, and several callers never stack.
- Relay from sector 3, in a third of space sectors, any environment, 500–900 from the spawn. Tender from sector 5, in a quarter of belt and wreck-field sectors. At most one hostile satellite per sector.
- Tender: mines 90–150 round itself, at most 8 alive, one every 6 s; it never fires.
- Colours: relay green, tender orange. HUD: `RELAY ACTIVE · REINFORCEMENTS`, and a message when it falls.
- Neither is in a wave, so neither holds a wave open. Each has an edge arrow.
- Encounters: the Satellites section becomes `['derelict', 'relay', 'tender']`.

## Review Focus

1. A sector without a hostile satellite must play exactly as before. The new fork draws nothing from the main rng: no shift in waves, looks or drops.
2. The relay dies mid-breather or mid-wave: the next timers fall back to normal.
3. A relay plus a radar never stack (a planet sector with both legs).
4. The tender's mines must not count against or evict the minelayers' ENEMY_MINES, and they vanish when the tender dies (or stay until their life ends; ruled in the task).
5. The boss stage's dart pack stops once the gate opens, and respects MAX_ENEMIES.

---

### Task 1: The calls rule, shared by the radar and the relay

**Files:** Modify `src/sim/ai.js` (ROLE_STATS: `radar.calls`, new `relay`), `src/sim/world.js` (`sim.radar` → `sim.calls`), `src/ui/hud.js` (`radarText` → `callsText`). Test: `tests/hostiles.test.js` (new), plus the existing radar tests, renamed where they read `sim.radar`.

**Interfaces:** Produces `sim.calls`: the role of the first live enemy whose ROLE_STATS has `calls: true`, else null. Produces `callsText(sim)`: `'RADAR ACTIVE'` for a radar, `'RELAY ACTIVE · REINFORCEMENTS'` for a relay, `''` for none.

- [ ] Test: a sim with a spawned radar on a surface has `sim.calls === 'radar'`; with a relay spawned in space it is `'relay'`; with both it is one of them; after the kill it is null. Two radars still give RADAR_GAP once (no stacking).
- [ ] Implement it. RADAR_GAP and RADAR_SPREAD read `sim.calls !== null`, so the spread applies only to grounded guns, as before.

### Task 2: The relay, in the space director

**Files:** `src/sim/ai.js` (relay: class structure, hull 200, shield 60, `calls: true`, `moored: true`, HOLD), `src/sim/world.js` (POINTS relay 300; the `moored` roles are anchored and do not count toward MAX_ENEMIES; the director's timers), `src/sim/run.js` (export `extraGroup(rng, mix, wave)`: one group honouring WAVE_CAP and WAVE_WEIGHT, darts as a pack of DART_PACK).

- [ ] Tests: with a relay standing, the breather is RELAY_BREATHER (1.5); group gaps fall in [0.6, 1]; a wave started while it stands has one more group than the plan; in the boss stage a dart pack comes every RELAY_PACK_EVERY (20 s) while there is room, never past MAX_ENEMIES, and none after the gate opens; with the relay dead, all of them are back to normal. The relay never moves, and the wave clears with it alive.
- [ ] Implement it. The extra group and the boss-stage packs draw from the hostile fork's rng, never the main rng.

### Task 3: The mine tender

**Files:** `src/sim/ai.js` (tender: hull 160, shield 30, `moored: true`; controls `act: 'tend'` when its timer is up), `src/sim/world.js` (`tend(ship)`: lays one mine from the tender toward a point TENDER_SHELL [90, 150] round it, with the mortar's drag maths; `source: ship.id`; skipped at TENDER_MINES (8) of its own; TENDER_EVERY 6 s; `ai.flash` as the rack light).

- [ ] Tests: over 60 s a tender keeps at most 8 mines of its own, each coming to rest 90–150 from it. A minelayer's mines are not evicted by them. It never fires bolts. When it dies its mines stay until their life ends *(ruling: they are live ordnance already laid)*.

### Task 4: Placement, from a fork of their own

**Files:** `src/sim/world.js` (`planHostile(rng, sector, environment)` → null | 'relay' | 'tender'; placed 500–900 from the start point on a clear spot, from `createRng(seed).fork('hostile satellites')`, only in a space stage of a run).

- [ ] Tests: relay odds about 1/3 from sector 3 (none before); tender only in belt and wrecks from sector 5, about 1/4 of those without a relay; never both; deterministic; a sector without one has waves, looks and drops identical to a build without this code. The latter is checked by comparing enemy ids, roles and positions after 30 s of play against the same seed with the hostile forced to null.

### Task 5: Drawing, colours, HUD and the message

**Files:** `src/gen/shipplan.js` (relay and tender designs and ROLE_RADIUS), `src/gen/palettes.js` (relay green, tender orange), `src/render/view.js` (relay: the dish turns, emitters flash on a call; tender: the rack light flashes before a mine), `src/main.js` (`hostileDown` message: `RELAY DOWN` / `MINE TENDER DOWN`), `src/ui/hud.js`.

### Task 6: Encounters, docs

**Files:** `src/sim/encounters.js` (Satellites: derelict, relay, tender), `src/sim/encounterfacts.js` (entries, found-of), `src/render/encountermodel.js`, tests, CHANGELOG, README, spec Built notes.
