# The Bastion's new hull: plan

Spec: `docs/superpowers/specs/2026-12-24-capital-look-design.md`, steps 1 (hull, parts, look) and 2 (its death, its guns). One pull request.

## How it is built

- `src/gen/capitals/bastionhull.js`: the stations and places, in the ship kit's units. The one source for both the drawing and the solids.
- `src/gen/capitals/loft.js`: each stretch of a hull between two stations as a convex block (`sim/solids.js` type `hull`).
- `src/gen/bastionplan.js`: the plan. `src/gen/capitals/{bastion,bastionbow,works}.js`: the drawing.
- `src/render/bastionship.js`: the drawing as pieces of the capital's own meshes. `src/render/ironhull.js`: the bosses' worn plate over them.

## Step 1: done

Solids, parts, main batteries' models, doors, bays, windows, traffic, dock views, all twelve improvements (the gantries stand on the shelves at z -222 and 228), the finisher.

## Step 1: left

- Three gates have moved, all to be brought back by the places of guns and parts, not by a band:

  | | Before | Now |
  |---|---|---|
  | Your Bastion's cover landed a second (`coverlanded --seeds 6`) | 0.80 | 1.57 |
  | Fleet battles won by the Hegemony, average hands, of 60 (unaided) | 32 (21) | 17 (17) |
  | The same by the Compact | 38 (36) | 38 (45) |
  | Raid, stock / half / fully upgraded / missiles / scatter, seconds | 138 / 92 / 94 / 88 / 116 | 120 / 83 / 77 / 74 / 102 |

  The raid's bands in the difficulty model have not moved (`raidband.mjs`). Lifted 4 off the plate, its small guns see 75 to 100 in 100 of their sky; the old ones saw about 70. Its other parts were not measured that way.
- Not run: `gpuframe` with a battle in view, `jumpframes`, `stepcost` (57 solids became 173), `simtrace`, `modelcheck`, `mapshapes.mjs`, `curve.test.js`.
- The spec's "Built" section, and a fresh review of the whole difference.

## Step 2

Its death by pieces (each solid already names its `piece`; `bastionHulk` draws one) and its batteries raised to 75 degrees.
