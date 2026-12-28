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
