# Old bosses resize 1: the carrier and the dreadnought — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The carrier and the dreadnought at about 1.6× their radius, their mounted parts with them, their fight
distances kept, and a real detail pass on both hulls and their bays, vents and batteries.

**Architecture:** `planShip` already scales a design's parts, boxes, mounts, emitter and pivots to the role's
radius, so the size-up is `ROLE_RADIUS` plus the mounted parts' own sizes (a turret planned at a share of its
host's radius through the mount's existing `size`). The distances measured from the boss's centre grow by the
hull's growth. The detail parts are drawn from `r.fork('detail')`, which leaves the design's existing draws, and so
each look's designs and radius, as they were.

**Tech Stack:** plain ES modules, Three.js 0.170, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-27-old-bosses-resize-design.md`

## Global Constraints

- Carrier 61–70, dreadnought 70–80, hangar 8–9.6, vent 6.4–7.4, broadside 5.1–5.8; a carrier's turret at 0.0625 of its
  host's radius, a dreadnought's at 0.055 (each its old proportion; see the spec's "Built: PR 1"); a ringfort's turrets
  keep 2.4–2.8.
- Phase ranges: carrier 445/445/325, dreadnought 510/510/390; `SALVO_REACH` 680; `BEAM_WIDTH` 6.4; the drawn beam's
  glow 4.8 and core 1.3; the beam tower's drawn widths stay 1.8 and 0.48.
- Unchanged: `BEAM_RANGE`, `TURRET_RANGE`, `BROADSIDE_RANGE`, `BOSS_AHEAD`, `BOSS_EDGE`. (`BEAM_TRACK` was retuned 55 → 52 in
  the build: see the spec's "Built: PR 1".)
- The dreadnought harness bands (`tests/dreadnoughtfight.test.js`) pass unchanged. If one breaks, retune a distance
  or a rate, never the band.
- Detail parts take no draws from the design's own stream (`r.fork('detail')` only), sit inside the hull's present
  reach, and never use a kind in `STRUCTURE` for a rotated part (hit boxes ignore rotation).
- The turret's design is the ringfort's too: it is not re-detailed here.

## Review Focus

1. A rotated detail part of a structural kind would get a hit box at the wrong angle: every structural part stays
   unrotated (pinned by `checkBoxes`, which samples unrotated shapes; the test below also asserts no `rot` on them).
2. A detail part reaching past the hull would shrink the whole boss inside its radius: the test pins the hull's world
   length at 1.5× its old length or more.
3. The batteries' and turrets' aimed-gun pivots (PR #110) must still line up with their parts at the new size:
   `tests/pivotplans.test.js` and `tests/aimedguns.test.js` stay green.
4. Fighters launched from a bigger bay leave from its mouth and clear the hull: `tests/hangar.test.js` and the
   carrier's launch test stay green.
5. A boss arriving at 600 with an 80 hull must not arrive overlapping the player or the arena's edge: the existing
   spawn tests and the hyperspace tests stay green.

---

### Task 1: The sizes

**Files:** `src/gen/shipplan.js` (`ROLE_RADIUS`, the carrier's and dreadnought's turret mounts), `tests/shipplan.test.js`,
`tests/dreadnought.test.js` (the pinned radii), `tests/carrier.test.js`.

- [ ] Failing tests: `ROLE_RADIUS` pins the new ranges; a carrier's and a dreadnought's turrets are planned at
  `TURRET_SHARE` (0.0625) of the host's radius (from `bossParts`), a ringfort's at 2.4–2.8; the pinned dreadnought radii
  map onto the new range as `70 + (old − 44) × 10 / 6`.
- [ ] Implement: the ranges, and `size: TURRET_SHARE` on the four turret mounts of each design.
- [ ] Run the three test files; commit.

### Task 2: The distances

**Files:** `src/sim/boss.js` (`BOSS_PHASES`, `BEAM_WIDTH`), `src/sim/ai.js` (`SALVO_REACH`), `src/render/lines.js`,
tests beside them.

- [ ] Failing tests: the phase ranges and `BEAM_WIDTH` as in Global Constraints; the dreadnought's drawn beam is 4.8
  and 1.3 across, a beam tower's 1.8 and 0.48 (through `raiderLines` with a recording `lines`).
- [ ] Implement; `lines.js` gets the tower's own `TOWER_GLOW_WIDTH` and `TOWER_CORE_WIDTH`.
- [ ] Run `tests/dreadnought.test.js tests/carrier.test.js tests/lines.test.js tests/dreadnoughtfight.test.js`; commit.

### Task 3: The carrier's detail pass

**Files:** `src/gen/shipplan.js` (`carrierDesign`, `hangarDesign`), `tests/carrier.test.js`.

- [ ] Failing tests, over 30 looks: each design has at least 2.5× its old 31 parts (≥ 78); its hull's world length is at
  least 1.5× the old (≥ 90; it was 60–67); it has plating (`plate`), panel seams (`seam`), at least 16 lit windows, an
  antenna mast with a crossbar and a dish, and beacons; no structural part is rotated; a bay has ribs and landing
  lights. `checkBoxes` stays green.
- [ ] Implement from the spec's carrier list.
- [ ] Run `tests/carrier.test.js tests/shipplan.test.js tests/hangar.test.js`; commit.

### Task 4: The dreadnought's detail pass

**Files:** `src/gen/shipplan.js` (`dreadnoughtDesign`, `ventDesign`, `broadsideDesign`), `tests/dreadnought.test.js`.

- [ ] Failing tests as Task 3's, with its old 33 parts (≥ 83) and hull length (≥ 84; it was 56–63); the monitor's
  barrel banded with accelerator rings; a vent has heat fins; a battery's guns and pivot are unchanged in count.
- [ ] Implement from the spec's dreadnought list.
- [ ] Run `tests/dreadnought.test.js tests/broadside.test.js tests/pivotplans.test.js tests/aimedguns.test.js`; commit.

### Task 5: Fights, re-pins, docs

- [ ] Full `npm test`. Re-pin traces that moved only because the boss is bigger (the distress test's carrier traces), with
  a line on why.
- [ ] Harness tables before and after into the spec's "Built: PR 1"; CHANGELOG `## [Unreleased]`; encounters entry only
  if it names a size.
- [ ] Fresh review, fixes, full `npm test`, rebase, merge.
