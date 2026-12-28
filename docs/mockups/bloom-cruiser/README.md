# The Bloom's cruiser: the Crescent

The owner, 26 December 2026: "Let's do C for cruiser but revise it so it comes out the back after conversion." C was one of three
shapes (`round-1.jpg`); the Trawler before them (`../cruisers/trawler-a.jpg`) was "a bit weird". This is C finished, with that change.
**In the game since:** `src/gen/warships/crescent.js` (the model) and `crescentkit.js` (its paints and what it is built of), `src/sim/crescent.js`, `src/render/crescentview.js`. The cruisers' design (`docs/superpowers/specs/2026-12-24-cruisers-design.md`) says when it
comes and what it is worth; what is below replaces its words on the Trawler's looks and on how a wreck leaves.

- `bloom-cruiser.jpg`, `bloom-cruiser.mp4` (44 s): the sheet and the film. Drawn again by
  `npm run round -- docs/mockups/bloom-cruiser/bloom-cruiser.js <out> --film` (`--stills` first).
- `haul.js`: the wrecks, lines and raiders of the pictures. `bloom-cruiser.js`: the pictures and scenes.

## What you see

1. **A line** goes out from one of four winches up the inner curve to a wreck, and a cage of light closes round it. Up to four at once.
2. **It is drawn in** along the line. The others wait on taut lines in the curve.
3. **The cradle** at the bow opens in two halves, takes one wreck, and shuts.
4. **It goes aft**, right through the ship. The passage has four bays. As the wreck comes to each, a pair of lids on either flank and
   the scales on the hull's shoulders lift over red light, and drop again behind it. With the lids up you see the wreck go by. It is
   grown over in the third bay.
5. **The gate** between the four engines, four petals, opens, and a raider flies out awake.

## For the builder

**Drawing it.** `createWarship(CRESCENT)` draws it: one mesh, one material and its
flames. The Vigil and the Bombard are drawn by `render/cruiser.js`, which cannot open one bay at a time or break a ship along anything
but its length; so stand this one by `render/warship.js` in the cruisers' list. The kit's plain version for far off exists (`createKit({ fine:
false })`), but `render/warship.js` never asks for it: worth adding only if `gpuframe` says so.

| | |
|---|---|
| Size | 365 long, 155 wide, 342 tall; `UNIT` 21; forward -z, up +y, places below in the world's units |
| Triangles | 23,400 (19,600 before its defences; the Vigil 19,400) |
| How light it reads | half of it over 39 on a rose sky, 38 blue, 34 dark: passes |

| Moving part | Place | What moves it |
|---|---|---|
| `winch-1` to `-4`, top to bottom | (0, 113, -26), (0, 69, 14), (0, -70, 15), (0, -112, -21) | `heat`: its lamp. The line leaves at `MOUTHS` |
| `spit-1` over the stern, `spit-2` under it | (0, 43, 142), (0, -43, 142) | `heat`, `yaw`, `pitch`, `kick`: it turns on whom it is on |
| `spit-3` to `-6`, on the flanks of the horns between their winches: right and left of the upper, then of the lower | (38, 106, 14), (34, -106, 14) and their mirrors | the same |
| `thorns-1` the upper horn's, `thorns-2` the lower's: nine each on the inner edge, leaving it at `THORNS` | | `heat` lights them root to tip; `open` 0 they are thrown, to 1 as they grow again |
| `cradle` | (0, 0, -42) | `open` 0 to 1. A wreck is held at `HELD`, (0, 0, -40) |
| `passage-1` to `-4`, bow to stern | z 28, 65, 102, 140 | `open`: lids and scales |
| `gate` | hinges at z 169 | `open`. Petals reach 32 out from its rim |
| `break-1`, `break-2` | the root of each horn | set by `breakUp()` |

- **`passing(z)`** gives how far the bays and the gate stand open for a wreck whose middle is at `z` (the kit's units: divide by `UNIT`).
- **A raider is clear** of the petals at z 231 (`CLEAR_Z`); its nose comes through the gate from about z 160.
- **The passage** is an oval 42 wide and 39 high. A dropship, the biggest raider hull at 38 long, is 21 by 10 and fits with room.
- **What is left when a part goes**: a burst ring and a stump of line at a winch, a burst socket at a spitter, a burnt rim round an open
  hole at the gate. The cradle and the passage cannot be lost.
- **It breaks in three**: each horn whole, and the hull. The horns and their stumps are hollow, with decks inside, so each break is a clean
  end and nothing more is drawn. `DRIFT` is how the pieces go. `pieceOf` says which piece a point is on.

## The rules for its fight

Marks as in the design: *(Proposal)* for the owner to like or not. The numbers of its §2 and §3 stand unless said here.

- **What it hauls**: a wreck within 700, one a winch, 12 s from first hold to the cradle. One at a time goes through, in 4 s: 1 for the cradle
  to shut, 3 for the passage. The rest wait on their lines. At most two of its raiders alive at once, four in all *(settled in the build: six was too much for an incursion's last wave)*.
- **A wreck shut inside is safe from you. Those waiting on lines are not**: shoot one and it is gone for good. *(Proposal)*
- **A winch off** (190 each): its line drops and the wreck on it drifts free, never to be hauled again by another winch. Fewer winches, fewer
  lines. **All four off and it breaks up**, whatever is inside with it.
- **A spitter off** (45 each, six of them): its fire stops. They are small guns: they fire at whoever is near or hurting the ship, you first. Two or three bear
  on you wherever you are; the two on one flank shot off open that side.
- **Its thorns** (`src/sim/crescentthorns.js`): a horn lights from root to tip, holds a moment, and throws nine in a flat row at you, or at a squadmate now and
  then. Out of the row's plane they miss. A horn with both its winches off throws nothing.
- **The gate** *(Proposal)*: 120, hit only while its petals are open, some 3 s each time. It never has to be broken.
  - Shoot the raider **in** the gate: it has half its hull until it is clear of the petals.
  - Break the gate and the raider in it dies. From then on the stern stands open: a shot up the passage reaches whatever is inside, and a wreck in
    there is no longer safe.
- **You are told by looking**: lids lift one after another toward the stern for 3 s before the gate opens. No words but the design's one
  line in the comms when it comes.
- **Where it looks and flies** *(Proposal)*: not bow on, as the design has it, for then its stern is never seen. It goes slowly round the middle of the
  sector, 700 out, **side on to you**, turning 3 degrees a second. Bow, bays and gate are then all in sight, and its stern is a few seconds'
  flight away: time enough to meet the raider if you leave as the lids start to lift.
- **No one way to win**: winches from the front, wrecks on their lines, or raiders at the gate. Each works alone.
- **How it goes down** (§5): three small blasts along it for 3 s, then a large one at the root of each horn, and it comes apart.

## The size of what it wakes

**A dropship cannot die in a Bloom wave.** It comes only with an attack on a base and with a landing force on a planet
(`src/sim/baseattack.js`, `src/sim/landingforce.js`), never in a sector's waves in space. The biggest hull there is the rogues' reaver, 14 long; most are gunboats, 10 long. The pictures show those, at their true
sizes, so what is seen in them is what the game will show: from 300 off a wreck is a cage of light on a line, not a ship you could name.
