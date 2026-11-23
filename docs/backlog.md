# Backlog

Findings that reviews graded minor and deferred, kept here until they are fixed. Each was true when recorded;
check it still is before working on it. When one is fixed, delete its line in the PR that fixes it (the PR names
it), and add new deferred findings here in the PR that defers them.

## Hangar hardware (PR #35)

- The docked drone is a rounded pod (`hardware.js`, a sphere) but flies as a diamond (`render/drone.js`, an
  octahedron), so it changes shape at launch. The part kit has no octahedron; two cones or a 4-sided shape would match.

## Surfaces: sites and landmarks (PRs #26, #27)

- Every site shares one `polygonOffset` material, so the paving and the structures share one depth bias.
- `hitsTerrain` (sim/world.js) returns `false`, `true` or an obstacle entry: three types from one function.
- No room for a landmark throws (`planLandmark`), where `planHulks` and `planSites` degrade; 0 failures in 1,500
  surfaces tried.
- A wreck's broken-off stern can cut into its bow (its turn may swing back across the bow's line).

## Surfaces: ground detail and props (PRs #24, #25)

- The spec's `gfx.compile` test for the ground detail became string checks: compiling needs a WebGL context,
  which no node test has.
- A quality toggle while paused leaves the frozen frame's fine detail stale until play resumes.
- The pull-up weakness behind the surface-fight test's seed change: ships pulling up late over rising ground.

## Space, look and sound (earlier PRs)

- On Low quality (no bloom) the star reads as a pale disc with little glow.
- A corona's ringed planet can have its rings pass through the star (11 of 2,000 corona seeds).
- A landing scatter volley sends 8 hit events in one step, so 8 hit sounds stack; needs a listen before changing
  the mix.

## Tests

