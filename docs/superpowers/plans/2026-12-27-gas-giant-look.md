# The gas giant's look: plan

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 3, build step 13. Branch `gas-giant-look`. Drawn and flown
over by a debug key; its rules and its place in a run are step 14. `src/sim/world.js` is not touched.

1. **The planet, tests first.** `GAS` in `terrain.js`, outside `BIOMES`, so no run draws it; a test holds every other planet to what it
   was, by one digest taken before the change. Its ground lies far below the cloud's level, so nothing is struck.
2. **The sea of cloud** (`src/render/gasgiant/`): its billows drawn once onto a map as it loads, marched through each frame in a small
   picture kept from frame to frame, laid over the scene by depth so that what is solid goes into it by degrees.
3. **The works** (`gen/gasworks.js` the plan, `gen/shipkit/gasworks.js` the shapes): `modelcheck` clean, with places and solids as plain data
   for step 14.
4. **Life:** storms inside the cloud, vapour, flares, lighters from pad to pad.
5. **Cost and look:** `gpuframe`, `planetload --gas`, `npm run shot -- gasgiant`, the film.
