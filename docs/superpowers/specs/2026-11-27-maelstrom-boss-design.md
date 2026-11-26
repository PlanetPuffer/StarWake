# The Maelstrom: a boss built round a captive black hole

Designed 2026-11-25 from the concept the owner approved in the parent session ("just build"). Each choice is marked
*(Owner)* when the owner made it and *(My call)* when the designer did. Two PRs: the well, shot bending, the danger
zone and the body first; then the orbiting debris and the collapse. Every number marked "about" is the builder's to
tune to the harness bands; each PR records what it settled on, in a "Built" section here.

## Intent

The owner's concept, approved:

- A colossal ship built round a captive black hole: ring-segment hull arcs round the core, with gun mounts on them
  that turn, aim and recoil (the shared aimed-gun mounts of PR #110). It must read as one of the biggest things in the
  game: the ringfort, today's largest, is 55–65 across its radius. *(Owner: a proper, large size)*
- **The pull:** its core pulls the player in, and the pull pulses: at its peak, cruising is not enough to hold
  distance and you must boost. *(Owner)*
- **Your shots bend:** the player's bolts and other unguided shots curve in its pull, so aiming straight at a target
  misses and you learn to lead round the pull. *(Owner)*
- **Flung rocks:** rocks and wreckage orbit it, and it flings them at the player. *(Owner)*
- **The event horizon:** getting too close to the core hurts the player, every second while inside a zone round the
  core, more the closer they are, and the zone shows clearly with a red and amber danger rim. *(Owner)*
- **Its last phase, the collapse:** it drags every hulk and rock inward and the safe arena shrinks. *(Owner)*
- **Every mechanic is a reusable part** a future boss, elite, creature or hazard can carry by data: "ensure all their
  design parts are reusable for the future". The Maelstrom is then just data that combines them. *(Owner)*

**What the code does today** (read at 0abf48d):

- **Gravity** (`src/sim/gravity.js`): planets, moons and the star pull ships (`gravityAt`, applied in the world's
  `pull` after each flight step to the player, the free enemies and the wing). Every pull is weaker than a ship's
  acceleration (a 500-radius planet pulls 10 u/s² at its surface; a stock ship accelerates at 40), so it bends a
  course without trapping anyone. Shots feel no gravity: bolts (`projectiles.js`) and ordnance (`ordnance.js`) fly
  straight.
- **The flight model** (`flight.js`): speed chases the throttle's target (cruise 60, boost 150) at `accel` (40; three
  times that boosting), gained only along the nose; the velocity turns onto the nose at `alignRate`. So a ship holds
  against a pull up to its `accel` (40 cruising, 120 boosting), and loses ground to one stronger.
- **Damage over time:** the leviathan's acid cloud drains a player inside a puff (`drain`: shield, then hull, no
  shove), once a step however many puffs overlap. Nothing else hurts by being somewhere, but a star's heat.
- **Rocks and hulks are static:** asteroids and hulk spheres sit in `obstacleGrid`, rebuilt only when one breaks or is
  added. A boss grinds the rocks it touches (`grind`).
