# Planets PR 4a: the city's ground — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A sixth planet type, `city`, flyable from sector 5: paved plains with streets, blocks of round towers,
slabs and civic domes with lit windows, open plazas and avenues, an arcology landmark, and city lights from space.

**Architecture:** `city` joins `BIOMES`; its buildings come from a new `src/gen/city.js` that `createProps` hands a
city surface to, giving the same `{ chunk, big }` interface, so the sim's obstacle grid and the view's chunk
streaming take buildings unchanged. Buildings are round (cylinder towers with setbacks, stadium slabs, domes) so the
sim's spheres fit what is drawn: no box collision. Districts and domes are PR 4b; until then a city stands the
ordinary outposts.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-planets-design.md` (PR 4: The city world).

## Global Constraints

- Everything on a surface is planned from the seed as plain data the sim and view share; sim and gen stay node-testable.
- No new dependencies; no import cycles (`tests/imports.test.js`).
- City buildings don't break. The city has nothing alive: no hives or mimics on its ground and no creature fliers on its surface.
- A city planet is a descent planet only from sector 5 (`CITY_FROM = 5`); scenic planets are never cities.
- The city holds its frame rate on High as other surfaces do, and stays playable on Low.
- CHANGELOG `[Unreleased]` entry and README planets paragraph in this PR.

## Review Focus

1. A seed's sectors before 5 are unchanged by this PR (same descent planet type, same everything): the city draw is its own fork.
2. Nothing stands in an avenue: a building's footprint stays inside its block's lot.
3. The start and every clearing (sites, landmark) stay clear of buildings.
4. The sphere count of a city map stays within a budget the obstacle grid handles (≤ 16000).
5. The natural biomes' formation tests still cover exactly the five natural biomes (`WILDS`).

---

### Task 1: The city biome and planet type

**Files:** `src/gen/terrain.js`, `src/gen/scene.js`, `src/sim/run.js`, `src/sim/world.js`, `src/render/bodies.js`,
`src/render/surface.js` (BANDS), `src/gen/props.js` (PROP_KINDS.city = []), tests: `tests/terrain.test.js`,
`tests/scene.test.js` (or the file holding planSector tests), `tests/run.test.js`.

**Interfaces — produces:**
- `BIOMES` = `['rocky','ice','desert','lava','ocean','city']`; `export const WILDS` = the first five.
- BIOME.city: mean 30, ground palettes `[[0x8a8a86,0xa8a49a,0x5a5a58],[0x7e8288,0x9ea4aa,0x50545a]]`, skies
  `[[0x4a6a90,0xc0c4c4],[0x5a6680,0xd0c8b8]]`, no liquid. SHAPES.city: `30 + 18·f(n1,900,3) + 6·f(n2,250,2)`.
- `scene.js`: `export const CITY_FROM = 5`; `planSector(seed, env, { descent, sector = 0 })`: scenic planets and
  new descent planets draw from `WILDS`; then, when `descent && sector >= CITY_FROM`, a `root.fork('city')` draws
  `chance(1 / BIOMES.length)` and on a hit the descent planet becomes a city (`type: 'city'`, its palette index and
  colours from `groundPalettes('city')` drawn from the same fork), keeping its place, radius, rings and axis.
- Callers pass the sector: `run.js` `descentBiome(seed, k)` and `sectorOptions` (`run.sector`), `world.js` createSim (`sector?.number ?? 0`).
- `bodies.js`: `PLANET_TYPES.city = 6`, `ATMOSPHERE.city = 0xc8d0e0`; shader branch: grey land in its palette with
  a fine grid of blocks, and on the night side warm lights clustered where the noise says districts are.

- [ ] Tests first: `planSector(seed, null, { descent: true, sector: 4 })` never gives a city over 200 seeds;
  at `sector: 5` some do (between 8% and 28%), and every planet but a re-typed descent planet is identical to the
  `sector: 4` plan; no scenic planet is a city; `planSurface(s, 'city')` has no liquid; `createTerrain` for city
  stays within 0–80 over the arena.
- [ ] Implement; run `bash $S/t.sh`; fix the formation/props/landmark tests that loop over `BIOMES` to loop over `WILDS`
  where they test natural scenery (city has its own tests in Task 2). Commit.

### Task 2: Buildings

**Files:** create `src/gen/city.js`; modify `src/gen/props.js` (city branch), `src/gen/formations.js` (`spheresOf`
for 'tower', 'block', 'dome'); test `tests/city.test.js`.

**Interfaces — produces:**
- `export const CITY_BLOCK = 160, AVENUE = 40` — avenues run centred on every multiple of CITY_BLOCK in x and z;
  a block's lot is its square inset AVENUE/2 from each edge (120 across).
- `export function createCity(terrain, seed, clearings)` → `{ chunk(i, j), big(i, j) }` (both the chunk's buildings,
  every one `big: true` with spheres), chunk = 2×2 blocks.
- Building shapes (plain data): tower `{ kind: 'tower', shape: 'tower', x, y, z, size, height, tiers: [[r, th]…] }`
  (2–4 tiers, each 0.6–0.85 of the one under it); slab `{ kind: 'slab block', shape: 'block', x, y, z, size (half
  length), depth, height, yaw }`; dome `{ kind: 'civic dome', shape: 'dome', x, y, z, size, height: 0.55·size }`.
- A block draws (its own fork `block bx bz`): plaza (0.18), towers (1–4 in its quadrants), slab (1–2 along one axis),
  or civic (a dome and up to 2 small towers). Each building is kept with the block's density: 1 out to 1300 from the
  centre on the larger axis, falling smoothly to 0 by 2100. Heights: towers 60–220 scaled up toward the centre,
  slabs 30–80. A building is dropped where it would reach into a clearing or the ground under it varies more than 25.
- `spheresOf`: tower as a stack of chains per tier; block as a slab's rows; dome one sphere of radius `size` centred
  `size − height` under its top.

- [ ] Tests first (`tests/city.test.js`): no building's footprint reaches an avenue; every block's buildings stay in
  its lot; ≥ 12% of arena blocks are plazas or empty; blocks past 2100 hold nothing and blocks inside 1300 hold
  buildings at least 60% of the time; nothing stands in a clearing; the same seed gives the same city; spheres of
  the arena's buildings ≤ 16000; each tower's spheres reach its height (top sphere top within 2 of it) and none
  reaches past its tier's radius by more than 1; `createProps` for a city surface gives exactly createCity's chunks.
- [ ] Implement; run tests; commit.

### Task 3: Drawing the city

**Files:** `src/render/props.js` (buildings geometry), `src/render/buildings.js` (create: the building material with
lit windows), `src/render/surface.js` (buildings in their own mesh per chunk), `src/render/grounddetail.js`
(streets), tests `tests/render-pure.test.js`.

**Interfaces — produces:**
- `buildingsGeometry(props)` in `render/props.js`: towers as stacked cylinders (16 sides) per tier, slabs as the
  extruded stadium, domes as a half sphere; flat-shaded; vertex colour per building from a concrete/glass palette by hash.
- `buildingMaterial()` in `render/buildings.js`: a `MeshLambertMaterial` with vertex colours and the radial fog,
  patched so near-vertical faces show a grid of windows (floors 4 tall, bays 3 wide along the face's tangent), a
  hashed share (~45%) lit warm in the emissive, fading out where a pixel covers more than half a window.
- `GROUND_DETAIL.city` gains `streets: { block: CITY_BLOCK, width: AVENUE, asphalt: [0.2, 0.2, 0.22], line: [0.85, 0.8, 0.55] }`;
  the shader paints asphalt within width/2 of every block line and a dashed centre line; other biomes' strength 0.

- [ ] Tests first: buildingsGeometry's bounding box matches each building's spheres within 2 units; a tower's
  geometry has one cylinder per tier; `detailUniforms` for city carries the block and width; other biomes 0 width.
- [ ] Implement; run; check the bench (city surface via L): streets, buildings, windows; no console errors. Commit.

### Task 4: The arcology, and a lifeless city

**Files:** `src/gen/landmarks.js` (LANDMARKS.city = 'arcology', BUILD.arcology), `src/sim/world.js` (groundRoles:
no hive, no mimics on a city; fliers without creatures on a city), `src/gen/sites.js` (siteKind: a city's sites are
outposts), `src/ui/hud.js` if the biome name needs it, tests `tests/landmarks.test.js`, `tests/ground.test.js`.

- [ ] Tests first: a city's landmark is an arcology, 150–300 tall, clear of the start and sites; a city sector's
  ground has no hive, no mimics, and its fliers hold no creature over 5 seeds of sector 8.
- [ ] Arcology: three stepped fat bars (radius ~45 → 34 → 24, total 200–260), a ring of bars round the middle tier
  joined by four spokes, and an antenna crown (four thin bars leaning in to a spire, an orb at its tip).
- [ ] Implement; run; commit.

### Task 5: Docs

- [ ] CHANGELOG `[Unreleased]` "**The city world:**" entry; README planets paragraph; commit.
