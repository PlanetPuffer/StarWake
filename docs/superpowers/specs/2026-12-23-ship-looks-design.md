# The ships you fly, redrawn

2026-12-23. Design only: nothing in the game changes with this document. The models, pictures and films are real 3D, drawn by the game's own renderer: `docs/mockups/ship-looks/`.

## What was asked, and what is settled

The owner liked the Starwake's detail and asked for the ships we fly to be redrawn, "update the details or even from scratch"; then for moving parts ("right now they are all static ships"); then to see the equipped weapons on the ship. On 2026-12-23, of the Wayfarer and Ironclad:

> Yes I like the look. Ensure that the previous points do apply to the ships (properly showing the primary and secondary on the ship)

Later the same day, of all eight:

> I like the ships too, just the interceptor looks a bit mediocre now.

So the Interceptor was drawn again, three ways, and the owner chose the blade: "I like A". Of the Switchblade, whose weapons are drawn with this kit, they had said that they look "glued on"; that became a rule for every ship (see "Weapons on the ship"), and of the result: "Yes I like the weapons now."

So all eight looks are approved, the softer engine glow included. Last, the swallow, one of the two Interceptors not chosen, takes the Wayfarer's place: "I'd like to use the swallow as the wayfarer." No look is left to decide. On every one of the eight: the primary and each secondary can be read from the chase camera, damage shows in steps, and parts move.

Today, from behind, a ship is mostly its own engine glow (row 3 of any sheet). That, more than the hulls, is why they look alike.

## Who each ship is

One picture a ship, `<id>.jpg`: the ship; the view you fly, cruising and boosting, over today's; two loadouts; today's, its front, and a quarter of its hull left.

| Ship | What it is, from its outline | Its own motion, and what sets it off |
|---|---|---|
| Wayfarer | A swallow: a round cabin, two canards by the nose, a broad forked tail with its tips turned down; from behind one wide bar of fire | The canards fold back at speed; the lips round its fire open to brake |
| Interceptor | A flat knife of a hull with wings swept forward, one engine sunk in its back; from behind a wide shallow V over one fire | The wings' outer halves bend down as it gathers speed |
| Gunship | Two armoured shoulders with a low body between | Shoulder plates stand open in flight, clamp shut when it brakes or is hit |
| Tender | A tall cab, four tanks in an open frame, a crane | The crane unfolds and works while a module runs |
| Nightjar | A thin dark flying wing with a notched edge | Covers close over its engine slits while its cloak is on |
| Mattock | A pick: a crosswise head on a long shaft with four weapon bays | The bays swing out and their doors drop as a secondary is locked or fired |
| Shepherd | Two hulls with a flight deck between, a bridge on one side | Deck doors open, two hounds ride up and the dish turns as the pack launches |
| Ironclad | A long armoured slab, four engines, two turrets | The turrets track, recoil and reload |

All of them lean their nozzles with the stick, and most open them to boost. All but the Gunship move flaps or tail surfaces. Most guns recoil; the mass driver's barrels spin. The Starwake keeps its living seams and its trail to itself.

Each side keeps its colours from today's palettes, and the Bloom keeps its growths over the hull (`sides.jpg`). The Colonel's dress, kill bars and wingmen's glow stay; each new hull names the plates they go on (build step 3).

## Not chosen

Kept as pictures, since the owner likes to come back to them; the code that drew them is in the history of pull request #376.

- `interceptors.jpg`: the three Interceptors. B, the fork, and C, the swallow as an Interceptor, were not taken.
- `replacements.jpg`: the first redrawn Wayfarer, a pod between two engine booms under a tail bar; the fork as the Wayfarer; the fork as the Gunship. The swallow is there as the owner picked it, its guns still in its shoulders.

## The Wayfarer, the ship you start in

What changed after the pick; its outline did not.

