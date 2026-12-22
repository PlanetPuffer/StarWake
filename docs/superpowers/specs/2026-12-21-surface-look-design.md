# The moving targets readable, and the sandstorms redrawn

Designed 2026-12-21 from the owner's words that day. Builds on the convoys and beacons (`2026-12-07-ground-sites-design.md`
§1, §3 and its Built sections) and the desert's hazard (`2026-11-23-planets-design.md`). **Approved by the
owner on 2026-12-21, with two changes** (see "Decided by the owner" at the end, which wins where the text above it differs). Marks:
*(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this spec settles. The
pictures (`docs/mockups/surface-look/`) are from throwaway code on the real game, since reverted.

*(Owner)* "The moving targets on planets, still too dark to see any details." And the desert's wind "looks kind of bad, if
a bit of it is on a cliff, it would just be entirely on that cliff, with nothing on the actual planet. Also they just
look like cylinders."

## 1. Moving targets: why they are dark

- **Paint is not the main cause.** Vehicles wear the `clean` finish, 0.55 metal (`ships.js` `SURFACE`), and their `dark`
  parts are 0.7 metal. Metal shows what it reflects, and the game has no environment map, so about half of the paint's
  light is lost. What is left is a sun, a 0.75 sky light and a 0.1 ambient: a face turned from the sun is black.
- **No rim.** An enemy's rim light comes with its type colour, and ground roles have none.
- **The beacon tints them.** Its red glow is 2.2 times the target's radius across and sits 0.15 over the top, so half of
  it lies over the body.

**Measured** on the final picture (sector 9, seed 7, lamps and beacon hidden): the share of a vehicle's pixels that are
near black (CIE lightness L\* under 15, of 100), and the median L\*.

| Shaded side | Truck, 85 off | Truck, 260 off | Rail car, 85 off | Crawler, 85 off |
|---|---|---|---|---|
| Today | 93%, L\* 0 | 91%, L\* 1 | 92%, L\* 0 | 66%, L\* 9 |
| Proposed | 2%, L\* 29 | 8%, L\* 33 | 7%, L\* 22 | 1%, L\* 42 |

The side in the sun is no better today: 91% near black on the truck.

## 2. Moving targets: the fix

- **A light floor on every face**, the riding gun's too *(Proposal)*: a term in the rim's shader (`rimPatch`) adds the part's own colour as
  light, a little more where it faces you or the sky, so shape still reads. It is set by **luminance**, the same for
  every paint (body 0.075, trim 0.12, dark parts 0.035, linear), because a flat share leaves navy and plum black.
- **Painted, not metal** *(Ruling)*: metalness 0.08 and roughness 0.7, set on the ground target's own materials: the
  `clean` finish is every raider's and stays. Vehicles also get a thin warm rim.
- **Brighter paints, the same hues** *(Proposal; it moves the owner's "dark colours, not black or grey" of 2026-12-08
  to mid-tones)*: cobalt `#2a5ab8` and crimson `#a62436` for the Compact and Hegemony; rust `#b8501c`, bottle green
  `#23803f`, teal `#188494`, plum `#8e2e86` for the rest. Saturation stays over 0.5, lightness goes from 0.2–0.3 to
  0.32–0.44, trims are paler. *(Ruling)* **No rust on rocky or desert ground**: it was the one paint to sink into it.
- **Trims and lamps that draw the shape** *(Proposal)*: a truck gets a pale cab roof, a pale edge round its load and
  along its chassis, side windows, head and tail lamps and two lit slits a side; a rail car, pale roof edges and lit end
  windows. All of a vehicle's glow parts burn at half today's strength (they share one material), so bloom does not wash
  the paint out. **Its size must not move**: a plan is scaled by its furthest part (`finishPlan`), and the size drives the
  hit area, so the trims stay out of that measure (`reach`).
- **The brood** *(Proposal)*: a palette of its own, brighter flesh (violet `#6e38a8`, green `#1f7a5c`, red `#a03248`),
  pale legs, a pale rim. Today it draws from every creature's palettes; those stay as they are.
- **A beacon that clears the body** *(Proposal)*: 1.15 times the radius across and 0.62 over the top, so its lower edge stands
  clear of the target. Colour and pulse as now; the radar's amber one moves too.
- **The fixed targets and guards** *(Proposal)*: give them the floor, the paint finish and the beacon, and keep their
  colours. In a spot check of one of each on five grounds, 55–82% of their shaded pixels were near black on all but one.

**Targets the build must meet** *(Proposal)*, from the shaded side at 250, lamps and beacon hidden, for every paint on
rock, snow, sand, lava and city, and the brood on alien ground:

1. at most **15%** of its pixels near black (the trial: 0–12%);
2. median L\* of at least **22** (the trial: 23–46 at 250; the rail car's 22 above is at 85);
3. a colour difference (CIE ΔE) of at least **15** between its median and the ground's behind it (the trial: 16–45; rust
   fell to 11 on sand from another angle, hence the ruling above).

![Trucks, sun behind you](../../mockups/surface-look/trucks-light.jpg)
![Trucks, shaded side](../../mockups/surface-look/trucks-shade.jpg)
![A city train](../../mockups/surface-look/city-train.jpg)
![A brood](../../mockups/surface-look/brood.jpg)
![Every paint on rock, snow, sand, lava and city, shaded side](../../mockups/surface-look/paints-by-ground.jpg)

The proposed trucks are teal because the rust of today's would not be used on sand. In the last picture (rows: rock, snow,
sand, lava, city) the riding gun keeps its seed's paint, a shortcut of the trial.

