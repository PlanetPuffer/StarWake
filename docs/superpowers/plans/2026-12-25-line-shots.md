# Line shots and arrangements (four bosses' design, PR 1 of §12)

Nothing fires them yet: the Ovarch's fight (PR 6), then the Maelstrom's and the Prism's, do.

1. `src/sim/lineshot.js`: a pool of shots (follow, hold, burn), stepped by the world; tests first (`tests/lineshot.test.js`).
2. `src/sim/volleys.js`: the Ovarch's glob shapes as data, the draw and where each shot goes (`tests/volleys.test.js`).
3. `src/sim/world.js`: `sim.lines` and what a line meets and hurts, a few lines.
4. `src/render/lines.js`: the lines drawn, with the other aim lines and held beams.
