# Capital ships: the Meridian carrier resized and detailed — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner flew the PR 1 carrier and found it too small, bland and unarmed: make it about 900 long and twice
as bulky, give it scale cues and detail, and model its big guns and point-defence mounts with named mount points, all
cheap to draw and step.

**Architecture:** `src/gen/capitalplan.js` lays the bigger hull out from named dimensions (spine, rings, bays) and adds
a `mounts` list (main batteries, each with its own two solids, and point-defence mounts, drawn only). `src/sim/capital.js`
gets the turn-back margin the bigger ship needs. `src/render/capital.js` bakes all detail (plating, panel lines, ribs,
fins, antennas, mounts, markings) into the hull's merged geometry and the windows into the lights' merged geometry, and
adds a third merged mesh for the marker lamps, pulsed by one material. Low quality drops windows, plating and panel
lines and uses fewer sides.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-26-capital-ships-design.md` (§1, §4, "Built: PR 1")

## Global Constraints

- Length 900 (from 550). Spine 160 wide, 100 tall (from 80 × 50). Rings 400 across (outer 200, inner 170, 30 thick).
- Hangar slots unchanged: eight, four a flank, 40 long, 36 tall, 32 deep, open to the side; bay data shape
  `{ center, half, open }` unchanged (landing PR 1 reads it).
- Plan field names kept (`design, side, name, length, solids, bays, rings, engines, colors`); `mounts` is added.
- Solids: about PR 1's 37; at most 48 (the existing test's cap).
- Speed a tenth of cruise (6); the turn fits inside a 1,600 arena (every hull point stays inside it), two fit a 2,600
  arena with room between them.
- Anything drawn that is not a solid stands no more than 6 proud of one (thin fittings: antennas, point-defence mounts,
  fins, lamps, ribs); every gap drawn is one you fly through.
- Detail is baked into shared merged geometry; draw calls 3 a ship; high quality under 120,000 triangles, low under
  60% of high.
- Debug key arrival: 300 ahead, broadside (the ship no longer fits the 70° view at that range; its near ring face is
  100 off).
- Step-time budget held as PR 1 (`tests/capitalperf.test.js`); its fixture's broadside distance scaled 150 → 250.
- No rng draws: the plan and the detail are fixed layouts.

## Review Focus

- A ring gap drawn clear must be flyable: a ship placed in each ring's gaps above, below and to both sides is clear.
- A main battery's barrels must be solid (a ship flying into them is pushed out), not just drawn.
- No drawn vertex floats more than 6 from the hull's solids (a fitting standing in a gap would be a lie).
- Turning back at the edge of a 1,600 arena from any outward heading, no hull point leaves the arena.
- The bench fixture's player must not start inside the hull at the new size.

---

### Task 1: The plan at its new size, with its mounts

**Files:** Modify `src/gen/capitalplan.js`, `tests/capitalplan.test.js`

**Interfaces — Produces:** `MERIDIAN.mounts`: `[{ name, kind: 'main'|'pd', pos: [x,y,z], up: [x,y,z], aim: [x,y,z],
size }]` (`size` a main battery's housing radius, a point-defence mount's base radius); a main battery's two solids carry
`part: 'turret'|'barrels'` and `mount: <its name>`. Names: `main-fore-dorsal`, `main-fore-ventral`, `main-aft-ventral`,
`main-ring1-dorsal`, `main-ring2-ventral`, `main-ring3-dorsal`; `pd-<n>`.

- [ ] Tests: length 900 ± 1e-9; spine 160 × 100 at mid-section; hull ≥ 400 tall and wide; solids ≤ 48; spine solid
  down its length; each ring's gaps (above, below, both sides of the spine) clear by ≥ 30; bays as before (eight, same
  size, flyable, back wall solid); at least five main batteries, each with a `turret` and a `barrels` solid of its
  name, barrels at least 60 long; at least 24 point-defence mounts, each within 1 of the hull's surface; mount names
  unique.
- [ ] Run, see them fail; lay the plan out; run, see them pass; commit.

### Task 2: The sim at the new size

**Files:** Modify `src/sim/capital.js`, `tests/capital.test.js`, `tests/benchkit.js`

- [ ] Tests: update coordinates to the new layout (derived from the plan where possible); new test: from 950 out in a
  1,600 arena, heading out at 0°, 30°, 60° and 90° off radial, every hull bounding-box corner stays inside 1,600 for
  ten minutes; new test: two capitals stepped with `stepCapital` in a 2,600 arena, 1,200 apart on opposite headings,
  each stays inside it and their hulls never come within 600.
- [ ] `CAPITAL_TURN_BACK` 700 (from 500; 780 after review, for a fight's long way round), `CAPITAL_TURN` stays 1.5°/s (turn radius 229); run; commit.
- [ ] Bench fixture broadside 250; run `tests/capitalperf.test.js` and `npm run bench`; record numbers.

### Task 3: The look

**Files:** Modify `src/render/capital.js`, `tests/capitalview.test.js`, `src/main.js` (debug arrival 300)

- [ ] Tests: three meshes (hull, lights, lamps); drawn box within hull box + 6; every hull-mesh vertex within 6 of a
  solid; high < 120,000 triangles, low < 0.6 × high; windows ≥ 600 at high, none at low; slide 2,700 for 900.
- [ ] Detail: plating (tone-varied plates 0.5 proud) and panel lines on spine and blocks; ring inner ribs and strip
  lights; spoke trusses; engine fins and nozzle bells; antenna masts and sensor dishes on the bridge and prow; main
  batteries drawn from their solids plus a barbette ring; point-defence mounts (base, dome, twin barrels); azure bands
  and hull-code blocks at ship scale; windows in rows along spine flanks, blocks, bridge and ring outer faces; running
  lights (port/starboard ring tips) and marker lamps (prow, ring tops, stern), the lamps' material pulsed in `sync`.
- [ ] Commit.

### Task 4: Docs and verification

- [ ] Spec §1 sizes "about 900 long", "Left to the builder" range, "Built: PR 1 rework" subsection.
- [ ] Backlog section: frame rate re-check with Shift+H; deferred minors.
- [ ] Full suite; browser check on a build served on 5204; screenshots.
