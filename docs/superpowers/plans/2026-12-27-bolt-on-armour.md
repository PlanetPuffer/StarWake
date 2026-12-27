# Bolt-on armour: plan

The spec: `docs/superpowers/specs/2026-12-23-capital-tab-design.md`, "PR 8, Bolt-on armour". The look: `docs/mockups/bolt-on-armour/`, way A.

1. **The sim** (`src/sim/boltarmour.js`, `capitalown.js`, `damage.js`, `world.js`, `run.js`): plates on the player, put on at each launch from the
   Bastion's bay, a blow past the shield going to the nearest; what is left carried from sector to sector; `plateOff` and `hit.plate` told.
   Tests: `tests/boltarmour.test.js`, and the run's, the tab's and the state's own.
2. **The share a plate stops**, set by measuring what hits a pilot's hull, and the worth by `fleetwar.mjs --own armour`.
3. **The drawing** (`src/gen/shipkit/axeplates.js`, `boltplates.js`): way A out of the mockup, on all eleven ships, each plate hidden as a spent round is.
   Tests: `tests/boltplates.test.js`; `modelcheck` on `ships.js`.
4. **The view and the sound**: plates shown, shed, sparks, a clang; built while the sector loads.
5. **The tab's row, the film, `gpuframe` (its scene `armour`), `simtrace`, the documents.**
