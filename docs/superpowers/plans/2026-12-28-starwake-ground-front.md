# The front line that is won and lost (row 5 of the ground war, first half)

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, sections 3, 3b, 3d, 4, 6, 10. Behind the debug key (`groundWar()`); dealing it into runs, pay and the map are the second half.

1. **Forces** (`src/sim/warforces.js`): how many squads by role and sector, in which waves, of which kinds; a wave clock an army over `waves.js`. The endless squads of `groundwar.js` go; the tests that want an army without end hand it one (`tests/groundwarkit.js` `ENDLESS`).
2. **The end** (`src/sim/warend.js`): what each thing of theirs is worth, who broke it, and won, lost or both spent. After it the losers drive back, nobody on the ground fires or can be shot, and the gate opens over your end.
3. **The walker** sets out with their third wave, or as two places are lost.
4. **The wing**: one mark on the ship (`forWing`), asked by `wing.js` `fair` and `world.js` `enemyFoe`.
5. **Dropships** (`src/sim/wardrops.js`): both sides', behind the foremost place, flown by `dropships.js`.
6. **What is told**: the comms (`src/sim/warwords.js`, one line in 8 s), five marks at the top, the line on the radar, the horn.
7. **Pilots** (`tests/warpilots.js`, `tests/tools/warfight.mjs`) that measure section 10's table; the limits held in `tests/frontbands.test.js`.

## Measured, 28 December (warfight, 40 battles a row, seeds 1 to 40; commit 'your army holds its own')

Won / shot down / middle length won / the army's share of what fell.

| | weak | average | good |
|---|---|---|---|
| attack 3 | 65% / 35% / 5:59 / 37% | 87% / 13% / 4:50 / 25% | 97% / 3% / 3:04 / 10% |
| attack 5 | 35% / 43% / 6:27 / 38% | 77% / 23% / 5:23 / 25% | 100% / 0% / 2:60 / 15% |
| attack 8 | 45% / 15% / 5:59 / 46% | 75% / 5% / 5:11 / 35% | 97% / 3% / 3:35 / 19% |
| attack 12 | 37% / 23% / 6:12 / 52% | 80% / 8% / 5:52 / 36% | 97% / 3% / 4:08 / 20% |
| push 3 | 70% / 30% / 5:55 / 34% | 92% / 8% / 4:24 / 21% | 100% / 0% / 2:40 / 8% |
| push 5 | 40% / 38% / 6:06 / 38% | 72% / 25% / 4:47 / 26% | 97% / 3% / 2:46 / 13% |
| push 8 | 45% / 30% / 5:60 / 44% | 82% / 13% / 5:27 / 30% | 100% / 0% / 3:28 / 15% |
| push 12 | 45% / 30% / 6:36 / 48% | 92% / 3% / 5:44 / 36% | 100% / 0% / 3:54 / 14% |

With slightly harder numbers (`FIRE` yours 1.7, theirs 1.9), 16 a row, average: only fliers 0 to 87%, only vehicles 56 to 87%, the walker first 25 to 62%, **only stands 0 to 6%, never under 300 up 0%** (from that high the hand breaks 1 to 3% of them: look whether it is the hand that misses). Circling and never firing: 0% everywhere. Away, 20 a row: 0 to 5% with the walker, 0 to 30% without.

## Balance, 28 December, second round (16 battles a row, seeds 1 to 16; won / middle length won / the army's share)

The settings in the code: `FIRE` spotted 4, opened 5, yours 1.5, theirs 1.6; `HITS_YOU` 1.2, 0.7, 0.5, 0.45; `OPENED` 22, `MORE` 1; a bombing run for each lot. Rows of only vehicles, only fliers and never under 300 are from the commit before `MORE`, which can only have raised them; good likewise. **Not final:** the average is over 95 in places and battles are short.

| | weak | average | good | only stands | only vehicles | only fliers | over 300 | staying out, no walker |
|---|---|---|---|---|---|---|---|---|
| attack 3 | 87% 3:50 45% | 87% 3:01 38% | 100% | 100% | 68% | 100% | 100% | 0% |
| attack 5 | 81% 4:52 48% | 93% 3:35 43% | 100% | 68% | 93% | 81% | 87% | 6% |
| attack 8 | 87% 4:02 60% | 93% 3:20 54% | 100% | 100% | 93% | 93% | 87% | 6% |
| attack 12 | 75% 4:30 58% | 93% 3:40 55% | 100% | 100% | 100% | 100% | 93% | 6% |
| push 3 | 81% 2:44 46% | 93% 2:26 31% | 100% | 75% | 87% | 100% | 100% | 0% |
| push 5 | 93% 3:29 50% | 100% 2:59 39% | 100% | 68% | 75% | 87% | 87% | 0% |
| push 8 | 87% 3:14 62% | 100% 2:29 53% | 100% | 81% | 87% | 87% | 75% | 12% |
| push 12 | 100% 3:33 64% | 100% 2:45 57% | 100% | 81% | 81% | 87% | 81% | 12% |

Tried after it: spotted 3.5, opened 3.5, `OPENED` 12, with one squad more of theirs in an attack and two in a push: average 93 to 100% and 3:05 to 4:27 long, weak 43 to 93%, but only stands falls to 25 to 68% in a push and 50% at attack 5. So what an open place gives (`OPENED`, `FIRE.opened`, `MORE`) is what the stands hand lives on and stays; what brings the average down and the length up without touching it is `FIRE.spotted`, which that hand never uses.
