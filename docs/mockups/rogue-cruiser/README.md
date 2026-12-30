# The rogues' own cruiser: three rough takes

A design round (30 December 2026). The owner asked whether the rogues have a cruiser, and for "something like a pirate ship, but for
space", not one that looks like a ship of the sea. Nothing here is in the game. All three are the size of the navies' cruisers.

`sheet.jpg` is what the owner is shown. Each is worn dark steel with one red of the rogues' own, hazard yellow in few places, and a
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

Rough: the guns only swing and rise, nothing breaks off, there is no far model, and the triangles are not yet brought down.
