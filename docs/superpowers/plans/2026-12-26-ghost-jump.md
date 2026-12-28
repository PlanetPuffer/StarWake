# The Ghost's phase jump: plan

Goal: from its second phase on, a Ghost you hold under steady fire jumps, as the player's Phase blink does, if it has the boost for it.

1. `src/sim/world.js`: the player's `blink` split into `landsClear` (rock, ground, arena) and `leap` (the move and its event); both ships use them.
2. `src/sim/ghostfight.js`: a meter of the last 3 s of fire (`pin`), the mode `jump` (0.7 s of warning, broken by a hard hit or an EMP), the places it may land, what it costs. The blast that counts once is counted in one place for the dark and the jump.
3. Look and sound: two bands of light on its hull (`warship.js`), a light where it will land (`ghostview.js`), its flash and sound the Phase blink's, a rising sound before (`audio/ghost.js`).
4. Told: the edge arrow blinks after a jump, a line in the comms.
5. `tests/ghostjump.test.js` first; `tests/tools/ghostjumps.mjs` measures fights with and without it.
6. Guide, how-to-play, Built note, `changes/`, `docs/verify/ghost-jump.md`, film scene.
