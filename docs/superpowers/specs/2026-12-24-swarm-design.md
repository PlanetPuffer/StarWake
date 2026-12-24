# The Swarm: a boss of drones

Designed 2026-12-24. **Design only: nothing in the game changes in this PR.** A working prototype flies beside the real sim
and is drawn by the real renderer; every picture and number here comes from it (§12).
Builds on `2026-12-21-boss-presence-design.md` (how bosses harden, seal and last).
Marks: *(Owner)* said by the owner; *(Proposal)* awaits the owner's yes; *(Ruling)* a detail settled here.

*(Owner, 2026-12-24)* "**swarm is right**", to this: a few hundred small military drones flown as one weapon by three command
drones hidden among them. "Add more attack modes, such as shooting and what not. Have defend mode too so it knows to protect the
command drones." And of bosses at large: "I like the carrier and dreadnoughts ... it fits the theme."

# Questions for the owner

1. **Which drone: A, the dart, or B, the cross?** (`1-two-shapes.jpg`) **My pick: B.** Four engine pods on four arms round a gun
   read as a machine from any side and at any size. A is a small jet: far off it could be any fighter.
2. **How long should the fight be?** **My pick: 35 to 60 seconds** for a fully upgraded ship, your rule for every boss today. That
   already shows four of its five attacks. If you want it as long as the bigger Carrier and Dreadnought, 60 to 100 seconds works
   for a good ship, but at sector 12 a ship with no upgrades then needs over four minutes.
3. **Should the ship that launches them stay to be fought?** **My pick: no.** It jumps in, drops them and leaves in about six
   seconds. The Carrier is already the warship that sends fighters; here the drones are the boss.
4. **First met at sector 5?** **My pick: yes**, beside the Maelstrom. By then you have a second weapon to tear holes with.

Everything below is written for my picks.

# 1. The fight

A long flat ship jumps in, drops 180 drones from racks along its sides and jumps out. The drones fly as one. They build a wall, ring
you, dive on you, charge you or close in round you. Each time they change shape, three bigger drones among them light up. Those give
the orders. Hit one hard and all the rest rush back to cover it. Kill one and a third of the drones go dark. Kill all three and it
is over.

- **You always have two things to shoot**: the mass, which tears wherever you hit it, and the command drones, which end the fight.
- **Every attack is shown before it lands, and has an answer you fly**, never one you hide from. Nothing takes your aim or your ship.
- **It is a military machine.** Straight ranks, matched distances, lights that run down a line. No flocking, no weaving, no
  humming cloud: the Bloom's shoals own that.

# 2. The drones

| | Drone | Command drone |
|---|---|---|
| How many *(Ruling)* | 180 at sector 5, 225 at 8, 270 from 12 on, evenly between | Always 3, each with a third of the drones, its **wing** |
| Size | About your ship's span | Three times that, with a mast and an aerial ring |
| Look (B) | A gun through a square block, four arms, an engine pod on each | The same cross, larger, open in the middle, a white lantern in it |
| Hull at sector 1's scale | 12 | 640, hardening as a boss's does (knee 0.038, free 0.03) |
| Armour | None | Armoured, as a boss's hull |
| Speed | To 175; 300 in the spear | 125; 48 once it stands bare |

*(Ruling)* **Colour**: cool grey steel, one ochre band. Engines are small and pale. A gun glows dull orange only while it is about to
fire. The lantern is white. No other lights.

**A lone drone is nothing.** One pulse hit or two breaks it. It has no lock, no name over it and no place in the kill count: the kill
count, combo and dust see three command drones, not hundreds of ships *(Ruling)*.

# 3. Shooting the mass

The risk is that shooting small drones feels like hitting nothing. So a hit never stops at one drone *(Ruling)*:

- **Tear.** What a killed drone did not need goes on to the next within 24 units, four fifths of it, up to nine drones. A strong shot
  tears a ragged hole; a weak one takes a drone.
