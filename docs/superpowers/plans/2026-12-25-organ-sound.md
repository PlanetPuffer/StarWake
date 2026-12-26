# The Organ, PR 2: its sound and its guns

Spec: `docs/superpowers/specs/2026-12-25-organ-design.md` (§2 to §5, §7, §8 row 2).

1. `tests/organfight.test.js` first: the front's hit, past the shield, the spot, the chord, the turrets' turns, marks.
2. `src/sim/organfront.js` (a front: its size, its flight, whom it strikes, how to get out of its way), `organfight.js` (the
   rhythm, the shudder, the chord, the turrets' turns), `damage.js` and `world.js` (past the shield), satellites as parts.
3. `wing.js`: a wingman breaks out of a front's way.
4. `src/render/organsound.js`: the fronts and the filling mouths, carried over from `docs/mockups/wave-fort/organ-waves.js`; the
   horns' shudder, the recoil and the jets that catch it; banks that blow out to its sides.
5. `src/audio/organ.js`, `organear.js`; the comms; the arrow at the edge.
6. `fightkit.js`: the ace leaves a blast's path; `fightsectors.mjs`: what sound lands beside what bolts do.