- **Guns** moved from the shoulders out to the tail's leading edge, just inside its turned-down tips. That is where the sim fires from: at most 0.47 from its line, for 1.35 before (the first redrawn Wayfarer: 0.16).
- **First slot**: a pair in the wells the guns left, just behind the shoulders. **Second**: on the spine. **Third**: a small pair on the engine deck. It hung under the belly, where the wide engine hid it from behind. The lip in front of it opens only a little to brake, so as not to hide it again.
- **What it gives up**: two round engines, so at a glance it is no longer the ship with two fires; and on a boost its one flame covers more of the view under the ship than two narrow ones did.

## What must not change, and where that binds

- **Hit size.** The game treats your ship as one sphere, its plan's `radius`, drawn from `ROLE_RADIUS`. The mesh plays no part. The new model is drawn at `radius` over the middle of that range, so everything on it, weapons included, stays inside the sphere of any ship.
- **The old recipes stay, as what the sim knows.** The plan `shipplan.js` makes also gives the sim its muzzles, turret pivots and the cells a wreck breaks into, and one random stream gives the radius, those points and the paint of a ship already in somebody's save. So the plan stays exactly as it is and only stops being drawn. That leaves recipes full of detail nobody sees, which is a debt: the proper end is a small table of radius, muzzles and pivots by ship. It would shift those numbers for ships already owned, so it is its own change, not part of this one.
- **Shots.** They leave from where the sim has them. The drawn gun is within 0.2 of that line on the Nightjar, 0.35 on the Gunship, and 0.5 on the Wayfarer and the Shepherd. On the others that point is hidden from behind, so the gun is drawn higher or further out: Ironclad up to 0.7 away, Mattock 0.9, Tender 1.6; Interceptor 0.7. The flash and the first few metres of a bolt are drawn from the gun you see and join the sim's line (told to the owner on 2026-12-23, no objection).
- **Turrets** (Ironclad) are within 0.05 of the sim's pivots here; the build draws them at the pivots.
- **Size.** Today's ships differ a little by seed; against their average, lengths are within 13%, the Gunship being shorter by the most. Widths are within 11% except the Mattock, 3.7 for 1.9, so its weapon bays can be seen; the Tender, 3.6 for 4.3; and the Interceptor, 4.2 for 3.0. None of it changes what hits you.

## The engine glow

Today a white disc and a halo about as wide as the ship. New: the fire burns at the bottom of a deep nozzle, with vanes or slats across it and a small dim halo. Ships far off need the glow to be found by, so the halo has a dial of its own (`uHalo`) that the view raises with distance; the flames do not change with it. Flame length keeps today's rule (`flameLength`, `flameBase`, `flameStretch`), so it still grows with speed and with the ship.

## The kit

One kit is to draw these ships, the Starwake (its mockup still has an older one of its own) and later the ships you meet. It moves to `src/gen/shipkit/` once. A ship is a function that draws into it.

- **Shapes.** `hull` (a skin through cross-sections), `plate` (a panel laid on a hull), `channel` (a hollow between two walls, for weapons), `wing`, `box`, `sheet`, `fin`, `drum`, `rod`, `bell` (an engine). Every triangle has a paint from a list of eleven. Edges, corner shade and wear are worked out from the shape.
- **Moving parts.** `move(hinge, pose, draw)`: `pose(state)` gives a turn and a slide for what the ship is doing. Mirrored sides and parts riding on parts come free. The vertex shader does the work, so a moving part costs no draw call. The state is eased by time, not by frame, so 60 and 120 Hz match; at rest nothing moves; with reduced motion, stick movement is cut to 40%.
- **Mounts.** A ship returns `guns` and `secondary`: each seat has a place, a size, what holds the weapon there and, if it needs one, the moving part it rides. `arm()` puts the loadout on the seats, one for each open slot. Each slot's triangles are one run of the ship's geometry, so the dock's blueprint can draw them alone, and its labels point at the seats.
- **Rounds.** `load(slot, n, draw)`: round `n` of that slot's rack, drawn only while the rack holds it.
- **Parts that come off.** `move(..., { name: 'wing' })`. `hide('wing')` takes it off with whatever it carries; `pieceOf` gives it as a piece to throw. No extra cost while whole (`hurts.jpg`, last row). Nothing uses this on your own ship yet.
- **Damage.** One number, 0 to 3.
- **Lamps and halo.** `uLamp` brightens a ship's lamps, `uHalo` its engines' halo. The overdrive's hot fins get a dial of the same kind, and a drone that leaves its cradle is a part that comes off.
- **Cloak.** One opacity for hull and flames, as today.
- **Wrecks.** Nothing new: `wreckage.js` already cuts whatever is drawn by the sim's cells. It must read a triangle's colour from its paint number.

