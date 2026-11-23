# Planets: fixes, scenery, ground defenses, a city world and hazards

Brainstormed 2026-11-23, after the hangar rework. Five PRs, in order.

## Intent

The user's words, from playing the planet surfaces:
- "ocean surface: ocean looks bad."
- The sea platform's tower has "an awkward stick just sticking out from the side … It looks ugly." (Its flare boom.)
- "the arches in dessert, looks too frequent and ugly"
- On the scenery: "feels like we just dumped a bunch of the same thing all over a section". Outposts and camps are
  fine, and so are the landmarks apart from the sea platform's flare boom.
- In the built-in browser the mouse never locks, and "the circle to drag the ship, its very distracting".
- "can we add a new planet type as well? Make it inhabited (no live things ofc), but with lots of various buildings,
  defenses, shields, etc?" The defenses fight back, and the shields are one-way domes.
- "design some more ground defense items such that other planets can use them … Anything else we can add to the
  design of the other planets?"

The why: the planets should look like places, not a field of repeated props. Each planet should play differently,
not just look different. And the ground should fight with more than one gun, in ways your loadout answers.

## Goals

1. **The ocean looks like water.** It has moving ripples that catch the sun, deep blue out at sea, turquoise
   shallows, and wet sand and foam at the shore.
2. **The sea platform without its flare boom.** A helipad takes the boom's place.
3. **A quiet steering marker when the mouse can't lock.** Once you are steering it is a small dot, the ring shows
   only while it calls you to the centre, and the lock notice is short and fades.
4. **Scenery in designed groups (formations).** Each has one big piece, a few medium pieces leaning in, and rubble at
   its foot. Groups are placed by the ground and leave wide open stretches between them. Shapes are rough, and each
   planet type has its own groups. Arches become a rare highlight on desert maps.
5. **Five new ground defenses for every planet:** a missile battery, a beam tower, a mine mortar, point defense and
   a radar dish. Each is answered by something you already carry.
6. **A city world, a sixth planet type.** It has districts of buildings, and defended targets under one-way shield
   domes that drop when their generators die.
7. **One hazard per planet type:** desert sandstorms, lava geysers, ice gusts, ocean waterspouts and rocky rockfalls.

## Non-goals

