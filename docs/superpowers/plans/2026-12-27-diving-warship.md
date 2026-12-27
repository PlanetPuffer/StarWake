# The diving warship (planets step 11)

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, "The diving warship". Three stages, each pushed whole.

1. **Sim.** `src/gen/diverplan.js` (its shape as numbers), `src/gen/diverloop.js` (which ocean has one, and its loop), `src/sim/diverfight.js`
   (round, waking, parts, pay, end), `src/sim/diverattacks.js` (what it does to you). `src/sim/miniturns.js` is taken out of
   `walkerattacks.js`: rest, warning, whose, done, for walkers and warship alike. `world.js` makes, steps and pays it. Targeting's `under`.
   Comms lines, field guide page, debug key. Tests: `tests/diverloop.test.js`, `tests/diverfight.test.js`.
2. **Balance.** `tests/diverkit.js` (the walkers' hands at this shape), `tests/diverbalance.test.js`, `tests/diverships.test.js`, `tests/tools/diverfight.mjs`.
3. **Look and sound.** Kit model, view, water, `src/audio/diver.js`; frame cost; film and pictures; PR.
