# Living capitals PR 1: windows and bays

Spec: `../specs/2026-12-21-living-capitals-design.md` §10, PR 1. Render only; no sim change.

1. `src/render/capitallife.js`: the windows (one mesh of strips, cut in the shader), the bays (one mesh), the lamps
   (one draw of points), the states of §4 and the uniforms they drive.
2. `src/render/capital.js` uses them; `src/render/show.js` shows a ship at rest.
3. `tests/capitallife.test.js`: states, holds, shutters, power, budget, clearances, show only, nothing allocated.
4. Scenarios `capital-rest`, `capital-stations`, `capital-damaged`; before and after sheets; GPU times.