- **Chain.** A dying drone's power cell goes up on that next one, for half a drone's hull.
- **Shove.** Every hit throws the drones within 22 off their places for about a second. Out of place they do not fire.
- **Wreck.** Arms, pods and bodies come off and tumble on. A hurt drone falls out of line trailing sparks.
- **The hole stays.** Drones do not close it up. They fill it only when the whole shape changes, and then the shape is smaller.

What it buys you: a hole in the wall is a hole in its fire; a thin ring shoots less; and a command drone whose wing is down to a
quarter is lit for good and slows.

**What each weapon does to it.** Drones down in six seconds of fire into the wall, fully upgraded, sector 5, one seed, taken before
the last change to the numbers:

| Weapon | Down | How it works on the mass |
|---|---|---|
| Rail | 83 | A straight tunnel; the best at a hole |
| Ricochet | 65 | Leaps from drone to drone |
| Beam | 50 | Draw it along a rank and cut the rank |
| Mass driver | 48 | One big ragged hole a shot |
| Scatter | 38 | Wide and shallow, best close, in a cage |
| Arc | 34 | Jumps between neighbours |
| Needle | 30 | One after another, quick |
| Pulse | 26 | One or two a shot, always something |
| Acid | 25 | Slow on drones, good on a command drone |

| Other | How it works |
|---|---|
| **Flak, mines, missiles' blasts** | Break the 22 nearest in the blast and throw the rest. The cap keeps one shell from ending the show |
| **The Lance** | Everything along the beam: a clean tunnel right through |
| **Homing missiles** | Lock a lit command drone as any enemy. Loosed with no lock, they turn for the drones ahead of them |
| **The swarm pod** | Spreads over the drones by itself; the command drone you have marked takes a share |
| **EMP** | Every drone in it is loose for 3 s: no fire, no shape |
| **Ramming** | Kills the drone, costs you 5 |

**Aim help.** The mass needs none: it is wide, and each shot counts from 5 units off a drone's middle. The bracket and aim assist never
pick a drone. They pick a command drone while it is lit, as any enemy. That uses today's rule: a hidden ship cannot be marked, but a
shot that meets one still hurts it, so a good eye can find a dark one early.

# 4. The command drones, and finding them

- **All three light for as long as a change takes and 1 s after**: about 3 s in every 9. The lantern flares, the bracket takes them,
  and a white pulse runs outward through their drones. That is when to shoot them.
- **By eye when dark**: three times a drone's size, with the ring and the mast, always near the middle of its own third.
- **Tear the cover off**: with three drones or fewer within 34 of it, it is lit while that lasts.
- **At half its hull** it calls the rest: **Defend**, once for each of them. It seals for 5 s, as every boss does at a mark. The
  bracket says so as it does for a boss *(Ruling: that rule looks only at the boss itself today, and must learn these three)*.
- **When it falls**, its drones lose their orders: their lights go out in a wave from where it was, they drift and break up over
  about 2 s. The others are loose for 3 s.

**The boss bar** is in three parts, one each: 70% its hull, 30% its drones. So shooting the mass moves the bar too.

# 5. The attacks

Damage is at sector 1's scale. The sim multiplies it by the sector's, 1.24 at sector 5, 1.3 from 6 on *(all Ruling)*. "Forms in"
is with three command drones.

