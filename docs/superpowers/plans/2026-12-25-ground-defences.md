# Ground defences redrawn: plan

The drawings are `docs/mockups/ground-look` (branch `ground-look`); the design note is
`docs/superpowers/specs/2026-12-25-ground-defences-design.md`. Looks only throughout.

1. Guns and generators: port the drawings into the ship kit (`shipkit/ground.js`), plan each as a few boxes with its
   muzzles and hinge (`shipplan.js`), draw them through `playership.js` with their lights and motion, one draw each.
   Tests: one mesh, muzzles on the drawing, turn and lift, lids, plates, floors of light.
2. Buildings (tank, silo, mast, wall, bunker) and the convoy, the same way, on a branch from the first.
3. The Bloom's ground creatures (`docs/mockups/ground-more`), on a branch from the second.
