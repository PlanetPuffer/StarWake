# Plan: the ground war's knots and its fire

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md` §3, §3c, §10 and "Built", PR 3b. Base: `ground-war-around`.

1. **The land has no lanes** (`src/gen/battlefield.js`): trenches broken at chance places, pits, scrapes and litter anywhere, posts not in rows. `src/gen/battleways.js` finds a way over it for one vehicle: near where its squad wishes to go, round pits, trenches, wire and steep ground.
2. **Squads** (`src/sim/warsquads.js`): shapes, ways, orders (drive, hold, rush), keeping station, backing off along the way it came, a new way when stuck. `vehicles.js` gets the hooks alone; Cairn to the bit (`simtrace`).
3. **Exchanges** (`src/sim/warexchange.js`): two or three places where they fire, lulls between, one great shell a side at a time.
4. **Shots** (`src/render/warshots.js`): one row a weapon: its round, flash, dust, landing. `warfire.js` goes.
5. **The glow** low and on the ground (`wararound.js`).
6. Measured by `tests/tools/warform.mjs` before and after; pictures; film; frame.
