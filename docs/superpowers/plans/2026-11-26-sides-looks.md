# Sides: the looks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each side (Compact, Hegemony, rogues) builds the shared raider roles in its own shape and paint when the
ship generator is given a side; with no side, nothing changes.

**Architecture:** A new `src/gen/sidekits.js` holds the two shape kits (Compact, Hegemony) and the rogue mixer, plus
one side frame per shared raider role that lays the role's working parts (guns, mounts, pivots, maw, emitter) out as
today's role does and dresses them with a kit. `planShip` is split so the sizing/scaling half (`finishPlan`) is shared.
A new `src/gen/sidepaints.js` holds the side paints, apart from `palettes.js` (which the PR 1 session edits). The
world builds a raider in `sim.raiderSide`'s look when it is set; a debug key cycles it.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-26-sides-design.md` §4.

## Global Constraints

- Sides: `'compact'`, `'hegemony'`, `'rogue'` (`SIDES`). The Bloom and the crystal faction are untouched.
- Shared raider roles (`SIDE_ROLES`): dart, strafer, rammer, sniper, minelayer, frigate, shielder, gunboat,
  pulsedrone, scavenger, buzzsaw (the roles of `MIXES` in `sim/run.js`). Bosses, their parts, ground targets, the
  relay, tender and freighter keep today's look (ruling: the spec's "shared roles" are the wave roles).
- Compact paint: ivory body `0xdcd8cc`, azure accent `0x2f6db5`, pale blue engines. Hegemony: graphite body
  `0x3a3f47` / `0x565d68`, bronze accent `0xc8964a`, amber engines. Rogue: black body `0x1c1d21`, hazard yellow accent
  `0xffd23a`, red bounty-ring mark.
- Eyes, cores, nozzle-less lights and the rim keep the role's `TYPE_COLORS` colour (`glow`, `rim`); a side sets only
  `body`, `accent`, `dark`, `patch`, `mark` and `engine` (the engine sprite and the nozzle disc).
- No side ⇒ `planShip` and `pickPalette` draw exactly as today (every existing test holds unchanged).
- Do not touch `src/gen/palettes.js` player/ally palettes, `src/sim/progress.js`, `src/sim/run.js`, the hangar UI.
- Original shapes: no wedge capital ships, no four-wing fighters, no ball cockpits.

## Review Focus

- A side-built role must keep the role's working contract: gun count and pivots (gunboat: two deck domes + one belly,
  frigate: one pod mount with two launch points), mounts (buzzsaw's buzzblade), `maw` (scavenger), the rammer's spike
  and core, the shielder's and pulse drone's glowing core. Test: `side frames keep each role's working parts`.
- A side gunboat's domes sit on its hull and its barrels clear its deck and other dome: run the pivotplans geometry
  checks over side gunboats too.
- Every side part fits in the radius, uses a known shape/material, mirrored parts off the centre line, plates simple
  polygons: run shipplan's shape tests over side plans too.
- Rogues really mix: over many seeds a rogue role uses both kits' parts. Test: `rogues mix both kits`.
- The debug key cycles only newly spawned raiders and marks the run assisted; creatures spawned meanwhile keep their
  look. Test in world: `a raider side builds raiders, not creatures`.

---

### Task 1: Split planShip and add the side frames and kits

**Files:**
- Modify: `src/gen/shipplan.js` (export helpers `halfAt`, `topAt`, `plate`, `fin`, `nacelle`, `eye`, `slit`,
  `shockEmitter`, mounts `GUNBOAT_MOUNT`, `BELLY_MOUNT`, `POD_MOUNT`, `KICKS`, `BUZZ_SAW`, `UPRIGHT`; split
  `planShip` into pick + `finishPlan(rng, role, built, radius, loadout)`)
- Create: `src/gen/sidekits.js`
- Test: `tests/sidekits.test.js`

**Interfaces:**
- Produces: `SIDES`, `SIDE_ROLES` (Set), `planSideShip(rng, role, side) -> plan` (same plan shape as `planShip`;
  throws for a role not in `SIDE_ROLES` or an unknown side). Each side plan's `design` is `<side>-<role>` (rogue
  `rogue-<role>`); every side-kit part carries `kit: 'compact' | 'hegemony'` on the parts the kit dressed.
- Kit API (internal): `kit.hull(r, {L, W, H})`, `kit.wings(r, {span, z, chord, y})`, `kit.prow(r, {z, W, H})`,
  `kit.engine(parts, at, rad, len)`, `kit.trim(...)`; Compact blades/rings/stripes, Hegemony slabs/terraces/prongs.

- [ ] Tests: deterministic per seed; radius in role range; all parts fit radius; known shapes/materials (+ `mark`,
  `engine`); mirrored off centre line; plate outlines simple; nose forward; working parts kept (gun counts equal the
  default role's, gunboat 3 pivots/6 guns with belly mount, frigate pod pivot guns [0,1], buzzsaw buzzblade mount,
  scavenger maw, rammer spike+glow core, an eye/core glow on each); rogue mixes both kits over 20 seeds and carries a
  `mark` ring; a side plan differs from the default.
- [ ] Run `node --test tests/sidekits.test.js` → fail; implement; pass; run `tests/shipplan.test.js` unchanged → pass.
- [ ] Commit.

### Task 2: Side paints and the renderer's engine and mark materials

**Files:**
- Create: `src/gen/sidepaints.js` — `pickSidePalette(rng, side, role)`: a palette of the side's (clean finish, glare
  0.55) with `glow`/`rim` the role's type colour.
- Modify: `src/render/ships.js` — `materialsFor` adds `engine` (basic, `palette.engine ?? palette.glow`) and `mark`
  (painted `palette.mark ?? palette.accent`); engine sprites/flames use `palette.engine ?? palette.glow`.
- Test: `tests/sidekits.test.js` (paints), `tests/shipplan.test.js` MATERIALS set.

- [ ] Tests: each side's palette carries the spec's hexes; glow and rim equal the role's type colour; engine is the
  side's; default palettes unchanged.
- [ ] Implement; pass; commit.

### Task 3: The world builds raiders in a side's look; the debug key

**Files:**
- Modify: `src/sim/world.js` `addEnemy` — `sim.raiderSide` (null) chooses `planSideShip`/`pickSidePalette` for a
  `SIDE_ROLES` role.
- Modify: `src/main.js` — `KeyY` cycles `sim.raiderSide` through none / compact / hegemony / rogue, says it, marks
  the run assisted; a `DEBUG_KEYS` line.
- Test: `tests/world.test.js`.

- [ ] Test: with `sim.raiderSide = 'hegemony'`, a spawned dart's design is `hegemony-dart` and its palette body the
  Hegemony's; a jelly spawned meanwhile keeps its creature look; with null, today's design.
- [ ] Implement; pass; commit.

### Task 4: Spec Built section, browser check, full suite

- [ ] Add "Built: looks" to the spec (what was built, rulings, the debug key for the sides-in-the-sim PR to wire
  from the sector holder without removing).
- [ ] `npm test` green; build and serve on 5192; screenshot each side's dart, gunboat, frigate.
- [ ] Commit.
