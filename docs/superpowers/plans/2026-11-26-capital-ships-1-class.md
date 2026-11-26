# Capital ships, PR 1: the class — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Meridian carrier (about 550 long) as a new class of ship: a solid hull of simple solids that ships, shots
and missiles meet, slow movement, a warp arrival at its size, its look, a debug key that warps it in, and a sim
performance baseline and budget.

**Architecture:** The capital is not an enemy: it lives in `sim.capitals`, so no targeting, quarry, scoring or hurt
code sees it. Its hull is the bosses' compound hull, generalised: `hullOf` builds a list of solids (box, cylinder, ring)
with a local bounding box checked before any solid, in a new pure module `src/sim/solids.js`. Its plan
(`src/gen/capitalplan.js`), movement and avoidance (`src/sim/capital.js`) and look (`src/render/capital.js`) are new
modules; `world.js`, `ai.js`, `boss.js` get small local edits.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-26-capital-ships-design.md` (PR 1 of its suggested order).

## Global Constraints

- Size "about 500 to 600 long"; the Meridian is 550. Speed "about a tenth of the player's cruise speed" (cruise
  `maxSpeed` 60 → 6). "Turns very slowly."
- No parts, fighters, crippling, raid sector or pay. No health; it cannot be hurt.
- Debug key marks the run assisted.
- Deterministic: the capital draws from no stream (its layout is fixed; its placement comes from the player).
- Original design: not wedge-shaped. Ivory hull, azure stripes, pale blue engines.
- "If a budget cannot be held, the builder cuts detail …, never the solid hull."

## Review Focus

- A fast player bolt crossing a thin ring or spoke in one step must stop on it (segment test, not point test).
- A ship flying through a ring's gap or into a hangar slot must not be pushed out (the gaps are real).
- A ship far from the capital must pay nothing for it (bounding-box/sphere check first) — the perf test pins it.
- While the capital is still arriving, nothing collides with it (the hyperspace rule).
- Pressing the debug key again while one flies replaces nothing and stacks nothing (one at a time).

---

### Task 1: Solids and the generalised hull

**Files:** Create `src/sim/solids.js`; modify `src/sim/boss.js` (hullOf, hullGap, boxContact → solidContact,
shipHit, awayFrom), `src/sim/world.js` (pushOutOfHull), tests using `hull.boxes`/`boxContact`; test
`tests/solids.test.js`.

**Interfaces — produces:**
- `makeSolid(spec)`: spec `{ type: 'box', center, half, turn? }`, `{ type: 'cylinder', center, radius, half, turn? }`
  (axis local Z), `{ type: 'ring', center, inner, outer, half, turn? }` (annulus about local Z, `half` along it);
  `center` `[x,y,z]`, `turn` a Quaternion or null. Returns a solid with `center: Vector3`, `turn`, type params.
- `solidGap(solid, p)` signed distance (negative inside) for a point in the host frame.
- `solidContact(solid, p, normal)` → gap, the way out in the host frame into `normal` (unit).
- `solidSegmentHit(solid, a, b, pad)` → first t in [0,1] the host-frame segment enters the solid grown by `pad`, or null.
- `solidBounds(solid, min, max)` grows an AABB.
- boss.js: `hullOf(plan)` reads `plan.boxes` (tuples, as today) and `plan.solids` (specs) → `{ solids, reach, min, max }`;
  `solidContact(ship, solid, p, normal)` (world frame, replaces `boxContact`); `shipHit` checks the reach sphere, then the
  local AABB grown by pad, then each solid.

- [ ] Tests: box results equal the old box math (gap, normal, segment entry); cylinder and ring: point inside/outside,
  normal out of the nearest face (a ring's inner face points inward to the axis), a segment through a ring's hole
  misses, through its wall hits at the right t; a grazing segment outside the bounds misses.
- [ ] Implement; rename `hull.boxes` → `hull.solids`, `boxContact` → `solidContact` everywhere.
- [ ] Run `node --test tests/solids.test.js tests/ringfort.test.js tests/carrier.test.js tests/wing.test.js tests/perks.test.js tests/prism.test.js` — PASS. Commit.

### Task 2: The Meridian carrier's plan

**Files:** Create `src/gen/capitalplan.js`; test `tests/capitalplan.test.js`.

**Produces:** `MERIDIAN` (frozen): `{ design: 'meridian', length: 550, radius, solids: [...specs], bays: [{ center,
half, open: [±1,0,0] }], engines: [{ pos, radius }], rings: [{ z, inner, outer, half }], colors: { hull: ivory,
stripe: azure, engine: pale blue } }`. Layout: box spine with bays cut into both flanks between the rings (floor,
ceiling, bulkheads, core), three rings round it on four diagonal spokes each, a cylindrical prow (not a wedge), an
engine block with three engine cylinders, a bridge tower.

- [ ] Tests: length within 500–600 and ≥ 2× the Ironmaw's; every bay's opening clears a player ship (its collision
  radius plus margin) on every side, and a point deep inside a bay is outside every solid; a point in each ring's gap
  between spine and ring is clear by ≥ 20; the spine's centre is inside a solid; solid count ≤ 48.
- [ ] Implement; run `node --test tests/capitalplan.test.js` — PASS. Commit.

### Task 3: The capital in the sim

**Files:** Create `src/sim/capital.js`; modify `src/sim/world.js` (sim.capitals, `warpCapital`, step, collideTerrain,
collideBolts, hitsTerrain), `src/sim/ai.js` (avoidance); test `tests/capital.test.js`.

**Produces:** `CAPITAL_SPEED = 6`, `CAPITAL_TURN` (rad/s, ~1.5°/s), `CAPITAL_ARRIVAL = 2.5` s;
`createCapital(id, plan, position, quaternion)`; `stepCapital(cap, dt, boundary)` (crawls straight on; past
`boundary − margin` turns toward the centre at CAPITAL_TURN); `hullAvoid(ship, cap, lookahead, margin, out)`;
`sim.warpCapital(position, quaternion)` → the capital, or null while one flies or on a surface; events
`capitalIn { id, pos, length }` and `capitalArrived`.

- [ ] Tests: it warps in, arrives after CAPITAL_ARRIVAL, moves 6 u/s, turns no faster than CAPITAL_TURN; a second warp
  returns null; a player flown at the hull is pushed out and hurt by the crash (as a rock), a player flown through a
  ring gap and into a bay is not touched; while arriving nothing collides; a player bolt and a missile stop on it; a
  dart sent at it steers round it; it has no `dmg`, is in no foe list, and the sim stays deterministic (same seed →
  same positions).
- [ ] Implement; run `node --test tests/capital.test.js tests/ai.test.js tests/hyperspace.test.js` — PASS. Commit.

### Task 4: The look and the debug key

**Files:** Create `src/render/capital.js`; modify `src/render/view.js`, `src/render/arrival.js` (share the slide's
easing), `src/main.js` (Shift+H, DEBUG_KEYS, audio on `capitalIn`); test `tests/capitalview.test.js`.

**Produces:** `buildCapitalMesh(plan, quality)` → Group (one merged hull geometry with vertex colours, one engine-glow
mesh; ring segments by quality); `createCapitals(sim, root)` → `{ beforeStep, sync(alpha, quality), dispose }`; the
arrival slides it in along its heading from 3 lengths back with the (1 − p)⁴ easing, a streak along its path and a
flash at the snap.

- [ ] Tests: mesh builds headless, low quality has fewer triangles than high, draw calls ≤ 3; its bounding box matches
  the plan's length within 5%.
- [ ] Implement; run the test and `npm run build` — PASS. Commit.

### Task 5: Performance baseline and budget

**Files:** Create `tests/benchkit.js` (busiest boss sector setup and a step timer), `bench/step.mjs` (prints ms/step
for each boss sector and with the carrier), npm script `bench`; test `tests/capitalperf.test.js`.

- [ ] Measure every boss's sector headless; the slowest is the baseline. Test: the baseline sector with the carrier
  in it and the player flying along its hull steps within 15% of the same sector without it (medians, interleaved).
- [ ] Commit.

### Task 6: Browser check, docs, review, merge

- [ ] Build, serve on 5195, fly along, under, through a ring, into a bay; perf overlay numbers before/after.
- [ ] Spec "Built: PR 1" section; backlog section; full suite; fresh opus review; PR; rebase; merge.
