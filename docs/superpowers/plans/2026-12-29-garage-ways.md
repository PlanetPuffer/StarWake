# The Garage's vehicles drive out: plan

Row 19 of the ground war's list, its first half (spec `2026-12-26-ground-war-design.md`, 13d and 13e): from where they are parked to
their posts before the wall, and home. Their fighting, repairs in battle, balance and the sale are the second half; `GARAGE_SALE` stays shut.

## Done

1. **The building lets them out** (`src/gen/garageplan.js`, `src/render/base/garage.js`, `parts.js`, `build.js`): tall lower doors, a side
   door upstairs to a round landing and a wider ramp, the tower off the landing, the lift and the gate's leaves as pieces of their own that move,
   the gate as wide and high as a heavy one needs, boulders and trees off their roads.
2. **The ways** (`src/sim/garageways.js`): pure functions. `rollOut(level, vehicles, side)` and `rollHome(level, vehicles, out)` give
   `{ runs, over, at(i, t, out), lift(t), gate(t) }`; each run `{ i, id, on, post, leaves, arrives }`. Nothing is searched for each frame.
3. **The tests** (`tests/garageways.test.js`, `garagewayskit.js`): each place at each level against the triangles drawn, six at once, every
   mix of vehicles hurt or whole, the posts, the gate.

## The clock, at level III (seconds from the alarm)

| who | side | last starts | first at its post | last at its post | all home |
|---|---|---|---|---|---|
| six light | west | 11 | 20 | 52 | 82 |
| six light | north-west | 11 | 25 | 56 | 79 |
| six light | north | 11 | 42 | 83 | 113 |
| six light | north-east | 11 | 62 | 94 | 122 |
| six light | east | 11 | 63 | 85 | 107 |
| one heavy, four light | west | 12 | 22 | 54 | 82 |
| one heavy, four light | north-west | 11 | 26 | 64 | 101 |
| one heavy, four light | north | 11 | 47 | 59 | 87 |
| one heavy, four light | north-east | 11 | 67 | 96 | 133 |
| one heavy, four light | east | 11 | 65 | 93 | 120 |
| three heavy | west | 4 | 21 | 38 | 63 |
| three heavy | north-west | 4 | 26 | 50 | 75 |
| three heavy | north | 4 | 46 | 50 | 72 |
| three heavy | north-east | 4 | 66 | 79 | 98 |
| three heavy | east | 4 | 65 | 74 | 99 |

An attack's first dropship comes at 20 s; its first vehicle is out at 46.5 s and within 140 of the wall at 60 to 70 s (five seeds of
the fight of `BASE_STATES.fight`). So to the west, north-west and north the first of yours are there before it, but to the east and
north-east the first come about as it does and the last some 15 to 35 s after. The second half has to settle that (an earlier alarm, a faster road, or posts filled in turn).

## To do

1. Draw it: the parked meshes driven by `at()` (rotation order YXZ: pitch, yaw + pi, -roll; `setWalk(far)`), lamps on, the lift and the gate's
   leaves moved, no mover and no triangle added, the shadow picture redrawn as they leave and park; a debug call for out and home.
2. A test that with the sale shut the pieces, the state and every attack are the same; `simtrace` against the base.
3. Film of 40 to 60 s and one sheet; `modelcheck`, `baseperf`, `cityperf`, `gpuframe`.
4. The spec's Built part, changelog and verify fragments, review, PR.
