# Backlog

Findings that reviews graded minor and deferred, kept here until they are fixed. Each was true when recorded;
check it still is before working on it. When one is fixed, delete its line in the PR that fixes it (the PR names
it), and add new deferred findings here in the PR that defers them.

## Planets, part 3 (ground defenses)

- The radar dish turns its whole mesh (render/view.js LOOKS.radar), its square plinth included; only the dish should
  turn. Give the dish its own node in the design, or turn only its parts.

## Planets, part 2 (formations)

- Pop-in margin is used up: a chunk is built when its centre is within `VIEW` = 1900 (render/surface.js), the fog ends
  at 1600, and formation pieces reach up to ~313 from their chunk's centre (a few appear at ~99% fog). Derive `VIEW` as
  fog end + CHUNK·√2/2 + the formation overhang.
- The sim reads `big()` over `fieldChunks` (to ±2560); formations anchored one chunk further out put drawn pieces as
  close as ~±2410 that the sim does not know. Widen the sim's field by one ring, or say so in `big`'s doc.
- An ocean surface with a run's real clearings (start, landmark, sites, spots) can land 13 formations, under the
  15 the count test asks with empty clearings.
- Chunk generation is ~4× slower at worst (desert ~6.6 ms a chunk, warm); in dry biomes both groups score the same
  `groundSuit`, computed once per group: compute it once. And with the strict `>`, the first group in the drawn
  order always wins in a dry biome, so the ground never picks the group: it is a coin flip.
- Sea-stack offsets are `±ceil(k/2)·d_k` with each `d_k` drawn alone, so neighbours stand 30–50 apart, not the
  ruling's 35–40; cumulative offsets would match it.
- A broken column's top sphere stands up to ~1.2× its top radius over the low side of the break; a tilted column's
  rough base reaches 1.2r while `relief` samples 1.1r (up to 1.4 of float).
- "No two pieces share proportions" cannot fail (sizes are continuous draws), and the layered-colour test's 0.08 bar
  is nearly reachable from corner shading alone: neither measures what it names.

## Routes, part 2 (twists)

- `twistReward` floors `0.35 * credits` in floating point, so some amounts pay one credit short (180 pays 62, not 63).
  Store rewards as whole percents and compute `Math.floor(pct * credits / 100)`; that also drops the
  `Math.round(reward * 100)` in hud.js and routemodel.js.
- The bounty tag goes stale: on a planet sector's orbit leg (the ace flew in the space leg) it reads `BOUNTY` again, and
  after an ace killed by something other than you it reads `BOUNTY` for the rest of the sector. Show it only while the
  ace is still due, carrying "paid or gone" across legs.
- Drifting salvage is placed without a clear-spot check, so a piece can appear inside a rock, near the boundary or in a
  star's heat; retry with `isClearSpawn` as `findFlank` does.
- Debug `T` (like `Shift+N`) rebuilds a planet sector from its space leg on a run that already holds the earlier
  legs' score, kills, chips and bounty, so they count twice (the run is marked assisted).
- Balance to watch: an elite wave has fewer kills, so less score for its reward to multiply; an ace can take its role
  past `WAVE_CAP`.

## Routes, part 1

- The test "closing the page on the route screen banks the sector just warped out of as cleared" (`tests/run.test.js`)
  only calls `endRun`, which routes did not change; it would pass without the route screen. Rename it to what it
  checks, or replace it with a test of the route-mode wiring.
- The sector built from a card is checked to carry the card's boss (`options.sector.boss`), not flown to its boss
  stage; the boss stage itself is covered by `stageSim(n, boss)` in the dreadnought and leviathan tests.
- `createSim`'s `sector ${n} has no boss` throw has no test.
- Line lengths: `src/sim/run.js`'s header line (165 characters) and a reflowed CHANGELOG line (103); the `phaseLabel`
  and `createSim` doc comments were reflowed raggedly.
- On the route screen the engine and boost sound stay at the values of the gate crossing while the picture is at full
  boost, and sound keeps playing when the tab is hidden (the hangar does the same).
- `bossAt(n)` in `tests/simkit.js` keeps the deleted boss rotation alive in the tests; literal boss names per test
  would read more honestly.

## Flares against creatures (PR #40)

- No test pins that a lured leech never latches: removing `lureOf(e) ||` from the latch check in `stepCreatures`
  passes the suite (a probe: 0/10 latch with it, 10/10 without). Add a leech ahead, a flare behind, and assert no latch.
- The cloak test (`tests/flares.test.js`) checks only that the lure is set while cloaked, not that the leech flies to
  the flare.
- A lured creature keeps its first flare when a nearer one comes in range (as a lured missile does); nothing tests it.

## Readable enemies (PR #39)

- No test pins the Encounters preview's type colour: dropping `role` from `encountermodel.js`'s `pickPalette` call passes
  the suite. Assert `encounterModel('dart', 0)`'s glow, or share one "palette for an enemy" call with `addEnemy`.
- Ground targets (flak, generator, hive) keep random raider and creature glows, some within 15–42 RGB of a type
  colour (a flak gun can glow dart-red). Give them glows clear of the type colours.
