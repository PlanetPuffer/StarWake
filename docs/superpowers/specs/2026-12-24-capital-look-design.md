# New shapes for the Meridian and the Bastion

Designed 2026-12-24. Design only: nothing in the game changes in this PR. Builds on `2026-11-26-capital-ships-design.md`,
`2026-12-21-living-capitals-design.md` and `2026-12-23-capital-tab-design.md`. Pictures and film: `docs/mockups/capital-look/`.
Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here.

*(Owner)* "For the details on the capital ships of hegemony and compact, it doesn't look as good as the bloom one (since it's
designed later). Can we improve on it?" And then: **"The shapes are very... basic? Like it's a cylinder with rings, and blocks
on blocks if you know what I mean."**

So the outline is the fault, and better plating on today's outline was dropped. Every shape was first judged as a plain black
outline (`outlines.jpg`); one that could be called "a cylinder with something" or "blocks" was thrown away.

# For the owner

1. **Which shape for the Meridian: the Talon or the Lyre?** *My pick: the Talon.*
2. **Which shape for the Bastion: the Axe or the Anvil?** *My pick: the Axe.*

Three times a reviewer was shown unnamed pictures and told nothing (they were AI agents, not players). The last,
before the final touches, put the Talon first of five, the Axe second, the Lyre third, the Anvil fourth and the Hive-ark last,
and chose the Talon and the Axe of each pair.

# The shapes *(Proposal)*

| | What it is | For | Against |
|---|---|---|---|
| **Talon** | A long blade of a hull with a sharp bow. Three great scythes grow out of its stern and sweep forward to free points, two over its shoulders and one under its keel | Kin to the Vigil, whose fins sweep the same way. Its bays stay where they are. It keeps a run round the hull for its finisher | Its emitters and many of its small guns move far |
| **Lyre** | A hull that parts into two long horns sweeping up like a galley's prow, a tower between them, a crescent keel | Like nothing else in the game | Reads more as a galley than a warship. The ring run has no place on it, so it needs a new finisher |
| **Axe** | Two axe blades for a split prow, sloped armour rising to a castle, a deep keel, and a cleft across its back with the furnace burning under claws | One heavy mass. Its parts move least. The forge finisher is as it is | The great blades are its plainest part |
| **Anvil** | A broad battle deck drawn into a horn, its bays cut in the flank, on a waist cut through so the furnace shows, on a spreading foot | A dreadnought at sight | Two hulls joined by struts. Two of the forge's five columns of flame would touch it |

All four are as long as today's (900) and are drawn with the ship kit the raiders, cruisers and bosses use. Few windows, no red
but fire and wounds. In the pictures a hurt ship shows its frames through burnt holes, with fire and smoke.

# What moves

`node docs/mockups/capital-look/moves.mjs` prints this from the drawings: how far each kind of part goes from today's place, in
world units. **Every part keeps its number, kind, hull points and section.**

| | Talon | Lyre | Axe | Anvil |
|---|---|---|---|---|
| Point defence | 31 to 348 | 17 to 257 | 9 to 72 | 54 to 117 |
| Bays | 1 to 5 | 27 to 74 | 47 to 48 | 73 to 74 |
| Engines | 0 to 2 | 0 to 2 | 0 | 0 |
| Shield emitters | 138 to 190 | 36 to 92 | none | none |
| Fire nodes | 24 to 48 | 40 to 108 | 24 to 90 | 31 to 111 |
| Terrace batteries | none | none | 56 to 57 | 111 to 112 |
| Coolant | none | none | 10 | 5 |

The Hive-ark's parts moved by 34 to 122 and its raid times held. The Talon's guns and emitters go further than that, so its raid
times are **not** to be taken as safe until they are measured.

# What must be built and measured again

- **Solids.** Both plans' solids are redrawn from the new shapes (`src/gen/capitalplan.js`): what you see is what you hit, and
  every gap can be flown. Curved scythes want a chain of short turned boxes; the Hive-ark's plan is the pattern.
- **Raid times, damage taken, small guns' cover:** `raid.mjs`, `raidband.mjs` and `tests/curve.test.js`. No band is loosened: a
  gun's place gives way first.
