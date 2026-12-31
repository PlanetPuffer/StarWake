# Plan: the rogues' cruiser, PR 1, its model

Spec: `docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md`, sections 2, 11, 12 and 14.

1. The owner's rulings into the spec: the lightning, three stages, the combined attacks.
2. `src/gen/roguecruiserplan.js`: the parts and the lines of fire as plain maths, for the drawing and the sim alike.
3. `src/gen/shipkit/roguecruiser.js` draws it from that; `src/render/roguecruiser.js` shows it, two draws and one for its jets.
4. `tests/roguecruiser.test.js`: jets against the drawn mouths, every gun's line against the drawn hull, parts, budgets.
5. The film and the owner's sheet on the finished model; the designs not chosen go.

**For PR 2** (its flying in the sim): take the boxes from `PARTS` with `standing(part, act, lean, pos, turn)`; before any shot ask
`clear(gun, target, { act, parted, gone })` or `peakClear`; lengths in the plan are the drawing's, `UNIT` (3) to the world's.
`createCruisers(...).add('sheath', flight)` shows it now, for pictures alone.
