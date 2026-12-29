# The Garage at Cairn

Row 18 of the ground war's design (`docs/superpowers/specs/2026-12-26-ground-war-design.md`, §13d and §13e). Not the fighting (row 19).

1. Rules in `src/sim/base.js`: the tenth building on its own lot, the bay, vehicles in a line, places, hurt and wrecks, the save. All behind `GARAGE_SALE`.
2. The building and what stands in it, from one plan of the ground (`src/gen/garageplan.js`); looked at by day and night, whole, hurt and broken.
3. What goes round it: solids, the attackers' ways, the rigs' lanes, plants, crews. Only with a Garage, so every other base is as it was.
4. The base's screen, the debug key, shots of its states in a small window.
5. `tests/garage.test.js`; `simtrace` against the base; `gpuframe`, `baseperf`, `cityperf`; the film; the review.