## Weapons on the ship

`arsenal.jpg` shows all eighteen on a Wayfarer. Today only 3 of 9 primaries and 7 of 9 secondaries have a model of their own; the rest fall back to pulse barrels or an empty mount, and most hang under the ship, out of sight. Size is in the seat's unit, 0.3 to 0.9 of a world unit by ship; triangles are for one mount with its seat, its rack loaded (four seekers, two penetrators, five mines, three of the others that count).

| Primary | From behind | Length | Triangles |
|---|---|---|---|
| Pulse blasters | Two short ringed barrels, two lights | 1.7 | 1,100 |
| Scatter gun | A fat drum, three bores | 1.4 | 1,150 |
| Rail driver | A tall block with three lights, two long rails | 2.5 | 900 |
| Needle gun | A flat box, a row of needles | 1.6 | 750 |
| Arc caster | A coil with a lit ball | 1.8 | 1,400 |
| Ricochet gun | A round pan lying on a short barrel | 1.7 | 600 |
| Beam carbine | A lit rod in three hoops | 1.9 | 650 |
| Mass driver | Six spinning barrels, an ammunition box outboard | 1.6 | 950 |
| Acid sprayer | A growth with two lit sacs | 1.9 | 1,450 |

| Secondary | Shape | What shows its charges | Triangles |
|---|---|---|---|
| Seekers | Finned missiles on a rail | A missile each | 1,450 |
| Penetrators | Dark spiked darts, wide fins | A dart each | 700 |
| Swarm pod | A box of twelve tubes | A share of the tubes | 1,300 |
| Lance | A long spar with a bright bar | The bar goes dark | 1,150 |
| Flak cannon | A stubby cannon on a turntable | A shell each | 450 |
| Mines | A sloped rack of round mines | A mine each | 2,300 |
| EMP | A hoop with a light in it | The light goes out | 1,200 |
| Siege mortar | A fat tube cocked up, shells behind | A shell each | 650 |
| Spore pod | A growth with lit sacs | A sac each | 1,600 |

Where a ship's own guns would compete with the equipped one they are gone. Only the Ironclad's turrets remain.

**A weapon is seated in the ship, never stood on it.** No pedestals, no flat plates. `arm()` draws what holds it in the hull's own paint, sized to the weapon, and the seat names which. A ship may instead draw its own way of taking a weapon in (`hold`), as the Switchblade does.


- `nacelle`, for guns: a cowl round the gun's middle, its line in the wing or the hull's flank. The barrels come out of a dark lip; the back, which is what you see, stays open.
- `well`, for secondaries: a dark hollow between two walls that rise out of the skin and run out before and behind.
- `none`: the ship has a bay of its own, as the Mattock does.

`mounts.jpg` shows seven ships before and after; it was made once, with drawings that are gone, the first redrawn Wayfarer among them. A gun must still be seen from behind: the Gunship's lies in a shelf out of each fist, and the Tender's stand beside its cab roof. Two are still weak there: the Shepherd's guns, far forward, and the Tender's flat guns behind two full swarm pods.

## Damage

At three quarters of the hull, scorches, which is a new step; at half, where the smoke starts today, burnt plates and the first torn open; at a quarter, where the flames start, the frame shows with hot edges. At a tenth the black smoke stays as it is. It mends clean. The burnt plates and the smoke must be in the same places, so the ship picks its wounds once from its new hull and `damagelook.js` uses them; today it picks from the old plan. `hurts.jpg` shows the hull without smoke and flame. It costs no triangles and no draw calls, so wingmen and rivals get it too.

