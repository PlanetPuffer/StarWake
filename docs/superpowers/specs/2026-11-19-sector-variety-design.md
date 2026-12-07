# Sector variety — design

Status: my calls, written under the user's standing instruction to build the
rest of the game without waiting for approval. Each call is marked so the user
can check it when they play.

## Why

The user, after the first playtests: "can we add more variability in space?
Everything gets repetitive eventually." Today every sector is the same recipe:
a thick asteroid disc of brown rock around the spawn, one planet and one star
just outside it, and a nebula sky. The seed changes colours and positions but
not what a sector *is*.

The design doc already names what sectors should be (Environments, stage 1):
asteroid belt, star corona, ringed planet, nebula and wreck field, each with
its own gameplay effect. This step builds those five.

## Goals

- Each sector is one of five environments, picked from its seed, and each looks
  and flies differently.
- Variety inside an environment too: field shape, rock material, rock count and
  size, moons, star colour, sky.
- Each environment's gameplay effect from the design doc, where it doesn't need
  enemies that don't exist yet.
- The player can see which environment they're in, and a debug key steps
  through them so all five are easy to check.

## Non-goals (this step)

- Sector numbers, warp gates and difficulty: the sector run is the next step.
- Environment-specific enemies (mimic rocks, creatures, leeches): the enemy
  roster step.
- Solar flares as a hazard. The corona's hazard is its heat.

## Anti-goals

- A sector so cluttered or so foggy that a fight can't be read.
- Invisible walls: anything you can collide with is drawn where it collides.
- A frame-rate drop: the busiest environment stays as cheap to draw as today's
  belt.

## Approaches

1. **Archetypes in the sector plan (chosen).** The plan picks an environment and
   builds its field, bodies, wrecks and fog as plain data. The sim and renderer
   read the data and don't care which environment made it.
2. Modifiers on today's recipe (shift the colour, scale the rock count). This is
   cheap, but it is what already feels repetitive: every sector would still be a
   disc and a planet.
3. Hand-authored sector templates. Fixed layouts would repeat even sooner and
   fight the seed.

## The five environments

Call: the seed picks the environment, weighted belt 30%, the other four 17.5%
each. The belt is the most open and readable, so it stays the most common.

| Environment | Field | Bodies | Gameplay effect |
|---|---|---|---|
| **Asteroid belt** | 200–300 rocks, as today's disc or as 3–6 clusters | a planet (a moon 40% of the time) and a star | cover and collision |
| **Ringed giant** | 260–340 smaller rocks in a thin disc tilted to the giant's ring plane | a ringed gas giant just outside the field (a moon 40%), and a star | a flat sheet of debris to weave through, above and below which is open |
| **Star corona** | 50–90 scorched rocks scattered thinly | a big star (radius 500–700) close enough that its heat reaches into the field; sometimes a planet | the heat edge cuts off part of the arena |
| **Nebula** | 120–180 rocks in clusters | a star; no planet | thick coloured gas: fog limits sight to a few hundred units, and soft cloud banks drift across the view |
| **Wreck field** | 3–6 dead capital-ship hulks, plus 90–140 small metal chunks | a planet and a star | the hulks are big, unbreakable cover with gaps to fly through |

Calls:

