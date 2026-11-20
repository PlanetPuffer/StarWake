# Planet descent

Status: **draft, for the user's review before any of it is built.** Written overnight at the end of the second
checkpoint. It is a whole new stage, and the calls below shape everything built on it, so it waits for a yes.
Calls the game design doc did not make are marked as mine. Questions only the user can answer are at the end.

## Intent

The game design doc (`docs/2026-11-17-space-game-design.md`, Goals and "Stage 2: planet descent") asks to dive
into a planet's atmosphere and fly low over real terrain, with plane-like handling. It already settles:

- **Planet sectors.** About one in three sectors from sector 3 centres on a planet, with the sector's objective on
  the surface: ground targets (shield generators, anti-air turrets, creature hives) to destroy before the boss.
- **Order of play.** Warp in near the planet, then one short space wave. Dive to the surface and destroy the
  ground targets while enemies chase you. Climb back out; the boss fight happens in space. Bosses stay
  space-scale.
- **Entry transition, not seamless.** Entering the atmosphere plays a few seconds of heat glow, shake and cloud
  cover, and behind it the game switches to a surface area. Climbing above the ceiling plays it in reverse, back
  to space next to the planet.
- **The surface.** A large streamed terrain area, not the whole globe. Its height and biome match the planet:
  rocky mountains and canyons, ice fields, desert dunes, lava plains, or oceans with islands. It has a sky, fog in
  the atmosphere's colour, and clouds.
- **Atmospheric flight.** Gravity, lift, banking turns and stalling when slow, still arcade-friendly. Hitting the
  ground is deadly; scraping it does heavy damage.
- **Low-flying bonus.** Points for flying low and fast, which feed the combo.
- **Enemies follow you down.** Darts, strafers and missile frigates fly in atmosphere; ground turrets fire up.
- **Non-goals.** No landing, no seamless orbit-to-ground.

## How it works today (what this touches)

- **The sim.** One sector is one `createSim` (`src/sim/world.js`): an arena of rocks, hulks and bodies round the
  origin, the waves, the boss and the gate. A warp rebuilds the sim for the next sector (`buildSector` in
  `src/main.js`), carrying the run's score and hull. All combat lives in world.js: bolts, ordnance, blasts, the
  lance, damage, scoring, drops, modules.
- **The flight model** (`src/sim/flight.js`) is space-arcade. There is no lift or gravity of its own, though the
  bodies' gravity already pulls ships (`pull`).
- **The sector plan** (`src/gen/scene.js`) picks one of five environments and places planets of three types:
  rocky, ice and gas. A gas giant has no surface. Desert, lava and ocean worlds do not exist yet.
- **Planets** sit just beyond the rock field, 380–650 in radius, inside the 1600 boundary. A ship that touches one
  is pushed out and burned.
- **The build** is 243 KB against a 250 KB guideline. Terrain, sky and clouds must be generated in code and
  shaders, not shipped as assets. The guideline will likely need raising; the user should know.

## Approaches

1. **One sim, two arenas** (my pick). `createSim` gains a surface arena: a heightfield in place of rocks and
   bodies, a flat "down", an atmospheric flight model for the player and the fliers, and a ceiling. Every weapon,
   damage, drop and scoring rule is reused as is. At each transition `main.js` rebuilds the sim the way a warp
   does, carrying the run state. After the climb-out the space sim comes back in its boss phase, next to the
   planet.
2. **A separate surface sim.** Cleaner apart, but it either duplicates the combat plumbing or first extracts a
   shared combat core from world.js. That refactor is large, and the player would not notice it.
3. **Seamless descent.** The design doc rules it out.

## The design (my calls unless the doc above made them)

### The run

- From sector 3, each sector is a planet sector with a chance of one in three, drawn from the run's seed, and
  never two in a row. A fixed cadence (3, 6, 9, …) would always meet the same boss, because the bosses also
  rotate in threes. A planet sector keeps its environment and adds a descendable planet.
- Its plan always has a descendable planet (rocky, ice, desert, lava or ocean) placed so its atmosphere is inside
  the arena. The three new types appear in space too.
- Phases: arrive, one space wave, then **descend** (the HUD marks the planet: `DESCEND · DESTROY THE GROUND
  TARGETS`), then the surface, then **climb** (marked: `CLIMB TO ORBIT`), then the boss in space, then the gate.