- **The city has nothing alive:** no people, no traffic, no animals. Lit windows and lights are fine. A city sector
  also has no creatures: no hives or mimics on its ground, and no creature fliers in its waves. *(My call: "no live
  things" read as the whole planet.)*
- **City buildings don't break.** Only the defenses, generators and targets do. *(My call: breakable buildings would
  double the city's cost and its collision churn.)*
- **No day and night variety, and no flyable canyons or caves.** Both were considered and skipped.
- **Lava and lava planets keep their look.** Only the lava geysers are new there.
- **No new player weapons or items.**

## Anti-goals: failures even if everything works

- **Scenery that still reads as one thing repeated.** If you can count the same shape ten times from one spot, it
  has failed.
- **A defense that can only be beaten by tanking its damage.** Each must have a visible tell and an answer.
- **Feeling stuck at a dome.** A generator must always be findable: it has a HUD marker, and it stands outside its
  dome where you can reach it.
- **A city that drops the frame rate.** It holds its frame rate on the High quality setting as the other surfaces do, and stays playable on Low. (The game has
  only Low and High; no new tier.)
- **A hazard that kills without warning.** Each telegraphs before it hurts.

## Constraints

- Everything on a surface is planned from the seed as plain data that the sim and the view share, as sites,
  landmarks and props are today. The sim and gen stay node-testable, with no DOM or WebGL.
- Three.js 0.170, plain ES modules, the esbuild single-file build, and `node --test`. No new dependencies.
- No import cycles: `tests/imports.test.js` checks this.
- Each PR has a CHANGELOG `[Unreleased]` entry, and README updates where it describes the planets.
- A new enemy or breakable structure gets an Encounters entry, and the tab's count follows `ENCOUNTER_IDS`.
- Streaming stays as it is: props come per 320-unit chunk, and `big(i, j)` gives the sim a chunk's solid props
  without drawing them.

## Approaches (chosen in the conversation)

- **Scenery:**
  - A. Tune the current scatter: fewer big props, rarer arches. Cheap, but the result still looks dumped.
  - **B. Formations, picked.** Designed groups placed by the ground, with open stretches between them.
  - C. A few huge features per map. Striking, but it empties the ground you read your speed by when flying low.
- **The city:**
  - **A. A defended city, picked.** Its defenses fight, and domes hide targets.
  - B. A city as scenery. Cheaper, but it plays like the other planets.
- **The domes:**
  - **A. One-way, picked.** The guns inside fire out; your shots stop at the dome, and the dome pushes you back.
  - B. A wall both ways, with the guns inside quiet. Calmer, but a raised dome then does nothing to you.
  - C. Fly-through with a shield drain. This makes the generator pointless.
- **Other planets:** **one hazard per planet type, picked.** Day and night, and canyons, were set aside.
- **Delivery:** **five PRs in this order, picked.** The city comes after the formations and the defenses because it
  is built from both.

## The design

### PR 1: Fixes

**The ocean.** Today the water is one large `MeshPhongMaterial` plane (`src/render/surface.js`, colour `0x1d5a8a`,
opacity 0.88, under `radialFog`). In play it reads as a flat, milky sheet. The builder first finds what makes it
milky: fog, the specular, or the seabed showing through. Then they replace it with water drawn by its own shader:
- **Ripples:** two or more layers of scrolling procedural normals, with nothing on the plane's vertices. They give
  the sun's glint and a moving surface.
- **Colour by viewing angle:** a deep sea blue looking down, and the sky's horizon colour at grazing angles.
- **A sun glint** from the scene's sun direction.
- **Fog** as every surface material has it now.

**The shore and shallows** come from the ground's shader, which already receives the liquid level (it does for lava):
- the seabed is tinted turquoise just under the water, deepening to the sea's blue with depth;
- wet, darker sand sits just above the waterline;
- a thin foam band at the waterline breathes over time.

Shallows only work if the water lets the tinted seabed show near the shore, which may mean lowering the water's
opacity.

**The sea platform.** In `planLandmark`'s `platform` (`src/gen/landmarks.js`), remove the flare boom (the bar from
the far corner to `flare`) and the flare orb. Put a helipad on the deck's open side, the side away from the tower: a
low disc about 40 across, on the deck, with a contrasting ring painted on top.
- It is part of the landmark's planned data, so the sim and the view agree.
- The sim needs no new solid shape for it: it lies on the deck, inside the frame.
- How it's drawn, and whether it is a bar-and-orb shape or its own kind of piece, is the builder's call.

**The steering marker without mouse lock** (`src/ui/hud.js`, `lockNotice`):
- **Before you are steering:** the ring shows, calling the cursor to the centre, with the hint.
- **Once you are steering:** only the small cursor dot, with no ring and no line.
- **The lock notice is one short line.** It fades out after about 4 seconds and shows again when the lock state
  changes, for example after a refused re-lock.
- **When the mouse is locked,** nothing changes: no ring, no dot, as today.

### PR 2: Formations

The big props become formations; small props still scatter per chunk as now.

**A formation** has three parts:
- **An anchor:** the big piece, the tallest or widest.
- **Two to five satellites:** medium pieces, lower than the anchor, leaning in or broken.
- **Rubble:** small props round its foot.

Its pieces come in sizes that step down from the anchor. They are never the same shape twice: each piece's
proportions vary, and its surface is roughened with noise, so it never looks like a clean cylinder or hoop. The sim
meets each piece as it meets props today: a chain or stack of spheres fitted to the drawn shape.

**Placement:**
- **Seeded and per chunk**, but formations go where the ground suggests: along ridges, at the foot of slopes, and
  for the ocean along the coast in the shallows.
