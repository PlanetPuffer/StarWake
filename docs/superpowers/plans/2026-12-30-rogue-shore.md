# The Breaking Shore, first half: the place

Spec: `docs/superpowers/specs/2026-12-29-rogue-sector-design.md`, section 6. Its fights come after this.

1. **Its layout** (`src/gen/shore.js`), pure data from `createRng(seed).fork('shore')`: the bay's line, the row of hulls (the open one
   among them, lying along the beach), wrecks inland, huts, chimneys, winches, cranes, slipways, heaps, boats; three yards and where
   waves come from. A layout with a fault is thrown away, as the space's are. Tests first, over 200 seeds.
2. **Its ground** (`src/gen/terrain.js`): biome `shore`, none of `BIOMES`, like the gas giant: no planet is dealt it. Its land is the plan's own `land`.
3. **Its solids** (`src/gen/roguesolids.js`): the whole, the ribbed and the open hull laid as the space's rings are, off the hulls they are drawn from.
4. **In the sim** (`src/sim/world.js`): the hulls are `sim.greatPieces`; no props, landmark, hazard or mini-boss; the usual sites
   stand on ground read with the hulls and huts on it, so none stands under one.
5. **The way down**: the rogues' space gets the world its sky shows as a body, when its sector goes down to a planet.
6. **Drawn** (`src/render/shore/`): one ground, one sea, one sky painted once, the space's paint in the shore's light, the sun's
   shadows a depth picture drawn once. Nothing is streamed or swapped by distance.
7. Look beside the approved sheet, measure (`gpuframe`, `planetload`, `simtrace`), review, hand over.
