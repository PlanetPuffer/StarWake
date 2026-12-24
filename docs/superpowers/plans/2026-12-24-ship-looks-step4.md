# Ship looks step 4: the other six ships, and the old models deleted

Spec: `../specs/2026-12-23-ship-looks-design.md`, build plan step 4 and "What is deleted". `src/sim` does not change.
Stacked on step 3 (`ship-hulls`); what that built is reused as it stands.

1. `gen/shipkit/motion.js`, `render/actors.js`: a ship's own motion (`act`), by ship, from what the sim says it is doing.
2. One ship a commit, from the mockup's `ships.js` into `gen/shipkit/ships.js`: Interceptor (the blade), Gunship, Tender,
   Nightjar, Mattock, Shepherd. Each adds its dress band and where its kill bars go, joins `KIT_DESIGNS`, and is held by
   `tests/kitgame.test.js`: budgets with its heaviest weapons, its sphere, seats, labels, where its shots are seen.
3. The old drawing of these ships goes: what `buildShipMesh`, the blueprint and the dock's labels kept for them. The gun
   and secondary parts in `gen/hardware.js`: only if the sim's wreck cells can do without them (`simtrace`).
4. `render/kitflames.js`: the flames' true sphere, so that `outofsight.js` can pass over a kit ship whole.
5. Then the running game: pictures and film, `jumpframes`, `gpuframe`, `simtrace`, the suite.