| Shape | How it forms and how long | What it does | How you see it coming | Your answer |
|---|---|---|---|---|
| **Wall** | A sheet two deep, 175 ahead of you, across your way. Forms in 2.2 s, holds 6.4 s | Closes to 110, then keeps off. Every 2.7 s all the guns facing you, within 62 of your line, fire at once, straight ahead: 13 a bolt | Those guns light for 1 s first | Tear a hole and stand in front of it, or fly through. Behind it, the wall is done |
| **Guns** | A ring round you for each command drone, 120 to 148 out. 2.2 s, holds 7.5 s | A light runs round each ring; the drones it passes fire at where you will be: 4 a bolt, about 7 a second in all | The light arrives half a second before the shot | Keep turning and boosting; break one ring and fly out that side |
| **Bombing run** | Three loops, 250 off. 2.2 s, then a dive every 1.7 s, at most 11 s | Each stream passes 42 off you and drops three homing missiles: 13 each | It circles first, then the whole stream straightens | Cross its line; shoot the missiles or drop flares; hit the stream as it passes |
| **Spear** | Four flat vanes behind one point, 240 off. 2.2 s | Charges at 235, bending after you no faster than 14 degrees a second: 34 once if it meets you | Draws back and all of it lights, 1.3 s | Boost sideways. Its flank is open as it goes by |
| **Cage** | A ball round you, 135 out. 2.2 s | Closes to 44 over 5.4 s, firing in: 3 a bolt. Shut, 30 once | You see it shrink, and in the last 2 s every gun lights | Pick a side, shoot a door and boost through |
| **Defend** | Two shells round the hurt one, 20 and 32 off. **0.9 s**, holds 5.5 s | Backs away with it. A shot every 0.75 s: 3 each | The rush itself, engines bright, from everywhere | Break the shells and be on it when its seal ends, or take the rest to mend |

Flying through drones at any time costs 5 for each one you hit, at most eight a second.

**Why these are fair**: with each answer given by a scripted pilot, the wall lands 18 hull a minute at sector 5 where a ship that
stands still takes 419; the spear nothing against 640; the cage 136 against 833; the guns 133 against 1,431. The bombing run is the
one that still bites, 255 against 677: that pilot only runs, and never shoots a missile or uses a flare. *Builder: watch this one.*

## What it does next

It never flies the same shape twice running, and favours what it has used least. Then it looks at you *(Ruling)*:

| You are | It leans to |
|---|---|
| Fast, or far away | Wall across your way; bombing run |
| Slow or still | Spear, cage, guns |

A spear never follows a cage, nor a cage a spear. The wall needs 50 drones left, the cage 110 and two command drones.

## As command drones fall

| Left | Change takes | Drones stray by | Rings, loops | Cage |
|---|---|---|---|---|
| 3 | 2.2 s | 1 | 3 | Yes |
| 2 | 2.6 s | 4 | 2 | Yes, with 110 drones left |
| 1 | 3.1 s | 7 | 1 | No |

So it does get easier as you win, by design. What keeps the end sharp: with one left its spear and wall still hit for the same.

# 6. The launch ship

*(Proposal, question 3)* **It launches and leaves.** A plain long slab, about 400 long: flat flanks that are nothing but racks of six-sided
cells, engines, one mast. No hangar, no deck, no turrets and no missile doors, so nobody takes it for the Carrier, the Dreadnought or the
missile ship. It jumps in side-on about 330 ahead, empties rack by rack from the front, and jumps out as the last drones clear, about 6 s in
all. It cannot be hurt or marked, and has no bar. *Not chosen: fighting it, as the fight would then be the Carrier's; or its return
to drop more, as a hole you tore should stay torn.*

# 7. The end

The last command drone falls and nothing is left to fly them. The lights go out outward from where it was. The drones coast on in the
dark, turning slowly, and break up one by one over about 5 s, small and quiet *(Ruling)*: **no great explosion**. They cannot hurt
you, and the sector counts as won at the last command drone's fall.

# 8. Words and sound

Comms, in the game's usual box *(Ruling)*: as it arrives "Launch ship on scope. It's dropping drones. Hundreds."; at the first change
"Three of them give the orders. Watch for the lights."; at the first Defend "They're covering it. Break through, or breathe."; at each
fall "That's one. The rest are losing shape." No words on screen for each attack: the shape is the message. The bar reads **SWARM**.