## Cost

Measured with the mockup page on one Mac, GPU, 1600 by 900. Triangles include flames.

| Ship | Today, no secondaries | New, pulse only | New, a heavy loadout | The same, far version |
|---|---|---|---|---|
| Wayfarer | 6,272 in 10 draws | 4,484 in 2 | 10,878 in 2 | 7,282 in 2 |
| Interceptor | 3,890 in 8 | 4,274 in 2 | 10,668 in 2 | 7,232 in 2 |
| Gunship | 6,684 in 14 | 9,488 in 2 | 14,296 in 2 | 8,232 in 2 |
| Tender | 5,836 in 10 | 8,320 in 2 | 12,200 in 2 | 6,628 in 2 |
| Nightjar | 3,652 in 10 | 4,000 in 2 | 8,758 in 2 | 5,042 in 2 |
| Mattock | 5,064 in 10 | 6,876 in 2 | 13,004 in 2 | 7,804 in 2 |
| Shepherd | 6,616 in 10 | 8,504 in 2 | 12,302 in 2 | 7,010 in 2 |
| Ironclad | 7,796 in 18 | 8,612 in 2 | 13,708 in 2 | 7,264 in 2 |

**A full fight** (you, four wingmen, four rivals; two secondaries each): today 100 draws and 52,000 triangles. New: 18 draws, 82,000 triangles all in full, 50,000 all in the far version. A frame took 1.6 to 2.8 ms in every case, against 2.1 for an empty sky: too close to call a winner on this machine. A phone has not been measured.

