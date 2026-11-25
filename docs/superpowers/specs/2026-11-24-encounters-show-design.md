# The encounters show: every variant, seen in action

Designed 2026-11-24, from the owner's review of the hangar's Encounters tab. **Approved by the owner on 2026-11-24,
with the designer's calls.** Each choice is marked *(Owner)* when the owner made it and *(My call)* when the designer
did; the designer's calls are gathered at the end, under "Calls the owner approved", each with what it costs if it is
wrong. Three PRs.

## Intent

The owner's words *(Owner)*:
- "We need to update the encounters tab, make it so user can click through each variant of each encountered thing."
- "Can we make it so whatever should be animated is shown as animated in the show? Like showing dart shooting,
  sniper shooting. Flak gun shooting, carrier having all guns, or shield, or launch bay, etc."
- "Also, clicking on an encounter forces the scroll to the bottom to show the card, I don't like that."

The why: an entry's card says what an enemy does in words. Seeing it do it (the sniper's cue then its beam, the flak
gun's bursts, the carrier's bays launching) teaches the fight faster, and each design and elite you have met is part
of what you know.

**The owner picked the approach** *(Owner)*: a real mini-fight, not a turntable with scripted firing loops. The game
runs a tiny scene of its own in the preview: the encounter fights a stand-in ship with its real behaviour and its real
effects, and neither side can die. So whatever is added later, such as the ovarch boss, animates with no script of
its own.

**Accepted from the designer's proposal** *(Owner)*:
- Previous and next arrows replace the 4 s auto-step.
- A variant is each design, and for a Ship also its elite version once you have met that role as an elite.
- The entry card moves up beside the model, so clicking a tile updates it in place and the page never jumps.

**What the code does today** (read for this design):
- **The tab** (`src/ui/dock.js`): the body holds the header, the tiles by section and, at its foot, the chosen entry's
  card (`drawEntry`). The side pane (`.dock-pane`, `minmax(280px, 34%)`) holds the preview canvas, filling it, and a
  caption at its foot.
- **The jump:** the `entry` click handler calls `body.querySelector('.enc-entry')?.scrollIntoView({ block: 'nearest'
  })` after `render()`. The card sits under every tile, so that scrolls the body to the bottom. `render` itself keeps
  `body.scrollTop` across redraws (and zeroes it on a tab change); the jump is that one call.
- **The auto-step:** `syncStepper` runs a `setInterval` of `DESIGN_STEP_MS` (4000 ms) while the tab shows an entry
  with more than one design; each tick bumps `step` and calls `updateModel`, which rebuilds the model through
  `preview.showModel(() => encounterModel(entry, step))`.
