# The great rockets and the arc gun (ground war, row 9)

1. **What each hits by** (`src/sim/greatrockets.js`, `src/sim/arcgun.js`): the pair of rockets on their rails as a line a shot passes near, and the arc's coils from behind. A hull of theirs has one hook (`struckHull`) that `hurt` asks.
2. **Great rockets** (`vehicles.js`: `greatrockets`): the hull turns, the rails rise 4 s, two go up and over, 40 s bare. The second is for whoever flies and has done it 60. Hull points for ordnance (30), the rails' own 60, and what goes up with them.
3. **Arc gun** (`arcgun`): 1.5 s of filling, one stroke that a wall or dome stops, two jumps of 45 at half; at whoever flies within 160 first.
4. **In the armies**: from sectors 7 and 8, one of each heavy kind an army at a time, the heavy ones not in a row. Measured by `warform`.
5. **The models**: rails once for both navies (`shipkit/rails.js`), a mount each; `modelcheck`, `vehicle-kinds`.
6. **The look and sound**: the rocket, its column and steam; an arc drawn as nothing else is. `gpuframe`, `groundwarperf`, the sound lists.
7. Film, spec, changelog, review.
