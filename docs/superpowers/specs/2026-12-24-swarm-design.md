# The Swarm: a boss of drones

Designed 2026-12-24. **Design only: nothing in the game changes in this PR.** A working prototype flies beside the real sim
and is drawn by the real renderer; every picture and number here comes from it (§12).
Builds on `2026-12-21-boss-presence-design.md` (how bosses harden, seal and last).
Marks: *(Owner)* said by the owner; *(Proposal)* awaits the owner's yes; *(Ruling)* a detail settled here.

*(Owner, 2026-12-24)* "**swarm is right**", to this: a few hundred small military drones flown as one weapon by three command
drones hidden among them. "Add more attack modes, such as shooting and what not. Have defend mode too so it knows to protect the
command drones." And of bosses at large: "I like the carrier and dreadnoughts ... it fits the theme."

# Decided (2026-12-24)

*(Owner)* "I've agreed with all the rest of your designs": the four picks below stand. The cross (B), 34 to 59 seconds, the launch
ship leaves, first met at sector 5.

# Questions for the owner

1. **Which drone: A, the dart, or B, the cross?** (`1-two-shapes.jpg`) **My pick: B.** Four engine pods on four arms round a gun
   read as a machine from any side and at any size. A is a small jet: far off it could be any fighter.
2. **How long should the fight be?** **My pick: 34 to 59 seconds** for a fully upgraded ship, inside your 30 to 60 for every boss.
   That already shows four of its five attacks. If you want it as long as the bigger Carrier and Dreadnought, 60 to 100 seconds works
   for a good ship, but at sector 12 a ship with no upgrades then needs over four minutes.
3. **Should the ship that launches them stay to be fought?** **My pick: no.** It jumps in, drops them and leaves in about six
   seconds. The Carrier is already the warship that sends fighters; here the drones are the boss.
4. **First met at sector 5?** **My pick: yes**, beside the Maelstrom. By then you have a second weapon to tear holes with.

Everything below is written for my picks.

# 1. The fight

A long flat ship jumps in, drops 180 drones from racks along its sides and jumps out. The drones fly as one. They build a wall, ring
you, dive on you, charge you or close in round you. Each time they change shape, three bigger drones among them light up. Those give
the orders. Hit one hard and all the rest rush back to cover it. Kill one and its third of the drones come to ram you. Kill all three and it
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
| Hull at sector 1's scale | 12 *(built: 4)* | 640, hardening as a boss's does (knee 0.038, free 0.03) *(built: 350, knee 0.033)* |
| Armour | None | Armoured, as a boss's hull |
| Speed | To 175; 300 in the spear | 125; 48 once it stands bare |

*(Ruling)* **Colour**: grey steel, one ochre band; under the belt's yellow sun it looks tan, as every grey hull there does. Engines are small and pale. A gun is all but dark, and glows orange
only when it is about to fire. The lantern is white. No other lights.

**A lone drone is nothing**: a pulse hit or two breaks it. It has no lock, no name over it and no place in the kill count: the kill
count, combo and dust see three command drones, not hundreds of ships *(Ruling)*.

# 3. Shooting the mass

The risk is that shooting small drones feels like hitting nothing. So a hit never stops at one drone *(Ruling)*:

- **Tear.** What a killed drone did not need goes on to the next within 24 units, four fifths of it, up to nine drones. A strong shot
  tears a ragged hole; a weak one takes a drone.
- **Chain.** A dying drone's power cell goes up on that next one, for half a drone's hull.
- **Shove.** Every hit throws the drones within 22 off their places for about a second. Out of place, no drone fires or drops a missile.
- **Wreck.** Arms, pods and bodies come off and tumble on. A hurt drone falls out of line trailing sparks.
- **The hole stays.** Drones do not close it up. They fill it only when the whole shape changes, and then the shape is smaller.

What it buys you: a hole in the wall is a hole in its fire; a ring with half its drones shoots half as much; and a command drone whose wing is down to a
quarter is lit for good and slows.

**What each weapon does to it.** Drones down in six seconds of fire into the wall, fully upgraded, sector 5, the middle of three seeds:

| Weapon | Down | How it works on the mass |
|---|---|---|
| Rail | 77 | A straight tunnel; the best at a hole |
| Ricochet | 66 | Leaps from drone to drone |
| Mass driver | 48 | One big ragged hole a shot |
| Beam | 47 | Draw it along a rank and cut the rank |
| Scatter | 43 | Wide and shallow, best close, in a cage |
| Arc | 38 | Jumps between neighbours |
| Acid | 25 | Slow on drones, good on a command drone; its burn does not spread through them |
| Pulse | 24 | One or two a shot, always something |
| Needle | 23 | One after another, quick |

| Other | How it works |
|---|---|
| **Flak, mines, missiles' blasts** | Break the 22 nearest in the blast and throw the rest. The cap keeps one shell from ending the show |
| **The Lance** | Everything along the beam: a clean tunnel right through |
| **Homing missiles** | Lock a lit command drone as any enemy. Loosed with no lock, they turn for the drones ahead of them |
| **The swarm pod** | Must be taught *(Ruling, not in the prototype)*: today its paint takes ships only, and with nothing painted it does not fire. Its paint also takes the drones nearest your nose, one dart each |
| **The nova shield** | As a blast: breaks the 22 nearest, throws the rest |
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
- **When it falls**, its drones come to ram you (see "As command drones fall"). Only with the last one do the lights go out, in a wave from where
  it was, and the drones drift and break up. After any other fall the rest are loose for 3 s.

**The boss bar** is in three parts, one each: 70% its hull, 30% its drones. So shooting the mass moves the bar too.

# 5. The attacks

*(The numbers as designed; PR 5 has those built.)* Damage is at sector 1's scale. The sim multiplies it by the sector's, 1.24 at sector 5, 1.3 from 6 on *(all Ruling)*. "Forms in"
is with three command drones.

