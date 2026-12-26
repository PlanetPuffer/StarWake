# Cairn, PR 1: the place

From `docs/superpowers/specs/2026-12-25-home-planet-design.md` §12, PR 1. The look is `docs/mockups/home-look/`, turned into
game code.

1. `src/gen/baseplan.js`: land, wall, spots, lots, strip, landing grounds, ways, as data; `tests/baseplan.test.js` first.
2. `createTerrain` takes a plan with a land of its own; every drawn surface the same to the last bit (a digest in the test).
3. `src/render/base/`: the look's shapes, skin, ground, sky, green. The ground, sky and noise are painted on the GPU, not by
   the page's code; the shapes in pieces, each from the part of the state it shows.
4. `src/render/base.js`: `show(state)` redraws the pieces that changed, `rest()` frees the GPU; `tests/baseview.test.js`.
5. The hangar: `view.js` takes the base as its world and still camera, `main.js` keeps one.
6. Shift+B, `npm run shot -- base`, `gpuframe` scenes `base` and `basewall`; frame, heat, load and memory measured.
