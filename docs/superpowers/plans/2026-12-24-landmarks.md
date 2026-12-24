# Landmarks, first PR: the desert and the ocean

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 4 and step 10. These two planets first: theirs are the
four new landmarks the owner has seen drawn, and both are the emptiest grounds, where a landmark is most of the view.

1. `src/gen/landmarks.js`: a biome has a list of kinds, today's first; the seed draws one from a stream of its own, so a planet that
   keeps today's has it where it was. A kind that fits nowhere gives way to the next. Each kind has its own height and its own
   ground (dry, over the liquid, a shoal).
2. `src/gen/relics.js`: the four new kinds as plain data: which shapes stand where, and their solids, laid along them by hand as
   rods and boxes and filled with spheres. `world.js` already makes any landmark's spheres solid, so it does not change.
3. `src/gen/shipkit/relics.js`: the shapes drawn with the ship kit. `src/render/relics.js`: one mesh for all of a relic, in the kit
   ships' material with the ground's fog; the needles' rock in the ground's.
4. Tests: how often each comes; clear of sites and start; nothing floats; what is drawn is solid and what is solid is drawn, within
   stated distances; a ship and a bolt stop on each.
5. `npm run shot -- landmarks`, `gpuframe` scenes, the time a planet takes to load, all beside `origin/main`.
