# Ship looks step 3: the new Wayfarer and Ironclad in the game

Spec: `../specs/2026-12-23-ship-looks-design.md`, build plan step 3. `src/sim` does not change.

1. The kit's three late changes (flat flames thin at their edges, `spotsOn` takes `clear`, `both: 'left'` and `vanes` go).
2. `gen/shipkit/ships.js`: the two hulls, from the mockup's `ships.js`, with where the dress and the kill bars go.
3. A plan records what it was fitted with (`plan.fitted`, the two new designs only), so a view can arm the hull from the plan alone: dock, player, wingmen and rivals alike.
4. `render/kitbuild.js`: plan to geometry (hull, weapons, rounds, shield and modules, Bloom growth, bars), kept by hull and loadout, built in slices so an arrival mid-fight does not hitch.
5. `render/playership.js`: the same handle `buildShipMesh` gives (engines, pivots, glow, heat, drone, cloak, elite tell), plus motion, rounds, the near and far versions and the drawn muzzles. `buildShipMesh` hands these two designs to it.
6. Wrecks read colour from the paint number; flash, bolts, arc and beam start at the drawn gun; the blueprint draws the hull's run and the hardware's run, and pins its labels on the seats.
7. Tests (budgets, sphere, seats, rounds, wreck colours, blueprint), then the running game: pictures, film, `heat` and `gpuframe` before and after, `simtrace`.
