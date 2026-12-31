# The Bloom's digger, step 1 of 3: how it behaves

Spec: `docs/superpowers/specs/2026-12-29-bloom-attack-design.md`, the row "The digger". The sim only: no look, no sound.

1. **Tests first** (`tests/digger.test.js`): the pods, each phase and its time, the roll against the ground covered, safe
   under and thrown out by what is heavy, out for good, the breaks, each first gun alone, never inside a solid, the
   harm of three bells, the same fight from the same seed, the record of a fight in both places.
2. **`src/sim/digger.js`**: its numbers, its phases, what it gives the look (`roll`, `yaw`, `tip`, `sink`, `turned`, `breaks`)
   and its events (`digger`, by `what`). `packs.js` steps it as it steps a bulwark.
3. **Wiring**: `podsFor` (from sector 6, none in a raid), `basepods.js` (which pod of a wave, by a stream of its own, never the
   bulwark's), `podsboth.js`, the role (`ai.js`, `world.js`, `shipplan.js`), a mark for what a blast does.
4. **Measured**: `simtrace` on a navy's attack, the step beside the bulwark's, seeds 1 to 24 with it and without.
5. The spec's "Built" note, a fresh review, and what it finds mended.
