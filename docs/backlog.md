# Backlog

Findings that reviews graded minor and deferred, kept here until they are fixed. Each was true when recorded;
check it still is before working on it. When one is fixed, delete its line in the PR that fixes it (the PR names
it), and add new deferred findings here in the PR that defers them.

## Bosses rework, part 2 (the leviathan)

- The coil band ("at least as much hull to the body and the cloud in phase 3 as in phase 2") holds near zero, 0.3
  hull a minute against phase 2's 0.1: a drifter circles the coil and hardly meets its body or cloud, nor in phase 2.
  The owner to decide whether the band should require more, or measure a pilot that holds a line through the coil.
- A drifter's hull comes mostly in phase 3 (12, 40 and 112 a minute by phase): its bite and spit come in bursts a
  stock shield refills between. The owner to decide whether phases 1 and 2 should cost more.
- The body's shove (`lash` in `world.js`) is added before the rocks and hulks are pushed out, so a player shoved
  into a hulk also takes its crash (about 18 more), as a bite's shove already does. Left as the bite has it.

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

- Debug `T` (like `Shift+N`) rebuilds a planet sector from its space leg on a run that already holds the earlier
  legs' score, kills, chips and bounty, so they count twice (the run is marked assisted).
- Balance to watch: an elite wave has fewer kills, so less score for its reward to multiply; an ace can take its role
  past `WAVE_CAP`.

## Routes, part 1

- No test covers closing the page on the route screen: `finishRun` banking the cleared sector on `pagehide`
  (src/main.js) is wiring the unit tests do not reach.
- The sector built from a card is checked to carry the card's boss (`options.sector.boss`), not flown to its boss
  stage; the boss stage itself is covered by `stageSim(n, boss)` in the dreadnought and leviathan tests.
- The `phaseLabel` and `createSim` doc comments were reflowed raggedly.
- On the route screen the engine and boost sound stay at the values of the gate crossing while the picture is at full
  boost, and sound keeps playing when the tab is hidden (the hangar does the same).
- `bossAt(n)` in `tests/simkit.js` keeps the deleted boss rotation alive in the tests; literal boss names per test
  would read more honestly.

## Readable enemies (PR #39)

- Ground targets (flak, generator, hive) keep random raider and creature glows, some within 15–42 RGB of a type
  colour (a flak gun can glow dart-red). Give them glows clear of the type colours.
- No node test for the dock's colour chip, nor for the rim on the bump-mapped (clean, worn) path; both were
  checked in the browser.
- Found in passing: after the view compiles, six icosahedron meshes (MeshStandard) still compile on first draw
  in a belt sector, one program. Not the rim; find what they are and add them to the view's compile.

## Planets fixes (PR #38)

- The steer hint's fixed `top: calc(50% + 48px)` overlaps the pulsing ring once the window's shorter side passes
  1600 px; offset it from the ring's radius.
