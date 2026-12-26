# The Organ, PR 1: its hull, turrets, berths, side jets and its fall

Spec: `docs/superpowers/specs/2026-12-25-organ-design.md` (§1, §6's end, §7's numbers, §8 row 1).

1. The approved mockup's Organ brought in under `docs/mockups/wave-fort/`, without the refused designs.
2. Its drawing rebuilt on the warship rig: `src/gen/warships/organlayout.js` (where everything stands), `organparts.js` (what it
   is built of), `organ.js` (the design, and `organPlan` for the sim, from the same places).
3. The sim: `src/sim/organfight.js` (holds its ground, turns, comes after you), its form, stats, points, weight and draw (0).
4. The view: `src/render/organview.js` (lamps, side jets, its end), its jets drawn by the game's own thruster draw.
5. The looks: `warshiplook.mjs organ` and `organfilm`, `gpuframe --stage` scenes, `modelcheck`.
6. `tests/organ.test.js` first for each.
