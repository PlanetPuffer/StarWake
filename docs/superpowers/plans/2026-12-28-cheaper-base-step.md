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
