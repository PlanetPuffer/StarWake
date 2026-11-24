# Planets, part 5b: Hazards (ocean, rocky) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the last two surface hazards from the spec's PR 5: the ocean's waterspouts and the rocky world's rockfall.

**Architecture:** both join 5a's modules. `src/sim/hazards.js` plans and steps them. `world.js` applies their effect on ships in `weather()`. `src/render/hazards.js` draws them.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** docs/superpowers/specs/2026-11-23-planets-design.md, "PR 5: Hazards".

## Global Constraints
- One hazard per planet type, and none in the city. With this PR every wild world has one.
- Seeded, and planned or stepped in the sim.
- Told before it hurts. A waterspout is always visible. Rockfall shows a dust puff and falling pebbles before its boulders fall.
- Damage is untyped: `hurt(…, kind = null)`.

## Review Focus
1. **A spout never stands on land.** It wanders only over the sea and turns back at a shore or at the arena's edge.
2. **A spout hits once per touch.** A ship touching a spout is thrown and hurt once, then not again for `SPOUT_AGAIN`, so a ship can't be hurt every step.
3. **Rockfall is told first.** No boulder exists before its `ROCK_TELL` has run in full.
4. **Rockfall comes near the player.** Cliffs are sought within the ring around the player. With no player (dead), or no cliff steep enough in the ring, nothing falls, and the next try waits a rest.
5. **Determinism.** The hazards keep their own forks, and nothing else on a surface changes.

---

### Task 1: Planning and stepping (`src/sim/hazards.js`, `tests/hazards.test.js`)

**Interfaces:**
- `HAZARD_OF` gains `ocean: 'spout'` and `rocky: 'rockfall'`.
- The plan gains two fields:
  - `spouts`: `[{ x, z, vx, vz, timer }]`, 4 of them, at sea level (`level`), on water at least 400 from the start and clear of `clear` by `SPOUT.radius`. Each wanders at 20 u/s and turns to a new heading every 4–8 s.
  - `rock`: `{ phase: 'idle'|'tell', timer, pos: {x, y, z}|null, dir: [x, z] }` and `boulders: [{ pos: Vector3, vel: Vector3 }]`, on rocky worlds only.
- `stepHazards(h, terrain, rng, dt, focus = null)`. `focus` is the player's position, or null.
  - Rockfall rests 5–9 s. It then seeks the steepest of 16 points in the ring 150–350 around `focus`.
  - Gradient ≥ `ROCK_SLOPE` (3): it tells `ROCK_TELL` (1.5 s) at that cliff's top and emits `rockTell {pos}`. It then looses 3 boulders down the slope and emits `rockfall {pos}`.
  - Otherwise it rests again.
  - Boulders fall under `ROCK_G` (80). Each is removed with `rockLand {pos}` when it meets the ground, or after 8 s.
- `SPOUT = { radius: 24, height: 320 }`, `SPOUT_HURT = 10`, `SPOUT_LIFT = 150`, `SPOUT_AGAIN = 1.5`.
- `BOULDER = { radius: 5, hurt: 22, knock: 70 }`.
- `inSpout(h, x, y, z, pad)` returns the spout touching that point, or null.

**Tests:**
- Every wild world has its hazard. The city has none.
- Spouts stay on water and in the arena for 300 s.
- Rockfall is told `ROCK_TELL` before its first boulder.
- There is no rockfall without a focus.
- Boulders come to rest on the ground.

### Task 2: In the sim (`src/sim/world.js`, `tests/hazards.test.js`)
- `weather(dt)` throws and hurts every ship touching a spout, at most once per `SPOUT_AGAIN`, and emits `spout {pos}`.
  - The throw is up by `SPOUT_LIFT`, plus a sideways spin.
- `weather(dt)` lets a boulder that meets a ship hurt it by `BOULDER.hurt` and knock it along the boulder's flight. The boulder breaks, with `rockLand`.
- The spouts are planned by `placeHazards` with the clearings.
- `EVENT_TYPES` gains `spout`, `rockTell`, `rockfall` and `rockLand`.
- **Tests:**
  - A player flown into a spout is thrown up and hurt once.
  - A boulder dropped on a ship hurts and knocks it.
  - A spout never stands within a clearing.

### Task 3: Drawn and heard (`src/render/hazards.js`, `src/main.js`)
- **Spouts:** a twisting, translucent funnel, narrow at the waist, over a ring of spray.
- **Rockfall:**
  - During the tell, a dust puff and falling pebbles at the cliff's top.
  - Boulders are an instanced rock mesh, up to 12.
- **Sound:**
  - `rockfall` and `rockLand` play `audio.explosion` at low gain with falloff.
  - `spout` plays `audio.hit`.
  - No new sounds.
- Then the CHANGELOG and the README.