- **Wide open stretches** stay between groups.
- **Counts:** about 15 to 35 formations per map, against today's 0 to 6 big props in every 320-unit chunk. The builder
  tunes the count to the look and to an open-ground test, such as a share of 600-unit windows with no big prop.
- **Across chunk edges:** a formation belongs to the chunk of its anchor. `big(i, j)` must still give the sim every
  solid piece that reaches into chunk (i, j). How it does that, for example by looking at neighbouring anchors, is
  the builder's call.

**Each planet type's groups.** These replace `PROP_KINDS`' big lists.
- **Rocky:** spire clusters (one tall rough spire, with broken lower ones round it) and tilted slab stacks.
- **Ice:** blade crowns (sheared blades leaning outward) and pressure ridges (a short row of tilted slabs).
- **Desert:** hoodoo groups (stacked weathered rock with a cap stone) and leaning slabs.
  - Plus **the great arch**: at most 2 per map, often none.
  - It is thick (its legs at least a quarter of its span across), irregular and layered in colour.
  - It replaces today's thin arches.
- **Lava:** basalt column clusters (packed six-sided columns of stepped heights) and low cinder cones.
- **Ocean:** sea-stack lines (3 to 6 stacks following the shoreline in the shallows) and coastal rock groups.

**Kept as today:**
- props stay out of clearings, meaning the start, sites and landmark;
- footing and slope rules stay;
- wet kinds stand in the right water depth.

### PR 3: Ground defenses

There are five new ground roles, each standing on the ground like the flak gun:
- each is a `ROLE_STATS` entry with class `structure`;
- each has an Encounters entry in the Ground section, with its words, weaknesses and where it is found;
- each has a model in `encountermodel.js`.

The numbers below set the intent. The builder tunes them, as other enemies were tuned.

| Role | What it does | Its tell | Your answer |
|---|---|---|---|
| **Missile battery** | Every ~6 s within ~600, a salvo of 3 homing missiles: the frigate's missiles, which flares fool and guns can shoot | Its launch rails glow before a salvo | Flares, a hard turn, or killing it |
| **Beam tower** | Tracks you with a thin aiming line for ~1.5 s, with a little lag, then fires a heavy beam for ~0.6 s | The aiming line | Ground, a prop, a building or a hulk between you blocks the beam; so does moving across its aim |
| **Mine mortar** | Lobs floating mines that hang 30 to 120 above its site, at most ~6 alive: the minelayer's mines | A puff and an arc you can see | Climb over them, or shoot them |
| **Point defense** | Shoots down your missiles and mines (seeker, penetration, swarm, mine dropper) within ~250. It never fires at you. | A turret that turns to your missiles | Guns, the Lance, or the flak cannon |
| **Radar dish** | No weapon. While any radar stands, surface waves arrive faster (the gap shortens to ~0.6) and ground guns lead their aim better. Several don't stack. | A turning dish, and a HUD line ("RADAR ACTIVE") while one stands | Find it and kill it first |

- **Beams and terrain:** the beam is stopped by the ground and by structures and buildings as well as by what stops a
  sniper's beam today. The builder extends the beam's line test.
- **Naming:** the radar is a *dish*. The existing breakable `mast` structure keeps its name and job.
- **Where they stand:**
  - **As optional guards at sites,** unlocking by sector as flak guards do (from sector 4). Missile battery from
    sector 3, radar dish from 4, mine mortar from 5, beam tower from 6, point defense from 7. *(My call; the builder
    may retune it.)*
  - **As required targets,** the objective's mix gains the missile battery and the beam tower from the same sectors.
    The point defense, mine mortar and radar stay guards, since a required target that can't hurt you is a chore.

### PR 4: The city world

A sixth biome, `city`, added to `BIOMES`, with its own terrain entry, sky, ground palettes and planet look.

**Ground:**
- broad plains of gentle relief with no liquid, paved in concrete and asphalt tones;
- streets drawn into the ground's colour in a grid round the districts.

**From space:** a planet type `city` that the run's descent planets can be, from sector 5 *(my call)*, picked like
the other types. Its dark side shows city lights.

