# Rival flights PR 3: plan

Spec: `2026-12-08-rival-flights-design.md` §5, §7, §9.

1. Measure the war's pace (add veterans to `tests/warkit.js rosters`).
2. Odds: a failing test in `tests/warpilots.test.js`, then `pilots.js lives`. Measure again.
3. Encounters: failing tests (`show.test.js`, `dockdom.test.js`), then `show.js stageShow({ pilot })` through
   `sim.spawnRival` (no `world.js` change), and the dock's Pilots pages.
4. Shots, docs, full suite, review.
