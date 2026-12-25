# The dead ship, step 4: guns that still work, crates, and into real runs

Spec: `../specs/2026-12-23-dead-ship-design.md`. Step 4 is the last; the owner's words of 2026-12-24 replace its strongbox with
guns and floating crates.

1. **What is inside** (`src/sim/wreckinside.js`): where the guns and crates of a wreck are, from its seed; the guns' life
   (asleep, waking, tracking, a burst, a rest) and what breaks. Tests: over many seeds, five to seven guns, none in the
   mouth of a way in or within 20 of the line, two or three crates low in sky; a gun wakes with its tell, fires on whoever is
   nearest, stays broken; a crate gives one consumable, to you only.
2. **In the world** (`src/sim/world.js`, few lines): they are met as derelict satellites are; the shield at half speed
   inside; the comms line; a blink counts big hulls as walls.
3. **Big ships wait outside** (`src/sim/wreckguide.js`).
4. **The camera** kept out of its walls (`src/render/camera.js`).
5. **The look** (`src/render/wreckinside.js`): the guns with one eye, the crates with a small lamp.
6. **Measured** (`tests/tools/wreckflight.mjs --once`, `--camp`): one flight through by three pilots, shooting or not;
   camping against not.
7. **Into runs** (`src/sim/run.js deadShipAt`): odds by side until half of runs to sector 10 meet one, the space events' own
   odds put right for what the wreck takes (`tests/tools/spaceevents.mjs --meet`).
8. Apart: the Snare's plates.
