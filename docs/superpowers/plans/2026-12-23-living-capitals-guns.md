# Living capitals PR 2: guns that turn

Spec: `2026-12-21-living-capitals-design.md` §10 item 2, §5.2; `2026-12-23-main-batteries-design.md`. View only.

1. **Point guns** (`render/pointguns.js`): your capital's point-defence and terrace mounts (those of a ship without
   parts) posed by the hull's own shader, in the slots after the main batteries' (no draw of its own). Turn to a
   `shot` in 0.2 s, hold 1.5 s, follow the nearest enemy in reach and cone, else rest; a dead section's droop.
2. **Beacons**: a red lamp on every turret at battle stations; off with its turret.
3. **Idle main batteries** (`render/batteries.js`): no rival, 8°/s to the nearest enemy within 1,500, never you.
4. **Break-up**: the sections' barrels keep the pose they broke in.
5. **Broadside from far off** (`render/capitalfight.js`): shells with a tail, drawn larger and the muzzle smoke and
   flash bigger the farther off the eye is.
6. Tests, shot scenario `capital-guns`, GPU before and after, simtrace, docs.
