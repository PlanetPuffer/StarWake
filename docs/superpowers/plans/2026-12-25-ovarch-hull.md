# The Ovarch's hull (four-bosses design, §7 and §12, PR 2)

The approved drawing (look 1) becomes a warship (`src/gen/warships/ovarch.js`): one mesh, its plates, glands, bay sacs,
belly doors and maw fittings on dials. The sim flies the same parts and rules from a plan cut to the drawing
(`ovarchPlan`), and the old fight works on it unchanged. `src/render/ovarchview.js` turns the sim's timers into the
dials. The creature drawing it replaces (its plan, its sac, feed and tendril pieces in `ships.js`) goes. No worn metal.

Tests first where they can be: what is hit is where it is drawn, the dials follow the timers, a plate is thrown, and
killed by your own shot it breaks into three through `actors.js` (`tests/ovarchhull.test.js`).
