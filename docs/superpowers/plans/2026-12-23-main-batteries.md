# Plan: main batteries (spec 2026-12-23-main-batteries-design.md)

1. `render/batteries.js`: arcs off the hull, state (yaw, elevation, recoil, dead), uniforms, shader GLSL. Test first.
2. Pose them in the hull's shader (`capital.js`), tagged per vertex; step them in `createCapitals`.
3. `capitalfight.js`: broadside shells and flashes from the bearing batteries' muzzles.
4. Shots (`batteries` scenario), gpuframe before and after, simtrace against main, docs, review.