| Sound | In words |
|---|---|
| Launch | A run of hard clacks down the ship's side, like a row of bolts thrown |
| The mass | One low electric hum, louder with number and nearness, thinner as it dies. One voice, not hundreds |
| A change | Three short radio ticks, then the hum bends up and settles as they lock in |
| Wall lights, fires | A rising whine across the front; one flat crack |
| Guns | Dry taps running round you, each from its own side |
| Dive | A falling engine note, a clunk at each missile |
| Spear | The hum drops away, half a second of near silence, then one long roar |
| Cage | The hum closes in from every side and climbs |
| Defend | One sharp alarm chirp, then a rush |
| Hits | A short tin snap for each, at most four at once; a tear adds a rip |
| The end | The hum winds down and stops |

No insect buzz anywhere.

# 9. In the game's code

- **Name in code: `droneswarm`.** `swarm` is already the swarm pod's id *(Ruling)*.
- **The drones are one formation, not ships** *(Ruling)*: flat arrays of places, speeds, hulls and slots in a new `src/sim/droneswarm.js`, made
  once at spawn. Its own fork of the seed, so the same seed flies the same fight. Only the three command drones are ships.
- **The boss's body.** Its three command drones stand as its bodies, as a split Prism's shards do (`boss.split`, `bodily`), so the bar,
  the squadmates and the sector's end keep working. Today that path is written for the Prism; it must be made general, not copied.
- **Three things only look at `sim.boss` today** and must also look at its bodies: the step that cools a hardened hull (`stepStay`), `sealed`
  in `targeting.js`, and the seal at a mark. Found the hard way: without the first, the prototype's fights never ended.
- **Your side's fire** asks the formation first, with its own small grid. Squadmates aim at a lit command drone, else at the middle of
  the mass, and their hits tear it the same way.
- **Enemy fire** is ordinary bolts and missiles from the sim's own pools, so flares, shields and everything that eats a bolt work.
- **Rocks** part the drones, which slide round them; a drone never dies on a rock.
- **Drawn** as one instanced mesh for the drones and one for the wreck, 840 triangles a drone as drawn here, no shadows and no real lights.

## What it costs *(measured)*

| | Swarm | Beside it |
|---|---|---|
| GPU, High, ratio 2, 270 drones | 10.0 to 10.6 ms at best, 10.8 to 11.0 in the middle | The same sky empty: 7.3 and 10.5. The budget is 12 |
| GPU, Low | 1.2 to 1.8 ms at best | 0.9 |
| Draws | 3 to 9 more | |
| The sim's step | 0.09 ms with 180 drones, 0.11 with 225, 0.13 with 270 | The Prism's fight, the busiest today: 0.29. So 0.32 to 0.44 of it |

The machine was very busy with other work, so the times are rough. *The builder measures again with `npm run gpuframe` on a quiet
machine*, with bolts and wreck in the air, before the art is called done. If it runs over, triangles come off first, then numbers.

# 10. How hard, and what it pays

**How long it lasts** in seconds: the boss tests' own pilot and loadouts, the middle of five seeds. The pilot never dodges.

| Sector | Pulse | Rail | Needle | Arc | Ricochet | Scatter | Beam | Acid | Rail + Lance | Driver + Lance | Half upgraded | Stock |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 51 | 37 | 41 | 39 | 35 | 40 | 47 | 48 | 38 | 42 | 48 | 104 |
| 8 | 55 | 40 | 44 | 37 | 37 | 43 | 53 | 53 | 42 | 42 | 48 | 121 |
| 12 | 59 | 43 | 48 | 48 | 34 | 50 | 57 | 57 | 38 | 49 | 58 | 162 |

All inside the owner's 30 to 60 s, the poorest loadout 1.5 to 1.7 times the best (the test asks for 1.2). The tests' limit for a stock ship, 150 s, is held where the boss
is first measured (sector 8 for this one); no test asks it at 12. Pulse at 12 has one second to spare: *the builder re-measures all of it in the real build.*
A fight sees five to seven attacks, and four of the five kinds. 120 to 240 drones are shot down.

