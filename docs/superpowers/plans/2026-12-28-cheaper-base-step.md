# A cheaper step of the attack on your base

Goal: the simulated attack on Cairn costs less a step, its behaviour the same to the last bit, so that the suite's long samples of it
(`tests/basebandsships.test.js`: 780 fights) cost less without fewer fights. Aim: a third off.

Measured by `node --cpu-prof` over `flyBaseFight`, hands `away`, sectors 8 and 12 (`allOf('flak')`, and `BASES.full` in a siege), as shares of the whole on main,
and by instructions retired, which a busy machine does not move.

| Where it went | Flak on every spot | Everything, a siege | What was done |
|---|---|---|---|
| A flak gun lays its shell over the wall (`riseOver`): 60 points, each against all twelve sides | 12% | none | only the sides whose box the shell's way comes near |
| A base ship looks for its foe (`far`): what may be a target is asked of all 32 | 9% | 3% | how far off first, and only of one nearer than its foe |
| The rocks near something, of which there are none over the base: a beam's box is a thousand cells | 2% | 6% | an empty grid says so at once |
| The ground and its ways laid for every fight | 4% | 3% | laid once |
| The town's 19 hulls against every shot and flier | 6% | 7% | passed over by whatever stays over their `roof` |
| `ROLE_STATS[role].field` of ships of every role: 51 layouts, code thrown away and compiled again 6,100 times in four fights | 6% | 1% | one layout |

Left: the forecast of a way out over the ground (`mustEscape`), 11% and 15%, the largest one thing there is. Ending it early where a ship can no longer
come down to the ground was tried: 2% and 4%, for a height of everything kept in three files; not kept. The rest is spread thin.
Making the fight, the scripted pilot and the test's own books are 3% together.

What came of it, on GitHub, whole fights here and there in turn in one process (`stepcost.mjs --whole`, new; two jobs cannot be compared, as its machines differ by half and more):
flak on every spot 11.23 to 8.67 s a fight, everything built 10.85 to 8.37, in a siege 14.68 to 11.44: 22 to 23% off each. In instructions here 33% and 27%.
The third aimed at is not reached in time, and nothing left gives 5% by itself.

Held by `tests/tools/simtrace.mjs`, with six new scenarios: whole attacks of 500 s in all three sizes, on everything built (all twelve kinds of gun) and on flak alone; the first with the trade port.

## The second pass: four outposts at IV, awake

`tests/baseperf.test.js` holds the dearest of eight such attacks to 2 times the prism's fight; it read 1.95 to 2.06. What the outposts add to a step: their sixteen guns,
which already do no flying (`anchored`), and up to four of their ships, which do, each with its forecast of a way out over the ground: 6 to 8 forecasts a step for 3, of 28 flight steps each.
Nothing of #653 or #658 added to it (43c68336a reads 2.12 to 2.15). By share of the step, awake:

| Where it went | Share | What was done |
|---|---|---|
| A wing ship's flight numbers (`scaledParams`), assigned key by key onto `{}`: V8 makes a dictionary of so many, and a flight step reads some twenty of them | 5 to 8% | spread, so they are none |
| A shot's foes looked for among all the enemies, two in three of them the base's own guns, asked one by one whether it can hurt them | 1 to 3% | each side's foes listed and chunked by themselves, the marks gone |
| The forecast of a way out (`escapeLow`) flown to its end from however high | 5% | it ends as soon as the ship is higher over the highest thing there is than it can come down in the time left |

The third is what the first pass left: then 2 to 4%, now more, as the outposts' ships and those who come for them fly high over the hills. Its height is `highest`, of the land (`gen/baseplan.js`,
from the same numbers the land is made of) and of what stands on it (`createTops`, told anew whenever something falls).
Tried and dropped, no gain: three.js's turning and angles written out in the flight step (what is left there is sines and arctangents), and `sim` itself, a dictionary of 224 keys, made fast.

What came of it, the test's own ratios in turn on one machine, the dearest of the eight: 1.92, 2.03, 2.05 before, 1.77, 1.76, 1.79 after.

## The third pass: what V8 makes of it

The four kinds of whole fight the longest files fly (`stepcost.mjs --whole`, which now flies them all, and profiles them too). Most of what was left was no work of the game's: it was the engine's, looking
fields up the slow way and compiling the same function again, which a profile shows only as time in whoever asked.

| A whole fight on GitHub, everything built | Before | After | |
|---|---|---|---|
| Assault, on the ground | 7.08 s | 4.78 s | -32% |
| Siege, on the ground | 9.42 s | 6.93 s | -27% |
| Above and below, flown on the ground | 4.39 s | 2.93 s | -33% |
| Above and below, flown above only | 1.30 s | 1.20 s | -8% |
| Above and below, a siege, going between | 6.21 s | 4.36 s | -30% |
| In space, a satellite at IV | 2.46 s | 1.80 s | -27% |

| Where it went | Instructions off a siege, and a fight in space | What was done |
|---|---|---|
| Functions compiled, thrown out at once and compiled again, up to 2,700 times a fight (`far`, `nearestFoe`, `drivable`; in space the enemies' guns). An object made as a module loads, all of whole numbers, is left on an outdated layout for good once another whose fields' names begin the same holds a fraction, and nothing compiled to read it lasts | 12%, 6% | what the step reads of such objects is a constant of its own, or an object of its own shape; `stepcost.mjs --loops` finds them, `tests/steploops.test.js` holds it |
| The ships of the attack on 19 layouts: what stands, lands, raids or belongs to the base got its fields late, and `tests/shipshape.test.js`, which holds the rest of the game to one, had no such fight; and `ROLE_STATS[e.role]` was looked up by name in eight rounds of all the ships a step | 16%, 13% | named in `makeShip` past its literal's 127, one by one, which V8 keeps shared; the test flies the attacks, and a ground battle, and asks V8 itself. The ship has its role's numbers (`stats`) |
| The way ahead looked at every 8 units, and the forecast of a way out | 3%, 1% | asked first how high anything is in the box it lies in, by squares (`basestands.js highestIn`); only what that does not settle is looked at |
| In space: a beam looks for rocks in a cube round its whole length, a thousand cells, each step | none, 5% | the box the line lies in, where only the point it stops at is asked for (`collision.js queryLine`) |

Not to try: the grid kept to the cells anything lies in, for every query (its hash gives 40% of near cells another's key, so what it finds would come in another order, and a sum of pushes with another last bit);
`sim` made fast by hand (4% at the most, and it is a new layout for every sim); a larger young heap (nothing). Left: the forecasts and the way ahead, some 20% of a fight on the ground, whose answers change every step.
