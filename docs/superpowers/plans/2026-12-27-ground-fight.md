# Vehicles for any ground (the ground war's PR 1)

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, section 12, the five rows marked 1. Nothing a player sees or feels changes.

1. The proof: six attacks on Cairn in `tests/tools/simtrace.mjs`, a test that they hold what they are there to compare; traced on the base.
2. `vehicles.js` is handed its ground; Cairn's lanes and marks go to `basevehicles.js`.
3. A hull and a mount, in the numbers and in the models; every triangle compared with the base's.
4. `spotted.js`; `foeOf` is handed the guns and the tower.
5. `sim.groundFight`, asked by all but those who need what is the base's own.
6. `simtrace` whole, the `base*` tests, bands and timing tests, a fresh review.