- No node test for the dock's colour chip, nor for the rim on the bump-mapped (clean, worn) path; both were
  checked in the browser.
- Found in passing: after the view compiles, six icosahedron meshes (MeshStandard) still compile on first draw
  in a belt sector, one program. Not the rim; find what they are and add them to the view's compile.

## Planets fixes (PR #38)

- The helipad's ring sits 0.05 over its disc in one material (`src/render/landmarks.js`); it could flicker looking
  steeply down from ~650 units or more (arithmetic only, not seen). Lift it, or offset it as sites do.
- The steer hint's fixed `top: calc(50% + 48px)` overlaps the pulsing ring once the window's shorter side passes
  1600 px; offset it from the ring's radius.
- `fog.js` and `water.js` comments say every surface material wears the radial fog; enemies, ground targets, ships
  and the clouds still use three's depth fog. Reword, or give them the radial fog too.
- Weak tests: the pad-on-deck bound checks against the stilts' radius (check |u|, |v| + r ≤ half instead); the
  water test pins `uFine`/`uTime` values but not that the shader reads them; `createSurfaceWorld`'s wiring
  (`water.setQuality`/`setTime`, `detail.setTime`, lava's material) is untested; `noticeClock` has no
  notice → '' → same notice case.

## Encounters (PR #37)

- Some entry facts are hand-written copies of the game's numbers: flak "standing guard from sector 4" (sites.js's
  inline `sector < 4`), the ground targets (world.js's `groundRoles` kinds), the spore's and mimic's places, and
  numbers in the prose (packs of three, a quarter of the damage, half of every hit). Export `FLAK_FROM` and the
  ground target kinds and derive them; pin the flak sector with a test.
- Flak's Found line reads two different "from sector" values (its guard sector and the planet sector).
- Tile accessibility: locked tiles are disabled buttons named "???" (make them non-interactive with an
  `aria-label`), a defeated tile reads "Dart×12" (add an `aria-label`), choosing a tile announces nothing (polite
  live region or `aria-controls`), the ×1 hits and "???" are low contrast, and "strong" green is a literal
  (`--strong` token).
- The design stepper and its caption keep cycling while the preview cannot draw (no WebGL, context lost); the
  pane note says "Ship view unavailable" on an enemy's entry.
- Mid-run, main.js hands the dock a made-up progress record (`{ ...progress, defeated: … }`); pass the run's
  defeats as their own `open()` option.
- Stale words: main.js's dock comment (Shop and Loadout only, Loadout mid-run), the README's "Loadout tab (also on
  the pause screen)" (Encounters is too, and counts the run so far), the reflowed comments in preview.js's header
  and JSDoc, and progress.js's overlong header line.
- `defeatedCount` (dock.js) and `timesDefeated` (dockmodel.js) are one helper twice.
- Test gaps: a rammer hitting the player and a popped spore are not counted (only a withering spore is tested);
  the locked tile's DOM is not tested (only its model).

## The dock (PR #36)

- The ship behind the dock keeps its old hardware after a slot pick or a slot purchase until Launch (onLoadout and
  onBuy do not refresh the backdrop, as onChooseShip does).
- With no ship view (no WebGL, or a lost context) a full kit's 7 labels stack in the left column and the first can
  be half clipped at the top of the narrow (260 px) blueprint.
- A landscape phone (740x360) gets a 200 px preview pane and about 50 px of scrolling cards; a max-height query
  could shrink or hide the pane.
- Tab bar accessibility: no aria-controls / aria-labelledby ids, no Home and End keys, and the mid-run Shop tab
  uses disabled rather than aria-disabled, so screen readers skip it.
- The dock-slot class on the Loadout's slot section has no CSS and nothing queries it.
- The blueprint label layout (placePins) is pure arithmetic once the points are projected, and is tested only in
  the browser; it could move to dockmodel.js with node tests (no overlaps, inside the box, centre-line labels
  spread, labels with no anchor in the left column).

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


## The city (PR 4a review)
- Avenues run into the arcology's base and across site and district pads: neither is snapped to the block grid, so asphalt and its dashes run under them. Snap them to a block's lot, or have the streets shader skip a pad.

## Hazards (PR 5a review)
- A swarm paint made before an enemy enters a storm stays on it and is fired at (weapons.js checks only `alive`), while a seeker's lock drops. Drop the paint as the lock does.
- Untested: the swarm candidates' storm filter, the leech latch reading `unseen`, a geyser burning a grounded enemy, and a geyser kill scoring nothing.
- A storm's drawn top sits at the ground under its centre plus STORM_TOP; the sim's at the ground under the ship. They differ by the relief under the storm.
- `weather()` builds `[player, ...enemies]` every step on every hazard world, even where no vent burns.

## Waterspouts and rockfall (PR 5b review)
- A boulder still tumbling when its 8 s run out vanishes where it is: on the rough rocky ground most run the full time. Let it come to rest, or fade it out.
- The spout funnel's material sets `fog: false` (the default for a ShaderMaterial), so a far spout stays crisp where the world around it fades into fog.
- A boulder's knock is mostly downward, so a low ship it hits may then take crash damage on top of the hit. A design call.
