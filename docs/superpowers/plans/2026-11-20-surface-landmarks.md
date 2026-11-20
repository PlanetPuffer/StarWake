# Surface Landmarks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every surface has one landmark, a tall indestructible place you can see across the map and fight round:
a crashed capital ship on rock, a giant ribcage on ice, obelisks round a broken arch in the desert, a derelict
mining rig over the lava, a ruined platform on stilts in the sea.

**Architecture:** `src/gen/landmarks.js` plans the landmark from the seed on the levelled terrain (pure, like
`sites.js`): its kind, where it stands, and the spheres it is solid with. The sim puts those spheres in the obstacle
grid as unbreakable cover (like a big prop's) and keeps props off it with a clearing; `src/render/landmarks.js`
draws it from the same plan, the rocky wreck with the space hulks' own `hulkGeometry`.

**Tech Stack:** Three.js 0.170, plain ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-surface-detail-design.md`, section C, "Landmark" (the sites, also
section C, merged before this as their own PR).

## Global Constraints

- One landmark on every surface, in a run or not; space sectors are untouched.
- 150–300 units tall, standing 800–1500 from the start, clear of every site's pad and rim, and of the start's
  clearing.
- Indestructible cover: its spheres are unbreakable (`hp: Infinity`) in the obstacle grid. Bolts stop on it, the
  lance stops at it, ships that hit it are hurt, fliers steer round it. It pays nothing.
- Per biome (the spec's calls): **rocky** a crashed capital ship half buried, from `planHulks`' shape and
  `hulkGeometry`; **ice** a giant creature's ribcage; **desert** a ring of obelisks round a broken arch; **lava** a
  derelict mining rig on legs over the lava; **ocean** a ruined platform on stilts out in the sea.
- Nothing floats: whatever rests on the ground (or the lava's or sea's floor) reaches into it.
- Determinism: the sim and the view see the same landmark.
- Performance: within about +0.5 ms GPU per frame at High, by an in-place A/B (drawn against hidden).

## Review Focus

1. **A landmark over a site or the start:** the spheres keep out of every pad and rim. Task 1 tests every sphere
   against every site and the start.
2. **A rig or platform whose legs float over a deep spot:** each leg reaches the floor under the liquid. Task 1
   tests every leg's lowest sphere is under the ground there.
3. **A landmark that blocks the only way to a target:** it stands clear of the sites, so a site's approach is never
   behind it inside 145 of the site. Task 1 tests the distance.
4. **The lance or a sniper beam through a landmark:** stops at its first sphere, like a hulk. Task 2 tests a bolt;
   the lance and beams share the obstacle-grid stop already tested for props.
5. **A drawn landmark that does not match what the sim meets:** the render test checks it both ways, as the sites'
   review found a box test cannot: no drawn point stands more than 1 outside the spheres, and no point of a sphere
   above the ground stands more than a quarter of its radius (at least 1.5) from what is drawn.

---

### Task 1: Planning the landmark

**Files:** Create `src/gen/landmarks.js`. Test: `tests/landmarks.test.js`.

**Interfaces:**
- Consumes `createTerrain` (levelled), `PAD_RADIUS`/`PAD_RIM` from `sites.js`, the hulk chain shape from `hulks.js`
  (`HULK_SPACING`).
- Produces `planLandmark(terrain, seed, { start, sites }) → { kind, x, z, height, reach, bars, orbs, wreck,
  spheres: [{ pos: [x, y, z], radius }], legs: [{ x, z }] }`: `kind` one of `wreck`, `ribcage`, `obelisks`, `rig`,
  `platform`. Everything but the wreck is built of `bars` (`{ a, b, r0, r1, trim }`: a round bar from point a to
  point b, radius r0 to r1) and `orbs` (`{ c, r, trim }`); `wreck` is a hulk (`{ seed, pieces }`, as `planHulks`
  makes) for the rocky kind and null otherwise. `spheres` come from all three: a bar's run along it a local radius
  apart, each √1.25 of it out, so the bar drawn inside is covered and covers them. `reach` is how far its spheres
  reach out from its centre; `legs` the points that rest on the floor.
- The shapes (my calls): **wreck** one hulk piece rising from its buried bow, sometimes a broken-off stern lying
  beside it; **ribcage** a spine arched along the ground with paired ribs down to it, and a skull; **obelisks** a
  broken arch on two pillars in a ring of obelisks, some leaning or fallen; **rig** a deck frame on four legs, a
  derrick over it, a drill pipe into the lava and a crane boom; **platform** a deck frame on stilts with one
  corner sunk, a control tower with a mast, and a flare boom.
- The spot (my calls): the most level (or, for a rig or platform, the most wet) of the candidates in the ring that
  keep every sphere 200 from every site's centre, a rig's and platform's centre over the liquid.

- [x] **Step 1: Failing tests:** deterministic; one per biome, of its kind; 800–1500 from the start; height
  150–300 (its spheres' top over the ground at its centre); every sphere clear of every site's pad and rim and of
  the start's clearing; every leg's lowest sphere under the floor there (ground, or the floor under the liquid);
  a rig's or platform's centre over the liquid, every other kind's on dry ground.
- [x] **Step 2–4:** FAIL, implement, PASS. **Step 5:** commit "Surface landmarks: planning".

### Task 2: The landmark in the sim

**Files:** Modify `src/sim/world.js`. Test: `tests/landmarks.test.js`.

**Interfaces:** Produces `sim.landmark` (the plan, or null in space). Its spheres join `propSpheres` (unbreakable
rocks); a clearing (`reach`) keeps props off it, and the mimics' ground spots keep out of every clearing.

- [x] **Step 1: Failing tests:** a surface sim has its landmark, in a run and out of one, and space has none; a
  player bolt stops on it and it stands; a ship flown into it is hurt and pushed out; no big prop overlaps it; the
  planet-sector pilot still passes (the existing suite).
- [x] **Step 2–4:** FAIL, implement (plan after the sites, before the props), PASS. **Step 5:** commit.

### Task 3: The landmark on screen

**Files:** Create `src/render/landmarks.js`; modify `src/render/view.js`. Test: `tests/render-pure.test.js`.

**Interfaces:** `landmarkGeometry(landmark) → BufferGeometry` (flat-shaded, coloured; the wreck through
`hulkGeometry`), `createLandmark(sim, root) → { dispose() }`.

- [x] **Step 1: Failing test:** every kind, planned on a real surface, is drawn within 1 of its spheres, and every
  point of a sphere above the ground is within a quarter of its radius (at least 1.5) of what is drawn.
- [x] **Step 2–4:** FAIL, implement, PASS. **Step 5:** commit.

### Task 4: Bench, budget, docs

- [x] By eye on every biome: the landmark reads from across the map, nothing floats; no console errors.
- [x] GPU in place, drawn against hidden, within +0.5 ms at High.
- [x] CHANGELOG `[Unreleased]` "Surface landmarks"; the plan's Built section. Commit.

## Built

- Every kind but the wreck is built of round bars (tapered, eight-sided) and balls. A bar's spheres run along it a
  local radius apart, each √1.25 of it out, and its ends are drawn as the domes of its end spheres, which meet the
  end face in the bar's own circle: a flat end left its sphere 0.6 of a radius past what is drawn. The fit test
  holds every kind both ways, and fails with flat ends.
- A wreck is one hulk piece rising from its bow, buried a third of its radius; half the time its stern lies beside
  it, both ends buried a quarter radius, its spheres fitted end to end at no more than a hulk's spacing (a chain of
  fixed length left one stern's far end in the air).
- A piece that lies on the ground (a stern, a fallen obelisk, a fallen piece of the arch) is kept only where it
  rests all along it, with never more than its own radius of air under it: one stern in eight bridged a canyon
  with up to 81 of air under it. A stern that would is left off, and an obelisk that would stands instead.
- The spot is the best of 48 tried 800–1500 from the start: the most level, or for a rig or platform the least dry,
  with every sphere 200 from every site's centre and 500 from the start. Lava always has some lava in that ring
  (7–20% of it), the sea most of it. Planning costs 0.5–11 ms, the ribcage the most (up to 1228 spheres).
- The landmark's spheres join the props' as unbreakable rocks; its reach is a clearing, which keeps the big props
  out and, now, the mimics' ground spots (four belt surfaces had a mimic inside it).
- By eye on every biome: each reads as its place, nothing floats, and it shows from the start through the fog;
  no console errors.
- GPU, drawn against hidden with it filling the view: the ribcage (the heaviest, 40,560 vertices) costs +0.28 ms
  at the median at High, inside +0.5; the noise is about ±0.4 with the pane in the background.
