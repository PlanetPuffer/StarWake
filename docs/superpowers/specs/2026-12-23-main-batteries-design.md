# The main batteries fire the broadsides

Designed and built 2026-12-23, one PR. Builds on `2026-11-26-capital-ships-design.md` (the mounts),
`2026-11-26-fleet-battles-design.md` (broadsides) and `2026-12-21-living-capitals-design.md` (PR 2 waits on this).

## Intent
*(Owner, on broadsides leaving four bare spots on the flank while the six main battery models sit static)* "The owner
chose the better level: the batteries become moving mounts that swing to the rival capital and recoil as they fire,
the shells leaving their barrels." With the owner's standing taste: capitals must not look dead, move statelily, medium
colours, details readable, calm red, battles epic but not cluttered, nothing new in the centre of the screen.

## What is built
- The Meridian's six and the Bastion's nine main batteries turn toward the rival capital, lay their barrels before a
  broadside, fire in turn bow to stern, recoil and settle. With no rival they lie fore and aft, as before (since living capitals PR 2 they swing to a lone enemy instead: see that design's Built).
- A broadside's flash and shells come from the barrels that fire. The shell leaves along its barrel and arcs to its mark.
- A battery in a fallen section sags, its barrels slid back and darker than the dead hull, and never fires.
- The Hive-ark has no main guns and is unchanged.
- The sim is unchanged: damage, rate, target, odds, flight times and landing times are what they were.

## Rulings
- **View only.** The sim still works a broadside out from the plan's `guns` (flank spots): those stay its aim points
  and its timing. The view draws each shot from a battery's muzzles to the same landing point at the same time.
- **Every battery that bears fires.** The sim sends four shots; with more batteries bearing, each one past the fourth
  draws a shell of its own that deals nothing, landing 22 along the hull from the one it shadows. With fewer than
  four, the four shots are shared among them. With none, the shots are drawn from the flank spots as before. A section
  that falls during the roll sends its real shot from the flank spot instead.
- **A battery fires only once within 30° of its mark**, so none fires while still lying along the hull: the shell
  bends the rest of the way.
- **A ship jumping into a fight has its batteries turning already**, 25° short of the rival, because its first broadside
  comes the moment it arrives. They finish the swing in view.
- **Arcs are read off the hull**, not set by hand: a battery turns from rest until its barrels would foul the ship, and
  fires only where its line is clear. A thin obstacle (a spoke) holds it on the rival, silent; a side hidden by its own
  ship (the Bastion's shoulder and prong guns across the citadel) leaves it at rest.
- **Each lays on the point of the rival's length nearest abeam of it** (within 300 of its middle), so fore and aft
  batteries need not swing far off the beam.
- **The barrels' solid stays where it was.** The sim's collision keeps the barrels lying fore and aft even while the
  drawn ones are swung (only in a fleet battle). Moving or removing it would change what bolts and ships hit, so it is
  left for the owner: see the backlog.
- **No draw of its own.** The batteries stay in the hull's one mesh; each vertex names its battery and piece, and the
  hull's shader poses it from three uniform arrays. A ship at rest is drawn exactly as built.

## Numbers (`src/render/batteries.js`)
| | |
|---|---|
| Turn | 10°/s (90° in nine seconds) |
| Lay | 5°/s; 2° trained, 9° over the line to fire, no higher than 14° |
| Lays before the guns are loaded / holds after firing | 1.8 s / 0.7 s |
| Rolling fire | 0.15 s apart (the sim's own stagger), bow to stern |
| Recoil | 7 back in 0.07 s, home in 1.4 s |
| Fallen section | 4° down, 8 back, paint 55% darker again, over 1.5 s |

## For living capitals PR 2
`createBatteries` picks its own rival in `step`. PR 2's idle swing (8°/s to the nearest enemy within 1,500, never you)
is a second source of the mark there, used when there is no rival.

## Built
As above, in one PR. `src/render/batteries.js` (arcs, posing, the shader's GLSL), wired in `capital.js`,
`capitallife.js`, `capitalfight.js` and `view.js`. No file under `src/sim/` or `src/gen/` changes.
`tests/batteries.test.js`; `npm run shot -- batteries`.

**Since fleet war build 6** (branch `war-spectacle`) the batteries' geometry is `src/sim/mainguns.js` and a broadside's
shells are the sim's, one from each battery that bears, along a lane laid two seconds before: see that spec's "Built".

**The turret family** (branch `ship-guns`, 2026-12-25). The drawings the owner approved are in `docs/mockups/turret-look`
(their `draw.mjs` and `stage.js` drew them against the guns the game had then, so they are a record, not a tool to run).
Looks only: health, damage, rates, arcs, turn speeds, aim limits, where shots leave from and hit shapes are as before.
- **One family in code** (`src/gen/shipkit/guns.js`, nothing in it knows a hull): a light gun (gunboats, the dropship,
  the Reaver's stolen gun, a capital's point defence), a medium one (the Carrier) and a heavy one (terrace and main
  batteries), in a Compact, a Hegemony and (light only) a rogue outline.
- **A capital's mesh guns** (`src/render/capitalguns.js`: main batteries, and your own capital's mounts) are built by
  the kit with their paint baked into their corners, near and far, inside the hull's one mesh (no draw of their own; the
  far set from 900 off, and always on Low). The turret parts are instanced, near and far (`src/render/turrets.js`); a
  Hive-ark's spitters are drawn as before.
- **Where the build differs from the drawings:** the light gun has square-edged blocks and fewer sides, so the raiders
  stay inside their triangle limits; the main batteries and mesh mounts carry no panel lines or wear, their houses are
  shorter fore and aft (0.7) to stay by their hit drums, and their aerials are left off; a main battery's trunnion is 9
  over its foot, where its barrels' solid hinges; a mount's guns pitch where they did (0.8 of its size over its foot, so
  they are still seen where its shots leave): its ring is deeper for it, a point defence's house squatter and a terrace
  battery's barrels higher in its house; no
  mount stands more than 6 high; a main battery's house reaches about 6 past its hit drum; the Meridian's gun plates are its hull's pale grey, with one more on the roof; a turret's
  lamps burn brighter on its far version, so it is still found on its hull from attack range.
- **Triangles** (near / far): a main battery 2692 / 984 (Meridian), 3136 / 896 (Bastion); a point-defence turret about
  630 / 360 to 440; a terrace battery about 3000 / 900. All of one ship's guns: Meridian 27,000 / 12,000, Bastion 48,000 /
  17,000 (the drawings: 60,000 close up on the Bastion).
- Two of a gun's own parts are told apart as far off as its near version is drawn (900), not at twice the hull's length
  as the hull's detail is (`tests/capitaldepth.test.js`).
- The drawing-mistake check (`node tests/tools/modelcheck.mjs turret`) knows the six guns that stand alone, and finds
  them clean: barrels running into their houses, and houses sitting down in their rings, are declared as meant.
- `npm run shot -- turrets` frames each of them close and at fighting distance.
