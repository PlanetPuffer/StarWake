# Lighter battles, PR 1: the step

The design is `docs/superpowers/specs/2026-12-23-lighter-battles-design.md` (§2); its tries are on the branch
`lighter-battles-try`. Tier: full. Nothing a player sees or feels may change, and no limit is touched.

1. Measure again on `main` with #363 in it. Drop B (the grid moving only what drifts) if #363 already saves it: big
   wrecks no longer drift in a fleet battle.
2. **A, one layout for every ship.** `tests/shipshape.test.js` first, seen failing: the ships a sector has many of have
   the same fields in the same order. Find every field given late by flying all of `simtrace`'s fights with a note taken
   of each; name them in `world.js` `makeShip`, battle repairs' `mending` (#372) too, so it needs no change here.
3. **D, hull tests in plain numbers.** `tests/hypot.test.js` (`hypot2`, `hypot3` against `Math.hypot`) and
   `reachesSphere` against `segmentSphereHit` in `tests/collision.test.js`; then `solids.js`, `boss.js`, `capital.js`.
4. **C, distance first.** `eachMet` and `pushOutOfHull`. The counted test in `fleetperf` counts a ship passed over on its
   distance as it did before, so a broad phase undone still fails it.
5. Prove it: `simtrace` against `main`, three seeds of every fight; `stepcost --against`, here and on GitHub; the suite.
6. `avoidance` only if two seeds of three still miss 1.6 times the prism's step.
