# Story PR 3: "The long road", chapter 1 (plan)

Spec: `docs/superpowers/specs/2026-12-23-starwake-story-design.md`, Parts 1, 3, 4, 6 and Part 7's row 3. It comes to more
than 900 lines, so it is two PRs, split where the first is a whole thing to play: **A** the sector, its machines, its great
moment and its card (steps 1 to 4), **B** what the chapter leaves behind in ordinary runs (steps 5 to 8). Each step leaves the
game whole, with its tests.

| Step | What | Where |
|---|---|---|
| 1 | The sector in the sim: an escort of one, the berth, the reactor's 30 s, the last attack as it docks, lit, lost; no cost to lose | `sim/beacon.js`, hooks in `world.js` (plan, `stepFreighters`, `directEscort`, `openGate`), `objectives.js`, `tests/beacon.test.js` |
| 2 | The tender and the gate beacon, on the kit | `gen/beaconplan.js`, `gen/shipkit/beacon.js`, `docs/mockups/first-beacon` |
| 3 | The great moment: the lights ring by ring, the column, the two that answer, the dead gate that opens | `render/gatebeacon.js`, `render/gate.js`, one hook in `view.js`, the film scenes `first-beacon` |
| 4 | Its card: every second draw from sector 3 once the fourth recording is heard; the chapter done as it is won; its words, its map picture; won as often as an escort (`tests/tools/escorts.mjs`) | `voyage.js`, `run.js` (one line), `ui/routemodel.js`, `ui/mapsymbols.js`, `ui/messages.js`, `ui/hud.js` |
| 5 | A beacon at every warp gate, dead before the chapter, lit after, its column firing as the gate opens; on the side clear of rocks; warmed up before it is seen; `gpuframe` | `render/gatebeacon.js`, `render/view.js`; the run hands the sim `lit` (`voyage.js`), which nothing in the fight reads |
| 6 | The old road: one faint line behind the front on the war map, from the first run | `ui/frontmapmodel.js`, `ui/frontmap.js` (`ui/warmap.js` where the big map draws) |
| 7 | Its lines on the radio, in place of others (three or four, gated by the chapter); Encounters: the gate, the Maelstrom | `sim/voices/lines.js`, the Encounters texts |
| 8 | The relic row in Loadout and the gate key: once a run, redraw the route's cards; the run saves that it did | `progress.js` (`relic`, optional), `run.js` (a redrawn deal is another stream), `ui/loadout.js`, `ui/route.js` |

Traps: a view's shapes are built before it is on screen, so step 5's tower must be made with the view, not as the gate opens;
the redraw must be part of the run's saved state or a reload deals the first cards again; `routeCards` is also what the map
looks ahead by.
