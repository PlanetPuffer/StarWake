# Capital raid PR 5: the look

Spec: `../specs/2026-12-21-capital-raid-design.md` (§2, §5, §8, §9). View only: nothing in `src/sim` or `src/gen`.
Written after the build's first pass, to record its steps.

1. Before pictures: a `raid-look` shot scenario (a section fallen, one opened, one as it arrived) and `raid-finisher`.
2. `render/shield.js`: the sleeve, its ripple and fall; wired in `render/capital.js`, compiled with the swatches.
3. A fallen section dark: `capitallife.js` power, `capital.js` paint, `turrets.js` guns.
4. `finisher.js`: arcs, lane near fade, forge fires. `capitalfight.js`: the wreck.
5. Tests in `tests/capitalraidlook.test.js`; after pictures; `gpuframe` before and after; draw calls.
