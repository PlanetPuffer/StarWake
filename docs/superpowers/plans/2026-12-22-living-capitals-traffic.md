# Living capitals PR 4: traffic, crews and machinery (without the doors)

Spec: `../specs/2026-12-21-living-capitals-design.md` §2 rows 5 to 7, §3, §4, §5.1, §7, §10 item 4. Drawing only: no `src/sim/` change.

1. `src/render/capitaltraffic.js`: each design's items (tugs, shuttles, trams, cranes, barges, hull crews), pure route poses
   (`pose`), presence by state (clear off, half on watch, none dying), keeping clear of you, uniforms, GLSL.
2. No new draw: craft geometry merged into the bays' mesh, their lights in the lamps' draw, both posed by the GPU from
   `uCraftAt/Ahead/Up`. A ship carrying its parts gets none (§5.1).
3. Wire in `capitallife.js` and `capital.js`. `tests/capitaltraffic.test.js` (red first): routes clear of solids, states,
   clearances, budget, show only, nothing allocated.
4. Shots (`capital-traffic`), gpuframe and heat before and after, docs, changelog fragment (minor).
