# Plan: the forest planet's look (step 15, first half)

Spec: `../specs/2026-12-24-planet-fights-design.md` section 3, "The forest". A debug planet, in no run.

1. **Ground** (`src/gen/terrain.js`): a biome `forest` outside `WILDS`: low hills of grey rock broken into ledges, wide floors, a river on three in four, a low sun.
2. **The wood** (`src/gen/woods.js` where, `src/render/forest/wood.js` how): one draw of one shape in three forms, thinning outward; off targets, roads, homes and
   landmarks; stands of an age, golden groves, dead trunks, glades in flower.
3. **Air**: mist in the valleys (`forest/mist.js`), needles where you brush a crown (`forest/needles.js`).
4. **Who lives there**: rocky's herds and hamlets, birds in the crowns, a saw yard (`planetlife/timber.js`); the elder (`gen/relicsforest.js`).
5. **From orbit** (`src/render/bodies.js`, type 8).
6. **Checks**: `tests/forest.test.js`, `modelcheck`, `gpuframe` and `planetload --forest` beside a rocky world, film.

Left for the second half: its place in a run, its hazard, its walker.