**The longer version** (question 2), command drones with hull 1,700, knee 0.02, free 0.02: 41 to 84 s at sector 5 and 63 to 102 at 12; stock 177
at 5, and over 240 at 12 in at least two fights of three.

**What it lands**, hull a minute (a full ship has 320 hull and shield, a stock one 200):

| Sector | Stands still | Flies straight | Gives each answer |
|---|---|---|---|
| 5 | 864 | 527 | 177 |
| 8 | 965 | 750 | 28 |
| 12 | 896 | 490 | 155 |

By shape, flying straight and dodging nothing: the wall 4 to 7 (you are through it before it fires), the guns about 750, the dives 500 to 590, the spear 560 to 600,
the cage 565 to 640, Defend about 215.

**In the difficulty model** (`tests/curvekit.js`): the Swarm's row has three hulls of 640, class armoured, the drones as soft work that never hardens,
one seal, and the same hull and damage multipliers as every boss. No band is loosened. It joins `BOSS_FROM` at 5.

**Pay**: a step on the ladder in `bosspay.js` between the Ringfort and the Maelstrom, 4/8, the ladder then in eighths. About 450 credits at sector 5 and
800 at 8. Half comes with the clear, as for all bosses; of the rest, a third with each command drone. Drones pay nothing, so nobody farms them. If
the missile ship or the stealth ship lands first, whoever is second re-cuts the ladder.

# 11. Tests and the build

**Tests**, by what they hold: the same seed flies the same fight to the last bit; each shape shows its tell for its full time before any harm;
a ship in front of a hole takes no wall bolt; a ship that boosts sideways at the tell is never met by the spear; the cage can be left on every side;
a tear never takes more than nine, nor a blast more than 22; Defend comes once for each command drone; a dead one's drones do no more harm; the bar
only falls; boss time at 5, 8 and 12 in `bosstime.test.js`'s limits; the pay ladder; the step against its limit with 270 drones; nothing left in
the scene after the end; an Encounters page.

| PR | What | Size | Edits `world.js` |
|---|---|---|---|
| 1 | Bosses with several bodies: the Prism's shards made general; cooling, sealing and the bracket look at each body. No change a player sees | Full | **Yes** |
| 2 | `droneswarm.js`: the formation, tears, chains, wall, guns, Defend, choosing; behind a debug key and an Encounters page | Full | **Yes**, a few calls |
| 3 | Bombing run, spear, cage; the pilots that heed and ignore them | Full | No |
| 4 | Its look: drones, command drones, wreck, launch ship, lights; `gpuframe` before and after | Full | No |
| 5 | Into the pool at sector 5: model row, boss times, pay, comms, facts | Full | No |
| 6 | Sounds, on the owner's ear | Small | No |

1 lands before anything else that touches bosses with several bodies. 5 is the first a player meets.

# 12. The pictures and the prototype

All in `docs/mockups/swarm/`, in the game's own renderer, sky and light, your ship in shot. Sheets: `1-two-shapes.jpg`, `2-launch.jpg`, `3-wall.jpg`,
`4-hole.jpg`, `5-guns.jpg`, `6-bombing-run.jpg`, `7-spear.jpg`, `8-cage.jpg`, `9-defend.jpg`, `10-last-moments.jpg`. Film: `swarm.mp4`, 25 s, no sound. The labels are
the sheets', not the game's; the corner marks stand in for the bracket.

- `swarm.js` is the fight, `models.js` the machines, `view.js` how they are drawn, `look.js` and `page.mjs` the stage.
- `node docs/mockups/swarm/pictures.mjs sheets|film|gpu`: the pictures, the film (needs ffmpeg), the GPU's time.
- `node docs/mockups/swarm/fights.mjs times|taken|cost|same`: how long, what lands, the step, the same fight twice.

**Not shown or tried**: a person's hands on it; squadmates in the fight; rocks among the rings; the sounds; a phone or a slow computer.
