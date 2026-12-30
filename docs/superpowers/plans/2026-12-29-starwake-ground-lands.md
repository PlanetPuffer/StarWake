# Ground battles on lava, ice and rocky ground

The ground part of row 11 of the ground war's design (`docs/superpowers/specs/2026-12-26-ground-war-design.md`). Not the defence.

1. Measure on 200 seeds a kind: each vehicle's way under 18 degrees, each walker's whole road, lava on the strip. Mend the strip where it fails (`src/gen/battlefield.js`), held by `tests/battlefield.test.js` on 100 seeds a kind.
2. The look: torn ground, dust, clods and plates of each kind's own (`src/render/warland.js`), looked at from the ground, 200 and 400 up, both navies.
3. Deal them: `FRONT_GROUNDS`; lone walkers leave the grounds armies come to.
4. Measure: `groundruns` before and after, `warfight --grounds`, `gpuframe`, `simtrace` against the base for the desert and the forest. Where one kind plays harder, mend its ground.
5. A film and a sheet, the guide's words, the changelog, the review.
