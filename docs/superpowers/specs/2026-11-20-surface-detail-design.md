# Surface detail: ground, props, sites and landmarks

Status: **approved** by the user on 2026-11-20. A fresh builder check was read first and its two questions
settled as my calls (what may damage a structure, and how open a site keeps its targets). Calls the user did not
make are marked as mine.

## Intent

Planet descent shipped (PRs #20–#22): a planet sector dives to a streamed surface in one of five biomes and
destroys 4–6 ground targets there. Playing it, the user found two things wanting:

- **The surfaces feel bland and empty.** Their words: "each biome feels very bland and empty. Is biomes the only
  way to go? Any way to blend anything else in? Build more ontop?"
- **The ground targets are lonely.** They asked for "some bigger structures to include with the current ground
  targets, some more different sized targets, whether it is passive or aggressive. Some can be shot and some can
  be destroyed but isn't a requirement (still gives pts)". Asked what the structures should add, they said "you
  pick". My pick: **cover to fly round, more points to earn, and a lived-in look**, so a target stands inside a
  place rather than alone on bare ground.

The answer to "is biomes the only way?" is no: **the biome stays as the base layer, and layers go on top of it.**
The user chose this approach and its order, and asked to go straight to the design.

**What success looks like.** At 50–150 units over a surface there is always something near to read speed and
height against, and something to weave through. Every surface has a few places worth flying to: the sites with
the targets, and one landmark seen from far off. Two surfaces of the same biome look like different places.

**Goals.**
- Ground that reads as a material up close: grain, rock strata, patches, ripples, snow, wet shore.
- Things standing on the ground, per biome, some small enough to skim over and some big enough to fly round.
- Targets set inside sites with optional structures: some shoot back, some just stand, some soak shots; the
  optional ones pay points and never gate the objective.
- One landmark per surface, a reference point you can see across the map.

**Non-goals.**
- New biomes. The five stay.
- Anything in space. Space sectors are untouched.
- Landing, ground vehicles, interiors.
- Image textures or model files. The game is one HTML file (about 271 KB) and everything in it is procedural.

**Anti-goals** (what would make this a failure even if it works):
- **A slideshow.** A surface that stutters, or fights the chunk streaming, is worse than a bland one.
- **Clutter that kills you unfairly.** A solid thing you could not see, or could not tell from a decorative
  one, ending a run.
- **A harder objective.** The required targets stay as findable and as killable as today.
- **Sim and screen disagreeing.** A bolt that stops in thin air, or a ship flying through a rock that is drawn.

## How it works today (what this touches)

- **Terrain** (`src/gen/terrain.js`). `createTerrain(planSurface(seed, biome))` is a pure heightfield: one height
  formula per biome over a 4000 × 4000 field (`SURFACE.half` 2000), with `heightAt`, `surfaceAt` (the liquid's
  level where it is higher), `liquidAt` and `normalAt`. The sim and the view share the one terrain object.
- **Ground look** (`src/render/surface.js`). 320-unit chunks of 32 × 32 cells (10 units a cell) stream within
  1900 of the camera, two built a frame. Colour is per vertex only: low → high by height band, lerped to the steep
  colour by slope, a lava glow, and a ±6% grain hash. One `MeshLambertMaterial({ vertexColors })` with radial fog.
  At 10 units a cell, everything under about 20 units across is a flat smear, which is most of the blandness up
  close.
- **What stands on it.** Only the ground targets (`generator`, `flak`, `hive`: enemy roles with `grounded: true`)
  and dormant mimics, placed by `placeGround` on spots from `groundSpots` (dry, level, 350 apart, 500 from the
  start). There is nothing else.
- **The objective.** Every grounded enemy that dies calls `targetDown` (`world.js`, `destroy`). So an optional
  grounded enemy cannot exist today without being counted.
- **Obstacles.** In space, rocks and hulk spheres sit in `sim.obstacleGrid`, and everything already uses it: ship
  collision, ramming, bolts and beams stopping, AI avoidance (`ai.js` `avoidance`), spawn clearance. A rock has
  `hp` and is broken by `shatter` (into fragments) at zero; a hulk sphere has `hp: Infinity` and is never broken.
  **On a surface the grid is empty**, and two of its users skip it there: `collideTerrain` only touches the ground,
  and `isClearSpawn` only checks height. Bolts, beams and AI avoidance already query it everywhere. So solid things
  on a surface get bolts stopping and avoidance for free; ship collision and spawn clearance on a surface must be
  made to query the grid too, and anything breakable in the grid needs its own way to break (not `shatter`).
- **AI near the ground.** `pullUp` samples the terrain ahead; `avoidance` steers off obstacles in the grid.
- **Quality.** `high` / `low` (bloom, pixel ratio). The `P` overlay shows frame and GPU times.

## Approaches

1. **More biomes.** More kinds of planet, but each one is still a coloured heightfield with nothing on it. It
   answers variety between surfaces, not emptiness within one. Rejected.
2. **Hand-made set pieces.** Authored outposts or tiles dropped on the terrain. They look good the first time and
   the same every time after, they cost file size, and they fight a procedural game. Rejected.
3. **Layers on the biome (chosen by the user).** Keep the biome as the base and add procedural layers, each its
   own PR that leaves the game playable:
   - **A. Ground detail:** the ground shader draws fine detail per pixel. Look only.
   - **B. Props:** things scattered on the ground per biome; the big ones are solid.
   - **C. Sites and landmarks:** the targets inside built places, optional structures, one landmark.
   - **Later:** a per-surface overlay (craters, a canyon river, overgrowth, ruins) and weather particles.

   Each layer multiplies the others: five biomes × a seed-picked mix of props, sites and landmark make far more
   distinct places than new biomes would.

## The design (my calls unless the Intent above made them)

### A. Ground detail

The ground material keeps vertex colours as its base and adds detail per pixel, in the fragment shader
(`onBeforeCompile`, like `radialFog`), from the world position and normal. Each part is a few lines of noise:

- **Grain:** two octaves of value noise at about 2 and 12 units, ±8% brightness. It kills the smear up close and
  gives a sense of speed when low.
- **Patches:** one octave at about 150 units shifting the colour toward a second shade of the biome's palette
  (a darker, a redder, a paler one), so a plain is not one flat colour.
- **Strata** (rocky, desert): on steep faces, bands across world height, their edges warped by noise, alternating
  the steep colour lighter and darker. Cliffs and mesas read as layered rock.
- **Sand ripples** (desert): on gentle slopes, fine stripes across the wind (`plan.wind`), broken up by noise.
- **Snow and frost** (ice; rocky above its high band): faces pointing up whiten above a noisy height line.
- **Wet shore** (ocean, and any water): ground within a few units over the water's level darkens and shines a
  little.
- **Lava crust** (lava): the existing glow near the lava level gets cracks: a noise threshold that lets the glow
  through in thin lines.

The look per biome is a small table in JS (which parts are on, their scales and shades), passed as uniforms, so
the shader is one program for all biomes. **Low quality** drops the fine octave and the ripples (my call).

### B. Props

Things standing on the ground, scattered by noise so they come in fields and clearings, not an even sprinkle.

**Per biome** (my calls; a builder may vary the shapes, not the idea):

| Biome  | Small (decorative)                 | Big (solid)                          |
|--------|------------------------------------|--------------------------------------|
| rocky  | boulders, scree                    | rock spires, standing slabs          |
| ice    | ice shards, frost lumps            | ice pillars, leaning ice blades      |
| desert | alien shrubs, small rocks          | stone arches, tall cactus-like growths |
| lava   | obsidian spikes, smoking vent cones | obsidian towers, basalt columns     |
| ocean  | reef heads near the shore          | sea stacks out in the water          |

**Sizes.** Small props stand under about 8 units and are never solid: you can fly through them, and they are
there for texture and speed. Big props stand about 30–150 units and are **always solid**. The two never look
alike: a big prop is many times a small one, so the anti-goal "a solid thing you could not tell from a decorative
one" is met by size alone (my call).

**Solid means solid.** Each big prop is one or a few spheres (a spire as a stack, an arch as a curve of them,
like a hulk's) in the sim's obstacle grid, with `hp: Infinity`. With that, bolts and beams stop on them and fliers avoid them through the code that already
does this in space. Ship collision and spawn clearance on a surface are changed to check the grid as well as the
ground (see How it works today), so ships collide with them as with a hulk and spawns keep clear of them. Flying low
becomes weaving through.

**Where they go.** One pure function, `propsInChunk(terrain, seed, i, j)` in a new `src/gen/props.js`, gives a
chunk's props: kind, position, size, turn, and for a big one its spheres. It depends only on the seed, the chunk
and the terrain, so the sim and the view always agree. The sim collects the big props of every chunk of the field
when the surface is built (a few hundred spheres; my estimate); the view builds each chunk's props when it builds
the chunk. Props stand on dry ground below a slope limit (spires may stand on steeper ground than boulders), sink
a little into it so they never float, and keep out of **clearings**: the start, and each ground target's spot
(with room for the target and a margin). The clearings are fixed when the sim is built, before the props, and the
view reads them from the sim.

**Drawing.** A chunk's props are merged into one mesh per chunk with vertex colours from the biome's palette (one
draw call a chunk, like its ground), with the ground's detail shader so they sit in the same light. Small props
are only built for chunks within about 800 of the camera (my call); big ones out to the fog's end, so a spire never
pops in close.

### C. Sites and landmarks

**Sites.** The required targets stop standing alone: they stand in **2–3 sites**, each a built place on levelled
ground holding 1–3 of them (the sector's 4–6 targets shared out). What a site is follows the targets in it (my
calls):

- **Outpost** (generators, flak): a compound with walls, masts, fuel tanks, a silo or two, and flak emplacements on
  the walls.
- **Mining camp** (rocky, desert, lava, when its targets are generators): silos, fuel tanks and tall gantries round
  a pit.
- **Nest** (hives): organic growth instead of buildings: bone spires and spore pods round the hives.

**Level ground.** A site needs a pad. `createTerrain` takes a list of pads (centre, radius, height) and blends the
height to each pad's level over a rim, so the site sits flat and the sim and view see the same ground (my call).
Sites are chosen first on the unflattened terrain (dry, not too steep, apart from each other and from the start,
like `groundSpots` today), then the terrain is built with their pads.

**What stands in a site.** Every piece is one of these:

| Kind | Example | Solid | Destroyed by | Points | Counts for the objective |
|------|---------|-------|--------------|--------|--------------------------|
| Required target | generator, flak, hive (today's) | yes | shots | as today | **yes** (marked on the HUD) |
| Optional, aggressive | flak emplacement on a wall | yes | shots | as a flak | no |
| Optional, passive | fuel tank, mast, silo | yes | shots | yes | no |
| Cover | wall, bunker, the landmark | yes | nothing: it soaks shots | none | no |

- **Required targets** are unchanged in how they fight, score and count.
- **Optional aggressive** pieces are the existing grounded `flak` role, flagged as not part of the objective. They
  shoot back, so a site is dangerous to linger over, and killing them pays like any flak kill.
- **Optional passive** pieces are a new kind of thing in the sim: a **structure**. A structure has hp, its spheres
  in the obstacle grid, and points; it has no AI and does not fly. Shot to zero it explodes and pays its points
  into the score and combo, with the same popup a kill shows. It is not a kill in the run's kill count (my call:
  kills are ships). Three kinds, my values to tune:
  - **Fuel tank:** small, low hp, cheap points; it **explodes in a blast** that damages what is near, other tanks
    included, so a row of them goes up in a chain. The blast hurts the player too: flying through a burning row is
    a choice.
  - **Mast:** tall and thin, middling hp and points.
  - **Silo:** big, lots of hp, the most points of the three.
- **What damages a structure** (my calls):
  - **Only the player's weapons:** bolts, beams, and the blasts of the player's missiles and mines. An enemy bolt
    stops on a structure and does it no harm, so cover is cover for the player, and an enemy can never set off a
    tank beside the player. Breakable things in the grid get a dispatch by kind: a rock shatters, a structure
    explodes; and `blast`, which reaches only ships today, reaches structures too.
  - **A tank's blast** damages everything in range: ships of both sides (the player included), other structures,
    and required targets. A tank by a target is a way to hit the target; that only makes the objective easier.
  - **Payment.** Every structure destroyed pays, whether shot or caught in a chain (every chain starts with the
    player, since only the player can break one). A structure's points are multiplied by the combo and keep its
    timer running, but **do not raise it**: only kills raise the combo, so a row of tanks cannot pump it to ×8
    for free.
- **Required targets stay as open as today** (my call, against the anti-goal "a harder objective"):
  - Nothing taller than the target stands within about 40 units of it, and nothing stands over it: every required
    target can be hit from above and along at least one low approach clear of cover.
  - Walls and bunkers ring the site's edge, not its targets.
  - Optional flak emplacements are few: none in sector 3, then one per site, up to two per site from sector 9.
    They make a site more dangerous to linger over, which is the point of aggressive pieces; they never shield a
    target.
  - The pilot test is not the guard for this; a site test is: from straight above each required target, and along
    its open approach, a bolt reaches it.
- **Cover** is a structure with `hp: Infinity`: walls and bunkers inside sites, and the landmark. It is what lets a
  site be flown through and fought round.
- **HUD.** Only required targets are marked, as today. Optional pieces are found by flying over a site; a site is
  visible from afar by its size.

**Root fix: what counts for the objective.** `destroy` today calls `targetDown` for every grounded enemy. It
should call it for enemies flagged as objective targets, set by `placeGround` on the required ones. This replaces
the "grounded means required" rule rather than adding an exception to it: the old rule only held because every
grounded enemy happened to be a target.

**Landmark.** One per surface, indestructible cover, tall (150–300 units) and placed 800–1500 from the start so it
is a reference across the map. Per biome (my calls): **rocky:** a crashed capital ship, built from the space hulks'
own generator and geometry (`planHulks`, `hulkGeometry`) half buried in the ground; **ice:** a giant creature's
ribcage; **desert:** a ring of ancient obelisks round a broken arch; **lava:** a derelict mining rig on legs over the
lava; **ocean:** a ruined platform on stilts out in the sea. Its spheres go in the obstacle grid like everything
solid. It pays nothing: it is a place, not a target.

### Later (not designed here)

- **Overlays:** one per surface, picked by the seed, changing the terrain itself: a crater field, a river canyon
  cut through the field, overgrowth spreading over the ground, ruins in the open. It makes two rocky surfaces
  different places at the largest scale. Designed in "Built later: overlays" below.
- **Weather:** particles in the air near the camera per biome: dust, snow, embers, sea spray. Cheap, and it sells
  speed.

Each gets its own short design when its turn comes.

### Built later: overlays

Approved by the user on 2026-11-25 to build. Every call in this section is my own unless it says otherwise.

**What an overlay is.** One per surface, picked by the seed: a large shape that changes the ground itself, laid
over the biome's noise before anything is placed on it. It lives in a new `src/gen/overlays.js`; the surface's
plan carries it (`plan.overlay`), and `createTerrain` folds it into the one height function every consumer shares.

**Which biomes get which.** PR A builds the two that reshape the height field; PR B adds the two that stand on it.

| Biome  | PR A                   | PR B adds               |
|--------|------------------------|-------------------------|
| rocky  | crater field, river    | overgrowth, ruins       |
| ice    | crater field, river    | ruins                   |
| desert | crater field, river    | ruins                   |
| lava   | crater field, river    | none                    |
| ocean  | none                   | overgrowth, ruins       |
| city   | none, ever             | none, ever              |

- **Ocean: none in PR A.** The sea already cuts its ground into islands: a crater field or a canyon would mostly
  vanish under the water, and the islands are too small to hold either. The ocean's own come in PR B: overgrowth
  on its islands and ruins in its shallows.
- **City: none, ever.** Its ground is its districts' plots and avenues (see districts.js and city.js), levelled
  and paved; a crater or a canyon would cut through domes and streets, and ruins are what a city already is.
- **Lava: no PR B kind.** Nothing grows on it, and its derelict rig is already its ruin.
- **Ice, desert: no overgrowth.** Nothing to grow on.

**How the seed picks.** `planOverlay(seed, biome)` draws from `createRng(seed).fork('overlay')`, a new stream, so
no existing stream shifts: the sky, palette, sun and wind (`surface`), the noise (`terrain`), the sites, props,
hazards and landmark all draw as before. The kind is picked from the biome's list, then the kind's parameters
from the same stream. When PR B lengthens a list, a seed's pick changes; nothing stores a pick, so that is fine (see
PR B's ruling below for how it spreads).

**The crater field.** A field of radius 650–950, its centre 450–900 from the start (so it keeps inside the
arena), holding up to 12 craters: 7–12 are drawn, and one that finds no room in the field is left out (never
fewer than 5 over the first thousand seeds). The first is big (radius 150–220), the rest mostly small (30–140,
skewed small). A crater's profile, by `t` its distance over its radius: a floor `depth` (0.18–0.28 of its radius)
under the ground out to 0.3, keeping the ground's own gentle relief; a bowl
rising to a rim crest `rim` (0.05–0.09 of its radius) over the ground at 1; an apron falling back to the ground by
1.5. Craters are kept apart by their aprons, so each point is in at most one, and its depth and rim are bounded.
The profile is added to the ground, so a crater on a slope tilts with it, as real ones do. On lava a deep crater
dips under the lava's level and fills with it.

**The river canyon.** A winding band crossing the whole field: a centreline along a seed-drawn direction, offset
from the start, meandering by two sine waves (amplitudes 120–250 and 30–60, wavelengths of some 2500–3800 and
950–1400), never much more than 45° off its direction. Across it: a flat floor 25–45 either side of the centreline at a
fixed `floor` level, then walls rising back to the ground over `bank` (90–140) plus 0.35 of their height, so a
wall through a high ridge is wider and on average never steeper than about 2.9 rise over run, while one through a
plain is a short bank. Its water is the surface's liquid:
- **rocky, ice, desert** have none of their own, so a river brings water: `plan.liquid` becomes water at a level
  just under the lowest the biome's noise can reach (its `low`), and the floor 8–16 under that. The water is the
  same plane at the level an ocean's is, flown over the same way, and since no ground but the river's floor is
  lower, only the river is wet. It has no wet shore, seabed tint or foam yet: the ground detail table gives those
  to the ocean alone (backlog).
- **lava** has its lava: the floor goes 8–16 under the lava's level, and the canyon fills with a lava river.

The canyon only lowers the ground (it never raises a low under its floor).

**How it combines.** `height = pads(overlay(noise))`. The overlay works on the biome's noise and its own canyon or
crevasses: a crater on a canyon's floor is a crater in the canyon; the river cuts through the base canyon. The
pads come last, so a site levels whatever ground it stands on, overlay and all.

**Keeping what depends on the ground working.** Every consumer already samples the one terrain object
(`heightAt`, `surfaceAt`, `liquidAt`, `normalAt`), so all of them see the overlay alike, and nothing else changes:
- **Sites** are planned on the overlaid ground as on any other: a crater's rim or a canyon's wall is too steep for
  a pad, so they stand round them, or on a big crater's floor where it is flat enough. Their pads stay level
  because pads are applied after the overlay.
- **The start stays as it was.** No overlay reaches within 300 of it, so the arrival, the start's height and a
  bare sim's centre pad are unchanged.
- **Ground targets, formations, props, hazards, the landmark** judge their ground through the terrain as they
  do now: dry, level enough, the right depth. A vent stays off the lava river. A rockfall still falls where the
  ground was already a cliff; the canyon's walls, kept under about 2.8 rise over run, seldom pass its 3.
- **Low flight, collision, AI terrain-follow, bolts meeting the ground** all read `surfaceAt`, so a ship skims
  the river's water and dives into a crater on the same height the view draws.
- **The ground view and detail shader** read heights per vertex and the liquid's level as uniforms, so a canyon's
  walls take the steep colour and strata.
- **Determinism.** Where the overlay is absent the height is the base's to the bit. A formation whose ground the
  overlay does not reach stands exactly where it did. Sites stand exactly as they did when the overlay reaches
  none of them. When it moves one, the sites after it may move or be laid out differently even where the overlay
  is far, because every site's layout draws from the one `sites` stream in turn (and the run's later draws with
  them). A per-site stream is the root fix, but it would re-lay every existing surface's sites, so it waits
  (backlog). Tests over many seeds prove what holds.

**Cost.** The shapes are drawn once with the plan (some 50 µs). A height sample, which the sim takes every frame
(collision, terrain-follow, shots meeting the ground), pays one distance check past the overlay: the craters'
bounding circle, or the river's meander band, outside which it skips the meander's sines. Measured over 80,000
samples, an overlaid sample costs 0.95–1.10 of the base's with craters and 1.15–1.19 with a river. A test holds it
under 1.3 in every biome by counting the work, not timing it (a wall-clock ratio swung past 1.3 with the suite's
files running in parallel): one ground sample, under 2.5 crater tests a sample, the meander on under 45% of samples
(`tests/workkit.js` gives what each costs).

**PR B: overgrowth and ruins (built).** These two stand on the ground rather than reshape it: `overlaid` returns
the base for them and `overlayReach` is Infinity, so no height of theirs reaches the one height function. The calls
below are mine.

- **Ruling: how the pick spreads.** Every kind a biome has gets an even share (rocky a quarter each; ice and desert a
  third each of craters, river, ruins; the ocean half each of overgrowth and ruins; lava as before). The pick is a
  table of bands on the stream's first draw `u` (`OVERLAY_BANDS`), laid so each PR A kind keeps the *start* of its
  old band (craters were `u < 1/2`, rivers the rest): rocky `[craters 0–1/4, overgrowth 1/4–1/2, river 1/2–3/4,
  ruins 3/4–1]`, ice and desert `[craters 0–1/3, ruins 1/3–1/2, river 1/2–5/6, ruins 5/6–1]`. The pick still takes
  exactly one draw, so a seed that keeps its kind keeps every parameter (a test holds 887 such seeds' overlays to
  PR A's hash). **What changes for existing seeds:** half of rocky seeds (craters with `u` in 1/4–1/2, rivers past
  3/4) and a third of ice and desert seeds now have overgrowth or ruins instead; every ocean seed gains one where it
  had none; lava and city seeds are untouched. Where a seed changed kind, its ground, sites, targets, props and
  vents may differ. The first draw is the same for every biome of a seed, so the biomes' picks are correlated (a seed
  with rocky ruins has ice, desert and ocean ruins too); a planet's biome is fixed by its seed, so no player sees it.
