# Backlog pass: the flaky terrain cost tests, and the sides, arena and alien world sections

A cleanup pass, one PR. No spec section; the PR body lists what was fixed and what was left.

## Part 1: the terrain cost tests

**Root cause.** `tests/timekit.js` times two terrains' height samples against each other on the wall clock. The
ruins' true ratio is 1.13 to 1.24 against a bound of 1.3; with the suite's files running in parallel the measured
ratio swings by ±15% (1.43 seen with the cores loaded), so the test fails now and then. The overlays' test uses the
same kit (true 1.00 to 1.12; 1.31 seen under load). Timing more carefully does not save it: a min-of-many estimator
read 0.44 to 3.31 under the same load. The ruins sit near the bound because every height sample tests every ruin
pad, everywhere on the map, though the spec's design is one bounding check past what reshapes the ground.

**Fix.**
- `createTerrain` files its pads by the cells of a grid their reach meets (each cell's in the pads' order, since
  pads compose in order), so a sample tests only its cell's pads. Heights are bit-for-bit what the plain loop gives
  (a test holds it over pads that overlap).
- The cost tests count work instead of timing it (`tests/workkit.js` replaces `timekit.js`): pad tests per sample
  for the ruins, crater tests and meander evaluations per sample for the overlays, each bounded so that, at the
  bound, the cost stays under PR A's 1.3 of the ground by the per-operation costs measured once and written down.
- The capital, fleet and arena step-time tests: checked under load; reported, changed only if they share the
  weakness.

## Part 2: the backlog sections

Fix, each test-first: the summary's standing line says "standing"; a side-choice DOM test; the rogue's graphite
plate lies along the taper; the battle-size tests (corona heat edge, gate, orbit-leg start and the boss's spot);
the crack's breath noise gated on `uCrustPulse`. Leave the rest with a reason in the PR body.