| Shape | How it forms and how long | What it does | How you see it coming | Your answer |
|---|---|---|---|---|
| **Wall** | A sheet two deep, about 175 ahead of you, across your way. Forms in 2.2 s, holds 6.4 s | Closes to 110, then keeps off. First after 1.3 s, then every 2.7 s, the guns within 62 of your line fire at once, straight ahead: 18 a bolt | Those guns light for 1 s first; the rest stay dark | Get in front of a hole you tore, out of the lit part, or through it. Once you are behind it, the wall is done |
| **Guns** | A ring round you for each command drone, 120 to 148 out. 2.2 s, holds 7.5 s | A light runs round each ring; the drones it passes fire at where you will be: 6 a bolt, about 7 a second in all with every drone there | The light arrives half a second before the shot | Keep turning and boosting, and thin the rings: fewer drones, fewer shots. They follow you, so do not run |
| **Bombing run** | Three loops, 250 off. 2.2 s, then a dive every 1.7 s, at most 11 s | Each stream passes 42 off you and drops three homing missiles: 20 each | It circles first, then the whole stream straightens, 0.4 s before the first missile; that takes about 2 s to reach you | Cross its line; shoot the missiles or drop flares; hit the stream as it passes |
| **Spear** | Four flat vanes behind one point, 280 off. 2.2 s | Charges at 235, bending after you no faster than 14 degrees a second: 48 once if it meets you | Draws back and all of it lights, 1.3 s | Boost sideways. Its flank is open as it goes by |
| **Cage** | A ball round you, 135 out. 2.2 s | Closes to 44 over 5.4 s, firing in, about four shots a second: 4 each. Shut, 45 once | Each gun lights 0.5 s before its shot; you see the cage shrink, and in the last 2 s every gun lights | Pick a side, shoot a door and boost through |
| **Drill** *(29 December)* | A cone of three threads behind one point, 118 long and 27 round its base, spinning, 150 off. 2.2 s, at most 8 s | Comes after you at 92 (over your cruise, under your boost), turning 0.85 a second, and slower to come round. Whoever is in it: 9 each 0.4 s. It goes through rocks: one 16 across its middle holds it 0.8 s, one 30 1.5 s, and it breaks. A planet ends it | It winds up for 1.4 s, a light running up its threads to the point; a motor climbs; the comms say it the first time, and always when it is a wingman's | Boost clear; turn across it late; put a rock between for time; shoot away half of its point (its first quarter) and it breaks up; an EMP |
| **Defend** | Two shells round the hurt one, 20 and 32 off. **0.9 s**, holds 5.5 s | Backs away with it. A shot every 0.75 s: 5 each | The rush itself, engines bright; each gun lights 0.5 s before its shot | Stand off and break the shells, then be on it when its seal ends; or turn to another command drone, or let your shield come back |

Flying through drones at any time costs 5 for each one you hit, at most eight a second.

It skips Defend with fewer than 24 drones left.

**Some clamp on** *(the owner, 29 December: "Yes to latch up")*. Beside a wall, the rings, a bombing run or a Defend, never a shape that takes a boost to get out of, three of
them (four and five with two and one command drones left) leave their places: the first after 8 s, then at least 22 s apart *(every 12 at first; the owner: "sure less latching")*. They blink where they are for 1.2 s with a sound of their
own, then come at 128, under a boost, for 6 s at most. Each on a hull takes 10% of its cruising speed: never its boost, its nose or its guns. Half a second of boost
or a roll of about 150 degrees throws them all off, dead; a shot of anyone else's takes one off; by themselves they let go after 3 s. A wingman gets them as often as the
rule for all bosses says; your wing shoots those on you before any other drone. While they are on a ship or coming for it, no spear, drill
or cage begins on it. They are spent like the rammers: none comes back.

**Why these are fair.** Hull a minute at sector 5, by scripted pilots, one that stands still and one that gives each answer:

| | Wall | Guns | Bombing run | Spear | Cage | Defend |
|---|---|---|---|---|---|---|
| Stands still | 632 | 2,145 | 1,042 | 796 | 1,154 | 174 |
| Gives the answer | 94 | 193 | 391 | 0 | 112 | 194 |

Two to watch in the build. The bombing run bites hardest, as that pilot only runs, never shooting a missile or using a flare. And Defend costs
more to break than to leave: that pilot flies into the shells and pays 5 a drone. That is the choice the owner asked for, breaking through or a breather.

## What it does next

It never flies the same shape twice running (a wing too thin for a wall or a spear has two left, and may), and favours what it has used least. Then it looks at you *(Ruling)*:

| You are | It leans to |
|---|---|
| Fast | Wall across your way |
| Far away | Wall, bombing run |
| Slow or still | Spear, cage, guns |

A drill, the more so with a rock between you and them. A spear never follows a cage, nor a cage a spear. The drill needs 45 drones and is never the first. The wall needs 50 drones left, the cage 110 and two command drones.

## As command drones fall

*(The owner, over the earlier design, in which the fight got easier as you won:)* "We can have it where upon each command drone that breaks,
the drones under its command will attempt to come suicide onto the ship?" Each stage is now more dangerous than the last.

| Left | What it flies | Its wings coming to ram |
|---|---|---|
| 3 | One shape at a time, neat | None |
| 2 | Two shapes at once, one to a wing, never the same and never the cage; fewer shots in each, and each half as large again | A quarter of the fallen one's wing |
| 1 | Short shapes, loose ranks, a slower ring of more guns, all that are left in one shape | A quarter of the fallen one's wing, then 6 of its own at each change, while it keeps enough to Defend |

**A wing whose command drone falls** *(the owner, 29 December: "make a few come suicide but most go to other comman drones")* does not go dark. One in four of it comes to ram. The
rest light up and fly over to the other command drones, a like share to each, whose shapes grow with them; one stripped bare that is given drones is led, and dark, again. Never
more drones than before, and the bar, which counts every drone to whoever flies it, only falls.

**Coming to ram.** They come in bursts of eight, 0.7 s apart, from all round. Each
burst lights its engines and turns on its mark for 0.8 s, then dives fast on the line it took, led to where you were going, so a boost aside or a turn beats it. One
that meets a ship bursts on it, once; one that misses burns out. They can be shot on the way, and flak, EMP and your shield work on them. A
squadmate gets one burst in four, with its warning. Rocks and hulks stop them. They are spent in about 3 s; the command drone's hull still
has to be shot, so waiting wins nothing. **With the last one down the fight is won: nothing rams, and the lights go out** *(Ruling)*.

## The fourth, and its warship

