# Planets PR 2: Formations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the per-chunk scatter of big props with designed formations (an anchor, satellites leaning in, rubble at
its foot) placed where the ground suggests, with wide open ground between them.

**Architecture:** A new `src/gen/formations.js` holds each biome's group recipes and builds one formation's pieces
(plain data: each piece is a big prop with its spheres) around an anchor point. `src/gen/props.js` keeps the small
scatter and its rules, and replaces the big tries with formation placement: each chunk may propose one anchor at its
best-suited ground, and keeps it unless a neighbouring chunk's proposal within FORMATION_GAP outranks it. The view
(`src/render/props.js`) gains the new piece shapes, roughened with smooth noise. The sim is untouched: it still reads
`big(i, j)` for every field chunk.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-planets-design.md`, section "PR 2: Formations".

## Global Constraints

- Everything on a surface is planned from the seed as plain data that the sim and the view share; gen stays node-testable, no DOM or WebGL.
- No new dependencies; no import cycles (`tests/imports.test.js`).
- Streaming stays as it is: props come per 320-unit chunk (`PROP_CHUNK`), and `big(i, j)` gives the sim a chunk's solid props without drawing them.
- A formation belongs to the chunk of its anchor.
- Kept as today: props stay out of clearings; footing and slope rules stay; wet kinds stand in the right water depth.
- Counts: about 15 to 35 formations per map (the arena, `SURFACE.half` = 2000 each way).
- Desert's great arch: at most 2 per map, often none; legs at least a quarter of its span across; irregular and layered in colour.
- Anti-goal: if you can count the same shape ten times from one spot, it has failed. No two pieces share proportions.
- CHANGELOG `[Unreleased]` entry and README's planet description updated in this PR.

## Review Focus

1. **Pop-in at chunk edges:** a formation is drawn with its anchor's chunk but its pieces reach into neighbours. Every piece must lie within FORMATION_REACH of its anchor and FORMATION_REACH < PROP_CHUNK / 2 (Task 1 test "a formation's pieces stay within its reach of the anchor").
2. **A formation blocking the start, a site or the landmark:** every piece and its rubble keeps out of clearings with its own reach (Task 1 test "keeps out of clearings").
3. **Frame rate and the obstacle grid:** slabs and basalt clusters add many spheres. The map's solid spheres stay under SPHERE_BUDGET = 4000 (Task 1 test "a map's solid spheres stay within budget").
4. **A piece floating off a slope or cliff edge:** every piece's feet are under the ground (Task 1 keeps the no-floating test, per piece).
5. **A dull map:** a biome whose ground suits nowhere would get no formations. Every biome on seeds 7, 8, 9 lands 15–35 (Task 1 count test).

---

### Task 1: Formations as data, placed by the ground

**Files:**
- Create: `src/gen/formations.js`
- Modify: `src/gen/props.js` (big tries → formation placement; `PROP_KINDS` keeps only `small`)
- Test: `tests/props.test.js` (rewrite the big-prop tests that assumed the old scatter), new `tests/formations.test.js`

**Interfaces:**
- Produces, in `src/gen/formations.js`:
  - `FORMATIONS: { [biome]: string[] }` — the group names: rocky `['spire cluster', 'slab stack']`, ice `['blade crown', 'pressure ridge']`, desert `['hoodoo group', 'leaning slabs']` (+ `'great arch'` by slot only), lava `['basalt cluster', 'cinder cones']`, ocean `['sea-stack line', 'coastal rocks']`.
  - `FORMATION_REACH = 120` (every piece's base within this of the anchor's), `FORMATION_GAP = 300`.
  - `buildFormation(group, at: { x, z }, rng, ground) → pieces[]` where `ground` is `{ heightAt, up(x, z), depth(x, z), place(piece) → piece | null }` supplied by props.js (place applies footing, slope, relief, sink and clearings, returning the piece with `y` and `spheres`, or null to drop it). The anchor is `pieces[0]`; a null anchor means no formation.
- Produces, in `src/gen/props.js`: every prop gains `wet: boolean`; big props gain `formation: string` (`"i,j"` of the anchor's chunk), `group`, `role: 'anchor' | 'satellite'`, and shape fields below; rubble (small props) gains `formation`. `createProps(terrain, seed, clearings)` keeps exactly `chunk(i, j)` / `big(i, j)`; tests find formations by grouping big props on `formation`.
- Produces, in `src/gen/formations.js`: `groundSuit(terrain, x, z) → number in [0, 1]`, the dry-land ridge-or-foot score below (placement and the test both use it).
- Piece shapes (all big, `height` 30–150, spheres fitted to the drawn shape):
  - `column` — existing fields plus `tilt: [tx, tz]` (the axis's top is offset `tilt × height`), `sides` (7, or 6 for basalt), `taper` (top radius share), `broken: boolean` (a slanted top). Spheres follow the tilted axis.
  - `slab` — `size` is half its width, `depth` its thickness, `yaw`, `tilt`; spheres: a row of tilted columns across the width, radius `depth / 2`, at most `2 × radius` apart.
  - `stack` — `tiers: [[radius, height], ...]` bottom up, the last a cap stone wider than the tier under it; one sphere per tier (two if a tier is taller than its diameter).
  - `cone` — a wide low cone; stacked shrinking spheres.
  - `arch` — the existing arch with leg radius `ARCH_LEG = 0.15` × span (legs 0.3 of the span across).

**Placement (props.js):**
- Per chunk, a proposal from `createRng(seed).fork(\`formation ${i} ${j}\`)`: with FORMATION_ODDS, CANDIDATES = 8 random points (at least FORMATION_REACH from clearings), each scored by `suit(x, z)`; the best, if ≥ SUIT_MIN, with a priority `rng.next()`.
- `suit` per biome: `groundSuit`, ridge or slope foot on dry land — sample a ring of 16 points at radius 60: `ridge = (h0 − ringMean) / 30`, `foot = up(x,z) ≥ 0.9 ? (ringMax − h0) / 40 : 0`, suit = clamp(max(ridge, foot), 0, 1). Ocean groups score the coast: `sea-stack line` wants water depth in [WET_BIG_DEPTH, 14] with some ring point dry; `coastal rocks` wants dry ground with some ring point wet.
- A proposal is kept unless one of its 8 neighbours' proposals lies within FORMATION_GAP with a higher priority (neighbours are computed independently, so no recursion).
- Desert great arch: `createRng(seed).fork('arches')` picks 0, 1 or 2 arena chunks (30% / 40% / 30%); those chunks always propose, their group is `great arch`, priority 2 (beats any neighbour).
- Tune FORMATION_ODDS and SUIT_MIN to the count and open-ground tests; record the values in a ledger ruling.
- Rubble: 6–14 small props of the biome's small kinds within 1.3 × FORMATION_REACH of the anchor, through the existing small rules; part of `chunk(i, j)` only.
- Small scatter: unchanged (SMALL_TRIES per chunk, density field).

**Group recipes (formations.js):** satellites are lower than the anchor, at 1.6–3.2 anchor radii out, and "lean in" means tilt toward the anchor; every size and height is drawn per piece, so no two match.
- spire cluster: anchor column r 9–14, h 90–140, taper 0.45, tilt ≤ 0.06; 2–5 broken columns r 4–8, h 30–65, tilt 0.05–0.15 in.
- slab stack: anchor slab half-width 14–20, depth 0.45–0.6 × width, h 40–70, tilt 0.1–0.25; 2–4 smaller slabs h 30–45 leaning in.
- blade crown: anchor column r 6–9, h 80–130, taper 0.25; 3–5 broken blades r 3.5–6, h 35–70, taper 0.2, tilt 0.15–0.3 outward.
- pressure ridge: 3–5 slabs in a row along a yaw, half-width 10–16, h 30–50, tilt alternating sides 0.15–0.3; the anchor is the middle and tallest.
- hoodoo group: anchor stack of 3–5 tiers r 8–12 narrowing upward, cap 1.3× the tier under it, total h 45–80; 2–4 stacks h 30–45.
- leaning slabs: anchor slab h 45–70, tilt 0.15–0.3; 2–3 slabs leaning in.
- great arch: arch span 50–80, h 55–95; 0–2 small hoodoo stacks.
- basalt cluster: 6–12 hex columns (sides 6, taper 1, no tilt) r 4–6 on a hex grid of spacing 2r round the anchor; the anchor tallest at 60–110, others stepping down 8–15 per ring out, never under 30.
- cinder cones: anchor cone r 28–40, h 32–48; 1–3 cones r 14–22, h 30–36.
- sea-stack line: 3–6 wet columns r 10–16, h 40–100, 40–60 apart along the shoreline (perpendicular to the depth gradient at the anchor); the anchor tallest.
- coastal rocks: anchor dry column r 12–18, h 35–60; 2–4 columns r 7–11, h 30–40.

- [ ] **Step 1: Write the failing tests** in `tests/formations.test.js` (helpers as in `tests/props.test.js`: `terrain(biome, seed)`, `all(props)` over `fieldChunks(2000)`):
  - `'every biome lands 15 to 35 formations per map'` — for each of `BIOMES` × seeds 7, 8, 9: anchors with `|x|, |z| < 2000` count in [15, 35].
  - `'formations leave open ground: at least 40% of 600-unit windows hold no big prop'` — tile [−1800, 1800]² in 600 squares (36), per biome × seed 7, 8.
  - `'a formation is one anchor, satellites lower than it, and rubble at its foot'` — per formation: exactly one `role: 'anchor'`, satellites count within its group's range, every satellite `height < anchor.height`, 6–14 small props with its `formation` id.
  - `"a formation's pieces stay within its reach of the anchor"` — every piece's base within FORMATION_REACH of the anchor's; `FORMATION_REACH < PROP_CHUNK / 2`.
  - `'formations stand where the ground suggests'` — per dry biome, the mean `suit` of anchors exceeds the mean `suit` of 200 random dry points by 0.15; ocean: every sea-stack line piece is wet and has dry ground within 60 of its anchor.
  - `'the great arch: at most two a map, often none, thick-legged'` — desert seeds 1–20: each map has ≤ 2 arches, at least one map has 0 and one has ≥ 1; every arch leg sphere radius ≥ span / 8.
  - `'no two pieces share proportions'` — per biome × seed 7: the keys `${shape} ${size.toFixed(2)} ${height.toFixed(2)}` of big props are all distinct.
  - `"a map's solid spheres stay within budget"` — per biome × seeds 7, 8: total spheres of big props ≤ 4000.
- [ ] **Step 2: Update `tests/props.test.js`** for the new model: the wet check reads `p.wet`; "belongs to the chunk holding its base" holds for anchors and small scatter, and every piece of `chunk(i, j)` has its anchor in (i, j); "every biome makes … big ones" expects > 20 big props over the field; the no-floating test takes as feet every sphere at `p.y` (one or more; arch exactly 2) and keeps its 1-unit tolerance; "keeps out of clearings" checks every piece and its rubble with its reach.
- [ ] **Step 3: Run** `node --test tests/formations.test.js tests/props.test.js`. Expected: FAIL (no `src/gen/formations.js`).
- [ ] **Step 4: Implement** `src/gen/formations.js` and the placement in `src/gen/props.js` as above. Delete the big kinds from `PROP_KINDS`, `BIG_TRIES` and any helper only the old big scatter used.
- [ ] **Step 5: Run** `node --test tests/formations.test.js tests/props.test.js tests/landmarks.test.js`, then the full suite. Expected: PASS. The sim's prop tests (bolts, ships, lance, fliers, spawns) must pass unchanged.
- [ ] **Step 6: Commit** `git commit -m "Formations: designed groups placed by the ground"`.

### Task 2: Formations on screen, and docs

**Files:**
- Modify: `src/render/props.js`
- Test: `tests/render-pure.test.js`
- Modify: `CHANGELOG.md`, `README.md`

**Interfaces:**
- Consumes: the piece fields from Task 1 (`shape`, `tilt`, `sides`, `taper`, `broken`, `depth`, `tiers`, `role`, `formation`, `wet`).
- Produces: `propsGeometry(props, colors)` unchanged in signature, drawing `column` (tilted, hex or 7-sided, broken tops), `slab`, `stack`, `cone` and the thick `arch`.

- Roughness: replace the per-corner `jitter` on big pieces with a smooth radial displacement from a `createNoise3D` field (seeded once from a fixed rng), amplitude ROUGH = 0.18 of the local radius, feature size about 6 units, so no piece reads as a clean cylinder or hoop. Small props keep `jitter`.
- Desert stacks and arches are layered: a corner's colour moves between `steep` and `high` by a band function of its height (band ~7 units).
- [ ] **Step 1: Failing tests** in `tests/render-pure.test.js`:
  - The existing `'a drawn big prop covers its spheres'` now runs over every shape (`column`, `slab`, `stack`, `cone`, `arch`) present in the biomes' formations (it iterates kinds; make it iterate shapes too).
  - `'a big piece is rough: its corners stray from a clean shape'` — for one column per biome, the spread of corner distances from the axis at the same height ring exceeds 10% of the radius.
  - `"desert's stacks and arches are layered in colour"` — the vertex colours of a desert stack span at least two distinct bands (luminance range > 0.08).
- [ ] **Step 2: Run** `node --test tests/render-pure.test.js`. Expected: FAIL on the new shapes / roughness / banding.
- [ ] **Step 3: Implement** the shapes in `src/render/props.js`: each builds in the piece's own frame and is placed by its spheres' frame (tilt as a shear along the axis, matching the spheres). Delete `LEANING`, `LEAN` and anything the old kinds alone used.
- [ ] **Step 4: Run** the render tests, then the full suite. Expected: PASS.
- [ ] **Step 5: Look in the bench** (5182, tab-3): `L` to each biome's surface; screenshot rocky, desert (a great arch if the seed has one), lava and ocean from low flight. Check: no shape repeated ten times in view, open ground between groups, no pop-in when crossing chunk edges.
- [ ] **Step 6: Docs.** CHANGELOG `[Unreleased]`: "**Formations:** the big scenery on planet surfaces stands in designed groups …" with each biome's groups and the great arch's rarity. README: the planet-surface paragraph names the formations.
- [ ] **Step 7: Commit** `git commit -m "Formations on screen: rough shapes, layered stone"`.
