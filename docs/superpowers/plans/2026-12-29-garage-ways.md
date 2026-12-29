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

| who | side | last starts | first at its post | second | last | all home |
|---|---|---|---|---|---|---|
| six light | west | 12 | 20 | 27 | 50 | 79 |
| six light | north-west | 11 | 31 | 34 | 43 | 71 |
| six light | north | 11 | 37 | 38 | 64 | 78 |
| six light | north-east | 11 | 45 | 52 | 78 | 112 |
| six light | east | 11 | 52 | 52 | 69 | 98 |
| one heavy, four light | west | 12 | 22 | 32 | 51 | 79 |
| one heavy, four light | north-west | 11 | 33 | 39 | 50 | 77 |
| one heavy, four light | north | 11 | 42 | 42 | 73 | 97 |
| one heavy, four light | north-east | 11 | 50 | 55 | 80 | 108 |
| one heavy, four light | east | 11 | 55 | 57 | 73 | 100 |
| three heavy | west | 4 | 21 | 31 | 36 | 61 |
| three heavy | north-west | 4 | 32 | 38 | 45 | 70 |
| three heavy | north | 4 | 41 | 41 | 42 | 66 |
| three heavy | north-east | 4 | 49 | 54 | 56 | 81 |
| three heavy | east | 4 | 53 | 56 | 62 | 86 |
| two heavy, two light | west | 5 | 21 | 31 | 40 | 68 |
| two heavy, two light | north-west | 5 | 32 | 38 | 44 | 69 |
| two heavy, two light | north | 5 | 41 | 41 | 45 | 69 |
| two heavy, two light | north-east | 5 | 49 | 54 | 71 | 90 |
| two heavy, two light | east | 5 | 53 | 56 | 63 | 91 |

The open road is driven at 28 (it was 18), slower in its bends (`DRIVE.bends`); the yard, the ramp and the bays are as slow as they were. The first out takes the post nearest where the
enemy drives. An attack's first vehicle is within 140 of the wall 60 to 70 s after the alarm (five seeds of the fight of `BASE_STATES.fight`): on every side two stand at their posts by
then (57 s at the latest, on the east). **Still short: the last of them.** To the north-east it comes at 78 to 80 s, some 10 to 20 s after the enemy's first vehicle; to the east at 69 to
73 and to the north at 64 to 73, up to 13 after it. West and north-west all are there by 51.

## Done in the second step

1. **Drawn** (`src/render/base/driving.js`): the parked meshes themselves drive, on their own treads and fans, lean as they start, stop and bend, raise a little dust, throw their shadow;
   their lamps and guns wake; the lift and the gate's leaves move; five sounds (`src/audio/town.js`). `starwake.garageOut(side)` and `starwake.garageHome(hulls)` send them.
2. **Tests**: `tests/garagedriving.test.js` (what is drawn goes where the ways say, through a redraw too), `tests/garagedesigns.test.js` (every vehicle of both navies over its whole way
   against all that is drawn, trees and boulders among it: it found one tree where a heavy one turns).
3. **Posts** stand unevenly deep and turn a little toward where the enemy lands.
4. **Film** `garage-out`, 58 s.

## Left to the second half of row 19

The state shown during and after the fight must hold the vehicles as the fight has left them (`hull`, `broken`, `ready`): what is drawn anew is drawn from it. A vehicle broken in the fight is only
laid down by `rollHome`; one that falls before that needs a call of its own, and a wreck
in the middle of the road is driven through (at its post it is in nobody's way): the ways are laid at the alarm and know of none. The drive home waits while the Garage is broken.

Who calls `rollOut` and `rollHome` in an attack, and in steps (the ways take 40 to 120 ms to lay, too long for one frame); their fighting; the crew before the doors and by the
lift, who do not step aside at peace (in a fight they are under cover); what the gate's solid does while it stands open (shots stop in it as if it were shut).
