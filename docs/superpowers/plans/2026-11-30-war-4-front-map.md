# War PR 4: the front map and the War tab (plan)

Spec: `docs/superpowers/specs/2026-11-26-war-campaign-design.md` §4. UI only: no change to the sim, the route's draw
or the campaign's rules.

1. **Model, test first** (`src/ui/frontmapmodel.js`, `tests/frontmap.test.js`): the map's frame (your ground on the
   left edge, the rival's on the right, the open-space flank on top, the Bloom's flank below), `lineX(line)`, where
   each card sits (`zoneOf`, `placeCards`: behind the line for your space, just across it for a squadron attack,
   deeper for rival space, the rival's home ground for a capital raid, the Bloom's flank for borders and Bloom space,
   the top flank for open space and any kind it does not know), kept apart deterministically; the pending line; the
   text summary; each destination's accessible name; the pilots' marks (recovering ones at home, rivals met at the
   sector they were last seen in); the route's keys 1 to 4 (`routeKey`, fixing the missing Digit4).
2. **Drawing** (`src/ui/frontmap.js`): one SVG map from that model, shared by the warp screen, the run summary and the
   War tab; destinations are real buttons laid over it, in card order.
3. **Warp screen** (`route.js`): the map replaces the card row, a detail panel shows the hovered or focused
   destination's card lines, the shop strip stays beside it; main.js passes the map's view and keeps the run's
   sightings.
4. **Summary**: a small map with the line moving from where it stood to where it stands, and a resolved war's end and
   the next front.
5. **War tab** (`dock.js`, `dockmodel.js`): the map at full size, progress and history, both rosters with dossiers, a
   squadron place (war PR 3's picker if merged). The Shop's War card goes.
6. Docs: spec Built, CHANGELOG, backlog, verify checklist, roadmap row.
