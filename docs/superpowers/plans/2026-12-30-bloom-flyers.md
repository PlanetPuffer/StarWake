# The Bloom's three flyers: plan (PR 2 of `2026-12-29-bloom-attack-design.md`)

The striker, the gunner and the shutter, in every sector the Bloom holds, in space and over planets, and one in the Crescent's
packs from sector 5. The owner's size (30 December): 1.2 times a navy's gunboat, some 11.3 long, not the spec's 30 to 37, and no bulkier than that beside one.

1. **Rules, pure** (`src/sim/bloomflyers.js`, handed ai.js's helm as `warden.js` is): each one's mind, its guns, its numbers.
   Creatures of the Bloom that hover (they slide where they mean to and turn slowly), quarry roles (you, your wing, whoever hurts them).
   - Striker: stands off, turns its nose on where you will be, its line along its nose; holds it for the last part; fires. One shot in four at a wingman.
   - Gunner: lamps, then three twin guns in turn with no gap but a breath in each round; each gun has an arc, its belly and left bare.
   - Shutter: between its side and who hurts it; shut, half gets through and half is gathered; full, it opens, throws it back at whoever filled it, and is bare.
2. **World**: a shot that goes off where it passes nearest (`near` on the pool's bolts), the throw, the plates in `hurt`, harm noted, events, one of each at once.
3. **Where**: the Bloom's mix from 5, 5 and 6, `WAVE_CAP` 1, each paid for out of the wave (`WAVE_WEIGHT`); the surface's fliers (their own shares, 0.035 each: no weight applies there); the Crescent's third, paid for out of its wave.
4. **Look**: `src/gen/shipkit/bloomflyers.js` from the approved drawing (06aae1474), in `BLOOM_PAINT`, its hidden backs and specks dropped toward a gunboat's triangles; the line and rings, the blast, the eye; far shapes; `modelcheck`.
5. **Words, sounds, radar, Encounters, shots.**
6. Review, then `simtrace` against the base, the bands (GitHub), `gpuframe`, the perf tests.

Tests first for each: what it does, its warning, its counter, whom it goes for, that each first gun alone and each ship beats it.
