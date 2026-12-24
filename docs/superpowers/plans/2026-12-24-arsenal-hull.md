# The Arsenal, PR 1: warship hulls on the ship kit

Spec: `../specs/2026-12-24-arsenal-boss-design.md` §13, PR 1. What the Ghost, the Carrier and the Dreadnought ask of a
hull (their specs) decides its form. In no run: it is seen only on a test page.

- `src/gen/shipkit/kit.js`: `tag` (pieces that carry a number of their own; `load` is one), and a `still` bell, which
  spends none of a hull's 28 moving parts.
- `src/gen/warships/fittings.js`: what the warships share, from the approved mockup: windows, armour, a bank of launch
  doors, a hatch, a twin gun, torn plate; and `createRig`, which says what a piece does as its fitting works.
- `src/gen/warships/arsenal.js`: shape A: its plan (each fitting's place, way and size, and where it burns) and its drawing.
- `src/render/warship.js`: `createWarship(design)`: one draw for the hull, one for its flames. Two ways to move: what is
  aimed is a moving part (kit.js `move`); what opens, slides, glows, is spent or is gone reads one dial a fitting.
  Wounds: each triangle knows the few places near it that can burn, so the shader works only where the ship is hurt.
- `tests/tools/warshipstage.js` (the game with a warship stood in its sector), `warshiplook.mjs` (pictures, a film, how
  light it reads), `gpuframe --stage` (what it costs beside today's Dreadnought).
- Tests first: `tests/warships.test.js` (plan, drawing, dials, bounds), `tests/warshipgpu.test.js` (the shader).
