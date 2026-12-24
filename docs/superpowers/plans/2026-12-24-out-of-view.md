# Plan: ships out of view cost nothing to draw (lighter battles spec §3 E, PR 2)

1. `render/outofsight.js`: as a scene is drawn, each ship's whole reach (every piece of it as it stands this frame, its
   flames too) is tested once against the camera's sight. One wholly outside it is passed over: its pieces are neither
   placed nor looked at. The rest have their pieces placed there and then. Outside the drawing nothing is changed, so
   whoever cuts a wreck from a ship or walks its pieces finds them as before.
2. Still pieces: what a piece that never moves can be spared, measured in the running game before it is kept.
3. `render/view.js` wires it to the sector's scene. The Encounters' small scene is left alone.
4. Tests (`tests/outofsight.test.js`): the same pieces drawn, at the same places, as three alone draws, for every kind of
   ship, over turning cameras; a piece that starts to move; what three never leaves out; the counts.
5. `tests/tools/drawcost.mjs`: what drawing a frame costs the page's own code, two builds in turn, with the placings counted.
6. `gpuframe --html` before and after, shots, the perf tests, the spec's Built section, review.