- **Overgrowth.** `{ x, z, radius, lobes }`: radius 300–500, its centre 450–1100 from the start, the best of 8 drawn
  centres by its ground (dry points count, gentle ones twice), which puts an ocean's over its islands and a rocky
  one's in its vales; the base ground for judging is built only when overgrowth is picked. The mask (`growthAt`) is
  full within 0.55 of a lobed edge (three waves round it, 3, 5 and 8 to the turn, each 5–12% of the radius) and fades
  to nothing at it. It is lobed rather than a noise field so the ground shader computes the very same mask from five
  uniforms; the shader adds its own noise inside it for patches. In `createProps`: the chunk's scatter draws exactly
  as before, but a try of a kind that grows is kept at least as often as the mask says and turns to growth that often
  (boulder and rock to moss mounds, scree and scrub to fern clumps, the size at the same share of the range), and an
  overgrown chunk then takes 120 more tries of growth from its own `growth i j` stream. Growth stands on steeper
  ground than stones (normal y 0.75) and judges its ground on 8-point rings (it is under 3 across), so a growth prop
  costs about half a stone's height samples. Off the mask every prop is as before. In the core the dry scatter is 4–9
  times as thick on a rocky map and 10 or more on an ocean's islands. The shader greens level ground in moss patches
  and streaks thin vines down steep faces (the formations' too, drawn with the ground material), never under the
  liquid; Low quality changes nothing of it. No sim change: growth is small props, never solid.
- **Ruins.** The overlay holds `{ radius (200–350), pieces (15–30), yaw, layout }`; `planRuins` (ruins.js) lays the
  cluster out on the ground from `layout`, after the landmark, so the sites and the landmark are exactly as without
  it. The cluster's centre is drawn 600–1500 from the start, its whole circle inside the arena and clear of the start
  by START_CLEAR, of every site's centre by the landmark's gap (pad, rim and 55) and of the landmark by its reach and
  40; of up to 400 drawn centres, at most 24 that suit are laid out and the first holding enough pieces is kept. A
  cluster is groups on one grid (the overlay's `yaw`, by right angles): first the toppled tower (an 8-sided broken
  stump and two or three blocks lying where it fell), then walls (two to four runs stepping down, a breach between
  some, sometimes a corner) and colonnades (three to six broken columns) in turn. Each group is a formation's shapes
  (columns and slabs, so `spheresOf` and the prop renderer serve them) on one pad of its own, its pieces' reach plus 2,
  pads kept apart by 8 past their rims. On dry ground the pad stands at the middle of its ground, which may vary by at
  most 12 under it and its 16 rim. **Ocean:** its shores are too steep for that (most fall over 0.5 a unit), so an
  ocean's pads are drowned plazas: levelled 0.35 of the group's lowest piece under the sea, centred in water, over
  shallows within 45 of that level, blending back over 25 (as steep as a site's shallows pad); its cluster is
  centred where the sea is under 15 deep. Every piece then rises at least half out of the water. Over 480 surfaces,
  120 of each biome in a run and not, all but one have their ruins; where none fit (the sites and the landmark crowd
  the ring) the surface stands with no overlay.
- **Ruins in the sim.** The pads go to `createTerrain` after the sites' (`sim.terrain.pads`), so collision, low flight,
  terrain-follow and every placement read the levelled floors the view draws. The pieces' spheres join the props' as
  unbreakable rocks in the obstacle grid (the landmark's path): bolts and the lance stop on them, a ship is pushed out
  and hurt, and `avoidance` (which enemies and wingmen steer by) pushes off them. Each pad (with its rim) is a
  clearing, so formations, the scatter, vents and mimics keep off. `sim.ruins` is the cluster; the view draws its
  pieces as one prop mesh in the ground material. A bare sim has none.
- **Cost.** A height sample with the ruins' pads costs under 1.3 of the ground without them; overgrowth leaves the
  height function as it is. Planning the ruins takes about 1 ms (some 1,900 height samples on average, 7,300 at most
  over 40 surfaces; the test holds the mean under 8,000). An overgrown chunk's props cost at most 6,000 height
  samples, no more a prop than a bare chunk's.
- **Cost, later (backlog pass, sides 1).** The ruins' pads made every height sample on the map test each of them
  (1.13–1.24 of the ground's cost, timed), against the one bounding check PR A's design gives a sample. `createTerrain`
  now files its pads by the 128-unit cells their reach meets, so a sample tests only the pads near it, to the same
  heights; the ruins add under half a pad test a sample, and the test counts that rather than timing it.

## How it would be built (each PR leaves something playable)

1. **PR A, ground detail.** The per-biome detail table and the shader on the ground material; the Low quality cut.
   No sim change. Tests: the detail table's shape per biome (every biome has its parts and they are in range) and
   that the material still compiles through `gfx.compile`; the look is checked by eye per biome on a bench build.
2. **PR B, props.** `src/gen/props.js`; the sim's big-prop spheres and clearings; the view's per-chunk prop
   meshes; ship collision and spawn clearance on a surface checking the grid. Tests: `propsInChunk` is
   deterministic; the sim's solid props are exactly the view's big props; none in a clearing or in liquid or
   floating; every biome makes some of each size; a bolt stops on a big prop; a ship takes collision damage from one;
   no enemy spawns inside one; a flier steers round one; the planet-sector pilot still passes.
3. **PR C, sites and landmarks.** Pads in `createTerrain`; site planning in place of scattered spots; structures
   (hp, blast, points) and cover in the sim and a renderer for them; optional flak emplacements; the objective flag;
   the landmark per biome. Tests: only flagged targets count for the objective; an optional emplacement or structure
   pays points and leaves `objective.left` alone; a fuel tank's blast chains to its neighbour and hurts a ship in
   range; an enemy bolt does a structure no harm; a structure's points do not raise the combo; every required target
   can be shot from above and along its open approach; cover never breaks and stops bolts; a pad is flat under its site; the landmark stands, is solid and is
   clear of the start; the pilot still clears a planet sector.

Each PR gets the usual CHANGELOG entry, a bench check in the browser, and a fresh reviewer before it merges.

**Performance budget (my call).** Before PR A, record the surface's frame and GPU times with the `P` overlay on a
bench build at High and Low, over a fixed low pass across each biome. After each PR the same pass stays within
about 10% of that, and never drops below 60 fps where it held it before. If a layer misses, it is cut back (fewer
small props, a shorter small-prop range, fewer detail octaves at Low) before it merges.

**Semver.** Each PR is a **minor**: new backward-compatible behaviour.

## Built later: weather

Approved by the user with the overlays as the two "Later" items. What follows is my design; every call in it is
mine unless the Later list made it (particles near the camera per biome: dust, snow, embers, sea spray).

**What it is.** Motes in the air round the camera on a surface, one kind per biome. It is purely a look: the
surface's gameplay weather (its hazards: sandstorms, waterspouts, rockfall and the rest) is untouched, the sim is
not changed, and nothing draws from the sim's RNG streams. Its scatter comes from a render-side seed,
`createRng(seed).fork('weather')`, a stream of its own from the sector's seed, so a surface's motes are the same on
every visit and the sim never sees them.

**Per biome** (the table is `WEATHER` in `src/render/weather.js`; values tuned by eye):

| Biome  | Mote | Look | Drift |
|--------|------|------|-------|
| rocky  | dust | pale grey-brown specks, soft | a slow drift down the wind |
| ice    | snow | the most, white flakes, the biggest | falling and swaying, a little wind |
| desert | blown sand | many fine tan grains, low over the dunes | fast along the wind, barely falling |
| lava   | embers | the fewest, orange, glowing (additive) | rising and wavering, thinning out above the lava |
| ocean  | sea spray | pale droplets, low over the water | fast along the wind, thinning out above the sea |
| city   | drizzle | thin, cool grey drops | falling fast, so even at a standstill each is a short streak |

The city's is my call: a light drizzle, not the haze or ash first guessed. A haze is what the fog already draws, and
ash says "ruin" when the city is lived in; rain is the one kind of weather a city reads as, and its fall is a streak
of its own, so it sells speed even hovering.

**The look.** Each entry gives a count (700 embers to 1,800 snowflakes, in a box 160–180 units a side), a size across
in world units (0.05 for a raindrop's width up to 0.18 for a snowflake), a colour and opacity, a blending (normal, or
additive for embers), a drift (a speed along the surface's own `plan.wind`, a fall that is negative for rising
embers, and a sway), and optionally a ceiling: how high over the liquid (or over the mean ground, for sand) the
motes thin out, so spray hugs the sea and embers the lava. Motes are sized in the world, so a near one is a
flake and a far one a speck. One that would draw under a pixel is held at a pixel and dimmed instead, so far motes
never sparkle. One right by the camera is held at 1.2% of the screen's height across. A mote faded to nothing (past
the sphere its box holds, or over its ceiling) is culled in the vertex shader rather than drawn as an empty sprite.
The motes are tone-mapped and put in the output colour space as the sky is, so they look the same at both qualities.

**Streaks with speed.** Each mote is drawn as a short streak along its motion relative to the camera over a fixed
exposure (about a twentieth of a second): the drift less the camera's own velocity, measured from the camera's
movement and smoothed. Hovering, snow is round flakes and rain short streaks; at cruise everything near is drawn
out into lines raking past the ship, and at boost longer still. The streak dims as it lengthens (to no less than
40%), so a fast pass draws thin lines rather than a bright wall, and it fades toward its tail. A streak is capped at
8% of the screen's height.

**How it sits with the space dust.** It is the space dust's machinery, not a second system. The space dust is one
`Points` draw of motes scattered once in a box round the origin and wrapped round the camera in the vertex shader
(`mod` by the box), so a frame only sets uniforms. The weather uses the same box scatter and the same wrap (moved
out of the dust into shared pieces in `camera.js`), and adds in its own shader the drift (an offset the frame moves
along, wrapped by the same `mod`), the sway, and the streak, drawn inside each point sprite as a capsule along the
mote's screen motion. So it is one draw call, and a frame allocates nothing: it moves a few uniforms.

The two never show together: the weather is built only for a surface, and the space dust only for space. The space
dust keeps its own shader, so it looks exactly as it does today: fixed two-pixel specks with no streak.

**Low quality.** Draws half the motes (by draw range: no rebuild, no recompile) and caps the streaks at 3% of the
screen's height (High: 8%), which is where its fill cost goes (my call), the way the ground detail cut its fine
octave by uniform.

**Built as one PR.** `src/render/weather.js` (the table, the shader, `createWeather`), the shared scatter and wrap
in `camera.js`, and the view building it on a surface. Tests: every biome has an entry with its values in range;
the scatter is the same for a seed and differs across seeds; a frame only writes uniforms (the buffers are never
touched, the uniform objects stay the same ones), so nothing is allocated per frame; Low quality halves the drawn
motes and shortens the streaks, and High restores them; the material is in the scene when the view compiles, with
every uniform declared as its value's type; there is weather on every surface and none in space, where the dust is
unchanged. **Semver:** minor.