## 3. Sandstorms: what is wrong

- **Drawn:** one open cylinder, radius 180–260 and 630 high, its foot 30 under the ground **at its centre**. Centred on a
  mesa (about 150 over the plain) all of it floats at the mesa's top; as the centre crosses a cliff, it jumps.
- **Ruled:** `inStorm` hides whoever is within the radius and under 600 over the ground at the centre, with no lower
  limit: also ships on the plain, where no dust is drawn.
- **Inside:** the fog closes, but in the sky's pale colour, so grey-blue ground meets tan walls.

## 4. Sandstorms: two directions

| | A. A rolling wall of dust | B. A dust tornado |
|---|---|---|
| Looks | A wide bank of billows, 370 high, dust along its foot | A twisting funnel, narrow at the foot, 470 high |
| Rule | Today's: no one sees into or out of it | A new one: it cannot hide you, so it would throw and hurt you |
| Costs | One rule function changes | The desert loses its hiding place; the ocean's waterspout already does this |

**Recommended: A** *(Proposal)*: it keeps what makes the desert different, and it reads as weather.

![On open sand](../../mockups/surface-look/storm-open.jpg)
![Across a mesa's edge](../../mockups/surface-look/storm-mesa.jpg)
![From inside; B at the same spot hides nothing](../../mockups/surface-look/storm-inside.jpg)
![A, just before you enter](../../mockups/surface-look/storm-entering.jpg)

**What a still cannot show:** the billows rolling and the dust streaming at a believable speed, the moment of entry at full
boost, and how a lit convoy reads at speed. Those need the owner's eye in the game.

## 5. Storm A in detail

- **One shape for the rule and the drawing** *(Ruling)*, as the waterspout has (`SPOUT_PROFILE`), in `sim/hazards.js`:
  - *Footprint:* an oval across its drift, 1.6 × the radius to each side and 0.625 × fore and aft. The area is today's, so
    it hides as much ground. The edge is lobed by up to 15% (sines of 3, 5 and 9 round it, from a phase of its own).
  - *Top:* level at the surface's mean height + 370 (`STORM_TOP`, 600 today), so it never jumps at a cliff and still
    covers a mesa. From 45% of that height the sides round in to a dome.
- **How `inStorm` changes** *(Proposal)*: inside means within the lobed oval, narrowed by the dome at that height, under
  the level top; still no lower limit, so the plain and the mesa's top are both covered. It no longer asks for the ground
  height. The billows drawn over this shape stray about 25 either way, soft at the edge.
- **What that does in play** *(Ruling)*: the AI, target locks, the swarm's paint, homing shots and the leech all ask
  `inStorm`, so they follow with no change of their own. Low down you hide in as much ground as before, in a wider,
  shallower shape. **High up you hide less**: over about 400 you are in clear air, where today you are hidden to 610 or
  more. A storm between two ships still blocks neither's sight, as today.
- **Drift** *(Ruling)*: its heading is a field of its own, set once. At the arena's edge it goes back the way it came;
  today it bounces off one axis, which would spin an oval. The lobes' phases are drawn after all three storms are, so
  every storm starts where it does now.
- **The body** *(Proposal)*: a closed shell, its foot at the lowest ground near each column, so the terrain itself cuts
  it: dust stands on the plain, meets the cliff and rolls over the top, and a rock spur sticks out of it. Billows push it
  in and out, lit by the surface's sun, darker in the creases and fading into the sand at the foot. A second, thinner
  shell of wisps streams outside it. Both take the surface's haze with distance; today's storm takes none. Their shader
  ends with three's tone-mapping and colour-space chunks, as the sky's does; today's lacks them, so Low shows other colours.
- **Going in** *(Proposal)*: fog closes with **depth into the edge** (from 25 outside to 35 inside), not on a timer, to
  today's range (`STORM_FOG`, 20 to 160). Fog and sky turn to the dust's colour, bands stream overhead, soft puffs blow
  past, and the shells are not drawn once you are in. Domes and beacons still show through, as today.

## 6. Performance budget *(Ruling)*

Measured on the trial (M2 Pro, 1280×720, a storm filling the screen, frames alternating with and without it): with noise
computed per pixel the storm cost 6.6 ms; with **noise baked once into a small 3D texture, 0.45 ms**, and it looked
softer. Today's costs about 0.03. So baked noise is part of the design. The trial's 8-bit texture bands faintly up close
(`storm-entering.jpg`); the build bakes it at 16 bits.

| | High | Low |
|---|---|---|
| Draws a storm (three on a desert) | 2 | 1 (no wisps) |
| Layers over a pixel, one storm | 2, front faces only | 1 |
| Puffs inside, one instanced draw | 22 | 8 |
| GPU, one storm filling 1280×720 on an M2 Pro | 1.0 ms at most | 0.5 ms at most |

- **A frame** moves uniforms only: no allocation, no terrain lookup (today, one a storm). **At load**, deserts only: the
  noise (64³, 28 ms) and a ground-height map (160², 13 ms), 60 ms at most together.
- **Vehicles** add no draw: trims and lamps merge into the parts already drawn by material. The floor is a uniform in the
  one rim program. The `dark` parts have no texture, so their rimmed form is a **new program**: add it to `rimSwatches`,
  or the first convoy stalls a frame.

## 7. PR plan *(Ruling)*

Two small builds. They share no source file, so they can run side by side (both may add to `scripts/shot-scenarios.mjs`).

1. **Ground targets lit** (Sonnet; no balance). `render/ships.js`, `render/actors.js`, `gen/palettes.js`,
   `gen/shipplan.js`, and `sim/world.js` where a convoy is painted (by ground, and the brood's palette). Tests: every
   paint and part meets the floor; no rust on rock or sand; the beacon clears the target's top; a vehicle's size, hit
   area and deck unmoved by its trims; the first convoy compiles no program. Changed on purpose: `convoysim.test.js` (paint
   lightness, 0.2–0.3 and at most 0.35), `groundtargets.test.js` (the beacon under 0.3 over the top), `rim.test.js`
   (ground targets have no rim patch). The three targets of §2 are measured by a new shot scenario and a small tool in
   `tests/tools/`, by hand, not in `npm test`.
2. **The wall of dust** (Opus: it changes a sim rule). `sim/hazards.js`, `render/hazards.js`, a new `render/storm.js`,
   `render/surface.js` (the sky's dust) and `render/view.js` (hand the hazards the quality, and the sky how deep you are
   in). Tests: `inStorm` on the plain and on the mesa of one storm, over the dome and round the lobes; the top unmoved as
   the centre crosses a cliff; the drawn shape against the rule at sampled points; a storm turning back without spinning;
   storms starting where they did; fog by depth; no terrain call in a frame. Changed on purpose, in `hazards.test.js`: the
   top, the fog's timer, and storms placed by hand (150 from a 200 storm's centre may now be outside, by its heading).
   `npm run bench`, before and after.

Each adds a changelog fragment, checklist lines and a Built section here. Each implies a **minor** version bump.

## Decided by the owner (2026-12-21)

1. **Both storms.** "Can we do both?" So a desert has the wall of dust (A, §5) **and** the dust tornado (B). *(Ruling, the
   coordinating session's)*: two walls and two tornadoes in place of today's three storms. A wall hides you, as today. A
   tornado is seen from afar and hides no one: it follows the ocean waterspout's rule and numbers (a touch hurts a little,
   throws you up and spins you aside, `SPOUT_HURT`, `SPOUT_LIFT`, `SPOUT_AGAIN`), sharing that code, not a copy of it. It
   keeps to open sand, as a spout keeps to its sea: it steers round mesas, sites and the way in, so its foot is always on
   the ground it crosses. It never stands inside a wall. Its look is the trial's funnel, softer: torn edges, dust thrown
   out at the foot, a leaning, swaying column, thinning into the sky, not a hard twisted cone.
2. **Yes**: the wall is 370 high and wider.
3. **Medium colours, but muted**: "it can't be too colorful (that'd be an unserious color)". So the paints of §2 keep
   their hues and their mid lightness but lose strength: weathered, military tones (slate blue, brick, olive, dull teal,
   dusty mauve), saturation about 0.25 to 0.4 in place of "over 0.5", trims a worn off-white or sand, not white. The
   lamps and windows stay small and warm. The three targets of §2 still hold, so what is lost in colour is kept in
   lightness and trim; the builder shows every paint on every ground before settling them. The same for the brood's flesh.
4. **Yes**: the fixed targets and guards get the same light and keep their colours.

The hard edges in the trial's outline (`storm-entering.jpg`, `storm-mesa.jpg`) are a flaw to fix in the build: the shell is
never seen as polygons against the sky. §7's builds stay two; the tornado belongs to the second.

## Built: the wall of dust and the tornado (PR #262, branch `dust-storms`)

Two walls and two tornadoes a desert. Rules in `sim/hazards.js`, drawing in the new `render/storm.js`.

- **One shape.** `stormGap` measures how far a point is from a wall's edge (the lobed oval, narrowed by its dome, under the
  level top); `inStorm` is its sign. The shader walks the same formula (`WALL_GAP`), and the tornado's `FUNNEL_GAP` the
  same `funnelRadius` and `funnelLean` as `inSpout`. `tests/storm.test.js` runs both shaders' formulas as JavaScript
  against the sim's.
