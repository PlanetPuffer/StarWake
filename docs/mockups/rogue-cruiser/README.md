# The rogues' own cruiser: three design rounds

A design round (30 December 2026). The owner asked whether the rogues have a cruiser, and for "something like a pirate ship, but for
space", not one that looks like a ship of the sea. Nothing here is in the game. All are about the size of the navies' cruisers.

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

Rough, in the first two rounds: the guns only swing and rise, nothing breaks off, there is no far model, and the triangles are not yet brought down.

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

## The third round: G, the blade that parts

`sheet-3.jpg`. The owner asked for D and E in one ship, with nobody expected to fly down the middle of it, and for the fins outside to do something.
Shut, G (`cleaver.js`) is one long knife on its edge, its engines for a hilt. In the chase it parts lengthwise on rams, and each half throws out
its heat fins on its outer flank, four to the right, three to the left and the stump of one.

| Part | What it does | What you do |
|---|---|---|
| The gap | The stolen guns slide out of the inner faces and look dead ahead, at you, as it comes up behind | Get out of its front |
| The fins | The chase's heat fills them, root to tip. A white one snaps out, throws its heat from the four ports in its end, and is dark for some seconds | Slip beside the dark one |
| The same, as brakes | You brake, and it slams them all flat and stops with you: their heat is gone and its engines lie bare and hot | Shoot the engines |
| A fin shot off | It tumbles away hot and hurts whoever it meets. With fewer it overheats sooner, and breaks off | Shoot them where they are hinged |

It comes with the rogues' gang, lit and opening, or lies cold and dark at the edge of a fight until something is hurt.

- Long, wide, high: 408, 77, 70 shut; 408, 265, 151 in the chase; 408, 303, 186 braking (the point is its last 45). 41,000 triangles, 17,000 of them the seven fins.
- `npm run round -- docs/mockups/rogue-cruiser/sheet-3.js <out>` draws the sheet; `--film` its attack as well (`attack.js`, 29 s; the film is not kept
  here), `--stills` three pictures of each of its scenes; `ONLY=ship` (`comes`, `all`), `PLAIN=1` as above.
- The hull is drawn at 7 heats and each fin at 12 (`cleaver 0` to `6`, `fin dark 0` to `11`), the fins riding in it, each with a heat and a stand of its own: state
  `{ act, heat, fins: [{ h, p, gone }] }`, `p` 0 shut, 1 the chase, 2 the brake. `WHOLE` is all of it as one drawing, for the check, the count and the outline.
- Of three outlines (a flat blade; a blade on its edge; two halves with an engine each, one ahead of the other) the blade on its edge was the only one that was
  a knife when shut and two prows with a fan each when open. Fresh eyes first took the engines for its nose: hence the bare steel point.
- Rough: nothing breaks off but a whole fin, there is no far model, and at the edge it is drawn small and near, for a picture's planet stands close.
