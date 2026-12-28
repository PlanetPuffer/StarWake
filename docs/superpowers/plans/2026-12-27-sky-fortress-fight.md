# The sky fortress's fight: plan

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, "The sky fortress", and what its look left for the fight.

1. **Its place and loop** (`src/gen/fortloop.js`): which surfaces of city, lava and gas giant have one, drawn from streams of its own; an oval
   450 off every target, 40 over the tallest thing under it even sunk 90, room over its back under the ceiling. `sim/fort.js` flies it.
2. **Hit and broken** (`src/sim/fortfight.js`): fans, guns and core as ships of the sim (`fortfan`, `fortgun`, `fortcore`), what wakes it, pay, its end;
   `mini()` in the world takes it with the walkers and the warship. The debug key that stood its look goes: Tab+` brings it.
3. **Its attacks** (`src/sim/fortattacks.js`) by `miniturns.js`: guns, flak, rockets, missiles, beam; then what it launches.
4. **Seen and heard**: beam and sight as lines, comms, HUD bar, bracket, radar, sounds (`src/audio/fort.js`), field guide, encounters show.
5. **Balance**: `tests/fortkit.js`, `tests/tools/fortfight.mjs`, limits in `tests/walkerlimits.js`; no safe spot; ships at 5, 8, 12; the surface left alone and woken.
6. Film, spec's Built part, changes, verify lines, review.
