# Planets PR 4b: the city's districts and shield domes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A city in a run is won district by district: each holds a required target under a one-way shield dome,
powered by a generator outside it. Kill the generator, the dome falls, and the target can be hit.

**Architecture:** A new `src/gen/districts.js` plans a city's districts from the seed, as `sites.js` plans sites,
as plain data (centre, dome radius, pad, target, guards, generator). `world.js` stands them in place of sites on a
city in a run, and keeps `sim.domes`. One helper, `domeCrossing(a, b)` (the first standing dome the segment a→b enters
from outside, and where), is the single rule every player weapon path asks: bolts, the lance and beams, missiles and
mines, and blast splash. Ships are pushed off a standing dome as off a sphere. The view draws each dome as a
translucent shell with ripples where shots hit it and a collapse when it falls.

**Spec:** `docs/superpowers/specs/2026-11-23-planets-design.md` (PR 4: Districts and domes).

## Global Constraints

- Districts: 3 at sector 5, one more every 3 sectors, up to 5 (`3 + floor((sector − CITY_FROM) / 3)`, capped at 5).
- A dome: radius 150–250 over its district's centre. Under it: one required target (flak, battery or beam tower,
  by GUARD_FROM) and 0–2 optional guards from the unlocked roles. No generator under a dome.
- The generator stands outside its dome on a plaza at the district's edge, guarded by one optional guard when one is
  unlocked. Every standing generator has a HUD marker (the objective's markers already do this).
- One-way, while the dome stands: the player's bolts, beams, missiles and blast splash stop at its surface, with a
  `domeHit` event (a ripple) where they hit; enemy fire passes out; the player's ship and enemy fliers are pushed
  off it. When its generator dies it falls: a `domeDown` event, a message, and everything inside can be hit.
- The objective counts generators and targets: 6–10. A city in a run has no sites; a free (no-run) city has no districts.
- The city's buildings keep out of each dome (radius + 10) and each generator's plaza.

## Review Focus

1. A shot fired from inside a dome (the player can't get in, but an enemy's can't be stopped) is never stopped by it.
2. A missile homing on a target inside a standing dome bursts at the dome, and its splash does not reach inside.
3. When the dome falls mid-flight, shots already past where its surface was fly on.
4. A generator never stands inside any dome, and every district is reachable (no dome over the start, none past the arena).
5. Determinism: districts come from their own fork; a wild surface's sites are unchanged.

---

### Task 1: Planning districts (`src/gen/districts.js`, `tests/districts.test.js`)
- `export function planDistricts(terrain, seed, { sector, start })` → `[{ x, z, dome, pad, target: { role, x, z }, guards: [{ role, x, z }], generator: { x, z, pad, guard } }]`.
- Tests first: count by sector (5→3, 8→4, 11→5, 20→5); domes 150–250, ≥ 2·dome apart edge to edge plus 100, all inside ±1700, none within dome + 300 of the start; generator at dome + 50..90 from the centre, outside every dome; target roles gated by GUARD_FROM; same seed same plan.

### Task 2: Standing them (`src/sim/world.js`, `src/gen/city.js` clearings, `tests/domes.test.js`)
- On a city in a run: districts replace sites; pads level the ground; clearings keep buildings out; targets and generators are objective, guards not; `sim.domes = [{ x, y, z, radius, generator, up }]`; a generator's death drops its dome (`domeDown` event, `message`).
- Tests first: objective totals 6–10; dome down when its generator dies.

### Task 3: One-way (`src/sim/world.js`, `tests/domes.test.js`)
- `domeCrossing(a, b, out)`: the first standing dome a→b enters from outside (a outside it), t along the segment.
- Player bolts stop at it (`domeHit`); the lance clips at it; player missiles and mines burst at it; `blastShips` by the player skips a ship when `domeCrossing(center, ship)` is not null; the player and fliers are pushed off it.
- Tests first: each of those, both ways (enemy bolts from inside pass out), and after the fall all pass.

### Task 4: Drawing (`src/render/domes.js`, `src/render/view.js`, `src/main.js` audio/messages, `src/sim/encounterfacts.js`)
- A shell per dome: fresnel-edged, translucent, additive; ripples from `domeHit` events (up to 8 live); on `domeDown` it flares and shrinks away over 1.5 s.
- The generator's Encounters words gain the domes. Bench check: a city run at sector 8.

### Task 5: Docs — CHANGELOG `[Unreleased]` (replace "For now a city stands the usual outposts…"), README city paragraph.
