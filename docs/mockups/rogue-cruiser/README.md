# The rogues' own cruiser: two design rounds

A design round (30 December 2026). The owner asked whether the rogues have a cruiser, and for "something like a pirate ship, but for
space", not one that looks like a ship of the sea. Nothing here is in the game. All three are the size of the navies' cruisers.

## The first round: A, B, C

`sheet.jpg` is what the owner was shown; they were torn between A and C, liked how all three fight, and asked for something
nobody has seen a million times. Each is worn dark steel with one red of the rogues' own, hazard yellow in few places, and a
prize or two: another ship's engine, gun or plate, still in its old owner's paint.

| | What it is | How it fights | Long, wide, high | Triangles |
|---|---|---|---|---|
| A, the raider (`raider.js`) | A knife of a bow, three great engines (one a navy's), three heavy guns down each flank | Runs you down, flies beside you, fires front to back. Drop back, go over or under it, or shoot the guns off | 345, 124, 73 | 33,000 |
| B, the lopsided one (`lopsided.js`) | A wall of three shields with three great guns in a slot through it; bridge and engines slung out on the other side | Keeps its wall to you, one gun at a time. Shoot the guns out through the gap, or outfly its turn: engines and fuel lie bare behind | 333, 152, 105 | 33,000 |
| C, the one that opens (`opener.js`) | A dark spindle; nine heat vanes swing out and six guns rise between them | Drifts shut, opens, glows, fires ahead. Get out of its front, or shoot vanes off: it overheats and stops | 339, 69, 62 shut; 199 by 213 open | 26,000 |

- `npm run round -- docs/mockups/rogue-cruiser/sheet.js <out>` draws the sheet; `ONLY=raider` (`lopsided`, `opener`, `all`) those rows
  alone; `PLAIN=1` each by itself with no words as well.
- `node tests/tools/modelcheck.mjs --from docs/mockups/rogue-cruiser/models.js`
- `parts.js` has the paint, the heavy gun and the engine they share.

Rough, in both rounds: the guns only swing and rise, nothing breaks off, there is no far model, and the triangles are not yet brought down.

## The second round: D, E, F

`sheet-2.jpg`. Each starts from what the ship does: it lies shut and cold, opens to run you down with the heat climbing through it, and
fires a mixed broadside of guns out of three navies (a Compact lance, a Hegemony siege gun, a Bloom thrower).

| | What it is | How it fights | Long, wide, high | Triangles |
|---|---|---|---|---|
| D, the blade (`fan.js`) | A red cleaver of a bow and three engines in a row, under thick slabs of cowling that it throws open in a ring | Runs you down with the slabs white hot, then fires abeam. Shoot slabs off and it overheats | 345, 171, 103 shut; 256 by 247 open | 38,000 |
| E, the split (`split.js`) | One long hull, half red and half steel, that parts lengthwise into two prows on one spine, guns in the raw faces | One prow goes by on each side of you. Go up, down, or brake hard | 354, 114, 68 shut; 222 wide open | 31,000 |
| F, engines first (`tow.js`) | Three great engines out ahead on heavy arms, dragging a lean hull with a red block of guns at its tail | Shut, the engines lie back round the hull; to run they shoot out ahead. Its tail swings wide in a turn. An engine shot out sends it spinning | 283, 136, 133 shut; 358, 158, 153 open | 31,000 |

- `npm run round -- docs/mockups/rogue-cruiser/sheet-2.js <out>` draws it; `ONLY=blade` (`split`, `tow`, `all`), `PLAIN=1` as above.
- `hot.js` has what they share: the paints at four heats (each ship is drawn once for each: `blade 0`, cold, to `blade 3`, white hot),
  the slab, the three stolen guns. `act` opens a ship, `aim` turns its guns.
- D's cowling was first a fan of long thin vanes: to fresh eyes a peacock and a lionfish. Hence few, thick, square ended slabs.

## The fourth round: H and K, the guns hidden somewhere else

`sheet-4.jpg`. The owner asked for a ship whose guns come out from somewhere other than a split down the middle. Six ways were tried as plain
blocks, each shut and open, and looked at in black beside the navies' cruisers, the Crescent, the prison barge and D, E and F:

- **The skin slides back** off a neck of guns: the clearest at a glance. Taken (H).
- **An arm swings out** from the flank: like nothing else here, and its two sides differ. Taken (K).
- A gun rack swings down under the belly: reads well, but as a loose second bar below the ship, a crane's load; the arm does the same and shows from every side.
- The fore part rolls over, guns on its underside: open, it is a deck with turrets, the warship seen a million times.
- The nose sinks in and pushes a ring of guns out: too much moves at once, and it ends as a box.
- The bow drops on a hinge like a gun being loaded: bold, but the bow hangs in the way, and it is a hull parting after all.

| | What it is | What opening costs it, how you beat it | Long, wide, high | Triangles |
|---|---|---|---|---|
| H, the sheath (`guns-sheath.js`) | A red blade with a steel point. The skin slides back in one move until it slams against three engines, and its rear edge folds out as three fins; six guns stand round the neck it leaves | The neck has no armour: shoot that. A fin that has thrown its slug is dark: come in by that side | 360, 114, 103 shut; 262 by 205 open | 26,000 |
| K, the long arm (`guns-arm.js`) | A steel hull with a red blade, half its length, along its right flank. It swings out from its heel till it stands abeam, and three great guns rise from its inner face; three fins open on the other side | The flank it lay on is bare, and all its guns are on one side: shoot the bare works, or go by on the left when those fins are dark | 348, 125, 87 shut; 343 by 157 open | 26,000 |

- `npm run round -- docs/mockups/rogue-cruiser/sheet-4.js <out>` draws it; `ONLY=sheath` (`arm`, `all`), `PLAIN=1` as above.
- `node tests/tools/modelcheck.mjs --from docs/mockups/rogue-cruiser/guns.js`: K is clean; H is told that skin and hull cut into each other, for the
  skin is a solid block here and the neck runs through its front. A finished one has a hollow skin.
- `guns-fins.js` has the fin both share: hottest at its root, dark once `spent`.

## H picked, and how it flies

The owner picked H, the sheath (30 December 2026). Design: `docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md`.

- `flight.js`: how it flies, plain maths, seeded; `npm run t -- tests/roguecruiserflight.test.js`.
- `flown.js`: the rough model as the flight has it, each fin its own piece that heats, leans and comes off, and its jets.
- `npm run film -- rogue-cruiser <out> --sound --mb 12`: the clip, its flying and every attack, 60 s (`scripts/film/scenes/rogue-cruiser.mjs`).
- The skin is hollow now, and the neck's rails and rings pass inside its mouth.
