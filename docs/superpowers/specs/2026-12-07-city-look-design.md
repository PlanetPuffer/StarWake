# The city look: neighbourhoods, new shapes, palettes, and a city that moves

Designed 2026-12-07 with the owner. Reworks a city surface's buildings (`src/gen/city.js`, `src/render/buildings.js`)
and adds the city's life on screen. Fits with the districts and their stands (`src/gen/districts.js`;
`2026-12-07-ground-sites-design.md` "Built: PR 1") and with that spec's §3 (convoys, a city train on a rail). **The
direction was approved by the owner on 2026-12-07**; the rulings below are the designer's.

Choices are marked *(Owner)* when the owner made them and *(My call)* when the designer did. Numbers are the
builder's unless given; a number given here is a ruling, and a builder who cannot hold one says so in its Built
section.

## Intent

The owner's words: "The city also looks very bland and... empty? More variety in structure?"

What the code does today, which the owner is seeing: every block of the grid (`CITY_BLOCK` 160, `AVENUE` 40) draws one
use from the same four (`USES`: plaza, towers, slabs, civic) with the same odds everywhere; towers are tallest at the
centre and the city thins from `HEART` (1300) to `OUTSKIRTS` (2100). There are three shapes (stepped round towers,
stadium slab blocks, civic domes), clad in six greys (`CLADDING`) with one window grid and one warm window light for
every building. Nothing moves. Measured on seeds 1, 2, 3, 7 and 8: 760–820 buildings a city, about 70% of them round
towers, 7,200–8,200 solid spheres (the test's budget is 16,000).

The approved direction *(Owner)*:

1. **Structure**: cities in neighbourhoods (a tall glass downtown core, a low industrial zone, dense residential
   mid-rise, a spaceport); new shapes (needle spires, twin towers with skybridges, stepped ziggurat towers, elevated
   rail lines the ground sites' city train can use); rooftop detail (antennas, vents, blinking aircraft lights, lit
   signs); a palette per city, so two cities differ.
2. **Life**, render-only: flying traffic along avenues and in sky lanes between towers; street lights; sweeping
   searchlights; blinking beacons; steam from industrial stacks.

## Hard rules *(Owner)*

These hold in every PR of this spec; a PR that cannot hold one stops and reports.

- **What is drawn is what is hit.** Every building and every new structure is solid through spheres the sim puts in
  its obstacle grid, and is drawn inside them, as today (`spheresOf`, `tests/render-pure.test.js` "a city's buildings
  are drawn inside their spheres"). The one exception is the one the game already makes for a wild biome's small
  scatter, which the sim never meets (`createProps(...).big` is only the formation's pieces): **small detail**, defined
  in §3, is drawn and not solid.
- **The sim stays deterministic, and nothing render-only changes it.** Structure (PR 1) is sim: it is planned from the
  seed through `createRng(seed).fork(label)` on streams of its own. Life (PR 2) is render-only: it changes no file
  under `src/sim/` or `src/gen/`, reads the sim's data and never writes it, and draws no number from a sim stream.
- **District targets, stands, domes and generators keep working.** The district plan (`planDistricts`) and its
  clearings are untouched; every new building keeps out of the same clearings; `tests/districts.test.js` passes
  unchanged.
- **Frame rate held.** Instancing, one draw per kind, nothing allocated per frame, and a per-quality budget for traffic
  and lights (§7). Each PR runs the perf tests (`tests/*perf.test.js`) and reports `npm run bench`.
- **The HUD and the target beacons stay readable** over the busier city (§8).

## 1. Neighbourhoods, planned from the seed

A city is planned once, from its own stream (`createRng(seed).fork('city plan')`), before any block is proposed. The
plan is plain data the sim and the view share, exposed as `city.plan` *(My call)*:

- **Downtown**: its centre `D` within 250 of the start (the start keeps its clearing, `PROP_START_CLEAR` 150), its
  radius 650–800. Every block whose centre is within that radius of `D` is downtown.
- **The other neighbourhoods**: 5–7 centres drawn in the ring 750–1900 from `D`, at least 450 apart. Exactly **one is
  the spaceport**, **one or two are industrial**, the rest residential. The spaceport and the industrial centres are
  each at least 1000 from `D`; where the draw puts one nearer, it swaps kinds with the farthest residential centre.
- **A block's neighbourhood** is downtown inside its radius, else that of the nearest centre. *(My call)* A block
  within 15% of being as near to a second centre draws its neighbourhood from the two at even odds (from its own
  block stream), so borders are ragged, not straight lines.
- **Thinning** is kept: density falls from `HEART` to `OUTSKIRTS` as today. Industrial blocks thin at half the rate
  (sheds and tanks run out into open ground); the spaceport's blocks never thin.
- **Heights**: the downtown lift is 1.25 over today's, its tallest tower 340 (the ceiling is 900 over the mean ground);
  residential 30–140; industrial everything under 50 but its stacks; the spaceport under 40 but its control tower.

Each neighbourhood has its own uses, replacing the single `USES` table. Each block still draws from its own stream
(`block bx bz`), so a block's buildings depend only on the seed, the block and its neighbourhood.

| Neighbourhood | Uses, with odds |
|---|---|
| **Downtown** | glass towers 0.34 (a great tower filling the lot 0.45 of these), needle spire 0.14, twin towers 0.14, stepped tower 0.14, civic 0.12, plaza 0.12 |
| **Residential** | mid-rise 0.50 (2–4 slab blocks 30–70 high, or 0.3 of these a perimeter of four round a courtyard), towers 0.16 (60–140), stepped tower 0.08, civic 0.12, plaza (a park) 0.14 |
| **Industrial** | sheds 0.32 (1–2 low slab blocks 15–35 high), tank farm 0.26 (2–5 tanks, a pipe run between two of them), stacks 0.22 (1–3 smokestacks by a shed), yard 0.20 (open, 0–2 low tanks) |
| **Spaceport** | 6–9 blocks round its centre: the block nearest it holds the **control tower**; the rest are **landing pads** 0.55 (one pad, a parked ship on 0.6 of them), **hangars** 0.30 (1–2 vaults), **fuel tanks** 0.15 |

*(My call)* The spaceport is built block by block, never as one apron across avenues, so the streets drawn in the
ground (`uStreet`) stay true under it. Pads light their edges at night (§6) and are where shuttles lift off.

The **arcology** (`landmarks.js`) is unchanged in shape and place; it wears the city's palette (`render/landmarks.js`
`PAINT.arcology` from the palette's downtown glass and accent) and, in PR 2, aircraft lights on its crown.

## 2. The new shapes and their spheres

Each new shape is a `shape` in `spheresOf` (`gen/formations.js`) and a `PARTS` entry in `render/buildings.js`, drawn
inside its spheres. The test "drawn inside their spheres" covers every shape, with the tolerance given here.

| Shape | What it is | Spheres | Drawn | Tolerance |
|---|---|---|---|---|
| `tower` (existing) | Round stepped tower; also a **smokestack** (one or two tiers, 4–7 round, 60–120 high), a **tank** (one tier, 10–18 round, as tall as round to 1.4×, its roof the domed cap) and the spaceport's **control tower** (a shaft 7–9 round under a cab tier 13–15 round, the cab's height at least its radius) | As today: a chain per tier | As today | 1 |
| `spire` (new) | **Needle spire**: a tower's tiers topped by a tapered needle 40–90 long, from 0.6 of the top tier's radius to a tip at least 2 round | Each tier's chain; the needle a chain whose radii shrink along it (as a column's tapered chain) | Each tier as a tower's; the needle a cone frustum at `NECK` of its chain | 1 |
| `bridge` (new) | A round bar from `a` to `b`, 3–7 round: a **skybridge** (5–7 round, at 0.5–0.7 of the shorter tower's height), a **pipe run** (3–4 round, 10–20 up) or a **viaduct deck** (6 round) | A chain along it, as `landmarks.js` `barSpheres` | An octagonal tube at `NECK` of its radius, its ends sunk into what it joins | 1 |
| `stepped` (new) | **Stepped ziggurat tower**: 3–5 stadium steps (`block`s) stacked on one centre and yaw, each 0.65–0.85 as long and as deep as the one under it, each at least half its depth high | Each step's block spheres from its own base | Each step as a slab block, with a flat roof (for detail) | a slab block's: 0.55 of half its depth |
| `vault` (new) | A **hangar** or the rail's terminal: a half cylinder lying along its yaw, 30–50 across, 50–90 long | A slab block's rows with no chain: one sphere per row, its radius half the depth, centred on the ground | A half cylinder at `NECK` of the radius, its ends flat inside the end spheres | 1 |
| `dome` (existing) | Civic dome; also a **landing pad**: a shallow cap 35–45 round, 3–5 high | One sphere, as today | The cap, painted with the pad's ring and mark | 1 |
| `hull` (new) | A **parked ship** on a pad: a capsule 24–40 long, 4–6 round, lying 1 over the pad | A chain along it | A tapered capsule; its stub wings are small detail (§3) | 1 |

- **Twin towers** are two `tower`s in one lot, 0.9–1.0 as tall as each other, joined by one or two `bridge`s. A
  skybridge never leaves its lot, so it never crosses an avenue.
- **The elevated rail** (§5) is `tower` piers (one tier, 4–5 round) every 45–60 along an avenue's centre line, under a
  `bridge` deck whose top is 40 over the highest ground under the span. Its terminal at each end is a `vault`.
- **Sphere budget** *(My call)*: a city's solid spheres average at most **12,000** over seeds 1–20 and never pass
  14,000 on any of them (today about 7,700). The 16,000 test stays. Pipes and skybridges are the expensive pieces
  (thin chains); their counts per block are capped to hold this.
- **Stands are not touched.** A district's stand keeps its shapes (`planStand`) and its spheres; it wears the palette
  (§4), carries no rooftop detail, no sign and no light, so the target's beacon is the only light on it.

## 3. Rooftop and small detail

Detail is merged into the chunk's one buildings geometry (`buildingsGeometry`), so it adds no draw.

- **Small detail**, drawn and not solid *(My call; the wild biomes' small scatter is the precedent)*: antenna masts
  and aerials (at most 1.2 thick, at most 25 over the roof they stand on), vents and plant boxes on flat roofs (at most
  4 high), sign boards (at most 1 thick, up to 12 wide, standing on a roof or flat on a slab's wall), pipe supports
  under a pipe run, a parked ship's stub wings, a pad's edge-light housings. Each is under these caps, tested.
- **Anything bigger is a shape of §2 and solid.** A mast that would be thicker than 1.2 is a needle spire.
- **Where it goes**: masts on tower and spire tops (one in three towers over 100 high); vents and plant boxes on every
  flat roof (slab blocks, stepped tower steps, sheds), two to six each; signs on downtown and residential roofs and
  walls (one building in five), never in industrial blocks or the spaceport; housings for aircraft lights on every
  solid top over 100 high (towers, spires, stacks, the control tower).
- **Low poly**: a mast 3 sides, a box 12 triangles, a sign 2 quads. A chunk's buildings geometry stays within **2×**
  main's triangles on average over seeds 1–5 (measured and pinned in PR 1).
- Signs in PR 1 are lit steadily in the palette's accent colours (a `glow` vertex attribute the window shader adds to
  its emissive, so no second material). Their animation and every blinking light are PR 2.

## 4. Palettes

A city wears one of five palettes *(My call)*, picked by the view from the surface's seed on a stream of its own
(`createRng(seed).fork('city look')`), in `src/render/palettes.js`. The sim never reads a palette.

Each palette gives: cladding colours per neighbourhood (downtown glass, residential, industrial, spaceport), a roof
tone, the glass tint, the window light's colour and lit share, two or three accent colours (signs, pad lights, neon
trims), a sky (zenith, horizon) that replaces the plan's in the view only (the plan's draws, and so its sun and wind,
are unchanged) and a **dusk** level (0 day to 1 night) that scales every light of §6.

| Palette | Look | Sky | Dusk |
|---|---|---|---|
| **Sandstone** | Warm sand and ochre walls (0xc8a878, 0xb89468, 0xd4b88c), bronze glass (0x6a5a48), terracotta roofs (0x9a5a3a); accents turquoise (0x40c8c0) and gold (0xffd060) | Sunset gold: 0x3a4a78 over 0xf0b070 | 0.5 |
| **Neon noir** | Dark glass and graphite (0x1e2430, 0x2a3040, 0x343a48); accents magenta (0xff40c0), cyan (0x30e0ff), violet (0x9a60ff); cool and warm windows mixed | Night: 0x0a0c1e over 0x3a2a5a | 1 |
| **White and teal** | White and pale stone (0xeef0ea, 0xdfe6e2, 0xf4efe4), teal glass (0x3a8a8a) and roofs (0x2a7a78); accents teal (0x30c0b0), sky blue (0x60b0ff), lime (0xb0e060) | Bright day: 0x3a80d0 over 0xd8eef8 | 0 |
| **Steel** | Today's greys sharpened (0x9a9c9e, 0x7c8590, 0x5e6670, 0x8a9aa8), blue glass (0x3a5a7a); accents white (0xf0f4ff) and blue (0x50a0ff) | Today's: 0x4a6a90 over 0xc0c4c4 | 0 |
| **Verdigris** | Bronze and brown stone (0x8a6a4a, 0x7a5e44, 0x9a8a70), copper-green roofs (0x4a9a80), deep green glass (0x2a4a44); accents mint (0x60ffb0) and warm white (0xffe0a0) | Overcast: 0x5a6a6a over 0xc8ccb8 | 0.2 |

- **Per building**, the window shader reads a per-vertex `facade` attribute (bay, floor, lit share, glass) instead of
  the one `uWindow` uniform, so buildings differ inside one draw: **downtown glass** is a curtain wall (bays 2, floors
  4, thin mullions) that mixes toward the sky's horizon colour at grazing angles; **residential** small warm windows,
  more of them lit at dusk; **industrial** few, wide, dim; **spaceport** hangars none, with painted stripes instead.
- A stand wears the palette's residential cladding, the dome and generator their own colours (ground sites §4).
- *(My call)* The palette is drawn from the seed alone, so two cities in one run share one 1 time in 5. Their
  neighbourhoods, heights and shapes still differ (see "Calls for the owner").
- **No palette colour is the beacons' red** (§8).

## 5. The elevated rail and the city train

The ground sites spec (§3, its PR 4) puts a train on a rail in a city as one of a surface's required targets, driving
to shelter. The rail is one plan, used by both specs *(My call)*:

- **One planner**: `planRails(terrain, seed, clearings)` in `gen/city.js`, on its own stream
  (`createRng(seed).fork('city rails')`), after the districts and the landmark (so it keeps out of the domes, the
  generators' plazas, the landmark and the start's clearing, as every building does). It gives 1–2 lines, each a path
  of 3–6 straight runs along avenue centre lines, from a terminal near the arena's edge (at least 1500 out) to another
  terminal or to the spaceport. Its piers stand in the avenue's middle; nothing is built on its avenues but the rail.
- **Whichever of the two PRs lands second adapts** to the other. The queue has ground sites PR 4 first: it plans its
  city train's route along avenues, at street level. City look PR 1 then moves that route into `planRails`, lifts it
  onto the viaduct (the train's ride height becomes the deck's top, a ground target standing on a raised floor as a
  district target does on its stand), and makes the line's far terminal (a `vault`) the train's shelter. If the order
  flips, PR 4 uses `planRails` as built.
- The train's hull, fire, speed, escape rule and pay are PR 4's and do not change. The convoy's escape share (in the
  harness) is re-measured on the raised track; bands hold.
