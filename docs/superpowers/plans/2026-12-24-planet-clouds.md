# New clouds and signs of war (planet fights, steps 8 and 9)

Spec: `../specs/2026-12-24-planet-fights-design.md`, section 4. Drawing only: the sim is not touched.

1. `src/render/skybake.js`: drawn once on the GPU as a surface loads (and again if the GPU loses it): a sheet of one kind
   of cloud (from the side, from above and below, and smoke puffs), with its light from either hand, and the high thin cloud.
2. `src/render/skyclouds.js`: a surface's clouds, one draw, sorted, wrapped round the camera, drifting on the wind; their
   colours by planet and by a city's palette; how deep in one the camera is. Half as many on Low.
3. The high cloud is read by the sky's own shader (`surface.js`), so it is no layer of its own.
4. In a cloud the haze closes in (never to dark), as a wall of dust does, but far less.
5. `src/render/farwar.js`: smoke, flashes and tracer past the arena's edge, one draw, moved by its shader.
6. Tests: counts by quality, positions, order, colours never darker than the ground needs, everything of the war outside the
   arena, none without a target, the clouds' and the war's streams leave the sim alone, disposal.
7. Look (each planet before and after), `gpuframe` before and after on High and Low, `groundlit`, `jumpframes --ground`, the perf tests.
