# Planets, part 5a: Hazards (desert, lava, ice) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the first three surface hazards from the spec's PR 5: desert sandstorms, lava fire geysers and ice wind gusts. Each is seeded, stepped in the sim, telegraphed, and does untyped damage or none.

**Architecture:**
- A new module, `src/sim/hazards.js`, plans a surface's hazards from the seed and steps them.
- `world.js` owns the effects on ships: unseen, hurt and shoved.
- A new module, `src/render/hazards.js`, draws them: storm walls and the fog inside them, glowing vents and fire columns, and gust streaks.
- PR 5b adds the ocean's waterspouts and the rocky world's rockfall to the same modules.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** docs/superpowers/specs/2026-11-23-planets-design.md, "PR 5: Hazards".

## Global Constraints
- One hazard per planet type, and none in the city.
- Each hazard is seeded and planned or stepped in the sim, so it is testable.
- Each telegraphs before it hurts.
- Damage is untyped: `hurt(…, kind = null)`, so matchups don't multiply it.
- A hazard runs only on a surface in a run or the sandbox. A space leg has none.

## Review Focus
1. **Unseen in a storm.** A player inside a storm is unseen by every enemy, the same way a cloak hides them: enemies fly to where they last saw the player and hold fire. The player loses their target too.
2. **Leaving a storm.** On leaving a storm, the player is seen again on the next step.
3. **Geyser warning.** A geyser never hurts before its tell has run for the full `GEYSER_TELL`.
4. **Geyser damage.** A geyser hurts each ship inside its column, enemies too, but not a ship above the column's top.
5. **Determinism.** Hazards come from their own fork. A surface's terrain, props and sites are unchanged by adding them.

---

### Task 1: Planning and stepping (`src/sim/hazards.js`, `tests/hazards.test.js`)

**Interfaces:**
- Produces `HAZARD_OF = { desert: 'storm', lava: 'geyser', ice: 'gust' }`. Rocky, ocean and city have none in 5a.
- Produces `planHazards(terrain, seed, biome)`, which returns `{ kind, storms, vents, gust }`:
  - `storms`: `[{ x, z, radius, vx, vz }]`, 3 of them, each with a radius of 180–260 and drifting at 10–18 u/s. They turn back at the arena edge (`ARENA = 1700`).
  - `vents`: 6 of them, each `{ x, z, y, timer, phase: 'idle' }`, on dry ground at least 300 from the start. Each vent's idle time is 6–12 s.
  - `gust`: `{ timer, phase: 'idle', dir: [x, z] }`. The idle time is 8–14 s.
- Produces `stepHazards(h, terrain, rng, dt)`. It returns the events that step makes:
  - `{ type: 'geyserTell', pos }`
  - `{ type: 'geyser', pos }` when an eruption starts
  - `{ type: 'gustTell', dir }`
  - `{ type: 'gust', dir }`
- The constants are `GEYSER_TELL = 2`, `GEYSER_BURN = 1.5`, `GEYSER = { radius: 14, height: 180, dps: 45 }`, `GUST_TELL = 1.5`, `GUST_TIME = 1.2` and `GUST_PUSH = 90` (u/s²).

**Tests:**
- Only desert, lava and ice have hazards, and each has only its own kind.
- The same seed gives the same plan.
- Storms stay inside the arena while they drift. Run this over 300 s of stepping.
- A vent runs through idle, tell for GEYSER_TELL, burn for GEYSER_BURN, and back to idle. It emits its tell exactly GEYSER_TELL before its burn.
- A gust is told GUST_TELL before it blows, and blows for GUST_TIME.

### Task 2: In the sim (`src/sim/world.js`, `src/sim/ai.js`, `tests/hazards.test.js`)

**Interfaces:**
- `sim.hazards` holds the plan, or null.
- `player.unseen` is computed each step: `player.cloaked || inStorm(player)`. Wherever ai.js and world.js now read `player.cloaked` to mean "the enemies can't see the player", they read `player.unseen` instead. The cloak module itself keeps `cloaked`.
- A storm's column reaches `STORM_TOP = 600` over the ground.
- `aimAtTarget`:
  - leaves the player with no target while the player is in a storm;
  - skips an enemy in a storm.
- A burning vent's column hurts every ship inside it each step, by `GEYSER.dps * dt`, untyped, with `at = null`.
- A blowing gust pushes the player's velocity along `dir`, at `GUST_PUSH * dt` per step.

**Tests:**
- In a storm the player is unseen: enemies hold fire and fly to `lastSeen`. Out of the storm, the player is seen.
- No target is made into or out of a storm.
- A geyser hurts the player in its column and an enemy in its column, and not a ship over its top.
- A gust shoves the player sideways and does no damage.

### Task 3: Drawing and sound (`src/render/hazards.js`, `src/render/view.js`, `src/main.js`)

- **Storms:** each storm is a tall, open cylinder of dust that is opaque at its foot and thins upward, scrolling. While the camera is inside one, the scene fog closes in to `STORM_FOG = [20, 160]` and returns over 0.5 s after the camera leaves.
- **Vents:**
  - A dark crack disc marks each vent, and it glows over the tell.
  - Over the burn, a flickering additive fire column stands there.
  - Sound: `audio.heatRoar` on the tell and an explosion at falloff on the burn.
- **Gusts:**
  - Snow streaks blow past the camera along `dir` over the tell and the gust.
  - Sound: the rising wind is `audio.heatRoar` at a low gain. This is a ruling; it uses no new sound.
- Bench check on desert, lava and ice.

### Task 4: Docs

- CHANGELOG `[Unreleased]` entry.
- README: add a hazards sentence to the planets paragraph.
