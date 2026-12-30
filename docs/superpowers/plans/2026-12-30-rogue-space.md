# The rogues' space (PR 1 of the rogue sector)

Spec: `docs/superpowers/specs/2026-12-29-rogue-sector-design.md`, sections 2, 3 and 7.

1. **Layout and solids** (done): `src/gen/roguehull.js`, `roguesolids.js`, `roguespace.js`; `tests/roguespace.test.js`.
2. **In the sim** (done): `planSector(seed, ROGUE_SPACE)`, the pieces fixed in the obstacle grid, loose boxes, the tank's blast, Tab+Home; `tests/roguefight.test.js`, `tests/tools/amongwrecks.mjs`.
3. **The drawing** (done): `src/gen/shipkit/litter.js`, from the mockup's `shapes.js` (`capital`, `engines`, `plate`, `girder`, `tank`), reading `HULLS` for skin, frames and decks and `middleOf` for each piece's middle; near and far; `modelcheck` on each.
4. **The view** (done; its sky `src/render/roguesky.js`): `src/render/rogueview.js`, taken by `view.js` in place of `buildSpaceWorld`'s bodies when `sim.plan.litter` is there: one instanced draw a kind near and one far, the paint of the mockup's `scrapMaterial` without its grid of lamps (the gangs' lamps are PR 2), the sky and its world painted once by `createCubeBake`, stars as points, loose things drawn from `sim.asteroids` and gone as they break. Shadows, if any, from a depth picture of its own drawn once: a light that casts would have every ship's program compiled again.
5. **Measured** (done): `gpuframe` on High with a full wave, Low, the load, the pilots' wins.