- **The biggest boss** is the ringfort (radius 55–65). Bosses arrive by hyperspace (PR #109), all of them through
  `spawnBoss`.

## Goals

1. **A boss that is its own place:** a black hole in a ring of hull, the biggest thing in the game. *(Owner)*
2. **Every mechanic a part,** carried by data: a gravity well, shot bending, a danger zone, orbiting debris, the
   collapse. Each has its own tests apart from the boss. *(Owner)*
3. **The fight teaches its rules:** the pull has a tell before each surge, the zone has a rim you can see, the bend
   is the same every time (deterministic), so a player who learns them comes through. *(Owner: the rules; My call:
   the tells)*
4. **Beatable, but not passive:** the harness bands below hold. A pilot who only circles loses real hull; one who
   reads the tells loses little. *(My call: the bands)*

## Non-goals

- **No change to the other bosses,** their numbers, or the bands they are held to.
- **No new sounds:** the surge uses an existing cue (the beam's charge), a flung rock the mortar's lob. *(My call)*
- **The well does not pull guided missiles, mines, eggs or pickups.** Missiles home; mines and eggs drift on their
  own drag; pickups are the magnet's. *(My call)*

## Anti-goals: failures even if everything works

- **A trap with no way out.** The pull is always weaker than a boosting ship's thrust, so boosting straight away
  always gains ground, even at the core and at the peak.
- **A surge without a tell.** The core flares, and the accretion disc brightens and spins up, over the whole rise
  before each surge; the pull at rest never beats cruise.
- **Shots that miss at random.** The bend depends only on where the shot flies (and the well's level), so the same
  shot on the same line curves the same way every time.
- **A zone you can't see.** The horizon is drawn as a sphere with a bright amber rim, reddening toward its middle,
  and it brightens as the pull surges.
- **A sky of rocks.** Debris orbits at a bounded count, and a flung rock is slow enough to see coming and can be shot.

## Constraints

- **The sim stays deterministic and node-testable.** No new draws in PR 1; PR 2's debris draws from its own fork.
- **Damage scales** with `sim.difficulty.damage`, as every boss damage does.
- **Draw cost:** nothing may exceed the leviathan's 17 ships. The Maelstrom is 10: its hull, 6 turrets and 3 clamps.
  Its zone is one mesh; its debris one InstancedMesh with a bounded count.
- **A new role's checklist:** `ROLE_STATS`, `POINTS`, a ship design in `shipplan.js`, an entry in
  `encounterfacts.js`, `BOSS_FROM` in `run.js`, the HUD's `BOSS_NAMES`, its phase notes and a debug key in
  `main.js`, its livery in `palettes.js`. Its new part (the clamp) is listed in its entry, as the vents are.
- **The Encounters tab's show** stages it with every variant (its hull's two designs, the turret's two and the
  clamp's two: 8).
- **Seeds:** adding it to `BOSS_FROM` from sector 5 changes which boss a seed draws there; runs are never saved
  mid-sector, so nothing stored changes.
- **Parallel work:** two other bosses (the Prism, the Ironmaw) are built at the same time and add to the same lists.
  Each PR rebases onto main right before it merges, keeping their entries. The Ironmaw's suction intake reuses the
  gravity well, so the well lands in PR 1 under a plain name (`src/sim/wells.js`).
- **CHANGELOG `[Unreleased]` entries** in each PR. **Semver: minor** in each (new behaviour, no save or API change).

## Approaches

**What the well's pull follows** *(My call)*:

- **A. Linear from a core strength to nothing at its reach, picked.** The pull is the well's full `strength` inside
  its `core`, falling evenly to nothing at its `reach`. It is one simple shape, two numbers place it, and its
  strongest pull is a number the builder can hold under boost thrust.
- B. The square law, as the bodies' gravity has. Near the core it grows without bound (it would trap a boosting
  ship), and far out it is gone by the fight's range, so it would need clamping at both ends.
- C. A flat pull inside a radius. A hard edge reads as a wall, not a well.

**What makes a shot miss** *(My call)*: a pull toward a point never bends a shot aimed at that point off it. So the
well **swirls**: part of its pull runs round its axis (a maelstrom's whirl), and a shot aimed straight at the core
is carried round and misses. A shot aimed at a gun on the ring bends inward and round, and misses too. The swirl is
the well's own number (`swirl`, 0 for a plain well), and shots feel the pull `bend` times as hard as ships do (a bolt
crosses the well in about a second; at a ship's pull it would bend a few units), also the well's own number (0: it
bends no shots).

**Where the horizon sits** *(My call)*: a sphere round the core, about **1.4 of the Maelstrom's radius** (so its hull
ring lies inside it). Smaller, inside the ring, it would be met only by a player who has already flown into the hull;
at 1.4 it is the line the pull drags you over, and every part can still be shot from outside it.

## The design

### The reusable parts

Each part is data on whoever carries it (a role's `ROLE_STATS`, or a source the world adds), with a module of its own
and tests of its own. The Maelstrom carries all five.

**The gravity well** (`src/sim/wells.js`, PR 1):

- **Its numbers** (`spec`, frozen data on the carrier, e.g. `ROLE_STATS[role].well`):
  - `strength`: the pull at its peak, in u/s², anywhere within `core` of its centre;
  - `core`, `reach`: from `core` out the pull falls evenly to nothing at `reach`;
  - `swirl`: the share of the pull that runs round its axis (the carrier's up), on top of the pull inward, turning
    the way a right hand's fingers curl round the axis (0: straight in);
  - `bend`: how many times as hard as a ship an unguided shot feels it (0: shots fly straight);
  - `at`: where its centre is in the carrier's own frame (`[0, 0, 0]`: its middle; a suction intake's mouth);
  - `pulse`: null (a steady pull at full `strength`), or `{ period, rest, rise, hold, fall }`: each `period` seconds
    the pull rests at `rest` of its strength, rises to all of it over `rise`, holds it for `hold` and falls back
    over `fall` (the rise is the tell). A carrier with phases can give each phase its own `period`
    (`BOSS_PHASES[role][i].period`); a changed period only lengthens or shortens a rest, so a surge never starts
    part way up. A surge longer than its period runs whole, the next rising as it ends.
- **Its state** (`createWell(spec)`): `{ spec, clock, level, center, axis, carrier }`; `clock` is the seconds since
  its last rise began, starting at the start of a rest. `stepWell(well, dt, period)` runs its pulse and returns true
  on the step a surge's rise begins (the world emits `wellSurge` then); `surgeShare(well)` is how far through a surge
  it is (0 at rest or steady, 1 at its peak), for its look; `placeWell(well, ship)` sets its centre and axis from its
  carrier.
- **Its pull:** `wellPull(well, pos, out, scale = 1)` writes the acceleration at `pos` into `out`;
  `pullOfWells(wells, pos, out, shot = false, except = null)` sums the wells' pulls (`shot`: times each well's
  `bend`; `except`: a carrier skipped, for its own pull and its shots). `pulseLevel(pulse, clock)` is the pulse's
  shape, pure. `bentLead(wells, { from, carry, speed, life, except }, at, atVel, out)` is where to aim an unguided shot
  so it meets a target through the bend (it flies the shot as the world does and corrects by its miss until under
  0.5, at most 10 times).
- **Who feels it:** every free ship the bodies' gravity pulls (the player, free enemies, the wing), but never its own
  carrier or anything pinned to it. The world gathers the wells of its live, landed ships each step (`sim.wells`); a
  ship still jumping in pulls nothing.

**Shot bending** (in `wells.js` and the world, PR 1):

- Each step, before the shots move, every bolt, pellet, slug and barb (`sim.projectiles`) and every flak shell and
  glob (`sim.ordnance`; the unguided kinds) takes the wells' pull times each well's `bend` (`pullOfWells` with
  `shot`). Missiles, mines and eggs don't (guided or drifting on their own drag).
- **A carrier's own shots are not bent** by its own well, nor its parts' (its guns are laid for its own pull): the
  world passes the shot's `source` and skips a well whose carrier is that ship or that ship's host. *(My call)*
- A bent shot's life is unchanged, so it reaches as far in time, not distance.

**The danger zone** (`src/sim/zones.js`, PR 1):

- **Its numbers** (`spec`, e.g. `ROLE_STATS[role].zone`): `radius` (a share of its carrier's radius when `share` is
  true, else units), `dps` (damage a second at its rim), `core` (how many times that at its centre; it rises evenly
  from rim to centre), `at` (its centre in the carrier's frame).
- **Its state** (`createZone(spec, carrier)`): `{ spec, radius, center }`; its `radius` can change while it lives (the
  collapse grows it). `placeZone(zone, ship)` follows its carrier.
- **Its hurt:** `zoneDps(zone, pos)`: the damage a second at `pos`, 0 outside. The world drains the player by the
  highest zone's damage a second they are in (times the damage scale and the step), once a step, as the acid cloud
  drains: no hit, no shove. Only the player: the wing and the freighter fly through it, as they fly through the
  cloud. *(My call)*
- **Its look** (`src/render/zones.js`): a sphere at its radius, drawn from inside and out, its rim bright amber,
  reddening toward its middle (the edge glows, the face is nearly clear, so the ship inside stays readable), its
  brightness rising with its carrier's well (if it has one).

**Orbiting debris** (`src/sim/debris.js`, PR 2):

- **Its numbers** (`spec`, e.g. `ROLE_STATS[role].debris`): `count` (held at once), `size` ([least, most] radius),
  `orbit` ([least, most] radius from the carrier), `tilt` (the most a piece's orbit leans off the carrier's middle
  plane), `turn` (radians a second round it), `hp`, and the fling: `every` (seconds between flings; a phase may give
  its own, Infinity: none), `tell` (a piece glows this long before it leaves), `speed`, `reach` (it flings only at a
  player this close), `damage`, `life`.
- **Its state:** a preallocated pool (`createDebris(max)`, on `sim.debris`): each piece `{ active, host, pos, vel,
  radius, hp, mode: 'orbit' | 'tell' | 'flung', angle, orbit, axis, glow, life }`. `holdDebris(pool, host, spec,
  rng)` fills a carrier's orbit; `stepDebris(pool, dt)` turns the orbiters round their carriers and flies the flung.
  The carrier's AI calls `pickFling(pool, host, at)` and the world `fling(piece, aim, speed)`.
- **Its hits:** an orbiting piece is an obstacle: a ship that flies into it is pushed out and crashes, as on a rock. A
  flung piece that reaches the player hurts them `damage` and shatters; a shot or blast that hits a piece hurts it,
  and a piece out of `hp` shatters (no score). A flung piece meeting a rock, hulk or body shatters there.
- **Its look:** one InstancedMesh of rocks (the asteroids' geometry), each turning, a flung piece's or a telling
  piece's glow in its carrier's livery.

**The collapse** (`src/sim/collapse.js`, PR 2):

- **Its numbers** (`spec`, on a phase: `BOSS_PHASES[role][i].collapse`): `drift` (how fast rocks and hulks are
  dragged in, u/s, at the carrier and falling evenly to nothing at `reach`), `reach`, and `grow` (u/s the carrier's
  zone grows by) up to `most` (its largest, as a share of the carrier's radius).
- **What it does:** each step of a phase that collapses, every rock and hulk within `reach` moves toward the carrier
  by its drift; one that comes inside the carrier's zone crumbles (a rock shatters, unscored; a hulk is crushed and
  gone). The obstacle grid is rebuilt after they move. The carrier's zone grows by `grow` a second to `most`, so the
  safe ground round it shrinks.
- `stepCollapse(spec, center, obstacles, dt)` moves the obstacles and returns those to crumble; the world does the
  rest. Hulks are drawn where their spheres are, so the view moves a crushed hulk's mesh with them.

### The Maelstrom *(PR 1: the body, the well, the bend, the horizon; PR 2: the debris and the collapse)*

**Its body** *(Owner: the concept and a large size; My call: the shape)*

- **Size:** radius **95–105** (`ROLE_RADIUS.maelstrom`): about 1.6 times the ringfort.
- **The core:** a black sphere (the captive singularity) about 0.1 of its radius, a thin glowing photon ring round it,
  and an accretion disc of glowing and dark rings out to about 0.42, lying in its middle plane and turning (`turns`:
  the view spins it, faster as the pull surges).
- **Its hull:** three ring-segment arcs at about 0.85 of its radius in its middle plane, each about 80° long with 40°
  gaps between, joined to the disc by three dark spokes ending in glowing containment emitters aimed at the core.
- **Two designs** *(My call)*: a **crown** (each arc one broad band, its outer face lined with lit windows) or a
  **rail** (each arc two narrower bands one over the other, ribbed between). Both have the same mounts.
- **Its hit shape:** the arcs' sections (boxes turned along the band, as a ringfort's ring is) and a box round the
  core. The spokes and disc are not hit (shots pass through to the core, or bend away).
- **Its mounts:** on each arc, two **turrets** (the carrier's and ringfort's turret role, `size` about 0.04 of its
  radius so they read at its scale), one on the arc's top face and one on its bottom, 28° either side of the arc's
  middle, each firing at a player on its side of the ring plane; and a **containment clamp** on the arc's outer face
  at its middle, facing out.
- **The clamp** (new role `clamp`, "Containment clamp"; *My call*): its guard. Armoured, about **150 hull**, no shield;
  while any stands the hull takes `BOSS_ARMOR` (40%) of its damage, and each destroyed tears `GUARD_TEAR` off it.
  Two designs: a **vice** (a heavy block clamping a glowing coil between two jaws) or a **lattice** (three prongs
  round a glowing lens).
- **Its numbers** *(My call)*: hull **1700**, no shield, class `armoured`, big; it holds station, drifting after a
  player more than its phase's range (about 600) off at up to 8, turning slowly about its axis (about 2° a second) so
  its arcs come round. Points **3200**, a clamp 250. 10 ships.

**Its well** *(Owner: the pull and its pulse; My call: the numbers)*: `strength` about **85**, `core` about **150**,
`reach` about **900**, `swirl` about **0.5**, `bend` about **4**, at its middle; `pulse` resting at about **0.3**,
rising over about **1.5 s**, holding about **2.5 s** and falling over about **1 s**, every **10, 8 and 7 s** by phase.

- So at its peak, a cruising stock ship (40) is dragged in anywhere within about 550, and a boosting one (120) always
  gains ground. At rest the pull is at most about 25: cruise holds anywhere.
- **Its tell** is the rise: the core flares, the disc brightens and spins up, and the beam's charge cue sounds as it
  starts (`wellSurge`).

**Its shots bend:** through its well, by its `bend` and `swirl` (above). A test pins it: a bolt aimed straight at the
core from 450 misses it, as does one aimed straight at a clamp; one aimed by a lead that follows the pull hits.

**Its event horizon** *(Owner: the zone and its look; My call: the numbers)*: a zone of about **1.4 of its radius**,
about **12** a second at its rim rising to about **4×** that at its core (times the damage scale).

**Its debris** *(PR 2; Owner: flung rocks and wreckage; My call: the numbers)*: about **10** pieces held, 4–9 across
their radius, orbiting at about 1.7–2.4 of its radius, leaning up to about 20° off its middle plane, turning about
0.25 rad/s; each about 40 hp. It flings one at the player's lead about every **6, 4.5 and 3.5 s** by phase (from
phase 1), after a **0.8 s** glow, at about **140**, within about **700**, hurting about **14**. A flung piece is
replaced by a fresh one drawn into its orbit about 4 s later.

**Its last phase: the collapse** *(PR 2; Owner: the collapse; My call: the numbers)*: rocks and hulks within about
**1500** drift in at up to about **25** a second, crumbling at its horizon; the horizon grows by about **3** a second
to about **2.4** of its radius (about 240), so the ground left to fight from shrinks round it.

**Its phases** *(My call)*:

| Phase | From | Pulse every | Turrets' fire | Debris flung every | Collapse |
|---|---|---|---|---|---|
| 1 | 100% | 10 s | 1 | 6 s | no |
| 2 | 60% | 8 s | 0.7 | 4.5 s | no |
| 3 | 30% | 7 s | 0.5 | 3.5 s | yes |

**Its sector** *(My call)*: it joins the boss pool from **sector 5** (`BOSS_FROM.maelstrom`), between the ringfort (4)
and the ovarch (6), and is banded at sector 5's damage scale (1.24×).

**Its HUD:** the boss bar reads **MAELSTROM**; phase 2's note **PULL SURGING**, phase 3's **COLLAPSE** (PR 1, before
the collapse is built, reads **HORIZON BURNING** for phase 3; PR 2 changes it). *(My call)*

**Its entry** (`encounterfacts.js`): the description tells of the black hole in its ring, the pull and its surges,
the shots curving, the horizon, the turrets and clamps; PR 2 adds the debris and the collapse. The tip: when the core
flares, turn away and boost; aim wide of a target, against the swirl, and the shot curves onto it; the hull is
armoured while a clamp stands; stay outside the red rim. The clamp gets a line of its own.

**Its arrival:** it jumps in by hyperspace as every boss does (PR #109); the browser check confirms the jump reads
at this size.

### The harness *(My call)*

The boss rework's harness (`tests/fightkit.js`), extended:

- **The fight:** at `difficulty(5)`, the bare arena, 60 s a phase, seeds 1–6, a stock Wayfarer whose hull never runs
  out.
- **The strafer** circles at about **450** (its station: past the horizon, inside the pull), at cruise, never
  reacting.
- **The ace** reads the tells: from the start of a surge's rise until it falls, while inside its ring, it turns
  straight away from the core and boosts (*Built*: only back out to its ring, so it keeps fighting); outside a surge it circles at 450 and shoots the nearest standing clamp, then turret, leading its shot
  round the pull (a test helper that aims by flying the shot's path under the wells); in PR 2, as a piece of debris
  is flung at it, it jinks square to the piece's line and boosts briefly.
- **Tallied:** damage taken and hull lost a minute, the horizon's damage (taken while inside it), seconds inside the
  horizon, bolt hits; in PR 2 the debris flung at the pilot and how many hit.

**The bands** (sector 5, stock Wayfarer):

| Band | Holds |
|---|---|
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the three phases |
| The pull drags a drifter in | The strafer is inside the horizon at some point in every phase |
| Boosting escapes it | The ace spends at most **2 s a minute** inside the horizon, in every phase |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| Hurt, it gets harder | The strafer loses at least as much hull in phase 3 as in 2, and in 2 as in 1 |
| Debris lands on a drifter *(PR 2)* | At least **50%** of the pieces flung at the strafer hit it |
| A dodge works *(PR 2)* | At most **15%** of the pieces flung at the ace hit it |

**Watched failing first:** the harness is written before the boss can hurt anyone (its well, zone and turrets off),
and fails there.

### Built: PR 1

What landed, and where it differs from the design above:

- **The parts:** `src/sim/wells.js` (`createWell`, `pulseLevel`, `stepWell`, `placeWell`, `wellPull`, `pullOfWells`,
  `bentLead`) and `src/sim/zones.js` (`createZone`, `placeZone`, `zoneDps`, `zonesDps`), each with its own tests
  (`tests/wells.test.js`, `tests/zones.test.js`) and a world test with a plain dart carrying them
  (`tests/wellsworld.test.js`). Any role whose `ROLE_STATS` give a `well` or a `zone` carries one; the world pulls
  ships after they fly, bends unguided shots (bolts, flak, globs) before they move, and drains the player inside a
  zone. A carrier is never pulled by its own well nor its own shots bent; a carrier still arriving pulls and burns
  nothing. Its look is `src/render/zones.js`.
- **The numbers:** as designed above (strength 85, core 150, reach 900, swirl 0.5, bend 4; pulse 10/8/7 s resting at
  0.3; horizon 1.4 R at 12 dps, 4× at its core). The harness passes with them untouched.
- **The lead follows the bend** *(My call)*: the player's lead pip and aim assist use `bentLead`, so they lead round
  the wells. With the straight lead, aim assist would have snapped bolts back to a line the bend takes them off.
- **The harness, changed** *(My call)*: the game's flight model turns a ship's velocity onto its nose (about 2.2 × its
  speed in u/s² of sideways grip), so a pull sideways to a ship's flight is mostly soaked up. A strafer steering back
  onto its ring is never dragged into the horizon by any pull a boost can still beat (under 120 u/s²). The bands
  "the strafer is inside the horizon in every phase" and "the strafer loses 40 hull a minute" cannot hold through
  the pull alone. PR 1's bands are therefore:

  | Band | Holds | Measured |
  |---|---|---|
  | The pull drags a drifter in | A drifter (circling at cruise, never steering back onto its ring) is inside the horizon in every phase | 16 / 25 / 30 s a minute; it loses 263 / 557 / 769 hull |
  | Boosting escapes it | The ace spends at most 2 s a minute inside the horizon | 0 s |
  | The ace fights it | The ace breaks at least 2 of its parts a minute (added in review: before, it met the ace bands by fleeing 1100–1700 out through every surge) | 4.8 / 9 / 9 |
  | The ace comes through | The ace loses at most 10 hull a minute | 0 |
  | Hurt, it gets harder | The strafer takes at least as much in phase 3 as in 2, and in 2 as in 1 | 12 / 22 / 29 a minute |

  With only its turrets, the strafer at 450 loses no hull (its shield refills at 25 a second), so "a circling pilot
  takes real hull damage" (40 hull a minute) moves to PR 2, where the debris is flung at it.
- **Its look:** the horizon's shell (`src/render/zones.js`) is lit at its edge, amber at the rim to a faint red
  across its face, brightening with `surgeShare`; the disc spins at 0.6 rad/s, three times that at a surge's peak,
  and the core's rings and the arcs' eyes brighten with it. The encounters show's stand-in keeps 100 outside any
  danger zone (`src/sim/showpilot.js`), boosting out of one it comes within.
- **Its place:** sector 5's pool, `MAELSTROM` on the HUD, phase notes `PULL SURGING` and `HORIZON BURNING`, Shift+\ (Shift+] went to the Ironmaw)
  to bring one in, gold lights, a surge's tell sounded as a lock tone. Tests that only use the boss roster read it
  (the Encounters tab's count, the ovarch's pool) rather than pinning it.

### Built: PR 2

What landed, and where it differs from the design above:

- **The parts:**
  - `src/sim/debris.js`: `createDebris`, `holdDebris`, `stepDebris`, `pickFling`, `fling`, `dropHold`.
  - `src/sim/collapse.js`: `stepCollapse`.
  - Each has its own tests (`tests/debris.test.js`, `tests/collapse.test.js`). They meet the world in
    `tests/debrisworld.test.js`.
  - The look is `src/render/debris.js`, tested in `tests/debrisview.test.js`.
- **A host's debris** *(My call)*:
  - **Taking hold:** any role whose `ROLE_STATS` give a `debris` spec holds its pieces once it lands (none while it
    jumps in), drawn from the world's own `debris` rng fork. Its hold is `ship.debris`, and a hold is
    `{ host, spec, rng, due }`.
  - **The pieces:** each carries its `hold` rather than its host, and `alive` rather than `active`, so the grid's
    rules read it as a rock.
  - **Held pieces** (orbiting or telling) are breakable rocks in the obstacle grid. Ships crash on them, and any
    shot, missile or boss hull meets them as it meets a rock.
  - **A flung piece** is out of the grid. It strikes the player only (the wing and the freighter fly through, as they
    fly through the horizon). It breaks on a rock, a hulk, another host's piece or a body, and never on its own hold's
    pieces as it leaves through them. The player's bolts and the player's blasts hurt it; enemy blasts don't touch
    debris, as they don't touch derelicts.
  - **Dropping it:** a host gone lets its held pieces go, and they break. Its flung ones fly on.
  - **The grid** is rebuilt once a step, after the debris, the collapse and the wreck hulks move (`stepWrecks` used to
    rebuild it itself).
- **The fling** *(My call)*:
  - **The clock:** the host's AI (`flingClock`) keeps it, first due `FLING_FIRST` (3 s) after landing. It reads the
    player's turn as the ovarch does for its lobs.
  - **Picking:** while it sees them within `reach`, it picks its piece nearest them (`pickFling`).
  - **The throw:** the world flings that piece at their lead along that turn (`leadCurve`) as its tell ends. If they
    have died, gone unseen or left reach by then, it goes back to its orbit.
  - **Phases:** a phase's own cadence is its `fling` (6 / 4.5 / 3.5 s).
- **The collapse** *(My call)*:
  - **The call:** `stepCollapse(spec, zone, obstacles, dt, out)` takes the zone, not just its centre, because it grows
    the zone and returns what came inside it.
  - **What it drags:** the field's rocks (derelicts too) and the drifting wreck hulks. A rock crumbles whole, with no
    fragments to crumble again (`shatter(a, byPlayer, split = false)`), and a wreck hulk is crushed (`hulkCrush`).
  - **What it leaves:** the sector plan's own hulks, props and structures stand. Their meshes are built once where
    they lie, so dragging them waits on a view that follows them (backlog).
- **The numbers:**
  - **The debris:** count 10, size 4–9, orbit 1.7–2.4 R, tilt 20°, turn 0.25 rad/s, hp 40.
  - **The fling:** tell 0.8 s, speed 140, reach 700, life 5 s, refill 4 s.
  - **The collapse:** drift 25 within 1500; the horizon grows 3/s to 2.4 R.
  - **Damage:** **22**, not about 14 (27 at sector 5's scale). A stock shield (100, refilling 25/s after 3 s) soaks
    a 14 whole between flings. At 14 the strafer lost 0 / 0 / 27 hull a minute: struck by nearly every piece, it
    still lost too little for the owner's band.
- **The ace, changed** *(My call)*:
  - **It dodges what would strike it:** while a flung piece's course would pass within 6 of touching it, it flies
    straight away from where the piece would pass nearest, square to its line, and boosts.
  - **What its band shows:** the ace reads a piece's course the moment it is flung, not from the 0.8 s glow, so its
    band shows that a piece can be dodged, not that the glow warns early enough to dodge it. That is for the bench.
  - **Why not a fixed jink:** a blind jink at every fling, square to the piece's line and its own motion (as against a
    ringfort), dodged nearly every piece. But it dropped the ace's parts broken from 9 to 1 a minute in phase 3,
    below its band, so it fought less than it fled.
- **The harness** (sector 5, stock Wayfarer, seeds 1–6, a minute a phase):

  | Band | Holds | Measured |
  |---|---|---|
  | A circling pilot takes real hull damage | The strafer loses at least 40 hull a minute, averaged over the phases | 0 / 10 / 163: 58 |
  | Hurt, it gets harder | The strafer takes, and loses, at least as much in phase 3 as in 2, and in 2 as in 1 | taken 283 / 363 / 432 |
  | Debris lands on a pilot who never dodges | At least half the pieces flung at the strafer strike it | 10 of 10, 12.5 of 13, 14.8 of 16 |
  | A dodge works | At most 15% of the pieces flung at the ace strike it | 8%, 2%, 0% |
  | The ace fights it | The ace breaks at least 2 of its parts a minute | 4 / 6.3 / 6.7 |
  | Boosting escapes it; the ace comes through | At most 2 s a minute inside the horizon; at most 10 hull a minute lost | 0–0.7 s; 0 |
  | The pull drags a drifter in | The drifter is inside the horizon in every phase | 16 / 25 / 41 s |

  With the flings held off, every debris band fails: none flung, no hull lost.
- **Its look:** each piece is drawn in the field's rock look. A telling piece's shell brightens in its host's type
  colour (pale gold) through its tell, and a flung one glows fully. A break is dust; a fling, sparks and the drone
  launch's sound.
- **Its place:** phase 3's note is `COLLAPSE`, and the entry and tip tell of the debris and the collapse.

## Delivery

1. **Maelstrom 1: the well, the bend, the horizon and the body** *(PR 1)*: `wells.js` and `zones.js` with their own
   tests; shot bending; the Maelstrom's role, design, clamp, AI, phases, entry, HUD, debug key, livery, `BOSS_FROM`;
   the zone's and the disc's look; the harness and its PR 1 bands; CHANGELOG; "Built: PR 1" here.
2. **Maelstrom 2: the debris and the collapse** *(PR 2)*: `debris.js` and `collapse.js` with their own tests; the
   Maelstrom's debris and its collapse phase; their look; the harness's debris bands; the entry's and phase note's
   update; CHANGELOG; "Built: PR 2" here.

## Left to the builder

- Every number marked "about", tuned to the bands, recorded in the PR's Built section.
- The arcs' exact shapes, the clamps' and the core's, the spokes and the disc.
- The zone's shader and the disc's spin rate.
- The ace's flying and the aim helper, within what this document says.
- Anything marked *(My call)*, changed with a reason in the PR.
