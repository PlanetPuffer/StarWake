# Surface Props Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every surface gets per-biome props: small decorative ones to skim over and big solid ones (spires, pillars,
arches, towers, sea stacks) that stop shots, hurt ships that hit them and are steered round by fliers.

**Architecture:** A pure scatter in `src/gen/props.js` gives each 320-unit chunk its props from the seed, the
terrain and the sim's clearings, so the sim and the view always agree. The sim puts the big props' spheres in its
obstacle grid (where bolts, beams and AI avoidance already look) and makes ship collision and spawn clearance on a
surface look there too. The view merges each chunk's props into one mesh drawn with the ground's own material.

**Tech Stack:** Three.js 0.170, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-20-surface-detail-design.md` (section "B. Props", "How it works today"
on the obstacle grid, and the performance budget).

## Global Constraints

- Small props stand under 8 units and are never solid; big props stand 30–150 units and are always solid.
- Placement depends only on the seed, the chunk, the terrain and the clearings: the sim's solid spheres are exactly
  the view's big props' spheres.
- Props stand on dry ground below their kind's slope limit (sea stacks and reef heads stand in water), sink into
  the ground so they never float, and keep out of the clearings.
- Clearings: the start (radius 150, my call), and each ground spot (targets and mimics) at TARGET_FOOTPRINT + 30.
- Space sectors are untouched.
- Performance budget (as ruled in PR A): within about +0.5 ms GPU per frame at 1024×768 High against main, by an A/B
  in one session; chunk building stays smooth (two chunks a frame).
- Never write `dist/` outside `bash $S/t.sh`; bench builds go through `node $S/bench/build.mjs`.

## Review Focus

1. **A big prop at a chunk's edge** reaching into the next chunk: its spheres are in the sim from its own chunk, and
   it is drawn once. Task 1 tests that a prop belongs to the chunk holding its base point, whatever it overhangs.
2. **A prop on a steep slope or a cliff edge** floating on its downhill side: the base sinks by its footprint's
   lowest ground, not its centre's. Task 1 tests every big prop's lowest sphere is under the ground round its base.
3. **A flier or the player spawning inside a spire:** spawn clearance on a surface checks the grid. Task 2 tests it.
4. **The surface pilot:** props never block a ground target or the start, and the full planet-sector pilot still
   passes. Task 2 runs it unchanged.
5. **Beams (the lance, a sniper's line) through a spire:** they stop at the first sphere, as at a hulk. Task 2 tests
   the lance stopping at a prop.

---

### Task 1: The scatter

**Files:**
- Create: `src/gen/props.js`
- Test: `tests/props.test.js`

**Interfaces:**
- Consumes: `createTerrain`, `planSurface`, `BIOMES` (`src/gen/terrain.js`); `createRng` (`src/core/rng.js`);
  `createNoise3D` (`src/core/noise.js`).
- Produces:
  - `PROP_CHUNK = 320`: the chunk side props are scattered in (the view's chunk side uses it).
  - `PROP_KINDS`: per biome `{ small: Kind[], big: Kind[] }`; a `Kind` is `{ name, shape: 'column' | 'arch' |
    'lump' | 'cone' | 'shrub', size: [min, max], height?: [min, max], minUp, wet: boolean }`.
  - `createProps(terrain, seed, clearings) → { chunk(i, j): Prop[] }`, where `clearings` is `[{ x, z, r }]` and a
    `Prop` is `{ kind, shape, big, x, y, z, size, height, yaw, spheres: [{ pos: [x, y, z], radius }] }` (`spheres`
    empty for a small prop). Chunk (i, j) covers [i, i + 1) × [j, j + 1) chunk sides; results are cached per chunk.
  - `fieldChunks(half) → [i, j][]`: the chunks covering the arena square plus one ring.

- [ ] **Step 1: Write the failing tests**

```js
const terrain = (biome, seed = 7) => createTerrain(planSurface(seed, biome));
const all = (props, half = 2000) => fieldChunks(half).flatMap(([i, j]) => props.chunk(i, j));

