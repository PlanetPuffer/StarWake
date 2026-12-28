# Plan: the airfield (planet fights, step 7)

Design: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 2. One PR, `planet-airfield`.

1. `src/gen/airfieldplan.js`: its measures, where a strip fits, the ways its fighters leave by, the wait between two.
2. `src/sim/airfield.js`: the reserve, the scramble, the launches, its end; `world.js` hands it the surface's fighters.
3. `src/gen/shipkit/airfield.js` and `src/render/airfieldview.js`: three sides' models, the same falling, its lamps, doors, dust and fire.
4. The lists: field guide, show, sounds, debug key, shot scenario, GPU scenes, film.
5. `surfacefight --airfield none|first|last`: time, damage and ships met, before and after, at sectors 5, 8 and 12.
