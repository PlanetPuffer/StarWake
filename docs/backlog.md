# Backlog

Findings that reviews graded minor and deferred, kept here until they are fixed. Each was true when recorded;
check it still is before working on it. When one is fixed, delete its line in the PR that fixes it (the PR names
it), and add new deferred findings here in the PR that defers them.

## A breach on a wingman the Bloom has taken

- **No ring shows on it** (src/render/actors.js marks `sim.enemies` only, and a turned mate stays in `sim.wing`): the
  breach works, but the player cannot see it. It threw until Bloom incursions' PR, so it was never seen.

## A smoother jump between sectors

- **The picture sometimes stops for 0.2 to 1.1 s with the page idle**, about once in ten jumps in headless Chrome, in
  the tunnel and in a sector's first seconds; main did it before the jump was changed. Not known whether a player's
  Chrome does it, nor what the GPU is at. `node tests/tools/jumpframes.mjs --jumps 18 --late 90` shows it.
- **If making the next sector throws, the game stays in the jump** (src/render/jump.js `land`, src/main.js `arrive`): no
  key leads out of the mode. It takes another fault to get there.

## Aimed guns, part 1 (the pivots and the bosses)

- `render/actors.js` poses each ship's mounts with `ship.pivots.forEach((p, k) => …)` in the frame loop: a closure
  per ship per frame, where the rest of that loop allocates nothing. A plain `for` loop avoids it.

## Aimed guns, part 2 (the ground guns)

- Some of `tests/groundguns.test.js`'s bounds are one-sided. The battery's and point defense's turn rates are checked
  only by how soon they first fire, not step by step as the flak gun's and the tower's are. The flak gun's "holds
  fire until on aim" checks the first shot's time, not that every shot is within ON_AIM.
