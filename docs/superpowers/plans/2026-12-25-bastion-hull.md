# The Bastion's new hull: plan

Spec: `docs/superpowers/specs/2026-12-24-capital-look-design.md`, steps 1 (hull, parts, look) and 2 (its death, its guns). One pull request.

## How it is built

- `src/gen/capitals/bastionhull.js`: the stations and places, in the ship kit's units. The one source for both the drawing and the solids.
- `src/gen/capitals/loft.js`: each stretch of a hull between two stations as a convex block (`sim/solids.js` type `hull`).
- `src/gen/bastionplan.js`: the plan. `src/gen/capitals/{bastion,bastionbow,works}.js`: the drawing.
- `src/render/bastionship.js`: the drawing as pieces of the capital's own meshes. `src/render/ironhull.js`: the bosses' worn plate over them.

## Step 1: done

Solids, parts, main batteries' models, doors, bays, windows, traffic, dock views, all twelve improvements (the gantries stand on the shelves at z -222 and 228), the finisher.

The gates, before and now, and the rulings: the spec's "Built: the Axe's hull (step 1)".

Two seeded battle tests fail by the luck of their seeds, not by a rate that moved, and are left as they are for a ruling:

- `battlemodel.test.js`, the sample of eight: weak hands won 0, at least 1 asked. Over 240 battles they win 28% (31% of 120 with the old ship).
- `battlesim.test.js`, the turning point: one elite leader out by 154 s in seed 1, 2 asked. Over seeds 2 to 13 the old ship fails it 3 times in 12, the new one 5.

## Step 2

Its death by pieces (each solid already names its `piece`; `bastionHulk` draws one) and its batteries raised to 75 degrees.