- The boss warning plays as you leave the atmosphere, and it arrives a few seconds later.

### The transition

- Crossing the atmosphere shell (the planet's radius plus 15%) while diving inward triggers about 2.5 s of heat
  glow on the ship's nose, camera shake and cloud wash. Behind the clouds the sim swaps. Climbing out plays it in
  reverse.
- The swap keeps hull, shield, boost, modules, score and combo. Enemies alive in space are dropped. Fresh fliers
  follow you down (below).

### The surface

- **Area.** 4000 × 4000 units, with a soft wall at the edge that turns you back like the boundary does. The
  terrain is a heightfield from layered noise seeded by the sector and shaped by the biome. It is streamed in
  chunks around the camera and drawn to a fog distance of about 1500. The ceiling is at 900 above the mean
  ground; climbing above it starts the climb-out (only once the objective is done; before that a warning turns
  you back).
- **Biomes**, by planet type:
  - **Rocky:** mountains and canyons; anti-air turrets and shield generators.
  - **Ice:** ice fields and crevasses; shield generators.
  - **Desert:** dunes and mesas; turrets.
  - **Lava:** plains with glowing flows; heat near the flows burns like a star's corona.
  - **Ocean:** islands in water; targets on the islands. Hitting the water is like hitting the ground.
  - Creature hives appear on any biome where the sector's creatures would.
- **Ground targets**, 4–6 per surface, scaling with the sector:
  - **Shield generator:** tough, no weapon.
  - **Anti-air turret:** fires up at you in a cone.
  - **Creature hive:** spawns spores.
  - Each sits on the ground, so it is reached by flying low. The objective is done when all are destroyed; the
    gate is not involved.
- **Fliers.** Darts, strafers and missile frigates arrive in small groups, capped like waves, for as long as the
  objective stands.
- **Low flight.** Below 40 above the ground at over 70% of top speed, a low-flying meter fills and adds score
  each second into the combo. (Exact numbers are for the playtest.)

### Atmospheric flight

- A second flight mode in flight.js, so the space model stays exactly as it is:
  - gravity down;
  - lift along the ship's up, growing with the square of speed;
  - drag;
  - a bank that turns the velocity (roll to turn);
  - a stall below a minimum speed, where lift fades and the nose drops.
- Arcade-friendly: full lift at cruise speed, a gentle stall, auto-level when the stick is centred.
- Hitting the ground is deadly above a crash speed; scraping it below that does heavy damage. The existing
  `crash` scale is far too gentle for this.
- Enemy fliers use the same model, so they can stall and crash too.

### Look and sound

- Sky gradient and fog in the planet's atmosphere colour; a sun from the sector's star; clouds as a few layers
  of drifting billboards or a shader.
- Terrain shaded by height and slope per biome.
- A wind sound in atmosphere, rising with speed, and a heat roar in the transition. No new music.

## How it would be built (each PR leaves something playable)

1. **The surface sandbox:** atmospheric flight, the terrain and its streaming, the sky, fog and clouds, ground
   collision, and the surface arena. A debug key drops you onto a surface of the current planet's type. Nothing
   in the run changes.
2. **The surface fight:** ground targets, the turrets' and hives' behaviour, the fliers in atmosphere, the
   objective, and the low-flying bonus. Still reached by the debug key.
3. **Planet sectors in the run:** the descend and climb phases, the transitions, the boss after the climb-out, and
   the new planet types in space.

Each gets its own tests: the flight model, terrain determinism and collision, the objective, the run's phases,
and a pilot that completes a planet sector.

## Questions for the user

1. **The build size.** Terrain, sky and clouds will push the file past the 250 KB guideline, maybe toward 300 KB.
   Is that fine, or should something give (fewer biomes at first, simpler clouds)?
2. **How plane-like?** The doc says "arcade-friendly". Should stalling really drop the nose, or only slow the
   climb? And should yaw stay available, or should turning be by banking only?
3. **Is the objective required?** The doc makes the surface objective mandatory in planet sectors. Should a run be
   able to skip it (climb straight out to the boss) for a lower score instead?
4. **Fliers in atmosphere:** the doc names darts, strafers and frigates. Should the creatures (leeches, jellies)
   follow you down too, in nebula-adjacent sectors?
