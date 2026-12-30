# The prison barge, part 3: riot line, broadside, fire drums

Spec: `docs/superpowers/specs/2026-12-29-prison-barge-design.md`, sections 4 to 6; order in section 9.

1. `src/sim/bargeturns.js`: whose turn it is among what holds you or closes a way. `bargefight.js` asks it for the beam and the corkscrew too.
2. `bargeriot.js`: hatch, ride out, the wall, plates, breaking up. `ai.js` flies one by `lineControls`; the world's `hurt` asks `plateTakes`. `bargebroadside.js`: the windows of `bargelayout.js` light and fire in one order, two sheets. `bargefuel.js`: the drums, as mines of the world's.
3. Drawn: `bargewave.js` (plates, drums, fires: three draw calls at most), the lit windows in the barge's own soft lines, the hatch as a fitting of her model.
4. Her hull trimmed so that a full kit still takes 30 to 60 s.
5. Sounds, comms, squadmates' warnings. Tests: `tests/barge{riot,broadside,fuel,whom,heard,end}.test.js`.
6. `simtrace`, `gpuframe` (scenes `bargeline`, `bargefires`), `bossframes`; the film (`barge-line`); the review.