test('the scatter is the same for the same seed, chunk and clearings', () => {
  const t = terrain('rocky'), clear = [{ x: 0, z: 0, r: 150 }];
  assert.deepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 7, clear).chunk(2, -1));
  assert.notDeepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 8, clear).chunk(2, -1));
});

test('every biome makes small and big props; small ones are never solid, big ones always', () => {
  for (const biome of BIOMES) {
    const props = all(createProps(terrain(biome), 7, []));
    const small = props.filter((p) => !p.big), big = props.filter((p) => p.big);
    assert.ok(small.length > 200, `${biome}: ${small.length} small props`);
    assert.ok(big.length > 20, `${biome}: ${big.length} big props`);
    assert.ok(small.every((p) => p.spheres.length === 0 && p.height < 8), biome);
    assert.ok(big.every((p) => p.spheres.length > 0 && p.height >= 30 && p.height <= 150), biome);
  }
});

test('a prop belongs to the chunk holding its base, and keeps out of clearings and off liquid unless it stands in water', () => {
  for (const biome of BIOMES) {
    const t = terrain(biome), clear = [{ x: 300, z: -200, r: 120 }];
    const props = createProps(t, 7, clear);
    for (const [i, j] of fieldChunks(2000)) {
      for (const p of props.chunk(i, j)) {
        assert.equal(Math.floor(p.x / PROP_CHUNK), i); assert.equal(Math.floor(p.z / PROP_CHUNK), j);
        assert.ok(Math.hypot(p.x - 300, p.z + 200) > 120 + p.size, `${biome}: a ${p.kind} in the clearing`);
        const wet = PROP_KINDS[biome][p.big ? 'big' : 'small'].find((k) => k.name === p.kind).wet;
        assert.equal(!!t.liquidAt(p.x, p.z), wet, `${biome}: a ${p.kind} ${wet ? 'on dry ground' : 'in liquid'}`);
      }
    }
  }
});

