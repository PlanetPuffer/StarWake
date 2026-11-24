# Space content 1: derelict satellites — implementation plan

> Executed inline (superpowers:executing-plans), continuously, per the owner's standing instruction.

**Goal:** breakable derelict satellites drift in every space environment and break into one drop.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, "Derelict satellites (PR 1)", its constraints, and
the derelict rows of "Encounters" and "Draw cost".

**Architecture:** the derelicts are planned in gen. The sim appends them to its rock list, each marked with a
`satellite` design, so hits, the obstacle grid, AI avoidance and crash damage all work unchanged. On breaking, a derelict
leaves one drop and no pieces, and its slot is never reused by a rock fragment. The view draws them with their own
InstancedMeshes, one per design.

## Global constraints

- They come from a new rng fork, `satellites`, so a seed's rocks and hulks keep their layouts.
- There are 3 designs: `bus` (box with folded panel wings), `dish` (dish on a truss) and `boom` (a long boom with a
  cracked sphere). Radius 4–10. Dim hulls, one slow-blinking white light, no type colour.
- Counts by environment:

  | Environment | Count | Where |
  |---|---|---|
  | Wreck field | 6–9 | near hulks |
  | Ringed giant | 4–6 | in the ring plane, tumbling slowly |
  | Asteroid belt | 3–5 | through the field |
  | Nebula | 2–4 | inside cloud banks |
  | Star corona | 2–3 | scorched black, outside the heat edge |

  A salvage-field twist doubles the count.
- They stay clear of rocks, hulks and the spawn.
- Hit points are `rockHp(radius)`. A derelict breaks with sparks and no child rocks.
- It leaves one drop through the existing pickup pool: a hull patch one time in three, else a credit chip. Only the
  player's fire pays, from its own fork of the drop stream, and drops still fade after DROP_LIFE. No score and no combo.
- The Encounters tab gets a new **Satellites** section after Creatures, holding `derelict`. Its entry says what it
  drops and where it drifts.
- Draw cost: 3 InstancedMeshes in all. At most 9 per sector, 18 in a salvage field.
- CHANGELOG `[Unreleased]` and the README get entries. Semver: minor.

## Tasks

1. **The plan.** In `src/gen/satellites.js`: `SATELLITE_DESIGNS`, `SATELLITE_COUNTS`, and
   `planSatellites(r, env, { rocks, hulks, normal, clouds, star, salvage })`, which returns
   `[{ pos, radius, design, axis, spin }]`. `planSector` gains a `salvage` option and a `satellites` field.
   - Tests: the counts by environment, doubled with salvage; every derelict is clear of rocks, hulks, the spawn and the
     field edge; a corona derelict is outside the heat edge; a nebula derelict sits inside a cloud; a wreck derelict
     sits near a hulk.
   - Determinism: rocks, wrecks and planets stay the same with or without satellites.
2. **The sim.**
   - The sim appends `plan.satellites` to `asteroids` with `satellite: design`, `variant: null` and `rockHp`.
   - `shatter(a, byPlayer)`: a derelict emits `asteroidBreak` with `satellite: true`, makes no pieces, is never pushed to
     `deadRocks`, and drops one item when the player broke it.
   - The sim passes `salvage` to `planSector` when its twist is the salvage field.
   - Tests: the drop shares over many breaks; no drop from a boss grind; no score; no pieces; a fragment never takes a
     derelict's slot.
3. **The view.**
   - `src/render/satellites.js` builds one geometry per design and keeps an InstancedMesh per design. Instances follow
     the sim's derelicts, are hidden once broken, and share a blinking light.
   - `asteroids.js` skips derelicts.
   - The view's `asteroidBreak` handler shows sparks for a satellite.
4. **The Encounters tab.** The Satellites section with `derelict`: its stats (`statsOf`), its found line (read from
   `SATELLITE_COUNTS`), its model in `encountermodel.js`, its words and tip.
5. **Wrap-up.** Docs, review, PR and merge.
