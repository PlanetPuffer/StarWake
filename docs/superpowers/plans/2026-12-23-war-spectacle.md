# Plan: the spectacle (fleet war spec §3, build 6)

1. `sim/mainguns.js`: the main batteries' geometry (arcs, aim), moved out of `render/batteries.js` so the sim and the
   view read one source.
2. `sim/broadside.js` (pure): a broadside's lanes, laid `LANE_TIME` before its first shell and fixed in space, a shell
   for each battery that bears; the shells along them; what passing within `LANE_RADIUS` of one does; whether a point is
   in a lane. `capitalfight.js` lays and fires them, `finisher.js` the last shells; `world.js` hurts and throws you.
3. `render/lanes.js`: the glow, one instanced draw, for a dark and a bright sky. `render/capitalfight.js` draws the
   shells from the sim's lanes. `ui/hud.js`: `BROADSIDE` under the reticle.
4. Wrecks: a battle's gunboats, frigates and larger leave scenery, not solid hulks (`world.js` breakUp, `render/wreckage.js`).
5. The scripted pilots: shells taken, with and without a dodge (`tests/battlepilots.js`, `fleetwar.mjs`).
6. `npm run shot -- broadsides`, gpuframe, fleetperf, the win rates against main, docs, review.