- `tests/defenses.test.js`'s flak dead-on test ("puts every shot on a still player") runs close to its edge on a
  quad. Its outer barrels sit about 2.8 to the side of the mount's centre, against a player radius of about 2.84; the
  hit radius (0.9 of the radius plus the bolt's) still takes them. Test the miss against the hit radius instead.

## Aimed guns, part 3 (the gunboat, the launch tubes, the drone)

- The bosses' turrets and batteries and the ground guns still turn in the AI's pass, before
  their ship moves, so a boss turning under them carries their barrels a little off their aim by the time they fire.
  It is well under a player's width at a boss's turn rates. Move them to `aiGuns` (ai.js), as the gunboat's domes are,
  and re-pin the traces that moves.

## Gunboat cover (the belly dome)

- **Settled (Owner, 2026-11-26: keep as built): the arena's last close-in hit, and the far-off rise.** With the
  belly dome and domes at 3 / 2.5 rad/s, a gunboat circling close in the arena set-up lands 6.2 hits in 40 s against
  the old 7.5 (the belt set-up is back to 7.5). Only domes near 6 / 5 close it, and those push far-off hits up further.
  Far off, it already lands 15 to 30% more than the old game and 15 to 50% more than before this change. The numbers
  are in the aimed guns spec's "Built: gunboat cover".
- The deck domes' lines of fire cross the deck when they elevate below about -3° (their floor is -20°), and the bridge
  up to 24° up, on both designs (measured on 40 plans). Bolts never hit their own ship, so it only shows. Raise the
  deck domes' floor to about -2°, now that the belly dome covers below, and hold fire while the bridge masks a dome;
  test both as the belly dome's test does.

## Bosses rework, part 2 (the leviathan)

- The coil band ("at least as much hull to the body and the cloud in phase 3 as in phase 2") holds near zero, 0.3
  hull a minute against phase 2's 0.1: a drifter circles the coil and hardly meets its body or cloud, nor in phase 2.
  The owner to decide whether the band should require more, or measure a pilot that holds a line through the coil.
- A drifter's hull comes mostly in phase 3 (12, 40 and 112 a minute by phase): its bite and spit come in bursts a
  stock shield refills between. The owner to decide whether phases 1 and 2 should cost more.
- The body's shove (`lash` in `world.js`) is added before the rocks and hulks are pushed out, so a player shoved
  into a hulk also takes its crash (about 18 more), as a bite's shove already does. Left as the bite has it.

## Planets, part 2 (formations)

- Owner to decide: an ocean surface with a run's real clearings (start, landmark, sites, spots) can land 14
  formations (sector 6, seed 11; the other biomes land 17 or more), under the 15 the count test asks with empty
  clearings. Lower the ocean's floor, or give the sea more room.
- Owner to decide: in a dry biome both groups score the same ground, and the strict `>` in `proposal`
  (gen/props.js) keeps the first in the drawn order, so the ground never picks the group: it is a coin flip.

## Routes, part 2 (twists)

- Balance to watch: an elite wave has fewer kills, so less score for its reward to multiply; an ace can take its role
  past `WAVE_CAP`.

## Routes, part 1

- Left as its own piece of work (needs a main.js harness): no test covers closing the page on the route screen:
  `finishRun` banking the cleared sector on `pagehide` (src/main.js) is wiring the unit tests do not reach.
- Left as its own piece of work (main.js audio wiring): on the route screen the engine and boost sound stay at the values
  of the gate crossing while the picture is at full boost.

## Surfaces: ground detail and props (PRs #24, #25)

- The spec's `gfx.compile` test for the ground detail became string checks: compiling needs a WebGL context,
  which no node test has.
- The pull-up weakness behind the surface-fight test's seed change: ships pulling up late over rising ground.

## Space, look and sound (earlier PRs)

- On Low quality (no bloom) the star reads as a pale disc with little glow.
- A landing scatter volley sends 8 hit events in one step, so 8 hit sounds stack; needs a listen before changing
  the mix.

## Waterspouts and rockfall (PR 5b review)
- A boulder's knock is mostly downward, so a low ship it hits may then take crash damage on top of the hit. A design call.

## Elites 3 (lone elites) review
- The arrival message replaces the wave's toast when a lone elite spawns in its wave's first step; the wave number stays in the phase line.

## Space 1 (derelict satellites) review
- A derelict breaking still throws debris at half its radius beside its sparks; check in play that it reads as cracking open rather than as a rock breaking.

## Space 2 (hostile satellites) review
- Test gap: nothing pins that a sector without a hostile satellite plays exactly as before (checked by hand against main over 147 sectors: identical). A golden run per environment would catch a later draw moved onto the main stream.
- The relay and tender models and their animations are not yet checked in play.

## Space 3a (needlefin shoal) review
- Balance, for the owner: a shoal killed inside the combo window pays 30 × (1+…+6) = 630 rather than 180, and lifts the combo for the next kill; six fins make six drop rolls (about 1.3 expected drops against a ship's 0.22).
- For the owner: a run misses a moving player (still untested: no test pins a run against one). Probed (seeds 1–4, rocks cleared, the player flying straight across at a held pace, three runs each): still, every fin reaches (0–1 off) and a run nips 28; at 20 to 40 u/s the fins pass 3 to 22 off and about one run in three nips; at 60 (the player's top cruise speed) the shoal falls further behind each cycle (its ring moves at the player's pace plus its turn, past a fin's 90) and its runs end 140 to 320 off. A run steers onto where you are, with no lead. Whether a fin should lead its run, or keep up at cruise, is a tuning call; the fin model and the glint are not yet checked in play either.

## Satellites doubled review
- `isClearSpawn`'s 20 of room past a rock's collision radius covers its drawn bulge (`ROCK_EXTENT`, at most 0.15 × 45 = 6.75) only by margin; count the drawn reach directly if rocks ever grow past about 130 (the hull-clearance test in hostiles.test.js would catch it).
- Derelicts and the hostile satellites at double size are not yet seen in play: how they read, and how long a radius-20 derelict (hull about 143) takes to open.

## Space 5 (the ovarch) review
- Its hit boxes still leave a little skin uncovered (under 10% more than 1 outside, at most about 2 at its shoulders), and their corners reach about 1 past it: a box hull over a curved body. A hull of turned boxes (boxes yaw only today) would fit it closer.
- Balance, for the owner: a frontal fight cracks its back plates slowly (the body shades them in part), the acid reaches 300 against its 260 station, and its shoals and eggs together may crowd MAX_ENEMIES in phase 2; none is judged in play yet.
- The ovarch's eggs and acid spray, its tells and the frame rate with 9 ships, a shoal and 6 eggs are not yet checked in play or on the perf overlay (High and Low).

## Difficulty curve
- Not yet checked in play: the design's wall-clock check (sectors 6, 9 and 12 in a maxed Wayfarer, 2–4 minutes each, boss included).
- The mix shift adds work more than threat (sector 12: +7.9% work, +1.0% threat), the reverse of the design's aim; the threat of a full field is nearly flat past sector 6. If play finds later sectors long rather than sharp, the lever is the mix's threat (the second elite, or creatures with more bite), not more hull.
- Balance, for the owner: the step into sector 6 is 29% for a maxed ship (a bigger fourth wave and the first lone elite at 45%), in the sectors the curve leaves as they are, beside the steep step at sector 4 the design already notes.
- Balance, for the owner: past sector 16 a nebula's mix has no darts or strafers (creatures at 1.5× fill their room); darts come only from picks past a creature's wave cap.

## Consumables, part 2
- The warp shop's layout either side of the 1100 px stacking point is not yet checked in the browser (its look and
  the refused offers' dimming are, at 1024 px).

## Encounters, part 2

- A rammer's show lasts about 4 s: it blows at 1.8 s, inside the opening, then the loop waits SHOW_GAP. PR 3's opening
  camera is close on it, so its glowing run and its blast both read on screen; staged farther out, its run would last
  longer before it goes up.
- The barbshell's rock breaks under the stand-in's fire at about 23 s (kept as the sim's own reaction); after that
  the barbshell flies unperched for the rest of the loop.
- The stand-in rarely lands hits on fast fliers (in 40 s: a strafer 4, a veilwing 2). The show still reads, since
  the act is theirs, but a lead on its aim would make the exchange two-sided.
- The beam tower takes the stand-in to its floor at about 16 s with its real beam. Nothing breaks (the floor holds),
  but its show spends its last 24 s at the floor; a shorter pass under the beam, or a loop sized per entry, would fix it.

## Encounters, part 3

- The frame costs were read with the browser pane hidden, at a pumped 60 frames a second: CPU time only. The dock's
  real frame rate on a visible pane is not yet measured.
- The needlefins' pose-only entry is still a branch in `actors.js`'s `addShip` (the rammer's glow is a `LOOKS` entry
  now). `LOOKS` holds how a role moves and glows each frame; a needlefin's is how it is built (no mesh of its own, the
  fins drawn as one by `createFins`), so folding it in means giving `LOOKS` entries a build as well as a frame. The
  owner to decide whether `LOOKS` should be the one place for both.
- A show's restage costs one frame about 28 ms in the browser (no shader compiles: those are kept across it), most
  of it `createActors` building its effect pools afresh (8-10 ms in node). Every 40 s, and a few seconds after a
  rammer, spore, derelict or row ends. Keeping the pools across a restage, or staging over two frames, would hide it.

## Consumables, part 3
- The drops are not yet checked in the browser: the violet gem beside the others, the elite's consumable a radius above its chip, and the boss's "+1 …" line between the clear's and the gate's (the sector-clear line now shows 1.4 s of its 2.5 s before it).
- Consumable pickups share the 12-slot pool (`MAX_PICKUPS`); in a crowded salvage-field fight a gem can take the slot a chip or hull patch would have had. If play shows it, give the pool a few more slots.

## HUD missile warning
- `.missile-mark` carries a `filter: drop-shadow` on up to 8 blinking SVG diamonds, which repaints on each blink; the
  lock chevron has none. Not measured: if the frame probe shows it in a missile-heavy fight, drop the filter.

## Allies, part 1
- Not checked in the browser: the warp flash and the wing's shot sound (the livery and rim, the chevrons and edge
  arrows, and the roster's place at the left edge are).

## Allies, part 2

- ~~A wingman escorting you over a surface can graze the ground when you dive at it (seeds 9, 13, 16 and 20 in the
  wing clearance test's setup; 13 and 16 take hull damage). The cause is the flight AI, not the pull-up tuning: the
  wingman (top speed 60, never boosting, its nose outside `BOOST_CONE`) falls behind, climbs about 240 above you,
  then holds a near-vertical dive (nose −0.95) for about 6 s while the direction to its spot is shallow (−0.25);
  `steerToward` never pitches it out, so the pull-up comes too late. The escort spot's look-ahead, cut short by
  `timeToMeet`, adds to it. Its own change: the fix is in the shared steering, and it would move the pinned enemy
  path tests. The test keeps seeds 4–7, which clear it.~~
  Fixed (2026-12-07, the wing fixes): the pull-up keeps a way out (`ai.js mustEscape`); the steady dive was its spot's,
  not a steering fault. See the allies spec's Built, "The wing fixes".
- Not checked in the browser: the elite tell (azure strobes and pulsing rim, the hot fins on an overdrive), and the
  azure mines and lance beam (the kit hardware, the doubled chevron, the kit line and the roster's kit line are).

## Allies, part 5

- `foesOf` now builds the wing's and the enemies' foe lists afresh on each call, one small array per bolt, shell or
  mine a step. If the perf overlay shows garbage collection in a busy fight, a visitor (`eachFoe(owner, fn)`) over
  a snapshot would do without them. The player's list is still the live `sim.enemies`, which `spawnEnemy` and
  `addPart` push onto: a spawn set off inside a loop over it would grow the list under that loop, the hazard the
  other two lists no longer have.
- The ships loop in actors.js builds a new thrust record and a module-lookup closure for every ship each frame;
  both could write into reused state, as the drone's view now does.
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

## Toughness cut

- Not checked in play: the new hulls against the owner's own feel, an elite one (about twice the hits) and a shut
  barbshell included.

## Allies, part 4

- A warp before the freighter's jump pays and delivers, but its messages never show: the route screen hides
  `.message` and `show()` clears the timers. The wallet and carry are right; show the rescue on the route if it reads
  wrong in play.
- A raid group refused at `MAX_ENEMIES` is lost (wave groups wait in the queue). Rare; queue the raid with its wave
  if play shows it.
- The raid's AI draws come from the sim stream once it spawns (as any enemy's do), so a sector with a call flies
  differently from its arrival on; only a sector with none is pinned to today's. Per-ship AI streams would be their
  own change.
- The left column grows with the freighter's roster line; see the Radar entry on short windows.

## Flares redesign

- Flares stay off the radar. A striking elite flare comes at you like a small missile but shows only in the world;
  decide whether the radar (or the missile warning) should show one striking you.
- A press when a missile is 100 u or less from dead ahead (about 1 s out) is too late: the flares leave the tail and
  cannot turn back in time (met from 120 u, with `FLARE_TURN` 6). Releasing a flare toward its threat, not
  straight back, would close it, but changes the look of the release.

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

## Bosses rework, part 3

- A drum's hit box is a cube round the drum's sphere, as every round part's is: a shot just past the sphere at a
  corner of its box still hits the core.
- `fireCoreFlak` ignores `sendFlak`'s false (a full ordnance pool): the cannon's clock resets and that shell is
  lost, where a secondary's caller is told. Rare in a boss fight; hold the clock if play shows it.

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

## Ships, part 1

- The old single `loadout` storage key is never retired. It is read only while no `loadouts` record exists, but if
  that record is ever unreadable the old fit goes to every owned ship again, ships bought since included.
  `storage.set('loadout', null)` after the first migration in `main.js` would retire it (the plan's "storage has no
  remove" was wrong: a stored null reads back as the fallback).
- Which ship and loadout the Shop's preview shows lives in `dock.js` untested (`updateLook`). Move it into
  `dockmodel.js` with a test. (Its caption's three states moved there in Ships PR 2: `paneCaption`.)
- `createRun`'s `ship` defaults to the Wayfarer for the many `createRun(seed)` test calls, so a new caller that
  forgets it would credit the Wayfarer's mastery. `main.js` is the only caller and passes `progress.ship`.

## Backlog: bosses, difficulty, toughness and flares

- Scored where they first come in, the barbshell (sector 3) and the veilwing (sector 4) take 3 level-1 seekers, not
  the bar's 2 (`tests/toughness.test.js` shows it; the bar is set in sector 1, where none of the five comes). The
  owner to decide whether the bar should hold in each target's first sector, which means lower hulls for those two.

## Consumables bar
- `addOne` (consumables.js) trusts its documented precondition: called for a kind not carried with every kind slot taken and none out, it writes `carry[-1]`. Both callers check `carryRefusal` first, so it cannot happen today; a throw there would catch a future caller that skips the check.
- Not checked in the browser: the warp shop strip with a kind at 0 (its "held 0" and a purchase that takes an out kind's place). The bar itself was checked in play: greyed kinds at ×0 from launch, after every use and into the next sector, and a pickup re-selecting.

## Encounters backlog batch

- A spore's Found line names a dying jelly and hives, but not the leviathan's tail (it sheds spores as it charges in
  its last phase) or the ovarch's egg clutches (they hatch into spores). Both come from code paths, not data, so
  deriving them needs a field like the hive's `sends`.
- `--hud-dim` (about 2.3:1 on the void) still colours text across the HUD and the dock: section labels, the phase
  label, card headings, notes. The Encounters tab's ×1 hits and ??? moved to `--hud-soft`; the rest would too.
- The dock's DOM tests (`tests/dockdom.test.js`, on `tests/domkit.js`) cover the Encounters tab only; the Shop's and
  Loadout's clicks, the tab bar's arrow keys and the variant arrows' keys are still checked in the browser only.

## Hyperspace arrival

- The weather gate (`weatherOn` skips an arriving ship) has no test: a fire or a spout under an arriving ship needs a
  surface hazard staged where an elite or a wing arrives. `hurt` already refuses the fire's damage; only a spout's
  throw rests on the gate alone.
- A beacon's wing timer runs during the wing's 0.8 s arrival (the freighter's clock waits for it). Left as is: the
  wing's stay is long and the beacon's timer is its use's, not its arrival's. Start it at the arrival if play shows it.
- The wing arrives about 60 behind you, behind the chase camera, so its jump is out of sight (see the spec's "For the
  owner's bench"). The owner to decide whether the wing should arrive alongside instead.

## Sound off by default

- At desktop sizes the corner sound toggle (`#btn-sound`, top right) sits across the hangar dock frame's top-right
  border (at 1000×640 the frame starts at 16 px, the button at 12 px). Cosmetic; the button could drop inside the
  frame in the hangar, or the dock could leave its top-right corner to it.

## Ships, part 2

- ~~A wingman's ground pull-up (`pullUp` in `ai.js`) misses steep rocky spires: escorting you 25 over a rocky surface,
  wingmen dip under `LOW_CLEARANCE` on 6 of seeds 1 to 14, and some touch the ground, whichever of the six ships they
  fly (the Wayfarer included). It predicts a straight line along the velocity while the escort steering bends the
  path down, and reacts only once the predicted gap is under the clearance, too late to climb a spire. The clearance
  test in `tests/wing.test.js` passed on seeds 4 to 7 only because of which ships the three-way draw picked; it now
  runs seeds 6, 7, 10 and 11. The fix belongs in `pullUp`: check the path the steering will fly, or allow for the
  climb a ship can make in the time it has. The six-ship draw makes it show more often: seeds 1, 9, 12, 13 and 14
  dip with a Wayfarer-only or three-ship wing, and 2, 4, 5 and 8 join them with six (a Nightjar wing reaches under
  the ground on 2 and 8).~~
  Fixed (2026-12-07, the wing fixes): `tests/wingground.test.js` flies all six ships on seeds 1 to 20.
- On a narrow window (820px or less) the Shop's sheet is the compact band: it drops the slot layout, the carry ("4
  kinds of 4"), the signature track line and the outlines to level 5, and hovering a track card lights nothing
  (`lightSheet` in `dock.js` looks only in the pane's sheet). Draw the full sheet's rows there, or light the band too.
- The pre-fleet branch of `mergeFleet` (`progress.js`) checks an old `ships` array against all six `SHIP_IDS`, so a
  hand-edited pre-fleet save naming the Mattock gets it free of credits and the leviathan; only the Interceptor and
  the Gunship existed then.

## Ships, part 3

- Hard lock's rule reads "Lock-ons 25% faster" but multiplies the lock time by 0.75 (about 33% faster), while Hair
  trigger's "charges 20% faster" divides its time by 1.2 (`progress.js`). Make the two read alike: Hard lock's time
  `/ 1.25`, or its rule "lock-ons take 25% less time".
- Perk behaviour built but untested: Ram plate halving the ground's knock, body contact and a rammer's blast;
  Fortress and Momentum on a leech's drain; the once-a-sector perks resetting at a new sector (it holds because
  `advanceRun` clears `carry`); ~~perks never reaching a wingman~~ (tested 2026-12-07, `tests/wingperks.test.js`);
  Marksman and Knife fighter on ordnance and drone hits (only a bolt is tested).

## Lance rework

- The Loadout tab's item numbers (`.dock-stats` in `index.template.html`) put each label and each value in its own
  `auto-fill` grid cell, so whenever the grid has an odd number of columns (five at an 800px-wide window) labels and
  values interleave across rows: a value lands under the next item's label. It shows on every item, the Lance's seven
  numbers included. Lay each label and value out as one cell (a wrapper per pair, or a two-column grid).

## Damage and wrecks

- The damage look doubles a ship's wounds at radius 15 or more (`CAPITAL` in `render/damagelook.js`), meant as "the
  bosses": the leviathan (9–10) gets a raider's three wounds and the relay and tender (14–19) sometimes six. Go by
  kind as `wreckClass` does (`role in BOSS_PHASES`).

## The Maelstrom

- Enemy bolts (the Maelstrom's own turrets included) wear its held orbs as they wear rocks, but enemy blasts don't
  (only the player's do).
- No test pins the obstacle grid's rebuild before the shots move: the orbs move under a unit a step, so the bolt tests
  pass with it after `collideBolts` too.

## The Prism, PR 2 (shatter and fuse)

- The shatter is reusable in data, but these hold only for a boss like the Prism (the spec's "Limits, as built"):
  its phase does not move on while split (a shard's hit asks no `updatePhase`); `rebuildSockets` still runs while
  split; guard parts broken off at the shatter tear its hull (`tearHull`); its wells and zones are off while split;
  a breach or stun on its ship waits for the fuse; `count` past `MOST_FREE_PARTS` outruns the HUD's free-part arrows.

## Boss pay

- The weights are one table across all eight bosses, so in sectors 1–2 the bosses there pay 150–164 of the 150–250
  band, and in sectors 4–5 400–457 of 400–500; only from sector 8 is the whole band used. Weights by each sector's pool
  would use the band but put bosses at about 31% of a run (over the 30% ceiling). The owner's call.
- The pacing model (`tests/economykit.js`) leaves out derelicts' chips, a boss's fighters and broods, twists, bounties
  and rescues. If the ×1 ship pacing (the Mattock at 4.13 good runs) is to be tested at ×1, model those first.
- A kill in a paid place (a rebuilt Ironmaw machine, a re-shattered Prism shard) pays, drops and raises nothing, but
  it still counts in the run's Kills and still refunds Slipstream's boost. An Ironmaw fight can repeat that refund
  every 15 s per socket. Neither is pay or combo, so whether they should be cut too is the owner's call.

## The Ironmaw, PR 2 (the Thresher's front)

- The banks band passes at 69% (9 of 13 shots with half the banks down) against at most 70%: one more shot a phase
  across the six seeds breaks it. Widen the band's margin, or slow the half-banked charge a little.
- No pilot in the harness touches a saw, so the saws' contact is shown only by its tests. A pilot that strafes the
  prow would put a number on it.
- `stepIntakes` (world.js) spreads the field's rocks and hulks into a new array each step for each intake. Walk the
  two lists in place if the field grows.
- "Getting close is deadly" passes thinnest in phase 2: the close strafer loses 2.1 times the far one's hull against
  at least 2. A heavier rail on the far strafer or a lighter spit would break it; widen the gap (phase 2's spit or
  blades) if either moves.

## Surface weather

- The spec's performance budget wants a surface's frame and GPU times at High and Low with the `P` overlay, before
  and after. The weather was not timed: the bench check ran in a hidden pane, where frames are throttled. A mote's
  sprite is a square of side `len + 2r + 2`, so its fill cost grows with the square of the streak, worst for snow at
  boost. If it misses the budget, cut the count or `STREAK_CAP.high` before anything else.
- A streak's sprite sits on its midpoint, and some GL drivers clip a point by its centre: a streak raking outward
  off the screen's edge can vanish once its midpoint leaves the view. On hardware whose largest point is under
  about a tenth of the screen's height, a long streak's sprite is clamped and its capsule cut short. Neither was seen
  on the bench.
- The space dust's shader skips `tonemapping_fragment` and `colorspace_fragment`, so it looks a little different at
  Low (drawn straight to the screen) than at High (through the OutputPass). The weather now includes both.

## Terrain overlays, PR A (crater fields and river canyons)

- `planSites` lays out every site from the one `sites` stream in turn (`layOut(site, r, …)`), so when an overlay
  moves one site, the sites after it can be re-laid even where the overlay is far, and the run's later draws shift
  with them. A per-site fork (`layout ${i}`) is the root fix; it re-lays every existing surface's sites once.
- A river on a rocky, ice or desert surface has no wet shore, seabed tint or foam: `GROUND_DETAIL` gives `shore`
  and `sea` to the ocean alone. Give those three biomes a river shore.
- A rockfall's boulder that rolls into a river comes to rest on its water (`floor` is `surfaceAt`), not under it.
  Only rivers put water under a rockfall, so it never showed before.
- `tests/overlays.test.js`'s start-clearance check samples only the rings the river planner itself checks; a dense
  check found the river's walls reach 0.22 inside START_CLEAR at worst. Check the planner on a denser ring.

## Small machines, PR 1 (the pulse drone)

- Over a surface, fliers come one at a time from `surfaceMix` with no `WAVE_CAP` and no escort ordering, so a pulse
  drone can arrive alone or several can fly at once. True of every capped role on a surface; give surface legs the
  space waves' cap if it matters.
- An elite-twist wave toughens every group in it (`planWaves` marks them all `elite`), so a pulse drone, like a
  creature, can come toughened but unkitted, and its Encounters entry says nothing of it. Either say so in the
  entry or keep non-kit roles out of the elite wave.
- `tests/pulsedrone.test.js`'s determinism test (now a seeded sector-6 wave) flies only a drone with a ward: a draw
  gone wrong in the lone drone's stand-off (`DRONE_STAND`) passes it. A seed whose drone outlives its ward would cover
  it.

## Terrain overlays, PR B (overgrowth and ruins)

- About one ruins surface in 500 has no ruins: when the sites and the landmark crowd the ring, no centre holds a
  cluster of the overlay's radius, and `planRuins` gives null, so the surface has no overlay at all (rocky seed 156
  in sector 7 of a run). The root fix is to draw the cluster's radius from the room the ring has, not before it.
- The landmark is planned on the terrain levelled by the site pads only, before the ruins; the sim's final terrain
  also levels the ruin pads. Ruins keep `LANDMARK_GAP` clear of it, so its footing is unchanged, but code that
  replans the landmark from `sim.terrain` is reading other ground.
- A drowned plaza's rim on the ocean is steep (slope up to about 1.8 between the pad and the seabed beside it). It
  reads as a sunken step from the air; a softer rim would want a wider `SEA_RIM` and fewer shore spots fit.

## Small machines, PR 2 (the scavenger)

- The curve's 6 to 7 step is 7.94% with the scavenger, against the band's 8%. PR 3's buzzsaw needs its share from a
  row where it costs less, or the band rebased.

## Small machines, PR 3 (the buzzsaw)

- The curve's 6 to 7 step is 7.87% with the buzzsaw (7.94% before it), inside the 8% band by less than the tenths of
  a percent the sampled waves move it. No wave row does much better: every one tried gave 7.87% to 8.5%, as the step
  comes from the hull growth past sector 6. The next role in sector 6's row will need the band, or the hull growth
  past sector 6, looked at again.
- A shield drone picking whom to shelter counts a host's parts as ships (`shelters` in ai.js does not skip
  `e.mount`), so a lone buzzsaw ranks like two ships, as a boss with its turrets always has. It only biases the
  choice; skip riding parts there if it shows.

## Sides, PR 1 (allegiance, standing and refits)

- The curve's floor band ("the gun tracks leave the curve standing": a Wayfarer with every track and its guns maxed
  costs sector 12 at least the reference) is measured on the pulse blasters only. On the scatter gun it sits at 1.02×
  even with no side, and a Compact on the scatter is at 0.999×. The owner's call: hold it on every primary (the curve
  retuned) or state it for the pulse only.
- The Hegemony's explosive lean also lifts a fuel tank's and a spore pod's blast that the player set off (`fuelBlast`
  credits it to `'player'`, and their damage is explosive): +5% on a tank, not a weapon. Pass the lean from the
  weapon paths if it matters.
- The gate in `openHangar` (main.js: a save with no side chooses one before the dock opens) has no test; it was
  checked in the browser only. The side-choice face itself is tested (`tests/screensdom.test.js`).

## Sides, looks: the rogue airframe

- The plan `docs/superpowers/plans/2026-11-26-sides-looks.md` still describes rogues mixing both kits; it is the
  record of #145 and was left as written. The spec is current.

## Capital ships, PR 1 (the class)

- Owner to check frame rate around the carrier on the bench build (debug key Tab+H) before capital ships PR 2
  starts: §4's gate. The builder could not measure it (the browser pane was hidden and throttled).
- A boss is not pushed out of a capital ship's hull (a ship with a hull grinds rocks instead of being pushed): the
  debug keys can stack a boss on the carrier and it flies through it. No sector stacks them (PR 2's raid sector has
  no other boss), but the front line (PR 4) may: push a boss out of a capital's solids, or keep it clear.
- Hulks, props and unbreakable rocks (`hp` Infinity) are never broken by a capital and it passes through them. PR 2
  should place the raid's capital on a line clear of them, or have it steer.
- A capital ship has no radar blip or edge arrow yet. PR 2's raid sector will want one for its boss.
- Blasts, shockwaves, flak bursts and flung debris pass through a capital's hull: a burst on its far side still
  hurts you through it. PR 2's turrets and the raid's fight will want blasts stopped by the hull (a segment from the
  blast to each ship, against `capitalEntry`).
- A crash into a capital is measured from the ship's own velocity, not its velocity relative to the hull, so the
  carrier crawling into a ship (6 a second) pushes it without a crash. Harmless at its speed; relative velocity in
  `shove` if a capital ever moves fast.
- Its hull's detail is chosen by the quality setting as it first appears; changing the quality mid-sector keeps the
  detail it had until the next sector.

## Fleet battles, PR 1 (the arena as a per-sector size)

- A planet sector built at the battle size can descend to a different planet than at 1,600 (9 of 300 sector-4 seeds):
  `descendable` reaches `arena − 200`, so more scenic planets qualify. Only debug key `O` reaches it today (battles
  have no descent), but a route card that ever offers a large planet sector must plan its biome (`descentBiome` in
  run.js) with the card's arena.

## Side gear (§6)

- Off-side gear in secondary slot 1 arms the seeker there, and `cleanSlots` then empties a later slot that also
  holds the seeker. As the Hegemony with `[siegemortar, seeker]`, switch to the Compact: slot 1 arms the seeker and
  slot 2 shows Empty, though the save keeps both (switching back restores them). Only one seeker can ever be armed
  (a slot never repeats an item), and slot 1 is never empty, so the fix this line first suggested (leave the
  off-side slot empty) cannot hold; what it leaves is how the Loadout tab shows it. The owner's call: keep it as it
  is (and delete this line), or show the seeker in the slot it was saved in.
- A mortar's shell does not add the player's velocity to its own. Its lead is exact either way, but flying fast
  toward the target, the shell leaves slower than the ship and looks to fall back.
- The harness leaves out the refractor's regen delay (3.5 s): its share of the effective hull is taken as up in
  that proportion. Model the shield's downtime if the refractor's numbers move.

## Creature expansion: the alien world

- The Encounters show stages every ground role, the spitter and the sac included, on ice ground (`GROUND = 'ice'` in
  sim/show.js). Stage a creature on alien ground if the look matters there.
- The "Alien worlds" wording in encounterfacts.js's places for a replacement creature names the alien world by hand.
  A second biome with ground creatures (GROUND_CREATURES) needs a name per biome there.
- Owner to look at the alien world on the bench build and check its frame rate. Steps:
  1. Launch a run and press `L` to drop to the sector's planet surface.
  2. Press `L` again until the banner reads "ALIEN SURFACE". The cycle goes rocky → ice → desert → lava → ocean → (city, from sector 5) → alien, so it takes at most six more presses (seven from sector 5).
  3. Press `P` for the frame probe under the FPS. Compare it with a rocky surface (the next `L`) at the default quality (High).

  The browser check in the PR could not be done because the Browser pane was hidden.

## Side abilities (§5), the first three of each ladder

- **Owner's decision: the abilities are held to a stricter standard than the modules.** The curve has never modelled
  the modules (cloak, repair, overdrive, drone, flares), but it does model each ability, and the gunned floor (0.9×)
  binds: a Compact against the Hegemony sits at 0.913× with none (0.937× before #153 and #154 landed), so each
  Compact ability is worth about 1.3% on the average (beam surge 2–2.5 s on 60–55 s, a blink's window 0.2–0.25 s,
  an arc burst every 32–28 s), while the Hegemony's, with room under the floor, are worth about 3.5% (armour surge
  2–3 s on 40–36 s). The rungs pass the 5% parity test as ratios of attrition, but in gains the Hegemony's are about
  two and a half times the Compact's. Owner to choose: lower the floor for the Compact's abilities by a named margin
  (and raise them to the Hegemony's), model the modules too and loosen the floor for both, or bring the Hegemony's
  down to the Compact's. The numbers are in `arsenal.js`.
- **Not checked in a browser.** The abilities' feel, looks and sounds (the clamp's beam, a blink's flashes, the arc
  burst's ring, a strike's ripple and shells) are tested in the sim and in the view's pure parts only. Owner to try
  them on the bench build: fly for a side until rank 1 (10 standing), buy its rank-1 abilities in the Shop,
  fit one on the Loadout tab's Side ability row, and press X in a sector.
- The sounds reuse the module and weapon sounds (EMP for the arc burst, the cloak's for a blink, overdrive for
  armour surge, overcharge for beam surge, the lock tone for the clamp, flak for a strike). Give each its own if they
  read as the same.
- The remaining six abilities are built in "the rest of each ladder" (below). The shield's regen is still not
  modelled; see there.
- The phase blink's jump is not modelled in the harness, only its window out of phase.
- A phase blink checks only where it lands (rock, hulk, prop, debris, the ground on the way, the arena), not the
  path: it can pass through a rock to clear space beyond. It ignores domes and big hulls (a boss's, a capital's),
  landing inside one and then being pushed out as any ship is. With no clear spot it stays put and still cools down;
  a refusal (as the clamp's) would be kinder.
- The rung parity test compares each rung's attrition gains as a ratio within 5%, the gear's and the refits'
  precedent. At abilities worth 3–4% that is loose (×1.001 against ×1.049 would pass); compare the gains themselves
  if the ladders' numbers move.
- The Encounters tab's "what to bring" lists arc burst (energy) and mortar strike (explosive) among the weapons, as
  it lists the side gear, since it reads every item with a damage kind.

## Sides, PR 2 (sides in the sim)

- **Debt: the Encounters catalogue still lists the shared raider roles' own designs** (encountervariants.js builds
  them from `planShip`), which no longer appear in play: every raider wears its side's look. The catalogue should show
  each side's look for those roles. Once it does, the roles' own designs and the show-only path (a bare sim builds
  them, world.js `addEnemy`) are dead and must be deleted in that same change; they are kept now only because the
  catalogue still draws them. The gunboat's bastion and monitor dome tests (raiderguns.test.js) go with them.
- Territory (PR 3) changes the mix of sides per sector: re-measure the curve's bands there, the owner's widened
  kill-time ceilings (2.0×, 2.2×) and gunned floor (0.9×) included.
- The Compact's refit gains about 18% more than the Hegemony's against its own rival (×1.166 against ×0.984 at sector
  12), while parity holds against rogues. It stands until the Bloom holds territory; re-measure it then.
- The harness does not model the Compact's shield regen on its leaned raiders (the lean moves hull into shield, and
  the shield's regen comes with it), so a Compact raid is a little tougher in play than in the curve.
- Elite flares (an elite's kit decoys) only lure missiles fired at their own owner; a rival side's missile homing on
  the elite ignores them.
- The Encounters catalogue's facts show a role's own class and toughness, not the leaned ones a side builds.
- Against the rogue reference a Compact on plain pulse blasters sits at 0.893× on the gunned floor (the owner's 0.9×);
  the bands are measured against each side's rival because rogues send no raids yet. Re-measure it when rogues raid
  (PR 3).
- The surface director's fliers (faster while a radar dish stands) are not fenced: only the packs a caller summons
  are read as the spec's "reinforcements". The owner's call whether that stream counts too.

## Creature expansion, PR 7 (spore, mimic, barbshell and jelly hunt)

- **The owner's call: the "mix earns its place" band was loosened from 4% to 2.5%.** With the creatures hunting, the
  creatures the late mix shift adds are drawn off you by the raiders in turn, and sector 12's shift measured 2.96%
  (4.8% before). Holding 4% needs the mix shift itself retuned (run.js `CREATURE_STEP`/`CREATURE_TOP`, pinned by
  tests/run.test.js and in the difficulty-curve design), which also changes every late sector's waves and sits in
  the wave planning sides PR 3 is changing. Confirm 2.5%, or ask for the mix shift to be retuned.
- A spore turns too wide (about 28 at full speed) to meet a ship that holds still close beside it, and can circle it
  until it withers. It never mattered on you (you fly, and you are bigger); a stunned raider or a parked wingman can
  now be its prey.
- Creatures with no prey (flying for the Bloom, nobody hostile out) rest at the sector's start point, as every enemy
  does once you are dead. The playable Bloom (PR 4) may want them to roam or escort you instead.
- Hunting creatures are not drawn by your decoy (they never were). The owner's call whether a decoy should lure them
  as it lures the quarry roles.
- A jelly's ring shows no hit spark on a rival: it never had a hit point (on you it shows as your hit flash), so a
  rival it hurts only loses hull. A spark where the shell meets its hull would read better.
- **The owner's call, with the band above: the harness takes the jelly's threat on you whole (`AREA` in
  tests/curvekit.js)**, on the ground that its ring hurts all it reaches. It is an upper bound: hunting a raider, a
  jelly stands 120 off it and its ring reaches 113, so you are hit only beside that raider. Split like the other
  hunters, the mix shift measures 2.2% and the gunned floors 0.898× (Compact vs Hegemony) and 0.894× (Compact,
  refractor), under the owner's 0.9×. A sim measurement of a jelly's ring hits on you with raiders about would settle
  it.
- The Bloom-pilot tests set the side on your ship after the sim is built, so your wing stays unaligned: "never attack
  your wing" is not exercised until the playable Bloom (PR 4) can build a Bloom wing (`wornPalette` has no Bloom paint).
- Pre-existing: a pulse drone's `escortable` (ai.js) is documented as "a free flier of its side" but has no side
  check, so a raider's drone can ward a Bloom creature that is hunting its own side.
- Untested here: the freighter as a creature's prey, and the ring's guard that shoves no mounted or grounded ship.

## Fleet battles, PR 2 (two capitals, broadsides, the core, the break-up)

- Owner to check frame rate on the bench build with debug key Tab+X: two carriers trading broadsides, an exposed
  core, a break-up and its sections. The builder could not measure it (no browser was used).
- Two capitals never collide with each other: their fight holds them about 900 apart, but the arena's turn-back can
  bring two capitals at its edge together, and they pass through each other.
- The break-up's blasts hurt nothing and a section breaks no rocks (it drifts through them). Make the blasts hurt
  nearby ships, and have sections grind rocks as a capital does, if the set piece should be dangerous.
- A capital's shells still in flight vanish if it breaks up (in practice its guns fall silent at its core's exposure,
  five seconds or more before it splits).
- An exposed or breaking capital holds still where it is; it never drifts or lists.
- The room a gate asks beside a capital breaking up (`breakupDrift`) counts its sections' drift and not how a long one
  turns: over every way out from a Bastion, one can come 27 inside the ring of a gate opened as near as is allowed (none
  did over 16 lost battles). Count each section's own reach past the hull too.
- After a lost battle the rival's capital flies on, and can pass through the warp hole (seen 71 s after it opened):
  `capitalDrift` counts nothing for a ship under way.
- A third copy of `randomUnit` (in `src/sim/capitalbreak.js`, beside `world.js`'s and `ai.js`'s): move one shared
  copy into `src/core/rng.js`.
- A section's detail is the quality setting's as it breaks off, as a capital's hull is as it first appears.
- An exposed core's glow and the sections are drawn where the sim has them each frame, not interpolated between steps
  as the capitals are; at their speeds (6 to 10 a second) the jitter is a fraction of a unit.

## Landing, PR 1 (landing and launching, repair and rearm, the cost)

- Owner to try landing on the bench build: launch a run, press Tab+H for a Meridian carrier of your side's, and fly
  into one of its eight side slots at cruise (the HUD's "BAY n · SPEED OK" line and a bracket on the slot's mouth show
  the bay you are heading for). Check the glide, the view out of the bay behind the bay panel (the chase camera sits
  behind the ship, deep in the bay, and may look through the core's wall), Repair, Rearm, Launch and the frame rate.
  Boost in to see "TOO FAST TO LAND".
- The landing count lives in the sector's sim, so a planet sector's space and orbit legs would each start it again.
  No capital appears in a planet sector today; carry it in `foldLeg`'s carry if one ever does.
- The bay panel sits right of centre; on a short window it may overlap the HUD's item bay at the bottom right.
- Owner's call: a rearm the wallet cannot cover takes what it holds, so with nothing spendable it is free (my reading
  of "nothing aboard but the ship change is refused for want of credits"). If that is too generous, refuse it short
  of its price instead (`rearmAboard`, reason 'credits').
- A debug restart of the sector after a landing (`restartSector`: the seed, twist, arena or exchange keys) keeps what
  landing paid and the restock in `took` (neither is in run.js `BANKED`) while the carry and the sector's earnings go
  back to the entry snapshot, so the stock loses the restock and the wallet can go below nothing. Debug only; snapshot `spent` and `took` with the sector's entry if it ever matters.

## Creature expansion, PR 8 (leech, needlefin and veilwing hunt)

- **The owner's call: `PREY_YOU` = 0.06** (ai.js), how strongly a hunting creature prefers you: it counts your
  distance at 6%, so it turns on a rival only when that rival is about 17 times nearer to it than you are. At the
  raiders' 0.6 the three new hunters broke the "mix earns its place" band (−0.5%) and two gunned floors (0.86×); 0.1
  held them until the side abilities (#155) put three Compact abilities' gunned floors at 0.89–0.90×. 0.06 holds
  every band without loosening one (mix 3.57%, the thinnest floors Phase blink and Beam surge at 0.903×). It also
  makes PR 7's four come for you more. Re-measure when territory (sides PR 3) lands: it may let the creatures turn on rivals more freely.
- A side effect of the strong preference: a veilwing that rakes a raider flies on past it and, once it is out past a
  6% of your distance, comes for you; a shoal circling a raider (150 out) switches to you when you are within
  2,500. Play-check on the bench build whether creatures read as hunting rivals at all in a mixed fight.
- **The owner's call, with `PREY_YOU`: the harness's share on you may be optimistic at 0.06.** `onYou` takes a hunter's
  share on you as 1 / (1 + k × n), as if each of the n raiders beside it were as near as you; with 5 raiders that is
  3/4 on you. In the sim at k = 0.06 a creature in a fight around you is on you nearly always (a raider must be about
  17 times nearer). So the bands hold partly because the model credits the raiders with drawing creatures off. The
  root fix is to check the form against the sim (a fight with raiders about, counting a hunter's time on you) and
  refit it; not done here.
- A leech barely hurts a raider: a ridden raider boosts it off in half a second (about 5 shield drained), and the
  leech waits `RELATCH` 4 s and its stun before it can latch again. Tune when riders land (they share the latch).
- **The jelly's `AREA` ruling (tests/curvekit.js), measured in the harness at `PREY_YOU`:** split like the other
  hunters, the mix shift holds (3.39%) but the Compact's Phase blink and Beam surge gunned floors are 0.899×, under
  the 0.9× band. So the ruling still holds those two bands. A sim measurement was not made: it
  needs a representative fight (field geometry, your flying), not cheap.
- A leech (turning about 52 at full speed) orbits a still ship it starts beside but not nose-on, never latching; it
  never mattered on you (you fly at it). A stunned raider or a parked wingman can be missed so.
- A ridden NPC host boosts to shake its leech (world step); a role whose boost is empty cannot, and waits to be shot
  off. Flares are your side's only cure for one on a rival: your wing does not shoot a leech off another ship.
- The latch events carry `you` but not the host's id; the rider PR may want the host for its own HUD.
- ~~**Pre-existing, found here: the surface pull-up (ai.js `pullUp`) misses some sheer mesa and mountain walls.** Over
  32 whole fights (desert and rocky, seeds 1–8, nebula and wrecks, sector 7, the player hugging the ground) main loses
  5 ships to the ground (darts, shielders, a strafer, a frigate) and this branch 6 (a veilwing among them): a flier
  diving at a low player meets a wall too steep to turn from in its 2 s look-ahead. tests/surfacefight.test.js pins two
  of those fights; this PR's seed drift sent a veilwing into a mesa in desert seed 2, so that case was re-pinned to
  seed 3 (clean on both). The fix belongs in the pull-up (look further ahead for walls, or climb sooner when diving).~~
  Fixed (2026-12-07, the wing fixes): none of the 32 fights loses a ship to the ground now; `tests/surfacefight.test.js`
  flies the three that did.
- Adjacent cleanup: ai.js `visible` and `goalOf` each restate `preyShip`'s rule ("its side quarry, else you if it may
  come for you"); they could call it.
- Untested here: the freighter as a leech's host, and a leech on a host that leaves the arena.


## Sides, PR 3 (territory on the route)

- Owner to look at the route cards' territory lines and the front line on the bench build. Not checked in a browser
  in the PR. Steps: launch a run for the Compact, warp once and read the cards (a front line's two lines, a rival's
  space, open space); press `Y` in a sector to cycle front line, rival space, border and open space, and check the
  wing's arrival note, the rogue rings and the "ROGUE BOUNTY" message. Press `P` in a front line with a wing of four
  (up to 13 enemies) and in a border (up to 11) and compare the frame rate with a solo sector.
- The Compact's refit edge over the territory map: ×1.141 against the Hegemony's ×1.025 at sector 12. Re-measure when
  the Bloom holds territory.
- The mix shift's gain (the owner's 2.5% band, #153) is 3.57% as the band measures it and 4.5–7.4% over the
  territory map; the least in one kind alone is 2.8% (the Hegemony in Compact space). The test pins only the first.
- The Compact's side abilities have little room on the gunned floor in a border (0.907×), as in Hegemony space
  (0.902–0.906×): a further easing from main moves them under it.
- The harness models a front line's wing as `WING_FIRE` = 0.16 of a wingman's guns landing and `WING_PRESENCE` =
  0.97 drawing quarry fire, both measured once in the sim by a probe with the world's `hurt` instrumented (not kept:
  the sim has no hook for it). No test pins them; re-measure if the wing's AI or guns change. It does not model the
  wing's elite roll. The front line's credits are the harness's model (a stock
  pilot banks ×0.97–1.03 of a solo sector's), not measured in play.
- A border before sector 7 is rival 1's space (`BORDER_FROM`), so an early run never sees one. Revisit once the mix
  shift's creatures no longer make its sector-7 step a wall.
- The step band (1.08×) is checked within each kind of territory and into the first border, not from one kind to
  another: a route from one kind at sector s − 1 to another at s steps up to 1.23× (unaligned at sector 7) and 1.18×
  (either side at sector 8) in maxed attrition. PR 2 did not check steps across pairings either. The owner's call
  whether a route's change of territory should count as a wall.
- Unaligned, rival 1 is the Compact (SIDE_IDS order), so Compact space is the more common rival's (0.25, 0.40
  before sector 7) against the Hegemony's 0.15. The owner's call whether an unaligned pilot's rivals should be drawn.
- ~~The wingmen of a front line carry your class but not your refit's hull and shield edits (the wing system's stats).~~
  Fixed (2026-12-07, the wing fixes): every wingman of your side carries them (`sides.js wingRefit`); the Bloom's stays fused.
- A raid is plain rogues only; an elite raid (two rings) and raids on a surface leg are not built.
- A front line's field room (a ship more a wingman) holds on its surface leg too, so up to 8 + wing fliers may fly
  there; the harness measures only space waves. Measure the surface, or keep the room to space.
- The HUD has one message slot: in open space or a raid each rogue's "ROGUE BOUNTY · +8 CREDITS" (1.2 s) can cut short
  the raid's message, an ace's bounty message or a wave's text. Not checked in a browser. A kill-feed line, or no
  message for a plain rogue's bounty, would fix it.
- A front line's card names the wing it draws ("3 WINGMEN"); an elite arrival brings half as many, armed, and the card
  does not say so (it cannot know before the sector). The owner's call whether the card should hint at it.

## Capital ships: the carrier resized (900 long, detailed, armed)

- Owner to re-check frame rate round the reworked carrier (debug key Tab+H) on the bench build, flying along it and
  through a ring, at high and low quality: the builder could not measure it (the browser pane was hidden). It draws in
  three meshes, about 26,000 triangles at high.
- Building its mesh takes about 55 ms on the frame it first appears (plating and windows checked against the hull).
  A hitch nobody notices behind its 2.5 s arrival today; build it ahead (on `capitalIn`, or idle) if a sector ever
  warps one in mid-fight.
- **Two fighting capitals' hulls can pass through each other** (fleet battles PR 2's steering, made worse by the
  bigger hull). A seeded sweep of 120 random layouts in the 2,600 arena, both armed and stepped 900 s by
  `stepCapital` with `fightHeading`: on main (the 550-long carrier) 55 had their hulls touch, at the new size 71, by up
  to 50 (nothing stops them; they pass through). The cause is the steering's shape: each holds its beam on the other
  and turns at 1.5°/s, while the edge's turn-back wins over the fight and turns for the centre the shorter way, blind
  to the foe, so the outer of two ships side by side swings its hull into the inner, or rides the edge into it. Tried
  in this PR and dropped: turning back inside the fight with any big turn latched away from the foe fixed the touching
  (4 of 120) but let a ship turning the long way at the edge spiral out of the arena (to 2,736); checking that way's
  whole circle fits first brought the touching back (8 of 120), as did opening the range more steeply. The real fix is
  a steering design that plans each turn against both hulls' sweep and the edge (for one, the two circling the arena's
  centre opposite each other, broadside, which fits and never closes); a test should sweep random layouts. Only the
  debug exchange (Tab+X) puts two in a fight today, and its 15% bars end it in about a minute and a half, mostly
  before either reaches the edge.
- The ring batteries' housings (36 round) are wider than the ring's face (30), so each overhangs its ring's edges by 3
  fore and aft. Solid as drawn, so honest to fly into, but it reads as perched; a saddle under it, or a ring battery
  of radius 14, would seat it. Left: a look call for the owner, not a fault.
- The view test that nothing drawn stands more than 6 off the solids checks vertices only: a long triangle between
  two near vertices could still span a gap. Every fitting today is small and laid on one solid's face, so none does;
  sample each triangle's centre and edge midpoints too if a fitting ever bridges two solids.

## Side abilities (§5), the rest of each ladder

- **Owner's decision, still open: the gap.** #155's decision above now covers six rungs. Each Compact ability
  (aegis bubble, call Needles, barrier) is tuned to about 1.3% (×1.013–1.014 against the rogue reference) to keep a
  Compact against the Hegemony above the 0.9× gunned floor (0.902–0.904× with each fitted, in Hegemony space); each Hegemony one (ram
  prow, call Talons, siege lock) is worth 3.3–4.1%. Rung parity passes as ratios; in gains the Hegemony's are about
  three times the Compact's. Same three options as above.
- **Not checked in a browser.** Owner to try on the bench build: reach rank 3–5 with a side (30, 40 or 50 standing),
  buy the ability in the Shop, fit it on the Loadout tab's Side ability row and press X. Look at the barrier's ring
  and the bubbles' rings, the called fighters' formation (Needles 35 off each wing) and the Talons' chase, a ram
  while boosting, and a siege lock ended by a thrust.
- **Wingmen aim from their middle.** `fireWing` fires each of a wingman's guns along the ship's aim from where the
  gun sits, so a frame with wide-set guns (the strafer's, ±3.5) misses a small target at range. The called fighters
  use the dart frame to dodge it; the beacon's wingmen still have it. Converge the guns on the aim point.
- **The shield's regen is not modelled** in the harness, so the aegis bubble on you and the barrier are each valued
  by what they take, not by the shield wait they spare. Model it before raising either.
- The sounds reuse the game's (repair for the bubble and the wall, the lock tone for a call, the boost for the prow,
  the mine's arming for the lock, flak for a Needle's kill). Give each its own if they read as the same.
- An aegis bubble is not carried into a planet sector's next leg, and it never covers the freighter.
- Overlaps kept: the Talons' job (your target) is the drone module's, and siege lock's guns are overdrive's in kind.
  If they read as the same in play, give the Talons a target of their own or siege lock a gun of its own.
- Review minors, deferred:
  - The called fighters always take the `'left'` and `'right'` spots, whatever the live wing holds (`planArrival`
    picks around taken spots); `keepApart` softens a shared spot. Not reproduced.
  - A Needle's `screenT` is made in `stepScreens` where the other job fields start in `addWingman`; the Needles' bolt
    kind comes from `kindOf('pulse')` where the Talons' comes from their item. Same values; tidy together.
  - The harness's aegis ignores the shield matchup `soakBubble` applies, and `FRONT_SHARE` (0.5) is generous against
    the wall's geometry (about a 53° half-angle). Both overstate the Compact's value (a stricter floor test, not a
    looser one); refine them with the shield regen.
  - The Compact abilities sit 0.2–0.4% above the gunned floor: little room for any later tweak.
  - Untested in the sim: the calls' `'phase'` refusal, the Talons' fallback to the enemy nearest you, the Needles on
    mines, the barrier letting a blade through, one fighter coming with room for one, and the aegis draining by the
    shield matchup.

## Landing, PR 2 (loadout and ship changes aboard, mastery by sector)

- Owner to try on the bench build: buy a second ship, launch, Tab+H, land; in the bay panel try Loadout (a refit,
  free, at once; what you fit comes aboard empty) and the ship card (once per landing, the full repair of the ship you
  leave plus 150, scaled). Check the mesh swap, the dock over the view while the fight runs on, and the frame rate.
- Owner's call (my ruling): the pause screen's Loadout now edits the run's loadout only (still applying at the next
  sector, or now on landing), no longer the saved one, so that mid-run the dock has one rule. If you want pause-screen picks saved for later
  runs again, it would have to write both, which reintroduces the special case.
- Owner's call (my ruling): refitted gear arrives spent (empty or cooling down) so a free refit is never a free Rearm.
- The bay panel closes while the dock's Loadout tab is open aboard, so the fight's strip is out of view then; the HUD
  behind the dock is dimmed by its backdrop.
- The dock's kind cards say Held: N from the whole stock, not the stock less what the run has taken; Rearm restocks
  from the latter.
- What landing pays (repair, rearm, a change of ship) shows in the run summary as Warp shop, since it is the same
  spent (PR 1). A label of its own, or Spent aboard, would read better.
- The debug sector restart (`restartSector`) rebuilds from the run as it entered the sector, but a refit or a change
  of ship made in that sector stays in `run.loadouts` and `run.ship`, so a restart after one starts in the refitted or
  changed ship. Debug only; a fix would snapshot both on entering, as the stock is.

## Radar sides (the side marks on the radar and the HUD, and the legend)

- Not checked in a browser: on the bench build, look at the legend beside the radar (and above it under 580 px
  wide), the side shapes' sizes on the disc and in the legend, and whether the danger-red outline on an edge arrow
  reads on each side's fill (the ice white and the yellow most of all).
- The HUD's hooks (an edge arrow, a scan ring and the target bracket taking `markOf`'s colour) have no test: no test
  builds `createHud`. A small DOM test for them would need the HUD's fake document.
- A boss's fighters and a relay's pack wear their side's mark and count in the legend, though fenced to fight only you.
  The owner's call whether a fenced ship should keep a look of its own.
## Key rebinding (the Controls section)

- Key labels are US-layout names of the physical key (AZERTY sees Q for the key printed A). `navigator.keyboard
  .getLayoutMap()` (Chromium only) could name the printed key; the owner to say if it is wanted.
- The held actions (throttle, roll, boost, brake) still count with Tab down, so a held action bound onto a Tab debug
  key (e.g. throttle on C) also throttles during Tab+C. Debug use only; the presses already ignore Tab chords.
- Comments in `src/sim/world.js` (module step, consumables step, ability step) still name the default keys Q/E/C,
  F, R and X; left to avoid conflicts with the sim builds running in parallel.
- No DOM test drives `createHud` to show the consumables' use and next keys (`data-key`, `.supply-next`) following
  a rebind; the pure rows are tested.
- Not checked with a real screen reader: the Controls section's live region and `aria-pressed`. Owner to check on
  the bench build. Also check in Firefox that binding Space to the focused action does not re-enter waiting (the
  keyup is swallowed for this; only Chromium was tried), and that focus lands on the first action on opening and back
  on the Controls button on closing.

## Sides, PR 5a (the Aegis)

- Owner to look at the Aegis on the bench build (debug key Tab+Y, flying unaligned or for the Hegemony; or its
  Encounters show): its spine, ring and wings in the Compact's paint, the ring turning, the aim line from its muzzle,
  the tethers to the ships it wards and the WARDED line under a warded target. No browser was used to build it.
- The ward's tether is drawn from the Aegis's centre, not from its ring.
- The ward is not in the harness: the model's pilot kills the Aegis (or its ring) first, so the ships it shelters cost
  what they always did. A pilot who leaves it standing pays about ten times as much for the ships within 150 of it.
- Surface waves never bring an Aegis: `surfaceMix` passes no side. If the Compact should defend its worlds with one,
  give surfaceMix the wave's side.

## The war, PR 1 (the campaign and the front line)

- **For the owner, on the bench build (not checked in a browser):** the warp screen's war line under the title
  (`.route-war`, a long mono line that wraps anywhere on a narrow window) and the Shop tab's War card. Both are
  tested as text and markup only.
- **A war today is nearly always won** (tests/warpace.test.js): at ordinary play every modelled campaign resolves as a
  win, and a pilot reaching sectors 1 to 4 loses none, because the only push back is a front line lost. The rival's
  named pilots' push (PR 2) is what should make a war losable; PR 2 should rerun the model and retune `MOVES`, the
  resistance and the pilots' push together, keeping six to ten runs.
- When capital raids, fleet battles and warp holes reach the route, give their `MOVES` entries a value and retune the
  campaign's length (the model test holds it).
- `warpace.test.js` and the curve's new line diagnostic take about 30 s and 20 s: fine beside the harness, but trim
  the campaigns modelled if the suite's time matters.

## Ranks: titles and perks (ten ranks, the perk table)

- **For the owner, on the bench build (not seen in a browser by the builder):** a Colonel's dress paint and its
  marking bands on each of the six ships, both sides (`playerLook`; set standing to 200 or more); the Shop's side
  cards with the ten-rank ladder (a tall card: fold it if it crowds the Side section); the route screen with four
  cards (a Brigadier in your space, a squadron's defence, that drew three).
- The waiting perks' numbers (`ranks.js`: squad slots, recovery, the squads' tier, the extra squad, the bombers'
  1.25 hull, the squad leaders) are starting points for the war and capital PRs, which switch them on in `SYSTEMS`
  and must budget them in the squadron sectors' sizing and the "Your fleet" bound (a sixth on a battle's even odds).
- ~~Owner's decision: Corporal's perk reads as a small nerf in the harness.~~ Decided (2026-11-27): a rank's extra
  elites keep the wing's count; built with the sector mix. The elites' extra hull is still not modelled (every
  wingman lived through the measured waves); modelling their survival under a real pilot would sharpen the curve.
- ~~The front line was resized for it~~: the sector mix re-balanced the squadron sectors (waves 0.08 + 0.02 a
  wingman, no base room on the field); see the next section for the room left.

## Sides: the Reaver (§2, side-unique roles)

- Owner to look at the Reaver on the bench build. Not checked in a browser in the PR. Steps: press Tab+' in a
  sector: a Reaver and its two escorts spawn ahead with a Compact and a Hegemony wreck beside it. Check its look (a
  Compact airframe in rogue black and hazard yellow, the shield ring's stubs at the nose, two graphite collars, one
  turret dome, three red rings), that it flies to a wreck and strips it (the wreck shrinks to half, a scrap plate
  appears on its flank, debris and sparks), that its bolts change kind after each wreck, that its escorts come at you
  once you come within 450 of it (or hit it), and the Encounters tab's Reaver entry (under Ships) and its show.
- A wreck lasts 20 s (`HULK_LIFE.big`), so a Reaver strips few in a fight; the harness models two plates standing
  (`REAVER_PLATES.fight`), a guess, and three in a wreck field (`REAVER_PLATES.derelicts`: it arrives beside a
  derelict there with 3–6 to strip). Measure both in the sim (plates standing when you first come within its reach,
  in raided sectors 8–12, a wreck field and not).
- The turret's current kind is not shown on the Reaver (its bolts' colour aside). A light or a tag for it may help.
- The plates' slots sit on the hull's flanks fore and aft; a hit from above or below lands on the hull (the plates
  armour it all the same). Check on the bench that they read as bolted on.
- The Reaver warning shares the HUD's one message slot with the raid's message (both at the raid's arrival): the
  raid's "ROGUE RAID" can be cut short by the Reaver's when it spawns at once. Not checked in a browser.
- The harness counts the escorts as darts firing throughout (`shipsOf`). Since they fight whatever hostile ship comes
  within 450 of the Reaver, that is about right; a pilot who keeps out of their reach and snipes the Reaver meets
  them only once it is hurt, which the model does not credit.
- The harness splits the turret's kinds evenly (`STOLEN`, its starting draw), but in the sim each wreck stripped turns
  it to that wreck's side, and a held sector's wrecks are mostly its holder's: in Hegemony space it trends kinetic, in
  Compact space energy (a derelict's side is drawn evenly from its seed, so a wreck field stays even). Model it by the
  sector's holder once the plates are measured (with `REAVER_PLATES`); the deep band sits at 2.1946× of its 2.2× ceiling.
- A hit's weak/strong readout does not count the Reaver's plates (each standing one cuts the hit by 10%); beside the
  turret's kind not shown, the plates' cover is not read out either.

## Capital ships, PR 2 (parts, crippling and the capital raid)

- **For the owner, on the bench build (not checked in a browser):** frame rate in a capital raid (Tab+Z, then fight
  round the carrier with its fighters out and its turrets firing), and the look: the instanced turrets turning and
  firing, the bays' launches and dockings, the shield spark on a shielded part, the crippled carrier going dark and
  rolling. The sim's step is measured (0.135 ms against the prism's 0.17 to 0.19); the frame is not.
- The Encounters show's framing of the Meridian (900 long) was not seen; `show.js` opens a raid for it, but its
  camera distance was set for bosses.
- The harness's two raid assumptions, `RETURN_WORK` (1.1: about one wounded fighter in six gets home) and
  `TURRETS_ON_YOU` (a quarter of the standing turrets bear on you; a fifth measured from the mounts near the hull), are
  the model's, not measured in play. Measure them from a played raid and retune.
- The raid's bands sit in a narrow window at sector 8 (the Hegemony's step 7.0% against 8%, the unaligned gunned floor
  0.905 against 0.9): a change to the Compact's fire, the pilots or the waves may need the scramble's groups or the
  turret's fire interval retuned, or the raid moved later.
- The war: a capital raid counts as a rival sector cleared (its `MOVES.capitalRaid` is still 0). Give it a value when
  the campaign's length is next retuned (see the war, PR 1).
- The Bastion's raid: an unaligned pilot meets only the Meridian (`UNALIGNED_MEETS`, the coordinating session's
  ruling), because its step into a Bastion raid was 13.4% against the 8% band while the Compact's gunned floor in the
  same raid held at 0.910 (the spec's "Built: PR 3" has the search). The harness rates the Hegemony's fire as hurting
  an unaligned pilot more than a shielded Compact one, so no Bastion number holds both. Revisit the model (option d):
  how the Hegemony's fire is rated against an unaligned pilot. If it changes, the unaligned rule can go.
- Debug: the territory key (Y) keeps the run's capital raid when it changes the space, so after Tab+Z it can fly a
  capital in a space its side does not hold (the Meridian in Hegemony space). Drop the raid, or redraw its capital
  with `raidCapital`, when the territory changes.

## Sides, PR 5b (the Tether)

- Owner to look at the Tether on the bench build (debug key Tab+U, flying unaligned or for the Compact; or its
  Encounters show): its spine and arms in the Hegemony's paint, the faint aim line, the beams from its arms, the pull
  and the TRACTOR LOCK warning, and whether a second of boost feels right to break free. No browser was used to build it.
- The model takes a hold a cycle and the pilot boosting free at once. Measured in the sim ("The Tether, tougher"):
  that is what a pilot who boosts as the hold lands gets (held 1 s a cycle). A 0.3 s reaction holds you 1.3 s (about
  12% of the time against the model's 9.8%); a pilot who never boosts is held 5 s under its guns. A human's reaction
  and the boost a break-free costs are not modelled.
- Surface waves never bring a Tether, as with the Aegis.
- A Tether holding a rival keeps it from flying where it wants, but rivals' infighting is not in the harness.
- An allied Tether (you fly for the Hegemony) still shows as a danger arrow while it aims at or holds your foes, as an
  allied Aegis's lance does; the arrow could read the aim's target and show only when it is you.

## Sides: the Reaver follow-up (escorts fight on their own, derelicts stripped)

- Owner to look on the bench build; not checked in a browser in the PR. In a wreck field, press Tab+' near a
  derelict hulk (or meet a raid's Reaver from sector 8): after the key's two wrecks it should fly to the nearest hulk
  within 900, strip it in 3 s (debris and
  sparks), and the hulk turn bare (no greebles, darker) while still solid to fly into. Then fly within about 450 of
  it without shooting: its escorts should break off for you and its turret fire. Pull back: they return to station.
- A raid's Reaver arrives beside a strippable thing 500–900 from you, out of its reach. In a wreck field that is usually a
  derelict, so it is often already on its first plate by the time you look for it.

## Creature expansion, PR 1 (the skimmer, fusions, Bloom space and its borders)

- **The harness counts a fusion's fire in full**; in the sim the erratic flight lands 82% of a dart's, 80% of a
  buzzsaw's and 93–100% of the rest (`erratic.js`). Model it as a per-role share: incursions fly this fire.
- **The harness does not model the flesh healing** (`FLESH_HEAL`): a fusion counts its flesh once, as soak. It heals
  only while unhit, so focused fire takes it as counted; spread fire leaves it more than counted.
- **The skimmer fires one pass and leaves in the arena tests** (as a dart does there: three shots in 20 s); the
  harness's `THREAT` takes a dart's and a skimmer's attack cycle as repeating. Worth a sim measurement of both.
- **Wrecks waking and the rider** are the borders' other half (§1, §2). Until they land a border with the Bloom is its
  waves alone; rerun the border bands when they do, since both put more on you.
- **For the owner, on the bench build (not seen in a browser by the builder):** the skimmer's look and its shoal's
  dive, a fusion's overgrowth on each of the three hosts' hulls, the flesh colour against each side's paint, and
  Bloom space by the debug territory key (`Y`).
- An acid hit has no fling or splash of its own; it reads as a generic hit.
- `routemodel.js NPC_NAMES` repeats `sidemarks.js`'s side names for the Bloom and the rogues; share one table.
- In a Bloom incursion a relay's extra group (`world.js`, `extraGroup`) is drawn from the field's `roleMix`, not
  `bloomMix`, so a relay there calls a rogue group.

## The sector mix (solo and squadron sectors)

- **Thin room on two bands at once:** across the squadron sectors at sector 12, kill time 1.996× (the Compact, a wing
  of two, a Recruit) against 2.0× and gunned 0.913× (the Compact with Aegis bubble, a wing of two) against 0.9×;
  attrition has room (1.435× against 1.5×). The three bands pull on three levers (the field's room, a wing of two's
  waves, a wing of four's), and the waves round coarsely near the curve's top. The next change to squadron sectors
  (named pilots, the squadron's veterans, the waiting rank perks) must re-measure; a finer lever would be sizing the
  field and waves by the wing's strength rather than its count.
  (Re-measured by the squadron duel's PR 1, its spec's Built section: kill time 1.9955×, gunned 0.9015×, attrition 1.4978×,
  the step 1.0795 of 1.08. They hold with the wing's fire 2% under what was measured, and not 5% under.)
- **A wing your capital launches under the wing's new rules**: `HOME_WING` (`tests/curvekit.js`) was measured with a wing
  that hunts freely, and is multiplied by `PAIRS_FIRE` unmeasured. Fly it with `tests/handskit.js`'s pilots.
- **When a special kind lands** (objective sectors, capital raids, fleet battles): add its `[id, share]` to
  `SPECIAL_KINDS`, give its card words in `routemodel.js holderLines`, and re-run `tests/warpace.test.js`: solo's share
  falls, so the campaign's pace and the mix-weighted diagnostics move.
- **Owner's call: the Brigadier's trigger.** Kept as the rank design words it ("in your own territory"), it now
  fires only after a squadron's defence or a defend: 17% of cards from sector 3 with the line in the middle, 7%
  pushed forward, 34% pushed back (measured with squadron sectors at 30%; was about 30% everywhere). Keying it on any squadron sector would restore the old rate.
- **Capital raids are their own draw, not yet a special kind** (`capitalraid.js raidCard`, now solo cards only). Fold
  them into `SPECIAL_KINDS` as `['raid', share]` (their rarity as the share, the caps and the planet rule kept on the
  card) and re-tune the raid's bands; until then they come out of solo's share uncounted by `tests/sectormix.test.js`.
- `tests/sectormix.test.js`'s model takes about 8 s.

## The war, PR 2 (named pilots)

- **For the owner, on the bench build (not checked in a browser by the builder):**
  - the pilot nameplate, the dashed red diamond marker and its edge arrow, and the kit line's tier and callsign;
  - the Encounters tab's Pilots section and the dossier card (`.dossier`);
  - the War card's roster list (`.war-roster`, eight lines that may crowd the card).
  - All of these are tested as text only.
- **Owner's decision: ordinary play never loses a war in the model** (100 of 100 won). Weak play loses 28 of 30,
  slowly (26.4 runs on average), and 2 of 30 are still undecided after 40 runs, near the anti-goal of a war that never
  resolves: close to either end the resistance shrinks a run's net push below the half the rounding needs, so a line
  can sit at −99 (PR 1's resistance and rounding; `RECKONING` was raised to 0.1 for it after the sector mix landed).
  The campaign's tail runs long, with a 90th percentile of 13 runs and a longest of 16, against the mean and median
  of 9.4 and 9 that the test holds. The spec's "the defender's pilots count for more near home" was dropped (see
  the Built section).
- A run meets 1.26 names on average (the test holds 1 to 2), and 31% of runs meet none: a seat that must pay for its
  toughness fails where a wave has too few plain ships of its side. `PILOT_ODDS` was raised to 0.45 for it.
- The hunter, opener and grudge habits may put more of a pilot's fire on you than the harness's `onYou` split
  assumes; nothing measures them. The traits only soften a pilot below an elite.
- **A veteran strafer is the strongest single threat the harness models** (5.69× measured; an ace's kit was never
  budgeted on a strafer before). It holds the bands, but a future buff to aces' kits lands hardest here.
- A wave that already led a pack with an elite (`next.kit && !next.lead` in world.js) predates this PR; seating never
  puts a pilot there, but the pack kit path deserves its own look.
- The pilots' marker and nameplate say nothing for your own side's pilots: they don't fly with you until PR 3, which
  should give them the ally chevron's look rather than the red one.

## Fleet battles, PR 3 (the battle: both fleets, bombers, the tug of war, the hull bars)

- The rank tilt is measured over six seeds; one seed's margin swings by up to a tenth of a bar, so the bound holds on
  the mean only. `tests/battlehands.test.js` flies 48 whole battles, `tests/battlemodel.test.js` 18: among the suite's slowest files.
- Two capitals still drift about 1,200 over a battle (`HOLD_PACE`); the far one ends about 1,800 from the centre of a
  2,600 arena. A longer battle can reach the edge's turn-back, which turns the capital off its beam and silences its
  guns for a while. A battle-specific station-keeping rule would end it.
- "Distant ships stepped at a lower rate" (the spec's §7) was tried as far ships thinking every other step and dropped
  for no measurable gain; revisit with the browser's profile, where the frame's cost is.
- Meridian against Bastion is even only through `PART_REGEN_DELAY` (5 s in a battle): the sides' asymmetry is the
  Meridian's emitter-shielded turrets against the Hegemony's kinetic and explosive fire, which is strong on the
  Bastion's and Meridian's armoured parts alike. The means sit at +0.04 and −0.03 (the Meridian's way); a later
  design (a third capital) needs the model rerun for every pairing.
- The rank perks barely move the battle (a Grand Marshal's tilt −0.002 to +0.02): they toughen fleet ships, and the
  capitals' broadsides and the bombers' runs decide it. If rank should tilt it, a perk that counts there (bombers'
  damage to parts, say) would; the test asserts only the bound.
- The best-play model (`tests/battlemodel.test.js`) flies only for the Compact, against the Bastion; its order for a
  Meridian rival (emitters before the other defences) is not flown. One more battle, about 20 s of test time.
- A battle lost reads as any cleared sector to the run summary: a FLAWLESS badge can show on a lost battle. PR 4's
  pay and summary should say a lost battle.
- An escort keeping its escort role through a repair aboard (`stow` carries `escort`) is tested only through
  `perkHull`; a sim test docking and relaunching an escort would pin it.
- A battle capital's parts still pay a raid's share of the capital's pay ("kills pay as usual", §6); PR 4 should
  check the battle's pay with them in it.

## Creature expansion, PR 3 (the rider)

- **The harness's `RIDER_AIM` (0.15) is a guess**: the share of your gun the drift costs with the aim assist off.
  Worth a sim measurement (a pilot's hits on a target with and without a rider on it); the riders move the bands by
  0.3%, so it is not urgent. `RIDER_ON` takes the model's pilot as boosting a rider off at once.
- **A taken rival saves you nothing in the model** (its limp time, the rivals it turns on): conservative. Count it if
  riders ever become common.
- **A taken ally's cost is not modelled**: no wave with a rider has a wing today. A front line against the Bloom (the
  Bloom playable, §5) or Bloom space with a wing would need it.
- **A fused wingman holds its place on your wing** (`MAX_WING`) until it is killed, so a beacon cannot call a full
  wing past it. Decide whether it should leave the wing's count once fused.
- **Your loyal wingmen never pick a turned mate as their foe**, though their bolts can hit it, and an elite's swarm
  kit may paint and launch at it (`swarmCandidates` reads `foesOf('wing')`); they go for the rider. Decide
  whether they should fight a mate the Bloom has fused.
- **A turned ship carries on the manoeuvre it was flying** (a dart's break-off after the rider came close) before it
  turns on its old side; its behaviour state is not reset on the turn.
- **A called fighter (Needles, Talons) is a wingman, so a rider can take it**; it is turned and freed as a wingman is.
  Its job is not ended by the take: turned, it fights for the Bloom; freed, it takes its job up again.
- **Freeing a ship cuts its limp's time left from its `stun`** (`world.js release`), so an EMP's or a ram's stun
  running over the limp is shortened too. Small; a limp timer of its own, apart from `stun`, would end it.
- **Only the ship that changes sides re-picks at once** (`regroup`): other ships keep a quarry on it for up to
  `QUARRY_EVERY` (1.5 s). And a freed distress raider loses its hold on the freighter (`quarryT = Infinity`), re-picking
  as any raider. Both rare.
- **The leech's latch spot is drawn from the world's rng** (the rider's has a fork of its own, `rider spot`). Moving
  the leech's to a fork would shift every later main-stream draw in sectors with leeches, so it waits for a change
  that re-seeds anyway.

## The war, PR 4 (the front map and the War tab)

- **The squadron picker's place.** The War tab has a Squadron section with a note where war PR 3's picker goes (it
  had not merged). PR 3 hosts its picker there and deletes the note. (Done: war PR 3.)
- **Touch takes two taps** on the warp screen: the first shows a destination's card (there is no hover), the second
  chooses. Mouse and keys choose in one input, as the cards did. If the owner prefers one tap on touch, the card
  has to be readable without it (a tag of more words, or a list under the map).
- **The map's text is drawn in map units** (about 14 px on a desktop warp screen, about 7 px on a phone). If it is
  too small on a phone, the labels could be hidden there: the destinations' names and the summary sentence say it all.
- **A front's two environments** only name it in the War tab's blurb; the map is not dressed with them.
- **Minor (from the review), dismissed with reasons in the spec's Built section:** the dock's War tab keeps a
  `subject` (read by the no-WebGL note), and "a rival of yours" is still decided in two places (`castFor` in the
  sim and `hasHistory` in pilotsmodel.js); a sim helper both could use belongs with a sim change. (Done: war PR 5, `pilots.js hasHistory`.)

## Objective sectors, PR 1 (the frame and escort)

- **`CONVOY_PRESENCE` (0.7) is the harness's own assumption** (`tests/curvekit.js`): the share of the convoy alive
  through the attacks, drawing the quarry roles off you. The sim's own rate depends on how well you defend; measure it
  from play (or a scripted defender's runs) and set it from that.
- **The raid's and the first border's steps in are held to the same-kind 8%** (`tests/curve.test.js stepBand`), though
  each is a step between kinds and the owner's 1.23× would apply. They hold at 8% today; loosening them is the
  owner's call, not a builder's.
- **The escort's anti-goals in the sim are measured with a stand-in defender** (`tests/escort.test.js`: the attacker
  nearest the convoy takes half the model pilot's damage a second), not a flying pilot. A scripted pilot that flies
  and aims would test the same claim more truly.
- **An idle player with a wing of two wins about one escort in six** (16 of 96 runs, sectors 4, 8 and 12, both sides
  in both spaces; alone, 2 of 96). Allies never win it for you most of the time; if the owner wants it rarer still, `QUARRY_GUARD` or `CONVOY_GUARD` are the
  levers (the wing's guard reach, how much the attackers weigh it).
- ~~**Named pilots never fly an escort's attacks**~~ (settled by the rival flights design, §2: a flight comes only to
  a sector's planned space waves, never an objective's attacks).
- **When the owner's squadron of named pilots lands** (war PR 3), the first two of the squadron fly an escort (the
  coordinator's ruling); `wing.js planWing` is where an escort's two are drawn today. (Done: war PR 3, through
  `world.js squadronArrival`.)
- **Defend and intercept** add their entries to `OBJECTIVES` and `SPECIAL_KINDS` (escort's 0.06 leaves 0.24 of the
  special share), their sizing by space, and their own HUD and card words beside `escortText`, `escortNote` and
  `bossLine`. The roster's convoy line and the freighter marks are the convoy's; a station or a courier needs its own.
- **A card demoted from an escort to solo never holds a raid** (`capitalraid.js raidCard` reads the card's drawn
  kind): a raid's rate falls by the escort's share of the cards it could have held, about 4% of sectors. Measure the
  raid rate over runs; if it matters, the raid's own odds are the lever, not the escort's card.
- **Both wingmen take stations on one freighter**, the first of the convoy still alive (`wing.js homeOf`), so the
  others have none close. It
  measured within every band; spreading them along the vee is a design call.
- **An escort's clear waits only on ships marked `attacker`** (`world.js directEscort`). Nothing an escort fields
  launches ships of its own today (no capitals, no carriers); a kit or kind that does must mark what it launches, or
  the sector clears with them out. The wingman's `attacker` (the id that last hit it) shares the name; renaming one
  would keep them apart.

## Objective sectors, PR 2 (defend)

- **The harness's station numbers are measured in the sim, not exact** (`tests/curvekit.js`): `STATION_LANDED` (its
  turrets' landed bolts a second, the pilot holding still beside it) and `STATION_BESIDE` (how many ships beside you
  it counts as for the quarry share). Both move with the attackers' paths and the station's shape; re-measure when
  either changes (the scripts: a defend with no wing, five seeds, sectors 4, 8 and 12, both sides).
- **The Hegemony's step into a defend holds by 0.003** (1.227 against the 1.23 between kinds, from a squadron's
  defence of four at sector 7), and the same-kind step from 6 into 7 by 0.001 on both sides. The next change to the
  station's guns, the quarry rules or squadron sectors must re-measure.
- **The campaign's pace is near its band's top** (`tests/warpace.test.js`): a mean of 9.93 runs a campaign against
  the band's 10, after defend's share came out of solo's. The next special kind (intercept, PR 3) moves it again; a
  re-tune of the war's push, not the band, is the lever.
- **Objectives are not weighted by the front line** (the objective sectors design, "How they are chosen": more defends
  pushed back, more escorts pushed forward). Both have a flat share (`sectormix.js mixOdds`). The lever: scale each
  special kind's share by the line in `mixOdds` as the squadron's attack share is, then re-run `tests/warpace.test.js`
  and the sector-share measurements.
- **A Reaver hit by your capital's cover turret** found no shooter to send its escorts after (`world.js breakOff`
  looked a shooter up among you, the wing, the freighters and the enemies); now `shipsHere` includes a defend's
  station, but still not your capital's hull. Only matters if a Reaver ever flies in a squadron sector with your
  capital.
- **The defend card's icon is the escort's convoy vee** (`route.js ICONS.objective`): one icon for every objective
  line. A station icon (and intercept's) would tell them apart at a glance.
- **An idle player with a wing of two wins about one defend in four** (11 of 48 runs, sectors 4, 8 and 12 × seeds 1
  to 8 × both sides; 7 of 24 in the test's sample). Most of it is the station's own turrets and the wing near the
  middle of the band; the levers are `STATION_GUARD` (the wing's guard reach), `QUARRY_STATION`, or the station's
  hull.
- **The defend's anti-goals are measured with the escort's stand-in defender** (the attacker nearest the station
  takes half the model pilot's damage a second), not a flying pilot.
- ~~**Named pilots never fly a defend's attacks**~~ (settled by the rival flights design, §2, as with an escort).
- **The station has no Encounters entry** (the coordinator's guidance for the parallel Encounters tab: it is a
  structure of your side's, not an enemy). If the owner wants your side's structures in the codex, the capitals'
  entries are the pattern.
- **`stepCover` keys a turret's line of fire to capitals only** (`capitalEntry`): a station's turret never checks
  its own hull in the way. Its mounts face outward (`up`) inside the cone, so none was seen firing through it;
  check in the browser.
- **The station is not a solid hull** (`world.js solidHulls`, a capital's): your shots and your wing's pass through
  it (it is your side's, see `passedBy`), and the attackers do not steer round it as NPCs do round a capital, though
  every ship is pushed out of it (`collideTerrain`) and the wing flies round its reach (`wing.js bulk`). Making it
  solid needs the shot rules to land the attackers' fire on it rather than stop it; a design call for the browser.

## Capital ships, PR 4 (your side's capital in squadron sectors)

- **The bay guns are not drawn.** Each bay's mouth fires the cover's bolts from a gun the model of the capital does
  not show (a Bastion's own mounts cannot see off its bays). Draw a small turret at each mouth, or move the gun to a
  drawn mount that can see the mouth.
- **The perf baseline moved up** (the raid step-time fix, see the spec's Built: PR 4): the prism's fight is now timed
  while its lance is up, about 0.19 ms a step against the 0.17 the margins were set against. The owner may tighten
  `CAPITAL_MARGIN`, `STACKED_MARGIN` and the fleet and arena margins by as much to keep the old absolute budgets.
  (The perf files now run apart from the parallel suite, in a serial pass of their own: see "Performance tests
  reliable".)
- **A General's extra squad is not in the harness** (it replaces allies lost, which the model's `WING_PRESENCE`
  already keeps near whole); nor are allies lost to the fight in general. If allies die often in play, the reserve is
  worth modelling.
- **The cover and the home wing's numbers are measured with the pilot holding still** at the sector's start, 450 off
  the capital, as WING_FIRE was. A pilot who fights near the hull gets more cover, one who fights far off less.
- **An ally's kit ordnance that hurts without naming its shooter** would not be caught by `hurt`'s guard for a
  fenced ship (the guard matches the shot's `source` against every ally the capital has launched, `sim.home.allies`).
  Every path checked passes it (bolts, the lance, blasts, flares, shells); a new kit weapon must too.
- **Owner's call: "regulars" means two things.** A Colonel's `squadTier: 'regular'` is 1.15 times the hull for a
  fleet battle's squads (`battle.js` `TIER_HULL`); in a squadron sector with your capital it launches every ally as an
  elite (a kit and the elite wing's hull and fire), a bigger lift for the same words. It is also why a Grand
  Marshal's elite leader adds nothing there. If the owner wants the two alike, the squadron sector's would become a
  hull lift on its allies, and the curve rerun.

## The Encounters tab under sides

- Some side looks have parts that float free of the hull by the test that no part floats (`looseParts`):
  - the emitter rings on the Compact's strafer and sniper, on the Rogues' too, and on one Aegis seed;
  - the Hegemony's sniper's emitter frame;
  - every side's pulse drone ring and buzzsaw struts on about half their seeds.

  The test covered only the old one-look designs, so this was never checked for the side looks, and the side looks
  have been in play since sides PR 2. Once these are fixed, the test can run over the side looks.

## Fleet battles, the performance pass

- **`BATTLE_MARGIN` is 1, not the owner's 15%** (`tests/fleetperf.test.js`): with the beam-timed baseline the
  battle's best of three tries held 15% in three loaded full runs (0.82 to 0.88) but not a fourth (1.27). Tighten
  it when the levers below land; the exchanges' tightened bounds (under 0.6, adding under 0.25) rest on three loaded
  runs (at most 0.30 and 0.10). The perf files no longer run loaded (see "Performance tests reliable"), so the
  margin that load forced is the owner's to tighten from serial-pass measurements.
- **The bench still has the battle at +35 to +48% of the prism's fight** (the battle timed last, after every other
  bench sim); run alone it is within 15%. The levers left, none exact:
  aim the far capital's turrets at half rate when nothing is near them (about 7% of a step), step a capital's parts
  as one and skip its passive bays, engines and emitters in the step's per-ship loops (10 to 15%), query the rock
  grid along a fighter's path rather than round it (about 4%; reorders the pushes it sums).
- The prism's fight, the budget's baseline, is 78% obstacle-grid gathering (its lance's traces through 5,000 cells a
  step). A faster grid query would make every sector cheaper but tighten every budget held against the prism.
- **Minor (from the review): `foesFor`'s step cache is dropped when the enemies' or the wing's length changes**
  (`world.js`), and its lists are copies. Sound today: between the bolts and the
  ordnance ships only join (pushes), and every splice runs outside the two. A splice and a push of the same count in
  that window would leave the newcomer out; dropping the cache where ships join or leave, not by length, would end it.
- `src/sim/work.js` counts two kinds of work for the tests; if a later pass cuts other work (the AI's picks, the
  parts' loops), count it there and bound it in `tests/fleetperf.test.js` the same way.

## Creature expansion, wrecks wake

- **`WAKE_STOPPED` (0.5) is the harness's guess** (`tests/curvekit.js`): the share of the Bloom's claims a pilot shoots
  away before they rise. Measure it in the sim (a model pilot that turns on a marked growth within its reach, sectors
  7 to 12 of a border) and replace the guess; at 0 (none stopped) the borders would carry about twice this PR's
  +2.2% of attrition.
- **The model takes the claims in the first wave** (each plan's first `WAKE_CAP` ships that can wake). In the sim
  they are the first three that die, often in the first wave too, but a slow first wave can carry some into the
  next. A per-wave spread would move little: the cap is three a sector.

## The war, PR 3 (your squadron)

- **Nothing of it was looked at in a browser.** The verify checklist's "Your squadron" items are the owner's to try:
  the picker, the marking's look, a mate's name over the kit line, and whether mates feel like themselves.
- ~~**The opener habit changes nothing on the wing.**~~ Done in squad voices: the guardian replaced it (see that
  PR's section).
- **The sizing's levers are two** (`MATE_ROOM` and `VETERAN_WAVE`), because neither alone held every band: one more
  enemy a mate broke the Hegemony's attrition ceiling at four mates, one for every two alone left a Compact squadron
  of three veterans too easy for a stock ship. If mates' fire is re-tuned (their traits, `MATE_LEVEL`), re-measure
  `MATE_FIRE` in the sim first.
- **A Colonel's gear with your capital is never measured** (before this PR too): curve.test.js holds a gear fit only
  at the rank that sells it, so a Colonel flying the beam carbine with the Meridian, or the mass driver and siege
  mortar with the Bastion (the anonymous wing launched as regulars), is outside the harness. Without mates the
  Compact's stock sector 8 is 2.83 there (floor 3); with them 2.92 to 2.99. The owner's call: hold gear at every rank
  above the one that sells it, and size the Colonel's regulars to match.
- **The mates' room with your capital is by design** (`MATE_CAPITAL_ROOM`: the Meridian's, not the Bastion's), as
  measured, not from a mechanism. If `CAPITAL_FIELD` or `HOME_WING` change, re-measure it.
- ~~**A mate aboard your capital when it falls** sits out the sector and is not downed.~~ Answered by fleet battles
  PR 5: only a squadron sector's capital (`sim.home`) takes mates in, and it never falls; the one capital that can
  fall, a fleet battle's, never boards them, so no mate is aboard one as it falls. If mates ever land in a battle,
  log them downed with it.
- **A mate's break-off and jink copy the rival's** (wing.js `breaking` and `mateControls` against ai.js
  `pilotControls`): the same trigger and the same weave, so the JINK constants are exported for the copy. A shared
  helper in pilots.js or ai.js would keep the two from drifting; it touches the rivals' code, so it is its own change.
- **Mates on a convoy fly its stations** (`convoyThink`), so their habits and nerve do not show in an escort.
- **A defend's mates' room is by the side attacking it** (`sectormix.js MATE_OBJECTIVE_ROOM`), as your capital's is by
  its design: the one lever that held both sides' bands (see the spec, "Built: PR 3"). The Hegemony's defend sat
  within a percent of its step band (1.223 against 1.23) and 2.4% under its attrition ceiling before mates flew it; if the defend's sizing is re-tuned,
  rerun tests/curvesquad-*.test.js and see whether one rule can serve both sides.
- **Your mates in a fleet battle** jump in with you as the battle opens and are not part of your fleet's count or its
  tug of war; their fate is logged as in any sector.

## The war, PR 5 (switching sides)

- **An old save does not know who flew with you.** `record.you.wing` starts at 0 for every pilot of a save from
  before this PR, so a switch made before your mates fly another run with you leaves none of them a rival. Guessing
  from the current pick was rejected (a pick is not proof a pilot flew). If the owner wants it, the pick of the side
  flown could seed one run on the wing at load.
- **Switching has no confirmation.** The side card says what a switch does to the war, and the switch is free and
  instant as the sides design has it. A switch can be undone by switching back at once, and nothing is lost but the
  former mates' new rivalry, which only builds as runs are flown. If players switch by accident, a confirm step is the
  lever.
- **The pause is unreachable for a player today.** Every pilot who has chosen flies for one of the two sides at war,
  so only an unaligned run (the title's backdrop, the tests) is paused. When the Bloom is playable and a front is
  fought without it, the pause's words (War tab, warp caption, map sentence) are the ones to look at, and the side
  card of a side not at war could say the war pauses while you fly for it.
- **Former mates as rivals are uncapped.** Every pilot who ever flew on your wing is a rival after a switch, so a long
  career could leave a whole roster coming for you, one each a run in their side's sectors (at most two a sector, a
  seat paying for its toughness, so no band moves). If that crowds the rivals the owner wants remembered, a rival
  could need a minimum of runs on your wing, or the latest pick only.

## Objective sectors, PR 3 (intercept)

- **The capital raid's card floor is loosened to 0.5%** (`tests/capitalraidcards.test.js`, was 1%): a raid is a solo
  card, so every objective kind's share comes out of its odds. With intercept on the route a side pilot meets a raid on
  about 1.2% to 1.4% of sector 8's and 12's cards (2,000 seeds), which 300 seeds read as low as 0.85%. Give raids a
  share of their own, then restore the floor.
- **Escort's measured share is down to 2.6% at the middle of the war** (`tests/sectormix.test.js`, its floor 2%):
  never two objectives running, so each kind added trims the others'. The next special kind should re-measure it.
- **The harness has the courier always dropping mines** (`tests/curvekit.js THREAT.courier`): a mine every gap, as if
  you were always within its reach. In play it drops them only while you are within 350; a chaser who strikes from
  further out takes fewer. Measure the share in the sim (the chase stand-in in `tests/intercept.test.js`) and scale
  the threat.
- **The thin margins of the sizing**: the Hegemony's open-space kill time at 0.999 of its band, its rival-space
  attrition with a wing at 0.992, the Compact's gunned floor at 0.910 (rival and open space alone) and 0.906 (your
  squadron's mates flying), and the Hegemony's step in from a solo border sector at 1.219 against 1.23. The next
  change to the harness, the rearguard, squadron sectors or the mates must re-measure (`tests/curve.test.js` and
  `tests/curvesquad-*.test.js`).
- **An intercept's mates' room is the same for both sides** (`MATE_OBJECTIVE_ROOM.intercept` true), unlike a
  defend's. Measured only on rank and squad cases at the pulse blasters, as the escort's and defend's are.
- **The campaign's pace is 9.86 runs** (`tests/warpace.test.js`, band 6 to 10), down from 9.93: intercept's won counts
  as a rival sector cleared, which pushes the line.
- **Named pilots never fly an intercept's escort or rearguard**, as with escort and defend (planned by
  `intercept.js planIntercept`, not seated). A rival ace flying the courier's guard is the war design's call.
- **Objectives are still not weighted by the front line** (see PR 2's note): intercept has a flat share too.
- **"Never unwinnable" checks each stock ship reaches the courier, not that it kills it** (`tests/intercept.test.js`,
  from the review): the kill is measured by the harness's kill time (within its band for a stock ship) and the chase
  stand-in (the Wayfarer, half the model's damage). A sim check of each of the six stock ships killing it under its
  mines would close the gap.
- **The HUD reads `ARRIVING` for an intercept's first 3 s** (ARRIVE_TIME), its clock already running, as a defend's
  does (from the review). Show the clock from the first step if the owner wants it.
- **The intercept card's icon is still the convoy's vee** (`route.js ICONS.objective`), as the defend card's.

## Performance tests reliable

- `npm test` runs every test file but the step-time ones in parallel, then `tests/<name>perf.test.js` (arena, capital,
  fleet) in a serial pass with `--test-concurrency=1`. Run in parallel (Node runs `availableParallelism() - 1` files
  at once, 27 on the bench machine), the other files slowed the prism's
  baseline step from about 0.19 ms to 0.62 to 0.98 ms, and slowed a squadron sector's more than that: the squadron
  case failed in 3 of 3 full runs on `main` at d472d475 and passed alone. The fleet battle's three tries, there only
  for load, are gone; no budget changed.
- Load from outside the suite (other worktrees, other programs) still failed them by chance, so a test holds its
  limits with `benchHeld`: one round, and more only while one is exceeded, each chunk judged on its least over the
  warm-up spare's run and the rounds. A new timed test uses it too. So its limits are now held against figures with
  intermittent cost filtered out even on a quiet machine (a collection that lands in a different chunk each run barely
  counts); `npm run bench` still times one round.
- A new test file that times the sim (through `tests/benchkit.js`) must be named `<name>perf.test.js`, or it runs
  loaded. `tests/perf.test.js` (the frame probe's unit tests) times nothing and stays in the parallel pass.
- `tests/scene.test.js` "generation over many seeds finishes quickly" is a wall-clock bound too, left in the parallel
  pass: it took 178 ms loaded against its 6,000 ms bound, an absolute guard against a runaway, not a ratio load skews.
- If the parallel pass fails, the serial pass does not run (`&&`); fix the first failure and rerun.

## Fleet battles, PR 4 (the route card, the opening, pay, standing, Encounters)

- **Capital raids are rarer for side pilots** (the owner's call). A fleet battle takes solo rival cards, which is the
  ground `raidCard` draws a raid from, so raids fell from 1.71% to 0.96% of cards from sector 8 to 15, for either
  side (the cards of seeds 1 to 300; 2.12% before intercept and the battles). *Since squadron sectors came down to 30%
  they are back to 1.68%, the line in the middle, and 1.33% at either end.* `tests/capitalraidcards.test.js` now
  holds each sector over none and the sectors pooled over 0.5%, in place of intercept's per-sector 0.5%. The proper fix is raids as
  a special kind with their own share in `sectormix.js SPECIAL_KINDS`, as battles and the objectives have, rather
  than a draw out of solo's share.
- **Your squadron does not launch from the bay with you.** War PR 3 brings your mates in with `squadronArrival` where
  you come in (`openBattle` in `world.js`), as you board for the opening, so they are already out when the bay
  launches you (`flingOut(false)` from `stepOpening`, its skip and its end). Launching them from the bay behind you
  needs `launchAlly` to take the battle's capital (it launches from `sim.home`, your squadron sector's capital only).
- **A battle's odds are one card in 10.2 from sector 7 (one sector in 10), not the spec's eight.** The special share
  is full (0.001 to spare beside the three objectives). Raising `BATTLE_ODDS` past 1/6 needs share from somewhere: a
  larger special share, or an objective's.
- **Minor (from the review): a sector won but left uncleared moves the war and records nothing.** A battle won while
  you are aboard waits for you to launch to clear; a run ended in that window tallies `fleetWon` (`sectorOutcome`
  reads `battleOver`) but counts no battle won (`battlesWon` asks for the clear). An objective is the same
  (`objectiveWon` against `sim.mission.won`). One rule for both: the war counts on the clear too, or the record on
  the outcome.
- **Fixed (the coordinating session's ruling): a step between kinds over a fleet battle broke the kinds band.** The
  sector after a battle stood two sectors' growth above the one before it, 28.3% across a change of kind against
  `stepBand(false)`'s 23%. The curve no longer advances over a battle (`run.curveLag`, `curveOf`, `curveAfter` in
  `run.js`): the worst step between kinds over a battle is now 22.3%, held in `tests/curve.test.js` as any
  neighbouring pair's. See the fleet battles design, "Built: the curve over a battle".

## Fleet battles, PR 5 (your capital falling: the warp hole, leaving or staying)

- **The crippled clear's pay is the builder's reading** of the spec's "half a boss sector's clear bonus": half a
  capital raid's crippled clear (half `CLEAR_BONUS` × n and half the capital's clear share), with no sector credits,
  mastery or standing. The owner's own words say staying earns no clear rewards; if they meant the crippled clear to
  pay nothing either, `payCrippled` in `world.js` goes, and the fight simply goes on until you leave.
- **Staying has no end but the crippled clear or the hole.** A rival you cannot cripple keeps launching its fleet to
  its complement; nothing times the sector out. If play shows players stuck, a timer could close the fight.
- **The war's `warpHole` mover (0) is never tallied**: a battle left by the hole tallies `fleetLost` alone. When warp
  holes reach other sectors (the war design), decide whether a battle's hole counts too.
- **A crippled clear after the fall counts your fleet's bombers' parts** (the builder's reading of "if you cripple
  the enemy capital alone"): the half clear can come while you fly for the hole. If the owner meant your own hand
  only, `directBattle` should ask that you broke the last part.
- **The loss's message still says NO CLEAR BONUS** although staying can earn half of one (PR 4's text, kept: leaving
  earns none). Reword it if it misleads in play.

## Capital flicker fix

- **The Meridian's ring running lights cannot be seen** (found by the flicker fix's review; on `main` too): each
  spans the ring's outer face to a layer over it at the ring's middle, wholly inside the blue stripe round the ring
  (1.5 proud, 8 wide). Move them clear of the stripe (or the stripe off them) if they are meant to show.
- **Past about 2000 a capital's plates and windows can shimmer again** against their faces: a 24-bit depth buffer
  with the near plane at 0.5 cannot separate 0.5 there. A plate is a few pixels across that far off. If it shows on
  the bench build (a fleet battle's rival seen from your own capital's far side), the remedies are a larger near
  plane (global) or the skin drawn as its own mesh with `polygonOffset` (a draw call more per capital).

## Creature expansion, PR 4a (the Bloom playable: the side, its refit and look, its route)

- **Owner's call: the refit's shape.** The spec's "part of the hull becomes flesh" measured a net loss (×0.92 against
  an unaligned pilot, the Compact's ×1.12): the creature class takes kinetic at 1.5, and the harness counts every layer
  once, healing or not, as it does shields. Built as flesh on top (+40% of the hull) with −10% shield and an edge of
  ×1.08 on shields: ×1.081 on pulse, ×1.088 on scatter, within the 5% parity. If the flesh's healing should count, the harness needs a model of
  regrowth for shields and flesh alike.
- **Owner's call: the creatures in a Bloom pilot's waves.** As allies they made its sectors about half an unaligned
  pilot's; with their room filled by raiders, about 1.5 times. Built: left out (planned and dropped, so no draw shifts),
  except in the navies' border, where the navies' raiders fill their room (left out there it came to 0.7, under the gun
  tracks' floor). No creature flies beside a Bloom pilot yet; its Shoal ability (PR 4b) is where allies come in.
- **The Bloom's bands are tight at both ends.** Sector 12: Hegemony space 1.496× (ceiling 1.5×), the border's gunned
  0.901× (floor 0.9×). The edge (1.05 to 1.10 measured) is the lever between them; any change to Hegemony waves or the
  border's infighting will likely move one past its band.
- **The rank ladder is shared** (the owner's call): a Bloom pilot's capital, squadron, pilot and war perks do nothing
  until the Bloom has those systems. A Bloom pilot meets only the Meridian in a raid, as an unaligned one does.
- **Elite and named wingmen fused lose their kit shield** (`fuse` keeps the total as flesh and hull). Their kit's Nova
  shield then never fires. Fine for a beacon wing; revisit if the Bloom gets a squadron.
- **Deferred from the review (minor):** a Bloom pilot's flesh is not carried between sectors or legs (it starts each
  full: mildly generous, and the harness counts it once a sector); the ion twist does not slow the flesh's healing, and
  a shield cell's reset of the regen wait lets the flesh heal at once too; a fused wingman's shield kits (nova,
  refractor, bulwark) do nothing, as it has no shield; dropping a wave's creatures can empty the elite twist's wave (6
  of 11,200 planned), which then says ELITE and clears at once; the dock's stat sheet does not show the flesh; an aegis
  bubble takes the edge (kept: acid eats shields, the bubble's too). `groupCost`'s skip of your own side's ships does
  not fire today (planWaves drops them first); kept as a guard.

## Creature expansion, PR 4b (the Bloom's first three abilities: Rider, Wake, Shoal)

- **Owner's call: a Bloom pilot's navies' border, fuller.** At PR 4a's numbers its gunned floor (0.901×, floor 0.9×)
  left the Bloom's abilities 0.1%; the refit's edge and flesh could not open room (they move the Hegemony-space
  ceiling and the raid's floor the other way). Built: `run.js BLOOM_BORDER_WEIGHT` 1.05 (about a ship more a wave;
  that border now 1.291× maxed, 0.959× gunned). The alternative is PR 4a's border with each Bloom ability under 0.1%.
- **The model undervalues what fights for you.** As for the calls (Needles, Talons), the harness counts only the
  guns of what a Bloom ability brings, and a field ship's fire is tiny beside a maxed Wayfarer's: Wake ×1.003 and Shoal
  ×1.002 in the model. In the sim much of their worth is the fire they draw (each is a hostile ship beside you to the
  field's quarry roles). Counting that (as a squadron's wingmen are, `rivalsOf`'s `wing`) at a presence for each
  would make them worth several per cent and push the Bloom against its floors again (Compact space's gunned 0.980×
  leaves about 2%). Worth measuring in the sim before tuning either way.
- **Parity rule for three sides** (my rule): each Bloom rung within 5% of the Compact's or the Hegemony's same rung.
  The navies' rungs stand about two and a half times apart, so this is loose; tighten it if the navies' gap closes.
- **Owner's call: the capital raid is measured with no ability**, for any side (as before: the ability bands are per
  territory). By hand, the same model on the raid's fighters: a Bloom pilot's Meridian raid (0.903× gunned) comes to
  0.886× with the Rider, 0.901× with Wake or Shoal; the Compact's Bastion raid (0.910×) to 0.899× with beam surge or
  barrier. Measuring it for real (`raidCost` with the abilities' model) would fail the Rider and two of the Compact's;
  the choice is the raid's own floor for abilities, retuning those, or a fuller raid.
- **Deferred (minor):** a raised wreck or a shoal does not come along into a planet's next leg (the ability runs out
  its time there with nothing out); the Rider's leap is instant (no flight to its ship); with nothing to hunt the
  shoal dives at you and breaks off as darts do (they never fire): check it does not read as an attack (see the
  verify checklist); a Wake keeps no record of ships that died before it was fitted mid-sector.
- **Deferred from the review (minor):** your EMP erases the bolts your brought ships and your ridden ship have in its
  radius (they fire as the enemies' fire; a fleet battle's ships of your side already do); the HUD's edge-arrow pool
  is sized to the field, and what an ability brings stands outside its room, so with a full field and a shoal out a
  late hostile may go without an arrow; shots your ridden ship fired while yours and still in flight once it is let go
  pay no one; the harness adds an ability's strike to your damage on the boss too, though what the Bloom brings never
  fights it (no band reads the boss's time); the parity rule passes any Bloom rung between ×1.0 and about ×1.06.

## Wing fixes (2026-12-07)

- The way out (`ai.js mustEscape`) costs about 0.13 ms a sim step in a whole surface fight (0.21 to 0.35 ms; each flier
  near the ground flies about 28 steps ahead, 103 when it climbs out, a terrain sample each). If a surface fight's frame shows it, check each
  flier every other step (a held escape between) or sample the terrain every other point of the climb.
- Over a surface a wingman can hold its nose 0.6 rad or more off its wanted heading for up to 2.5 s (space: about a
  second at most): `steerToward` banks at most about 40° while the atmosphere halves the yaw rate, so a turn there is
  slow. And while the straight-line pull-up acts (low near its spot) it holds the wings level along its heading, so a
  wingman low by you cannot turn toward a spot behind it until it has climbed. Neither hits the ground now; if play
  shows a wing slow to follow your turns low down, bank harder in atmosphere (`steerTo`'s `ATMOSPHERE.bank`).
- A ship knocked by a contact low over the ground (its grip at `KNOCK.grip`) can still fall into it: seen once in the
  probe's 140 runs over the alien world (a Gunship knocked 46 over it) and once over the city (a Wayfarer knocked 28
  over the street, as on main). The way out flies the knock as it is; no pull-up saves a ship with no grip.
- The way out's forecast flies the ship's steering as it stands, but not all that follows the pull-up: a shaken ship
  (`shaking`) has its boost added back after it, a wingman's erratic jink (`erratic`) is applied after it, and a
  leviathan's forecast uses its role's flight numbers (`ROLE_STATS`) where it flies `flightOf`'s. None was seen to
  matter in the probes; fold them into the forecast if one is.

## Squad voices (your mates' callouts, the guardian habit)

- **Owner's call: an all-guardian veteran squadron lands about 5% less** than the same pilots with no wing habit
  (−5.8% ± 2.3%, 20 seeds; a guardian keeps near you, off the thick of the fight). The harness has no habits, so the
  bands never see it; with every veteran mate's fire 5.4% down, the Compact's sector 12 kill time with the beam carbine
  as a Sergeant, two places, a veteran and a rookie, would be 2.001 against the band of 2.0 (it sits at 1.999 today).
  The fresh rosters' mix (one mate in ten a guardian) is unchanged within its error, so `MATE_FIRE` stands. If the
  owner wants the model to know habits, measure each habit's landed fire and size a squadron by its picks.
- **No radio blip.** A callout is silent: every short tone the game has means something in a fight. A soft new sound
  (a squelch) would make the radio easier to notice; the owner's call.
- ~~**Rival aces say nothing.**~~ Rivals on the air are PR 3 of the radio (`2026-12-21-radio-voices-design.md`).
- **A guardian rival's charge is the side's last hurt ship**, one record a side: two guardians of a side answer the
  same attacker, and a hit on a guardian themselves leaves them to their plain pick (it is the grudge's habit).

## Creature expansion, PR 4c (the Bloom's last three abilities: Regrow, Acid spit, Shed)

- **Owner's call: the capital raid binds the Bloom's ladder.** As 4b reported for the Rider, the raid is measured with
  no ability, for any side. By hand (the same model on `raidCost`'s fighters, a rough cut): a Bloom pilot's Meridian
  raid, 0.903× gunned with none (floor 0.9×), comes to about 0.872× with Regrow or Shed, 0.887× with Acid spit, 0.878×
  with the Rider, 0.901× with Wake or Shoal; the Compact's Bastion raid (0.910×) to 0.892× with the barrier and 0.899×
  with phase blink. If the raid is to be held with an ability fitted, either the raid gets harder for a Bloom pilot or
  the three rungs come down to about the Compact's (×1.013).
- **Shed's shedding cannot happen to a Bloom pilot today.** The leeches and riders are the Bloom's, so its side's:
  none latches onto a Bloom pilot (tested by forcing a hostile one). Shed's worth is its husk and its drain-proof
  skin. If the owner wants the shedding to matter, a Tether's tractor hold (the Hegemony's) is the nearest thing to a
  latch a Bloom pilot meets; freeing you from it would be the owner's call (out of 4c's scope).
- **Deferred from the review (minor):** `stepBurns` walks the wing too, for a wingman a rider turned, which never
  happens to a Bloom pilot's wing today (kept as a guard).

## Squadron upgrades (the War tab's Squadron page)

- **A wing kit that adds fire.** The kit bought lifts its shield (and gives a rookie its module), not its guns: the
  squadron bands leave a regular no room to land more (a regular beside a veteran holds a gunned Compact pilot's
  sector 12 at 0.90005, floor 0.9), and the waves are planned in whole ships, so a part of a veteran's weight moves
  nothing (in a squadron of three places nothing changes until two veterans' worth). A kit that hits harder would need
  the wave sizing reworked finer than whole ships, or the bands re-cut; the owner's call.
- **More tracks not built.** Engines (speed and agility) and Nerve (breaking off later) change how a mate flies in the
  fight, so their landed fire, and each would need measuring against the bands as the kit was. A mate's ship as a
  choice (a player ship you own) likewise: it changes their flight, and each ship would need its own measure.
- **No cap on training.** A trained mate is a plain regular or veteran, which the bands hold at any count (a Grand
  Marshal's mates are all veterans), so the price is the only limit. If the owner wants promotions earned in the field,
  a course a run per pilot would be the cap.
- **No refund or respec.** Credits in a pilot left behind at a new front (past the three veterans carried), or in a
  pilot of the side you left, are not given back. Kept as the stakes.
- **Not in the squadron bands: armour, the ejection seat, the field medic.** Armour measured ×1.00 on the damage the
  wing lands; the seat and the medic act only when the campaign settles a run. They, and training, do move the war's
  pace (your side's active pilots push the line by tier, campaign.js `pilotReasons`): tests/warpace.test.js holds a
  roster with everything bought from the first run at a mean of 6.09 runs (floor 6), the quickest 4 (floor 4). If
  the push or the prices change, that test is the one to watch.

## Bloom descent, PR 1 (the alien world's look fix)

- **Owner's call: the alien planet seen from space** (`render/bodies.js`, uType 7) keeps its veins (glow 0.55, a
  dense `fbm` isoline). Left alone as outside the brief (the surface); if it reads too bright next to the new faint
  ground veins, the same treatment (narrower, dimmer) fits there.
- **Owner's call: the spores** (`render/weather.js` alien: additive aqua specks, opacity 0.85) are unchanged. At
  speed they streak pale across the dusky sky; if they compete with the faint veins, dim them.
- **Deferred from the review (nit):** the violet sky's zenith `0x221a46` sits at hue 251°, the blue edge of violet.

## Black square when a missile lands (shader NaN hardening)

- **Not reproduced on the build machine (Apple M2 Pro, ANGLE over Metal).** The cause is pinned to the shield bubble's
  rim by measurement (its `abs(dot)` passes 1 in rare views on this GPU, `pow` of the negative base left is NaN here,
  and one NaN pixel grows into the square through the bloom), not by a capture in play. If the owner still sees a
  square with shields down, the bubble is not the source; the bloom guard still stops any NaN or infinity from growing
  into a square, so what remains would be something else (see the verify-checklist line).
- **Reversed `smoothstep` edges (seen in the review, pre-existing):** bodies.js (`smoothstep(-0.3, -0.45, h)`,
  `smoothstep(1.0, 0.9, t)`), weather.js (`smoothstep(uBox * 0.5, uBox * 0.3, d)`), camera.js
  (`smoothstep(uBox * 0.5, uBox * 0.15, d)`). Undefined by the letter of GLSL ES 3.00, a reversed step on every GPU
  known; `1.0 - smoothstep(lo, hi, x)` would make them defined. No NaN either way (the edges never meet).
- **three's own chunks not audited** (for example the bump-mapped hulls' `perturbNormalArb`); a NaN from them would
  now show as a dark pixel, not a square.

## Creature expansion, PR 5 (the Bloom's gear: the acid sprayer and the spore pod)

- **The spore pod's catch is the model's guess.** The harness takes its cloud to hold `CATCHES.sporepod` (0.5) ships
  on average over its 5 s linger: a pack it bursts beside is in it at first and scatters; a fight's ships fly through
  it. Not measured in the sim. The pod's worth (×1.068) sits 4.6% over the Hegemony's siege mortar, near the parity
  rule's edge: if a probe finds the cloud catches more, its `damage` comes down with it.
- **The capital raid is still measured with no gear fitted** (as with 4b's and 4c's abilities). If the raid is to be
  held with the Bloom's gear, measure it as the gear bands are.
- **The sprayer's burn after a kill, and on the other ships a sweep sets burning, is not counted** by the harness
  (only the one ship the stream is held on): in play a sweep across a pack is worth more than the model says.
- **Parity's "or" (owner's call).** The Bloom's gear is held as its abilities were (4b): each piece within 5% of the
  Compact's same piece or the Hegemony's. Against the Hegemony's the pod is 4.6% over and the pair 4.8%; against the
  Compact's alone (the navies' pairwise rule) 6.3% and 8.5%. If the owner wants the stricter reading, the pod's `damage`
  comes down (the pair then needs the sprayer's burn too) and the Hegemony ceiling has room for it.
- **The gear bands are the territory loops only** (defence, attack, capital, rival, open, border), as for the navies'
  gear: escort, defend and intercept sectors (and the raid, above) are measured with the stock fit.
- **The harness adds the sprayer's burn and an Acid spit's burn in full**, where the sim keeps one burn a ship: a
  sprayer-and-spit pilot is over-counted. No band fits both today.
- **Deferred from the review (minor):** none beyond the three above.


## Save slots (save-files), deferred review minors

- The Autosave is one shared slot, last writer wins: a weaker game on another port can replace a richer autosave. A Load keeps the game it replaces in `before-load`, and named saves are the real safety; per-port or rotating autosaves are the next step if it bites.
- The Saves dialog's status line is rebuilt on every redraw, so a screen reader may not announce it. Keep one live-region node across redraws.
- `writeAtomic` does not fsync before the rename.
- A loaded save restores `lastRun`, so the page may open on that run's summary screen before the dock.

## Avoid the bodies (capitals clear of planets, pilots clear of a star's heat)

- **Surface hazards not measured.** Lava (and a surface's storms) hurt ships over a surface; this fix covers the big
  bodies in space only. Whether NPCs fly into lava as they flew into a star's heat was not measured.
- **A capital turned well off your heading.** Placement keeps a capital as near its old broadside as is clear: its nose
  flipped first, then its frame turned by up to 180 degrees. Near a planet a raid's capital may arrive to your side or
  behind you rather than ahead; if the owner wants it always in view, a nearer distance could be tried before a turn.
- **Deferred from the review (minor): the look-ahead does not foresee a turn.** A capital's `offBody` compares its hull
  ahead and now in the same turn, so a turn for the edge or the fight that swings its stern toward a body beside it is
  caught only by the floor (which now keeps it moving: see the capital ships design). Measuring the turned hull too
  would let it slow or turn off sooner.
- **A hand-placed capital.** `warpCapital` still places exactly where told (the tests, and callers that chose a clear
  spot); a capital placed inside a body by hand stays there (it may only move farther out).

## HUD names (names over ships, roster cards, the enemy's roster)

- **A card's words go stale for flares.** A card's title and aria-label are written when it is built, so the flares
  module's throws in them ("FLARES ●●") do not count down; the chip's dots do.
- **A named pilot's card says their callsign twice in its words** ("KILN ★ · VETERAN KILN · ..."), as `kitLine`'s
  rank carries the callsign. Harmless; a words line of its own for the cards would drop it.
- **Three or four anonymous elites of one role read alike** on the right ("DART", "DART", "DART"): nothing in the
  world tells them apart to number them by. Your target's card is outlined.
- **The right roster's work each frame:** `foeRows` filters and sorts the enemies and builds chips and words for up to
  four cards every frame, as `rosterRows` already did for the wing. Cheap at these counts; a cache keyed on the
  enemies' ids would remove it if the frame probe ever shows it.

## Ground sites PR 1 (readable targets), from its review

- **Effects sized by the hit radius.** A required ground target's `radius` is 1.15/0.9 of its drawn one (its hit
  area), so what is sized or placed by `radius` sits about 28% past its drawn hull: its death blast and shockwave
  (`explode` size), its shield flash bubble, `burning` puffs, the acid spit's hit point, a hive's or egg sac's spore
  vent (`ventOf`), a spitter's glob launch point, its breach-mark ring. Cosmetic; sizing them by `plan.radius` would
  fix it.
- **Wreck chunks through a stand.** A target shot off a district's stand drops its chunks to `terrain.surfaceAt`, so
  they fall through the stand to the street (render/actors.js wreckage). Landing them on the stand's top needs the
  wreckage to know the stands.
- **A generator's guard near another dome.** The guard steps 42 out from its generator, away from its own dome, but
  only the generator is kept clear of the other domes: over 1200 plans the nearest guard centre came within 6.1 of a
  neighbouring dome's edge (12.2 on main). Cosmetic; checking the guard's spot against the domes would fix it.

## Ground sites PR 2 (shields you can trace, breakable shields), from its review

- **The dome messages' routing is untested.** main.js's first-hit message (`domeTaught`, once a run, your fire only),
  the generator's blink (hud.js `blinkTarget`, cleared on each sector) and the domeBreak/domeBack/domeDown messages are
  checked only by their texts and the sim's events (`owner`, `guarding`); the HUD has no DOM test harness to drive
  them. Worth one if the HUD's routing grows.
- **A teaching message mid-fight.** SHIELDED_TEXT takes the message slot for 4 s on your first dome hit, over whatever
  it held (as every message does). If it ever hides a warning that matters, give it the comms feed instead.

## Ground sites PR 3 (the six layouts), from its review

- **"Shield dome down" waits for a message that may not come.** main.js shows DOME_DOWN_TEXT after DOME_NOTE_DELAY,
  timed to follow a generator's target-down message; a network's dome dropped by its last relay (not a required
  target) has no such message, so its note comes a little late. Cosmetic; showing it at once when the last source was
  a relay would fix it (the event would need to say so).
- **Lava shelves read poorly from altitude.** The shot of a lava surface's shelf outpost (`npm run shot -- sites`) shows
  the pads hard to pick out against the crust's glow and the ash. A paving colour of their own on lava would help.
- **An ocean's third site.** An ocean has two layouts, so its third site repeats one, or where neither has room is a
  camp on a shore (6 of 60 sites over seeds 1–20). A third ocean layout (a rig?) would end the repeats.

## Boss odds PR 1 (a boss in about half the sectors, the final wave), from its review

- **No boss fire in the model.** `tests/curvekit.js` costs a boss as work and time only (`bossSoak`, `bossTime`), so
  a boss sector's attrition is its waves' alone and a boss-less sector's attrition over it is reported, not held
  (`overBoss`; the boss odds design's Built). Modelling each boss's fire on you (its host and parts) would let the
  owner's "boss included" measure hold attrition too.
- **`tests/tools/bloomgear.mjs` measures only the boss shape.** curve.test.js runs the Bloom's gear and parity on both
  shapes, so a pass there can still fail curve.test.js's boss-less checks. Give it `finaleOf` as squadmix.mjs has.

## Boss odds PR 2 (planet flow variants), from its review

- **A boss-less surface has no way out but its targets.** The spec has the ceiling turn you back where there is no orbit
  boss, so the old "climb to leave anyway" is gone there: a required ground target that could not be reached or
  killed would hold the run on the surface until the ship dies. The review found no such target (ground targets are
  fenced, every dome falls with its generator), but ground sites PR 3 (layouts) and PR 4 (moving targets) should keep
  every required target killable, or the owner may want a valve (a gate after a long while, say). For the owner.

## New primaries PR 1 (the Needle gun, the flak retuned, the carriers' frame), from its build

- **The homing cuts are fitted, not derived.** `KIT_HOMING` (now `KIT_LANDS`, 4.2) is measured on an elite dart and strafer at a player
  weaving one way (±0.3 rad, half throttle); `KIT_HOMING_ALLY` (6.8 × stray²) on an elite wingman against a pack of
  raiders 500 ahead. A pilot who weaves harder, or a fight at other ranges, lands the darts' homing differently. A
  named rival pilot takes the enemies' figure though their aim strays up to 1.8 times as far (the pilot budgets hold).
  Re-measure both if the AI's aim, the dart's `turn`/`seekCone` or `KIT_RATE` change.
- **A Needle-gun elite is deadlier against a slow or still target.** `KIT_HOMING` (now `KIT_LANDS`) is set at a weaving player; the
  review measured (30 seeds, gun only) an elite's darts landing ×2.5 (dart) and ×4.2 (strafer) the pulse blasters' on a
  still player, ×1.5 and ×3.2 with the wing beside you. The elite budgets (`tests/elitewaves.test.js`,
  `tests/pilotbudget.test.js`, measured on a still player) hold inside their 1.75× slack, but a freighter or a station
  under fire takes more. A cut by the target's speed (or the dart's `turn` for kits) would even it; for the owner.
- **Ally fire was re-measured by gun, with stand-in pilots.** ELITE_WING_FIRE and MATE_FIRE were checked in a squadron
  attack with every wingman on one gun at a time and a stand-in pilot of one accuracy (all four traits at it), not with
  a fresh roster's mates at their own traits and habits as MATE_FIRE was first measured. The scratch tools were not
  committed; a committed ally-fire tool would make this a one-liner next time (the Arc caster's and the Ricochet
  gun's PRs re-measure both).
- **`KIT_SCALE.flak` 0.3 was set on a still player** (the elitewaves/pilotbudget budget shape). Against a pack, the
  wider blast lands more of a kit's flak on your wingmen too; not measured.
- **`tests/tools/primaries.mjs`'s envelope line takes the worst over all territories;** curve.test.js checks each
  territory. A gun can read "inside" in the tool and fail one territory in the test.
- **The Bloom on the Needle gun breaks its kill-time ceiling (1.046) in the Compact–Hegemony border,** beside the
  attrition ceiling in Compact space the spec names (1.173); both inside the scatter gun's and rail driver's envelope,
  as ruled. The open question is the backlog's "Sides, PR 1": should the bands hold on every primary?

## Ground sites PR 4 (moving targets), from its review

- **A convoy's road search is slow where no road fits.** `gen/convoys.js` `openRoad` tries up to every site pair × 40
  shelter spots, an A* each: about 0.1 s a surface on average, up to about 0.4 s (a desert) as the surface's sim is
  made, against 3–19 ms without a convoy. Cap the searches a pair, or prune spots by the road they would need.
- **Bridge decks are planned on the ground before the pads level it.** A deck ending in a pad's rim would show a step to
  the road. None seen: the pads keep off the road, and the ruins keep SITE_GAP off its clearing.
- **Rocky worlds rarely find a road** (about a third of their rolls): the shelter's ground (relief 35 under 52 by 32)
  and the road's length (600–2000) reject most tries. Turning the shelter and longer roads did not help; a shelter cut
  into a slope (a tunnel mouth) might.

## Encounters fixes (encounters-fixes)

- A Bloom pilot meets no rival flights (`castFor` in `src/sim/campaign.js` gives none to a side not at war), though
  the Encounters tab now shows both navies' pilots. Owner to say whether the Bloom should meet them.

## Squadron sectors down to 30% (squadron-share)

- **Weak play barely loses the war** (`tests/warpace.test.js`): 17 of 30 campaigns against a floor of over 15 (54% over
  300; it was 65%), since fewer defences means fewer front lines lost. The next change that takes defences or defends off
  the route must re-measure; `MOVES.frontLost`, not the floor, is the lever.

## Capital and boss parts, and the Bastion's hull (capital-parts)

- **A turret's shader compiles as the first turrets arrive**: `turrets.js` draws them instanced, and `ships.js rimSwatches`
  holds only plain meshes, so the instanced program is compiled mid-fight (as before this PR). Add an instanced swatch.
- **A leviathan's node touches the next segment's hit sphere** by 0.2 at its biggest, and a **maelstrom's turret base
  overhangs its section** by up to 0.5. Neither shows in play; `tests/partsfit.test.js` covers neither.
- **The Bastion's bronze bands and its parts' bronze are close** (their glow and rim tell them apart).

## The bounty ace buffed (bounty-ace)

- **A light ship meets a wall at sector 7.** The ace's dodge eases in from sector 4 (the spec's Built section), and the
  last steps, to 3 times a rival's rest and then a rival's own, cost a lighter ship most: half upgraded, the scripted pilot
  takes a median of 29 s in sector 6, 56 in 7 and 70 in 8, and with nothing upgraded it does not down one in 120 s from
  sector 7 (38 s in sector 8 before the dodge). It weaves on a fixed rhythm and fires no secondary, so it is a warning, not
  a measure. If it plays so, ease the dodge in to a later sector (`ACE_DODGE.full`, which moves the gunboat's
  `ACE_EASED` hull and gun with it); sector 8's `ACE_FLOOR` holds how far. A fully upgraded ship downs a sector 6 ace a
  slug sooner (19 s) than one that never dodged (21): its rare rolls there help you a little.
- **An ace you leave alone lands more than it used to** (`aceduel.mjs --away`; the spec's Built section): about half as
  much again at sector 8 and over three times from sector 12, on a pilot who neither turns to it nor fires. No
  term holds it. If a bounty's middle wave feels unfair while you clear the rest, `ACE_FIRE` or its second secondary's
  sector are the levers.

## Bosses that last (boss-staying, PR #269)

- **The suite does not hold a half-upgraded ship's times** (39 to 67 s at sector 12) nor a stock
  ship's at sector 12 (287 s on a leviathan). The tool prints both.
- **The hits of one step that come after the one that takes a prism to 30% still land**: it shatters as the step ends.
  The worst seen in 16 fights was 29.55%.

## The carrier's course (carrier-course)

- About a pilot who cruises near a planet or a star, a carrier now and then brushes into its harm: 8 fights of 133 in a
  sweep, against 14 before the course, the deepest 85 (belt, seed 7). A leg is looked at only as it begins, with the
  pilot where they were. Trace that seed first; looking again part way along a leg may be all it needs.
- A pilot parked within 20 of the arena's edge can draw it past the edge by a few units (one fight in 38).

## Voices for the squad (radio-voices)

- **A guardian talks more than the rest.** They turn on whoever is shooting at you about six times a sector, and get most of
  the saves too, so a run with one can be a third their voice. That call is said whenever the air is clear, as before the
  overhaul, and the spec gives it no odds; a half (`CALLS` in `src/sim/radio.js`) would space it out, though it hardly
  moves the repeats (57 to 56 in ten ordinary runs). The owner's call.
- **The count, streak and spree calls have two lines or one each**, so over ten runs they are what you hear again first.
  The spec's PR 7 (the squad's lines doubled) should start with them.
- **A promotion from kills is not in the news.** `pilots.js settlePilots` reports a pilot as promoted only when the run's
  own experience takes them over the line, not when a kill's did. As before; seen while adding `last.up`, which counts both.

## Radio memory

- **The lines about the past are seldom heard** until rivals are met more often (rival flights PR 2). If still seldom
  then, the forced flight could count a rival who has a deed with a squadmate as one with a score to settle
  (`campaign.js castFor`'s `rival`). That changes what flies against you, so it was not done here.

## A cheaper step (step-cost)

- **The obstacle grid's faster query is built and left out.** `createSpatialGrid` marking what a query has taken by
  number, in place of a set a query, took (alone) 31% off the prism's step, 10% off a squadron wave's and 5% off a wave
  with a rival flight, behaviour unchanged; in another sitting, with `push` and
  `shelterOf`, 28%, 17% and 18%. It is in commit 28eee92
  (`git fetch origin pull/291/head`, then `git show 87db46e -- src/sim/collision.js`). Left out because the prism's
  fight is the yardstick: it gains most, so every limit set against it tightens (`capitalperf`'s "your capital's
  squadron, its boss's fight within 40%" failed). **It needs first a baseline that doesn't move when the sim gets
  faster.**
- **The sim is not what heats the computer.** A squadron fight's step is about 0.1 ms, under 1% of one core at 60
  steps a second; look at drawing (`npm run heat`).

## Capital raid PR 2 (the scramble)

- A raid's marks allocate a few arrays and closures a frame (`raidMarks`, `stepsOf`, `layoutMarks`).

## City life (city look PR 2), deferred from review

- `render/citylayout.js`'s `busyness()` repeats `HEART` and `OUTSKIRTS` of `gen/city.js` (1300, 2100), which are not
  exported: export and use them.
- Past the light budget the outskirts have road pools with no lamp over them.
- The high view over a city costs more GPU time than before (see the spec's Built section): if the laptop runs hot,
  the steam's size and the craft count are the places to cut.

## Capital raid finishers (PR 3's review, deferred)

- `render/finisher.js` makes two closures a frame while a finisher runs (`crackle`, the columns' loop).
- Nothing tests banking a run (closing the page) in the middle of a finisher; it banks by `endRun` as any sector does.

## Read the fight (fleet war build 1)

- A hidden part is placed by the way it faces (`markSide`), so the coolant line at the fore end of the Bastion's canyon,
  which faces aft, reads `AT THE STERN`.

## The leviathan's offence (its PR's review, deferred)

- Wingmen inside a leviathan glob's burst now take its blast, where a glob used to strike one ship. By reading, not
  measured: `wingshare.mjs` flies squadron sectors, which have no boss.
- The aegis bubble soaks clinging acid, so a shield refills under it while the gauge says ACID (as under any drain).

## The fleet (fleet war build 2)

- Two ships of a group flying together have their job marks' words one over the other (`BREAKER` on `BREAKER`).
- `fleetjobs.js` `fair()` does not look at sides. Nothing reaches it today (no fleet ship changes side with a quarry of its
  new side's held); look again if one ever can.
- A battle pays more than it did (see the design's Built: build 2): build 4 sets the win rates and should set the pay with them.

## The commander (fleet war build 3)

- About one or two unaided battles in a hundred end past 0.15 (0.18 at most; 3 of 192): the swing is in the capitals' guns, not in what is sent.
- A strong pilot has all the rival's bays down in two and a half minutes, and its fleet is gone for the rest: build 4.
- A repaired escort, Aegis or Tether left aboard with no other group to go along with never leaves.

## Capital damage (living capitals PR 3)

- An ordinary hull hit leaves no mark on a capital, only a broken part does; a broadside's blast leaves none either.
- Bays and the Bastion's engines are never crewed at their breach: there is nothing there to stand on.
- A breach that opens within 2 s of another burning out can take its place, so that one goes out at once.

## A call for help, trust and the warning (radio PR 5)

- The squad list covers the lower left of the screen's edge, so an edge arrow there (a warned enemy's, one on a mate who
  calls, any other) shows through it only faintly. It was so before; the radar still marks them.

## The ovarch's body (boss offence PR 3)

- On High its lit veins and eyes bloom to near white up close; judge in motion whether to dim them.
- Its tendrils trail well past its radius, so the Encounters pane may crop their tips (not viewed).
- Its hit boxes do not cover its legs, mandibles or tendrils (a ruling, in the spec's Built).

## Quarter and the one on one (radio PR 6)

- **The war map shows a rival you let go as one sighted**, with nothing to say they were spared; their dossier says it.
- **The one on one's odds are unmeasured against a person**: your wing fires on a rival until you accept (the spec's rule), so a
  quick wing can end the call before it is answered.
- **Quarter and the one on one are rare in early runs** (to sector 4: one in 29 to 38 runs): flights are few there and a call
  needs a history. Widening would be a call from a rival with no history, or an unsteady one (not agreed).

## Hangar command PR 3

- **The shuttle is hunted but was never shot down** in 89 probe flights (pods up to 1,100 off, squadron sectors and
  battles): the enemy goes for it 0 to 15 s a trip. A real risk would need it to draw more attention than a wingman.
- **A pod is not found by an edge arrow**, only its mark in view and the radar: arrows are for ships.
- **A hire is fixed as the run launches**: a pilot who recovers or a rank won in the run changes nobody on the card.
- **A Bloom pilot has neither**: the Hive-ark sells nothing yet (its shop is its own build), and a brood creature leaves no pod.

## Hangar command PR 2

- **Fighters and the elite are not felt in a fleet battle's margin** (within noise over 12 seeds); they are company
  and fire round you. Stronger would mean tougher ships, not cheaper ones.
- **A Hegemony pilot gets far less from the bombers** than a Compact one at the same price; cause not found (telling the
  commander is not it).
- **While you fire in a squadron sector**, an `Attack` ship off its turn covers you, so it behaves much as `With me`
  (it has a target 47% of the time against 45%).

## Hangar command PR 1

- **Calling home rarely matters in a squadron sector**: wingmen are seldom under 70% hull there (`callhome.mjs`); it
  is in fleet battles that it does.
- **No radio lines for being called or for being home** (the design leaves voices to the radio's builds).
- **A mate lost aboard as its bay is destroyed reads as burned** in the news.
- **Rarely, a ship coming home circles its bay's approach** and takes over a minute (1 of 255 calls in a probe);
  `Stay out` takes it back.

## Quarter and the one on one more often (parley-often)

- **The war's model has little room left** with a bought roster (6.12 runs of at least 6, `tests/warpace.test.js`).
- **Fewer oaths** (0.31 to 0.26 a run at ordinary play, 0.48 to 0.22 strong): one let go owes you instead. If grudges feel
  thin, `FLIGHT_CHANCE` or who swears is where to look.
- **`ONE ON ONE` and `SWORN · YOU` under one nameplate** is long; not looked at.

## Capital traffic (living capitals PR 4)

- A craft that cannot draw out of your way without entering the hull vanishes in 0.3 s; check by eye it does not pop.
- Switching High to Low in a sector keeps a capital's High traffic (and bays) until the next sector.
- The camera cut-off and the glass going dark are held only by a test of the shader's text.
- A ship carrying its parts has no trams, cranes or hull crews either, so a fleet battle's capitals never show them.
- Traffic is small against a 900-long ship: from 600 it reads by its lights alone. Check by eye whether that is enough.

## The Bastion's doors (living capitals §5.4)

- The sim holds the doors with no memory of its own: an enemy that leaves 200 before the 4 s hold runs out never shuts
  them, and they reopen at once when one leaves, while the view keeps its shutters closed 4 s more.
- At a sector's start the doors take 0.6 s to open, so the roof shuttles begin to fade in and out again.
- Frame rate with eight doors open in your sector was not measured (`capitalperf` and `fleetperf` pass).

## The ovarch's attacks (boss offence PR 4)

- A burst needs boost to escape: one who has just emptied the tank at 293 can only use a rock or a gap. Not measured.
- A Mattock that starts 0.5 s after the tell can still be caught from 293.
- No ceiling on the strafer's hull a minute against this boss (the leviathan has 900); a muted player facing away gets
  no warning of a burst.
- The sac's vein arcs (top, underside, sides) do not match the wall's quarters (before, behind, sides).

## The Ironclad (side ships PR 3)

- The turrets' and shells' aim error (`FLANK.spread`, 7° and 12°) is what keeps their share down: the slugs land at most
  four per cent of their full fire in the sim, so they read as suppressing fire more than as hits.
- With weak hands the batteries land up to 48 per cent of the damage (no wingmen, sector 12).
- It clears the waves in the sim about two and a half times as fast as the Wayfarer: the batteries finish what the hands
  cannot line up.
- From the chase view its engines' flames wash the stern pale: flames are sized by the ship's radius.
- `npm run shot` without `--gpu` timed out on its screenshots on a loaded Mac, the `shepherd` scenario too.

## A duel that lasts (branch `duel-length`)

- An average or weak pilot reaches the time limit in most rookie and regular duels: toughness and fire cannot part them
  further. It would take a change to how the limit is judged. (A strong pilot's 95% of rookie duels is mended: see the
  spec's "Built: tougher rookies".)
- **An average pilot's duel rate has a thin margin**: about 44% over 1,152 duels against a floor of 40, on a test of 96
  (`tests/duelrates.test.js`, 51% on its seeds). A change that only draws differently could fail it: measure 288 a roster
  (`npm run remote -- duelfight`) before believing it.
- A good pilot's veteran duel is 78 s in the middle, not 2 minutes, and 29% of them end with you dead.
- A strong pilot's rivals are 5.52 of 8 fit after 30 runs, a whisker over §5's floor of 5.5.

## The Shepherd (side ships PR 1)

- The drones' trails keep a point a frame, so they are half as long at 120 Hz.
- **A drone aims with no hand's error** (it leads as `stepDrone` does), so its damage was cut under the design's 5.5 to
  keep the pack's share down. A spread on its aim would let the bolt hit harder and look less exact.
- **The pack's share still rises against small, quick ships** (squadron duels), where your own aim lands least.
- **The drones fly through rocks and structures** (the design's ruling); not looked at in a city or the Storm Fort's lane.
- **The model's pack term is not what the sim lands** (the model's gun lands every shot); the sim share is measured by
  `node tests/tools/sideships.mjs sim` and no test holds it.

## The Shepherd's perks (side ships PR 2)

- **No test holds the sim's lift of a perk**: `node tests/tools/sideships.mjs sim --perks` measures it, and the model's
  `PACK_PERKS` (curvekit.js) is set from it by hand. A change to how the pack picks should be measured again.
- **At a boss a taught pack lands 1.2 to 1.8 times the plain one** in the sim: the costs were set in waves and squadron
  sectors. Picket on its own, before rank 2, stays a fifth over the model there too.
- **Pack tactics' breaking off saves few drones**: as many are out without it.

## Boss offence PR 5 (damage past sector 6)

- No ceiling on the strafer's hull a minute but the leviathan's; see the spec's "Built: PR 5" for what each would need.
- `bossfights.mjs --share` scales every hit, the fighters' too: a rough stand-in for dodging, not a dodging pilot.
- The maelstrom wins 0 to 2 of 24 at sectors 8 to 20 against a scripted pilot taking half of every hit, with or without
  the growth.

## The prism and the Ironmaw move (`prism-ironmaw`)

- The ovarch's swimming (boss presence spec §2) was never built; it is the last boss that hangs still.
- The haul's roar is the atmosphere-entry sound, with no falloff by distance; with sound off only its movement tells it.
- The reflected bolts are small and easy to miss against a bright star.
- The Ironmaw's machines' pulse glow is hard to see head on against its maw.
- The maelstrom's cause is its body, turrets and flung debris; its own change.

## The scatter gun (weapons design PR 2)

- **Owner: the scatter gun fails §4** (the spec's "Built: PR 2" gives the figures and three ways out). The open question
  in "Sides, PR 1" (do the floors hold on every primary?) now decides it.
- **The model rates only your scatter gun by what it lands** (0.5, the spec's "a proposal on top"): every other gun is
  still rated as landing all of it, and enemies' and allies' scatter keeps the hole in the middle.

## Hive-ark, PR 1

- Its arrival, roots and maw reuse existing sounds (spec §5 asks for its own groan, tearing pop and hiss).
- Look pass: the Meridian's ring sleeve is not fogged, so in a thick nebula it shows from 700 off when its hull does
  not. Fog it as the ark's membrane is (`render/shield.js`), or not: an owner's call.
- `tests/tools/finisher.mjs` has a scripted pilot that never waits out the maw's breath, so its damage figure for the
  ark is the worst case.

## New primaries PR 2 (the Arc caster), from its build

- **How often a leap lands.** The model takes `CHAIN_FINDS` 0.6. Seeded packs in `tests/arcsim.test.js` (a level-1
  bolt, two leaps): 0.26 for 2 darts within 200, 0.56 for 4 within 250, 0.66 for 6 within 300. A lone ship: none.
- **A leap chain starts only from a hit that takes something off the ship struck.** One an aegis bubble soaks whole
  leaps nowhere.
- **Leaps ignore capital hulls and the ground,** as they ignore rocks: one can strike an open part no shot could reach
  from that side.
- **The hit that jams a gear restores its hull, so it starts no chain** (nor does any hit answered by a refill).
- **Over bright ground (ice) your arcs stay pale.** Each arc has a rim in its side's colour, which keeps allies' blue
  and enemies' red clear; your own leaps' glow still washes toward lilac white, and your strike on nothing is faint.

## The Brood, PR 1

- A veilwing's rake and a needlefin's nip are not built: every creature spits acid (see the spec's Built).

## The Brood, PR 2 and 3

- The margins with a brood are thin (the gun tracks' floor, sector 12's attrition and the hatchlings' kill time): any
  buff to it, or a change to the Bloom's gear, will need `BROOD_WAVE` and `ELDER_WAVE` re-tuned
  (`tests/tools/broodmargins.mjs`).
- A mimic lies shut only in flight; a boulder waiting on a planet's ground is not built.
- A seed card does not say what it costs while the brood is full.

## Brood stages (branch `brood-stages`)

- **The brood's peak share of kills rose with elders:** 42% for average hands and 31% for good, from 37% and 27%. An
  elder that deals 1.4 times a hatchling's damage takes more of the kills, and the waves cannot grow enough to matter.
  Holding the old peak would put an elder back near 0.96 (1.1 times a hatchling). The owner's call.
- **Three elders are slower than two for good hands** (136 s against 129), though faster than three hatchlings (146)
  and than three elders before (139): three hunt two at a time.
- **One creature brings the same waves at any stage**, and fed broods of more bring only a ship or two more: any more
  passes a ceiling in the bands.
- Feeding was not measured in the Hive-ark's home sectors (their bands hold).

## Main batteries (branch `main-batteries`)

- **The barrels' solid does not turn.** In a fleet battle a swung battery's collision box still lies fore and aft (a
  20 by 8 slab, 70 long, just over the deck): bolts and ships can hit nothing there, and pass through the drawn barrels.
  Fix, if the owner notices: take the `barrels` boxes out of the collision hull (the barrels then fly-through, like the
  point-defence guns' barrels), and re-run `simtrace` and the fleet numbers.
- The extra shells (batteries past the sim's four shots) make no sound of their own and their landing is not the sim's.
- A beaten ship's sections are drawn from its solids at rest, so guns frozen on the rival lie fore and aft again as the
  hull splits (partly hidden by the blasts).

## New primaries PR 3 (the Ricochet gun), from its build

- **A bounce finds less in a real fight than in a pack:** 0.26 second ships (average hands), 0.18 (good hands), as
  foes fly further apart than the 260 reach. Reach 450 gave 0.28 to 0.35; the owner's call.
- A slug that misses straight ahead is hidden behind your own ship in the chase view, as any primary's bolt is.
- Over ice the legs are thin lines; the ground bounce is the faintest.
- `tests/tools/primaries.mjs --squad` runs out of memory on the Hegemony's mates; `tests/curvesquad-*` and
  `squadmix.mjs` cover them.
- `npm run gpuframe` has no scene that fires it.
- About 1 bounce in 100 on ice and in the city meets the ground or a prop again at once, spending the next one.
- Something in the sim keeps a reference to `world.js`'s scratch `_at` (`barrierStop` emits it uncloned, for one): when
  a bolt's stop point was left out of it, `simtrace.mjs` differed in 17 of 77 scenarios flown with no Ricochet gun in
  the game. It is written as before; the aliasing wants its own fix.

## Guns that turn (living capitals PR 2)

- **A broadside on a bright sky is modest from a kilometre off.** Larger flashes, smoke and shells make it readable, not
  striking; at Low the shells are thin streaks. The next step, if the owner wants more, is a longer-lived glow along the
  firing flank, within the no-glare rule.
- **The Meridian's small mounts are low in contrast** (the hull's own navy on tan, or navy on shade): they read as
  turning close by, hardly at all from the usual distance. Their beacons are small red points from there.
- **On a ship carrying its parts a turret's beacon sits against the turret's own glow** and reads faintly.
- **`npm run gpuframe` fails on the `raid` scene when it follows `yours` in one run** (`Cannot read properties of
  undefined (reading 'find')`, on main too): run `raid` alone.

## New primaries PR 4 (the Beam carbine), from its build

- **The beam is short on screen:** it runs straight ahead, so from the chase view it is a shaft from the nose to the
  centre. Seen from the side (a wingman's view) it is long, but only your own carbine is drawn.
- **Over ice on High the warm beam is pale:** the bloom lightens its core against the snow. The deep-blue edge carries it.
- The warmth bar writes its width every frame while the carbine is flown, as the other bars do.
- A tick takes about a tenth of a second: a target crossing in that time can leave the beam's end a little behind it.
- **A pool shot's last part step is not hit-tested** (`projectiles.js step`), so every gun's true reach falls up to one step
  short of its range (the Ricochet gun and the carbine set their numbers round it). The fix is to sweep that part step;
  it moves every gun, so `simtrace` and the bands want re-running: its own change.
- Rarely, as a ship first enters the beam, an older tick's miss arrives after the hit and the beam shows its full length
  for a tenth of a second (strikes carry no fire time).

## The penetration missile chains (pen-missile)

- **The attrition and kill-time ceilings are not held** with it fitted (up to about 7% over); `curve.test.js`
  stops it growing, the question in the spec's Built section.
- **A wave rarely offers six fresh ships**: a level-5 hit breaches about 1.3 to 1.6, so levels 3 and 5's counts add
  little outside dense fights.
- **A fleet battle at level-3 hands measured a slightly smaller margin** (0.42 to 0.36, three seeds): not looked into.

## Fleet war build 4: the rival's squadron

- **Your shots carry no source** (`spawnPlayerBolt`, drone bolts, the nova blast): `flying.hurtBy` never names you, so a
  flight's "hit by you" (`rivalsquad.js`) misses your main gun. Strikers record their attacker in `hurt` instead, as
  fleet ships do; giving the shots a source changes how flights fight, so it wants its own change.
- **"Attack" sending your mates at your `NEXT`** waits on hangar command PR 2, which builds it.
- **The Meridian is favoured in the unaided battle** by about 0.03 of a bar: flying for the Compact you end ahead in
  about 80 of 96, for the Hegemony in about 30, always within the band.

## Hive-ark, PR 2

- **A fall is outside the bands**: a home sector the Hegemony attacks, one of a brood of one or two lost early and never back,
  models at up to 110% of the attrition ceiling (`broodmargins.mjs --regrow never`). Older than Regrow, which eases it.
- **Regrow's bands know one fall**: two fallen with one bought, or a second fall after the refill, are not modelled.
- The home ark's skimmers fire seldom: they fly as darts do, and break off before most shots at a slow mover.
- The home ark's sacs do not show a skimmer budding before it leaves.

## Bloom descent, PR 2 (a Bloom pilot's own ground)

- **A planet sector's surface legs are banded nowhere but here**: every other surface's fight is outside the model, and
  no planet sector's space and ground are summed.

## Fleet war build 6, the spectacle

- A capital's broadside makes no sound of its own as it fires; only a shell that strikes you does.

## Seen on 2026-12-23

- **Big blasts glow square.** The game's own bloom leaves a square edge round a large, very bright blast; it shows in films taken
  close by. Small, in the bloom pass.
- **`npm run shot -- jump` fails on its default seed** (the scenario, not the game); `--seed 7` works.

## Mines that hunt (`hunting-mines`)

- `mines.mjs theirs` flies hands who never boost away and hands who always do; a person is between. The model takes the first.
- A mine tender's shell and a mortar's mines are in no part of the difficulty model (no satellite or ground gun is). Circled
  120 to 300 out for a minute at sector 5, a tender's took 3 hull at most (none before); a mortar's were not measured.

## Lighter battles, PR 1 (the step)

- **On GitHub's machines two of six bought-out battles still step at 1.81 and 1.87 times the prism's**, over the 1.6 aimed
  for (the limit is 2; no test times it there). Nothing large is left in the step: `ward` and the wing's `strikeFoe` measure
  every enemy each step, and the step's own loops pass over the capitals' idle parts some 25 times.
- **`tests/shipshape.test.js` flies six kinds of sector.** A field given late to a ship met only in others is not seen; it
  makes those sectors a little dearer and nothing else.

## Fleet war build 5: repairs in a battle (battle-repairs)

- **A shield repair is nearly always stopped** (about 1 in 20 finished, by the scripted pilots) as the rival's strikers go
  there first; more hull while the crews work barely helps. A repair that is worth fighting for wants its own idea.
- **A pair of bays repaired moves nothing** measurable (0 to 0.003 of a bar) at 940 in sector 8: price, or what it sends.
- **A bay under repair shows no crew**, only low fire and stuttering lights: there is nowhere at its mouth to stand one.

## The ship kit (`ship-kit`)

- `docs/mockups/ship-looks/` (and the enemy and Switchblade mockups that import it) still draws with its own copy of the
  kit, which now lives in `src/gen/shipkit/` and `src/render/kit*.js`. Point them at the game's once no build is editing them.
- A part's `pose` returns a new turn and slide every frame. With step 3, measure what nine ships' worth costs the frame
  loop, and have poses write into given arrays if it shows. Measured at step 3: about 1 to 3 KB a kit ship a frame; `gpuframe` and `heat` showed no cost.

## Kit ships (ship looks step 3)

- A wreck is cut with the ship's parts at rest: an Ironclad's turned turrets snap back as it breaks up.
- A build slice can run to about 15 ms against the 3 ms a frame gives (`kitbuild.js` `build`): finer yields inside `arm()`, the hardware and the first creases.

- **The old gun and secondary parts are still in the plans** (`gen/hardware.js`), and the kill bars' places on the old
  hulls (`gen/playerlook.js` `tally`, of which the kit takes only how many there are), drawn by nothing: a wreck's pieces are
  measured from every part of the plan (`sim/wreck.js`), so without them the pieces come out up to 6% smaller and `simtrace`
  differs. Proper fix: measure a player ship's wreck from its hull alone and delete them. It moves the sim, and the old
  plans' fingerprints in `tests/hardware.test.js`, so it is its own change.

## Sound: weapons and hits (`sound-weapons`)

- **A tell's growl does not follow its ship**: it plays out if the ship dies or drops its aim (up to 6 s for the rail),
  and a rail charging with capacitors shot off (up to some 7 s) outlasts its 6 s growl. Wants a held growl.
- **A rail elite's glint has no sound** (0.4 s before its slug), and a scrape, heat or a blast's hurt has no hit sound.

## The Snare (`jump-trap`)

- The ambush in the trap is in no part of the difficulty model (see the spec's "Built").
- A Bloom Snare and the dead ship are separate designs.
- Survivors come into the sector one at a time and mended, a dart pack as single darts; bring them back in their packs?

## The dead ship (`dead-ship-one`)

- **A beacon's wing and called fighters** arrive 60 behind you with no look at what is there, so in a
  dead ship they can come out in its wall, and are pushed out of it.
- **Its walls do not break locks:** the design's table says they do; a lock holds through any big hull, as it always has.
- **Nor a Tether's hold:** its tractor takes and keeps you through a wall (`stepTethers`), and can drag you along one. It never asked for sight.
- Its light stops being worked out while the game is paused, so a pause as you arrive shows the first guess until you go on.

## Arrows, labels and warnings (hud-warnings)

- The log still measures itself when a line joins or leaves it (`fit` in `src/ui/hud.js`, as it always has), which makes the
  browser lay the page out within that one frame. It could go by the measured panels, a frame late.
- In a window under 980 px wide and about 600 high, a fleet battle with three wing cards out lays the top card over the
  goal's last line (hud-top). No screen the owner names is one; fewer cards, as the enemy's roster has there, would do.
- The names over ships stay 11 and 12 px on a 2K monitor, where the panels' words grow to 15. If they read small there,
  scale them, and the widths `src/ui/hud.js` reckons them at (`LABEL_CHAR`), with the window as the panels are.

## New clouds and signs of war (planet-clouds)

- `npm run gpuframe -- --scenes clouds,smoke,rocky,city --html before=…,after=…` once on a quiet machine: the figures in the
  spec were taken beside other builds. No heat run was made.
- From inside a cloud over a desert, a wall of dust or a tornado further off keeps its clear-air haze (`storm.js` sets `uFog`
  before `surface.js` closes the fog), so it can stand out where the ground beside it is lost.
- From above the clouds, see-through things under one (a city's lamps, a wall of dust) are drawn over it: the clouds are one
  draw and cannot be sorted among them.
- On Low the ground's far edge shows as a line against the sky, on lava most of all, as it did before: the clear fog is laid
  on unfilmed while the sky is filmed. `filmed` (`fog.js`) on the clear fog's colour there would join them, a change to how
  every planet looks on Low.

## The capital's improvements (`capital-tab-two`)

- **Bought orders take a flying pilot over the battle's limits** (the figures: the cruisers design, "Two orders a battle").
  `tests/battlemodel.test.js` holds battles without orders only.
- An improved ship has 21 to 23% more triangles at low quality, and 1.31 times the hull's vertices (`tests/capitallook.test.js` allows
  1.4): its landing decks could be plainer there. What it puts out is drawn as finely on Low as on High (`capitalguards.js`).
- `sector.battle.repairs` (`battlerepairs.js` `terms`: the first repair's price, the hull a part comes back with) is set by nothing in
  the game: it was for the defences' improvements as first planned. Delete it, with `first` in `landing.js` `mendPrice`.
- Shells of your capital's own pass through its shield plates while they stand, about one in three (`capitalguard.js`): a plate
  could draw in as its ship fires.

## The cruisers in the fleet battle (`cruisers-two`)

- **An average pilot does better for the Compact than for the Hegemony** with the cruisers in (64% against 51%; before them, 58% and 69%).
  The limit is on both together, and is held.
- The Vigil has 17,900 triangles, against the design's "about 15,000": its six lamps are a third of it.

## The common enemy fighters (`enemy-looks-one`)

- A kit ship's parts give new small arrays for their poses every frame (`shipkit/motion.js` `set`): 18 raiders make about
  33 KB a frame, in 0.02 ms. Writing into kept vectors means changing every `move` of the kit, so it waits for a pass of its own.
  The Starwake, with 28 moving parts, makes 2.3 KB a frame of it (the Gunship 2.0): the same code, looked at again with it and left for the same reason.
- A frigate's missiles leave the sim's racks, up to a unit from the drawn ones; joining them needs what bolts have (`joinOf`).
- The snare's stripe (`src/render/snare.js`) is still the Hegemony's old bronze.

## Landmarks (landmarks)

- The digging wheel reaches 244 from its middle, so it crowds the ruins a little: 39 rocky surfaces of 42 that should have ruins have them
  from sector 6, where 40 had (see PR B of the overlays above for the root fix).

## The Dreadnought (dreadnought-hull)


## The Grafter's perks and big guns (grafter-two)

- **Four cannons are just under a floor**: with Long tendril, Long meal and Fourth slot they put a Compact raid at 0.896 of the
  gunned pilot's 0.9 in the model. It takes four cannons before any other gun; the bands are held with the best mixed set.
- **No tool flies the Grafter in a capital raid**, so how often a capital's turrets are torn, and what it does to the raid's
  length, is not measured (`tests/tools/raid.mjs` flies unaligned ships).

## The Arsenal (arsenal-two)

- Step its doors in the fight (`launchEnemyMissiles`, `tearHull` in `world.js`): until then its frames are shut and its fight is its turrets.
- §6's bracket: pointing at a shut frame should fall back to the hull. Today it says SHUT, as a Carrier's shut bay does.
- Its stages have no words on the bar until they do what the words say (`TORPEDOES LOADED`, `DOORS JAMMED OPEN`).
- No gun of its bears on you astern and above: the bridge stands before the one on its deck.

## The Switchblade (switchblade-two)

- Its perks are held to every band by the model, but no scripted hand has flown them, and the model does not see a quicker
  swing, a harder brake, turn or boost, so Spring hinges and Air brake are set by eye (`tests/tools/switchblade.mjs --perks aaa` flies them).

## Ground defences (ground-defences)

- A kit model's moving parts make a few small objects each frame (`kitship.js` `set`), as every kit ship's do; a site's
  defences now pay it too. Frame cost held (see the design note); worth pooling if a profile says so.
- `node tests/tools/modelcheck.mjs "defence"` finds drawing mistakes on seven of the older defences (26 in all) and two of the Bloom's (5): fire tubes
  and mouths turned inside out on the missile battery, the mortar and the bowl generator, and small gaps and cuts on the
  quad flak gun, beam tower, point defence and generators. The kit's `bore` (`groundparts.js` `solid`) mends the first kind.
- A rocket carrier and a repair rig look where others stand as they choose a way, not where they are driving, so two whose
  ways cross could pass through each other. No site deals both and none stood near another in 150 surfaces; look again
  if sites ever hold two that drive (`src/sim/groundcrew.js` `fits`).
- A shot or a spark behind a smoke gun's cloud glows through it: they are drawn last of all that is see-through
  (`src/render/smoke.js` `drawClouds`). It is how your own shots stay in sight inside one.
- A flier can still come into being too low over steep ground, or diving, and hit it within half a second: on main, 1 of 64 fights as
  `tests/surfacefight.test.js` flies them (rocky and desert, sector 7, nebula and wrecks, seeds 1 to 16; a strafer).

## The Prism's fight (prism-fight)

- A beam's fan (`src/sim/beam.js` `split`, `fan`) has no user but the Dreadnought, whose split is 1: it could be cut to one beam.
- With a planet or a star between them the Guard may not reach the place it would cover from (it keeps off them), so there it covers less.

## The Swarm's look (swarm-look)

- The `bright` sky of `scripts/shot-scenarios.mjs` (`SKIES`) is no longer bright: the skies have changed since its seed was picked.
- Seen end-on from 280 off, the spear is a small cross; its light, not its size, is what warns you.

## Noted on 25 December

- No check draws every sector kind once through `src/render/actors.js`; a jump trap stopped the drawing until #468.
- The salvage tug is solid to nothing (`src/sim/salvagetug.js`): it can fly through you as you land.
- About one repair rig in four finds no way to any of its patients (from its build; not measured again).
- The Storm Fort may be easy for a fully upgraded ship: a careful scripted pilot lost no hull, and won in 56 to 100 s.
- The Swarm's launch ship is dim against a red sky.
- The Swarm's dark command drones are hard to pick out.
- A ship that a milestone boss puts on sale ("THEIR ship unlocked") is never announced; only the hangar shows it.
- `npm run shot -- radar` fails (no surface with a standing radar in 21 drops), and `npm run shot -- batteries` fails
  (a picture times out).

## The Organ's loose satellites (organ-loose)

- A Bloom's `spew` (`src/sim/world.js`, its `leadCurve`) hands in its target's velocity less its own, so the lead bends its own speed round the target's turn
  and misses a turning pilot by more the faster it flies. `leadCurve` takes the shooter's velocity by itself now (`carried`); using it there makes the spew hit
  more, so it wants its band measured.

## Cairn's top wider (`cairn-wider`)

- **The take-off can weave in a hollow at the edge of the land.** Held nose down and outward for a minute, some 1,190 from the tower at a bearing of -40 degrees, the ship turns back and
  forth between two hills (13 to 20 times) instead of settling on a way round. `takeoff.test.js` ("past the land no aim is turned home") allows 12 and starts from one place; started
  10 to 30 further along it failed on main as well. It needs `homeward` to keep its side when a hill turns it, not another start.

## The siege walker (walker-models)

- A step of its fight makes some 3 to 6 KB of small garbage, spread over a dozen places (its hull's boxes, the ground under its barrel, whom each
  attack is for), none of it worth pooling alone. The largest, asking four to ten times a step whether it sees you, is gone.
- Heavy ships do worst against it in the scripted hands (the Mattock, the Ironclad): the hands fly every ship alike, a pass and away. See
  whether a person finds the same before giving them more.

## The Keep (walker-keep)

- A step of its fight makes 1 to 3 KB of garbage more than one of the siege walker's, and up to 100 KB more while its wheel of fire's bolts are in the air: every
  bolt over a planet asks how high the ground under it is each step, and that (`terrain.js`, `noise.js`) makes some 0.6 KB a time. Any storm of bolts on a planet does the
  same. A height that makes no garbage would mend all of them.
- An engine's fire can flash for one frame where a triangle is seen as a sliver: its `vLit` is read from outside its bounds and squared. Mended in `kitship.js` (`shade`, held
  to 0 to 1); `warship.js`, `cruiser.js` and `swarmlook.js` do the same sum and are not.
- `crescent-charge` and `crescent-guns` (films) set `sw.input.boost`, which nothing reads: a film boosts by `key('Space', true)`.

## Cairn's own ships (base-ships)

- With eight hurt at once the last waits some three minutes to land: one takes off between two that land.
- Two squads from one landing ground that take the same way through a whole wall: the second's tanks stand behind the first's at the tower's foot for as long as those live, with nothing to do. Older than the
  ships (`tests/vehicles.test.js`, whole wall, seeds 16 and 40, squads 48 s apart, a tower that cannot fall); not looked for in a real fight, where they are 95 s apart.

## The forest planet (forest-look)

- Two saw yards in 92 reach up to 24 units past their own square of the land (`createHomes`), so one could stand near another kind's home. None has been seen to.
- The wrecks there are the rocky planet's, and so is the hazard, its rockfall; the mist is only looked at and hides nobody. No airfield stands there yet.

## The Gate's last two stages (gate-heart)

- Parts of other bosses that ride something that turns are told to go as their boss's middle goes (`boss.js` `pin`), as the Gate's were: the
  Storm Fort's coils and spear guns on its ring, for one. Slow turns, so the lead mark is off by little. Not measured. The Gate and the
  Organ's satellites say how they go by `mount.vel`.
- One horn of the Gate jumped some 160 units in one step at the sign of the cuts (one fight, seen by a tracing tool, not on the screen).
- The Gate's lead mark is a straight line on a ring that turns: at 0.6 s ahead it is some 250 off at the tips in stage 3, 40 elsewhere.

## A cheaper step of the attack on your base (look-back-2)

- `groundcrew.js` `seekPatient` takes the last corner off the way `wayTo` gave it (`by.pop()`, for a patient on the wall), and `wayTo` keeps that same list as its last answer: a rig that asks for the same way
  next is given it a corner short, and shorter each time. Older than this change, which had to leave the fight as it is. Mend it with a copy (`[...way]`), its own change: it moves the rigs, so the base's bands want flying again.
- The warships' wheel still changes speed in one step, though never place: 50 to 30 units a second just before it comes to rest after the millstones (`gatebroken.js` `stepWheels`), and to near nothing when a stage change cuts the
  millstones short (`gatebody.js`). What flies home with it changes speed with it. `tests/gatebroken.test.js` checks only sudden speeding up.

## The Starwake duel: the constellation's window

- Something solid between the window and its boss (a planet, a missile of yours) would cut its outline out of the boss: the other sky does not reset the depth behind the hole. The Starwake and your violet self were never there in 14 fights flown.

## The shield vehicle at Cairn

- A siege gun with two of your guns as far off as each other may turn from one to the other and back for good, and never fire: its pivot moves as it turns, so each look finds the other nearer (`vehicles.js` `fire`, `pick`). Mended for one behind a shield vehicle, which lays on one till its shell is away, and for every one in a battle of two armies; the same at Cairn is the proper mend, but changes attacks before sector 6 and wants the balance measured.
- A siege gun or flak tank that waits for another's place on a bend may stand so near the lane beside it that a tank behind it waits for as long as it lives (`vehicles.js` `held`; seen with three squads set down on one way in, east to section 2 and north to section 6, before this change as after). In a battle on the ground it holds nobody for good: one barred there backs off and finds another way after 2.5 s (`warsquads.js` `BARRED`). Cairn still has it.
- At Cairn a tank let out of a dropship that changes its way (`vehicles.js` `reroute`) may count as leaving the ship again, and fire at nothing for some points: `next` goes back to 1 with `exits` still set. Read, not seen.
  The mend is a queue that stops where the way is straight, its own change: it moves the balance, of raids and of sectors before 6 too. A shield vehicle and what it covers hold up none that would have got by without them (`baseshield.test.js`).

## The breaking wreck (duel-wreck)

- A hit that holds its wound, and a thread cut at both ends, make no sound of their own (`starwakeWreck` `held`, `falls`).
- The clear way out of the wreck is found for your line only: with a planet between, the Starwake can graze it on its way to the tear and leave with a few hundredths less hull.

## Dead warships (space-wrecks)

- Where a dead warship is torn deepest you hit it 0.29 of a radius (10 to 19 units) outside what is drawn; a shallower wound would close it, and look flatter.
- One step of 4 to 5 ms is left when a wreck in two pieces is stripped: the first of `finishSteps` in `src/gen/shipkit/kit.js`, which copies every triangle before it yields.

## Ground battles on lava, ice and rocky ground (ground-lands)

- The slope under a siege gun that walks on its own is told wrong (`gen/walkerpath.js` `footing`, called by `beatFor`): its six feet are not even round its body, so the higher the land lies the steeper it seems, by ten degrees and more at 230 up. A walker that marches with an army is told right.
  The mend is to give `beatFor` the middle of its feet too (`middleOf`); it moves the beats of lone walkers on forests, so it wants a look at their balance and is a change of its own.

## Cairn above and below, in a run (base-both-runs)

- A shield vehicle's wall of light is whole again as you come back to the ground, whatever you had shot off it, and so are the parts shot off a dropship that is still over the town.
- A repair rig's charge counts for half above of what it does for the tower below (`MENDS.costs`): the other half is said to go to the guns and the wall, but nothing mends those while you are above.

## Lines that read alike (found by ground-runs)

- The war books' `Front line lost`, a squadron's defence lost, reads like the comms' `FRONT LINE LOST` of a battle on the ground.

## The prison barge's elites and storm (barge-elites)

- Elites let go over her yard can fly into her own hull: in 30 quiet fights at sector 8 a frigate or rammer lost about a fifth of its hull to it on average, 2 of 90 died. They want to clear her before their own flying takes over.
- The round a last stage brings can ride out of the hatch beside the tearing block (the tear waits for nobody already on the way, not for one about to be called). Seen only.
- Storm pieces are hidden by a plain box round her hull: some blink in and out at its edge, and a few still pass through her stern and prow, which reach past it (`src/render/bargestorm.js`).
- `pair` (as `riot`) is added to a ship after `makeShip`, against its note on late fields; `tests/shipshape.test.js` flies no barge fight.

## Hired pilots (hired-fronts)

- A navy pilot in open space: the great walker at the head of their army is marked as the rogues' (`world.js` `miniIo.part` takes the sector's holder). Older than hired pilots, who are given its navy; a navy pilot was left as before, to the bit. The cure is for `part` to use `side` always, with the other `miniIo` callers checked.

## Bloom pods (bloom-pods): for the PR `bloom-raids`

- The usual base alone stops 3 to 8 pods in 100; the spec says 1 in 6.
- A weak pilot wins 100% of the raid, against 83 to 92% of a navy's.
- A full base alone ends it in 67, 66 and 115 s (sectors 5, 8, 12), against a navy's 168, 233 and 245.
- Skimmers come one at a time, up to the fight's eight, not in shoals.
- Squadmates' guns do not hit the soldiers, as they hit no navy vehicle today.
- A pod bursting on a dome strains it by the hull it has left (the spec), and pods are now stouter: by the figures from sector 11 one pod breaks the full base's dome (hull 753 at sector 12, against a break at about 666). Decide whether the strain should follow the hull.
- The base's guns hardly hurt a soldier (`BELL_ARMOUR.gun` 0.002): they fire at them, and the kills are yours. Confirm that is wanted.
- No test holds the stouter hulls (`POD_STOUT`) or a pack's uneven room; and the outpost test no longer checks, through its whole run, that no group goes for one.

## Bloom flyers (#722)

- A Bloom ship other than a flyer that loads a shutter still flashes amber, not acid green.

## Shore fights (shore-fights): a ship resting on what never breaks

- A slow ship with its nose held down into an upward face (up to some 72 degrees steep) now rests there till steered off, where it slid on or off before (`stepAtmosphere`, `held`). Flown on real pieces, 1 or 2 of 60 slow nose-down arrivals with the throttle closed; none at full throttle; all came off by steering up. Bearing only what of the fall goes into the face was tried: a ship in one tested dip stayed there again, and on a flat face it slid little farther.
- A dart, a strafer or a wingman set by hand in one dip (shore seed 6, sector 8, about -626, 115, -793) keeps aiming down into it and stays; it did before too.
- Untested: that a breakable thing bears nobody, and a face leaning just under the limit (`BEARS`, 0.3).

## Small known issues, noted up to 30 December

Seen while checking PRs; none looked at again since. One line each.

- Rogues' space (#719): a gunboat and a pilot can stand still on two sides of one hull plate, both shooting into it.
- Breaking Shore (#720): two solid balls in the open hull have nothing drawn there.
- Rogues' space (#718): a few solid balls where no frame is drawn, and none on the `half` ship's engine bells; mending it moves #719's fights.
- HUD (seen at #682): in Verdana the boss bar overlaps the low-flight badge at 1200x1600 (`hudtop`).
- Freighters (#686): `modelcheck` calls both Hegemony freighters too dark; the `route-map` shot fails at a card click.
- Frame budget (seen at #682): two whole armies in `groundwarperf` stood at 1.92 of 2, four outposts at IV in `baseperf` at 1.91 of 2.
- Vehicle colours (#674): `fieldPaint` (`gen/palettes.js`) only copies `VEHICLE_PAINTS`; `world.js` can read it directly.
- The Crescent (#558): broken first, its wave reads 1.45 to 1.49 against 1.23 in the model.
- Bolt-on armour (#596): its plates may just touch the two guns on a Shepherd in the hardest turn (`gunberth.js` measures without them).
- Shot scenes `radar` and `batteries` failed on main on 26 December.
- Cairn: rock still shows at one spot behind the strip's back end (x -252, z 316).
