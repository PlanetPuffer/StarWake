# When they come (home-planet design, PR 7)

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md` §4 (cause, card, warning, pay, leaving), §5, §6, §8, §12 row 7.

1. **The sim** (`src/sim/baseattack.js`, `src/sim/run.js`): the run holds the base it launched with (`run.base`), what it has
   coming (`run.wrath`, `{ by, at }`), the attack offered at this warp (`run.attack`, the whole card), the one it is flying
   (`run.fight`) and how the last one ended (`run.held`, told once). `atWarp(run, sim)` is the one place a fight is settled and an
   attack offered; `advanceRun` and `endRun` go through it, so skipping, quitting and closing the page all settle alike.
2. **Measured** by `tests/tools/basepace.mjs`: how often, what skipping breaks and costs, by base and kind of run.
3. **On sale**: Power station, Workshop, Radar station, tower armour, shield dome, beam tower, repair rig.
4. **The screens**: the warning and `Defend` on the war map (the build map first, then `Go`), what the Radar station adds, the
   comms' line in the sector after, the run-over screen, how-to-play.
5. **Leaving**: shot down, ended or closed while defending; `leavingLoses`.