- **A walked volume, not a shell** *(Ruling)*. §5 proposed two displaced shells. A shell's corners are what the owner's
  note asked to be rid of, so each storm is one plain hull whose shader walks the view ray through the dust. The outline is
  soft from any distance, rock stands out of the dust at the right depth, and it is one draw a storm where §6 allowed two.
  The wisps are in the same draw, on High only.
- **The tornado is a waterspout** *(Ruling)*: it lives in `hazards.spouts` with a `funnel` of its own (`TORNADO`; the
  sea's is `SPOUT`), so the touch, hurt, throw and wait are one code for both. 470 high, leaning up to 40, swaying; the
  rule leans and sways with the drawing. Its dust thins over the top 28% (`thins`), and it touches only as far up as half
  of that is left (404), so nothing hits you where there is little to see. A touch spins you round the leaning column.
- **Where a tornado goes** *(Ruling)*: ground no more than 20 over the mean, at 12 points 60 round it, off the clearings,
  and 110 or more from a wall's edge; where the next step would break that, it turns. A wall turns back from a tornado as
  it does at the arena's edge. Over 60 surfaces and three minutes each, none was stuck, and none came nearer than 110 as `stormGap`
  has it (93 in true distance, by the reviewer's count: `stormGap` leaves out the lobes' slope, so off a lobe's steep side it
  reads up to twice too far; it is exact on the edge, which is what hides you).
- **Drift** *(Ruling)*: a wall turns back by undoing the whole step, its heading kept. The first two storms start where
  they did before; the lobes' phases and the tornadoes are drawn after.
- **The fog closes by shares** *(Ruling)*: from 25 outside to 35 inside, each step of depth takes the same share of the
  view, so it never opens on the way in. On Low, three lays fog on after its film curve, so the fog there is given the
  dust's colour as the curve shows it (`filmed`); otherwise far mesas stood out dark against the dusty sky.
- **Seen from afar** *(Ruling)*: distance hazes a storm by nine tenths at most, so it is still there across the arena.
- **Cost**, on an M2 Pro at 1280×720 (the GPU time of a frame with the storm less one without; the machine was busy with
  other builds, so these are the best of the rounds and a little high):

  | | High | Low |
  |---|---|---|
  | A wall filling the screen | 0.64 to 0.85 ms | 0.45 to 0.53 |
  | Its edge, the camera in it | 0.68 to 0.85 | 0.45 to 0.52 |
  | Beside a tornado | 0.42 to 0.47 | 0.42 to 0.44 |
  | Deep inside (fog and puffs) | 0.10 | 0.07 |

  High is inside its 1.0; Low is at its 0.5, the last readings (0.45, 0.49 and 0.43) under it. A whole frame at 1728×1000
  and ratio 2 (`npm run gpuframe`, where `stormwall` and `tornado` are new): a wall filling the view 10.9 ms on High and
  1.8 on Low, a tornado close by 10.7 and 2.3, deep inside 7.7 and 1.4, a desert with neither near 7.6 and 1.5. The
  budget there is 12 on High. At load, about 50 ms for the noise (once, then kept) and 20 for a desert's height map, on
  the busy machine: the first desert is about 10 over the 60 budgeted, every later one 20.
- **The sim's step** on a desert goes from 0.012 to 0.052 ms (processor time, best of rounds against main): each tornado
  looks at the ground at 13 points a step. A boss fight's step is about 0.17, and no other biome's changed, so
  `npm run bench`, which flies no surface, was not run.
- **No HUD text.** The waterspout has none (nothing in `ui/` reads its event), so the tornado is named in
  `docs/how-to-play.md` only.
- **Shots.** `npm run shot -- storms --gpu`: fourteen views, on High and then Low.
- **Review** (a fresh Opus reviewer on the whole diff). Fixed, each with a test that failed first where there was
  something to test: the tornado hit ships near its top, where its dust had all but gone; deep in one wall the other
  storms were still marched and thrown away; the wall's hull could cut the dust spilling at its foot; a touch spun you
  round the tornado's foot, not its column; Low lit the oval as if it were round. Added tests for the sway, Low's fog
  colour and what a sector's end frees. Not changed: `stormGap`'s distance off a lobe's steep side (above), which only
  makes the fog close over a shorter way there.

## Built: ground targets lit (build 1, branch `lit-targets`)

What was built: a floor of light on every painted part of a ground target (`render/ships.js` `lightGround`, chosen by
`buildShipMesh`'s `ground`, which the view sets from `ship.grounded`), painted not metal; muted convoy paints by ground
and a brood's own (`gen/palettes.js`); trims, windows and lamps on trucks and rail cars; a smaller, higher beacon; the
fill shader shared with the capital's hull (`render/fill.js`); the measuring tool `tests/tools/groundlit.mjs` and its
`ground-lit` shot scenario. No balance change: sizes, hit areas and decks are pinned by a test.

Rulings:

- **Floors** are body 0.095, trim 0.14, dark parts 0.05 (§2 said 0.075, 0.12, 0.035): the muted paints are darker than
  the trial's, and on rock they came out at L\* 21.
- **Paints** (saturation 0.26–0.38): slate blue `#476190`, brick `#994850`, clay `#8d5e3f`, olive `#677740`, dull teal
  `#407277`, dusty mauve `#874f73`; trims worn off-white or sand. The brick leans to crimson and a little lighter: a
  truer brick fell to ΔE 7 against rock. Clay stands for §2's rust and is not picked on rock or sand.
- **A brood**: each sac wears one of three palettes of its own (violet, green, wine), pale legs, a pale rim; its riding
  spitter keeps its creature palette. A flesh skin keeps its wet finish; its own glow counts toward the floor.
- **Rim**: vehicles and the brood carry a thin one (the palette's existing `rim`); fixed targets a black one, so every
  ground part is one patched program, held by the view's swatches.
- **Lamps** burn at half (the palette's `lamps`). **Trims** size nothing: the vehicle's `reach` is its bare parts'.
- The Encounters tab stages ground targets as the game does, so they are lit there too; the hangar's ship previews
  are not ground targets.

Measured (`node tests/tools/groundlit.mjs`, seed 7, sector 9, 250 off the shaded side, lamps and beacon hidden): every
convoy paint on rock, snow, sand, lava and city and each brood palette meets the three targets of §2 (near black 2% at
most, median L\* 25 or more, ΔE 16 or more; the tightest are the green sac on alien ground and the brick on rock). The fixed target and guard measured on each ground (from 105 off) are
12% near black at most.
