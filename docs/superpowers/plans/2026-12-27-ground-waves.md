# Attacks on Cairn in waves, in three sizes (ground war PR 16)

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, sections 3d, 13a and 13b. Test first at each step.

1. **`src/sim/waves.js`**: a list of waves, each of lots, and when the next sets out. Knows no ground. `tests/waves.test.js`.
2. **Two more grounds**: north-east and north-west in `LANDINGS`, a way each in `WAYS`. `tests/baseplan.test.js`, `vehicles.test.js`.
3. **The fight by waves** (`basefight.js`): the first of a wave on a near ground, the others 25 s on by the quietest; the
   breath told, no fliers in it. `FIRST`, `WAVE_GAP`, `REST` and `landingWaves` go from there. Measured by `basefight`.
4. **Sizes** (`baseattack.js` `SIZES`): dropships, waves, breath, fliers, vehicles, force, pay; the card, Radar's words, the
   summary; `--sizes` in `basefight.mjs`; limits for a raid and a siege in `tests/basebandssizes.test.js`.
5. **How often** (`run.js`, `baseattack.js`): anger waits from two sectors on, each sector's draw made one ahead, 2 sectors
   between two; `QUIET` for a fallen tower alone; `base.last`; the line. `basepacekit.js`, `basepace.mjs`.
6. The film, the verify list, the changelog, the spec's Built, `simtrace`'s baseline, one review, the pull request.
