# The front line that is won and lost (row 5 of the ground war, first half)

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, sections 3, 3b, 3d, 4, 6, 10. Behind the debug key (`groundWar()`); dealing it into runs, pay and the map are the second half.

1. **Forces** (`src/sim/warforces.js`): how many squads by role and sector, in which waves, of which kinds; a wave clock an army over `waves.js`. The endless squads of `groundwar.js` go; the tests that want an army without end hand it one (`tests/groundwarkit.js` `ENDLESS`).
2. **The end** (`src/sim/warend.js`): what each thing of theirs is worth, who broke it, and won, lost or both spent. After it the losers drive back, nobody on the ground fires or can be shot, and the gate opens over your end.
3. **The walker** sets out with their third wave, or as two places are lost.
4. **The wing**: one mark on the ship (`forWing`), asked by `wing.js` `fair` and `world.js` `enemyFoe`.
5. **Dropships** (`src/sim/wardrops.js`): both sides', behind the foremost place, flown by `dropships.js`.
6. **What is told**: the comms (`src/sim/warwords.js`, one line in 8 s), five marks at the top, the line on the radar, the horn.
7. **Pilots** (`tests/warpilots.js`, `tests/tools/warfight.mjs`) that measure section 10's table; the limits held in `tests/frontbands.test.js`.
