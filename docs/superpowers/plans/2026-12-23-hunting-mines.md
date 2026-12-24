# Mines that hunt

The owner's of 2026-12-23: "the mine laying … is rather weak. Also I rarely hit a mine", then "yes agreed on the mines.
Much better. Ensure the bosses or anything that uses the mines get the same upgrade".

1. `src/sim/minehunt.js`, one rule for every mine: armed, it sleeps until a foe it can see comes within its `reach`, says
   so (`mineWake`), and goes after it at `accel` up to `speed` for `chase` seconds in all; it lets go of a ship LOSE times
   its reach away, hidden or dead. `pursue` moves it (`ordnance.js`), `meet` wakes, fuses and stops it on a rock
   (`world.js`), over the foes' index the bolts use (`broadphase.js eachNear`). The ringfort's creep goes.
   Tests: `tests/minehunt.test.js`, `tests/ringfort.test.js`.
2. A hunting mine has a `target`, as a homing missile does: flares and a decoy draw it, `homingOn` lists it, so the
   warning, its marks, its chirp and the radar's red blip take it with no code of their own; the warning reads `MINE` when the soonest is one.
3. The look: an enemy's mine wears the pale casing and red lamps the ringfort's had, a hunting one blinks fast and trails
   a flame. Scenario `minefield`. Tests: `tests/mines-look.test.js`.
4. `tests/tools/mines.mjs`: yours beside the other secondaries, and theirs on you. Tune yours at levels 1 and 5; tune
   theirs until the measured share is what the difficulty model takes (`curvekit.js` LANDS, THREAT) and every band holds.
5. The Encounters page, the blurb, how-to-play, changelog, checklist, roadmap; full suite; fresh review; PR.
