# Ironmaw's hull (PR 3 of the four bosses design)

Drawing and plan only; the old fight keeps working on it.

1. `src/gen/warships/ironmaw.js`: the drawing (from `docs/mockups/ironmaw-look`) and the plan (hit boxes, mounts, rail).
2. It stays a kit ship: `shipkit/bosses.js` draws it, `shipplan.js` takes its plan, parts keep their mounts.
3. Worn metal for a kit boss: `kitbuild.js`, `kitship.js`, `raiderlook.js`, `playership.js` (program precompiled).
4. Drawing built a slice at a time (`raiderSteps`).
5. Tests: looks, plan, fight bands, the killing shot drawn; `modelcheck`, `gpuframe --stage`.