**Buildings** are the city's formations, using PR 2's system:
- **Blocks of towers with setbacks, slabs and low civic domes,** with lit windows in their vertex colours or a
  texture.
- **Solid, but unbreakable.**
- **Collision:** tall boxes are poorly fitted by sphere chains, and the sim already has box hulls for bosses
  (`src/sim/boss.js`). Whether buildings use boxes or spheres is the builder's call, judged by cost.
- **Open space:** the city leaves open plazas and wide avenues to fly through.
- **The outskirts** at the arena's edge thin out to open ground.

**Districts and domes:**
- **Count:** 3 districts, one more every 3 sectors after the city first appears (sector 5), up to 5. *(My call.)*
- **What a district holds:** a one-way shield dome, radius about 150 to 250, over its centre. Under the dome stand
  one required target (a flak gun, a missile battery or a beam tower, by the same sector gates as PR 3) and the
  optional defenses. No generator stands under a dome.
- **The generator** powers its dome. It is today's shield generator role, whose Encounters words gain the domes, and
  it stands on a plaza at the district's edge, outside the dome, guarded.
- **The one-way rules,** while the dome stands:
  - your bolts, beams, missiles and blast splash stop at its surface, with a visible ripple where they hit;
  - enemy fire passes out;
  - your ship is pushed back on contact, as the arena's edge pushes;
  - enemy fliers can't pass it either.
- **When a generator dies,** its dome falls with a visible collapse and a message, and everything inside can be hit.
- **Markers:** every standing generator has a HUD marker, so a dome never leaves you stuck.
- **The objective** counts the generators and the targets under the domes: 6 to 10. The city does not use
  `groundRoles`' MAX_TARGETS budget; it is the longest surface by design. *(My call; the builder may retune the
  district count if a city runs too long.)*

**Layout.** The city fills the arena. The player starts over open ground, a clearing like today's start, and
districts are placed as sites are, spread apart and clear of the start.

**The landmark:** an arcology standing among the blocks, placed by the same ring rule as every landmark (800 to 1500
from the start). It is a tall, stepped, unbreakable tower with a ring and an
antenna crown, built as the other landmarks are, from bars and orbs. It gets its own `LANDMARKS` entry.

**Sites:** the city has no outposts or camps. Its districts take their place.

### PR 5: Hazards

One hazard per planet type, with none in the city. Each:
- is seeded and planned or stepped in the sim, so it is testable;
- telegraphs before it hurts;
- does untyped damage, which matchups don't multiply.

| Planet | Hazard | Tell | Effect |
|---|---|---|---|
| Desert | Sandstorms drift across the map | A visible wall of dust | Inside, the fog closes in sharply. Nothing can see through a storm: enemies lose their aim at you, and no lock is made into or out of one. A place to break contact. No damage |
| Lava | Fire geysers from the ground's cracks | The crack glows for ~2 s | A column of fire that hurts anything in it |
| Ice | Wind gusts | Snow streaks and a rising wind sound | A sideways shove to your ship |
| Ocean | Waterspouts wander the sea | Always visible | Touching one throws your ship and hurts it a little |
| Rocky | Rockfall from cliff faces near you | A dust puff and falling pebbles | Boulders fall; a hit hurts and knocks |

## Delivery

Each PR is playable on its own and merged when done:

1. **Fixes:** the ocean, the helipad and the steering marker.
2. **Formations.**
3. **Ground defenses.**
4. **The city world.**
5. **Hazards.**

Each PR gets its own plan, written when its turn comes.

## Left to the builder

- What makes the water milky today, and how the water shader gets there.
- The helipad's construction.
- How formations straddle chunks and reach the sim.
- How rough shapes are made: noise displacement or composed pieces.
- The defenses' numbers.
- Buildings' collision: boxes or spheres.
- Street drawing.
- The city's lights from space.
- Each hazard's numbers and drawing.
- Everything marked *(my call)* may be changed by the builder with a ledgered reason.