- A city has its lines whether or not it has a convoy. **No render-only train runs on them** *(My call)*: a moving
  train is a target the player must read as one, so only the convoy's train ever rides a rail. An empty line still
  lives: its deck carries a row of guide lights (§6).

## 6. Life, render-only

All of it lives in a new `src/render/citylife.js` *(My call)*, built once when the surface view is made, for the
whole arena (the city is finite; fog hides what is far), from the city's data, the domes, the stands, the generators,
the landmark and the palette. Each frame it sets three shared uniforms (time, the player's position, dusk) and nothing
else: motion is computed in the vertex shader from per-instance attributes. It draws from
`createRng(seed).fork('city life')` alone, so the same city always looks the same.

- **Flying traffic** (one `InstancedMesh`): small craft 4–6 long (about 20 triangles; white headlight faces and
  warm-white tail faces lit through the emissive), tinted from the palette. Each rides a **lane**, a straight run from
  `a` to `b`, looping along it and shrinking to nothing over its last 20 so it never pops.
  - **Avenue lanes**: over every avenue's centre line, two each way, at 28 and 45 over the ground and 6 apart across.
    Where a rail runs, they ride 25 over its deck instead.
  - **Sky lanes**: over every third avenue at 110–160, and diagonals over downtown at 180–220 between its tallest
    tops, so traffic weaves between towers.
  - **Cut** where a lane would pass within 15 of any solid sphere, enter a dome (plus 20), or come within 80 of a
    required target or a generator; a lane shorter than 120 after cuts is dropped. Traffic never flies through what is
    solid.
  - **Busy where it should be**: lanes weighted by neighbourhood (downtown 3, residential 2, spaceport 1, industrial
    0.5).
  - *(Since 27 December 2026 all of it can be shot down and flown into: see "Built: traffic you can shoot down".)*
  - **It parts for you** *(My call)*: traffic is not solid (a bolt or a ship passes through it). Within 20 of the
    player's ship a craft is pushed out of the way, up to 12, eased, and it is hidden within 12 of the camera, so it
    never fills the screen.
  - **Shuttles**: one or two at a time lift off a spaceport pad, climb to 300 and leave along a sky lane, 2.5× a
    craft's size, in the same mesh.
- **Street lights**: the ground's street shader (`grounddetail.js`, which already draws the avenues) adds warm pools
  of light along each avenue's edges every 40, computed from the street grid with no data; their lamp heads are
  points in the city lights (below). Scaled by dusk: off by day.
- **City lights** (one `Points` draw): every lamp head; a **blinking aircraft light** on every solid top over 100 (a
  soft white blink, 1.5 s, each its own phase) and a **white strobe** on spires' tips, stacks and the arcology's crown;
  the **pad edge lights** chasing round each landing pad; the rail deck's guide lights. Each point carries its kind,
  colour and phase; it blinks in the shader.
- **Searchlights** (one `InstancedMesh` of open additive cones): in a city with dusk at least 0.5 only (Sandstone,
  Neon noir), 4–6 from downtown roofs and the spaceport. Each beam is 600 long, opening from 3 to 60, its opacity at
  most 0.10 and fading along it; it sweeps its bearing ±50° and its elevation between 55° and 80° over 8–14 s. It
  never points lower than 55°, so it crosses the sky, not the fight on the ground.
- **Steam** (one `Points` draw, the clouds' soft texture): from each smokestack's top (up to 40 stacks steam; the rest
  stand idle), puffs rise 120 over 6–9 s, growing from 4 to 30 across and fading from 0.35 to nothing, drifting with
  the surface's wind (`plan.wind`). Tinted toward the horizon colour. Plumes keep 100 from every dome and generator
  (their stacks are placed so).
- **Signs and windows**: a third of the signs cycle slowly between their accent colours or flicker; about 2% of
  windows change between lit and dark every 20 s (a hash of the window and the time step, in the window shader).

## 7. Frame rate: the budget per quality

The game has two qualities, `high` and `low` (`render/renderer.js`).

| Kind | Draws | High | Low |
|---|---|---|---|
| Flying traffic (shuttles included) | 1 | 480 craft | 160 craft |
| Traffic glows (head and tail lights as points) | 1, high only, dusk > 0 | 960 points | none |
| City lights (lamps, aircraft lights, strobes, pads, rail) | 1 | at most 6,000 points | at most 3,000 (lamps every 80, not 40; every aircraft light kept) |
| Searchlights | 1, dusk ≥ 0.5 only | 6 | none |
| Steam | 1 | 16 puffs a stack, 40 stacks | 6 a stack |
| Structure, rooftop detail, signs (PR 1) | none new: merged into each chunk's buildings mesh | as built | the same (it is the sim's shape) |

- **At most 5 new draws on high and 3 on low**, whatever the city.
- **Nothing per frame but uniforms**: no geometry, buffer or object made after the surface view is built; a craft's,
  a light's and a puff's motion are the vertex shader's. Low quality is a draw range on the same buffers, so switching
  quality allocates nothing.
- **Fog**: every kind uses the surface's radial fog (`radialFog`), so far life fades with the city.
- **Brightness**: every city light stays under the bloom's threshold (`BLOOM_THRESHOLD` 0.72): at most 0.68 luminance
  at its peak (§8).
- **Measured**: PR 1 adds a city surface to `bench/step.mjs` and a perf test that a city surface's step stays within a
  margin of the busiest boss fight (its spheres grew; the builder sets the margin from main's measure and says it).
  PR 2's bench is main's within noise (nothing in the sim changed), and its PR gives the frame probe's numbers (debug
  P, with the GPU time where the browser has it) on high and on low, downtown at dusk, main against the branch.

## 8. Readability: the HUD and the beacons

A required target's beacon is a red glow (`BEACON_COLOR` 0xff5547, lifted 1.3 so it blooms). The busier city must not
drown it.

- **No city light is red** *(My call)*: no palette colour, sign, neon, traffic light or aircraft light has a hue within
  25° of the beacon's red with a saturation over 0.5. Aircraft lights are white, tail lights warm white, signs the
  palette's accents. Tested over every colour in `palettes.js` and `citylife.js`.
- **Nothing in the city blooms**: city lights peak at 0.68 luminance, under the threshold, so on high quality only the
  beacons, weapons and effects glow over their surroundings.
- **Space round targets**: traffic lanes keep 80 from every required target and generator and out of the domes;
  searchlights stand at least 200 from any dome; plumes keep 100 from domes and generators; stands carry no detail or
  light (§2).
- **The HUD** draws over the scene and is unchanged. Each PR adds lines to `docs/verify-checklist.md` for the owner to
  look at: a target's beacon and its HUD marker at attack height over a Neon noir downtown and a White and teal one.

## 9. Low quality

- **Structure is the same on both** (it is the sim's): the neighbourhoods, shapes, detail and palette.
- **Life is cut, not dropped**: a third of the traffic and none of its glows; half the street lamps (every aircraft
  light kept, so tall tops still blink); no searchlights; a third of the steam. Signs and window changes are in
  shaders that already run, and stay.

## 10. Tests each PR adds

- PR 1: every shape drawn inside its spheres (§2's tolerances) and as tall as it stands; small detail under its caps
  (§3); the neighbourhood plan the same for a seed, with downtown at the centre, one spaceport and one or two industrial
  neighbourhoods at least 1000 out; every block's buildings inside its lot (the skybridge never crossing an avenue);
  the rail's piers and deck on avenues only, clear of every clearing; the sphere budget (§2); a chunk's triangles
  (§3); the districts' tests unchanged; the palettes' colours clear of the beacon's red; pinned seeds re-pinned with
  reasons.
- PR 2: a city's lanes clear of every solid sphere by 15, out of the domes, 80 from required targets and generators;
  the counts per quality (§7); the draws added (at most 5 high, 3 low); the view's per-frame update making nothing
  (it sets uniforms only); a city surface's sim state after a fixed number of steps the same with the life built as
  without it; every light under 0.68 luminance and clear of the beacon's red.

## The harness

Buildings are the cover a surface's fight is flown round, so PR 1 changes where shots meet walls and how fliers climb
over the city. It re-measures the surface's fight (`tests/surfacefight.test.js` and the planet sector bands) and the
convoy's escape share on the raised track; every band holds; no band is loosened; a band that cannot hold stops the
build and is reported. PR 2 changes nothing the harness sees.

## Left to the builder

Every number not given; the craft's, the hangar's, the parked ship's and the control tower's models within their
spheres; the sign artwork (text-free shapes and glyphs, no real brands); the lane weights' exact use; the rail's route
search; the pad's markings; the steam's texture use; which pinned seeds and route cards move, re-pinned with reasons
(cities stand differently on every seed after PR 1: accepted).

## PR order

1. **Structure, neighbourhoods and palettes** (§1–§5, §8's palette rule): the plan, the new shapes, small detail,
   steady signs, the palettes and per-building windows, the elevated rail fitted to the city train. Full tier (it
   moves the sim's spheres). Adds a debug key, **Tab+L**, that redraws a city's view in the next palette (the view
   only; the sim untouched).
2. **Life** (§6–§9): traffic and shuttles, street lights, city lights and blinking, searchlights, steam, animated signs
   and windows, the budgets per quality. Full tier (new per-frame drawing), render-only.

Semver: minor each.

## Calls for the owner to check

- **A palette from the seed alone**: two cities in one run share a palette 1 time in 5. Never repeating within a run
  needs a count of cities kept in the run's save; say if it should.
- *(Superseded: see "Built: traffic you can shoot down".)* **Traffic is not solid** and parts round your ship (the alternative, solid traffic, would be sim ships by the
  hundred).
- **No render-only train**: an elevated line carries a train only when the surface has a convoy.
- **Small detail is not solid** (masts, vents, signs, a parked ship's wings), as a wild biome's small scatter is not.
- **No red light anywhere in a city**, aircraft lights included, so the red beacons stay the only red.
- **Two dusk palettes** (Sandstone at sunset, Neon noir at night); the other three are day, where the life is mostly
  the traffic, the steam and the blinking tops.

## Built: PR 1 (structure, neighbourhoods, palettes, the elevated rail)

Sim: `gen/city.js` (the plan, the neighbourhoods' uses, `planRails`), the new shapes in `gen/formations.js`. View:
`render/buildings.js`, `render/citydetail.js`, `render/palettes.js`. Debug key Tab+L; shot scenario `citylook`.

**Where main had moved.** Ground sites PR 4 (#237) was in: its city train ran along avenues at street level with a
route planner of its own. That planner is gone; the train rides a `planRails` line to the station at its far end.

**Measured** (seeds 1 to 20, the start cleared; main at ea5f5ce): buildings 778 → about 1,430 a city; solid spheres
7,581 → about 12,000 (most 13,000; budget 12,000 on average, 14,000 at most); triangles 222,000 → 281,000 (1.27×;
limit 2×). Surface fight tests pass with no band changed. `tests/tools/domeclear.mjs` moves by 0.5 s at most, mostly
down. `tests/tools/siteclear.mjs`: the city's other rows are main's; the convoy's escape share is 0 (sectors 5 and 9,
either order), clearing in 69 s and 100 s (main 57 and 101).

**Rulings**, where the build differs from the text above:

- The rail is planned before the landmark, and the landmark keeps out of it, so the convoy can ride it. It is planned
  round the district clearings and the start. Its clearing is not added to `sim.clearings`.
- A city's train has at least 1,700 of line to run, and no rail line is shorter than 1,920: with shorter runs a
  perfect pilot who went for another target first lost a train now and then.
- The station is a slab block up to the deck with a vault on top; the train levels no shelter pad.
- The spaceport is the 8 or 9 blocks nearest its centre only; other blocks near it take the next centre's kind.
- Mostly one rail line (`MAX_RAIL`); pipe runs in some tank farms; mid-rise 2 or 3 slabs, deeper and shorter; the
  sizes of sheds, tanks and stacks are tuned to the sphere budget.
- A landing pad is a cap 35 to 45 round that sinks into ground varying by up to 7 and stands 1.5 proud.
- **Palettes are muted and few windows are lit** (the owner, after the spec: "it cant be too colorful" and "I don't
  want a windows covered ship"): the hexes in §4 are softened, lit shares are a quarter to a half of today's. Only the
  sky, fog and clouds change with the palette; the sun and hemisphere lights stay the plan's, so targets are lit as
  before. A district's stand is drawn darker than the city round it.
- A building gives off a little of its own colour, so a palette still reads on the side the sun misses.
- Step time: `tests/cityperf.test.js` holds a city surface within 2.5 times the busiest boss fight (main measured
  1.5 to 2 times, up to 2.7 on a loaded machine; the branch the same).
- Building a city surface (seeds 1 to 40, sector 9): 50 ms on average, 80 at most (main 58 and 176), on the descent.

## Built: PR 2 (life)

View only; no file under `src/sim/` or `src/gen/` changed. `render/citylayout.js` plans it (lanes, shuttles, lights,
steaming stacks, searchlights) from what the sim has built, on the `city life` stream; `render/citylife.js` draws it;
the street pools are in `grounddetail.js`, the signs and windows in `buildings.js`. Shot scenario `citylife`;
`gpuframe` and `heat` scenes `cityhigh`, `cityport`, `cityday`.

**Rulings**, where the build differs from the text above:

- The planning is under `render/`, not `gen/`, since PR 2 changes nothing there.
- Every third avenue is a thoroughfare with twelve times a side street's traffic: spread alike over every avenue, 480
  craft read as none.
- An avenue lane follows its ground (or the deck) in straight pieces, within 8, none over 1,600.
- A convoy's whole road counts as a required target, so no lane runs within 80 of its train.
- Shuttles (two, one where only one way is clear) climb off a pad and leave at 300 over the mean ground, above the sky
  lanes, on a straight way of their own, not along a sky lane.
- The craft are a car, a hauler with a round pod and a round liner for a shuttle, of 64 to 128 triangles (not about
  20): at 20 they were boxes up close. All three are in one mesh, each instance drawing its own.
- A street lamp has a post, drawn in the lamp's own point sprite, so no draw is added. Past the budget the lamps kept
  are those round downtown, the works and the spaceport.
- Also lit, steady and only at dusk: tank tops and hangar ridges.
- A searchlight stands on the control tower as well as on downtown roofs.
- A car, hauler or shuttle's lamp faces are black but for their light, so nothing sums past the bloom threshold.
- Downtown weighs 7 (not 3) in where craft fly: at 3 it read as empty from where the fight starts.
- The pads' chase and the rail's guides take the palette's second accent, the cooler one; no craft takes the first.
- Steam puffs grow from 18 to 80 with a sideways spread, from 0.3 opacity (not 4 to 30 from 0.35): small ones read
  as a chain of beads. It is drawn under the glows.
- At a corner one lamp stands, not two. On low quality the road's pools follow the lamps, every 80.

**Measured** (ratio 2, High, before and after): 6.0 to 6.4 ms a frame on the GPU in the city scenes (`gpuframe`),
within 0.2 ms of `main`. `heat`: the high view over the city costs about 12 to 27% more GPU time a second in three
runs; the other city screens are within the noise. Planning the life takes about 25 to 45 ms on arriving at a city.
`heat` and `gpuframe` stand in for the debug-P frame probe, which was not run.


## Built: the city in more detail (2026-12-24)

The owner: "see if the city can be better detailed". What made it plain: nearly every building a round stepped drum, walls of flat paint with square holes, bare plots, and a skyline as high at its edge as its middle. Changed:

- **Shapes.** A blade (a slab under a raked roof, a new shape `wedge`, raked gently enough that its spheres lie just under the roof), a gate (two legs and the deck they carry) and a tower on a deck on four legs, their decks a new shape `beam`. A handful of each a city. The ways under the decks are flown through.
- **Trim.** Ledges or a deck at the head of each tier and a base course round towers; a base course and a parapet round flat-walled blocks. All inside the solids. A district's stand has none.
- **Walls.** Five kinds by neighbourhood (punched windows, curtain wall, long bands, slots between piers, blank with slits), drawn per pixel with depth near by: courses, set-back panes, sills and piers. Lights gather on a few floors; as many as before on average.
- **Roofs.** Laid in plates, with plant on the setbacks and heads of towers and thin blades on some tall ones.
- **Ground.** Each block has a kerbed walk and one of four pavings, and the avenues have crossings. Drawn in the ground's shader, in shades of its own colour.
- **Low buildings** (flat halls, in the works tanks too) round what stands on a block, where there is room: a sphere a row, as tall as half their depth.
- **A middle and an edge.** Downtown's middle is all towers and taller; blocks thin from 900 out (from 1300 before) and are gone by 2000.

Buildings stand in other places and at other heights than before on the same seed; streets, rail, targets' clearings and the rules of solids are as they were. Raised walkways and sunk plazas in relief are not built (plazas are paving).

**Budgets**, M2 Pro: a frame on High +0.1 to +0.3 ms over the same scene before (1728 by 1000 at double density, best of 5, other builds running), Low +0.1 to +0.3; draw calls the same or fewer; landing on ten cities a little sooner (a chunk's buildings are now written into one set of arrays). Solid spheres 11,700 a city on average over 20 seeds, 13,600 at most (limits 12,000 and 14,000); triangles 1.65 times the old city's (limit 2).

## Built: traffic you can shoot down

The owner, 27 December 2026: "The ships that fly in a city. Make them destroyable."

**Where the truth lives.** The plan of the traffic (lanes, shuttles' ways, the liners' and airships' rounds) moved out of the view into `gen/citytraffic.js`, on the streams it was always
drawn from, so a city's lanes are the ones it had. `sim/citytraffic.js` (`sim.traffic`) says where each craft is at any time, from the seed and the time alone, and holds what has happened to
it: its hull, whether it is gone, how it shies, how the lane closes up, where its wreck falls. The view's shader flies the same rule, and is told of a craft again only when something happened
to it (`traffic.changed`). The plan is made the first time it is asked for (about 50 ms, on the way down in the game), always from the city as it was built, so when that is changes nothing.
The view shows it at the sim's time, between two steps as it shows ships.

**Rulings.**

- **All 488 are the sim's on every setting.** Low used to draw 160: it now draws every craft within 800 of the camera and 160 of those beyond, fading in between 950 and 800, so that nothing you can hit is unseen.
  The liners and airships, which only High had, are on Low too. They left the planets' life (`planetlife/overcity.js` keeps the banners) for `render/cityliners.js`.
- **What a shot breaks, it goes on through.** A car has 1 of hull, so it takes nothing from a fight: neither side's guns are blocked by the lanes. A hauler has 14, a shuttle 60, an airship 90, a liner 150;
  one that still stands stops the shot. A flak shell, a pod or a missile after an enemy likewise goes on through what it breaks; a missile with no target goes off on the first it meets and takes what is within 18.
- **Blasts** (flak, mines, mortars, fuel tanks) reach them, falling off as for a ship. So does a lance's beam, yours or theirs. **An enemy sniper's, tower's or boss's beam, a spore cloud, the nova and the EMP do not touch them.**
- **It pays nothing**, and costs nothing: a run is paid a tenth of its score, so any points here would be credits. No combo, no kill, and nobody says a word of it.
- **Flying into one** breaks it and costs 4 (a car), 7, 14, 16 (an airship) or 22 (a liner), as Ram plate takes any collision. It swerves from you from 55 away, so only one you go for is hit.
  The old parting round your ship is gone. Enemies, squadmates and freighters pass through as before.
- **Fright:** all within 75 of a hit swing up to 7 up or down and dash on or brake for 3 s, and take 3.5 s to come back; no farther, as a lane keeps 15 off what is solid. Shuttles, liners and airships keep on.
- **The gap** closes over 45 s from behind: the next craft makes up 0.4 of the way to it and the one after 0.2. Nothing new ever comes: the lane has one fewer for the visit.
- **What falls** is flown by the sim to the first ground, roof or wall it meets. A liner and an airship break in two 0.62 of the way down and each half finds its own place. It hurts nobody.

**Measured** (27 December 2026, a loaded machine).

- A city's step costs some 4 to 6% more than main's, two seeds flown side by side in both orders (the same code against itself differs by 2%): the traffic's own calls are about 0.007 ms of a step
  of 0.1 to 0.4. A hundred shots in the air over the city cost 0.03 to 0.06 ms.
- `gpuframe`, main and here: High `cityhigh` 7.8 and 7.9 ms, `cityport` 7.8 and 7.8, `cityday` 7.6 and 7.5; Low 2.6 and 2.6, 1.9 and 1.9, 2.1 and 2.1.
- `simtrace --ignore traffic` (the new events left out): every other surface the same to the last bit. Of eight cities of 60 s seven are, two of them with cars shot down; in the eighth
  a hauler that stood a hit stopped the shot, and the fight went its own way from there.

Tests: `tests/citytraffic.test.js`. Film: `npm run film -- city-traffic <out>`. Shots: `citylife`.