- **The Talon's finisher.** Today's way through three rings runs into the new hull. *(Proposal)* A coupling stands on the inner
  face of each scythe, and the run is one turn round the forward hull inside all three. The clearest way tried (120 from the
  axis, 300 to 180 ahead of the middle) keeps 16 units from every plate; today's ship and lane are to be compared with
  `finisher.mjs`. Everything that reads `plan.rings` changes with it: `src/sim/finisher.js` and, under `src/render/`,
  `finisher.js`, `capital.js`, `capitallife.js` and `capitaltraffic.js`. A scythe tears loose as a ring does now. Rings go from the plan:
  nothing is kept that only pretends to be one. What the player is told of rings changes too (`src/ui/messages.js`).
- **The Lyre's finisher,** if it is chosen: a way down the gap between its horns, past its heart. The one way tried hits the hull, so
  the gap must be widened and the finisher designed before it is built.
- **The Axe's finisher.** The forge stays. Two of its five columns of flame (at x 71 and -71) come within 9 units of a wall and are
  12 wide, so the walls or the columns move by 3. On the Anvil two columns (x 44 and -44) have 4.
- **The shield.** Today's sleeve is measured on the rings. A new plan names its own (`plan.veil`, as the Hive-ark's does).
- **Bays:** landing, launching, doors, the scramble and the traffic lanes, from the plan's new mouths. The drawn bays leave 9 to 11
  units round a straight way in down their middle.
- **Capital upgrades** (`capital-defences`, `capital-crew`). The decoy launchers and flare racks have places written by design
  and must be given new ones; the drones and the tug use the bays, but their ways round the hull must be checked; plates and gun
  platforms are to be stood clear of the new hulls. **Room for one more upgrade of each side's own:** the inner faces of the Talon's
  scythes, and the gap between the Axe's blades. Neither is spent here.
- **The dock's picture of your capital,** its pods and its clickable parts.

# Cost

`node docs/mockups/capital-look/cost.mjs 7`, on an M2 Pro, High, 1728x1000 at ratio 2, the capital alone filling the view, the machine
shared with other work. Best frame of seven rounds, with each one's median:

| | Best | Median | Triangles in the frame |
|---|---|---|---|
| Empty sector | 5.6 ms | 5.9 ms | 61k |
| Meridian today | 5.6 ms | 6.2 ms | 92k |
| Bastion today | 6.1 ms | 6.2 ms | 93k |
| Hive-ark | 5.7 ms | 7.5 ms | 181k |
| Talon | 7.3 ms | 8.3 ms | 112k |
| Lyre | 7.3 ms | 7.5 ms | 119k |
| Axe | 7.7 ms | 7.9 ms | 105k |
| Anvil | 7.3 ms | 8.1 ms | 107k |

So a new ship filling the view costs about 2 ms more than today's. **The limit (12 ms with a battle in view) is not measured**,
and the mockup leaves out the life, doors and shield, so its true cost is higher. The build measures it with `gpuframe.mjs`.
The added cost is likely the paint (plates and wounds worked out for every pixel), so that is the first place to save.
One ship takes 0.2 to 0.25 s to draw and light in one go: the build makes it in slices behind the jump, as the Hive-ark is.

# The build, in PRs *(Proposal)*

1. **The Axe, plan and look together:** solids, parts' places, the drawing in slices, wounds, sections dying, doors, life, upgrades' places.
   Gate: raid times and the forge's figures inside their bands, the frame limit, loading no longer than now. It goes first
   because its parts move least and its finisher stays.
2. **The Talon's plan and finisher:** solids, parts, the run round the scythes, the veil, today's look standing in only on the branch.
3. **The Talon's look,** on the same branch, so that no version has a ship you can see and not hit. 2 and 3 merge together.
4. **Leftovers:** the dock's picture, the messages' words, the old ships' code deleted.

Build after `capital-defences` and `capital-crew` have merged: they change the same files. For whoever cuts the release: a **minor**
version, since both ships and one finisher change and no save does.

# Not verified

- Whether the finishers are fair to fly, and whether raid times hold: nothing here was flown in the sim.
- A battle's frame time, and any machine but one M2 Pro.
- Whether a person likes them: the owner has not seen these pictures.
