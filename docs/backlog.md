# Backlog

Findings that reviews graded minor and deferred, kept here until they are fixed. Each was true when recorded;
check it still is before working on it. When one is fixed, delete its line in the PR that fixes it (the PR names
it), and add new deferred findings here in the PR that defers them.

## Weapon matchups

- guns.js reads `ITEMS[id].damageKind` where every other path uses `kindOf` (sim/matchups.js).
- The warded-ship matchup test hard-codes the ward's 0.25: `WARD_FACTOR` (sim/world.js) is not exported.

## Surfaces: sites and landmarks (PRs #26, #27)

- A chain of tank blasts rebuilds a site's mesh once per structure that goes down; one rebuild per step would do.
- Every site shares one `polygonOffset` material, so the paving and the structures share one depth bias.
- `hitsTerrain` (sim/world.js) returns `false`, `true` or an obstacle entry: three types from one function.
- `START_CLEAR` means two things: the sites' distance from the start (gen/sites.js) and the props' clearing round
  the start (sim/world.js).
- Untested paths: grind skipping structures, structures on a surface with a boss.
- The shared `_c` scratch vector in sim/world.js can be overwritten across calls (`burst` now clones its own).
- The rocky landmark's wreck is smooth-shaded (its lathe normals, no `flatShading`) where space hulks are faceted;
  render/landmarks.js's header says flat-shaded.
- No room for a landmark throws (`planLandmark`), where `planHulks` and `planSites` degrade; 0 failures in 1,500
  surfaces tried.
- Each landmark bar draws end caps hidden inside its end domes, about 14% of its vertices; `openEnded` drops them.
- A wreck's broken-off stern can cut into its bow (its turn may swing back across the bow's line).
- The landmark mimic test asserts `reach`, weaker than the `reach + SPOT_CLEAR` the code keeps.
- `barSpheres` (gen/landmarks.js) repeats the sites' `column` (gen/sites.js) for any direction; fold them together.

## Surfaces: ground detail and props (PRs #24, #25)

- `customProgramCacheKey` ignores the wrapped patch; anything reusing `groundDetail` must key on it.
- The crust glow reads the lava level from `uShore.x`, a slot shared with the shore.
- Test gaps: the ocean shore-level assertion cannot fail (level 0 is the fallback); a shore without liquid is
  untested; `crust.width > 0` is not pinned; the spec's `gfx.compile` test became string checks.
- A quality toggle while paused leaves the frozen frame's fine detail stale until play resumes.
- The pull-up weakness behind the surface-fight test's seed change: ships pulling up late over rising ground.

## Space, look and sound (earlier PRs)

- On Low quality (no bloom) the star reads as a pale disc with little glow.
- A corona's ringed planet can have its rings pass through the star (11 of 2,000 corona seeds).
- A landing scatter volley sends 8 hit events in one step, so 8 hit sounds stack; needs a listen before changing
  the mix.
- Dying while cloaked plays the uncloak cue under the explosion.
- The camera rig is not snapped on respawn.
- The debris sampler would throw if a wreck field placed no hulks (never in 1,000 seeds).
- The environment name is upper-cased in both main.js and hud.js.

## Tests

- Rock-count and hulk-count assertions run on seeds 1–5 only (a 1,000-seed run was clean).
- `secondaries.test.js`: its arena is not pinned to `belt` (seed 5 is now a corona), and it keeps its own sim
  helpers beside `tests/simkit.js`.
- The `breakRock` test helper is duplicated in `world.test.js` and `asteroids.test.js`.
- `SLAB_HALF` is exported but unused outside field.js, and the scene test hard-codes 50.
