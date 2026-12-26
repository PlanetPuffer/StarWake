# The fight over Cairn (home-planet design, PR 6)

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md` §4 "On the ground", §6, §9, §12 row 6.

1. **What stands is solid** (`src/sim/basestands.js`): tower, buildings, wall, houses as hulls of plain solids, held to the
   drawn triangles by `tests/basestands.test.js`; in the fight (`tests/basetown.test.js`) ships and shots stop on them, an
   enemy's fire hurts them, a section takes its gun down, a rig mends wall and buildings, raiders fly over the tops and round
   the spire, a dome keeps out EMP, flares and acid. What breaks is redrawn a step a frame.
2. **Who comes**: `roleMix` with the attacker's side, `extraGroup` over those still flying, 8 at once beside the dropships.
3. **The vehicles' work** (`src/sim/vehicles.js`; hulls still `standins.js`'s, sizes from one table): lanes, jobs by squad,
   the wall in the way, a gap when nearer, guns, shells that can be shot down, flak in bursts.
4. **The goal** (`sim.baseFight.tower`, `phase`): won when every dropship and vehicle is gone, lost when the tower falls or
   you do with it under half; `fall` and `breakAt` for what breaks; `battlePay`; the bar, the comms, the summary.
5. **Measure and tune**: `tests/tools/basefight.mjs`, `tests/basebands.test.js`, `baseperf`, `gpuframe`.