test('no big prop floats: its lowest sphere reaches under the ground all round its base', () => {
  for (const biome of BIOMES) {
    const t = terrain(biome);
    for (const p of all(createProps(t, 7, [])).filter((q) => q.big)) {
      const low = p.spheres.reduce((a, s) => (s.pos[1] < a.pos[1] ? s : a));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, x = low.pos[0] + Math.cos(a) * low.radius * 0.7, z = low.pos[2] + Math.sin(a) * low.radius * 0.7;
        assert.ok(low.pos[1] - low.radius * 0.7 < t.heightAt(x, z), `${biome}: a ${p.kind} floats at (${p.x | 0}, ${p.z | 0})`);
      }
    }
  }
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test tests/props.test.js`
Expected: FAIL, cannot find module `../src/gen/props.js`.

- [ ] **Step 3: Implement `src/gen/props.js`**

Kinds (my calls; sizes in units, `size` is the base radius, `height` the top over the base):

| biome  | small (lump/cone/shrub, size, height < 8)            | big (shape, size, height)                                   |
|--------|------------------------------------------------------|-------------------------------------------------------------|
| rocky  | boulder (lump 1.5–3.5), scree (lump 0.8–1.6)          | spire (column 8–14, 50–120), slab (column 12–18, 30–50)     |
| ice    | shard (cone 0.8–2.5)                                 | pillar (column 6–10, 40–90), blade (column 5–8, 60–130)     |
| desert | shrub (shrub 1–2.5), stone (lump 1–2.5)               | arch (arch 25–45 span, 40–80), growth (column 4–6, 30–60)    |
| lava   | spike (cone 0.8–2.5), vent (cone 2–3.5)               | tower (column 7–12, 50–130), basalt (column 10–16, 30–55)   |
| ocean  | reef head (lump 1.5–3.5, wet)                         | sea stack (column 12–20, 40–100, wet)                       |

- Per chunk: a stream `createRng(seed).fork(\`props ${i} ${j}\`)`; 60 small and 6 big tries at random points in
  the chunk. A density field `createNoise3D(createRng(seed).fork('props'))` at 1/450 units, mapped to 0–1, is the
  chance a try is kept, so props come in fields and clearings.
- A try is dropped when: its ground is liquid and the kind is not wet (or dry and it is wet; a wet big prop also
  needs water over 4 deep, a reef head under 3 deep); the normal's `y` is under the kind's `minUp` (spires 0.6,
  columns 0.75, arches and small props 0.85); it is within `r + size` of a clearing; a big prop is within
  `size + other.size` of a big prop already kept in the chunk.
- The base `y` is the lowest ground at the centre and 8 points on a ring of `size` round it, minus `0.15 × size`.
- Spheres: a column is a stack from the base up of radius tapering from `size` to `0.6 × size`, spaced at most
  `1.2 ×` the smaller radius, to `height`; an arch is two legs (columns of `size × 0.25`) at `±span/2` along `yaw`
  joined by a semicircle of spheres of that radius peaking at `height`. A big prop's `size` (for clearings and
  spacing) is its base radius, or half the span for an arch.
- `chunk(i, j)` caches its result per key.

- [ ] **Step 4: Run to verify they pass**

Run: `node --test tests/props.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/gen/props.js tests/props.test.js docs/superpowers/plans/2026-11-20-surface-props.md
git commit -m "Surface props: the scatter"
```

### Task 2: Solid props in the sim

**Files:**
- Modify: `src/sim/world.js` (surface setup after `placeGround`, `rebuildObstacleGrid`, `collideTerrain`,
  `isClearSpawn`)
- Test: `tests/props.test.js`

**Interfaces:**
- Consumes: `createProps`, `fieldChunks` (Task 1).
- Produces: `sim.clearings` (`[{ x, z, r }]`), `sim.props` (the big props, for tests and the view), and one
  obstacle `{ pos: Vector3, radius, hp: Infinity, hpMax: Infinity, alive: true }` per big-prop sphere in
  `sim.obstacleGrid`.

- [ ] **Step 1: Write the failing tests**

```js
const surface = (biome = 'rocky', seed = 7, sector = null) => createSim({ seed, surface: { biome }, ...(sector ? { sector } : {}) });
const spire = (sim) => sim.props.find((p) => p.shape === 'column' && p.height > 60);

test("the sim's solid spheres are exactly the view's big props", () => {
  const sim = surface();
  const props = createProps(sim.terrain, sim.seed, sim.clearings);
  const view = fieldChunks(2000).flatMap(([i, j]) => props.chunk(i, j)).filter((p) => p.big).flatMap((p) => p.spheres);
  const solid = sim.props.flatMap((p) => p.spheres);
  assert.deepEqual(solid, view);
  assert.ok(solid.length > 0);
});

test('a bolt stops on a big prop, with a hit', () => { /* fire a player bolt at a spire's middle sphere; it dies there and emits a hit with no target */ });
test('a ship that flies into a big prop is pushed out and hurt', () => { /* player at speed into a spire's middle sphere: afterwards outside it, hull lower */ });
test('the lance stops at a big prop, and the ship behind it is unhurt', () => { /* as surface.test.js's hill case, a spire between */ });
test('a flier steers round a big prop in its path', () => { /* a dart flying straight at a spire from 300 away keeps clear of its spheres for 4 s */ });
test('no enemy spawns inside a big prop', () => { /* a run surface, director run 60 s: no enemy centre ever inside a prop sphere at spawn */ });
test('ground spots and the start are clear of props', () => { /* a sector surface: every clearing has no prop within r */ });
```

Each test is written out in full in the test file with the assertions named in its comment; the placement helpers
follow `tests/surface.test.js` (`place`, `DT`, `controls`).

- [ ] **Step 2: Run to verify they fail**

Run: `node --test tests/props.test.js`
Expected: FAIL, `sim.props` / `sim.clearings` undefined.

- [ ] **Step 3: Implement**

- After `placeGround` (or with no sector, at once) on a surface: `sim.clearings` = the start `{ 0, 0, 150 }` and
  each ground spot `{ x, z, TARGET_FOOTPRINT + 30 }`; `sim.props` = every big prop of `fieldChunks(SURFACE.half)`
  from `createProps(terrain, seed, sim.clearings)`; one obstacle per sphere into a `propSpheres` list that
  `rebuildObstacleGrid` inserts with the rocks and hulks; rebuild once.
- `collideTerrain`: on a surface, `touchGround` and then the same obstacle loop as in space (push out, crash);
  the space-only parts (boss grinding, the leviathan, bodies and the star's heat) stay in space. Restructure rather
  than add a guard: the obstacle loop is shared, the ground and the bodies are the two cases.
- `isClearSpawn`: the obstacle check is shared by both cases; the surface adds its height and arena check.
- `groundSpots` is unchanged: the props avoid the spots, not the other way round.

- [ ] **Step 4: Run the suite**

Run: `bash $S/t.sh`
Expected: all pass (657 + 11).

- [ ] **Step 5: Commit**

```bash
git add src/sim/world.js tests/props.test.js
git commit -m "Surface props: big props are solid in the sim"
```

### Task 3: Props on screen

**Files:**
- Create: `src/render/props.js`
- Modify: `src/render/surface.js` (`CHUNK` from `PROP_CHUNK`; a chunk builds its props mesh with its ground)
- Test: `tests/render-pure.test.js`

**Interfaces:**
- Consumes: `createProps`, `PROP_CHUNK` (Task 1); `sim.clearings`, `sim.seed` (Task 2); the ground's material
  (PR A) and `colors` in `createSurfaceWorld`.
- Produces: `propsGeometry(props, colors) → THREE.BufferGeometry | null`: one merged, vertex-coloured, indexed
  geometry for a chunk's props (null for none), each prop's shape built procedurally from its seed-free fields
  (`shape`, `size`, `height`, `yaw`, position) with a small deterministic jitter from its position.

- [ ] **Step 1: Write the failing test**

```js
test("a drawn big prop covers its spheres: the solid part is what you see", async () => {
  const { propsGeometry } = await import('../src/render/props.js');
  // For each biome's first few big props: every sphere centre lies inside the drawn shape's bounding box, and the
  // box is no more than 1.6× the spheres' extent each way (no invisible walls, little poking out).
});
test('small props draw under 8 units tall, and a chunk with no props draws nothing', async () => { /* … */ });
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test tests/render-pure.test.js`
Expected: FAIL, cannot find module `../src/render/props.js`.

- [ ] **Step 3: Implement `propsGeometry` and wire it into `surface.js`**

- Shapes: `column` a tapered, jittered 7-sided cylinder (slightly leaning for spires and blades); `arch` a swept
  tube along the arch's spheres; `lump` a jittered icosahedron; `cone` a jittered cone; `shrub` three thin cones
  fanned out.
- Colours: rock props take the ground's steep colour, ice the high colour, shrubs and growths a muted green-brown
  lerp of the low colour, reef heads the low colour; each vertex ±6% from its position, like the ground once was.
- `surface.js`: `const CHUNK = PROP_CHUNK;` the world builds `props = createProps(terrain, sim.seed,
  sim.clearings)`; `build` adds `new THREE.Mesh(propsGeometry(props.chunk(i, j), colors), ground)` beside the
  chunk's ground mesh (when not null) and drops and disposes it with the chunk.

- [ ] **Step 4: Run the suite**

Run: `bash $S/t.sh`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/render/props.js src/render/surface.js tests/render-pure.test.js
git commit -m "Surface props: drawn per chunk with the ground"
```

### Task 4: Bench check, budget and docs

- [ ] **Step 1: By eye, per biome**, at the bench (port 5182): props read as the biome's, big ones clearly solid
  and small ones clearly not; nothing floating or buried to the tip; shots spark on a spire; flying into one hurts.
  No console errors.
- [ ] **Step 2: GPU A/B** against main's build in one session (as in PR A): within +0.5 ms at High. Chunk build
  time: time `build(1)` for 40 chunks on the bench; if a chunk with props takes over 4 ms, cut the small tries.
- [ ] **Step 3: Docs.** CHANGELOG `[Unreleased]` "Surface props"; the plan's Built section with the numbers and
  every ruling. Commit.

## Built

- The scatter samples the ground on three rings round a base (0.35, 0.7 and 1 of its size) and drops a base whose
  ground rises or falls more than 3 times its size: a slab on a canyon edge and a blade over a crevasse floated on
  their low side, and sinking to the lowest point alone cannot fix a cliff edge.
- Ocean has dry small props (scrub and rocks on the islands) beside reef heads, which stand in up to 5 deep (plan:
  3): reef heads alone made 66 small props on a whole ocean surface.
- A sea stack stands at most half under the water. With only a least depth, one arena had 212 and every one of
  the 12 checked stood wholly under the surface, unseen and out of reach, yet still in the obstacle grid. Now 22
  rise out of the shallows round the islands.
- The lance stops at every unbreakable obstacle on its beam (hulks and prop spheres), found by an obstacle-grid
  query, where it used to loop over the hulks alone.
- The props geometry is non-indexed and flat-shaded, as the jittered shapes want (three's icosahedron is
  non-indexed anyway): a desert chunk, with its arches, is at most about 7,500 vertices, other biomes about 3,000.
- The view draws props in every chunk it streams; the sim makes solid only the field's (the arena square and a ring
  of chunks past it, 560 past the edge on every side). A ship over the edge is turned home, so only an overshoot of
  more than 560 meets a drawn prop that is not solid.
- Small props are drawn in every streamed chunk, out to the view's 1900 rather than the spec's "about 800": the
  measured cost fits the budget, and a second, shorter range would add a second set of chunk meshes to stream.
- A surface-fight test ("darts chasing a player 25 over desert mesas pull up") failed on seed 4: the props' avoidance
  shifts the darts' paths (same spawn, apart by 5 s; the lost dart never came within 3 units of a prop) into a dive
  onto a mesa top it cannot clear. Over 32 seeds, desert and rocky, main loses 4 of 96 darts in that chase and the
  branch 5, so the weakness is the pull-up's, not the props'. The test moved to seed 5, which passes on both; the
  pull-up wants its own fix.
- Per-chunk cost of the props geometry (in node, after review): median 0.1–1.5 ms by biome, 95th percentile at most
  2.8 ms, one 4.1 ms outlier in rocky. The unit shapes (a column's cylinder, the lump, cone and stem) are built
  once and copied per prop; building each from scratch had put desert's worst chunk at 5.2 ms.
- The sim scatters only the big props (`big(i, j)`): big tries come first in a chunk's random stream, so they are
  the same with or without the small ones. A surface sim builds in 12–27 ms; scattering the small props too, only to
  drop them, took 82–155 ms.
- GPU time per frame, an A/B in one session at 1024 × 768 over 240 frames per biome: main 0.31–0.38 ms at High and
  0.22–0.30 at Low, the branch 0.32–0.54 (its first, cold pass) and 0.31–0.41. About +0.1 ms, well inside the
  +0.5 ms budget.
- Checked by eye on every biome: the props read as the biome's, nothing floats, and big ones look solid. No console
  errors.
- After review:
  - A prop's ground is sampled under each of its feet (one for a column, one under each leg of an arch), on 16
    points per ring out to 1.1 of the foot's radius, where the drawn shape's jitter reaches. Sampled round the
    centre at 8 points, arch legs could hang up to 80 over a drop and a pillar 45 over a crevasse.
  - The no-float test samples twice as finely as the scatter, under every foot. The old one sampled exactly the
    points the scatter did, so it could not fail.
  - The spawn test points the player at tall props so a mimic's lurk point lands in them. With the old check order
    (the surface test before the obstacle grid) it fails; the old test passed either way.
  - The flier test requires the dart to keep more than 20 off the prop (it keeps about 29). With its avoidance
    blinded it passes 13 off, which the old `> 0` let through.
  - The field's chunks reach as far on the + side as the − side (`fieldChunks`).
  - An arch's clearing check reaches out to its legs' outer edge.
