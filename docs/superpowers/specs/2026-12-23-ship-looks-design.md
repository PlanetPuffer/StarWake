# The ships you fly, redrawn

2026-12-23. Design only: nothing in the game changes with this document. The models, pictures and films are real 3D, drawn by the game's own renderer: `docs/mockups/ship-looks/`.

## What was asked, and what is settled

The owner liked the Starwake's detail and asked for the ships we fly to be redrawn, "update the details or even from scratch"; then for moving parts ("right now they are all static ships"); then to see the equipped weapons on the ship. On 2026-12-23, of the Wayfarer and Ironclad:

> Yes I like the look. Ensure that the previous points do apply to the ships (properly showing the primary and secondary on the ship)

So the look is settled for all eight, the softer engine glow included. On every one of the eight: the primary and each secondary can be read from the chase camera, damage shows in steps, and parts move.

Today, from behind, a ship is mostly its own engine glow (row 3 of any sheet). That, more than the hulls, is why they look alike.

## Who each ship is

One picture a ship, `<id>.jpg`: the ship; the view you fly, cruising and boosting, over today's; two loadouts; today's, its front, and a quarter of its hull left.

| Ship | What it is, from its outline | Its own motion |
|---|---|---|
| Wayfarer | A pod between two engine booms under one tail bar | The tail bar tilts with the stick; the brake opens clamshells round the bells and a ramp under the pod |
| Interceptor | One big engine with a needle nose and a small wing | Wings swing back with speed, spread to brake |
| Gunship | Two armoured shoulders with a low body between | Shoulder plates stand open in flight, clamp shut to brace |
| Tender | A tall cab, four tanks in an open frame, a crane | The crane unfolds and works |
| Nightjar | A thin dark flying wing with notched edge | Covers close over its engine slits as it goes dark |
| Mattock | A pick: a crosswise head on a long shaft with four weapon bays | The bays swing out and their doors drop |
| Shepherd | Two hulls with a flight deck between, a bridge on one side | Deck doors open, a drone rides up, the dish turns |
| Ironclad | A long armoured slab, four engines, two turrets | The turrets track, recoil and reload |

All of them also move their control surfaces with the stick, lean and open their nozzles, brake with flaps, and recoil as they fire. The Starwake keeps its living seams and its trail to itself.

Each side keeps its colours from today's palettes, and the Bloom keeps its growths over the hull (`sides.jpg`). The Colonel's dress, kill bars and wingmen's glow stay; they need a named place on each new hull (build step 2).

## What must not change, and where that binds

- **Hit size.** The game treats your ship as one sphere, its plan's `radius`, drawn from `ROLE_RADIUS`. The mesh plays no part. The ranges stay as they are and nothing drawn, weapons included, leaves its sphere at the middle of its range.
- **One catch.** The radius comes from the same random stream as the old recipe's shape. With the old recipe gone, a ship you already own would draw a different size within its range (Wayfarer 2.6 to 3.2). To avoid that, build step 2 stores nothing new but keeps the old draw order as a small function that returns only the radius and the paint. That is the one piece of the old recipes that survives.
- **Shots.** They leave from where the sim has them. On four ships that point is hidden from behind, so the gun is drawn higher: Interceptor 0.4 units away, Ironclad 0.8, Mattock 0.9, Tender 1.1. The Shepherd's and Nightjar's are drawn up to 0.3 above it; the Wayfarer's and Gunship's sit on it. The flash and the first few metres of a bolt are drawn from the gun you see and join the sim's line.
- **Turrets** (Ironclad) stand exactly on the sim's pivots.
- **Size.** Lengths are within 8% of today's except the Gunship (4.8 for 5.2). Widths are close except the Mattock, 3.7 for 2.0, so its weapon bays can be seen, and the Tender, 3.6 for 4.5. Neither changes what hits you.

## The engine glow

Today a white disc and a halo about as wide as the ship. New: the fire burns at the bottom of a deep nozzle, with vanes or slats across it and a small dim halo. Flame length keeps today's rule (`flameLength`, `flameBase`, `flameStretch`), so it still grows with speed and with the ship.

## The kit

One kit draws the Starwake, these ships, and later the ships you meet. It moves to `src/gen/shipkit/` once. A ship is a function that draws into it.

