# The Bloom's home ground: a Bloom pilot's descent, and the alien world's look

Designed 2026-12-07 with the owner. Builds the part of `2026-11-26-creature-expansion-design.md` §6 that its "Built:
the alien world" left out ("The Bloom pilot's descent (home ground, friendly defences, a human landing force) is not
built: it waits for the playable Bloom"), on the descent of `2026-11-20-planet-descent-design.md`. Uses the Bloom
pilot's home sector from `2026-12-07-hive-ark-design.md` §4. **Approved by the owner on 2026-12-07** ("I like all
of them, spec it out").

Choices are marked *(Owner)* when the owner made them and *(My call)* when the designer did and the owner approved
them in outline. Numbers are the builder's unless given.

## Intent

For a Bloom pilot the alien world should be home: its spitters and sacs fight for you, and the planet fight is a human
landing force invading it, which you beat back. And the alien world itself should look as §6 describes, which today
it does not (below).

## 1. The look fix (for every pilot)

Seen in the browser on 2026-12-07 (debug key L, main at 8bcf647), the first time anyone looked:

- **The veins overwhelm the ground.** They glow so bright and so densely that the whole surface reads as a white-aqua
  electric mesh; the violet and deep green ground beneath (`render/bodies.js`, "violet flesh and deep green growth,
  veined with a faint aqua glow"; the veins in `render/grounddetail.js`) does not show. §6 asks for a faint glow.
- **The sky is a flat grey fog**, with no colour of the Bloom in it.

The fix *(My call)*:

- Veins **narrower and far dimmer** (a faint aqua at rest, the slow breathing `pulse 0.35` kept but its peak well
  below today's), and **sparser**, so they run as lines through the ground rather than covering it. The base violet
  and deep green read first; the veins are an accent.
- The **fog and sky tinted** a dusky violet-green, thinner than today's so the stalk groves read at distance.
- The builder checks it in a browser before and after, with screenshots in the PR, at default quality and on the
  Hive-ark's colours so the two match.

## 2. A Bloom pilot's descent

### Where

- In a Bloom pilot's **home sector** (the Hive-ark spec's §4: a navy invading the Bloom's space), a planet sector's
  planet is the alien world, as `territory.js bloomIn` already makes it wherever the Bloom is.
- A Bloom pilot's descents in the navies' space and open space stay as they are: you are the invader there, and the
  biomes and their navy ground targets are already hostile to you.

### The fight: the landing force

- *(Owner)* **A human landing force** of the invading navy, in its paint and kind of fire:
  - **Dropships** *(My call: a new role on the freighter's hull and flight, armoured, with a few guns)* come down in
    waves through the sector's surface time, each **setting down a beachhead** where it lands.
  - **Beachheads** *(My call)*: a ground installation the navy builds: a flak gun (the existing one, in the navy's
    paint) beside a **burner**, a rig that sears the living ground round it. A burner standing **burns the nearest
    nest** (a friendly hatching sac) after a while.
  - The invader's **fliers** are the navy's usual surface fliers, coming down as fliers do.
- *(Owner)* **Friendly defences**: the alien world's **rooted spitters** fire on the invaders' fliers and dropships,
  and its **hatching sacs** are the nests you guard, each hatching a friendly spore or skimmer now and then. Both are
  on your side (the sides machinery: their side the Bloom's), wear the ally mark, and can be destroyed by the invaders.
  Your brood flies down with you.

### Winning and losing

- *(My call, on the defend sector's frame)* **The objective**: destroy every dropship and beachhead before the
  invaders burn all the nests. All invaders down: the surface is held, and it pays the surface bonus as clearing the
  ground targets does elsewhere. All nests burned: the objective is lost (its bonus gone), and you climb out to the
  sector's boss as usual. Leaving early is allowed, as on any surface ("OBJECTIVE UNFINISHED · CLIMB TO LEAVE
  ANYWAY"), and forfeits what is left.
- The HUD's phase line reads "DEFEND THE NESTS · DOWN THE LANDING FORCE"; the nests and beachheads have markers in
  the ally and enemy colours, and the radar shows them by side.

### For a navy pilot

Unchanged: a navy pilot on the alien world still meets its spitters and sacs as enemy ground targets.

## Left to the builder

Every number not given: dropship toughness and guns, how many waves and beachheads, the burner's time to burn a nest,
nest count, the hatch rate, the friendly spitters' reach, the surface bonus, the dropship's look on the freighter's
hull, the burner's look and sound, the sector's odds of holding a planet.

## The harness

The surface leg's model for a Bloom pilot in a home sector (friendly defences and the landing force), inside the main
bands, with each brood size and ability, as the other surfaces are measured. Never loosen a band; stop and report if
one cannot hold.

## PR order

1. **The look fix** (small, any time; screenshots before and after). Could go first, on its own.
2. **The Bloom pilot's descent**: dropships, beachheads and burners, friendly spitters and nests, the objective, the
   HUD and radar, the harness. After the Hive-ark's PR 2 (the home sector), or with it.

Semver: patch for 1, minor for 2.

## Calls for the owner to check

- The dropship as a new role on the freighter's hull.
- Burners burning nests as the clock, and losing the objective (not the sector) when every nest burns.