**Budgets, to be held by a test:** 2 draws a ship; at most 17,500 triangles near and 9,500 far with the heaviest weapons there are (the worst of every combination is the Gunship's 17,328 and 9,472), shields and modules on top as today; the nine-ship fight at most 20 draws. The far version drops small detail, rounded edges and most moving parts, and takes over when a ship is under 80 pixels (measured in step 6: see "Built"). Your own ship is never the far one.

**Building is the real cost.** A full ship takes 30 to 60 ms to build, against 4 to 22 today; a far one 13 to 22; the first ship of a session about double. In the dock that is fine: a new weapon shows at once. In flight it would hitch, so wingmen's and rivals' ships are built during the jump and kept by hull and loadout, and a ship arriving mid-fight starts as its far version.

## What is deleted

`src/gen/hardware.js`'s gun and secondary models, for the arsenal; its muzzle table stays, since the sim reads it, and its shields and modules stay and go through the kit. For your ships, wingmen and rivals: the sprite glow and nozzle discs, and the drawing of the old plan. Enemies keep all of that until they are redrawn. The old recipes stay for the reason above. In `tests/hardware.test.js` and `tests/dock.test.js`, what checks the deleted models moves to the new ones.

## Tests

Each hull, for every side and both versions: inside its budget and its sphere. Every weapon fits every seat, and its rounds match its charges. The old plan's fingerprints stay as they are, which proves radius, muzzles, pivots and wreck cells did not move. Motion: at rest nothing moves; 60 and 120 Hz end in the same place; reduced motion travels less; a left-hand seat moves the left-hand way. A wreck keeps the hull's colours. One GPU smoke test that both shaders compile. `git diff src/sim` is empty in every step.

## Build plan

Small PRs, none touching the sim:

1. **The kit**: shapes, paint, motion, flames, with tests. Nothing uses it yet.
2. **The weapon models** on the kit, with tests. Still unused. They come before the hulls, since a hull in the game with old weapon models would carry them in the wrong places.
3. **Wayfarer and Ironclad** in the game, whole: hull, motion, weapons, rounds, dress and bars, the dock, its blueprint and the hangar, wrecks, cloak, build cache, the flash from the drawn gun.
4. **The other six**, and the old models deleted.
5. **Damage in steps**, with the smoke moved to the same wounds.
6. **Measure** the nine-ship fight on a phone, then set where the far version takes over.

What the new Wayfarer asks of the steps:

- **Step 3.** It has one wide engine where the old plan has two nozzles, so what is drawn at a nozzle reads the kit's `engines`, not the plan. Its flash starts at the drawn gun and joins the sim's line, 0.47 away at most. Its first and third slots are pairs that share one rack's charges. The Bloom's growths keep off its seats, as here (`spotsOn`'s `clear`), and so on every ship. Its dress and kill bars need plates named on the new hull. Its worst loadout is 12,446 triangles near and 7,634 far.
- **Step 3, the kit first.** The game's kit (PR #377) was copied from the mockup before three changes here. A flat flame thins toward its edges (one line of `kitflames.js`, `position.xy` in place of `position.xy / wide`), without which this ship's fire is a solid slab. `spotsOn` takes `clear`. And `both: 'left'` and `bell`'s `vanes` go, since only the first redrawn Wayfarer used them.
- **Step 4.** The Interceptor is the blade. Nothing else in the step changed.
- **Step 5.** The engine deck is its broadest plate, so wounds often fall there (`hurts.jpg`). Check that the smoke does not hide the third slot's racks.
- **Step 6.** Boost with it on the phone: its flame is the widest of the eight and additive, so it is the one to time.

## Next: the ships you meet

The owner agreed the order on 2026-12-23 ("Yes, that order, start with the common fighters"). Not designed here.

1. **Common fighters**: dart, strafer, rammer, sniper, minelayer, dropship, gunboat, missile frigate. A body of its own for each, told by its outline, in three builders' styles (Compact, Hegemony, rogue). Each names a few parts that can come off, since the owner likes shooting pieces off them.
2. **The odd ones**: shield drone, pulse drone, scavenger, mine tender, buzzsaw, courier, reaver, tether, Aegis.
3. **Ringfort, Ironmaw, leviathan, leech, spore jelly, barbshell, rider.**

Left alone: skimmer, veilwing, needlefin, ovarch. Later, if at all: carrier, dreadnought, Maelstrom, Prism.

Hit sizes stay there too. **Budget for a common fighter: 2 draws and no more triangles than today** (dart 1,600 to 2,400 in 9 to 12 draws; strafer 2,400 to 4,100 in 9 to 12; gunboat 5,700 to 6,500 in 18 to 21; dropship 8,400 in 19).

## Not in this plan

Your own ship losing a piece at a quarter of its hull, such as a canard or a wing tip. The kit can do it, for looks only. My pick is to see the damage steps in play first; the owner has not asked for it.

## Built

### Steps 1 and 2: the kit and the weapon models (PR #377)

Nothing in the game uses them yet: no existing source file changed, `simtrace` is the same, and `dist/starwake.html` does not include them. Once a ship is drawn with them they add about 40 KB minified (about 2%).

| Module | What it holds |
|---|---|
| `src/gen/shipkit/kit.js` | `createKit({ fine })`: the shapes, `move`, `ride`, `place`, `load`, `detail`, `engines`, `parts`, `finish()`; `pieceOf`, `SLOTS`, `PARTS` |
| `src/gen/shipkit/motion.js` | `restState`, `easeState(state, want, dt, calm)`, `createMoves(parts)`: `set`, `stock`, `hide`, `uniforms` |
| `src/gen/shipkit/arsenal.js` | `arm(kit, { guns, secondary }, { primary, secondaries })`; `PRIMARIES`, `SECONDARIES`, `SEATS`, `COWL`, `WELL`, `bare`, `missile` |
| `src/render/kitship.js` | `buildKitShip(kit, { palette, radius, flame, night, seed })` (also `paints`, `wounds`) gives `{ object, hull, flame, moves, pose, wounds }`; `paintsOf`, `shipMaterial`, `spotsOn`, `woundsOf` |
| `src/render/kitflames.js`, `kitmoves.js` | the flames' mesh, and the GLSL that moves parts, shared by hull and flames |

Checked: every triangle the game's modules make (positions, paints, parts, rounds, edges, shade) is the mockup's, on all eleven of its ships, both versions, with nine loadouts. Each of the eighteen mounts keeps the Weapons table's triangles to within 25. Two draws a ship, and both shaders compile (`tests/kit*.test.js`, `tests/arsenalmodels.test.js`); `node tests/tools/arsenal.mjs` draws the sheet of weapons on a plain test hull.

Rulings:

- The geometry is in `src/gen/shipkit/` as above; what paints and lights it is in `src/render/`, with the game's other shaders.
- `arm()` takes ids and charges, not the game's armed loadout. Step 3 turns one into the other, with each rack's charges from `secondaryStats`.
- With two charges (the Mattock's Deep racks) a lance or an EMP on one seat stays lit until both are spent, as the mockup does.
- Three things differ from the mockup's code, none seen on its ships: every `pow()` in the shaders clamps its base (the game's NaN rule), the glow of an engine on a part that has come off goes with it, and a bell drawn inside `place` burns where it was put.
- A rack is numbered for the game's four secondary slots (`MAX_SECONDARY_SLOTS`).
- A gun seat on the middle line draws one gun. Parts ride at most four deep (`DEEP`), and the kit refuses a fifth.
- **For step 5:** `buildKitShip` picks a ship's wounds from all it draws, so another gun or the far version moves them. Pick them once from the bare hull and pass them in (`wounds`).

Left to later steps: the ship's budgets (17,500 triangles near and 9,500 far, a fight's 20 draws), which need the hulls; shields and modules (`kit.other` takes them); cloak; the overdrive's dial; wrecks' colours; the build cache; the smoke moved to the wounds. The enemies' glow dial (how far the glow stands behind the hull) is their own first step; `uHalo` is here.

### Step 3: the Wayfarer and the Ironclad (branch `ship-hulls`)

The two ships are drawn from the kit wherever they are drawn: yours, wingmen, rivals, the dock, its blueprint, the hangar, the Encounters show and wrecks. `src/sim` is untouched and `simtrace` is the same. The plan's recipes stay as what the sim knows; the plan also records what is fitted (`plan.fitted`, `src/gen/shipkit/fit.js`), for these two designs only.

| Module | What it holds |
|---|---|
| `src/gen/shipkit/ships.js`, `spots.js` | the two hulls, their seats, dress band and bar plates; where growths go |
| `src/render/kitbuild.js` | a plan to geometry: hull, weapons, rounds, shields and modules, growth, bars; kept (48) and shared; built at once or a slice at a time |
| `src/render/playership.js` | the ship as the game draws it, with `buildShipMesh`'s handle, its motion, rounds, far version, cloak and drawn guns |

Figures, from `tests/kitgame.test.js` and node: the heaviest weapons make the Wayfarer 12,606 triangles near and 7,794 far, the Ironclad 17,236 and 8,904. The Bloom's growths add up to 3,584 near and 1,008 far on top, so a grown-over Ironclad with the heaviest weapons is over both budgets (20,820 and 9,912), as it was in the mockup; shields, modules and bars are on top as written above. A near build takes 110 to 160 ms in node and a far one 35 to 60, in slices of at most about 15 ms (over the 3 ms a frame gives them: the frame that takes such a slice is longer).

Differs from the approved drawings:

- The Wayfarer's one wide flame is drawn in and softened as it runs, further on a boost, and fades out when braking cuts it short, where it read as a pane hung under the ship. Its lower lip is in the hull's paint with ribs and an edge, to read as a brake flap. Its outline is unchanged.
- Creases and worn edges are worked out a few pieces at a time, so two pieces that touch do not share them across a cut.

Rulings:

- Your own ship is built at once (as the dock shows a change at once). Any other is never built all at once: it is asked for, built a few milliseconds a frame, far versions first (in the jump for those there as it opens, and for the sector's rival flight and duel squadron), and drawn as nothing until its far version is built, a few frames into its arrival. One refitted mid-fight (a wingman a rider fuses) is drawn as it was until then.
- 24 built versions are kept; one a ship draws is never freed.
- A far ship's halo stands up to 2.5 times wider and brighter (`uHalo`), from 80 pixels across down to 20.
- A shot's flash and the first 12 units of its bolt are drawn from the drawn gun nearest the sim's, across the ship; a turret's shot is where the sim has it. A bolt turned back or bounced is drawn where it is.
- Nothing of the old drawings could be deleted: the old recipes are what the sim knows, and the hardware models still draw the other six ships (step 4).

### Step 4: the other six ships (branch `ship-hulls-two`)

All eight ships of this design are drawn from the kit wherever they are drawn, and with the Grafter `KIT_DESIGNS` is every ship you fly, the Interceptor as version A, the blade. `src/sim` is untouched and `simtrace` is the same. Each design's own motion is asked for in `src/render/actors.js` (`OWN`):

| Ship | Its motion runs while |
|---|---|
| Interceptor | it gains speed (its wings bend: the `speed` and `boost` every ship has) |
| Gunship | it brakes, or was hit less than 0.6 s ago |
| Tender | a module runs |
| Nightjar | it is cloaked |
| Mattock | a secondary is aimed or loaded, and 0.9 s after one leaves |
| Shepherd | its pack launches, 2.2 s (not the Drone module's drone, which has a cradle of its own) |
| Grafter | its tendril is out (its flesh also splits as its hull falls under 60%) |

The Grafter (the Bloom's side ship, its own design) came into the kit from main meanwhile, and is as it was there; its flames
have the same true sphere as the rest. Every ship's own motion now eases in 0.12 s, as its bow's lids do (it was 0.2).

Figures with the heaviest weapons, near and far (`tests/kitgame.test.js`; the limits are 17,500 and 9,500): Interceptor 12,236 and 7,584, Gunship 17,328 and 9,472, Tender 14,872 and 7,908, Nightjar 9,590 and 6,010, Mattock 14,952 and 8,312, Shepherd 14,094 and 8,090. The Bloom's growths add 3,584 and 1,008 on top, as in step 3: grown over with the heaviest weapons, the Gunship (20,912 and 10,480), Tender (18,456), Mattock (18,536) and Shepherd (17,678) are over. Two draws a ship, near or far.

A ship's flames have a true sphere (`flameReach`, `src/render/kitflames.js`): the longest flame a speed can give, on the largest ship of its design, and the widest far-off glow, however its bells lean. So a kit ship out of sight is passed over whole (`src/render/outofsight.js`) with its engines burning (but for a Grafter wearing a stolen gun, whose moving parts have no sphere of their own: only ever your own ship, always in view).

Differs from the approved drawings:

- The Tender's brake flaps are in the hull's paint, ribbed and edged: in the lit paint they read as blue windows.
- The Gunship's kill bars are on its left shoulder plate and move with it; elsewhere on it they were hidden.
- The Hegemony's paint is orange on cold graphite (the owner: "more orange than brown"), at its source in `src/gen/palettes.js`, so its wingmen, station, freighters and rivals wear it too. Its grey leans blue and its orange yellow, as orange and red stars turn an even grey brown and a pure orange red. The Nightjar has a night paint of its own there (`night`): the grey every side's was mixed from read brown. The raiders, convoys, cruiser and Bastion have paints of their own and keep them.

Rulings:

- A jump that has to hurry builds only the far versions of the ships still waiting (a rival flight's, mostly); their near ones are finished in play, a slice a frame as step 3 has it. A flight's near builds at once held a frame for up to 450 ms, under the jump's full light.
- Deleted: the docked drone's materials and `setDocked`, the kill bars' material, `splitHardware`, `splitMesh` and the dock labels' path through a plan's parts. The old recipes in `gen/shipplan.js` stay, as step 3 ruled.
- The old gun and secondary parts in `gen/hardware.js` stay too, and the plan's kill bars, drawn by nothing. The sim measures a wreck's pieces from every part of the plan: without them 7 of 95 `simtrace` scenarios differ. See `docs/backlog.md`, "Kit ships".

### Steps 5 and 6: damage in steps, and the measuring (branch `ship-damage`)

| File | What it does |
|---|---|
| `src/gen/shipkit/spots.js` | `placesOn`: the places a hull may be wounded, six at most; `woundsFrom`: a ship's own three of them |
| `src/render/kitbuild.js` | picks a hull's places once, from its bare near version, and gives them to every version of it |
| `src/render/kitship.js` | what a wound looks like: soot, the torn plate, the frame under it, the fire inside, the hot edge |
| `src/render/playership.js` | `wounds` and `setHurt`: how far each wound is open, eased |
| `src/render/damagelook.js`, `effects.js` | the steps by hull share (`hurtOf`), and the smoke, flames and sparks from the same wounds |

No triangle and no draw call is added, and nothing under `src/sim` is touched. It works for whatever is on the kit: all nine flown ships,
wingmen, rivals, and every raider, the odd ones too. A ship not yet on the kit smokes as before.

| Hull left | What shows |
|---|---|
| under 75% | plates scorched |
| under 50% | the first wound torn open, and smoke from it |
| under 25% | two torn, the frame showing, hot edges, a fire deep inside, flames, sparks |
| under 10% | three torn, black smoke, loose panels |

Rulings on step 5:

- **Where.** Places are on painted plates that hardly move and cannot come off, clear of the weapons' seats, and on a ship you fly in
  sight of the camera behind it, those nearest the camera first: so little of the smoke crosses the hull. A raider's are anywhere that faces up or
  aft. Which three a ship has, and in what order they open, goes by its id.
- **Weapons and flesh are only blackened**, never torn: a gun must still be told, and a Grafter's flesh already splits by itself. So a Grafter
  is torn mostly on its left, where its metal is.
- **A new hurt opens in about 0.2 s and a mended one closes in about 1.2 s**, and a wound is a little wider or narrower within each step, so a
  hull that mends slowly is seen to close.
- **Your own smoke goes with your ship.** It was left where it was laid, in the camera's way, as pale puffs wider than the ship.
  Now it is small and dark and streams back below you, and a loose panel of yours is gone before it can pass the camera. The Wayfarer's third slot's racks stay in sight.
- With reduced motion the fire inside does not flicker.
- A hull's places are picked in build slices of their own, so the longest slice is as it was (about 6 ms here); the first far version of a hull takes 5 to 15 ms longer in all, once a session.

Step 6, on one Mac (GPU, `npm run gpuframe`), you and eight ships of five other designs. **No phone was at hand: neither a full fight nor the Wayfarer's
boost flame has been timed on one.**

Milliseconds a frame, the best of 5 to 9 rounds; compare within a row, since the machine was busier for the last three. The last column is a phone's screen (844 by 390 at three pixels to one) drawn by the Mac, on Low.

| Scene (`gamepage.mjs`) | High | Low | Phone's size, Low |
|---|---|---|---|
| `shipsmix`, before this branch and after | 5.3 and 5.3 | 1.1 and 1.1 | 0.5 and 0.4 |
| `shipshurt`, the same nearly gone, before and after | 5.5 and 5.6 | 1.4 and 1.4 | 0.5 and 0.5 |
| `shipsmix`, all near and all far | 6.1 and 6.1 | 1.0 and 1.0 | 0.6 and 0.4 |
| `shipsfar`, all near and all far | 6.1 and 6.0 | 1.0 and 1.0 | 0.5 and 0.4 |
| `space` and `boost`, the Wayfarer boosting | 6.2 and 6.3 | 1.1 and 1.1 | 0.3 and 0.5 |

Draw calls are the same before and after in every scene (50 on High in `shipsmix`, the whole frame's); the nine ships stay under 20 (`tests/kitgame.test.js`).

**The far version keeps its line at 80 pixels** (and the near one comes back at 90). Drawn alone at ten sizes from 30 to 240 pixels, the two
differ by about the same at every one (9 to 11 of 255 a pixel, over the nine ships), so there is no size at which the change starts to show:
at 60, 80 and 120 they read as the same ship, whole or hurt. And the far version saves 0.2 ms at most here, so there is nothing to gain from a
higher line. If a phone proves short of time, raise `FAR_UNDER` (`playership.js`) first: at 120 the far ships still look right.
