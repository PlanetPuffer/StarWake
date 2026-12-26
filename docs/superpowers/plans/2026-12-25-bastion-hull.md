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

The four battle tests that failed pass, and a battle's step costs what the old ship's did: the spec says how. Open, for a ruling: its batteries hit first (so that repairs are sold) against how often the Hegemony wins (the spec's table).

## Step 2

Its death by pieces (each solid already names its `piece`; `bastionHulk` draws one) and its batteries raised to 75 degrees.
