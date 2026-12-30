# The rogues at work in their space (PR 2 of the rogue sector)

Spec: `docs/superpowers/specs/2026-12-29-rogue-sector-design.md`, sections 4 and 5.

1. **Where they work**, as data: `src/gen/roguework.js`, planned beside a finished layout from a stream of its own (`litter.work`): the cuts and where each cutter hangs, the crane and the hauler under it with its way out, the carriers' ways, the ring's way. `tests/roguework.test.js`.
2. **At work and stirred**: `src/sim/roguegangs.js`. A gang at peace is in no list of ships, as a city's traffic is, so nothing aims at it; the shots that meet it are asked of it in the same four places. Stirred, its ships join the enemies as plain rogues. `tests/roguegangs.test.js`.
3. **Who comes**: the waves of this space alone: the rogues' own, from behind the great pieces.
4. **Drawn**: crane, hook and lines in the litter's own draws, the beams, sparks and lamps in one, the lamps' light one small volume read once.
5. **Words and sounds**: the comms; the cutters' beams and the winch, near by only.
6. **The difficulty**: `tests/tools/clears.mjs --kinds open --sky rogue`, then `gpuframe`, the perf tests.
