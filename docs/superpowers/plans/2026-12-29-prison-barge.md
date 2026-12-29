# Plan: the prison barge, PR 1

Spec: `docs/superpowers/specs/2026-12-29-prison-barge-design.md`.

1. Layout and drawing: `src/gen/warships/bargelayout.js`, `bargeparts.js`, `barge.js`; `modelcheck barge` clean. Done.
2. Lines of fire: `src/sim/bargebeam.js`, tested all round her against her solids and her drawn triangles (`tests/bargeline.test.js`). Done.
3. The fight: `src/sim/bargefight.js` (legs, turning in, leaning, beam, scrap), tested in `tests/bargefight.test.js`. Done.
4. Drawing and sound: `src/render/bargeview.js`, `src/audio/bargeear.js`. Done.
5. The lists every boss is in; debug key Tab+End; map shape. Done.
6. `simtrace` against main, `gpuframe` with her in view, perf tests. Done.
7. Film (`scripts/film/scenes/barge.mjs`) and sheet, review, PR. Done.
