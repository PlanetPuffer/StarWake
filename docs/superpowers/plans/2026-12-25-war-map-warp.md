# The war map, PR 2: the warp screen

Spec: `docs/superpowers/specs/2026-12-25-war-map-design.md`. Nothing of the sim.

1. Baseline: `shoot.mjs measure` and `jumpframes.mjs` on main.
2. `mapsymbols.js` from the mockup; test over the cards the game deals (`tests/warmapkit.js`): each named, each with its shapes.
3. `mapplaces.js`: `spotsFor` with a cap on its tries; `dotsOf` (a covered dot steps aside) and `legsOf` (a leg bows out from
   under a choice). Tests: nothing overlaps, all on the map, own ground, three dots always, same warp same map, under 15 ms.
4. `frontmapmodel.js`: zones by ground, the accessible name from the symbol's words, `sightings` by sector number; the old
   placing and its tests go.
5. `warmap.js` draws choices, way, rivals; `route.js` lays real buttons over them; `main.js` keeps the way. `frontmap.js`, the
   icons and their CSS go.
6. The page's rules (§5), shots for four kinds of pilot, two sizes, 3 to 5 choices; `jumpframes.mjs` after.