- **Shapes.** `hull` (a skin through cross-sections), `plate` (a panel laid on a hull), `wing`, `box`, `sheet`, `fin`, `drum`, `rod`, `bell` (an engine). Every triangle has a paint from a list of eleven. Edges, corner shade and wear are worked out from the shape.
- **Moving parts.** `move(hinge, pose, draw)`: `pose(state)` gives a turn and a slide for what the ship is doing. Mirrored sides and parts riding on parts come free. The vertex shader does the work, so a moving part costs no draw call. The state is eased by time, not by frame, so 60 and 120 Hz match; at rest nothing moves; with reduced motion, stick movement is cut to 40%.
- **Mounts.** A ship returns `guns` and `secondary`: each seat has a place, a size and, if it needs one, the moving part it rides. `arm()` puts the loadout on the seats.
- **Rounds.** `load(slot, n, draw)`: round `n` of that slot's rack, drawn only while the rack holds it.
- **Parts that come off.** `move(..., { name: 'wing' })`. `hide('wing')` takes it off with whatever it carries; `pieceOf` gives it as a piece to throw. No extra cost while whole (`hurts.jpg`, last row). Nothing uses this on your own ship yet.
- **Damage.** One number, 0 to 3.
- **Blocks.** Each ship also names 6 to 10 plain boxes, its `parts`. Wreck cutting, damage smoke, thruster puffs and the dock's blueprint read those as they do today.

## Weapons on the ship

`arsenal.jpg` shows all eighteen on a Wayfarer. Today only 3 of 9 primaries and 7 of 9 secondaries have a model of their own; the rest fall back to pulse barrels or an empty mount, and most hang under the ship, out of sight. Size is in the seat's unit, 0.4 to 0.95 of a world unit by ship; triangles are for one mount with its rack full.

| Primary | From behind | Length | Triangles |
|---|---|---|---|
| Pulse blasters | Two short ringed barrels, two lights | 1.7 | 900 |
| Scatter gun | A fat drum, three bores | 1.4 | 950 |
| Rail driver | A tall block with three lights, two long rails | 2.5 | 750 |
| Needle gun | A flat box, a row of needles | 1.6 | 600 |
| Arc caster | A coil with a lit ball | 1.8 | 1,200 |
| Ricochet gun | A round pan lying on a short barrel | 1.7 | 400 |
| Beam carbine | A lit rod in three hoops | 1.9 | 500 |
| Mass driver | Six spinning barrels, an ammunition box outboard | 1.6 | 800 |
| Acid sprayer | A growth with two lit sacs | 1.9 | 1,250 |

| Secondary | Shape | What shows its charges | Triangles |
|---|---|---|---|
| Seekers | Finned missiles on a rail | A missile each | 1,700 |
| Penetrators | Dark spiked darts, wide fins | A dart each | 700 |
| Swarm pod | A box of twelve tubes | A share of the tubes | 1,600 |
| Lance | A long spar with a bright bar | The bar goes dark | 1,100 |
| Flak cannon | A stubby cannon on a turntable | A shell each | 400 |
| Mines | A sloped rack of round mines | A mine each | 2,250 |
| EMP | A hoop with a light in it | The light goes out | 1,100 |
| Siege mortar | A fat tube cocked up, shells behind | A shell each | 550 |
| Spore pod | A growth with lit sacs | A sac each | 1,500 |

Where a ship's own guns would compete with the equipped one they are gone. Only the Ironclad's turrets remain.

## Damage

At three quarters of the hull, scorches; at half, burnt plates and the first torn open; at a quarter, the frame shows with hot edges. It centres on the wounds the smoke and flame already come from, and mends clean. `hurts.jpg` shows it without that smoke and flame, which stay as they are. It costs no triangles and no draw calls, so wingmen and rivals get it too.

## Cost

Measured with the mockup page on one Mac, GPU, 1600 by 900. Triangles include flames.

| Ship | Today, no secondaries | New, pulse only | New, every slot full | Far version, full |
|---|---|---|---|---|
| Wayfarer | 6,272 in 10 draws | 7,580 in 2 | 12,492 in 2 | 7,104 in 2 |
| Interceptor | 3,890 in 8 | 4,546 in 2 | 9,698 in 2 | 5,818 in 2 |
| Gunship | 6,684 in 14 | 8,856 in 2 | 13,480 in 2 | 7,536 in 2 |
| Tender | 5,836 in 10 | 8,084 in 2 | 12,356 in 2 | 7,236 in 2 |
| Nightjar | 3,652 in 10 | 3,604 in 2 | 6,276 in 2 | 4,308 in 2 |
| Mattock | 5,064 in 10 | 6,480 in 2 | 13,072 in 2 | 7,864 in 2 |
| Shepherd | 6,616 in 10 | 8,108 in 2 | 10,780 in 2 | 6,388 in 2 |
| Ironclad | 7,796 in 18 | 8,216 in 2 | 13,128 in 2 | 6,836 in 2 |

