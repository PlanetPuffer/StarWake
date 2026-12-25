# The cruisers in the battle (cruisers design §12, PR 2)

- `src/sim/cruiser.js`: the rules, pure of drawing. One a side in `sim.cruisers`: its station, its lamps (the Vigil) or its
  great gun (the Bombard), its breaking, dying and leaving. What it needs of the world is handed to it.
- `src/sim/broadside.js` `layShot`: the great shot is a volley of one, so its lane, its strike on you and the
  `BROADSIDE` warning are the broadside's own.
- `src/sim/world.js`, small: `sim.cruisers`, stood and stepped with the battle, solid in `solidHulls`, room at the exit gate,
  your whole fire on its parts.
- `src/sim/fleetjobs.js`: breakers and raiders go for the enemy's cruiser first; 17 ships a side. `battle.js`: `YOUR_FIRE` 0.4.
- `src/sim/targeting.js`: a cruiser's small guns come after the parts that keep it alive.
- `src/render/cruiserfight.js`: the battle's cruisers drawn from the sim (guns, lamps, beams, glow, shot, break-up, leaving); lanes from
  both lists. The debug key's show goes.
- `tests/battlepilots.js`: the pilots see the enemy's cruiser and keep off both hulls. `battlemodel.test.js` untouched.
- Tests first: `tests/cruiser.test.js` (sim), `tests/cruiserfight.test.js` (view), and lines in `fleetjobs`, `targeting`, `broadsidelanes`.
- Measured before and after: `fleetwar` (192 average battles, weak, strong, unaided, with bought orders), `stepcost`, `gpuframe` High.
- Not here (PR 3): `NEXT`, the map mark, comms lines, pay, sounds.
