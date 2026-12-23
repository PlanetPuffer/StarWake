# The finishers in the fleet battle (capital raid PR 4)

Spec: `docs/superpowers/specs/2026-12-21-capital-raid-design.md` §4, §6. Tier: full.

1. **Tests first**: `tests/battlefinisher.test.js` (the finisher opens at bar zero whatever the sections; taken, missed,
   stayed away; yours falls the same way; the shields fail; couplings take all of your fire and nobody else's; the rival's
   squadron and the warp-out through it), then the tests that shot the old core.
2. **`capitalfight.js`**: `CORE_WINDOW` 30; the core is a window (`{ left, foe }`), no longer a thing with a hull:
   `strikeCore`, `CORE_HP`, `CORE_REACH` go. `finishingShots`: the foe's guns' last shells.
3. **`finisher.js`**: `openFinisher` flies a raid's or a battle's. A battle's runs on the core's window, pays nothing
   itself (the clear does) and ends by the foe's guns: a shell a second on each coupling standing, bow to stern, or a
   broadside into the forge. Not `flown` (your own capital): the same ending, with nothing to fly.
4. **`capitalraid.js` `settle`**: no section of a capital whose core is exposed is shielded. The sleeve reads `shields`.
5. **`world.js`**, small: open and step it beside the capital fight; the finisher's parts take your whole fire and only
   yours; the three calls to `strikeCore` go.
6. **View and words**: goal line, marks, cards, the arcs on a falling ship, the finishing shells, the core's glow.
7. **Measure**: `tests/tools/finisher.mjs --battle`, `fleetwar.mjs`, the battle's bands, fleet perf. Shots.
