# Enemy looks, steps 1 and 2: the kit's glow, and the common fighters

Spec: [the ships you meet, redrawn](../specs/2026-12-23-enemy-looks-design.md), build plan steps 1 and 2. Nothing in `src/sim/`.

1. **The glow's dial.** `kitflames.js`: `flameMesh(...).userData.glow(wide, back)`: how wide a ship's engine glow is, and how far it stands behind its hull. `flameReach` takes the widest and the farthest back it may go, so a ship is never cut out of view with its glow still on screen. The mockup's patch of the shader goes: its page uses the dial.
2. **The drawings.** `src/gen/shipkit/raiders.js` (the eight roles, three builders each) and `raiderparts.js` (what they share), from the approved mockup. Each says its engines' size, its glow's share and its guns' mouths. A gunboat is drawn in either layout its plan may have, a rogue with as many bounty rings as its plan.
3. **Shared.** `kitbuild.js` builds and keeps a raider as it does your ships: by builder, role, layout and growth, near and far. Paint, rings and scale are each ship's own, so all of a kind share one.
4. **How it is painted and lit.** `src/render/raiderlook.js`: the lifted darks, the fill, and the lamps, edge light and glow that rise with distance. `playership.js` takes it beside your ships' own.
5. **Its tells.** `src/render/raidertells.js`: `act` and `spin` from what the sim already says, by role.
6. **In the jump.** Every raider the sector's waves name is asked for as the next sector is made, far versions first. One that comes unplanned is drawn far first.
7. **Deleted.** What only the old drawings used.
8. **Measured.** Triangles, draws, the frame on High and Low in a full wave, the jump, before and after. Pictures beside today's, and a short film.
