# Life on the planets, build 3: rocky, desert and ice (alien, lava and city follow as a second PR)

Spec: `docs/superpowers/specs/2026-12-26-planet-life-design.md`. Drawing only, on High only, all of it worked out a little a frame after you land.

1. **`land.js`:** what lives there waits for what lies there. `createHomes(...).around(x, z, far)` finds every home near a place, so that herds, flocks and
   villages know the streams and the villages near them, the same for a seed whichever way you fly. One budget of heights a frame for all of it.
2. **`runs.js`, `falls.js` (rocky):** water routed over the drawn ground's own corners, always to the lowest it has reached; it ends in a river or in a pool
   of its own. A fall is a run with one great drop in it and higher ground behind its spring. One strip each, one draw, spray at the foot.
3. **`landfolk.js`, `landbodies.js` (rocky, ice, desert):** villages on surveyed level ground, never by a target, a stream or a river; smoke, a mill, lamps.
4. **`plume.js`:** a see-through turning column, for dust devils (`devils.js`) and geysers (`geysers.js`), later the lava's fountains.
5. **`sandbeast.js` (desert):** its whole way looked along first, as the whales' is.
6. **`spindrift.js` (rocky), the aurora (`sky.js`, ice).**
7. Tests walk what is shown; films, `gpuframe`, perf tests, `planetload`; review; PR.