- Rocks come in four materials: rock (today's), ice, metal and carbon. Each
  field has one material, picked by environment: the belt any of rock, metal
  and ice; the ringed giant mostly ice; the corona carbon or metal; the nebula
  rock, ice or carbon; the wreck field metal or carbon.
- Hulks are a chain of overlapping spheres for collision, drawn as boxy hull
  sections inside those spheres, with ribs and greebles. Some have a gap where
  they broke in two. They don't break: shots spark off them, and the lance,
  missiles and shells stop at them.
- In a nebula the fog colour comes from the sky's colours. The fog covers the
  rocks, ships, bolts and clouds; the star still glows through it. Explosions
  and the HUD are not fogged, so a fight stays readable.
- Wreck hulks and their spheres join the rocks in the sim's obstacle grid, so
  ship collisions, AI avoidance, spawn checks and every weapon treat them like
  unbreakable rocks without new code paths.
- The corona's heat keeps today's rule (1.6 star radii). With the bigger star
  placed closer, that edge sits inside the field. Spawns already keep clear of
  it.
- More nebula palettes for the sky (eight, up from five) and more planet palettes.

## HUD and controls

- The top-left status line names the environment:
  `SANDBOX · WRECK FIELD · SEED 12345`.
- `N` still makes a new random sector. **`Shift+N`** makes a new sector of the
  next environment in turn (belt → ringed giant → corona → nebula → wrecks), so
  all five are easy to check. Call: this is a debug key, listed with the others.

## Architecture (builder's latitude inside this)

- `src/gen/scene.js`: `planSector(seed, environment?)` replaces `planSandbox`.
  It returns plain data: `environment`, `asteroids` (each with its material),
  `planets` (a list), `star`, `nebula` (sky), `fog` (null outside a nebula),
  `clouds` and `wrecks` (each a list of spheres plus a seed for its look).
  `ENVIRONMENTS` lists the five in `Shift+N` order.
- `src/sim/world.js`: bodies come from `planets` and the star. Wreck spheres sit
  in the obstacle grid with infinite hit points.
- Rendering: rock materials in `asteroids.js`; the planet list, moons and the
  ring plane in `bodies.js` and `view.js`; new `wrecks.js` and `nebula.js`
  (fog and cloud sprites).
- `createSim({ seed, tuning, loadout, environment })` passes the override on.

## Calls made while building

- A field's material is one value for the whole plan (`plan.material`), not
  one per rock, since each field has one material.
- The lance passes through rocks, so it gets one extra check that stops it at a
  hulk. Everything else meets hulks through the shared obstacle grid.
- Hulk spheres sit `0.8` radii apart along a piece. The hull is an
  eight-sided prism of `0.9` radii with tapered ends, which stays inside the
  spheres and keeps the gap to the collision surface under a fifth of a radius.
- The ringed giant sits 8–16° above or below the debris plane, its rings
  parallel to the debris. Found in the browser check: seen from inside the ring
  plane, the rings are edge-on and vanish.
- In a corona, a planet that would overlap the big star is left out.
- Glows drawn with additive blending (engines, the drone, bursts, beams, the
  star's halo, speed streaks) are never fogged. Fog would tint them into a
  coloured haze. You can still see engine glints through a nebula, which keeps
  a fight readable.
- The sky inside a nebula is mixed 70% toward the fog colour, with its stars
  dimmed, so distant things fade into the gas without a seam. It takes the
  scene's fog colour the way every fogged material does and mixes after tone
  mapping and colour conversion, as three's own fog does; mixing before them
  left fogged rocks standing out against the sky at Low quality, which draws
  straight to the screen.
- `Shift+N` looks for a seed whose own sector is the next environment, rather
  than overriding the seed's pick, so the seed on the status line always
  brings the sector back. The override stays for tests.
- The wreck field has no moon, as in the table.

## Success measures (tested)

- Every environment comes up for some seed, and the pick is deterministic.
- In every environment:
  - rocks stay inside the field and clear of the spawn, without overlapping each
    other or a hulk;
  - bodies stay outside the field;
  - a hulk never covers the spawn.
- The ringed giant's rocks lie within a thin slab around its ring plane.
- The corona's heat reaches into the field, and the spawn point is clear of it.
- A hulk stops bolts and pushes ships out, and it never breaks.
- The status line names the environment.
- The build stays under 200 KB.

## Built: pilots keep out of a star's heat (the owner's report, 2026-12-07)

The owner: ships, enemy or ours, fly into a star's damaging heat; a little damage from it is fine, but a pilot should
at least try to avoid it.

**The causes.** `ai.js avoidance`, which every NPC steers by (enemies and bosses through `steer`, your wingmen, mates
and allies through wing.js, a distress call's freighter), pushed off a body by its physical radius only, and with a
push that fades over a share of that radius, so a body hundreds across barely pushed at its rim: a star's heat
(`STAR_HEAT_RANGE`, 1.6 radii) was no obstacle at all. And a ship past the arena's edge was turned straight for the
start point (world.js `keepInside`, over its own steering), and a corona's star straddles that edge, so a ship out
beyond it was turned through the heat (the wingman that burned 18 s in it while measuring was one of these). Your own
autopilot home did the same.

Measured (corona sectors, the player unhurt and not firing, flying round the star 60 outside its heat so every chase
cuts across it; scratch scripts, the test keeps a smaller run):

| | on `main` | after |
|---|---|---|
| solo, 24 seeds of 90 s: NPC time in the heat | 21.3% (worst ship 53 s) | 0.02% (worst 1.7 s) |
| solo: deaths inside the heat (nobody fires) | 295 of 303 | 0 of 34 |
| with your wing of three, 24 seeds of 90 s: time in the heat | 16.7% | 0.04% (worst 3.1 s) |
| with your wing: deaths inside the heat | 387 of 746 | 0 of 436 |
| the player parked 50 inside the heat, 12 seeds of 90 s | 2.1%, 26 of 29 deaths in it | 0%, 0 of 3 |

**Built**, with these rulings *(my calls)*:
- **Each body carries its `harm`** (world.js): how far from its centre it hurts a ship, a planet's surface, a star's
  heat. The star's heat damage reads it. A capital keeps its hull clear of the same (see the capital ships design,
  "Clear of the bodies").
- **A body is steered off by its harm** (`ai.js bodyPush`, in place of the rocks' push for bodies): a hot body's heat
  `HEAT_MARGIN` (60) farther out, a planet's surface as before. Once the path over the look-ahead (2 s) enters that
  sphere (grown by the ship's radius and the usual margin) it pushes away from the body at the path's nearest point,
  harder the sooner it enters (inside already, hardest) and the deeper the path would go, full at `BODY_DEPTH` (60
  deep), not as a share of the body's size. A planet keeps its surface as its harm: its pull and its contact are
  unchanged, and only the push's shape is new (a path into it is now pushed by depth, so a pilot turns off a planet
  sooner too).
- **The way home goes round** (world.js `homeward`): past the edge, a ship's turn for home, and your autopilot's, aims
  at the start point unless a body's harm lies across that line within `HOME_CLEAR` (120), when it aims along the
  body's side (its heading less its part toward the body, over the top if straight behind) and out from it once that
  near. Planets straddle the edge too, so a ship beyond one now goes round it rather than into its surface.
- **Fair:** the heat is avoided, never used. No pilot hides in it (none enters it), and none is made to chase you
  through it; one whose quarry sits in the heat holds at its rim and fires from there. A player who parks in the heat
  burns at its 8 a second as before and is still shot at from its rim.
- **Brief grazes stay:** a pilot whose quarry crosses the rim, or a charge already committed (a rammer's, which steers
  by less), can still clip it for a second or two; nothing tries to make the heat impassable.
- **Other zones that hurt, not changed:** a boss's event horizon and a creature's aura (zones.js) and a leviathan's acid
  cloud hurt only the player, so no NPC needs to avoid them; they are the bosses' mechanics, left alone. A surface's
  lava and storms are not bodies and are not on this path; not measured here (see the backlog). A spore pod's cloud
  (the Bloom's gear, landed alongside) is a weapon's, not the sector's: dodging it is not this fix's to add.
- **The harness held** with no band moved (tests/curve*.test.js and the squad bands, 931 tests).

**Tests:** `tests/heatavoid.test.js`: every body's harm; a ship heading into the heat is pushed out before it gets
there and one passing it is not; a planet still pushes only by its surface; enemies chasing you round a star (6 seeds
of 60 s: on `main` 22% of their time in it and 77 of 78 deaths inside it) under 0.5% and none dying in it, your wing
likewise; a ship past the edge behind a star (limp, so only the edge's turn flies it: the review found its own
avoidance alone had passed the test), and your autopilot, go round its heat and home.
