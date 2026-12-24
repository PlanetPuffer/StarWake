# Lighter battles

The biggest fleet battles cost too much to run. This is what they cost, why, and how to make them lighter with nothing
changed in how anything plays or looks. PR 1 (the step) is built: see [Built: PR 1](#built-pr-1-the-step), whose numbers
stand where they differ from the plan's. PR 2 (the frame) is built too, but for the HUD's part: see
[Built: PR 2](#built-pr-2-the-frame).

**Why now.** `tests/fleetperf.test.js` times "a full fleet battle with everything bought out too" against the prism's
fight, twice at most. In the loaded queue it read 2.00 and 2.11 and failed. The limit is never loosened.

**In short.** One change does most of it: every ship laid out alike in memory. With three smaller ones the battle's step
is 34 to 40% cheaper, with 95 fights the same to the last bit. On the Mac the test runs on it then stands at 1.01 to 1.27
times the prism's, clear of the limit. On GitHub's slower machines it stands at 1.49 to 1.80, where `main` is over the
limit even with nothing else running (§2). It does not by itself cool the computer: in a full battle the sim is about a fifth of what the page's own code
does, and drawing is most of the rest (§3).

## 1. What a step goes on

The battle of the test, 12 seeds of 1,200 steps, on GitHub's machines with nothing else running
(`node tests/tools/stepcost.mjs`). A step has 105 enemies (70 of them the two capitals' parts, 35 free ships), 3 wingmen,
39 bolts, 10 ordnance, 255 rocks, and 2 hulls of 109 solids.

| Function | Own share | Grows with |
|---|---|---|
| `step` (its own loops) | 11% | ships, parts included, times some 25 loops |
| `rebuildObstacleGrid` and the grid's `clear` | 6% (7% with what they call) | every rock, whenever one wreck drifts |
| `shipHit` | 6% | (bolts + free ships) by hulls by their clusters of solids |
| `avoidance` | 6% (17% with what it calls) | free ships by the rocks and hulls near them |
| `eachMet` | 4% (7%) | bolts by ships |
| `hullAvoidance` | 3% (10%) | free ships by points on their path by clusters |
| a bolt's own step (`collideBolts`) | 3% (14%) | bolts |
| `jobThink`, the wing's bought ships | 2% (5%) | wingmen by enemies |
| `solidContact`, `solidOut`, `solidGap` | 5% | ships at a hull by all its solids |
| the grid's `gather` | 2% | ships and bolts by the cells they cross |

No one loop is the culprit, which is why the earlier passes found it "flat". What is wrong is under all of them:

- **The ships come in nine layouts.** `makeShip` gives each the same fields, and then the world adds others (`carrier`,
  `task`, `bomber`, `bought`, `lift`, `mind` …) in whatever order that kind of ship is made. An engine reads `e.alive`
  or `e.flight` quickly while the ships it meets have at most four layouts. Past that it looks each field up, every
  time, and code it had already compiled is thrown away as each new layout turns up. The prism's fight has four ships,
  so it never pays this.
- **Garbage.** A step leaves about 310 KB, some 18 MB a second; the prism's leaves 110. A sixth of it is the grid, and
  much of the rest `Math.hypot`, which makes a list at every call.

Throwing code away, compiling it again and collecting garbage are mostly done on other threads. That fits the test
passing alone and failing in a loaded queue, though it was not proven to be the cause.

## 2. The plan for the step (PR 1), dearest first

All four were tried on `lighter-battles-try`, one on top of another in the order B, D, A, C. The saving is in processor
instructions for the same battle (load hardly moves them; two readings agree within 1.5%), as a share of the step on
`main` (6.4 million); in another order the shares would differ a little.

| | Change | Saves | Files |
|---|---|---|---|
| A | **One layout for every ship**: `makeShip` names every field a ship may be given later, `undefined` till then | **21%** | `world.js` |
| B | **The grid moves only what drifts**: rocks and what stands stay in it; wrecks and held debris are taken out and put back | **9%** | `collision.js`, `world.js` |
| C | **Distance first**: a bolt passes over a ship on one distance; a ship is put into a hull's frame once, not once a solid | **5%** | `broadphase.js`, `world.js` |
| D | **Hull tests in plain numbers**, and a `hypot` of our own that gives the same bits for a tenth of the time | **4%** | `solids.js`, `boss.js`, `capital.js`, `hypot.js` (new), `flight.js`, `pivots.js`, `ai.js` |

Together **39% fewer instructions**. Timed against `main` in turn, the least of 6 rounds:

| Where | The step | Against the prism (limit 2) |
|---|---|---|
| The Mac, load 9 to 13, three readings | 37 to 40% cheaper | 2.04–2.08 → 1.23–1.27 |
| The Mac, load 3, seeds 7 and 1 | 37% cheaper | 1.97 → 1.17, 1.70 → 1.01 |
| GitHub, nothing else running, seeds 7, 1 and 2 | 34 to 36% cheaper | 2.59 → 1.67, 2.28 → 1.49, 2.68 → **1.80** |
| GitHub, the battle with nothing bought, seeds 7 and 3 | 37 and 27% cheaper | 1.95 → 1.25, 1.77 → 1.31 |

The prism's own instructions do not change (within 1%), and its time only by the noise (3% down to 6% up), so no other
limit held against it should tighten: the grid's query, most of that fight, is left as it is.

**If more is wanted, not tried:** after these four the dearest function is `avoidance` (10% itself, 21% with what it calls).
It reads the ship again for every rock near it; reading it once a ship gives the same sums. `ward` measures every ship
against each warder, and `strikeFoe` every enemy for each wingman every step.

**Why nothing changes, and the risk:**

- **A.** A field that reads `undefined` read `undefined` before. Risk: code that lists a ship's fields or asks `in`; a
  search of `src` found none. The build must name every field, the two open branches' too (`mending`), and a test
  must hold it: in a battle, a raid and a squadron sector every enemy has the same fields in the same order.
- **B.** In each cell what stands was already listed before what drifts, so a query finds the same things in the same
  order. A rock dragged or broken still rebuilds it all. Risk: something that moves and is not marked as moving. Test:
  the grid against one built afresh, every step.
- **C.** The quick test is a sphere round the bolt's whole step, a little too big, so it only ever drops ships the full
  test would drop. Risk: the counted test in `fleetperf` no longer counts ships dropped this way; count them apart, or
  a broad phase undone would not show.
- **D.** The same sums in the same order. `hypot` copies how V8 works it out and matched `Math.hypot` on 10 million random
  triples. In a browser with another engine the last bit may differ from what that browser gave before; every browser
  then gives the same.

**Proof so far:** `simtrace.mjs` shows no difference in all 95 of its fights (one seed, 40 s each) and in two seeds of the
bought-out battle, which this branch adds to it. 221 tests in the files nearest the change pass, `fleetperf` and
`capitalperf` among them. The build runs three seeds and the full suite.

**The two open branches** change little here. `battle-repairs` costs the same as `main`. In `war-spectacle` big wrecks no
longer drift in a battle: its step is 9% cheaper, most of what B saves there, and B then pays in the other sectors with
wrecks. With all four on top of `war-spectacle` the step comes to the same 3.9 million instructions. The try merges into
each without a conflict.

## 3. Outside the sim

The running game, 1728 by 1000 at 2x, High, 60 frames a second, on a busy machine: **shares and counts can be trusted, the
milliseconds are only a guide.** The page's main thread took 1.3 to 2.7 ms a frame in an ordinary sector, 2.6 to 2.9 as a
battle opens and 3.5 to 3.9 at its fullest. At its fullest, of the time the thread is busy:

| Part | Share | What it grows with |
|---|---|---|
| Three.js's drawing (its script) | 26% | meshes, seen or not: 980 objects, about 540 of them pieces of ships |
| The browser's own work (graphics calls, page layout) | 35% | draws (65 to 210 a frame, by where you look), the HUD's writes |
| The sim's step | 14% | §1 |
| The HUD and radar | 12% | marks, arrows, blips and roster rows: 54 to 75 writes a frame against 14 in an ordinary sector |
| Placing ships, effects and flames | 11% | ships |

The graphics chip was not measured here. The fleet war's build 2 read 5.7 ms a frame on High with both fleets out against
5.6 before, so a battle does not load it more than other sectors do.

**The plan for the frame (PR 2):**

- **E. Ships out of view cost nothing.** A ship whose whole sphere is out of sight still has each of its pieces placed and
  tested, every frame. Test the ship once and pass over its pieces; and place a piece that never moves on its ship once,
  not every frame (about 420 of 600 did not move). Tried in the running game, switched on and off in turn (load 3 to 6, 72
  ships, 70 of them out of view): 9 to 10% off the main thread in each of three runs by the middle reading, 3 to 11% by
  the least. With the battle in view it saves less. Nothing drawn changes. Risk: something drawn outside its
  ship's sphere (a flame, a beacon, a lance), or a piece whose place is read elsewhere: take the sphere from the ship at its
  longest flame, and compare pictures with `gpuframe --html`. Files: `render/actors.js`, `render/ships.js`.
- **F. The HUD writes only what shows.** The edge arrows write their place to a dozen decimals, so they write every frame;
  the roster writes two styles a row whether they changed or not. Round the arrows to a tenth of a pixel, as the radar's
  blips are, and skip what is the same. Not tried; at most a few per cent. Files: `ui/hud.js`.

## 4. Target

- The bought-out battle at **1.6 times the prism's step or less**, a fifth clear of the limit, where the test runs (timing
  tests stay on the Mac), under load too. The try meets it: 1.27 at worst.
- On GitHub the try does **not** meet it for two seeds of three (1.67 and 1.80). No test times it there. Meeting it there
  too would take the untried step above.
- The limit stays at 2 in PR 1. The owner may tighten it once some loaded runs are in.
- What holds the saving is what load cannot move: the layout test, the grid test and the counts.
- PR 2: the main thread in the full battle 10% lower by `npm run heat -- --scenes fullbattle` on a quiet machine, and no
  difference in the pictures.

## 5. Build

After `war-spectacle` and `battle-repairs` have merged:

1. **PR 1, the step** (full tier): A, B, C and D from the try, each with its test; then `simtrace` at three seeds and the
   full suite.
2. **PR 2, the frame** (full tier): E, then F if `heat` shows it. Needs a quiet machine.

## 6. Left out: they would change behaviour

- **Guns with nothing near them aim every other step.** All the capitals' guns are now 3% of a step, so 1 to 2% at most.
- **Far ships think every other step.** Build 2 of the fleet war tried it and could not measure a gain.
- **The radar drawn 30 times a second.** Cheaper, but its blips would step.

None is worth it.

## 7. Not measured

- The Mac fully quiet (load 3 was the least), and its heat: `npm run heat -- --scenes space,fullbattle` before and after
  each PR.
- The graphics chip in the full battle today, and at the 2K monitor's size.
- Browsers other than Chrome.
- How much of the failure under load is recompiling and how much garbage.

## Built: PR 1, the step

A, C and D, on a `main` with the fleet war's build 6 (#363) in it. Every figure is against that `main`.

| Where | The step | Against the prism (limit 2) |
|---|---|---|
| Instructions, seeds 7 to 9 | 5.85 → 3.82 million, 35% fewer | the prism's within 1% |
| The Mac, load 9 to 12, seeds 7, 1 and 2 | 29 to 31% cheaper | 1.82 → 1.23, 1.60 → 1.07, 1.93 → 1.24 |
| GitHub, seeds 7, 1 and 2 | 24 to 26% cheaper | 2.37 → **1.81**, 2.03 → 1.58, 2.45 → **1.87** |
| GitHub, seeds 3, 4 and 5 | 25 to 28% cheaper | 1.88 → 1.39, 1.68 → 1.25, 1.89 → 1.42 |
| GitHub, nothing bought, seeds 7 and 3 | 23 and 27% cheaper | 2.00 → 1.54, 2.20 → 1.63 |

**The target (1.6) is met on the Mac, where the timing tests run. On GitHub two of six seeds of the bought-out battle miss
it**, and all six are under the limit of 2, which three were not.

What was ruled on the way:

- **B is left out.** With #363 big wrecks no longer drift in a fleet battle, and B saved nothing there (3.88 million
  instructions a step without it, 3.94 with). It would still pay in sectors where wrecks drift, which are far from the limit.
- **One layout, for the ships a sector has many of.** Every field a ship gains late was found by flying all of `simtrace`'s
  fights with a note taken of each: some 85, twice what the try had named. Naming them all undid the gain: **from 128 fields in
  the literal V8 no longer shares its layout**, and the step then took 7% fewer instructions, not 35%. So what only a one-off ship has (a
  sector's boss, its freighter, a station, a courier) is not named, and the layout has 113 fields.
  `tests/shipshape.test.js` holds both: it fails when a ship gains a field the layout lacks, and at 128. It flies six kinds
  of sector, not all. A field added to `makeShip`'s list is a word on one line; `mending` (#372) is there already.
- **The counts mean what they did.** A ship passed over on its distance is still counted, so `fleetperf`'s counted test
  still fails with a broad phase undone.
- **`avoidance` was tried twice and left out**, both exact. Searching the grid by the path's own box, not the ball round
  it, saved nothing. Finding a hull's near solids once a path, not once a point, saved 1 to 4%, too little for its code.
  Nothing left in the step is large: its dearest function is 12%, its own loops.
- **The prism's fight** read up to 7% slower here and 1 to 3% faster on GitHub. `main` against itself read up to 3% slower
  for the copy loaded second, so the tool leans that way on the Mac.

**Proof:** all 95 of `simtrace`'s fights, three seeds each, 40 s, the same to the last bit.

## Built: PR 2, the frame

E, ships out of view passed over (`render/outofsight.js`). As a sector is drawn, each ship is tested once, whole; one
wholly out of sight has none of its pieces placed or looked at. The figures are `node tests/tools/drawcost.mjs`'s, the
fight held still and drawn over and over, before and after in turn, 1728 by 1000 at 2x on High. `away` is the same place
facing the other way.

| Scene | Matrices made from a place, turn and size | Instructions a drawing, all the page's threads | That saving, of a whole frame's |
|---|---|---|---|
| Full battle, facing it | 1,065 → 569 | 11.8 → 11.3 million, 4% fewer | 2% |
| Full battle, away | 1,005 → 464 | 8.0 → 7.2 million, **10%** fewer | 3% |
| Battle, facing it | 766 → 485 | 8.7 → 8.3 million, 4% fewer | 2% |
| Battle, away | 763 → 429 | 6.5 → 6.0 million, 8% fewer | 2% |

**How sure:** the matrices are exact. One build's instructions for a drawing came out within 3% of each other over four
runs at loads from 17 to 250, and the saving came out in each. A whole frame's, the sim's step with it, wandered by up to
17% between runs, so the last column is the drawing's saving over the whole and was not itself seen. The time could not be
read here: other builds had the machine, and in several scenes the lighter build read slower.

On GitHub (one run, load 5, no graphics chip, so a small window) the thread's milliseconds could be read:

| Scene | A drawing | A whole frame |
|---|---|---|
| Full battle, facing it, away | 6%, 7% less | 4%, 3% less |
| Battle, facing it, away | 11%, 8% less | 5%, 7% less |
| An ordinary sector, facing it, away | 2%, 2% less | 5% more, 1% less: noise |

So it saves in fights, and next to nothing in an ordinary sector (401 matrices to 326).

**The target of §4 (the main thread 10% lower in the full battle, by `heat` on a quiet machine) is not measured, and these
figures say it will not be met**: about 10% is what the drawing alone saves at best, and the drawing is 30 to 40% of a frame's instructions.
The trial's 9 to 10% was the thread's time over some seconds at a load of 3 to 6; this found less.

What was ruled on the way:

- **Decided as the drawing starts, undone as it ends** (the scene's `onBeforeRender` and `onAfterRender`), with the very
  camera three draws with. So a sudden turn, or a window made wider while the game is paused, cannot leave a ship out, and a
  ship's `visible` is its owner's at any other time: a wreck is cut from a ship destroyed behind you as before.
- **The sphere is worked out every frame from the pieces as they stand**, flames, beacons and swelling sacs with them, not
  taken once at the longest flame. It holds each piece's own sphere, the one three tests, whichever way the piece is
  turned; so a ship is passed over only where three would leave out every piece of it. A new piece, or one that starts to
  move, is counted with nothing to remember.
- **What three never leaves out keeps its ship in**: a piece with `frustumCulled` off, instances, a light, a piece that
  places itself. **For the ship kit** (`kitflames.js`, `kitship.js`): its flames, and its hull by default, have it off,
  so a kit ship gains nothing until each has a bounding sphere that holds it at its longest and widest.
- **"A piece that never moves is placed once" is built another way.** Remembering where a piece was last, to spare it if it
  has not moved, saved 280 of the 727 placings left and no instructions at all: asking cost as much as placing. What does
  save (1 to 2% of a drawing, in one run) is asking each frame whether a piece stands just where its ship does, as most of a hull's do, and then
  giving it the ship's place. Nothing is remembered, so a piece that starts to move is right in that frame.
- **The Encounters' scene is left alone**: all of it is in view.
- **F, the HUD, is not built.** It was to follow if `heat` showed it, and `heat` needs a quiet machine.

**Proof that nothing drawn changed:** the pictures of all 55 of `gpuframe`'s scenes are the same as `main`'s to the last
bit, and so are 30 more in each of 18 of them with the fight going on and the ship thrown round by up to 137° between
frames (`gpuframe --turns`). `tests/outofsight.test.js` draws the raiders that fly on their own, all eight
bosses, a raid, a city, squadrons (one led by a Shepherd, one by an Ironclad) and a brood at each stage through turning cameras beside what three alone would draw: the same pieces in the same places.

**Next, if more is wanted:** three also places every hidden object, every frame. There are some 200 in a full battle (the
effects' pools, looks kept ready), about 40% of what is still placed facing away.