- Weak tests: the water test pins `uFine`/`uTime` values but not that the shader reads them; `createSurfaceWorld`'s
  wiring (`water.setQuality`/`setTime`, `detail.setTime`, lava's material) is untested; `noticeClock` has no notice →
  '' → same notice case.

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
- With no WebGL or a lost context, the pane note says "Ship view unavailable" on an enemy's entry.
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

## Waterspouts and rockfall (PR 5b review)
- A boulder's knock is mostly downward, so a low ship it hits may then take crash damage on top of the hit. A design call.

## Elites 1a (kits) review
- An elite EMP's wind-up ring is drawn where the elite was when it began, and keeps growing if the elite dies mid-wind; the pulse comes from where it is a second later. The ring is the EMP's tell and stays: draw it on the elite, and drop it if the elite dies mid-wind.
- Test gaps: no test of a kit swarm (paint, LOCK, release after one paint interval) or of a lock held while waiting on KIT_GAP; the DPS rule is tested on kitShot, not measured on the world's spawned bolts; the EMP test's "the player still steers" would pass even with a player stun.

## Elites 1b (support items and tells) review
- An ace's repair and overdrive play the player's own module sounds at full volume wherever the ace is; they should fall off with distance (audio.repair/overdrive take no gain yet).
- The player's EMP strips a nova ace's shield with no burst (as an enemy EMP does the player's nova); the nova stays armed and bursts when its regrown shield next breaks. Untested, as is the player's nova breaking it.
- Test gaps: no test of a kill mid-repair or of an overdrive while stunned; lockWarn is only exercised silent (its tone and throttle untested, and it is not in the "every sound distinct" test); the view's eliteLook (the overdrive glow ending, the nova flicker) has no test.

## Elites 2 (modules and flares) review
- An elite's flare throw plays the player's flares sound at full volume wherever the elite is; like the ace's repair and overdrive, it should fall off with distance.
- In stepKitModule the module is still named `sup` (from the support item it replaced); rename it `mod`.
- Test gaps: no test that a stunned EMP elite holds its answer.

## Elites 3 (lone elites) review
- Kits are drawn in wave order from one `kits` stream, so a lone elite in an early wave changes the twist wave's and the ace's kits for the same seed. Reproducible within a build; a fork per group would make each kit independent.
- `.enc-elite` uses a literal white (#ffffff, rgba) rather than a CSS variable; it is meant to stay apart from the bosses' gold.
- The arrival message replaces the wave's toast when a lone elite spawns in its wave's first step; the wave number stays in the phase line.

## Space 1 (derelict satellites) review
- Test gaps: the renderer's bookkeeping is untested (`asteroids.js` skipping derelicts in its counts and slots, `satellites.js` hiding a broken one, and the order of its lights). The lance's rock pass reaching a derelict is untested; it is the same `hurtRock` call a bolt makes.
- A derelict breaking still throws debris at half its radius beside its sparks; check in play that it reads as cracking open rather than as a rock breaking.

## Space 2 (hostile satellites) review
- Test gap: nothing pins that a sector without a hostile satellite plays exactly as before (checked by hand against main over 147 sectors: identical). A golden run per environment would catch a later draw moved onto the main stream.
- `sim.calls` is read at the start of a step, so a relay killed mid-step still counts for the rest of that step; and `RELAY ACTIVE · REINFORCEMENTS` stays up through the gate phase, when it can no longer call anything.
- The relay and tender models and their animations are not yet checked in play.

## Space 3a (needlefin shoal) review
- `sim.spawnEnemy('needlefin')` makes a fin with no shoal (`ai.shoal` null), which crashes its behaviour; only `spawnGroup` makes shoals, and nothing calls it that way today. A fin made outside a shoal should be refused or made a shoal of one.
- Balance, for the owner: a shoal killed inside the combo window pays 30 × (1+…+6) = 630 rather than 180, and lifts the combo for the next kill; six fins make six drop rolls (about 1.3 expected drops against a ship's 0.22).
- Pre-existing: `extraGroup` checks `WAVE_CAP` against the wave's remaining queue, so a relay's call can add a second shoal to a wave whose shoal has already spawned (`MAX_SHOALS` still bounds it).
- A moving player is not yet tested against a run (the run test holds the player still); the fin model, the glint and how hard a run is to dodge are not yet checked in play.

## Space 4 (ringfort) review
- Balance, for the owner: the core's pulse (12 every 3 s, and a shove) is what keeps the inside of the rings from being a safe place to fight from; whether it throws a player out hard enough, or punishes one flying the lane in too close, is not yet judged in play.
- A blast's splash is not stopped by a ring (no ship stops splash), so flak or a mine on a band can still reach the core or a pylon near it; the rings stop bolts, slugs and the lance only. Say so in play notes if it reads wrong.
- The ringfort's models (core, rings, pylons, the pylon beams), the rings' turning, the tells and the frame rate with 14 ships and 12 mines are not yet checked in play or on the perf overlay.

## Satellites doubled review
- Pre-existing: the warp gate's room (`gateRoom` in sim/world.js) counts only what is in `obstacleGrid` (rocks, derelicts, hulks, props, sites) and the bodies, never a ship, so a relay or tender still standing when the gate opens can overlap it; at double size (radius up to 19) more easily. Count a standing moored enemy in `gateRoom`.
- `isClearSpawn`'s 20 of room past a rock's collision radius covers its drawn bulge (`ROCK_EXTENT`, at most 0.15 × 45 = 6.75) only by margin; count the drawn reach directly if rocks ever grow past about 130 (the hull-clearance test in hostiles.test.js would catch it).
- Derelicts and the hostile satellites at double size are not yet seen in play: how they read, and how long a radius-20 derelict (hull about 143) takes to open.

## Space 5 (the ovarch) review
- `hurt`'s covered-gland redirect (a hit on a gland under a standing plate lands on the plate) is reached by no path today: the plate's sphere encloses the gland's, so bolts, blasts, the lance and missiles all meet the plate first and land there through `oneBody` and list order. It is kept as the rule's one choke point; a test for it needs a path that meets the gland first, which only a change of shape would make.
- Its hit boxes still leave a little skin uncovered (under 10% more than 1 outside, at most about 2 at its shoulders), and their corners reach about 1 past it: a box hull over a curved body. A hull of turned boxes (boxes yaw only today) would fit it closer.
- Balance, for the owner: a frontal fight cracks its back plates slowly (the body shades them in part), the acid reaches 300 against its 260 station, and its shoals and eggs together may crowd MAX_ENEMIES in phase 2; none is judged in play yet.
- The ovarch's models (body, sac and its swell, plates and glands, eggs, the acid spray), its tells and the frame rate with 9 ships, a shoal and 6 eggs are not yet checked in play or on the perf overlay (High and Low).

## Consumables, part 1
- Pre-existing: a number key (`selectSlot`) or wheel step (`selectStep`) pressed in the frame a pause or the warp begins is still taken after Resume, as F and R presses were until this PR. `releaseControls` now drops F and R through `input.dropPresses`; the secondary selection could go the same way.
- The sim never caps the carry: only `launchCarry` does, and with three kind slots the kinds cap is never tested. The drops PR (a pickup joining the carry, or the stock when it is full) must cap kinds and counts in the sim, from `shipStats` carry.
- `MODULE_KEYS` holds C, but nothing reads slot 3 yet; `Shift+C` (debug credits) sets `controls.modules[2]`. When the Tender's third module slot lands (ships design PR 2), C must not count while Shift is down.
- The HUD's consumables panel, the scan's rings and dashed arrows, the sweep ring and the overcharge glow are not yet checked in play or in the browser.

## Difficulty curve
- Not yet checked in play: the design's wall-clock check (sectors 6, 9 and 12 in a maxed Wayfarer, 2–4 minutes each, boss included).
- The harness's threat table copies the sim's unexported constants (SNIPE_DAMAGE, RAMMER_BLAST_DAMAGE, ENEMY_MINE, ENEMY_MISSILE, LEECH_DRAIN, RING_DAMAGE, JELLY_PULSE, SPORE_DAMAGE, BITE_DAMAGE and the AI's cycle timers), so a retune of one of them does not reach it. Export them, or read them from one table the sim and the harness share.
- `roleMix` has nothing to stop a share going negative: the nebula's darts and strafers reach exactly 0 at `CREATURE_TOP` 1.5, so any higher top would make them negative. Bound the growth by the room the darts and strafers have, or assert it at load.
- The mix shift adds work more than threat (sector 12: +7.9% work, +1.0% threat), the reverse of the design's aim; the threat of a full field is nearly flat past sector 6. If play finds later sectors long rather than sharp, the lever is the mix's threat (the second elite, or creatures with more bite), not more hull.
- Balance, for the owner: the step into sector 6 is 29% for a maxed ship (a bigger fourth wave and the first lone elite at 45%), in the sectors the curve leaves as they are, beside the steep step at sector 4 the design already notes.
- Balance, for the owner: past sector 16 a nebula's mix has no darts or strafers (creatures at 1.5× fill their room); darts come only from picks past a creature's wave cap.
- The second elite's roll is drawn whenever the first roll lands, even when the wave has no kit-role group for the first to lead (then neither can lead, so the outcome is right, but the draw is spent). Roll it only when the first marked a group, if the stream's shape ever matters.

## Encounters, part 1

- No test drives the dock's DOM, so neither scroll rule is guarded: the body's scroll kept on a tile click, and the
  card's box back at its top only for a new entry (both checked in the browser only). The spec's PR 1 asks for the
  first; it needs a small DOM stand-in for dock.js that the tests do not have yet.
- The variant bar is one polite live region holding the arrows, rebuilt on every render (tile clicks, preview
  redraws), so a screen reader may announce it again each time. Keep one live span for the label and set its text
  only when it changes.
- `bossCombos` files designs by position, from the kinds of the last look it scanned: a hull design that mounted
  other part kinds, or in another order, would put designs in the wrong slots without an error. It stops early once
  every combination of the designs seen after 32 looks has one, so a design first seen later would be missed; and
  the test's product check is worked out from the variants under test (only the hard-coded counts are outside it).
- `variantsOf` (dock.js) rebuilds the list up to three times a render, each re-running `planShip` for a role's
  designs; cache it per entry and elite count.

## Consumables, part 2
- The warp shop's strip is not yet checked in the browser: its look, the layout either side of the 1100 px stacking point, and Tab and Enter through the offers (a held Enter is stopped from repeating by a `keydown` listener in `route.js`, which no test reaches: the route screen's DOM has no test harness).
- A purchase that fills a kind disables its button, and keyboard focus drops to the page; a Tab-and-Enter buyer has to Tab back in. Moving focus to the next enabled offer (or using `aria-disabled` so the button keeps focus) would fix it.
- "A purchase never shifts the route cards" holds by construction (each draw hashes its own label, and `routeCards` reads neither `spent` nor the carry); nothing pins `routeCards`' output for a fixed seed, so a change to it would go unnoticed by these tests. A golden test of a few seeds' cards would pin it.
- `offerText` gives an `'unknown'` refusal no words, leaving its button enabled; the strip only shows the warp's own offers, so it never sees one.

## Encounters, part 2

- A rammer's show lasts about 4 s: it blows at 1.8 s, inside the opening, then the loop waits SHOW_GAP. PR 3's opening
  camera is close on it, so its glowing run and its blast both read on screen; staged farther out, its run would last
  longer before it goes up.
- The barbshell's rock breaks under the stand-in's fire at about 23 s (kept as the sim's own reaction); after that
  the barbshell flies unperched for the rest of the loop.
- The stand-in rarely lands hits on fast fliers (in 40 s: a strafer 4, a veilwing 2). The show still reads, since
  the act is theirs, but a lead on its aim would make the exchange two-sided.
- The act test still counts a needlefin shoal's run and a shield drone's ward by their state, since neither sends
  an event; an event for each would let the test read the event stream alone.
- The beam tower takes the stand-in to its floor at about 16 s with its real beam. Nothing breaks (the floor holds),
  but its show spends its last 24 s at the floor; a shorter pass under the beam, or a loop sized per entry, would fix it.

## Encounters, part 3

- The game's breach marks face the camera of the frame before (they are synced before the chase camera moves), as they
  did before the actors were cut out of the view; the split kept it, to stay a move of code. Moving `marks.sync` into
  `actors.draw` would face them to this frame's camera.
- No test drives the dock's DOM, so the phase stepper (its buttons, its reset on a new entry, its row hidden for
  anything but a boss) is checked in the browser only, like the scroll rules in part 1.
- The frame costs were read with the browser pane hidden, at a pumped 60 frames a second: CPU time only. The dock's
  real frame rate on a visible pane, and the GPU's time for the ringfort's 64 draw calls, are not yet measured.
- The show's camera allocates every frame (`membersOf`, `sphereOf`, the held keys, a clone of the target), where
  `actors.js` and `view.js` allocate nothing a frame. Reused entries and vectors would take it off the collector.
- The rammer's glow and the needlefins' pose-only entries are still branches in `actors.js`'s ship loop and `addShip`
  rather than `LOOKS` entries (moved as they were). Folding them in would leave `LOOKS` the one place a role's look
  lives.
- The preview's `resize` ignores a zero size, so a pane collapsed to nothing keeps its last size and a show keeps
  stepping unseen until the dock closes or the tab changes. Treat a zero size as not shown.
- A show's restage costs one frame about 28 ms in the browser (no shader compiles: those are kept across it), most
  of it `createActors` building its effect pools afresh (8-10 ms in node). Every 40 s, and a few seconds after a
  rammer, spore, derelict or row ends. Keeping the pools across a restage, or staging over two frames, would hide it.

## Consumables, part 3
- `run.js` sums the stowed consumables with `addDefeats` (encounters.js), documented as summing defeat records; it is a generic count sum, so renaming it (`addCounts`) and its callers would say what it is. Its own change, since it touches the encounters code.
- The drops are not yet checked in the browser: the violet gem beside the others, the elite's consumable a radius above its chip, and the boss's "+1 …" line between the clear's and the gate's (the sector-clear line now shows 1.4 s of its 2.5 s before it).
- Consumable pickups share the 12-slot pool (`MAX_PICKUPS`); in a crowded salvage-field fight a gem can take the slot a chip or hull patch would have had. If play shows it, give the pool a few more slots.

## HUD missile warning
- `incomingMissiles(sim)` runs twice a frame, once in `main.js` for the chirp and once in `hud.update` (each walks the
  160 ordnance slots, allocates and sorts). Cheap, and it follows `enemyLock`'s pattern; computing it once in
  `frame()` and passing it to `hud.update` would halve it, and could take `enemyLock` with it.
- `.missile-mark` carries a `filter: drop-shadow` on up to 8 blinking SVG diamonds, which repaints on each blink; the
  lock chevron has none. Not measured: if the frame probe shows it in a missile-heavy fight, drop the filter.

## Allies, part 1
- `foesOf` hands back shared arrays (the enemies' foes and the wing's), refilled each call. Every caller collects or returns before it hurts anything, but a loop that hurt a ship inside its iteration over them would see the list change under it. A fresh array per call, or a callback, would make that impossible.
- Debug `Shift+B` while a beacon wing is out restarts its 40 s (and its warning), and with the wing full it starts a timer for no one. Debug only, the run marked assisted; it could take the beacon's own refusal instead.
- The `ally` palettes (`palettes.js`) copy the player's paints by hand; deriving them from the player's set would keep the two in step.
- Friendly-fire tests cover bolts both ways, your mine and your nova; your beams, EMP and drone, and a fuel tank you set off, are right by reading (they reach only the enemies, or you and the enemies) but have no test of their own.
- The first nudge test rests on two exactly equal distances (it does fail with the nudge removed); a margin either side would make it less brittle.
- Not checked in the browser: the ally livery and rim, the warp flash, the chevrons and edge arrows, the roster's place at the left edge, and the wing's shot sound.

## Allies, part 2

- A wingman escorting you over a surface can graze the ground when you dive at it (seeds 9, 13, 14 and 16 in the
  wing clearance test's setup, and 12 at a 5.2 s hold): toward a low spot the pull-up's clearance drops to
  `LOW_CLEARANCE`. PR 1's pull-up tuning, not the elites'; the test keeps seeds 4–7, which clear it.
- Right by reading but with no test of their own: a wingman's flares luring creatures and soaking enemy bolts
  (`lureCreatures`, `soakBolts`), a wing elite's live mines held to the item's `maxLive` (`dropMine`), and an ion
  storm slowing an elite's shield.
- One assertion is weak: "an enemy elite's flares answer a wing missile" accepts `m.lured || !m.active`, which a
  missile that simply hits also passes (its `flares` event check still makes the test mean something).
- Not checked in the browser: the elite tell (azure strobes and pulsing rim, the hot fins on an overdrive), the kit
  hardware on ally ships, the doubled chevron and the kit line under it, the roster's kit line, and the azure mines
  and lance beam.

## Allies, part 5

- `droneHeading` (render/drone.js) restates `stepDrone`'s fire conditions (a live target in range, you uncloaked) so
  the craft turns onto what it shoots at. It matches today, but no test ties the two together. A sim-driven test
  could assert the craft aims at the target exactly on the steps where the drone fires.
- `droneThrust` returns a new object each frame, and the module lookup in `droneHeading` builds a closure each frame.
  The ships loop in actors.js does the same, but both could write into reused state.
- The drone's station (7 right, 3 up, 6 back, in world.js) sits just outside the chase camera's view at rest, at 4:3
  and 16:9, so the redrawn craft shows mostly in turns. Pulling it in is a sim change and an owner call (the allies
  spec's call 16).

## Radar
- Short windows with a wing out: the left column (roster, radar, gauges) grows up under the centre message's lower
  lines (at 480 × 360, two lines of an arrival message with a two-ship wing). With four wingmen (`MAX_WING`, debug
  only today) it also reaches the status block's calls line. Allies parts 2–4 add roster rows (an elite wingman's
  kit line, the freighter's countdown), so this grows; if short windows matter, shrink the column there (the
  radar's floor, or a two-column roster).
- Pinned blips (the boss, missiles homing on you, beyond 800) lie where they are on your plane, held in at the rim,
  rather than always on the rim: a faded blip inside the disc can now be out of range (a boss 900 away and 45° up
  shows at 0.8). An owner's call to confirm in play.
- Wingmen are dots like the enemies, told apart by the ally colour alone. If play finds them hard to tell from a
  cyan-lit creature, give them a shape of their own (a small chevron).
- The empty disc and your chevron stay on screen once your ship is destroyed (the blips go). The overlay hides the
  aim and sight then (`.hud-svg.dead`); the radar could take the same `dead` class if it reads wrong in play.
- An edge arrow low on the left edge passes under the disc, as it already passes under the gauges. The disc is
  see-through, so it shows; if play finds it hidden, lift the arrows over the radar or inset them past it.
- A homing blip carries `filter: drop-shadow`, which repaints on each blink. Not measured with many missiles at
  once: if the frame probe shows it, drop the filter.
- The frame rate was compared only with the browser pane hidden (the app throttled it to 6–25 FPS either way); the
  radar's own update measured 0.03–0.07 ms a frame. A check on a visible window in a missile-heavy fight is still
  to make.

## Allies, part 3

- The patrol's cut shows on its route card as a `reward` line, so it wears the gain's gate colour and coin icon
  (`index.template.html`, `src/ui/route.js`). The text, "REWARD · −30% CREDITS", is the spec's; a cut could have a
  line kind and look of its own.
- `twistReward` truncates, so a cut smaller than one credit is −0. It is harmless (it adds to 0, and a sector always
  earns its 100 clear credits, so it never comes up), but `+ 0` or a sign-aware rounding would make it a plain 0.
- Not checked in the browser: the patrol's arrival line, its HUD tag, the card's reward line, and its wingmen coming
  down to a surface.

## Toughness cut

- `tests/toughness.test.js` counts hits against a damageable built as `addEnemy` builds one, with the matchups
  `hurt` uses; it never goes through `hurt` itself, so a change to the world's damage path (a ward, a breach, a
  shell) would not show in it. A world-level check (spawn each target in a sector sim, land seekers on it) would.
- The bar is scored in sectors 1, 6 and 10 for every target, though the relay first comes in sector 3 and the tender
  in sector 5 (both take 2 level-1 seekers there too). Scoring each from its own first sector would read truer.
- Not checked in play: the new hulls against the owner's own feel, an elite one (about twice the hits) and a shut
  barbshell included.

## Allies, part 4

- A warp before the freighter's jump pays and delivers, but its messages never show: the route screen hides
  `.message` and `show()` clears the timers. The wallet and carry are right; show the rescue on the route if it reads
  wrong in play.
- A raid group refused at `MAX_ENEMIES` is lost (wave groups wait in the queue), and raid spots skip `isClearSpawn`,
  so a raider could spawn in a rock. Rare; queue the raid with its wave if play shows it.
- The raid's AI draws come from the sim stream once it spawns (as any enemy's do), so a sector with a call flies
  differently from its arrival on; only a sector with none is pinned to today's.
- Wingmen have no keepApart or avoidance against the freighter, so they can fly through it.
- The left column grows with the freighter's roster line; see the Radar entry on short windows.
- Tests cover the freighter against bolts and a rammer only; missiles, mines, flak and a nova reach it through the
  same `foesOf`, untested on it.
- The spec's body still says 500/100 for the freighter's hull and shield; the Built notes say 220/60.

## Flares redesign

- Flares stay off the radar. A striking elite flare comes at you like a small missile but shows only in the world;
  decide whether the radar (or the missile warning) should show one striking you.
- A press when a missile is 100 u or less from dead ahead (about 1 s out) is too late: the flares leave the tail and
  cannot turn back in time (met from 120 u, with `FLARE_TURN` 6). Releasing a flare toward its threat, not
  straight back, would close it, but changes the look of the release.
- Test gaps: the player's last resort skipping a target in a sandstorm, and an elite's flare holding off a stormed
  (not cloaked) player, are untested; only the ground-target and cloak cases are.
- `takers` counts every live flare for each candidate threat (flares² × threats a step). It is cheap at 32 flares,
  but a per-step count kept as flares take and drop threats would make it linear.

## Bosses rework, part 4

- The far strafer (500 out) loses no hull in phase 3: the stream reaches 450, and its lobs come once a stream cycle
  (its maw is busy through the tell and the stream), so a stock shield refills between them. Phases 1 and 2 carry
  its band (41 and 97 a minute). The owner to decide whether hanging back should cost in phase 3 too.
- In phase 3 the lob's 3.5 s clock waits out the stream's tell and the stream, so it lobs about 9 a minute, not 17.
  Left so: the maw lights for one thing at a time.
- The strafer's hull lost a minute rises steeply: 27, 113 and 391 by phase. Phase 3's hits (a stream every 6 s and
  the lobs between) come under 3 s apart, so a stock shield never starts to refill. At the spec's lob gaps (6, 5, 4 s)
  it lost 0, 0 and 89. Softening phase 3 means the stream's damage or its cadence.
- A lob leaves the maw at the player wherever they are, so with the player behind it the lob flies back through
  its own body. Rare: its maw turns onto the player faster than one cruising round it at 260.
- An ovarch's clutch of eggs is still aimed at the player's true position while they are cloaked (`layClutch`, from
  before part 4); the stream and a born shoal now aim where it last saw them (`target`). The same fix fits it.
- The test that a still player's stream plane is "drawn from its own fork" checks only that two runs agree, which
  proves determinism, not which stream the draw came from.

## Bosses rework, part 3

- The cannon fires from the cap on the player's side of the fort's middle plane, and dips at most its droop (about
  11°). A player close beside the core and near that plane, needing a lower aim, gets a shell along the lowest aim it
  takes, which can miss them low. Picking the cap from the intercept's side of the plane would close most of that.
- A drum's hit box is a cube round the drum's sphere, as every round part's is: a shot just past the sphere at a
  corner of its box still hits the core.
- `fireCoreFlak` ignores `sendFlak`'s false (a full ordnance pool): the cannon's clock resets and that shell is
  lost, where a secondary's caller is told. Rare in a boss fight; hold the clock if play shows it.
- The ace's jinks also take it off its run at the turrets, so the harness's ace takes fewer turret bolts than before
  the cannon; the turret numbers in its table aren't comparable across the change.

## Consumables, part 4

- An elite's kit secondaries (seekers, flak, mines, the EMP, and their locks and warnings) read the player, not the
  enemy's side quarry: a decoyed elite flies at and shoots the decoy with its gun, but still locks and fires its
  kit at you while you are seen. It predates the decoy (an elite on a wingman does the same). A seeker launched
  within 250 of the decoy is turned for it. Sending kits at the side quarry would make the decoy draw them too; the
  locks and warnings would then need a side-quarry target of their own.
- The decoy's harmless pop is tested before the terrain test, as the foes' hits are, so a missile whose step clips
  a rise just before reaching a decoy held low goes off at the decoy, not on the ground. Cosmetic; the foes' hits
  share the order.

## Mines redraw

- `tests/mines-look.test.js` compares the mine's outline against its own `OctahedronGeometry(1.3)`, not the drop's
  real gem, so a change to the drop's shape in `render/pickups.js` would not reach it. Export the gem's geometry
  from `pickups.js` and test against that.
- The same file hard-codes the body's top shade (0.26, `MINE_DARK[1]`) and the bloom threshold (0.72, inline in
  `render/renderer.js`), so a retune of either does not reach the "under the bloom" check. Export both.
