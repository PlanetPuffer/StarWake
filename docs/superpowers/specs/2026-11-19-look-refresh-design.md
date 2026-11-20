# Look refresh: a new part kit, worn ships for you, stark ones for them

Date: 2026-11-19. Status: built overnight under the user's "keep building" instruction. The direction is
the user's: they picked **New parts and detail** (a new kit of ship parts that changes the silhouettes:
bevelled hulls, intakes, cockpit frames, shrouded gun barrels, radiator fins; player ships asymmetric and
patched, enemies stark and geometric with several designs per type; code-drawn panel lines, scorch marks
and worn paint) and said "do your pick" to worn for the player and clean for the enemies. The ship concepts
preview (https://claude.ai/artifact/8ruQX5fG4v47is2o9qZZ1i) shows the target. The calls below are mine.

## Intent

Playtest feedback: the ships and weapons "look basic", the glow on your own ship is too bright, and the
user wants more ship variety. Film spaceships read as real because of their silhouettes and their wear:
parts that look bolted on, paint that has been flown. The designs stay original.

## How it works today

- `src/gen/shipplan.js` plans a ship as plain data: parts (`kind`, `shape` from box, wedge, cone, cylinder,
  sphere; `size`, `pos`, `rot`, `mirror`, `material` from body, accent, dark, glow) plus engine and gun
  points, scaled so the bounding radius lands in the role's range. One design function per role.
- `src/render/ships.js` turns a plan into one merged mesh per material, flat-shaded, untextured. The
  cockpit is a `glow` part, which is the over-bright blob on your own ship.
- Enemies are planned from the sim's own random stream (`planShip(rng, role)` in `spawnEnemy`), so any
  change to how many numbers a design draws reshuffles every later spawn.

## Approaches

- **Detail only** (today's shapes, better surfaces). Cheaper, but the silhouettes stay simple. The user
  chose against it.
- **Hand-modelled ships** like the preview, one fixed model per type. The best single ship, but no
  variety, and every new enemy is another model to hand-build.
- **A parts kit in the planner (chosen).** The preview's techniques become new part shapes the planner can
  place (chamfered boxes, outline plates, tapers, rings, nozzle discs), and each role gets several
  designs built from them. Surfaces come from two shared canvas textures (worn and clean), tinted by the
  palette. Variety stays seeded and the planner stays testable in Node.

## Design (my calls)

Planner (`src/gen/shipplan.js`):

- New shapes: `chamfer` (a bevelled box), `plate` (a flat outline, `outline` in plan units around the
  part's centre), `ring` (a torus around Z), `disc` (a nozzle face, facing +Z). Any shape may carry a
  `taper` ([x, y] scale at the nose end) that narrows it toward -Z.
- New materials: `glass` (the canopy: dark, glossy, never glowing) and `patch` (a repair panel in another
  paint; player ships only).
- Glow is only for engine nozzles and enemy sensor eyes (and the rammer's core). Player ships have no glow part
  except their nozzles; the engine sprite on your own ship is dimmer.
- The player's three ships (Wayfarer, Interceptor, Gunship) are rebuilt with the kit and carry asymmetric
  detail: a radiator fin on one side and an antenna on the other, patch panels, bolt-on boxes
  ("greebles") along the spine.
- Enemies are mirrored and clean, with sensor eyes, and **each role has several designs**, picked per
  ship: dart (split arrowhead, needle, crescent), strafer (blade wing, twin boom, ring wing), rammer
  (spiked ball, wedge ram).
- Gameplay data does not change: each role keeps its radius range, engine and gun points stay where the
  parts put them, and guns stay ahead of engines.
- **Looks no longer touch the sim's random stream** (root fix): `spawnEnemy` draws one look seed from the
  sim rng and plans the ship and palette from a stream of its own, so future look changes cannot reshuffle
  spawns. This shifts today's spawns once. A dart pack shares one look seed, so the three fly one design in one livery.

Renderer (`src/render/ships.js`, `src/render/textures.js`):

- Each part's geometry is built at its true size (so bevels stay round), non-indexed, and a mirrored part
  is reflected rather than only moved, so asymmetric outlines mirror correctly.
- UVs are box-projected from the ship-space position, so panels are one size on every part.
- Two shared 512² canvas textures, drawn once with a fixed seed: **worn** (uneven panels, rivets, grime
  streaks, scorch blotches, chipped paint, stencil marks) and **clean** (crisp panels, a few lit seams).
  Each is both the colour map (tinted by the palette colour) and the bump map. Shared, never disposed
  with a ship.
- Smooth shading (the bevels carry the edges), a glossy dark standard material for the glass. A tapered
  part's normals go through the taper's inverse-transpose Jacobian instead of being recomputed, so tapering
  never creases a smooth hull; each triangle takes its panel projection from the side its face looks toward.
- Bolted-on parts (greebles, antennas, fins, panels, gun shrouds, collars) are placed against the tapered
  surface they sit on and sink a little into it, so nothing floats; fins are outline plates stood on their root.

Palettes (`src/gen/palettes.js`): player palettes become worn paints (warm grey with rust, gunmetal with
faded blue, olive with sand) with an ice-blue or teal glow; raider palettes keep their accent and glow
colours over dark gunmetal bodies, with a `finish` of `clean`.

## Non-goals

Weapon effects (bolts, beams, explosions) are the next step, in their own change. Damage decals, hull
breaking apart, new enemy types (the roster step after this).

## Tests

- Existing planner tests keep passing: deterministic, radius in range, parts inside the radius, guns ahead
  of engines, mirrored parts off the centre line.
- Every enemy role shows at least two of its designs over 40 seeds; darts still vary.
- Player ships have asymmetric parts and a glass canopy, and no glow part but their nozzles; enemy ships
  are fully mirrored (no one-sided parts) and use no patch paint.
- Every part's shape and material is one the renderer knows.
- Planning an enemy draws exactly one number from the sim's random stream.
- The renderer builds every role over many seeds into geometry with no NaNs whose bounds stay inside the
  ship's radius, and a mirrored plate is a true reflection.
- Every part of every design touches the rest of the ship; every plate outline is a simple polygon; a tapered
  hull has no normal jump over 30° where its faces meet; every triangle's uvs come from one projection.
