# Story PR 4: "The living hull", chapter 2 (plan)

Spec: `docs/superpowers/specs/2026-12-23-starwake-story-design.md`, Parts 3, 4 and Part 7's row 4; its words are in
`2026-12-23-starwake-story-words.md`. Each step leaves the game whole, with its tests.

| Step | What | Where |
|---|---|---|
| 1 | The hull, its wound in 26 plates that shut, its seams of light, and the repair drone, on the kit | `gen/hullplan.js`, `gen/shipkit/livinghull.js`, `docs/mockups/living-hull` |
| 2 | The sector in the sim: a defend in open space whoever you fly for, rogues, the Reaver last; the wound is its clock; whole, the rogues left run and the gate opens; its drones mend you and yours; losing costs nothing | `sim/wound.js`, hooks in `world.js`, `objectives.js`, `tests/wound.test.js` |
| 3 | Its card, from sector 4, by the rule the first beacon's has; the chapter out (`CHAPTERS_OUT` 2), done as it is won; its words, its map picture; won as often as a defend (`tests/tools/escorts.mjs`) | `sim/storycard.js` (was `beaconcard.js`), `voyage.js`, `ui/*` |
| 4 | Drawn: the plates, the light along the seams, the drones at the wound and round your ship | `render/livinghull.js`, `render/drones.js` |
| 5 | The drones in every wreck field, from the first run: they scatter from you, and after the chapter stay | `render/drones.js`, `view.js`; the run hands the sim `tended`, which nothing in the fight reads |
| 6 | Its lines on the radio, in place of others; Encounters | `sim/voices/*`, `voyagewords.js` |
| 7 | The graft: once a run, a card's twist goes to another card | `storyrelics.js`, `run.js`, `ui/route.js` |

Traps: a view's shapes are built before it is on screen; what the graft moved is part of the run's saved state, or a reload
deals the first cards again; a drone is never in the sim, so that nothing can take it for a target.