**A full fight** (you, four wingmen, four rivals; two secondaries each): today 100 draws and 52,000 triangles. New: 18 draws, 88,000 triangles all in full, 51,000 all in the far version. A frame took 2.2 to 3.0 ms in every case, against 1.6 to 2.1 for an empty sky: too close to call a winner on this machine. A phone has not been measured.

**Budgets, to be held by a test:** 2 draws a ship; a ship with the heaviest weapons it can carry at most 16,000 triangles near and 8,500 far (the worst drawn here: the Gunship's 15,640, the Mattock's 8,236); the nine-ship fight at most 20 draws. The far version drops small detail, rounded edges and most moving parts, and takes over when a ship is under about 80 pixels (a first guess, set in step 6). Your own ship is never the far one.

**Building is the real cost.** A full ship takes 20 to 60 ms to build, against 2 to 6 today; a far one 9 to 22. In the dock that is fine: a new weapon shows at once. In flight it would hitch, so wingmen's and rivals' ships are built during the jump and kept by hull and loadout, and a ship arriving mid-fight starts as its far version.

## What is deleted

In `src/gen/shipplan.js`, the eight player recipes, bar the size and paint draw above. `src/gen/hardware.js`'s gun and secondary models, for `arsenal.js`; its shields and modules stay and go through the kit. The three old hull fingerprints in `tests/hardware.test.js`. Player ships stop using the sprite glow and nozzle discs; enemies keep them until they are redrawn.

## Tests

Each hull, for every side and both versions: inside its budget, inside its sphere, muzzles and pivots where the sim has them. Every weapon fits every seat, and its round count matches its charges. The same radius and paint as before for a list of saved seeds. Motion: at rest nothing moves; 60 and 120 Hz end in the same place; reduced motion travels less. Each blocks list still cuts into wreck pieces. One GPU smoke test that both shaders compile. `git diff src/sim` is empty in every step.

## Build plan

Small PRs, none touching the sim:

1. **The kit**: shapes, paint, motion, flames, in `src/gen/shipkit/` and `src/render/`, with tests. Nothing uses it yet.
2. **Wayfarer and Ironclad** in the game: hull, motion, blocks, dress and bars, dock and hangar, build cache.
3. **The other six.** Old recipes deleted.
4. **Weapons**: the arsenal, seats, rounds, the dock changing the ship as you fit, the flash from the drawn gun.
5. **Damage in steps.**
6. **Measure** the nine-ship fight on a phone, then set where the far version takes over.

## Next: the ships you meet

The owner agreed the order on 2026-12-23 ("Yes, that order, start with the common fighters"). Not designed here.

1. **Common fighters**: dart, strafer, rammer, sniper, minelayer, dropship, gunboat, missile frigate. A body of its own for each, told by its outline, in three builders' styles (Compact, Hegemony, rogue). Each names a few parts that can come off, since the owner likes shooting pieces off them.
2. **The odd ones**: shield drone, pulse drone, scavenger, mine tender, buzzsaw, courier, reaver, tether, Aegis.
3. **Ringfort, Ironmaw, leviathan, leech, spore jelly, barbshell, rider.**

Left alone: skimmer, veilwing, needlefin, ovarch. Later, if at all: carrier, dreadnought, Maelstrom, Prism.

Hit sizes stay there too. **Budget for a common fighter: 2 draws and no more triangles than today** (dart 1,600 to 2,400 in 9 to 12 draws; strafer 2,400 to 4,100 in 9 to 12; gunboat 5,700 to 6,500 in 18 to 21; dropship 8,400 in 19).

## For the owner

1. **Bolts start at the gun you see, then join the true line.** My pick: yes. The other choice is moving the guns back out of sight.
2. **At a quarter of your hull, should your own ship lose a piece, such as a tail bar or a wing tip?** The kit can do it, for looks only. My pick: not yet; see the damage steps in play first.
</content>
</invoke>
<invoke name="Bash">
<parameter name="command">S=/private/tmp/claude-501/-Users-frankma-Desktop-Code-Folder/b13590bc-af0b-4ff0-a753-bf6bd8159f45/scratchpad/shiplooks; ls -la --time-style=+%T $S/out 2>/dev/null | awk '{print $6,$7}' || ls -laT $S/out; date