- **The designs** (`src/render/encountermodel.js`): `designLooks(role)` tries looks 0–31 and keeps the first look of
  each distinct `plan.design`. `encounterDesigns(id)` is 3 for a derelict (`SATELLITE_DESIGNS`), 1 for a structure
  (`STRUCTURES`: tank, pod, mast, silo), else that count. A boss's count is its host's designs only: its parts' designs
  (the carrier's turret twin or quad, its bay clam or slot) come from `bossParts`' own `fork('parts')` of the look, so
  the parts shown are whatever the host's first look happened to draw.
- **Elites** (`src/ui/dockmodel.js` `eliteBadge`): the card shows an Elite badge once `progress.elites[role]` is above
  0. The model never shows an elite. In flight an elite is its role's plan built with `buildShipMesh(plan, palette, {
  elite: true })` (wingtip strobes, a pulsing rim) and armed with a kit (`sim.armKit(e, planKit(rng, role))`).
- **The preview** (`src/render/preview.js`): its own `WebGLRenderer` (no bloom) and scene, a pivot that turns, its
  own `requestAnimationFrame` loop while started, and context-loss handling. Shop, Loadout and Encounters share it.
- **How the game draws a live sim** (`src/render/view.js`): `createView(sim, gfx)` builds the world (space or
  surface) and, under one `root`, the ships (`buildShipMesh`, the per-role `LOOKS`, `eliteLook`, the needlefin
  `createFins`), effects, ordnance, drone, flares, breach marks, aim lines, sites, domes and pickups. Its `frame`
  drains the sim's events into effects, poses the ships and drives the chase camera on `gfx.camera`, then calls
  `gfx.render()`. It assumes the game's `gfx`: one scene, one camera, the game renderer.
- **Staging fights:** `createSim` with no `sector` spawns nothing on its own (`phase: 'free'`). The tests stage fights
  that way: `arena()` in `tests/simkit.js` (a belt sim, rocks moved 50× away), `field()` in
  `tests/defenses.test.js` (a free surface sim, `spawnGround`), and the boss tests' `stageSim` and `pilot()` (an
  aim-and-fire bot in `tests/bosskit.js`). `sim.invincible` stops all damage to the player.
- **Between runs and mid-run the game's loop is paused** (`loop.setPaused(true)` in `src/main.js`): the dock's
  preview is the only thing animating while the dock is open.

## Goals

1. **Every variant one click away:** previous and next arrows step through an entry's variants. *(Owner)*
2. **No scroll jump:** clicking a tile never moves the page. *(Owner)*
3. **The show:** the chosen variant fights a stand-in in a tiny live scene of the game's own sim, with its real
   behaviour and effects. *(Owner)*
4. **Nothing per enemy to animate:** a new enemy, boss or structure shows in action with no show code of its own, as
   long as the sim can stage it the way its section already stages (a group, a ground target, a boss). *(Owner)*
5. **The dock stays smooth,** and the show never touches the real run or the saved progress. *(Owner: isolation; My
   call: the bounds below.)*

## Non-goals

- **Deaths.** Nothing in the show dies by the stand-in's fire, so a jelly bursting into spores, a boss breaking up
  and the drops a kill leaves (credit chips, consumables) are not shown. The exceptions are encounters whose dying is
  their act, and the ships an encounter launches; see "Health". *(Owner: neither side can die. A way to see deaths is
noted for later at the end.)*
- **Effects on the rest of a sector:** a relay's faster waves and a radar's sharper ground guns need the wave
  director, which the show does not run. They show their own looks (the dish turning, the emitters), and the card
  says the rest. *(My call)*
- **A city's dome** round a generator: the generator stands alone, its own deep shield taking the hits. *(My call)*
- **Sound.** The show is silent. *(My call)*
- **Changing any enemy's behaviour, numbers or plans,** the card's text, or the save.

## Anti-goals: failures even if everything works

- **A show that lies.** If an enemy behaves differently in the show than in flight, the show is wrong. Its fight is
  the game's sim, unchanged.
- **Per-enemy animation code.** A table that says "the dart fires here" would rot the first time the dart changed.
- **A show that touches the run.** A paused run's sim, its random streams, its score or the saved progress changing
  because the dock was open.
- **A dock that stutters.** The show is a garnish on a menu; it must never cost a smooth dock.
- **A card that moves under the pointer:** a tile changing position because the card above it grew.

## Constraints

- Three.js 0.170, plain ES modules, one esbuild file, `node --test`. No new dependencies.
- **The sim stays deterministic:** a sim's draws come from `createRng(seed).fork(label)`. The show's sim has a seed
  of its own, and the show's pilot draws no random numbers, so a show is the same every time it is staged.
- **Existing calls are unchanged:** every new sim option defaults off, so the run's sims, the backdrop and every test
  behave exactly as today. No enemy plan, palette or draw changes.
- **The game's renderers are reused,** not copied (see "Render reuse").
- **Encounters are UI-only** (`encounterfacts.js` is read only by the UI); the save stays `defeated` and `elites`,
  untouched by the show.
- **CHANGELOG `[Unreleased]` entries** in each PR that changes what the player sees (PRs 1 and 3). **Semver:** a
  **minor** bump: new, compatible behaviour, and nothing saved changes.

## Approaches

- **A. A real mini-fight, picked.** *(Owner)* The game's own sim stages the encounter and a stand-in, and the game's
  own renderers draw them. Everything the sim does shows, today's and tomorrow's.
- B. A turntable with scripted loops: muzzle flashes and beams played on the still model. Cheap, but every enemy
  needs a script, the scripts drift from the real fight, and reactions (a mimic waking, a veilwing unveiling) can't
  be faked well.
- C. Clips recorded from play. They go stale with every tuning change and need recording and storage of their own.

## The design

### Variants *(Owner: arrows, designs and elites; My call: the rest)*

- **The list** comes from a new pure module, `src/sim/encountervariants.js`, node-tested:
  `encounterVariants(id, elites)` → `[{ key, label, look, elite, design }]`, in order. `designLooks` moves into it
  from `encountermodel.js`. *(My call)*
- **What a variant is, by section:**

  | Section | Variants |
  |---|---|
  | Ships | Each design, in the order `designLooks` finds them; then each design again as an **elite**, once `elites[role]` is above 0. Dart: arrowhead, needle, crescent, then the three elite. |
  | Creatures | Each design (leech: lamprey, tick; jelly: bell, lantern; spore: pod, burr; mimic: boulder, split; needlefin, veilwing and barbshell: one each). |
  | Satellites | The derelict: each of `SATELLITE_DESIGNS` (bus, dish, boom). Relay and tender: one each. |
  | Ground | A ground role's designs (flak: twin, quad; generator: pylon, dish; hive: mound, spire; the rest one each). Tank, pod, mast and silo: one each. |
  | Bosses | Every combination of the host's design and each part kind's design: the carrier's hull × turret × bay (2 × 2 × 2 = 8), the dreadnought's hull × turret × vent (8), the leviathan's head × body × node (8), the ringfort's hub × ring × pylon × turret (16). |

- **Bosses' combinations** are found by scanning looks (as `designLooks` does) until every combination has a look, up
  to `BOSS_SCAN` = 512 looks, computed when the entry is first chosen and cached. A test checks each boss's count is
  the product of its kinds' design counts, so a combination the scan misses fails the test. *(My call)*
- **Their order** is a reflected (Gray) order: each step changes one thing, hull first, then the parts in
  `bossParts` order, so the owner sees what each click changed. *(My call)*
- **An elite variant** has the design's look, its strobes and rim, and in the show a kit drawn by
  `planKit(createRng(hashSeed('encounter show', id, key)).fork('kit'), role)`: fixed per variant, so the same elite
  comes back every time. *(My call)*
- **It is staged as the usual lone elite:** only the group's lead is kitted, as the director arms `group[0]`. A dart
  elite is a plain pack of three led by one kitted dart; a role that flies alone is just the kitted ship. The label's
  kit is the lead's. *(My call: the commonest elite in flight, from sector 4; an elite wave kitting the whole pack is
  rarer.)*
- **The label** names what is shown: "Needle", "Needle · elite" (in the show, "Needle · elite · rail driver,
  flares"), "Bulwark hull · twin turrets · clam bays". Design names are the plans' `design` strings, capitalised.
  *(My call)*
- **The arrows** sit in a bar under the model: `‹ label · 2 of 6 ›`. They wrap round. ArrowLeft and ArrowRight step
  too while focus is on the bar. With one variant the arrows are hidden but the bar keeps its height, so nothing
  shifts. A new entry starts at its first variant; a refresh (a purchase, a reset) keeps the one shown. *(My call)*
- **`DESIGN_STEP_MS`, `syncStepper`, `stopStepper` and the `stepper` interval are deleted.** *(Owner)*

### The layout: the card beside the model *(Owner: beside; My call: the sizes)*

- **Wide (over 820 px):** on the Encounters tab the main grid becomes `minmax(0, 1fr) minmax(360px, 44%)`. The body
  (left) holds the header and the tiles. The pane (right) becomes a column of three rows:
  1. **The model** (the show, from PR 3): `minmax(200px, 46%)`. The canvas fills this box, not the whole pane.
  2. **The variant bar:** the arrows and the label, replacing the caption on this tab.
  3. **The card:** today's `drawEntry`, unchanged in content, in a box that scrolls on its own (`minmax(0, 1fr)`).
- **At the dock's sizes:** at 1180 × 860 the pane is about 520 px wide with a 340 px model and a 370 px card; at
  1024 × 700, about 450 px wide with a 250 px model and a 260 px card; the tiles keep at least three columns.
- **A short window** (a main area under about 420 px tall): the model row shrinks first, down to 140 px, so the card
  keeps at least 120 px.
- **Narrow (820 px and under):** the pane stays first, as today. The tab stacks four rows: the model (`clamp(140px,
  28vh, 220px)`), the bar, then the card and the tiles sharing what is left half and half, each scrolling on its own.
  On a 390 × 844 phone that is about a 220 px model, a 240 px card and 240 px of tiles. *(My call: no hidden sheet or
  toggle; every part stays on screen.)*
- **The Shop tab keeps today's pane:** the canvas fills it, with the caption at its foot.
- **Clicking a tile** sets the entry, resets the variant, redraws, and scrolls **only the card's box** to its top. The
  `scrollIntoView` call is deleted. `render` already keeps the body's scroll and focus.
- **The ResizeObserver** watches the model's box on this tab (the canvas's host), so the preview sizes to it.

### The show *(Owner: a real mini-fight; My call: how)*

**The pieces** *(My call)*:
- `src/sim/show.js` (pure, node-tested): `stageShow({ id, variant, phase, ship, loadout, tuning })` builds the show's
  sim and returns `{ sim, step(dt), ended }`. It knows how each section stages, and nothing about drawing.
- `src/sim/showpilot.js` (pure, node-tested): the stand-in's controls each step, from the sim's state alone.
- `src/render/show.js`: draws a staged show into the preview, using the game's renderers (see "Render reuse"), with
  the show's camera and, for ground entries, a patch of ground.

**The stand-in** *(My call)*: **your ship as it would launch**, your current ship with the dock's armed loadout (the
draft, so a Loadout change shows), at your item levels, with the live tuning.
- **It fights back,** so reactions show: hits unveil a veilwing, a close pass wakes a mimic, missiles meet an elite's
  flares, a strafer's shield flashes.
- **The pilot** is a small general bot, not a script per enemy. It holds fire for the first `OPENING` (3 s) while it
  closes, so an opening reads (a mimic lying still, a veilwing veiled, a barbshell shut). Then it keeps the target at
  an engage range (fliers 60–120; a boss its first standing guard, then its hull, as `tests/bosskit.js`'s `pilot`
  does; a ground target in passes over it), fires its primary when on target and its selected secondary every few
  seconds.
- **Its modules,** at the obvious moment: flares when an enemy missile is closing or a leech is latched on, repair
  below half hull, overdrive and the drone while engaging. It boosts to shake a latched leech. It never cloaks, since
  a cloak stops the encounter firing.
- **A lent weapon:** where an encounter answers only a weapon the loadout lacks, the show lends it for that entry,
  from a small table: point defense gets a stock seeker in the first secondary slot when the loadout has no missile
  or mine. *(My call)*

**Health: both sides take damage, and neither can die** *(Owner: neither dies; My call: how)*:
- **A hull floor:** `createDamageable` gains an optional `floor` (a share of the hull); `applyDamage` never takes the
  hull below it and never reports the ship destroyed while it holds. Default 0, so every existing ship is unchanged.
  Shields still break and refill, hits still flash and spark, and every reaction to a hit (an unveil, a shield's
  nova) still fires.
- **The floors:** the stand-in and every ship staged as the encounter at 25% of its hull, which also lets an elite's
  repair start (it starts at half). A boss's parts at 25%, so the guards stand and its armour stays on. A boss's hull
  just above the bottom of its chosen phase's band (see "Bosses"). A structure (mast, silo) gets the same floor on its
  `hp`. *(My call)*
- **What the encounter launches is not floored:** the carrier's fighters, the spores a leviathan's tail sheds or a
  hive sends, a jelly's spores. They die to the stand-in's fire as in flight. Otherwise the carrier would stop
  launching once `CARRIER_FIGHTERS` (6) fly, and its faster launches in phases 2 and 3 would never show. The pilot
  shoots a launched ship that closes within 150 units, else its usual target. *(My call)*
- **Where dying is the act,** it plays, and the show restarts `SHOW_GAP` (2 s) after: a rammer charging and blowing
  up, spores popping or withering, a tank or pod row going up in its chain, a derelict cracking open (and leaving its
  drop), a fin, leech or spore burning on the stand-in's flare. *(My call)*
- The builder lists every `destroy(` path in `world.js` in PR 2 and says which the floor stops and which is an act.

**Staging, by section** *(My call)*: each section stages its encounter the way the sim already brings it in, at the
variant's look, so the design is exact.

| Section | Staged as |
|---|---|
| Ships and creatures | `sim.spawnGroup(role, pos, Infinity, heading)` with the variant's look: darts as their pack of three, needlefins as a shoal of six, the rest alone. An elite variant is armed with `sim.armKit`. |
| Satellites | Relay and tender: `sim.spawnEnemy` in space, moored as in flight. The derelict: one rock of its design in the bare field (below). |
| Ground roles | A bare surface, `sim.spawnGround(role, 0, 0, look, { objective: false })` on its levelled centre. |
| Tank, pod, mast, silo | `sim.placeStructure`: a tank or pod as a row of three (as in `LAYOUTS`' rows), a mast or silo alone. |
| Bosses | `sim.spawnBoss(pos, role)` with the variant's look, then its phase set (below). |

Four entries need something beside them: the **spore** comes as a brood of three (`BROOD`), as from a dying jelly;
the **shield drone** with a dart pack it wards, since alone it does nothing; the **barbshell** with one rock in
its bare field, big and near enough for `findPerch` to clamp it there (it is staged with no position, as `spawnGroup`
already does for it); **point defense** with its lent seeker.

**The sim's new seams** (PR 2; each off by default) *(My call)*:
- `createSim({ ..., bare: { rocks } })`: a sim with none of its sector's surroundings. In space: no asteroid field,
  derelicts, hulks or bodies (so no star heat or pull), only the given `rocks` (`{ pos, radius, satellite }`, a
  derelict when `satellite` names a design). On a surface: no props, hazards or landmark, and the ground levelled at
  the centre as a site's pad is. Nothing spawns, as with any free sim.
- `sim.placeStructure(kind, x, z, yaw)`: one structure on a site of its own (its pad and the piece), placed as
  `placeStructures` places a site's pieces, so `createSites` draws it unchanged.
- **A look for groups and bosses:** `spawnGroup(role, position, limit, quaternion, look)` and `spawnBoss(position,
  role, look)` take an optional look. Today both draw it from the sim's stream (`rng.int`), so the show could not
  pick the variant's design. Omitted, they draw it as today, and the run's draws are unchanged.
- The hull `floor` above, and the same floor on a structure's `hp` (`hurtStructure`).

**Framing: the camera** *(My call)*:
- **Fliers** (ships, creatures, satellites): a pair camera. It looks at a point weighted toward the encounter (its
  group's middle) and pulls back until the encounter's group, and the stand-in while it is within 8 group radii of
  it, fit with a margin. It is smoothed so it never jerks, and its direction turns slowly round (today's
  `TURN_SPEED`), so the model is still seen from every side. A sniper far ahead stays framed, its beam running out of
  frame toward the stand-in.
- **Bosses** (the leviathan at about 10 units with a long body, the ringfort at 55–65, the carrier fighting at 420
  range): a stand-in of 3 units next to them would be a speck. So the game's own chase camera (`createChaseRig` and
  `updateChaseCamera`, at the game's field of view) rides behind the stand-in, which keeps the boss in its nose: the
  owner sees the boss as they do in flight.
- **Ground:** a fixed three-quarter view from above, centred on the structure, framing the airspace the stand-in's
  passes cross. Under it, a disc of the real terrain about 1.5 times that wide, drawn with the surface's own chunk
  builder, its edge fading into the pane's background by a short fog.
- **The opening:** for the first `OPENING` seconds every camera starts close on the encounter and slowly orbits it,
  as the turntable does today, then eases out to its framing. That keeps a clear look at the model.

**Bosses: phases** *(My call)*:
- **A phase stepper** for bosses only: three buttons, "Phase 1 2 3", under the variant bar, from PR 3. Phase 1 by
  default.
- **Staging a phase:** the show sets `boss.phase` and puts its hull at the top of that phase's band (`BOSS_PHASES`'
  `at`), floored at the next band's `at` plus 0.02 of its hull (phase 3, whose band runs to 0, at 0.05). The floor
  sits above the line because `bossPhase` counts `fraction <= at` as the next phase. So the boss fights in that phase
  for as long as it shows, and never dies: the carrier's faster
  launches, the dreadnought's double pass, the leviathan's tail spores, the ringfort's faster rings, then its locked
  rings and mines.
- Changing the phase, like changing the variant, restarts the show.

**Lifecycle** *(My call)*:
- **The show restarts** from the same seed every `SHOW_LOOP` (40 s), so one-time openings (a mimic waking, a veilwing
  first veiling) come round again; `SHOW_GAP` after an act that ends it; and on a change of entry, variant or phase.
  The same seed and the pilot's lack of random draws make each restart the same scene.
- **It runs only while** the dock is open, the Encounters tab shows, an entry is chosen, the page is visible and the
  preview has a size and a live context. Otherwise it is stopped.
- **Leaving the tab or closing the dock disposes of it** (its sim and its meshes); it is staged afresh on return.
- **A lost context** stops it; on restore it is staged afresh.
- **The seed:** `hashSeed('encounter show', id, variant.key, phase)`.

**Isolation** *(Owner: never touch the run; My call: how it is held)*:
- **Its own sim,** from its own seed: every stream it draws is a fork of that seed, never the run's.
- **Its own events:** the show's renderer drains them. Nothing reaches `main.js`, the HUD, the audio or the run, so
  its `defeated`, `elites`, score and drops go nowhere.
- **No progress:** `stageShow` takes the ship, loadout and tuning by value. It is never handed progress, storage or
  the run.
- **No shared scene:** it draws through the preview's own renderer, scene and camera, never the game's `gfx`.
- **Proved by a test:** a run's sim stepped alone, and the same sim stepped with a show's sim stepped between each of
  its steps, end in identical states. That catches any module-level state the two might share.

**Mid-run** *(My call)*: the dock opens over the pause screen on the Loadout tab, with the game's loop paused, as
today. Switching to Encounters runs the show beside the paused run. The run is untouched; Resume closes the dock and
disposes of the show. The tiles include this run's defeats, as `openLoadout` already merges them, and the stand-in
flies the loadout that will apply at the next sector.

**Frame cost** *(My call)*:
- **One sim step per fixed 1/60 s,** through the game's `advanceAccumulator`, at most 2 a frame, so a slow frame
  never snowballs.
- **The bounds:** the show's sim step under 1 ms and its render under 4 ms, at most 150 draw calls (the ringfort with
  every part is the worst), and the dock holds 60 fps. The builder records the step time, render time and draw calls
  (`renderer.info`) for the three heaviest entries in PR 3.
- **No bloom:** the preview draws with no bloom composer, as today, so glows look a little flatter than in flight.
- **Shaders compile when a show is staged,** with `renderer.compile`, so the first shot doesn't stall a frame.

### Render reuse: the seam *(My call)*

`createView` assumes the game's `gfx` (one scene, one camera, the bloom composer) and builds a whole sector's world.
The show needs only the part that mirrors the sim's actors. So:

- **`src/render/actors.js`, cut out of `view.js`:** `createActors(sim, root)` owns the ships (`addShip`,
  `removeShip`, the `LOOKS`, `eliteLook`, the fins), the effects, ordnance, drone, flares, breach marks, aim lines,
  sites and domes, and the handling of every event they draw. It returns `beforeStep()`, `sync(dt, alpha, time,
  camera, heightPx)` (drains the events, draws them, poses the ships and returns the events), `poseOf`, `effects` and
  `dispose()`.
- **`createView` composes it:** it keeps the world (space or surface), the landmark, hazards, gate, pickups, speed
  streaks, warp tunnel, chase camera, the precompile and `gfx.render()`, and handles the events left to it (the gate,
  pickups). The game draws exactly as before.
- **The show composes the same pieces:** `createActors` on its own scene, plus `createAsteroids` and
  `createSatellites` when its bare field holds a rock, plus the ground patch for a ground entry.
- **The ground patch:** `surface.js` exports its chunk builder (or a small `groundPatch(terrain, x, z, radius,
  colors)` made from it), so the patch is the real terrain.
- **The preview** gains `play(show)`: in place of its pivot it draws a scene that `show` brings (`{ scene, camera,
  frame(dt, width, height) }`), keeping its own renderer, sizing, loop and context handling. `start`, `stop`,
  `resize` and the status work as today.

## Delivery

Three PRs, in order. *(Owner: PR 1 first, the show after; My call: the split of the show.)*

1. **The layout and the arrows.** The variant list (`encountervariants.js`, with elites and bosses' combinations),
   the arrows and bar, the card beside the model, the narrow layout and no scroll jump, with today's still turning
   model. The still model shows the variant: `encounterModel(id, variant)` builds from its look, and an elite variant
   carries its strobes (the preview calls an optional per-frame `userData.animate(t)` on a model, which drives
   `setElite`). `DESIGN_STEP_MS` and the stepper deleted. Tests: the variant lists (every boss's count is its
   product, elites appear only once met, the order changes one thing a step); the dock's tile click leaves the body's
   scroll alone. A CHANGELOG entry under Changed.
2. **The show's sim.** `bare`, `placeStructure`, the looks on `spawnGroup` and `spawnBoss`, and the hull `floor` in
   the sim; `show.js` and `showpilot.js`. Node
   only, nothing on screen. Tests:
   - **every encounter in `ENCOUNTER_IDS`, at every variant, stages,** so a new encounter that the sections' staging
     can't bring in fails here;
   - **every one acts** within 20 s: at least one event from its kind of act (a shot, beam, missile, mine, burst,
     shock ring, launch, latch, unveil), or for one with no weapon (a mast, a silo, a generator, a radar), the
     stand-in's hits on it;
   - **nothing staged dies** but by its act, and a boss never dies in any phase; what an encounter launches (fighters,
     spores) may;
   - **the same staging gives the same states** step for step;
   - **the isolation test** above;
   - **a boss stays in its staged phase** for 30 s;
   - **the existing suite is unchanged,** since every new option is off by default.
3. **The show on screen.** `actors.js` cut out of `view.js`; the preview's `play`; `render/show.js` with the cameras,
   the ground patch and the lifecycle; the phase stepper. The Encounters tab shows the show in place of the still
   model, and the still model's code goes: `encounterModel`'s builders, the `animate` hook, and `partPoses` if
   nothing else calls it then. The frame costs recorded in the PR. A CHANGELOG entry under Added.

The ovarch boss, when it lands, needs no show work: it is staged by `spawnBoss`, and its variants come from its
plan's mounts like the other bosses'.

## Left to the builder

- The pilot's exact ranges, timings and aim, within the rules above.
- The pair camera's weighting, margin and smoothing, and the ground view's angle and distance.
- Where the stand-in starts and where each encounter is placed, so the opening reads.
- The lent-weapon table's form.
- Whether the actors seam lands in PR 3 or, if PR 3 grows large, its own PR just before it.
- Anything marked *(My call)*, changed with a ledgered reason.

## Calls the owner approved

Decided by the owner and not repeated here: a real mini-fight; neither side dies; arrows in place of the auto-step;
designs and met elites as variants; the card beside the model with no scroll jump; the layout fix first.

**For later, if the owner wants them** (not in this design; neither blocks it):
- **Deaths:** under "neither side can die", the show never shows a jelly bursting into spores, a boss breaking up, or
  the drops a kill leaves (consumables included). A "Finish it" button could let the stand-in's fire kill the
  encounter once, then restart the show.
- **Sound:** the game's sounds, played quietly while the show runs.

**The designer's calls,** approved with the document on 2026-11-24, each with what it costs if it is wrong:

1. **Bosses' variants are every combination** of hull and part designs, in an order that changes one thing a step
   (the ringfort has 16). *If wrong:* the owner clicks through many near-twins; the fix is per-kind steppers in place
   of one list, a UI change in PR 1 only.
2. **An elite variant per design,** with a fixed kit drawn per variant. *If wrong:* six dart variants where one elite
   would do, or a kit the owner never sees; either is a change to the variant list alone.
3. **The stand-in is your ship and draft loadout, and fights back,** with a small general pilot. *If wrong:* a weak
   loadout makes a dull show; the fix is a fixed show loadout, a one-line change in `stageShow`.
4. **A lent seeker for point defense,** from a small table. *If wrong:* one table entry; without it point defense
   shows nothing.
5. **Health by a hull floor** (25%, a boss at its phase band), not by resetting hulls or applying no damage. *If
   wrong:* a hull sitting low after a while; nothing shows hull bars, so nothing reads wrong. No damage at all would
   have lost every hit reaction.
6. **Where dying is the act, it plays and the show restarts** (rammer, spores, tank and pod rows, derelicts, a lured
   fin). *If wrong:* those entries would show nothing of their act; the fix would be the floor on them too.
7. **Four staging extras:** a brood of spores, a shield drone with darts to ward, a barbshell with a rock, point
   defense's seeker. *If wrong:* small data rows, not scripts; the owner may want the drone shown alone.
8. **Cameras:** a pair camera for fliers, the game's chase camera for bosses, a fixed view over a ground patch, each
   opening close on the model. *If wrong:* framing reads poorly for some entry; a camera change in PR 3 alone.
9. **A phase stepper** for bosses. *If wrong:* one more control to remove.
10. **The show restarts every 40 s,** after a self-ending act, and on any change; it stops whenever it is not seen
    and is disposed of on leaving the tab. *If wrong:* a restart cuts a long act short, or a return to the tab costs a
    moment to stage; both are constants.
11. **Isolation by its own seed and sim,** events kept in the dock, proved by an interleaving test. *If wrong:* a
    shared module state the test misses; the test is the guard.
12. **Mid-run the show runs beside the paused run** and flies the next sector's loadout. *If wrong:* the owner may
    want the show off mid-run; a one-line gate.
13. **The frame bounds:** under 1 ms a step, under 4 ms a render, at most 150 draw calls, at most 2 steps a frame,
    no bloom. *If wrong:* a slow machine stutters in the dock; the fix is a smaller pixel ratio or fewer effects in
    the show.
14. **The render seam:** `actors.js` cut out of `view.js`, and the preview's `play`. *If wrong:* the refactor risks
    the game's own drawing; it is a move of code with the game's behaviour unchanged, and PR 3 checks the game in
    play.
15. **The layout:** a 44% pane on Encounters with the model, bar and card stacked; on a narrow window, all four rows
    on screen with the card and tiles sharing the space below the bar. *If wrong:* a cramped card on small screens;
    CSS only.
16. **Three PRs,** the show's sim apart from its drawing. *If wrong:* PR 2 is not something the owner can feel;
    it could fold into PR 3 at the cost of a larger review.
17. **Semver:** minor.
18. **Launched ships are not floored** (the carrier's fighters, spores), and the pilot shoots one that closes. *If
    wrong:* the show fills with fighters; a floor on them would stop the carrier launching at 6.
19. **An elite variant is the usual lone elite,** its pack's lead kitted. *If wrong:* the owner expected a whole
    elite pack; one line in staging.
20. **A boss's floor sits just above its band's line** (0.02 of its hull over the next band's `at`; 0.05 in phase
    3). *If wrong:* nothing visible; it only keeps the boss in its phase and alive.
21. **The show is silent,** and **deaths are left out** under the owner's rule; both noted for later above. *If
    wrong:* a later addition, not a rework.

## Built: PR 2

The show's sim, in node only. `src/sim/show.js` (`stageShow`, `OPENING`, `SHOW_LOOP`, `SHOW_GAP`, `FLOOR`),
`src/sim/showpilot.js` (`showControls`) and the sim's seams; tests in `tests/showsim.test.js` and
`tests/show.test.js`. Every new option is off by default, and the existing suite passes unchanged.

**New rulings** *(My call, while building)*:
- **Two seams beyond the list above.** `sim.makeElite(e)` is the director's lone-elite step (`elite`, and
  `ELITE_HULL` times the hull and shield), now used by the director too, so the show's elite is the one in flight;
  its kit is still armed by `sim.armKit`. `sim.updateBossPhase()` runs the sim's own phase change, which the show
  calls after putting the hull at the top of the band. Setting `boss.phase` directly, as written above, would have
  skipped what a phase sheds as it begins: the ovarch's plates in phase 3.
- **The floor is the damageable's,** so it holds on every path that takes hull: `applyDamage` and the guard's tear
  (`tearHull`) both go through `loseHull`. The show sets `dmg.floor` on what it staged after spawning; nothing else
  ever sets it.
- **A structure is floored unless it goes up:** mast and silo, whose `STRUCTURES` entry has no blast, at 25%; a tank
  or pod row is free to chain, since that is its act.
- **`placeStructure` joins the site whose pad it stands on, else opens its own** at the ground's height there, paved
  as the first `LAYOUTS` kind that stands that structure (an outpost for a tank, mast or silo; a nest for a pod). A
  row of three shares one site, so no pads are drawn over each other; the show places it from its middle out, so the
  site opens on the bare surface's levelled centre. It stands on the ground as it is.
- **A bare field's rocks** tumble about the up axis at 0.1 rad/s (inside a derelict's own 0.04–0.2), as variant 0. A
  bare sim with a sector is refused.
- **The ground is ice:** dry, and gentle enough to pass low over. Over the rocky biome the stand-in scraped its
  floor on the hills within 4 s.
- **Where things stand:** the stand-in at the origin heading -Z in space; over the ground 420 out and 90 up, heading
  in. Fliers 300 ahead (a mimic then wakes at its 130 just after the opening, at about 3 s; at 220 it woke at 1.6 s);
  a relay or tender the same way, by `spawnGroup`, whose lone path is the `spawnEnemy` the table above names, moored
  where it spawns; a derelict of the middling radius 160 ahead; the barbshell's rock 40 in radius,
  340 ahead (inside `PERCH_RANGE`); the shield drone with a dart pack of the first dart design, 25 behind it; a brood
  of spores in a ring 8 apart.
- **The barbshell's rock can break** under the stand-in's misses (at about 23 s), and the barbshell goes loose, as it
  does in flight. Kept: it is the sim's real reaction, and the show restarts at 40 s.
- **The pilot keeps no memory:** its velocity says whether it is on its way in or out, so asking it twice changes
  nothing. A flier is kept 60–120 past its radius (a boss's target 60–220): inside the near end on the way in it
  breaks off sideways, on the way out it flies on to the far end, then turns back in. A ground target is passed over:
  in at it firing, past it inside 120 and out to 420 climbing back to 90 over the ground. Over a surface it climbs
  when under 25 over the ground under it or along its course 1–2 s on. It fires its primary within 450 and 0.97 (a
  cosine) of its nose after the opening, holds its secondary for 1.6 s of every 5 s, and presses a wanted module every
  0.5 s. `OPENING` lives in `showpilot.js`, since the pilot is what holds fire; `show.js` exports it too.
- **`ended`** is `SHOW_LOOP` after staging, or `SHOW_GAP` after every ship, structure and rock staged at the start is
  gone.
- **The lent-weapon table** is `LENDS[id] = { answers, lend }`: point defense answers seekers, swarms, penetrators
  and mines, and lends a level 1 seeker. It asks of the secondary the stand-in fires, not the loadout: the pilot
  never selects, so it fires the first armed one, and a seeker in a second slot behind a lance would never fly. Then
  the seeker goes in the first slot.
- **What the tests count as an act,** always the encounter's own (its role's ships, or a boss's parts; never a
  shield drone's darts or a launched fighter): an event of its weapons, launches and contacts (the list in
  `tests/show.test.js`) sent by its id or starting at it; a launch, a spawn whose parent it is (a hive's spores); it
  showing itself (a veilwing unveiling); a needlefin shoal's run and a shield drone's ward (their `shoalRun` and
  `ward` events); for an encounter with no weapon (generator, radar, relay, mast, silo), the stand-in's hits on it; for one
  whose act is to die (rammer, spore, tank, pod, derelict), its death. A hit on the stand-in is not counted: it may be
  the ground's or a rock's.

**Every `destroy(` in `world.js`, and what stops it** (lines as this PR leaves it):

| Where | What | In the show |
|---|---|---|
| `skipWave` (703), `raze` (1285) | the debug keys | never called |
| `burnOnLure` (1110) | a lured fin, leech or spore burning on a flare | an act: not floored (no hull damage) |
| `tearHull` (1595) | a guard's tear on its boss | the boss's floor stops it (guards are floored too) |
| `updatePhase` (1606) | what a new phase sheds | at staging only (the ovarch's plates in phase 3); a floored boss keeps its phase |
| `bossDown` (1614) | the parts go with their boss | never: the boss's floor holds |
| `hurt` (1661) | every hit, blast, crash and the star's heat | the floor stops it |
| `drain` (1675) | a latched leech's drain | the stand-in's floor stops it |
| `stepCreatures` (2407, 2409) | a spore popping on the hull or withering | an act |
| `detonateRammers` (3001) | a rammer's blast | an act |

Besides `destroy(`: `shatter` breaks a rock or derelict (the derelict's act; the barbshell's rock, above), and
`structureDown` comes only at no hp left, which the floor stops for a mast or silo and which is a row's act.

**Measured** (node, this machine): a show's step costs 0.01–0.05 ms, the carrier's the most.

## Built: PR 3

The show on screen. `src/render/actors.js` (`createActors`), cut out of `view.js`; `src/render/show.js`
(`createShowView`); the preview's `play`; `groundPatch` in `surface.js`; the phase stepper in the dock. The still
model is gone: `src/render/encountermodel.js`, the preview's `showModel` and `animate` hook, and `partPoses` (nothing
else called it). Tests in `tests/actors.test.js` and `tests/showview.test.js`. The split was checked faithful by
hashing the game view's whole scene, frame by frame, before and after, over nine shows, a space sector, a city and a
rocky surface, and the warp: the hashes matched.

**New rulings** *(My call, while building)*:
- **The actors' frame is two calls, `sync(dt, alpha, time, camera)` and `draw(dt, camera, heightPx)`,** not the one
  `sync` above. The game places its chase camera between posing the ships and turning the camera-facing effects to
  it, so one call would have drawn those effects facing last frame's camera. `heightPx` moved to `draw`, the only
  call that uses it. The breach marks are synced in `sync`, with the camera as it was, exactly as before.
- **The actors live in a group of their own** (named `actors`) under the root, and the seam gains `meshOf(ship)` (the
  view's pickup sparks and the warp ask where the player is drawn) and `soloPlayer()` (the warp hides all but the
  player's ship). The view's own events are the gate's and the pickups'; every other event is the actors'.
- **The preview's `play(make)` takes a function that stages a show,** not a show: a restored context stages afresh by
  calling it again, and a `clear` or `show` disposes of the one playing. It hands `make` its `compile(scene, camera)`
  (the renderer's), and the show the canvas's size in device pixels. A `setView` leaves a show alone: it has its own
  camera, and restaging it on every tab change built a show only to throw it away.
- **The show compiles every stage, a restage too,** and builds the new stage before the last one goes: disposing of
  the last first released the shaders the two share, so each show coming round recompiled them mid-show.
- **The ground patch is drawn first of everything see-through** (`renderOrder` -10, under the smoke's -1). It is
  see-through only at its fading edge, and the effects write no depth: sorted among them by its chunks' far-off
  centres, a chunk drawn after an effect painted over it.
- **A pickup's sparks start where the player is drawn this frame,** not the frame before: the view's own events are
  handled after the actors' `sync` has posed the ships. The one place the split moved, not only cut.
- **The pair camera frames the group's lead,** the first of the staged group still flying, not the whole group: a
  pack breaking away spread so wide that a dart was a speck. Its wingmates pass through the lead's frame. A boss is
  framed whole, as are structures and a derelict. The look point follows its target with no lag (it closes a
  decaying error, so a change of what is framed eases rather than jumps), and the stand-in, within 8 group radii,
  pulls the look point 0.3 of the way toward it.
- **The boss's chase camera is aimed at the boss,** from the stand-in, not along the stand-in's heading: on the
  pilot's outward legs the heading points away and the boss left the frame for seconds. It is the game's own
  `updateChaseCamera`, at its field of view.
- **The ground view** frames 45 units round its target from up 38°, on the side the stand-in comes in from. The patch
  reaches 1.5 times that and **fades out by its alpha, not by fog:** the preview's canvas is transparent, so a fog
  colour could never match the pane behind it. It is built once per show view, not per restage.
- **The show's scene wears the preview's own lights** (`previewLights`), so a ship lit in the show matches it in the
  Shop tab.
- **The phase stays across variants** and goes back to 1 on a new entry. The stepper is a row under the variant bar,
  empty and hidden for anything but a boss.
- **"While the page is visible" is the preview's own animation frame:** a hidden page gets none, so the show does not
  step. No `visibilitychange` listener.
- **Closing the dock clears the preview,** so a show is disposed of rather than left waiting; leaving the Encounters
  tab disposes of it as the next tab's ship takes its place.
- **The derelict's still-model test** became a staging test (its rock's radius), the still model being gone.

**Measured** (the built game in the desktop app's browser pane, 1180 × 860, the preview about 340 px tall; each
entry's show played for 30 s at a steady 60 frames a second; CPU milliseconds a frame, average / worst):

| Entry | Step, sync and camera | Render (CPU) | Draw calls |
|---|---|---|---|
| Dart¹ | 0.46 / 1.10 | 0.29 / 2.50 | 18 / 22 |
| Flak gun | 0.13 / 1.00 | 0.08 / 8.80 | 14.5 / 25 |
| Carrier | 0.18 / 2.70 | 0.17 / 2.90 | 56.7 / 87 |
| Ringfort, phase 3 | 0.19 / 1.30 | 0.22 / 3.70 | 63.5 / 72 |
| Ovarch | 0.16 / 1.00 | 0.14 / 7.40 | 37.6 / 45 |

All inside the bounds on average (a step under 1 ms, a render under 4 ms, at most 150 draw calls). The worst frames
are the staging frame (its shader compile) and a garbage collection. The render column is the CPU's submission, not
the GPU's time; the pane was hidden behind the conversation, so its frame rate could not be read off the screen.
¹ Measured before the steady pump, at the hidden pane's own slow frames, so most of its frames took two steps.