*(The owner, 29 December 2026: "Yes to warship. Anything we can do at later stages? Or add a fourth commanding drone?", and "show me video of the
fight of the fourth command drone". This takes the place of the end after the third's fall below, and of §6's "not its return".)*

*(Then, on seeing its film: "I also like the final swarm battle, maybe when it wakes up the fourth, we see the health bar go up to half. which commands
the remainder of drones to do a few more rounds of the prev attacks, when it reaches the final stages health we do the command ship. Add a few variety to that attack.")*

- **The third falls, and it looks won.** The first three share the whole bar, so it is empty now *(Ruling, over the first build's quarter)*. Every light goes out for 3.6 s.
  The comms say "That's three. They're going dark.", never that it is over.
- **The fourth wakes, and the bar climbs to half** in 1.5 s: that half is its own hull and nothing else. It was adrift among them, dark: found and hurt there, it wakes at
  once. Bigger than the others, sealed for 5 s as at any mark. Its order runs out and lights the drones again.
- **Rounds, to half its hull (a quarter of the bar).** 1.7 s after it wakes it flies all that are left as one: one shape a round, held 0.7 of its time, the one met
  least so far the likelier, and never one twice running. Beside a wall, a spear and a drill six of its own ram; beside the rings (all three its own) and the run
  (one long stream, seven missiles) some clamp on; the cage comes alone. With fewer than six in ten of the sector's number left (180, 225, 270) the launch ship brings them up to that as the rounds
  begin, and they join as they come. Never more at once than it came with.
- **The warship, from there** *(the owner, 29 December: "leave some distance so it's more apparent and we can see the drones come fill up the ship")*. The fourth breaks off. The launch ship is back
  where you are looking, side-on, about 480 off (more if you are flying at it) and 95 above, so that all of it is in view, and empties its racks at two thirds of its first pace.
  Under it, 385 from you, a ship about 290 long goes up round the fourth, from its stern to its bow over 5 s: frames of twelve drones, two turrets, a
  bridge and its mast, four engines. Those already out hold round you and fire, one gun each 0.32 s, till each is called to its place, never between you and what they build. The fourth is sealed
  till 0.7 s before it is done: meanwhile it is the drones to shoot at. **Four drones hold a sheet of armour between them.** A whole sheet stops a shot, which then strikes the nearest of the four; when one
  of the four dies the sheets it held go. So a hole is torn by killing drones, with any weapon.
- **It is always under way**: round you about 215 off, its side to you, after you when you leave it behind; it turns and rolls slowly.
- **What it does is by where you are**, 2.6 s after its last attack, 1.8 with a quarter of its hull left; never the same three times running, so no one place about it is safe for long.
  Each is for whoever the bosses' rule names, asked afresh for each: a wingman at times. Nothing it throws comes back to it.

| Attack | Where you are | Sign | Numbers | Your answers |
|---|---|---|---|---|
| **Broadside** | On its beam | One side lights from bow to stern over 1.9 s, BROADSIDE under the reticle | Three rows of guns straight off its beam, bow to stern in 0.45 s: 17 a bolt | Under it or over it; past an end; before the gap; behind a rock; shoot the lit guns |
| **Bow gun** | Ahead of it | It holds its line; lights run forward and its bow opens over 1.7 s, BOW GUN under the reticle | Two slugs 0.4 s apart, three when hurt, 26 each, at where you will be, up to 29 degrees off its bow; aimed till 0.45 s before | Break aside as it opens; get off its bow; shoot in by the open bow |
| **Stream** | Over it, under it, or by its quarters | Those of its hull that face you light one after another, 0.9 s before | Nine drones, 14 when hurt, never more than 13 in a hundred of those left, dive one after another as rammers do; the hull is the thinner for it | Boost across it; shoot them as they come |
| **Drive** | Astern of it, or far off; and in place of a third broadside or stream | It comes round on you, engines up, a light running to its bow: 1.8 s at the least, some 3.5 from right astern; BREAK ASIDE under the reticle | Drives at 148 at where you will be if you cruise on, hardly bending, till it is by you: 34 once to any ship its hull meets, where it still has drones | One way across it, on boost, once its bow is on you; an EMP; its stern, which is open, goes by you |
| **Drone cannon** | Its first attack, then every third, within 520 | What stands on its deck draws together into a gun in 1.5 s, side-on so that you see it, swings on you in 1.1 s and lights from breech to muzzle in 1.1 s | Four drones, five when hurt, 0.42 s apart, at 170, each bending after its mark; 95 from a ship of yours its light quickens for 0.55 s, or till it is within 14, then it bursts: 14 to all of yours within 42. **Then it flies home to its place** | Boost aside as the light reaches the muzzle, or as one quickens; shoot one, and it is gone; shoot a fifth of the gun's drones, or an EMP, and it scatters |
| **Small guns** | Anywhere | Each lights 0.5 s before | 5 a bolt, one each 0.55 s, at whoever its mark is; one each 0.14 s at one who has got inside the hull | Keep turning; do not stay inside |

*(The cannon is the owner's, 29 December: "a few simulate a cannon on the ship, where a few drones gets shot towards us, causing proximity shock damage, then goes back to the ship".)*

**Ways to its heart:** a hole you tore (it closes after 2.6 s, from what is least missed: the turrets, the bridge, the engines); amidships on the side that fires, which parts
as its guns light and for 1.2 s after; up its stern, which is open. The heart is marked through any of them. With under 72% of the drones it was laid for, the ship is laid again for what is
left: as long, its frames farther apart, its sheets wider. When its heart dies the lights go out from there along the hull and it comes apart: that is the end.

## Three ways its fight goes

*(The owner, 29 December: "occasionally the fourth is always in the battle the whole time with its own squad. When this happens we don't see the command ship. Another chance is just 3 command drones. With
this we splice it a up a bit for this boss, so we aren't always 'surprised' by the fourth", and then: "make the 3 commander version scale up a bit in difficulty - ie more drones?")* The sector's seed picks
(`WAYS` in droneswarm.js); all three pay the same.

| Way | How often | What it is |
|---|---|---|
| **Surprise** | Half | Three, and the fourth that hides: all of the above |
| **Four** | A quarter | Four from the start, a quarter of the drones and of the bar to each. Two shapes at once, two squads to each. As one falls the rest close ranks: sealed for 4 s. No launch ship comes back, no warship |
| **Three** | A quarter | Three and no more. As the second falls, a sixth more drones than it came with fly in to the last from 400 off, in two files from both sides of it, and as many again when it is down to half its hull; it is sealed for 6 s each time, so it is the drones to shoot as they come. It is as hard to kill as a fourth, and from half its hull it flies the fourth's rounds, with rammers or clamps beside each shape |

- Till the second falls nothing tells three from the surprise: the same bar, marks, words and drones, step for step *(tested)*.
- The bar never climbs for the drones that come in. At sector 12 that is 360 in all, if you have shot none: it is measured below.

# 6. The launch ship

*(Proposal, question 3)* **It launches and leaves.** A plain long slab, about 400 long: flat flanks that are nothing but racks of six-sided
cells, engines, one mast. No hangar, no deck, no turrets and no missile doors, so nobody takes it for the Carrier, the Dreadnought or the
missile ship. It jumps in side-on about 330 ahead, empties rack by rack from the front, and jumps out as the last drones clear, about 6 s in
all. It cannot be hurt or marked, and has no bar. The drones do not attack
until it has gone. The prototype draws the ship and the drones leaving it, not its jumps. *Not chosen: fighting it, as the fight would then be the Carrier's; or its return
to drop more, as a hole you tore should stay torn.*

# 7. The end

The last command drone goes up as a boss does, in the middle of what is left *(Ruling)*. Then nothing flies the rest: the lights go out in a wave
outward from the blast, and the drones coast on in the dark, turning slowly, and break up one by one over about 5 s. Those coming to ram go dark with the rest. They cannot hurt you, not even if
you fly into one, and the sector counts as won at that last command drone's fall.

# 8. Words and sound

Comms, in the game's usual box *(Ruling)*: as it arrives "Launch ship on scope. It's dropping drones. Hundreds."; at the first change
"Three of them give the orders. Watch for the lights."; at the first Defend "They're covering it. Break through, or breathe."; at each
fall "That's one. Its drones are coming to ram." No words on screen for each attack: the shape is the message. The bar reads **SWARM**.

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
| Coming to ram | Engines coughing alight, low and rough, for each burst; then its going by, or the strike |
| Hits | A short tin snap for each, at most four at once; a tear adds a rip |
| The end | The hum winds down and stops |

No insect buzz anywhere.

# 9. In the game's code

- **Name in code: `droneswarm`.** `swarm` is already the swarm pod's id *(Ruling)*.
- **The drones are one formation, not ships** *(Ruling)*: flat arrays of places, speeds, hulls and slots in a new `src/sim/droneswarm.js`, made
  once at spawn. Its own fork of the seed, so the same seed flies the same fight. Only the three command drones are ships.
- **The boss's body.** `sim.boss` is the Swarm itself: no body, no model, its place the middle of the drones. Its three command drones are its bodies,
  as a split Prism's shards are (`boss.split`, `bodily`), so the bar, the squadmates and the sector's end keep working. Two things in that path are the
  Prism's own and must not come along: its shards join up again on a timer, and share one hull. Here each body has its own hull and seal, and the
  bar is worked out from them and the drones. Make the path general; do not copy it.
- **Three things only look at `sim.boss` today** and must also look at its bodies: the step that cools a hardened hull (`stepStay`), `sealed`
  in `targeting.js`, and the seal at a mark. Found the hard way: without the first, the prototype's fights never ended.
- **Your side's fire** asks the formation first, with its own small grid. Squadmates aim at a lit command drone, else at the middle of
  the mass, and their hits tear it the same way.
- **Enemy fire** is ordinary bolts and missiles from the sim's own pools, so flares, shields and everything that eats a bolt work.
- **Rocks** part the drones, which slide round them; a drone never dies on a rock, but one coming to ram does.
- **Also**: its name, its comms lines, its messages, its Encounters page, a debug key.
- **Drawn** as one instanced mesh for the drones and one for the wreck, 840 triangles a drone as drawn here, no shadows and no real lights.

## What it costs *(measured)*

| | Swarm | Beside it |
|---|---|---|
| GPU, High, ratio 2, 270 drones | 5.6 to 5.8 ms a frame at best, 5.8 to 6.2 in the middle | The same sky empty: 5.5 and 5.6. The budget is 12 |
| GPU, Low | 1.0 to 1.2 ms | 0.9 |
| Draws | 5 to 9 more | |
| The sim's step | 0.09 ms with 180 drones, 0.11 with 225, 0.13 with 270 | The Prism's fight, the busiest today: 0.25 |

So about half a millisecond a frame, and half the Prism's step. The machine was busy with other work; an earlier run gave 10 to 11 ms with drones or without.
*The builder measures again with `npm run gpuframe`*, bolts and wreck in the air. If it runs over, triangles come off first, then numbers.

# 10. How hard, and what it pays

**How long it lasts** in seconds: the boss tests' own pilot and loadouts, the middle of five seeds. The pilot never dodges.

| Sector | Pulse | Rail | Needle | Arc | Ricochet | Scatter | Beam | Acid | Rail + Lance | Driver + Lance | Half upgraded | Stock |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 51 | 37 | 41 | 39 | 35 | 40 | 47 | 49 | 38 | 42 | 48 | 102 |
| 8 | 55 | 40 | 44 | 37 | 37 | 41 | 53 | 52 | 42 | 42 | 48 | 128 |
| 12 | 59 | 43 | 48 | 48 | 34 | 51 | 57 | 58 | 38 | 49 | 58 | 156 |

All inside the owner's 30 to 60 s, the poorest loadout 1.5 to 1.7 times the best (the test asks for 1.2). The test's limit for a stock ship, 150 s, is held at
sector 8, where it first measures this boss; it asks nothing of a stock ship at 12. Pulse at 12 has one second to spare. A fight sees four to eight attacks, mostly four of the five kinds,
and 120 to 260 drones are shot down. *These are the prototype's*: the pilot was given the nearest drone to shoot when no command drone was lit, and kept 120 off. The real
test's pilot must learn the same, and the builder measures it all again.

**The longer version** (question 2), command drones with hull 1,700, knee 0.02, free 0.02: 41 to 84 s at sector 5 and 63 to 102 at 12; stock 177
at 5, and over 240 at 12 in at least two fights of three.

**What it lands**, hull a minute (a full ship has 320 hull and shield, a stock one 200):

| Sector | Stands still | Flies straight | Gives each answer |
|---|---|---|---|
| 5 | 1,244 | 800 | 264 |
| 8 | 1,315 | 1,046 | 160 |
| 12 | 1,245 | 689 | 296 |

Against today's bosses: the tests' pilot, who never dodges, loses 75 to 360 in a whole fight with it at sector 8, by loadout. The same pilot loses 480 to 1,080 to the
Prism and over 1,000 to the Maelstrom. **So it is gentler than either**, which suits a boss met first at 5. With a stock ship he loses 1,171 at sector 5 and 1,699 at 8 (the
Prism: 1,656), so a stock ship must dodge, as with every boss. The damage is about half as much again as the prototype's first numbers, which were too soft.

**In the difficulty model** (`tests/curvekit.js`): the Swarm's row has three hulls of 640, class armoured, the drones as soft work that never hardens,
three seals, one each, and the same hull and damage multipliers as every boss. The model reads one hull and one plan for each boss today, so it must learn a boss of three. No band is loosened; whether they all hold is for PR 5 to
show, and if one does not, the Swarm's numbers move. It joins `BOSS_FROM` at 5.

**Pay**: a step on the ladder in `bosspay.js` between the Ringfort and the Maelstrom, 4/8, the ladder then in eighths. About 450 credits at sector 5 and
800 at 8. Half comes with the clear, as for all bosses; of the rest, a fifth with each of the first three command drones and two fifths with the fourth. Drones pay nothing, so nobody farms them. If
the missile ship or the stealth ship lands first, whoever is second re-cuts the ladder.

**With the fourth, and its three ways (29 December).** Hull: 200 for each command drone with a knee of 0.07 and 0.05 free, so that they fall quicker, and 385 for the fourth with 0.025 and
0.02. Of four from the start each has 170, with 0.04 and 0.03; the last of three has 660 once it is alone, with 0.02 and 0.02. By the boss tests' pilot, who never dodges, the middle of the test's seeds, in seconds:

| Way | Sector | Pulse | Rail | Needle | Arc | Ricochet | Scatter | Beam | Acid | Rail + Lance | Driver + Lance | Stock |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Surprise | 5 | 63 | 56 | 59 | 56 | 51 | 55 | 61 | 66 | 62 | 61 | 106 |
| Surprise | 8 | 68 | 57 | 62 | 60 | 57 | 56 | 64 | 67 | 59 | 63 | 123 |
| Surprise | 12 | 69 | 61 | 66 | 62 | 60 | 57 | 68 | 72 | 62 | 64 | 133 |
| Four | 5 | 57 | 52 | 56 | 43 | 43 | 57 | 57 | 54 | 59 | 60 | 106 |
| Four | 8 | 57 | 52 | 60 | 46 | 46 | 54 | 58 | 62 | 58 | 64 | 116 |
| Four | 12 | 64 | 56 | 58 | 47 | 51 | 56 | 65 | 63 | 62 | 64 | 123 |
| Three | 5 | 54 | 49 | 50 | 34 | 44 | 47 | 50 | 56 | 51 | 56 | 91 |
| Three | 8 | 58 | 50 | 53 | 39 | 46 | 47 | 57 | 55 | 53 | 55 | 106 |
| Three | 12 | 57 | 53 | 56 | 46 | 49 | 50 | 59 | 55 | 57 | 59 | 107 |

The owner allowed this boss 80 s in place of 60 ("Allow increase for 80"). A half upgraded kit takes 60 to 75 s against the surprise, 64 to 75 against four and 57 to 64 against three.

**What a stage lands** at sector 8, hull a minute, 16 seeds: a pilot who never dodges 650, 809 and 1,002 with three, two and one command drones left; one who gives each answer 65, 180 and 167. The guns' and the
missiles' numbers are those of the first build of this day (12, 8 and 17 shots a ring; 3, 3 and 6 missiles a stream) *(the owner: "no to less fire")*; the clamps come less often and let go after 3 s in place of 10, and
one that rams does 8 in place of 4, the stream off the warship with it.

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
- `node docs/mockups/swarm/fights.mjs times|taken|guns|cost|same`: how long, what lands, what each gun tears, the step, the same fight twice.

**Not shown or tried**: a person's hands on it; the launch ship's jumps; squadmates in the fight; rocks among the rings; the sounds; a phone or a slow computer.

# Built

## PR 1: bosses with several bodies

No player sees a change. The Prism and every other boss fly to the last bit as before (`tests/tools/simtrace.mjs`, which
now also takes the Prism to where it shatters).

- **A role says it**: `bodies: { into, at }` in `ROLE_STATS` makes a boss, from its arrival, ships of role `into`, one at
  each place of `at` in its own frame. Nothing is mounted on it. The body's role gives its `hull`, `knee`, `free` and
  `marks` (the Swarm's: `[0.5]`). The Swarm (PR 2) adds that data.
- **One path**: the Prism's shards are bodies of the same `boss.split`; what is theirs alone (the fuse, joining again,
  one hull between them) stays behind its `shatter` rule.
- **Each body** cools, hardens and seals by itself; the bracket, your pack and your capital's turrets read `sealed` of it.
- **The boss's hull** is its live bodies', summed, and its phases follow it. It never seals itself.

Rulings: the bar reads HARDENED or SEALED only when every live body is (the bracket says it of each). DESTROY THE SHARDS
stays the Prism's.

Left for the Swarm's PRs: the drones' 30% of the bar (2); its arrival by launch ship (2 to 4; until then a boss in
bodies jumps in as any); EMP stuns a body as it does a shard, though no boss (2); the boss arrow and radar diamond, and
whether a command drone breaks rocks (4); the model's boss of three, the pay split of a third a drone and whether the
boss's own fall counts as a kill (5). A body with parts of its own is not supported.


## PR 2: the formation

The Swarm flies from its debug key (Tab+=) and has its Encounters entry. It is in no run (`BOSS_DRAW` 0).

- **Where:** `src/sim/droneswarm.js` (every number is in `SWARM`), its roles `droneswarm` and `commanddrone`, and a plain
  first drawing in `src/render/droneswarmview.js`, the one file PR 4 replaces.
- **Built:** the ranks and changes, tears, chains and the shove, the wall, the guns, Defend, choosing what comes next,
  command drones lit and dark, their deaths and the last wave, rocks parting the drones, and every weapon's effect on
  drones, the swarm pod's paint included (one dart to a drone, when there is no ship to paint).
- **Bar** *(as first built; for the four see "The fourth, and its warship")*: a third to each command drone, 70% its hull and 30% its drones.
- **Wing:** with no ship to go for, a wingman shoots the drone nearest it.

Rulings:
- A wall's bolt lives 2.4 s, not 3.6, so only one volley is in the air and your own shots are never crowded out of the
  shot pool.
- The wall and the rings are on whom the shared boss rule picks (`bossquarry.js`): you, at times a wingman. Each command
  drone picks whom its drones' guns are on.
- Its pay weight is 1/2 until PR 5 re-cuts the ladder; its points are 100, and 800 a command drone.
- Defend begins at the command drone's seal at half hull.
- A drone's gun fires only if it has been lit for the whole warning: one knocked loose while it lights sits that volley
  out. It holds its fire on a ship it cannot see.
- An arc's leaps and a Ricochet slug's glances take one drone each, the leaping being theirs already, and a slug yet to
  glance tears with less carry (`glance`). Six seconds into the wall, fully upgraded, sector 5: rail 81, ricochet 67,
  arc 60, mass driver 49, scatter 45, pulse 26, needle 26, acid 25 (the table in §3 has arc 38: the prototype's arc did
  not leap).
- The Lance reaches two ranks (`lance`) and throws the drones beside its tunnel. Spore clouds eat drones too.
- Planets part its drones and command drones as rocks do.
- Its stages are its command drones': three, two and one left (`BOSS_PHASES`, each entry's `fallen`). The bar is marked in thirds, one a
  command drone; the stage changes as one falls, whatever the bar reads. The Encounters page stages each.

Figures (`tests/tools/swarmfight.mjs`), hull and shield a shape flown, a stock ship having 100 of each:

| Sector | Wall, holding / heeding | Guns | Defend |
|---|---|---|---|
| 5 | 78 / 1 | 33 / 5 | 28 / 9 |
| 8 | 62 / 2 | 26 / 5 | 28 / 9 |
| 12 | 46 / 2 | 31 / 7 | 28 / 9 |

The fight lasts, against a scripted pilot: 28 to 77 s fully upgraded, 59 to 77 s half upgraded, and 139, 208 and 267 s
with the stock ship at sectors 5, 8 and 12. A pilot who heeds takes very little: PR 3's attacks are the room to raise it.
The step costs 0.09 ms with its drones, against 0.25 ms for the Prism's fight.

Left for later PRs: the bombing run, spear and cage (3); the look, the white pulse, wreck pieces, its arrival, the boss
arrow and radar diamond (4); pool, pay, bands and comms lines (5); sounds (6).

## PR 3: the bombing run, the spear and the cage

All six shapes of §5 fly. Still from its debug key and Encounters page only (`BOSS_DRAW` 0).

- **Choosing:** never the same twice; a spear never follows a cage, nor a cage a spear; the cage needs 110 drones and two
  command drones, the spear 40.
- **Whom:** the run and the spear by the shared rule (`bossquarry.js`), so about one in four for a squadmate, who is warned.
  The cage is only ever yours.
- **The run:** a loop to each command drone; each stream dives in turn and, straightened, lets its missiles go, each from a
  drone on the dive's line and 150 or more from its mark.
- **The spear and the cage hit only with their drones:** the spear when a drone of the charge reaches a ship; the cage, shut,
  when 40 or more stand round you. Far off, loose from an EMP or torn thin, they meet nobody.
- **The cage** has one opening, a little off your nose as it forms; flying out of it, or through a hole you tore, ends it.
- A wingman's swarm pod paints drones when no ship is in its nose.

Raised from §5, so that a heeding pilot at sector 8 loses about what the Maelstrom's fight takes (no warning shortened):
guns 22 shots a round (18) at 7 a bolt (6); the run 4 missiles a stream (3).

Figures (`tests/tools/swarmfight.mjs`), hull and shield **a minute**, mean over three, two and one command drones, the
pilot not firing:

| Sector | Sits still | Flies straight | Circles | Heeds |
|---|---|---|---|---|
| 5 | 1,131 | 746 | 596 | 115 |
| 8 | 1,193 | 812 | 653 | 160 |
| 12 | 1,350 | 941 | 653 | 149 |

A shape flown, holding straight / heeding:

| Sector | Wall | Guns | Bombing run | Spear | Cage | Defend |
|---|---|---|---|---|---|---|
| 5 | 16 / 2 | 496 / 12 | 112 / 45 | 97 / 0 | 176 / 1 | 28 / 9 |
| 8 | 17 / 3 | 553 / 13 | 140 / 42 | 106 / 0 | 202 / 1 | 30 / 9 |
| 12 | 13 / 3 | 615 / 16 | 139 / 40 | 121 / 0 | 224 / 4 | 34 / 9 |

How long it lasts, the middle of five fights: with the stock ship 128, 192 and 212 s at sectors 5, 8 and 12 (139, 210 and 281
before this PR); half upgraded 50, 56 and 64 s.

## PR 4: its look, its launch ship and its end

Still from its debug key and Encounters page only. `npm run shot -- swarm-red|swarm-dark|swarm-bright --sheet` shows it.

- **The machines** (`src/gen/warships/swarm.js`), drawn with the ship kit: the drone (about 1,000 triangles), the command
  drone (3 times its size, a mast, an aerial ring and a white lantern) and the launch ship. Steel, one band of the
  holder's paint, blue or orange.
- **Their light** (`src/render/swarmlook.js`, `droneswarmview.js`): pale engines, brighter as they push; a drone about to
  fire is the brightest thing on it, its engines burning as orange as its gun, so it reads from behind too; the drones
  round the cage's way out burn white. One mesh for every hull and one for
  every light.
- **An order** runs outward through a command drone's drones as a white pulse. When it falls their lights go out in a
  wave, they coast dark and break in pieces.
- **The launch ship** (`src/sim/launchship.js`): jumps in side-on 350 to 400 ahead, empties its racks bow to stern, lifts
  its three command drones off its back, and is gone 5.15 s after it arrives (6 s with its jump). Nothing hurts or marks
  it, and nothing attacks until it has gone. Your shots stop on it, rocks it touches break, and drones already out can be
  shot.
- **The end:** the last command drone goes up as a boss does. The blast of one that falls while others live is
  smaller, as it is amid drones and near you.
- **A stream's missiles land in sparks**, as an Arsenal's do: a blast each washed the screen white.
- **Radar and edge arrow:** a diamond, and an arrow when it is off screen, at the middle of the drones, though every
  command drone is dark.

*Rulings:* 1,000 triangles a drone, not 840: they cost under 0.6 ms in all and buy shapes that read close by.
The launch ship comes a little further off than the 330 of §6, so that all of it is in view.

**What is to be heard** (for PR 6) is one event, `swarm`, by its `what`, each with its `pos` and how long it `lasts`:

| `what` | When | Also |
|---|---|---|
| `jumpIn` | The launch ship begins to jump in | |
| `rack` | A rack begins to empty, three in all | `rack`: 0 the bow's, 1, 2 |
| `jumpOut` | It begins to jump out | |
| `lightsOut` | A command drone falls and the lights go out from it | `last`: true for the end of it |
| `change` | The drones are ordered into another shape (from PR 2) | `shape`, `id`; no `lasts` |

GPU milliseconds a frame, 270 drones, before and after this PR (`npm run gpuframe`, budget 12 on High):

| Scene | High | Low |
|---|---|---|
| Its racks half empty | 5.2 → 5.8 | 1.0 → 1.6 |
| The wall, firing | 5.2 → 5.6 | 1.0 → 1.3 |
| The cage, 20 drones breaking up | 5.2 → 5.4 | 1.6 → 1.2 |
| A Maelstrom, for comparison | 5.3 → 5.3 | 1.3 → 1.3 |

A step costs 0.17 ms by `tests/droneswarmperf.test.js`, its limit 0.224.

Left for later: the pool, pay, bands and comms lines (5).

## PR 6: its sounds

Every row of §8's table, in `src/audio/swarm.js`, heard by `src/audio/swarmear.js` from the sim's `swarm` events and from how the
drones stand each frame. Heard from its debug key only until it is in runs; the
Encounters page is silent, as for every boss.

- **One hum**, whatever the number: pieces of a second or so, each begun where the last one is in its wave (a
  bend ends in step too), so that they never cancel as they cross. As
  loud as the nearest drone is near; its low note goes with the drones left, its upper line more slowly, so it thins.
- **It settles on a note for each shape** *(Ruling)*: the wall, the spear and the cage on its own, the guns 1.19 times that, the run 0.89, Defend 1.33.
- **Each warning is as long as what it warns of, and none is given of what the shape will not last to do:** the wall's whine ends on the crack; a gun's tap is half a second before
  its bolt; the dive is heard 0.4 s before its first missile; after the spear's fall there is half a second of nothing.
- **A warning meant for you is never fainter than 0.3 near**, wherever it is; one meant for a squadmate is only as loud as it is near.
- **Held sounds stop with what makes them:** the hum, the roar and the cage run on at most one piece (1.3 s), and after the last command
  drone only the wind-down begins (and the launch ship's jump out, if it is still there).

Different from the table *(Rulings)*:

- The guns' dry tap is the gun **lighting**, not firing, so it is a warning; the bolt itself is a small soft shot after it.
- Added: a clang when the cage shuts on you, and a hit when the spear or a drone you fly into strikes you.
- The hum gives way to the spear's roar and to the cage's own closing hum, and takes over as they let go.
- Drones that break up by themselves after the end are silent.

No gun lights that has no time to fire before its shape is over (the stages' PR), so every warning heard is kept.

**The launch ship and the falls**, from PR 4's events: its jump in, a run of clacks as long as each rack takes to empty, and two locks
shot home before it jumps out. The ordinary boss arrival is not heard over it. The hum comes up as the drones leave their cells. A command
drone's fall (`lightsOut`) is a short sag of the hum; the last one's is the long wind-down.

**For the drones that ram** the ear answers `burst` (`pos`, `mate`): engines
coughing alight over 0.8 s, low and rough where the missile warning is high and clean; and `ram` (`pos`, `struck`, `mate`): a burst going
by, or striking. At most one tell in 0.4 s and one pass in 0.35 s, however many come.

Measured with `soundcheck.mjs`: the Swarm's fight at its busiest, over the boss's music and a squadron's guns, costs the
audio thread 2.5 of its yardsticks (at most 3.5).



## Stages: the command drones' fall

`node tests/tools/swarmfight.mjs minute --sectors 8 --seeds 32`: hull and shield a minute by scripted hands never firing, 25 s with three, two
and one command drones. Three, two and one command drones at sectors 5, 8 and 12:

| Pilot | Sector 5 | Sector 8 | Sector 12 |
|---|---|---|---|
| Sitting still | 1631, 2106, 3183 | 1811, 2896, 3929 | 2269, 3205, 4569 |
| Holding its course | 1266, 1457, 2050 | 1367, 2009, 2745 | 1404, 2613, 3186 |
| Circling | 809, 1276, 1474 | 1006, 1423, 1731 | 1022, 2016, 1984 |
| Heeding | 64, 116, 122 | 68, 135, 246 | 135, 126, 214 |

*(PR 5 thinned these: its table is what is built.)* Moving without dodging lands more than the 500 to 900 a minute first aimed at: each stage must be worse than the first, which is the fight as it
was. `tests/swarmstages.test.js` holds the rise and the heeding pilot's bounds.

## PR 5: into the runs

The Swarm is drawn from sector 5 (`BOSS_DRAW` 2, between the warships' 3 and the odd ones' 1: a ruling).

- **Numbers moved** to hold the owner's limits, no limit or band loosened: a command drone's hull 640 to 350 and knee .038 to
  .033; a drone's hull 12 to 4 (a stock ship then tears a hole at every hit, and its fight is no longer than the limit).
- **What it lands** is thinner, so that no stage lands more than the deadliest other boss (below): 12 shots a round of the guns
  with three command drones, 8 with two and about 19 with one (22, 6, 12) at 6 a bolt (7); 3, 3 and 6 missiles a stream (4, 2, 3) at 23
  (20); a cage bolt 3 (4); a ramming drone 4 (10), and one you fly into 4 (5); the last command drone throws 6 of its own at a
  change (10). No warning, speed or number of drones moved.
- **Your squad** goes for its command drones only while you fight the Swarm yourself: a tenth or more of its late harm is yours
  (`led`). Until then they clear its drones *(Ruling: with softer hulls a squad alone brought it down in 2 fights of 24)*.
- **Rocks and planets stop the drones that ram** (they slid round them). A wingman is warned of a burst for as long as it comes,
  whomever the next is for. No wing flies again what it flew last, while it has drones for another shape.
- **Model** (`tests/curvekit.js`): three command drones' hulls, each hardening and sealing by itself; the drones are soft
  work at their raw hull, all of them, which is more than a fight shoots down.
- **Boss times** (`tests/bosstime.test.js`): at sectors 5, 8 and 12, the stock ship too, the middle of fifteen fights: the middle of
  five still moved by up to eight seconds.
- **Pay:** 4/8 on the ladder, now in eighths: 450, 800 and 1,267 credits at sectors 5, 8 and 12, as before. Half with the clear; of the rest a fifth with each of the three command drones and two fifths with the fourth
  (`POINTS.droneswarm` 0). The last one's fall is the Swarm defeated, and no kill, points or combo of its own.
- **Comms** (`ui/messages.js` `SWARM_SAYS`): §8's lines and two other ways of saying each; a fight keeps to one way. As the first two
  command drones fall they say that their drones come to ram, or that none is left to; SWARM DOWN says the last. Nothing of it is in the middle of the screen.
- **Sounds:** heard in a run's boss stage at every stage of it (`tests/swarmheard.test.js`).

Seconds it lasts (`tests/tools/bossfights.mjs`, middle of 25), before this PR and after:

| Sector | | Pulse | Rail | Needle | Arc | Ricochet | Scatter | Beam | Acid | Rail + Lance | Driver + Lance | Half | Stock |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | before | 57 | 46 | 52 | 44 | 42 | 49 | 54 | 56 | 43 | 52 | 61 | 143 |
| 5 | after | 47 | 42 | 43 | 36 | 37 | 40 | 47 | 48 | 43 | 46 | 53 | 92 |
| 8 | before | 67 | 49 | 58 | 51 | 47 | 53 | 65 | 64 | 49 | 62 | 66 | 195 |
| 8 | after | 51 | 42 | 45 | 39 | 39 | 42 | 49 | 49 | 46 | 49 | 57 | 112 |
| 12 | before | 75 | 51 | 65 | 57 | 54 | 62 | 69 | 69 | 55 | 69 | 79 | 238 |
| 12 | after | 55 | 45 | 48 | 42 | 40 | 47 | 54 | 55 | 48 | 54 | 60 | 130 |

Hull and shield the scripted pilot, who never dodges, loses in such a fight at sectors 5 / 8 / 12, with the stock ship: 2,500 / 4,003 /
4,971 before, 640 / 1,067 / 1,654 after.

Hull and shield a minute on a pilot who never fires (`tests/tools/swarmfight.mjs minute --seeds 32`), with three, two and one command
drones, and the worst phase of the deadliest other boss in the pool, by the same pilots (`--boss`):

| Pilot | Sector 5 | Sector 8 | Sector 12 | The deadliest other, at 5 / 8 / 12 |
|---|---|---|---|---|
| Sitting still | 1027, 1268, 1686 | 1178, 1684, 1925 | 1424, 1833, 2060 | 1747 / 1942 / 2164, the leviathan |
| Holding its course | 801, 791, 1048 | 863, 1063, 1205 | 902, 1295, 1239 | 1441 / 1603 / 1788, the leviathan |
| Circling | 568, 736, 853 | 698, 851, 993 | 749, 1114, 1138 | 1836 / 2043 / 2280, the Arsenal |
| Heeding | 27, 167, 114 | 48, 187, 152 | 85, 155, 254 | |

At sector 8 each stage lands more than the one before on every pilot who does not dodge. So it does at 5 and 12, but on one who holds
his course: a hundredth less in the second stage at 5, and four hundredths less in the third at 12.

In a squadron sector with a wing of three (`tests/tools/bossquarry.mjs`, 8 seeds at each of the three sectors):

| Pilot | Before | After |
|---|---|---|
| Far off / just behind / idle, 4 minutes: fights won | 0, 0, 0 of 24 | 0, 0, 0 of 24 |
| The same: its hull left | 80, 71, 71% | 100, 98, 99% |
| Average hands, with the wing / alone | 116 s / 146 s | 86 s / 123 s |
| Good hands, with the wing / alone | 94 s / 102 s | 77 s / 92 s |

## More ways to attack, and the fourth (29 December)

Built as §5 and "The fourth, and its warship" now say: the drill, those that clamp on, a fallen command drone's wing changing hands, the fourth's rounds
and the warship with its four attacks. Tests: `tests/swarmattacks.test.js`, `tests/swarmfourth.test.js`. Film: `npm run film -- swarm-fourth <out> --sound`.

- **Its warship's drive** reckons with a mark that cruises on, never with a boost: of six drives from each of four places, one who holds still is hit by all,
  one who cruises across by 17 of 24 (none from beyond 460), one who boosts one way across by none.
- **Own hull at stake**, damage at 0.6 as average hands take it, nine fights each at sectors 5, 8 and 12: rail, pulse and half upgraded win all nine in all three ways; the stock ship 9, 3 and 1 against the surprise, 3, 4 and 4
  against four, 6, 2 and 3 against three.
- **Three ways** (`WAYS`): tests in `tests/swarmways.test.js`; Tab+= brings them in turn; `sim.swarmWay` forces one. The Encounters page shows the surprise, all four of its stages.
- **The drone cannon** (state 7 in droneswarm.js): `tests/swarmcannon.test.js`. A shot is for one ship, but bursts by any of yours it goes past, so nobody is safe behind a wingman *(Ruling)*.
- **The cannon made smaller** (`boss-touch`; the owner, 29 December: "The cannon looks too big on the swarm warship"): 80 long from breech to muzzle on a hull of 292 (it was 144), 20 across its breech and
  muzzle on a beam of 58 (36), low on the deck; its muzzle's light, its flash and its shots' light smaller with it. Three to five rings of six (seven at most before), so the drones it has no use for stay on the deck. What it throws, its times, its harm and its reach
  are as they were. *(Ruling)* It scatters with a fifth of it shot away (a quarter before): being smaller it is harder to hit, and so it is broken up as often as it was (25 times in 65, 27 before, over the survey's twelve ships at sectors 5 and 12, three seeds).
- **In a squadron sector**, a wing of three, its three ways mixed by seed, nine seeds each at sectors 5, 8 and 12: sitting it out (far off, behind the wing or idle) never wins, and leaves it 99 to 100% of its hull in 4 minutes.
  Average hands win in 116, 115 and 120 s and lose their own hull once or more in 5, 4 and 8 of the nine; good hands in 93, 96 and 112 s, in 1, 3 and 3. No mate falls with either.
- **The three's extra drones** come only once two are down, so that nothing gives the way away before *(Ruling)*. 360 drones step within the busiest boss's fight: 0.70 of it, 270 of them 0.82.
- **A frame on High** with the last of three and all its drones: 6.4 ms (`swarmthree`); the warship 5.7, the wall 6.6, the cage 6.4.
