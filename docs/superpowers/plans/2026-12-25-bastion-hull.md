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

Four seeded battle test files fail, each on what one fight does, and are left as they are for a ruling:

- `battlemodel.test.js`, the sample of eight: weak hands won 0, at least 1 asked. Over 240 battles they win 28% (31% of 120 with the old ship).
- `battlesim.test.js`, the turning point: one elite leader out by 154 s in seed 1, 2 asked. Over seeds 2 to 13 the old ship fails it 3 times in 12, the new one 5.
- `battlehud.test.js`: no Aegis comes out in the 330 s of its one battle. How often that happens was not measured.
- `battlemends.test.js`, flying for the Hegemony with nobody flying: in three of twelve battles only small guns of the Bastion's broke, its terrace batteries standing to the end, and with small guns alone broken no repair is sold, a patch neither; the test asks three patches wherever anything broke. With the old ship a battery fell too in every such battle flown. The one of the four that comes of where its guns stand: the rival's ships meet the small guns on the claws and flanks first.

Open: a fleet battle's step with everything bought costs 6 to 38% more than the old ship's (`stepcost`, six seeds), about 2.0 to 2.2 times the prism's where 2.0 is allowed (`fleetperf.test.js` passes on a desk machine, not always on GitHub). About a third is the hull's solids (`pushOutOfHull` still goes through all 173), the rest where the fight goes: more of the wing's hunting and more rocks near it.

## Step 2

Its death by pieces (each solid already names its `piece`; `bastionHulk` draws one) and its batteries raised to 75 degrees.
