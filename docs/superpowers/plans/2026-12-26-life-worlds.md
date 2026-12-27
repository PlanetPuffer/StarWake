# Life on the planets, build 3b: alien, lava and city

Spec: `docs/superpowers/specs/2026-12-26-planet-life-design.md`. Drawing only, on High only, worked out a little a frame after you land.

1. **`strewn.js`:** what stands in squares round you, out of `palms.js`; palms, cups and banners use it.
2. **`cups.js` (alien):** clumps on the gentle swells; the shader shuts them along the way your ship came.
3. **`lavalake.js` (lava):** fountains, a home each in a lake with room round it, their clots thrown by the shader; the plated beast, its whole way looked along first.
4. **`overcity.js` (city):** closed rounds over the avenues for liners and airships, looked along whole; banners on the middling roofs.
5. Tests walk what is shown (`tests/worldlife.test.js`; what they share with `landlife` is in `tests/lifekit.js`); films, `gpuframe`, perf tests, `planetload`; review; PR.
