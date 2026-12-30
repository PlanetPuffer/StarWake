# Planets worth landing on

2026-12-24. Design only: nothing in the game changes with this document. The pictures are real 3D, drawn by the game's own renderer on its own terrain: `docs/mockups/planet-fights/`. Each choice is marked *(Owner)* (said by the owner), *(Proposal)* (mine, open until the owner has seen it), *(Offered; no objection)* (the owner has seen it and said nothing against it, which is not a yes) or *(Ruling)* (follows from an earlier decision or from the code).

## Decided (2026-12-24)

*(Owner)* "I've agreed with all the rest of your designs": built as proposed here. Mini-bosses as hard as drawn, each side its own
walker, the airfield with 10 to 20 ships in reserve. They stay optional, for extra pay.

## What was asked

*(Owner)* "Another thing I want to spec, is the additional planets, more planet details, and minibosses on planets. Right now planets just have ground targets like defenses, and air that has the ships. Can we have some kind of mini bosses? As well as ships unique to when you fly into a planet (not only the ones chasing you down?)"

Offered the ideas below, the owner answered: "Mini bosses are not necessary and ok to hit for extra pay. And drop the transport, we already have it right?" So every mini-boss is optional, and there is no transport: convoys that flee are in the game.

On seeing the first design the owner said, the same day: "For the mini bosses, is it a hard battle? It looks too easy, such as the walker. Feel like it's hard to hit us?", "Airfield- must have a reserve. 10-20 ships max." and "Can we have the variants of the walker shape?" They were right about the walker: see "How hard".

The film, about 14 seconds, is not in the repository. It hurries the fight: the great shells come about every 3 seconds there and every 7 in the game.

## Where the questions stand

- **Which walker?** All three, as variants. *(Proposal; my reading of "the variants of the walker shape".)* Each fights in its own way.
- **How often?** About one planet in three from sector 5, one in two on oceans. *(Offered; no objection)*
- **How much?** Half of what a main boss pays in that sector: 225 credits at sector 5, 400 at sector 8. *(Offered; no objection)*
- **A gas giant's deep cloud** hurts, after a clear warning; the top layer is free and hides you. *(Offered; no objection)*
- **The forest world** comes, last. *(Offered; no objection)*

Still to be asked:

1. **Is this hard enough, or too hard?** `walker-fight.jpg` and the film show it. My target: an average pilot with an average kit wins, but loses more than half of shield and hull together; a pilot who never dodges dies. Nearly every fight measured meets it (see "How hard").
2. **Which side brings which walker?** I propose the siege gun for the Hegemony, the gantry for the Compact and the keep for rogues, in half of their meetings; the other two shapes a quarter each.

## How it is today

- A planet sector is flown straight down one time in four; otherwise one to three space waves come first. Then the surface, then, if there is a boss, the climb to orbit where it waits. With no boss, a gate opens on the surface when the last target falls.
- **Targets** are 4 to 6 of a generator, a flak gun, a hive, a missile battery (from sector 3) and a beam tower (from 6), 6 to 10 in a city. Optional defences guard them.
- **Fliers** are the same raiders and creatures space has at that sector, less the ones that make no sense there (`surfaceMix`; no creatures in a city, the Bloom's own over its planets). `directSurface` sends a group every 6 to 10 seconds, sooner while a radar stands, until the targets are down. At most eight enemies fly at once (a few more in a squadron, border or Bloom sector). Nothing in the air belongs to the planet.
- Each biome has one landmark and most have one hazard. A third of the surfaces from sector 5 have a convoy; oceans never do.
- A gas giant can be seen from space but not landed on (until step 14).

## 1. Mini-bosses

### Rules they all share

- **Never needed.** *(Owner)* It is not an objective. The sector clears, the gate opens and the climb to orbit works whether it stands or not.
- **There from the start**, 600 to 1200 from where you arrive, big enough to be seen through the haze (which ends at 1600). *(Offered to the owner, who did not object.)* One line in the comms after you arrive, plain: "Siege walker on the ground here. Not our target. There's pay in it if you want it." No mark on the screen's edge, no new button, no bar until you hit it. *(Proposal)*
- **It leaves you alone until you choose.** *(Proposal)* It works at its own war, shelling something beyond the horizon. It turns on you when you hit it, or come within 250 of its middle. Fly 900 away for 10 seconds and it goes back to its work, its damage kept. A pilot who clears the targets and leaves never exchanges a shot with it. The whole of its path is at least 450 from every required target, so clearing those never wakes it. It goes on living after the gate opens; you may still turn back for it.
- **It has a machine's order: break the outside, then hit the core.** *(Proposal)* A walker has four to six knees, any three gone and the core opens; the fortress has four fans, any two gone. Until then nothing harms the core, and the target bracket goes to the lamp-lit part you are nearest to aiming at. Aim at the core itself and the bracket is the dashed one, with the word `SEALED`. That is a new rule for the picker: today it closes a target only for a shield, a door, a jam or a dome, and says `SEALED` only for a boss between phases. The warship is the exception: its core opens by itself, on a rhythm.
- **It is hard, and has no safe spot.** *(Owner: it looked too easy, and hard for it to hit you. Everything in answer to that, here and in "How hard", is a proposal.)* Every one of them has an attack for far off, one for close in, one for underneath and one for straight above, and they overlap. Each part you break makes it quicker: it attacks a fifth faster for each, up to three (the warship a quarter faster for each of its two gun houses). Warnings never shorten. Everything still shows itself first and has an answer. Its damage grows with the sector as a main boss's does (`difficulty` and `bossGrowth`).
- **While it fights you, no new groups of fliers come.** *(Proposal)* Those already up stay. An airfield sends nothing either, not even a scramble, and its count stands still. The fight is hard enough alone, and it was measured alone. When it goes back to its work, or dies, the groups come again.
- **Length:** one to two minutes. *(Proposal; it was "a minute" before the owner asked for a harder fight.)* The outer parts have 160 hull each and the core 720, so 1200 to get through, against a carrier's 1530. Hulls grow by sector as every enemy's do.
- **Your wingmen leave it alone.** *(Proposal)* They already leave anything marked as a ground target. All three mini-bosses and their parts carry that mark, the fortress too though it hangs in the air. So the choice stays yours, and so does the pay. The mark also makes your flares pass it by, draws it as a ground square on the radar and lets a radar dish steady its guns, as for any ground gun; all three are wanted.
- **Its colours are its side's**: the Hegemony's iron and red, the Compact's pale stone and blue, a rogue's soot and hazard yellow. Its parts come from the kit the redrawn ships use. *(Ruling)*

**How often** *(Proposal)*: from sector 5, half of the surfaces that have no convoy, so about one in three, and one in two on oceans. Never with a convoy: one side choice a planet is enough. It is drawn after everything else, so nothing else about a planet changes.

**Pay** *(Proposal)*: half of `objectivePay`, the middle of what bosses pay in that sector. The first three parts pay 40% between them (on the warship its two gun houses, 20% each), the core the rest. Parts still standing when the core goes are paid with it, so the sum is always the table's. The combo does not multiply it, as with bosses.

| Sector | Main boss, middle | The planet's targets and their bonus | Clearing the sector | A mini-boss |
|---|---|---|---|---|
| 5 | 450 | 343 | 250 | **225** |
| 8 | 800 | 491 | 400 | **400** |
| 12 | 1267 | 651 | 600 | **634** |

A run of 15 sectors meets about four planets, so one or two mini-bosses. One at sector 8 is worth about half an upgrade. The core also drops one hull patch, so taking the fight does not leave you ruined for a boss in orbit.

**A main boss later in the same sector** is untouched: same boss, same hull, no weaker for the mini-boss's fall. *(Proposal)*

**If you fly for the Bloom** *(Proposal)*: on planets the Bloom does not hold you meet them like anybody else. On your own ground there are none: the landing force is that fight, and it has been measured as it is. A Bloom-held planet has none either; the beast below is meant for those.

### How hard

*(Proposal, from a throwaway scripted fight.)* The script is not in the repository. It put each mini-boss's attacks, as written below, against the game's own player: real flight in air, guns, bolts, missiles, shield and damage, flown by the hands the tests use, with a dodge added for each warning the pilot notices. "Average" notices six warnings in ten and answers half a second late; "good" nine in ten and 0.3 seconds. Kits are the starting ship with a pulse gun, seekers and shield at level 3 (4 from sector 12) for average, 5 for good. 24 to 32 fights each.

**The walker as first written was as easy as it looked.** Nobody ever lost to it, not even the pilot who never dodged, whose shield and hull together fell, in the middle fight, no lower than 71 to 75%. From 300 out, most of the sky round it was perfectly safe.

Now, at sectors 5, 8 and 12:

| | Never dodges: dies | Average: wins | Average, when it wins: lowest shield and hull | Good: wins | Average fight |
|---|---|---|---|---|---|
| Siege gun | 88, 91, 81% | 69, 72, 84% | 36, 32, 30% | 97, 100, 100% | 55 to 70 s |
| Keep | 100, 100, 100% | 84, 69, 81% | 42, 39, 46% | 100, 100, 100% | 60 to 85 s |
| Gantry | 100, 100, 100% | 83, 83, 92% | 49, 41, 52% | 92, 83, 92% | 75 to 105 s |
| Diving warship | 100, 100, 100% | 81, 72, 91% | 45, 34, 47% | 100, 100, 100% | 100 s |
| Sky fortress | 86, 96, 68% | 86, 71, 82% | 48, 53, 47% | 100, 100, 100% | 100 to 120 s |

- "Lowest" is the worst moment, the middle of the fights won. All but two of the fifteen are under half (the gantry at 12 and the fortress at 8 sit just over). The shield comes back between passes, so a pilot takes one and a half to two and a half times what they can hold, over the whole fight.
- With 24 to 32 fights, a figure can be 10 to 15 points out either way. Sector 8 is hard for its kit in most of them. The fortress lets the most undodging pilots through at sector 12 (32%): they stand off and shoot it down fast. That is the first thing to stiffen.
- At sector 18 an average pilot still wins about 65 to 80% of them (16 to 28 fights each).
- **No safe spot:** a second script held a ship circling at 20 places round each (30 to 800 out, 40 to 350 up), never dodging, at sector 5. Nearly everywhere it lost more than its whole shield and hull each minute. The quietest places cost half of them a minute at the siege gun (150 out and 200 up) and 70% or more at the other four.
- **What it left out:** other fliers, hills to hide behind, wingmen, and the solidity of the machine itself. It steers by numbers, not by eye. The good pilot's few deaths to the gantry were mostly crashes into the ground.
- Step 2 does this again with the real thing, and a person flies it before the numbers are called right.

### The three walkers (rocky, desert, ice, and the forest once there is one)

`walker-shapes.jpg` (each firing its own attack), `walker-fight.jpg`, `walker-grounds.jpg`.

**What they share:** legs, feet, knees, the walk, the core rule, the turrets, the last three attacks in the table below, and the code for all of it. So the second and third shape cost a body and one or two attacks each, not a mini-boss each. All stand about 130 high, some twenty times your ship.

- **The siege gun.** One gun as long as the whole machine, slung low in an open yoke, six tall legs arching over it. **It kills from far off**: one great shell after another, wherever you are, and when you come close the same barrel fires a cone of small rounds. Its weakness is that it has a front and turns slowly (20 degrees a second): stay on its flank.
- **The keep.** A tower on five thick legs, guns round its foot, missiles from its crown. **It has no front and no quiet side**: two turrets and the flak are always on you, wherever you go, and missiles come round after you. Its weakness is that no single hit is great: keep moving, and use its missiles' slow turn.
- **The gantry.** A long bridge between two pairs of legs, a beam gun on a rail under it. **It sweeps**: a line shows, then the beam cuts sideways across your path, and you must climb or dive, not turn. You can fly under it, between its legs, where your shots reach its beam gun's side; but its whole belly then lights from one end to the other and drops a curtain of fire. Its weakness is that all its warnings are long: a pilot who reads them takes little.

None is meant to be a film's walker: no animal with a head, no box on two legs, no pod on three. Readers who were not told what they were looking at checked the shapes: the siege gun reminds them a little of a film's spider droid (3 of 5), the keep of nothing much (1), the gantry faintly of the known family (2). Another reader, shown them fighting, said a film's walkers in general for the siege gun (2 to 3 of 5) and the gantry (3), and 4 for one picture: a pale gantry standing on snow. **So the gantry never comes on ice.**

The rest is the pause after an attack before its next warning; it shortens as parts break. Damage is before the sector's share. "24 wide" is measured from the middle, here and below.

| Whose | Attack | Rest, then warning | What it does | What you do |
|---|---|---|---|---|
| Siege gun | **The great shell**, from 150 out to 1000 | 4.4 s, then 2.6 s: the feet plant, lamps run along the barrel, a thin red line follows you and stops for the last 0.7 s | One shell at 600 where you will be; it bursts 24 wide for 32 | Turn off the line once it has stopped. From the second broken knee **a second shell follows 0.9 s later**, freshly aimed, its own red line showing for all of that time: do not turn straight back |
| Siege gun | **The cone**, within 260 | 4 s, 1.1 s: the muzzle's shutters open, lit orange | 16 rounds of 9 spread over 9 degrees each way | Get across its front, or behind it |
| Siege gun | Two of its four turrets, within 500 | 3 s, 0.5 s of lamps | Bursts of four bolts, 6 each | Keep turning |
| Keep | Two of its five turrets, within 650, whatever side you are on | 2.6 s, 0.5 s | Bursts of five, 6 each | Keep turning |
| Keep | **Missiles**, to 900 | 9 s, 1.5 s: the crown's plates part, lit | Three, one more for each broken knee, at most five; 15 each | Turn hard inside them, flares, shoot them |
| Keep | Flak, to 950 | 3.6 s, 0.9 s: a mark of small sparks where it will burst | Ahead of you, 26 wide, 13 | Change your turn |
| Gantry | **The sweep**, to 900 | 4.6 s, 1.6 s: a thin line stands where the sweep begins, its lamps run to the side it will go | The beam crosses your path in 1.2 s, 42 | Climb or dive. After the first broken knee a second sweep follows at once; its line shows for 1.5 s, while the first is still crossing |
| Gantry | **The curtain**, when you are under it | 5 s, 1.4 s: lamps run along the whole belly | Fire from all of it to the ground for 0.8 s, 34 | Get out from under, to either side |
| Gantry | Its two end turrets, within 550 | 2.2 s, 0.5 s | Bursts of eight, 6 each | Keep turning |
| Gantry | Rockets, within 500 | 3.6 s, 1 s: the rack's doors lift | Ten at 260, unguided, 14 each | Go across their path |
| All | **The stamp**, when you are within 120 and low | 6 s, 1.3 s: a foot lifts high | A ring of dust and stone runs out to 150, below 95 high, 24 | Climb |
| All | Two missiles, at whoever is over it: higher above its back than out to its side | 7 s, 1.2 s: two hatches on its back open | 10 each | Come down off it |
| All | **The core vents**, once it is on its knees and you are within 240 | 7 s, 1.3 s: the core goes from red to white | Fire 85 wide, 26 | Pull off, come back |
| All | Its fall | It leans and groans for 1.5 s | Do not be under it | |

**Its knees stand higher than its guns**, each with a lit lamp, so you can hit them from the air. **On its knees it is not done**: the siege gun fires flat along the ground, the gantry sweeps low, the keep's turrets are all still there. The house over the core falls open, and the core stands bare.

**How they move.** *(Proposal)* When the planet loads, a path 500 to 900 long is found over ground gentle enough for the shape drawn (the keep 25 degrees, the siege gun 20, the gantry 15), clear of water, sites, roads, landmarks and buildings. If the drawn shape has none, the next is tried, the keep last; with no path at all, that planet has no walker. On ice only the siege gun and the keep are drawn. It walks this beat to and fro at 9 a second, stately. Woken, it stops and turns on the spot, stepping its feet round. Each foot is placed on the real ground and stays there until its next step (on ice, never into a crack); the body rides level between them. So it cannot walk through a hill. Legs, body and gun are solid: you can fly between the legs, and you can crash into them. Enemy pilots steer round it as round a landmark.

**Which one.** *(Proposal)* The Hegemony's is the siege gun in half its meetings, the Compact's the gantry, a rogue's the keep; the other two a quarter each. On ice the gantry's share goes to the other two evenly. So a side has its own habit, and all three are met in a few runs.

**Left alone**, it walks its beat and fires over the horizon every 20 seconds or so.

### The diving warship (ocean)

`diving-warship.jpg`. About 235 long, low, with a tower and two twin gun houses. Between them, under two long lids, are its vents: it cannot fire for long without cooling. Those are its core. A round is 22 seconds, and no part of it is quiet.

- **Under water** (8 s, the last 2.5 of them coming up) nothing you fire reaches it. You see its dark hull through the water, and its masts draw a white wake. Its bracket is dashed, with one new word: `UNDER WATER`. It fights from there: **three missiles** break the surface (one more for each gun house you have shot out; rest 5 s, white rings on the water for 1.2 s first; 9 each; they burn out after 7 s, about 650), and **water spouts** where you are heading (rest 2.4 s; the sea boils white there for 1.4 s; a column 26 wide and 150 high, 22). Turn off, or fly above 150, where only the missiles reach.
- **It comes up** in a patch of white water that boils for those 2.5 seconds, in the place where it will rise.
- **Then everything fires** (5 s, and on while the lids are open): each gun house swings round, lamps lit for 1.2 seconds, and sends four shells that burst 14 wide for 11 each (rest 2.6 s, to 1000), and the two nearest of its four small guns fire bursts of five bolts of 6 within 480 (rest 2.6 s, lamps 0.5 s). Whoever is over it, higher than out to the side, gets the missiles.
- **Then the lids open** (9 s) and the vents glow: hit them. As they close, **steam blasts out** 95 wide for 30: the lids shake and whistle for 1.6 s before. Then it dives.
- Shooting out the gun houses (160 each) takes its big guns away, but makes the rest a quarter faster for each. The fight takes about 100 seconds, four or five rounds.
- It sails a closed loop found at load, over water deep enough to hide it and 100 or more from any island. The nearest point of the loop is 600 to 1200 from where you arrive. No such loop, no warship.
- **Left alone**, it comes up, shells the horizon, and dives again. It counts as woken only by a hit, or by you within 250 while it is up.
- In the comms: "Warship out there, one of the diving kind. Leave it or sink it, it pays."

### The sky fortress (city, lava, and the gas giant)

`sky-fortress.jpg`, the first idea; its look since is "Built: the sky fortress's look" below. *(Owner, 27 December, of three looks: "I pick A".)* About 290 long and 270 wide: a deep iron wing on **four great turning fans** (it was six lift engines), a launching deck in the jaws of its bow. It hangs above the tallest towers.

- **It launches fighters** once you have woken it. *(Owner, 27 December: "can you make it so it drops 2-6 varied ships each time. Dropping up to 8 times?")* See "Built: what the sky fortress launches". It was two at a time, twelve seconds apart, eight in all. With the targets down it may still launch, but only while you fight it.
- **Guns all round**: the nearest three of its six turrets, within 520, bursts of six bolts of 6 (rest 3 s, lamps 0.5 s).
- **Flak ahead of you**, to 950, 26 wide for 13 (rest 3.2 s, sparks 0.9 s where it will burst).
- **Rockets at whoever is above it**, within 700: eight, unguided, 11 each (rest 4.5 s, the rack's doors lift for 1.1 s). Go across their path. Whoever is over it, higher above its back than out to its side, also gets the walkers' pair of missiles.
- **A beam straight down**, when you are below and within 260 of its middle: a violet line follows you for 1.2 s, stands for 0.4 s, then the beam burns there for 1.2 s and creeps after you, 16 wide, 34 damage, the beam tower's (rest 4.2 s). Keep flying straight out of it; never turn back into it.
- **Two fans gone** (it was three engines of six), it lists, sinks 90 and stops launching; its guns, flak and beam go on, quicker. Its loop is chosen so that even then it clears everything below by 40. Where no loop keeps 450 from every target, as in a crowded city, there is no fortress. The plates under its keel fall open and the core hangs bare below, so you hit it from underneath, between beams.
- **Its fans have 240 hull each** *(Proposal)*, not the 160 of the other outer parts: two of them are the 480 that three engines were, and with the core's 720 still 1200 to get through, so the fight is as long as it was measured. Its first two fans pay 20% each, as the warship's gun houses do, and each makes it three tenths quicker, so that with its core bare it is as quick as it was with three engines gone. To be flown when the fight is built.
- It drifts on a slow loop at 6 a second, above everything solid. When it dies it breaks up in the air; the pieces burn out before the ground, as space wreckage does.
- **Left alone**, it drifts, and launches nothing.
- In the comms: "Sky fortress up there. Not our job today. Good pay if you want it."

### Later: the great beast

Alien worlds should have an animal rather than a machine: something as large as the walker, grazing across the living ground, harmless until hurt, that a Bloom pilot could call kin. It needs its own body, its own way of moving and probably its own reward, and "nothing alive in a city" and the Bloom's own side both bear on it. So it is its own design, after these three.

## 2. Ships found only over planets

`planet-ships.jpg`, `airfield.jpg`. They **replace** part of what comes today, never add to it. *(Ruling: no difficulty band moves.)* "Skimmer" is already the Bloom's fighter and "gunboat" and "Gunship" are taken, hence the names.

| | The grazer | The warden | The airfield |
|---|---|---|---|
| Job | A fast pair that hugs the ground and uses the hills | Guards one site: waits low beside it, behind a ridge where there is one, and rises as you come within 500 | Sends up fighters until it is destroyed, or has none left |
| Takes the place of | Half the strafers on a surface | The gunboats on a surface from sector 5 (a turn that draws a gunboat passes empty) | One generator among the required targets |
| How many | Always a pair, and a pair counts as two groups: the next group waits twice as long. So never more ships than today | One, on six planets in ten; that is how many gunboats a surface sees today, about | One, on half the planets where one fits |
| From sector | 3 | 5 | 4 |
| Hull and shield | 40 and 20, a strafer's | 120 and 40, against a gunboat's 140 and 60, because of its plough | 320, a generator without its shield |
| Speed | 95, never higher than 60 up | 50, never more than 260 from its site. Forty wide, three times your ship | |
| Pays | 150, a strafer's | 300, a gunboat's | 300, a generator's |
| Attack | Pops up, nose lamps lit for 0.6 seconds, one strafer's burst, drops again; 3 to 5 seconds between | A gunboat's bursts and damage, lamps half a second before each | None of its own. Hit it, or come within 400, and it scrambles: two groups at once |
| Answer | Hit it from above; its dust wake gives it away | Its plough stops shots from the 90 degrees ahead: go over or round, at its lift engines | Destroy it early and fewer fighters come; or leave it and fight them all |
| Where | Everywhere but cities, over woods 24 up | Every biome | Rocky, desert, ice; on the gas giant a floating one |

- **The airfield has a reserve.** *(Owner: 10 to 20 at most. The rest is a proposal.)* Ten fighters at sector 4, one more each sector, twenty from sector 14. Darts, strafers and grazers all come from its strip, one off the count for each ship. When the count is spent, no more come from it or from anywhere: only the heavier raiders and the creatures still arrive from the haze.
- **Destroy it early and the rest are lost with it.** That is the choice: hit it first, through its scramble, and the sky stays half empty; or leave it and fight them all.
- **It has anti-air guns.** *(Owner, 27 December, on the film of it: "The airfield look good. Make it have some anti air defenses.")* Two at sector 4, up to four later; what was built is under "Built: step 7".
- **How you see what is left:** a rail of lamps over the shed mouths, one lamp a fighter, each going dark as its fighter leaves (`airfield.jpg`: 5 of 12). In the comms, once each: "Field's half empty.", "That's the last of them. Field's dry.", and if you destroy it with some left, "Strip's gone. Six still on it." No new gauge.
- **When it is dry it is still a target**: it still has to be destroyed, for the same pay. *(Proposal)*
- **What it does to the number of ships.** Groups are drawn as today, at today's pace; a turn that draws a fighter with none left passes empty. So a surface can never see more ships than today, whatever you do. By arithmetic (a group every 8 s, half of them darts and strafers, 1.6 ships a group, as in belt space; nothing held back by the limit in the air), on a surface that takes two and a half minutes:

| Ships that come in 2.5 minutes | Sector 5 | 8 | 12 | 14 on |
|---|---|---|---|---|
| Today | 30 | 30 | 30 | 30 |
| An airfield, left alone | 20 | 23 | 27 | 29 |
| An airfield, destroyed after 30 s, its scramble met | 16 | 16 | 16 | 16 |

- Its reserve lasts about 80 seconds at sector 5 and two and a half minutes at sector 14. A scramble comes once. It only brings two groups forward: the next two turns pass empty, and it never goes past the limit in the air. In fields where fewer of the ships are fighters (a nebula, four in ten) the reserve lasts longer and saves you less.
- Where no flat place fits its strip (170 by 60), the target stays a generator.
- Grazers and wardens count toward the most that may fly. Your wingmen hunt both.
- A grazer turns hard round the nearest rise when you get behind it. *(As built: see "Built: steps 4 and 5". The design had it keep the hill between you, which the ground does not allow.)* It flies by looking a few seconds ahead along the ground, and must never hit a hill. That is the part to prove first.
- The airfield's and the fortress's fighters are the game's darts and strafers in whatever look they have by then. The plain wedge in the pictures stands in for them.
- If the pieces rule of the enemy looks design is agreed, the warden joins it: a lift engine shot off halves how fast it turns, as a lost engine does there.
- The swap happens where a surface's fliers are planned, not in `surfaceMix`, which a Bloom pilot's own ground and its difficulty bands also read.
- A Bloom-held planet keeps its own fliers, and a Bloom pilot's own ground the landing force's: no grazers, wardens or airfields on either.

## 3. New worlds

### The gas giant

`new-worlds.jpg`, the first two pictures. Cream and umber, one pale sun, one moon; no other colour.

- **What stands for the ground:** three or four floating works, 500 to 900 apart, each a deck slung under gas cells with a pipe down into the cloud. They carry the same 4 to 6 targets and their guards. They are solid.
- **What the floor is:** the sea of cloud, measured from one fixed level whatever its billows show. The first 60 below it is free and hides you: guns and missiles lose you, you see about 120 ahead, and your shield does not come back while you are in it, so hiding gains nothing for long. Deeper, the alarm sounds and the comms say "Too deep. Climb."; two seconds later the pressure takes 4 hull a second, and 12 below 160. At 220 the ship is turned up by itself. Nothing of theirs goes in. *(Proposal, question 4.)* The billows are drawn, never solid.
- **What the rest of the game takes for ground** is that level, flat: enemies steer above it, things spawn over it, wrecks and missiles end in it. Your ship and your shots pass through it, which is a new case for the ground check. You arrive 250 above it, and leave as from any planet: up past the ceiling to a boss, or through the gate. No points for low flight here.
- **Its hazard:** lightning. The cloud glows from inside at one spot for 1.8 seconds, then a bolt stands there, 45 wide, for 25 damage to anything in it, enemies too. Fly out of the glow. Never at the works, whose masts take it.
- No walkers, grazers, convoys, hives or creatures. The sky fortress suits it best.
- **How it arrives:** a planet's type is drawn as now. Then, if it is one of the five wild kinds (never a city, never an alien world, so never a Bloom pilot's own ground), one more draw turns one in eight into a gas giant from sector 5, and one in eight into a forest from sector 3, in space and below alike. That draw comes after all the others, so the other planets of a run stay as they are. It replaces the note in the descent design that a gas giant cannot be landed on.

### The forest

`new-worlds.jpg`, the third picture. Rocky terrain with lower peaks and green valley floors, thick with firs; sites and guns stand in clearings.

**How it stays cheap:** all the trees are one draw of one 42-triangle fir, about 6500 of them, within 1150 of the middle. No trunk, no shadow of their own, no collision: you brush through the crowns and needles fly. It measured no slower than the same ground bare: the trees hide ground that costs more to draw. Its hazard is low mist in the valleys at first; a burning wood is tempting and left out, for smoke is the dear part.

Its sites, guards, convoys and creatures are rocky's. Trees stand clear of sites, roads and landmarks. Shots and sight pass through crowns, so a gun never hides unfairly. The walker can walk here, over the trees. Beyond 1150 the wood would stop in the haze, while sites may stand out to 1450. So the wood thins outward from 1000 to 1600, with the same number of trees; that was not drawn or measured. How it is met is written under the gas giant.

## 4. More on today's seven planets

`clouds-sea-sand.jpg`, `clouds-rock-lava.jpg`, `landmarks.jpg`.

**Clouds.** Today's 120 round blobs go. In their place: 14 to 46 lit clouds with flat bases and torn tops, and thin high cloud across the whole sky, worked out once when the planet loads. Heaps over the sea, long banks over rock and ice, thin streaks over sand, low red-lit smoke over lava, dark cover over a city. An alien world gets thin veils in its own colours (not drawn yet). On Low, half the clouds.

**Landmarks: two more each**, so each planet draws one of three. Today's are built of bars, orbs and wrecks, each with a solid shape to match. The new ones are drawn with the ship kit and need solids of their own, laid along them by hand. The dead walker is dark, unlit and half under the sand, and never stands on a planet with a live one.

| Planet | Today | New |
|---|---|---|
| Rocky | The wreck | A listening dish cut into a hillside; a giant digging wheel, stopped |
| Ice | The rib cage | A ship frozen in to its deck; a drill tower on stilts |
| Desert | The obelisks | **The fallen ring** (drawn); **the dead walker**, a rogue's, half buried (drawn) |
| Lava | The rig | Foundry towers with a chain bridge; a dam holding back the lava |
| Ocean | The platform | **The broken warship** (drawn); **the needles**, rock stacks with a mast on top (drawn) |
| City | The arcology | A great open bowl with lit tiers; a split tower |
| Alien | The swallowed wreck | An empty shell as big as a hill; a stalk hung with bells |

**Signs of war**, on every planet with a target, always beyond the edge of the ground you can fly over, so nothing there is ever mistaken for a target: two or three smoke columns, flashes under the haze, now and then a line of tracer going up. Nothing else in a city, where the lights are busy enough.

## 5. Frame cost

Measured on an M2 Pro at 1728 by 1000 and double density, High quality, by drawing each view with and without the thing, four times over. **Other builds were running, so the whole-frame figures are too high (10 to 15 ms) and are not a check of the 12 ms limit; only the differences are worth reading, and those to a few tenths.** `npm run gpuframe` and `npm run heat` on the real game are each step's own check.

| | Milliseconds more a frame | Triangles | Draws |
|---|---|---|---|
| Siege gun, standing | up to 0.2 | 25,800 | 28 |
| Keep, standing | not told apart | 24,300 | 28 |
| Gantry, standing | not told apart | 18,100 | 20 |
| Siege gun on its knees, with smoke | 0.3 to 0.5 | | |
| Diving warship | none seen | 4,800 | 9 |
| Sky fortress | 0.2 to 0.3 | 18,600 | 22 |
| A pair of grazers | 0 to 0.4 | 6,500 | 4 |
| Warden, redrawn | none seen | 8,900 | 2 |
| Airfield, with its lamps | none seen | 10,800 | 14 |
| A landmark (the ring) | 0.1 to 0.4 | | |
| New clouds in place of today's | 0 to 0.3 | | |
| Signs of war | up to 0.2 | | |
| Gas giant, against the ocean | 3 fewer | | |
| Forest, against the same ground bare | 0.3 fewer | 272,000 | 1 |

One reading in about ten stood a millisecond or more off the others, either way (the clouds over the ocean once read 1.0 more, the warden once 1.5, the forest once 2.2 fewer); I put those down to the other builds, and step 8 must settle the clouds on a quiet machine.

The first high clouds were worked out for every pixel of every frame and cost up to 1.0 ms. Drawn once onto a picture and only looked up after, they cost 0 to 0.3. The game must do it that way.

The three walkers, the warden and the airfield were measured again after they were redrawn, once each and beside other work; those readings wander by a millisecond, so "not told apart" means only that. A walker's triangles include the shade it casts. The shots and bursts in the pictures were drawn for them, and were not timed.

Not measured: Low quality, heat, loading time, and the simulation's own cost of a walker's feet (six ground lookups a step).

## 6. Difficulty

- The difficulty bands, the limits the owner set on how hard each sector may be, cover space sectors and a Bloom pilot's own ground. **No band covers an ordinary surface**, so nothing in the tests would notice a planet growing harder. That is a gap today, and this work would lean on it. So step 4 first writes a small tool that flies whole surfaces with scripted hands (average and good; seven planets; sectors 5, 8 and 12) and records time, damage taken and deaths. The planet ships must keep each median within 10% of what it reads before them. A surface with an airfield may read easier than that, since fewer ships come, but never harder.
- A Bloom pilot's own ground does not change, so its bands must not move at all.
- **The bands hold.** Nothing here touches what a band covers. The airfield can only take ships away, the grazer and the warden stand in for ships that come today, never more of them, and Bloom ground has none of the three.
- The model needs no change for mini-bosses: they are optional, and no band counts them, however hard they are. Their pay is the one effect: at most half an upgrade each, one or two a run. Step 2 runs the bands with that money added for a pilot who takes every one, and the share comes down if a band moves.

## 7. Tests

- Over many seeds: how often mini-bosses come; never with a convoy, never on a Bloom pilot's own ground or a Bloom-held planet; no earlier draw of any run changes.
- The sector clears and the gate opens with the mini-boss untouched. It never fires on a pilot who neither hits it nor comes close. Clearing every target never wakes it.
- For each of the three shapes: the feet are on the ground within 0.5 at every step over 200 planets; its yoke and gun never touch terrain, building or landmark. The warship never touches the bottom or an island. The fortress never touches a tower.
- Every attack that harms has its warning, at its full length, before it, and it does not shorten as parts break: only the rests do.
- **No safe spot:** a ship held circling at each of 20 places round each mini-boss, standing and on its knees, loses shield and hull at all of them, out to 800.
- Each side's walker comes in half of its meetings; a shape never stands on ground steeper than its limit, nor a gantry on ice.
- Core sealed until the third part, then open; pay is exactly the table's however many parts are left, no combo; one hull patch. Wingmen never fire on it.
- `surfaceMix` is unchanged; grazers, wardens and an airfield's groups come as often as section 2 says; no creature comes to a city.
- A grazer never touches the ground over 200 planets.
- The airfield: its count by sector, never under 10 or over 20; one off for each ship that leaves; nothing leaves when it is spent or destroyed, and no dart, strafer or grazer comes from the haze instead; the lamps lit are the count; dry, it still counts as a target. The fortress never launches more than eight.
- Gas giant: a 2-second dip costs nothing; each depth hurts as written; the ship is turned back at 220; no bolt strikes a work.
- The fights of "How hard" again, with the real mini-bosses and scripted hands at sectors 5, 8 and 12: never dodging dies in at least three fights in four at sectors 5 and 8, and two in three at 12; average wins in at least six in ten, and its lowest shield and hull in the middle fight is about half or less (under 55%); good wins in at least eight in ten.

## 8. Build plan

Each step is a small PR worth having alone. In the order the owner was told: walker, planet ships, detail, new planets. Those marked **W** edit `world.js`, so no two of them are built at once. Each mini-boss lives in a file of its own; `world.js` only creates, steps and pays it.

1. **W. The walkers walk**: when one comes, its path, its feet, its solids, drawn as the siege gun. It fights nobody yet: a sight on the horizon.
2. **W. The siege gun fights**: attacks, parts, core, pay, comms line, sounds, its page in the field guide, and the scripted fights kept as a test.
3. **The keep and the gantry**: two bodies and their own attacks, on the same legs and rules; which side brings which.
4. **The surface tool** (section 6), and today's figures.
5. **W. The grazer**, sim and look.
6. **W. The warden**, sim and look.
7. **W. The airfield**, sim and look.
8. **New clouds.** Can be built at any time, beside anything.
9. **Signs of war.** The same.
10. **Landmarks**, two or three planets a PR.
11. **W. The diving warship.**
12. **W. The sky fortress.**
13. **The gas giant's look**, as a debug planet.
14. **W. The gas giant's rules**: works, cloud floor, lightning, and its place in a run.
15. **The forest**: terrain, trees, its place in a run. Probably a few lines of `world.js`.

Version: a minor bump when the first step ships.

## Not settled by this

Anything a person has flown; every damage and hull number above, until step 2's, 3's and steps 5 to 7's hands have flown them; whether a fight that is right for scripted hands feels right to a person; how the walkers sound; how it reads on a 2K monitor.

## Built: the three walkers' models (no fight yet)

`src/gen/walkerplan.js` is each walker as data (parts, solids, guns, targets), `src/gen/walkergait.js` how it walks, kneels,
falls, aims and where its mouths are, given the ground's height; neither draws anything, so the sim can drive them.
`src/gen/walkers/` draws them, `src/render/walker.js` stands a body and its legs as a gait has them (one draw each: 7, 6, 5).
Not in the game: nothing calls them yet but the studio and `npm run film -- walkers`.

- Feet stay where they were put; a foot steps to where the body will be half a stance later. Legs end in a strut that lengthens by
  up to 6, which takes up rough ground. On the steepest uphill a knee bends a little past what was checked (2.75 against 2.5
  radians; the keep 2.3), and thigh and shin then touch.
- Three knees gone: it groans and sinks for 1.5 s, the doors over the core can open; killed, it falls in 1.3 s and burns.
- Lamps say what to shoot: amber at each standing knee, dark once it is gone; the core amber from its foot up as its `heat` goes to 1, and white, band by band, as it is about to vent (its `spent`).
- Turrets turn only so far from their rest (`arc`); the gantry's beam gun hangs under its bridge and so lifts less to the sides (`liftOf`).

## Built: step 1, the siege gun walks

`src/gen/walkerpath.js` says which planets have one and finds its beat; `src/sim/walkerfight.js` stands and steps it (its parts, its
solids); `src/render/walkerview.js` draws it. The world makes it, steps it and keeps the props, the gate and what arrives clear of it.
Tab+` (above Tab) brings one to the ground you are on, each press the next shape; `npm run shot -- walker`.

- **When and where:** as section 1 has it. Its lot and its beat are drawn from streams of their own, once all else but the props stands. Only
  the siege gun is in the lot until the keep and the gantry fight (`DRAWN`).
- **Its beat** winds: places 30 apart, each turned a little from the last where straight on is too steep. Of the grounds with no convoy
  that the lot gives one, desert and ice nearly always have a beat; **rocky ground has one for the siege gun in about one planet in
  six** (with the keep to fall back on, which walks 25 degrees, about half).
- Props too big to step on keep off its beat; the small stones stay.
- **Its knees** now stay within what the drawing was checked to (2.5 radians) on desert and ice, and within 2.65 on the steepest rock, for
  under one step in five hundred: a leg in the air goes round its hip, not under it, the body rides up to 30 higher where the ground
  rises under a hip, and a foot over a drop is put down nearer in, so no ankle strut runs out past its 6.
- Its barrel is lifted over the ground it would sweep into, and over what it is turning to.
- Its solids are moved each step in place (`refitHull` in `boss.js`): 14 for the body, 12 leg bones, the barrel.
- **Garbage:** the gait makes about 35 bytes a step (it was 2,700) and the drawing about 600 a frame (4,000).

## Built: step 2, the siege gun fights

`src/sim/walkerfight.js` is its fight (its work, what wakes it, its knees and core, its pay, its fall), `src/sim/walkerattacks.js` its six
attacks, `src/render/walkerview.js` their look, `src/audio/walker.js` its sounds. Tab+` (above Tab), then shoot it; `npm run shot -- walkerfight`,
`npm run film -- siegefight`. The keep fights since step 3; the gantry fights since step 4.

- **What wakes it:** any hit of yours (a knee, the shut core, its hull), or coming within 250 of its middle. Your wing's fire does
  nothing to it until then. With you 900 off for ten seconds, and none of your
  shots hitting it, it goes back to its work, hurt as it is.
- **Knees and core:** a knee is 160 and the core 720, both grown with the sector as every hull is. Any three knees, in any order, open the
  core; the fourth and on are neither needed nor paid for. It pays half of what the planet's middle boss would: two fifths with the first
  three knees, the rest with the core. One hull patch lies where it fell.
- **While it fights you no new group of fliers comes.**

**Departures from section 1:**

- **The great shell** hits for 44 and bursts 30 wide (32 and 24 there): the real shell flies through real air, and at the spec's size a
  ship that never turned was missed too often.
- **It reaches 1500, not 1000,** and does not forget you while you hit it from there: your rail reaches 1400, and from past 1000 it could be shot down for nothing.
- **It fires its great gun only at what it can bring it to,** in height as well as round. Above that its missiles begin (the spec had
  them only for a ship higher over its back than out to its side, within 450), and reach as far as its gun does: past 450, where its
  turrets hardly reach, three pairs at once, fast enough to get there, and begun a little lower, where the shell passes under. Without that a ship could circle 150 out and 200 up for 0.29 of a
  shield and hull a minute, and from 500 off and steeply over it could shoot it down unhurt.
- **On its knees it drags itself round** at 9 degrees a second, so the core cannot be shot from behind for free.
- **Its damage no longer grows as a boss's does.** Its attacks hit for 1.04 times what the table says at sector 5, and 0.02 more for
  each sector after, to 25: 1.1 at 8, 1.18 at 12 (as a boss's they were 1.24, 1.38 and 1.54). Its hull still grows. As a boss's, with both
  growing, it was too soft at 5 and too hard at 12 for the same pilots.
- **No live walker on a planet where a dead one lies,** as the landmarks' note asks: about a third of the deserts that would have one have the
  dead one instead.

**How hard it is.** Scripted pilots (`tests/walkerkit.js`) in the starting ship with a pulse gun and seekers, 96 fights each:

| Sector | Never dodges: dies | Average: wins | Average, when it wins: lowest shield and hull (the middle fight) | Good: wins |
|---|---|---|---|---|
| 5 | 92% | 78% | 44% | 88% |
| 8 | 95% | 75% | 40% | 89% |
| 12 | 92% | 84% | 41% | 91% |
| Limits | at least 75, 75, 67 | 60 to 90 | under 55 | at least 80 |

The limits are looser than the first proposal's own figures (lowest 30 to 36%, good pilots 97 to 100%): the real fight costs the average pilot
a little less and the good one more, much of it in the ground and the walker's own legs, which that script left out.

In other ships and with other guns, an average pilot at sector 8, 48 fights each:

| Ship | Wins | Gun (starting ship) | Wins |
|---|---|---|---|
| Tendership | 85% | Rail | 96% |
| Interceptor, Gunship, Nightjar | 83% | Needle gun | 92% |
| Switchblade | 75% | Beam carbine | 90% |
| Grafter | 73% | Acid sprayer | 88% |
| Shepherd | 67% | Scatter, arc caster, mass driver | 85% |
| Ironclad | 54% | Ricochet | 81% |
| Mattock | 40% | | |

**Heavy ships find it hardest:** the hands fly every ship alike, in and away, and the slow ones cannot get off its line or away from its turrets
in time. A good pilot wins 79% in the Mattock and 88% in the Ironclad and the Shepherd (`tests/walkerships.test.js` flies every ship). No ship and no gun is shut out.

With a wing called the average pilot won 75, 75 and 81% at 5, 8 and 12 (48 fights each). `tests/walkerbalance.test.js` holds the limits, and that
a ship circling it, near, far, high or low (at the edge of its gun's lift too, and to 1200 out), standing or on its knees, loses at least half its shield and hull a
minute. At 300 out and 800 up behind it as it stands it is about 0.3.
Two faults of the hands themselves were mended first: they dived into the ground to leave its missiles, and did not see cliffs
coming. The figures before are not to be compared with these.

**Left alone it changes nothing:** `siteclear` gives the same tours, times and escapes as main on every planet at 5 and 9.

**Costs:** on High at double density 7.0 ms of GPU a frame with it standing and fighting before you, 7.6 on its knees and burning, against 7.0
for the desert without it (the limit is 12); on Low 1.8 and 1.9, against 1.6. A step of its fight makes 3 to 6 KB of small garbage
(`docs/backlog.md`). `simtrace` without a walker: 105 scenarios of 105 the same as main.

## Built: step 3, the Keep fights

`src/sim/walkerkeep.js` is what only the Keep does, `walkergreatgun.js` what only the siege gun does, and `walkerattacks.js` what both do.
The hands and limits are shared too (`tests/walkerkit.js`, `tests/walkerlimits.js`). Tab+` until it is the Keep; `npm run shot -- keepfight`,
`npm run film -- keepfight`. Which one comes is as proposed, the gantry's share went to the other two evenly until step 4.

- **Five guns, two on you wherever you go,** in bursts led round the turn you are in. Each can be shot out (60 of hull, grown as the rest).
- **Its guns are its eyes.** Its flak and its crown's missiles go for nobody that no gun of its bears on. With none left, its flak looks out
  for itself; its crown does not.
- **A gun shot out goes up with its shells** and breaks half of a whole knee off each of the two knees beside it. Two side by side bring down the leg
  between, and leave a side with no gun. The gun pays nothing; the knee pays as any knee does.
- **That side is held for a while, not for good.** The tower does not begin to turn until you have been out of its guns for 5 seconds, then turns 4
  degrees a second (3 on its knees; the table's 7 and 5 were too quick to be worth two guns), the way it began: some 13 seconds before one gun finds
  you again and 30 before two do. If you are still ahead of it after 20 seconds it hurries, to 24 degrees a second at the most. The comms say it once:
  THAT SIDE'S BLIND · IT MUST TURN.
- **Flak** (to 1500): its ring stands 1.2 seconds before the shells leave, where you will be if you fly on as you do. With two knees gone a second ring stands where you
  would be if you flew straight.
- **Its crown** (to 1500): three missiles and one more a knee, five at most. They turn slowly, but never wider than 140, however fast they had to be
  to reach you far off.
- **The wheel of fire,** from the first knee gone: every gun swings round at once, at your height, and rises and dips after you slowly. Get over or
  under it, or be where a gun is gone. It is for one of you from its warning till it stops, and it stops with its last gun.
- **It walks ground of up to 18 degrees,** not the 25 proposed (the siege gun 20).

**Departures from the table in section 1:** the guns hit for 9, not 6; the flak for 30 and warns longer (1.3 s, not 0.9); the missiles for 25, not 15, but turn
slower, and reach 1500, not 900: your rail reaches 1400. The wheel is new. A longer warning with a heavier hit costs the slow ships less than a short one did:
with quick flak and fast bolts the average Mattock won 6% while the starting ship won 71%.

**What was wrong before it was finished,** and the root of it: the guns did a quarter of its harm, and flak and missiles came however many were gone, so shooting guns out
cost half a minute and bought nothing. Now they are what finds you, and each brings its legs nearer to breaking.

**How hard it is,** by the siege gun's own scripted pilots, limits and kits (`tests/walkerkeepbalance.test.js`, `tests/walkerkeepplan.test.js`); average 96 fights a figure, the rest 48:

| Sector | Never dodges: dies | Average: wins | Lowest, when it wins | Seconds | Good: wins | Lowest | Seconds |
|---|---|---|---|---|---|---|---|
| 5 | 85% | 86% | 41% | 63 | 98% | 50% | 65 |
| 8 | 92% | 80% | 35% | 78 | 98% | 47% | 71 |
| 12 | 83% | 84% | 40% | 62 | 96% | 43% | 80 |

**Two guns side by side first, then the knees from that side** (the average pilot came out 24% lower and half a minute later for it before):

| Sector | Average: wins | Lowest | Seconds | Good: wins | Lowest | Seconds |
|---|---|---|---|---|---|---|
| 5 | 97% | 61% | 52 | 100% | 65% | 54 |
| 8 | 90% | 56% | 60 | 98% | 64% | 52 |
| 12 | 98% | 61% | 52 | 100% | 43% | 70 |

Four guns first is no better than two (92% at 8, 65 s). With a wing called the average pilot wins 81, 73 and 81%.

An average pilot at sector 8, straight for the knees, 48 fights each:

| Ship | Wins | Gun (starting ship) | Wins |
|---|---|---|---|
| Nightjar | 92% | Arc caster | 96% |
| Gunship | 88% | Ricochet | 94% |
| Interceptor, Switchblade | 85% | Acid sprayer | 88% |
| Tendership | 81% | Needle gun | 81% |
| Grafter | 77% | Rail | 77% |
| Shepherd | 60% | Scatter, mass driver | 75% |
| Ironclad | 48% (83% guns first) | Beam carbine | 67% |
| Mattock | 38% (69% guns first) | | |

**No safe spot:** of 13 kinds of place round it, 30 to 1,200 out, whole or on its knees, each that a gun of yours has a shot from costs a ship that never dodges at least half its shield
and hull a minute. The place 1,200 out and 80 up that read 0.00 lies behind a hill 71 high: neither can hit the other there, and the test now passes over such places. From far off its missiles had been too fast to turn onto anyone who circled; that
was real, and is mended (`tight`). In the middle of the side made quiet the first ten seconds cost nothing and a minute costs more than half. One who flies exactly as fast round it as it
turns, close in (140 out at 60), stays out of its guns, but not out of its wheel.

**The siege gun is as it was:** the same 24 fights end the same to the last digit on this code and on the code before it, flown by the same hands. The hands learned to hold more than one
warning at once, so its figures over 96 fights moved a little: average 77, 76, 84% (78, 75, 84 before), good 92, 88, 88% (96, 85, 88).

**Left alone it changes nothing** (`siteclear` on rock, ice and desert: the same as main). **Costs:** on High 9.9 ms of GPU a frame with it standing and its flak going off before you, 7.3 on its knees, against 6.4 for the desert
alone and 6.1 and 8.1 for the siege gun (the limit is 12); on Low 2.2 and 1.8 (`gpuframe --scenes keep,keepdown`). A step of its fight makes 1 to 3 KB more
garbage than the siege gun's; while the wheel's bolts fly, up to 100 KB, as any storm of bolts over a planet does (`docs/backlog.md`).

## Built: step 4, the gantry fights

`src/sim/walkergantry.js` is what only the gantry does; `src/render/gantrylines.js` draws its beam and its warnings. Tab+` until it is the gantry; `npm run shot -- gantryfight`,
`npm run film -- gantryfight`. Each side brings its own walker in half its meetings, the other two a quarter each; on ice there is no gantry (pale on snow it looks like a film's walker) and its share goes to the others.

- **The sweep** (to 1500). A red line stands to one side of you at your height and follows you for 0.6 s, then stops for 1.9 s; dashes run from it the way the beam will go, to a faint line where it ends. Then
  the beam crosses in 1.3 s. It is laid for somebody who rises or dips hardly at all: any real climb or dive takes you out, one already begun too. For each knee gone, two at the most, it comes back the other way.
- **The beam gun** hangs from a rail and slides to the end its sweep begins from. Shot out, the beam comes no more, and both knees of the end it stood at lose half of a whole knee. From then on its missiles hit harder (8, not 3.4): they are all it has for whoever is far off.
- **The rockets** (to 420, before it): ten, straight, after 1.5 s with the rack open. They and the sweep take turns, for what takes you out of the one is not what takes you out of the other. Whoever is out from before it when they should leave, or will be by the time they come, is not fired at: none leaves backward through its own bridge. Its beam gun gone, whose sight laid
  them, they spread wider the nearer you are, 8 apart as they come to you: two rows, 4 over you and 4 under, which is within a ship's reach, and close in no volley puts five into you.
- **The curtain** under its belly: a red box down to the ground, then fire in all of it.
- **Two turrets,** one over each end, in bursts led round your turn; each can be shot out, and breaks half of the two knees under it.
- **At its work** its beam goes over the horizon.

**What was wrong before it was finished,** and the root of it: the beam was laid where your dive would take you, so a pilot who dived on in at a knee, or answered it by diving on, was hit by it, and the good pilot fared worse than the average one
(59 to 79% against 63 to 84). And the missiles, which nobody can turn from, did two fifths of the harm: that fell on who takes longest, the slow ships, and not on who never dodges.

**The scripted pilots** (`tests/walkerkit.js`) do two things for the gantry alone. They turn about upward when they are low, for they flew into the ground under it; given to all it would put the average pilot at 91 to 94% against the siege gun and the Keep, over
the limit of 90, so those two are measured without it. And they answer the rockets as they leave.
Turning about upward was at first not enough out of a steep dive: over the ground was then the longer way round, and they went under, at boost, away from its missiles. Of the good pilots lost with the beam gun shot out first, three in four
had flown into the ground, most of them nearly whole. They now look the higher the steeper they dive. Out of the steepest dives, and at times from less, they still go under (it goes by their aim, which is round before the nose), and a few in a hundred still hit the ground.

**How the numbers were settled.** Two limits pull against each other: of those who never dodge three in four must die at sector 5, and an average pilot in the slow Mattock must win a third at sector 8. What raises the first without costing the second
is what only a dodge avoids, and what gives a slow ship time to dodge: rockets slower and closer together (150 a second, 2.2 degrees), a slimmer beam that takes longer to cross. What costs the second without helping the first is harm nobody can turn from:
its turrets' and missiles'.
Past that every number only moved the one limit against the other: of its sweeps some 24 in 100 meet whoever never dodges, for most fly past it climbing or diving, and 11 in 100 the Mattock. What gave both room is that **it hits as hard at sector 5 as at 11** (1.16 times
its table's damage, `HITS_FROM` in `src/sim/walkerfight.js`; the siege gun and the Keep 1.04 at 5): it had been soft at 5 for the same pilots who found it hard at 8.

**Its beam gun first** pays, and is not the only way. The test of that flew 32 fights a way, where chance alone moves the difference by some eight in a hundred; it now flies 128 for the average pilot and 384 for the good one, its limits as they were. Its rockets had been kept from whoever was within 120
once the gun was gone; the review found that this left a safe spot over its back with all its guns out, and nothing in the test looked there. The spread is in its place, and the test looks there now. At 12 apart, as first
spread, both rows passed a ship clear and left safe spots 140 to 240 out (0.22 of a shield and hull a minute); those places are in the test.

**Departures from section 1:** its rockets come at 150 and hit for 60, not 260 and 14 (so that they can be turned from, and are worth turning from); it hits 1.16 times its table from sector 5 to 11; its beam gun
shot out also half breaks both knees at that end.

**Its beam** burns the ground where it goes in: the fire had been drawn up to 118 under it.

**How hard** (scripted pilots, pulse gun and seeker, 1,152 fights a figure: 384 each from seeds 2000, 3000 and 4000, for 384 alone swing by 7 in 100):

| Sector | Never dodges: dies | Average: wins | Good: wins |
|---|---|---|---|
| 5 | 78% | 82% | 94% |
| 8 | 85% | 78% | 90% |
| 12 | 75% | 85% | 90% |
| Limits | at least 75, 75, 67 | 60 to 90 | at least 80 |

In the Mattock at 8 an average pilot wins 36% (a third at least) and a good one 72% (half). Its beam gun first at 8: average 90% (78 straight), good 95% (90% straight).
Harder hits hardly touch the average Wayfarer (its shield comes back between passes), but cost the Mattock, which has no more to give. The balance test flies 128 fights of each pilot and 256 of the average one: over its first 64
the average pilot won 92% at sector 5, over 256 85%.

**The shadow** a walker lays on the ground: a bridge now has its own length (`long` in `src/gen/walkerplan.js`); laid between its hips it was a blot under its middle.

## Built: steps 8 and 9, new clouds and signs of war

Drawing only: nothing in the sim changed. `src/render/skybake.js` draws the clouds' pictures on the GPU as a surface loads, `skyclouds.js` hangs them, `farwar.js` is the war, `surface.js` puts both over the ground. `npm run shot -- skies --gpu` shows every planet's from low down, among them and above them, and its war, on High and Low.

**Clouds.** 20 to 46 by planet (rock 30, ice 28, desert 20, lava 46, ocean 40, city 36, alien 26), half on Low, all in one draw where there were 120. Each has a flat base, a torn top, a lit side and a shaded one, and from above or below shows its top or its underside. Rulings:

- **The thin high cloud** is worked out once onto a picture and read by the sky itself, so it adds no layer to draw.
- **An alien world's veils** (not drawn for the owner before) are thin curtains that hang in threads, lit in the colour of its own sky and ending in teal, or in violet where the sky is green.
- **A city's clouds take its palette's sky**, by day and by dusk, with a little of its lamps on their undersides. Section 4 asked for dark cover: it is dark over the dark palettes only, and pale under a pale sky.
- **In a cloud the air closes in**, to about 600 in the middle of one, so flying down through one feels like it. This is the picture alone: unlike a wall of dust, it hides you from nobody. It is never darker than the air outside, and a wall of dust overrules it. A wall seen from inside a cloud does not haze over with it (`docs/backlog.md`).
- **They are drawn over the sea and the far war and under everything else see-through**, smoke first, since nearly all of it is nearer. A waterspout and a vent's fire go under them once you are above their feet; a city's lights and a wall of dust do not, and show through a cloud over them.
- **They cast no shade on the ground**, so nothing darkens a target. `groundlit`'s limits hold on the six grounds it measures (all but the ocean).
- **Their feet are 350 to 680 over the plain**, over every target and most fights, under the ceiling of 900.

**Signs of war**, on any surface with targets (a Bloom pilot's own ground is one): two or three columns of smoke, seven places where flashes go off in the haze, three from which tracer goes up now and then, one draw. Most stand one way, the front's, with a column behind you. Every part of it stays outside the arena however wide it is, a column leaning in on the wind stands further out for it, and a test holds that on forty seeds a planet. It is drawn behind the clouds, and goes with them in a wall of dust. A city gets these and nothing more.

**Frame cost**, M2 Pro, 1728 by 1000 at double density, best of 7 with other builds running, so read the differences only: **the quiet machine section 5 asks step 8 for is still to come.** High: from 0.2 fewer to 0.3 more on the seven planets, 0.4 more looking down through a planet's whole field of clouds, the most of any scene being 7.0 of the 12 allowed. Low: from 0.2 fewer to 0.1 more. Loading a planet took from nothing to 50 ms more, on a busy machine. Not measured: heat.

## Built: step 10, the first landmarks (desert and ocean)

The desert and the ocean, whose four new landmarks are the ones drawn for the owner and whose grounds are the emptiest. **Left for the next PRs:** rocky (the listening dish, the digging wheel), ice (the frozen ship, the drill tower), lava (the foundry towers, the dam), city (the bowl, the split tower), alien (the empty shell, the stalk of bells). They keep today's one each until then.

`src/gen/landmarks.js` draws and places a landmark, `src/gen/relics.js` says where each new one's pieces stand and what they are solid with, `src/gen/shipkit/relics.js` draws the pieces, `src/render/relics.js` puts them on screen. `world.js` did not change: it makes any landmark's spheres solid already. `npm run shot -- landmarks --gpu` shows all four.

- **A desert or an ocean draws one of its three evenly**, from its seed. The draw has a stream of its own, so a planet that keeps today's landmark has it exactly where it was. One that fits nowhere gives way to the next.
- **The fallen ring** stands 215 to 250 high, one foot in the sand, its other end torn off in the air, a spoke lying under it. You can fly through it.
- **The dead walker** lies 58 to 70 high, all six legs folded out, its house fallen open. Its core is a cold grey, not black, and its shaded sides keep their detail: half buried and unlit, it was too dark to read against the sand. **For step 1:** a planet whose `sim.landmark.kind` is `walker` gets no live one. No live walker is in the game yet, so nothing enforces this; the rule stands beside `LANDMARKS` in the code.
- **The broken warship** lies in the shallows with its deck near the water, 90 to 106 to its mast top: lower than the 150 every landmark had to reach before, since a taller one would not be aground. Its house stands back from the break, and it has no rails: too thin to be solid.
- **The needles** stand just under 300 (the limit), a dead beacon on the tallest. Finer ledges are laid on the rock by its shader, so near by it is not a smooth cone.
- **Colours are duller than in the pictures**: slate for the ring's blue, a dull rust for the warship's red, and no lamp on any of them.
- **Solids** are laid by hand. Nothing drawn stands more than 4 units outside them; nothing solid stands more than 8 from what is drawn, or 13 in the clefts of the rock. Your ship is about 9 across. `tests/relics.test.js` holds this.

**Frame cost**, M2 Pro, 1728 by 1000 at double density, close by each, best of 7 with and without it, other builds running, so read the differences only:

| | High, without / with | Low, without / with |
|---|---|---|
| Ring | 6.6 / 6.8 | 1.7 / 1.7 |
| Walker | 6.8 / 6.7 | 1.6 / 1.6 |
| Warship | 7.4 / 7.1 | 1.6 / 1.6 |
| Needles | 7.0 / 6.0 | 1.5 / 1.4 |

The limit is 12. Each is one draw (the needles two) of 3,500 to 18,000 triangles. Loading a planet takes about a second on a desert and 0.4 on an ocean, as before; with the ring, the walker or the needles, 50 to 140 ms more than the same planet with its old landmark (once 250, the first ring), the warship none that could be told. Since then the needles' solids were made denser, which adds about 20 more there (timed outside the game). That time is one pause as the ground appears. No heat run was made.

## Built: step 10, the second landmarks (rocky, ice and lava)

Rock, ice and lava now draw one of three evenly, as the desert and the ocean do, each with the two the table above plans for it. **Left for the next PR:** city (the bowl, the split tower) and alien (the empty shell, the stalk of bells).

`src/gen/relicsland.js` says where the six stand and what they are solid with, `src/gen/shipkit/relicsland.js` draws them; what both this and `relics.js` lay solids with moved to `src/gen/relickit.js`. `world.js` did not change. A planet that keeps its old landmark has it exactly where it was. `npm run shot -- landmarks --gpu` shows them (`KINDS=dish,dam` for some). None of the six was drawn for the owner before; these are the rulings:

- **The listening dish** (rock) is 220 across and lies as its hillside does, between 20 and 45 degrees; where the hill falls away under its low rim it stands on piers. Three masts hold its receiver over it, and four of its panels are gone. It is not sunk into the hill: raising it until no rock shows in the bowl leaves a gap under it, which the piers fill, and it needs no hole cut in the ground. 107 to 228 high, by its hill.
- **The digging wheel** (rock) is 206 high and 350 long: three tracks each lying as the ground does, a house, a mast, and a boom that comes down until the wheel's buckets are in the ground. You can fly between the spokes and under the boom.
- **The frozen ship** (ice) is a freighter 335 long, heeled a little, the ice at her deck and slabs of it heaped along her sides. The ice has deep cracks, and where one runs up to her or under her it shows her side, usually along 2 or 3 parts in 100 of her length; she takes the spot with the fewest. Snow lies on her decks, her house and her hatches.
- **The drill tower** (ice) stands on six stilts, its pipe still down the hole, 234 to 245 high. You can fly under its deck.
- **The foundry** (lava) is three towers in the lava, one broken off short, 211 high. The chain bridge hangs between the two whole ones, and three of its twelve lengths have lost their deck.
- **The dam** (lava) is a curved wall 130 high with a gate between two towers, 172 to their tops. The gate has gone, and the lava comes over the sill and down the wall. Behind the wall it is a crust with fire in its cracks, 110 high and sloping back to the ground. A lava lake lies level, so the lava held back is part of the landmark, solid like the rest: it hurts as a wall does, not as lava does.
- **Colours** are worn and dull as before, nothing on them is lit but the lava, and their shaded sides keep their detail.
- **Solids** hold the distances of the first four: nothing drawn more than 4 units outside them, nothing solid more than 8 from what is drawn. A helper that dropped solids just under the ground is gone: at the brink of a crack in the ice it dropped some that could be reached.
- **Ruins:** the digging wheel is wide, and the ruins keep clear of a landmark. Of 42 rocky surfaces that should have ruins, 39 have them from sector 6, where 40 had. The test's floor is 95 in 100 over the four planets that have any.

**Placing them.** The spots for a landmark are now compared by their ground first and the solids laid only where it comes to stand. The needles took 60 ms to place and take 8 or less, in the same places. The new ones take 1 to 6 as a rule, the dish 40 on the worst of a hundred planets: it has to look for a hill.

**Frame cost**, M2 Pro, 1728 by 1000 at double density, close by each, best of 5 with and without it, other builds running, so read the differences only:

| | High, without / with | Low, without / with |
|---|---|---|
| Dish | 6.7 / 6.3 | 1.5 / 1.7 |
| Digging wheel | 6.5 / 6.5 | 1.4 / 1.7 |
| Frozen ship | 6.1 / 6.1 | 1.4 / 1.5 |
| Drill tower | 6.0 / 5.9 | 1.3 / 1.3 |
| Foundry | 6.3 / 6.2 | 1.4 / 1.4 |
| Dam | 5.8 / 5.9 | 1.3 / 1.4 |

The limit is 12. Each is one draw (the dam two). Landing, timed by `tests/tools/planetload.mjs` on twelve planets of each kind on a busy machine: by landmark, the new ones' medians ran from 55 ms less than the old one's to 33 more, the most on any planet 77 more. Planets whose landmark had not changed moved by as much (80), so no difference can be told. An ocean with the needles landed about 100 ms sooner. No heat run was made.

## Built: step 10, the last landmarks (city and alien)

A city and an alien world now draw one of three evenly, which finishes the table in section 4: every planet has three. In 60 cities and 60 alien worlds of a run, domes and rails among them, every one had the landmark its seed drew.

`src/gen/relicscity.js` and `src/gen/relicsalien.js` say where the four stand and what they are solid with, `src/gen/shipkit/relicscity.js` and `src/gen/shipkit/relicsalien.js` draw them. `world.js` did not change, and a planet that keeps its old landmark has it exactly where it was. `npm run shot -- landmarks --gpu` shows them (`KINDS=bowl,shell` for some). None of the four was drawn for the owner before; these are the rulings:

- **The bowl** (city) stands over a crossing, on the corners of the four blocks round it, and the streets stop at its foot. It is 250 across and leans: its rim sweeps from 50 high in front to 120 behind, where a roof on fins goes round, 152 to 160 at its top. Seven tiers inside, a line of light under the edge of each. Its four gates are dark and shut, so there is no tunnel to fly. You can fly down into it.
- **The split tower** (city) stands inside one block, off its avenues, 285 to 288 high. Two blades, one shorter, turn a little as they rise from one foot, and the cut between them opens to 48 wide: a ship flies through it, over and under three bridges. Its backs are ribbed. What is lit is the cut (two long lines up each face), the undersides of the bridges and a line round its foot.
- **Both take their planet's colours**, as the arcology does, and neither has rows of lit windows.
- **The shell** (alien) is a coil standing on its edge, sunk an eighth into the ground and leaning, 230 across and 160 to 210 high by the hill it is on. It has 22 sharp ribs a turn, broken bands of plum on bone, horns on its shoulders and a rolled lip. Along the back and the top its wall is gone: the ribs stand bare and the walls between its chambers show. You can fly between the ribs at the widest; its mouth is 44 deep and closed by a wall, a hollow and not a cave.
- **The stalk** (alien) is ridged, sheathed in points at each joint, bent over and curled in at its tip, 242 to 258 high (230 at the least seen) on six roots with two great leaves. Seven bells hang from it, six-lobed, the largest 56 across, each paler inside its throat. Nothing on it is lit.
- **Grown, not built:** the two alien ones have fine uneven lines of growth where the others have hull panels, and no metal in them.
- **Traffic** keeps out of a landmark, solid there or not: without that, lanes ran shut inside the bowl.
- **The red light** that blinks on top of the arcology blinks on the two new city ones.
- **Solids** hold the distances of the others: no corner or middle of a face drawn more than 4 units outside them, nothing solid more than 8 from what is drawn. The shell has 1,700 of them, the most of any landmark.

**Placing them** takes 1 to 6 ms.

**Frame cost**, M2 Pro, 1728 by 1000 at double density, close by each, best of 5, the same planets with the old landmark and the new one, other builds running, so read the differences only:

| | High, old / new | Low, old / new |
|---|---|---|
| Bowl | 6.0 / 6.3 | 1.7 / 1.8 |
| Split tower | 6.1 / 6.1 | 1.8 / 1.9 |
| Shell | 5.6 / 5.8 | 1.3 / 1.4 |
| Stalk | 5.4 / 5.6 | 1.2 / 1.3 |

The limit is 12. Each is one draw of 8,500 to 19,000 triangles. Landing, timed by `tests/tools/planetload.mjs` on twelve planets of each kind: by landmark, the new ones' medians ran from 4 ms less than the old one's to 10 more, the most on any planet 80 more. No heat run was made.

## Built: the two old landmarks redrawn (city and alien)

The owner: "redraw the old landmarks". The arcology and the swallowed wreck are drawn with the ship kit as the other new ones are, and the old drawings are gone. `npm run shot -- landmarks --gpu` with `KINDS=arcology,swallowed` shows them. Rulings:

- **The arcology** stays a great lived-in tower and is now the tallest thing in its city: a podium with shut gates, three tiers of dwellings with ledges and rooms built out from them, a deck at the head of each, four buttresses up its corners, the ring on its spokes (kept), two decks to land on and a lantern under a mast. 395 high; the tallest building met in 8 cities was 316. It takes its planet's colours. A few windows are lit and a line under each deck, no rows.
- **It stands in one block**, off the avenues, as the split tower does, so no street runs into its foot. It so stands somewhere else than the old one did on the same planet.
- **The swallowed ship** is plainly a ship: a long armoured hull nose down and her stern high, a pod on a pylon either side, a stepped bridge with a mast, three engines, gun turrets, a flank torn open to its frames. Over her the growth: a mound closed over her bow, thick roots from the ground up to her, vines wound round her, swellings on the plating. About 220 high. It is not the space hulk any more, so it stands somewhere else than before too.
- **Each is one shape**, as the other drawn landmarks are: a planet's seed sets where it stands and which way it faces (and a city's paint), no longer how large it is.
- **Nothing on either is alive** to look at, and neither glows.
- **Solids** hold the distances of the others (`tests/relics.test.js` now holds both). Each is one draw, the arcology of 15,000 triangles and 1,700 solids, the ship of 23,000 and 1,200.

**Frame cost**, M2 Pro, 1728 by 1000 at double density, close by each, best of 5, the same planet with the old drawing and the new, other builds running: High 6.9 / 6.9 (arcology) and 6.3 / 6.5 (ship), Low 1.9 / 1.9 and 1.4 / 1.5. Draw calls from 168 to 165 and 110 to 110. Landing, `tests/tools/planetload.mjs` on ten planets of each kind: the arcology's median 1 ms sooner, the ship's 3 ms sooner.

## Built: step 13, the gas giant's look

A debug planet: `Tab` + `Enter`. No run has one, and a test holds every other planet to what it was. `src/sim/world.js` is untouched.
`npm run shot -- gasgiant`, `npm run film -- gas-giant`.

- **The sea** is a real volume, not a floor: each pixel looks into the cloud and gathers its light, so there are billows, valleys, towers up to
  about 520 over the level, and a dive goes in and out by degrees. It is worked out at under a third of the screen's width and kept from
  frame to frame. Loose cloud 70 to 330 up streams against the billows. The works shade the cloud under them.
- **Storms** glow inside it, mostly the way you look, 750 to 2,900 off. Light only.
- **The works:** four (on one seed in a hundred, three), 560 to 860 from one to the next, decks 150 to 205 over the level: a well, a still or a quay, slowly swaying, with vapour, a
  flare, and three lighters going from pad to pad.
- **For step 14** (`src/gen/gasworks.js`, plain data for the sim and the view alike, in units of `UNIT` = 10): `planWorks(seed)` says where they stand,
  `worksAt(work, time, out)` how each hangs at a moment, `SEATS` are three flat empty rounds on every deck for targets and guards, and
  `solidsOf(top)` is what a ship or a shot strikes, in world units, ready for `hullOf({ solids })`; both are carried by the pose `worksAt` gives. Rails,
  struts, the crane's hook and the like are left out of it. In the view a target is a child of that works' own object. Heights in `planWorks` are over `terrain.mean`, the cloud's level.
- **What step 14 must change:** the ground now lies 2,400 under the level, only so that nothing is struck.
  The level is `terrain.cloud`, which the height on the HUD already reads.
- **Its programs compile as it is first drawn**, and are made again each time: from a jump that is a late frame, which step 14 must warm (see `gfx.compile`).
- **Bolts that harm** want a new place in `createStorms` (`src/render/gasgiant/world.js`): today's are the view's own and the sim knows nothing of them.

**Cost**, M2 Pro, 1728 by 1000 at double density, `gpuframe`, best of 7 with other builds running: High 7.6 to 7.9 ms in its four views (high over it,
low with your guns firing, skimming it, inside it) against 6.3 over the ocean, of the 12 allowed; Low 2.0 to 3.0 against 1.4. It misses the
aim of costing no more than the ocean by 1.3 to 1.6. Loading takes about half the ocean's time (170 ms against 350, busy machine). Not measured:
heat, a real fight over it.

**Given up for the cost:** the cloud is drawn at 0.29 of the screen's width on High (0.36 on Low, with fewer steps), so its finest edges are
soft, and softer still for a moment in a quick turn; the works take no shade from the cloud, and the lighters cast none on it.

## Built: step 14, the gas giant's rules

From sector 5, one planet in eight of the five wild kinds is a gas giant: its map symbol and route card say so. The draw comes after all the
others, and a test holds every other planet to what it was. Rules in `src/sim/gasgiant.js`, lightning in `src/sim/hazards.js`.

- **The works** are solid to ships, shots and steering, and sway. The sector's 4 to 6 targets stand on the decks' seats, shared out so that no
  works has more than one more than another; up to six guards take the seats left over: another planet
  has 6 to 9, but four works have 12 seats, and three have 9. Rocket carriers and repair rigs never come: they drive, and a deck has no room to.
- **The cloud's level** is the ground for everything but you, your squadron's shots and your flares. An enemy's shots and missiles end in it, wrecks sink in it,
  and squadmates steer above it as enemies do; one pushed under is lifted out unhurt.
- **Down in it** as designed: 60 free, then the alarm and "Too deep. Climb." in the comms, 4 hull a second after two seconds, 12 below 160, turned up at 220.
  The pressure goes past the shield. The settled picture alone did not tell up from down, so the light now comes from above: from 40 down
  it is brighter over you and darker under.
- **Hidden** in it, you are lost for good to missiles already on their way to you, as well as to guns and locks; their warnings end with them. A desert's
  dust still does not shake off a missile in flight, as before.
- **Lightning:** one bolt at a time, a rest of 4 to 8 seconds between. Half are laid where you are heading, within 40; the rest 90 to 420 round you. Your view's
  own storms make way for it. A place within 150 of a works is never picked.
- **Left out:** walkers, convoys, landmarks, props, hives, creatures, domes, weather, signs of war and points for low flight.
- **Never** a city, an alien world, a planet the Bloom holds or fights for, or a Bloom pilot's own ground.
- **For the sky fortress:** `sim.solidHulls` takes any thing with `hull` and `flight`; `createWorks(...).stand` carries a gun on a moving deck.

**Difficulty**, scripted hands (`tests/tools/surfacefight.mjs`), 72 flights over it and 144 over rocky, ice and desert (8 seeds each) at sectors 5, 8 and 12. The
hands used to fly straight at a target and fire into whatever stood before it; a works' tanks and tower stop half the shots from low down. They now
do what anyone does who sees a tank in the way, on every planet: come round to the nearest side with a clear line, and leave by an open one.
So the works need no easing: the targets' hulls and how often fliers come are another planet's.
Each figure is from 12 flights over the gas giant and 24 over the others, a sector and hand.

| Average hands, then good | Gas giant | Rocky, ice, desert |
|---|---|---|
| Time, median, sectors 5 / 8 / 12 | 75 / 87 / 97 s, then 47 / 69 / 69 | 100 / 130 / 118, then 66 / 92 / 85 |
| Damage taken, mean | 278 / 311 / 261, then 145 / 209 / 191 | 456 / 428 / 468, then 245 / 261 / 327 |
| Hulls emptied a flight | 0.33 / 0.33 / 0.08, then 0 / 0.08 / 0 | 0.38 / 0.46 / 0.29, then 0 / 0 / 0.13 |

A pilot who never comes round, and keeps firing at the tanks (`--straight`), is slower and takes more: average hands 123 / 145 / 140 s, 400 / 442 / 467
damage and 0.58 / 0.17 / 0.50 hulls. The hands pick their side by looking along the line exactly, never hide in the cloud and never turn out of a glow,
so these figures say nothing of hiding, of the depths or of how easily a bolt is seen.

**Cost**, M2 Pro, 1728 by 1000 at double density, `gpuframe`, best of 3: High 8.0 to 8.6 ms (8.6 in a fight with a bolt standing), Low 2.2 to 3.1.

**The way down**, `jumpframes --descent gas,rocky,ice,ocean`, High: the worst frame going down to a gas giant is 200 to 270 ms, with the clouds of the passage over
the whole screen, against 620 to 780 to rocky, 650 to ice and 220 to 420 to ocean; none is lost once the clouds have cleared.

## Built: steps 4 and 5, the surface tool and the grazer

- **The tool:** `tests/tools/surfacefight.mjs` flies whole surfaces with scripted hands. A surface with a great walker is passed over (they are
  optional, and `walkerfight.mjs` has them).
- **How it flies** (`src/sim/grazer.js`): 13 over the ground, up to 36 as it pops up. It weighs ten headings seven times a second along the ground
  3.6 s ahead, and holds its nose for the steepest climb on the way it took. The pull-up every flier has is behind that,
  and follows its turn, not only the straight line. `tests/tools/grazerflight.mjs` proves it on many planets.
- **Half the strafers:** one strafer's turn in three becomes a pair, and the next group then waits twice as long: half the ships,
  never more than before.
- **Where it comes in:** each of the pair needs open ground round it and before it, and up to 12 places are looked at for one behind a
  rise, so that they do not appear in plain sight. Where none has room, the turn's strafer comes after all.
- **It pops up where it will see you:** over the ground, from its burst's first shot to its last. Before, a quarter of its shots at a ship
  40 over a rocky world went into a hill. And only where its guns will bear: one pop-up in five used to light its lamps and fire nothing, now one in eleven (a
  quarter on rocky worlds, where the ground turns it away). For that its two guns tip 38 degrees down, where they had 15, and turn 19 either way.
- **It hangs there after its burst** (1.2 s, lamps dark, still coming on), and keeps to 72 unless it has been left 450 behind (then 95). At 95
  throughout, dropping at once, a beacon's wing shot down 5 of 96 with the player never firing; now 82 of 288.
- **It does not hide behind hills**, as the design had it do. Two ways were tried: weighing its turns by whether the ground stands between it and
  its quarry, and looking for a place behind a rise to come in by. The relief does not allow it: of the places 150 to 450 off that
  it could fly to without touching a hill, the ground hides from a ship 40 over it 40% on rocky worlds, 13% on desert, 5% on ice and 2% on lava
  (from 100 over it: 27, 11, 0 and 0). Its way in was hidden 50, 16, 12 and 3% of the time without trying, and at best 61, 30, 18% trying (rocky, desert, ice), for a
  third fewer pop-ups. So nothing in the game says that it hides.
- **Chased**, by you or one of your wing, it turns hard round the nearest solid thing or ground that stands over it, or swings from side to
  side where there is none, until its next burst is due, when it comes round at who it goes for; at the same 72: faster, the wing shot down 8 of 96. A chaser that turns 1.3 radians a second has it in their sights 28% of
  the time (rocky 35%, ice 27%, desert 25%, lava 23%).
- **It is thin** (hull 30, no shield; the design gave it a strafer's 40 and 20): at sector 8 a wing needs six hits, now and then seven. A beacon's
  wing, you never firing, fells 82 of 288 at 30 (and at 26), 59 at the 34 it was first built with, and 97 at 22.
- **Surfaces:** over 3,024 flights against main, every median by biome and by sector (time and damage) is within 6%; hulls emptied in all are
  up 5% (1861 to 1956), mostly at sector 5.
- **Stunned**, it drifts as any stunned ship does, and may meet the ground.
- **Not dealt:** elite abilities, aces and pilots' ships leave it out, since those are met in space too.
- **Its dust** (`src/render/grazerwake.js`): a plume from under either fan, thrown up behind it in the ground's own colour, spray off water and cinders off
  lava, thicker the lower and the faster it flies.
- **Its warning:** its lamps flare at its nose, growing for 0.6 s and through its burst (lit paint alone could not be seen from 60 off), and its edge arrow, off your screen, turns to the danger mark while its lamps are lit for you.
- **Its look** (`src/gen/shipkit/grazer.js`): the design's shape (stub wings bent down, two lift fans, the engine on a tall tail), with a gun on
  each cheek in place of the chin, so that they show from above.
- **Its sound:** the game's own warning tone for the 0.6 s its lamps burn, and a strafer's shots.

## Built: step 6, the warden

- **What it is** (`src/sim/warden.js`): one on six planets in ten from sector 5, at a site drawn from those there; where no open place by it fits,
  another site's is tried. It waits 11 over the ground, behind a rise where one hides it from where you come, comes up at 500 (or shot at from
  further), stands about 210 off whoever it goes for, between them and its site, and goes back down once they are 700 off for 8 seconds.
- **No gunboats from sector 5, warden or not.** A turn that draws one passes empty, as section 2 has it. A planet a great walker walks or a diving warship sails, the gas giant
  and what the Bloom holds have no warden and keep what they had.
- **Hull 100 and shield 20**, not 120 and 40: with a gunboat's fight in mind an average hand needed twice as long. Flown alone at sector 8 by a scripted average hand with
  pulse blasters and seekers, from its first shot to the fall (the middle of 24): 8 seconds going round it, 8 going over it, 43 flying straight at it
  (15 of 24 fell in two minutes). Guns alone: 15 and 16. Every kind of primary and secondary fells it. A gunboat takes 2 to 3.
- **Its plough** stops shots, missiles, blasts and the breach and shield stripping of a penetration missile from the 90 degrees ahead; burns
  already on it go on. It turns 0.35 radians a second, half that with a lift engine off.
- **Its long guns shoot truer than a gunboat's** (spread 1 degree, not 4; 300 a second; 1.5 a bolt, not 6): of its bolts at one who flies straight past, 62%
  land at 200, 38% at 300 and 22% at 420; at one who turns from side to side 23, 11 and 5%. A gunboat's own: 5, 2 and 1% either way.
- **Your wing goes over it**, not into its plough (`wayRound`; the way they fly at anything else is as it was). A beacon's two, you 500 off and
  silent, felled 7 of 24 in the 40 seconds they stay; a gunboat, none of 16. It goes for whoever is nearest, you first, and sooner for who hurts it.
- **Thrown up by a whirlwind** (430 to 590 high) it is back at its post within 15 seconds, off the ground all the way; that wakes it for nobody. (True on three
  surfaces in four when built; on every one of some 270 since `warden-desert`, each thrown one way that is clear of cliffs, `tests/wardenground.test.js`: it now brakes in time for its post and its height at
  once, sees the hills on its way down, and is not pushed about by the arena's edge while it is high. Thrown straight into a cliff it breaks, as any ship does.)
- **It never met the ground** on 157 planets with somebody passing round it (`tests/tools/wardenflight.mjs`), nor went past 240 from its site.
- **Its look** (`src/gen/shipkit/warden.js`): a plough, four lift engines and twin long guns, each side's in its own way. Its lamps burn small on the
  two tips of the plough, so that the plough is seen between them.
- **Its sounds** (`src/audio/warden.js`): its fans winding up as it rises, and two horns with a click before each burst. A shot its plough stops
  rings as any the armour stops does.
- **Cost:** 6.1 ms a frame on High close to one, in its dust, as ice reads without it.
- **What a planet takes out of you** (`surfacefight`, 2,016 flights each side, the same seeds, seven biomes): the middle flight's damage taken, main
  to here, sectors 5, 8 and 12: average hands 236 to 248, 453 to 467, 416 to 430; good hands 118 to 130, 221 to 247, 229 to 233. Over all sectors the
  middle flight takes 8% more on either hands (95% range 3 to 13 and 4 to 14), so **more than luck, and over the 3% asked for**; the mean flight takes
  4% more on average hands (1 to 8) and the same on good ones (-3 to 3). Flights that met no warden took the same as before. The middle time moves by
  3 seconds at most. A warden landed 21.8 a flight on average hands and 12.5 on good ones, where the gunboats had landed 12.1 and 7.5.
- At 4 a bolt it was 10 to 18% more by sector, so its bolts came down to 1.5. The rise left on good hands hardly followed that cut, so a further cut
  may not end it; not tried. These hands almost never fight a warden, so it fires for as long as they are near.
- **Sites:** `sitefight`, 144 flights a sector, at 4 a bolt: sector 5 cleared in 301 then 297 s with 687 then 686 taken; sector 8 in 340 then 341 s
  with 1,048 then 1,042.

## Built: step 7, the airfield

- **What it is** (`src/sim/airfield.js`): as section 2 has it. The floating one over the gas giant is left, another build is changing that planet.
- **Where it stands** (`src/gen/airfieldplan.js`): level ground 170 by 64, clear of the other sites and 480 from the start, with 240 of open ground off its
  ramp. A place fits on nearly every rocky, desert and icy planet, and half of those have one. It takes the place of one generator; all
  else stands as it would. With a convoy it needs two fixed targets besides, so in sectors 5 and 6 a planet has one or the other.
- **How they leave:** out of one of three sheds once its door is up, or, for a strafer, off the apron where one stands. Round, down the strip, up the
  ramp, and 240 on at 13 over the ground, 7 to 12 s in all. Then they fly by themselves. Until then they can be shot and cannot shoot. No two are nearer
  than 9 to each other.
- **Its scramble waits for room.** With as many in the air as may fly, it keeps it for when three more may.
- **Grazers fly in pairs off it too.** With one place or one ship left, that one is a strafer.
- **Its end:** ships still under its roof are counted among those lost; those already on the strip get away. It goes in nine blasts over 3 s, its
  tower comes down, and it burns.
- **Its guns:** a flak battery and a pop-up gun from sector 4, a second pop-up from 9, a second battery from 12, that is some sectors before either
  stands at other sites (7 and 5). Those two of the game's ground guns because they are anti-air, give the clearest warnings there are (ten rings where
  the shells will burst, a barrel that comes up out of its lids and glints) and go for squadmates as well as you. The plain flak gun
  goes for nobody but you, and the rocket carrier drives.
- **Where they stand:** in a row on mounts joined to the deck, along the strip's far side from the sheds, in the field's paint; the ground is levelled under them.
  They see nobody, and fire nothing, past their own field, so whoever is low behind the sheds is safe from all of them. Nor do they fire near one of
  their fighters on its way, so for the while a scramble lasts they mostly hold back from anybody right over the strip.
- **Whom they go for:** you, about one attack in four a wingman in reach, and the wing alone when you are out of it. Your wingmen's fire does ground targets no harm in this
  game, so whoever hurts the field is always you.
- **They are worth shooting, never needed:** each pays what it pays elsewhere and none is a target. When the field goes, those left go with it, for no pay.
- **Its look:** ribbed vaults for the Hegemony, smooth shells for the Compact, patched halls and a scaffold tower for the rogues. Its doors stand
  half up while it has ships and shut once it is dry.
- **How the figures are read:** `surfacefight --airfield none|first|last`, the same planets without one, with it gone for first, and left for last.

| Median time (s) and damage taken | Without one | Gone for first | Left for last |
|---|---|---|---|
| Average hands, sector 5 (47 planets) | 99, 249 | 82, 246 | 84, 193 |
| Average hands, sector 8 (72) | 126, 387 | 128, 377 | 126, 344 |
| Average hands, sector 12 (72) | 130, 444 | 145, 494 | 129, 418 |
| Average hands, all 191 | 120, 361 | 130, 363 | 120, 343 |
| Good hands, sector 5 (47) | 70, 104 | 60, 84 | 58, 158 |
| Good hands, sector 8 (72) | 87, 164 | 86, 173 | 85, 176 |
| Good hands, sector 12 (72) | 87, 280 | 96, 257 | 88, 280 |
| Good hands, all 191 | 83, 194 | 85, 171 | 79, 198 |

- **Read on seeds 111 to 134**, 24 for each of the three grounds, the planets an airfield fits on. Nothing was set by them. **Nothing was given back for the
  guns**: before them the field was at or a little under a planet without one (average hands who went for it first: 93 s and 267, 119 and 399, 149 and
  399 at sectors 5, 8 and 12, against 110 and 356, 118 and 438, 144 and 419), and they fit in that room.
- **The two cells past the aim** (10% in time, 15% in damage) are chance as far as can be told. Average hands who go first at sector 12 took 12% longer; with the
  72 planets of seeds 11 to 34, flown just before the ground under the mounts was levelled, it is 7% over 144. Good hands who leave it for last at sector 5 took more by
  the median and 10% less by the mean (168 against 187).
- **By the mean** damage swings more: average hands who go first took 15% more over all, and 3% more with those other planets (387).
- **Both ways pay:** destroyed first, the field takes some 12 unflown ships with it on average; left for last, some 9.

## Built: more over the gas giant, and its guards

The owner, on its film: a few more things floating, and the Organ's Forks and Anvils as a defence there too.

- **What floats** (`src/gen/gasfloats.js`; drawn in `src/gen/shipkit/gasfloats.js`, in the works' paint; 10 to 16 a planet): up to five way buoys, three
  sounding balloons, four gas barges in a line, two flare towers, one loading station, one spent works. The barges go round by a works, the station
  and another works at 13 a second at most, and stop ten seconds at each; about one planet in a hundred has no room for their way, and none.
- **What each is for:** buoys mark the lanes, balloons listen to the weather, barges carry the gas the works draw, towers burn off what is over,
  the spent works is cover. All are solid (`sim.solidHulls`), so shots stop on them and ships steer round. None stands by a works or in more than 2% of the lines to a target.
- **Shot down** (`sim/gasfloats.js`): buoy 40 hull and 50 points, balloon 25 and 75, barge 90 and 100, its blast 45 within 55. They are structures, so every
  weapon of yours finds them, and a Lance hurts whichever it stops on; nobody else's fire does them harm. They fall burning into the cloud in under nine seconds, solid no more.
- **Lightning** strikes clear of the great ones that stand. Nothing arrives in one, and no gate opens in one or on the barges' way.
- **The guards** (`src/sim/worksguard.js`): a rack of a Fork, an Anvil and a Fork under every works' stern. Every other group of fliers is two guards off
  the rack nearest you, while any hang (one by one they were a fifth less to fight than the fliers they stood for). The first works hit lets go all of
  its own at once, or as fast as the field has room, in place of one later group. But for those, no Anvil comes while two fly. In a sky with no room for two, another group goes before them. None come
  once the last target is down.
- **An Anvil** stands about 205 out from its works toward whoever it is on, and moves to its next standing works when its own has no target left. **A Fork** flies rounds from
  works to works, up to 24 seconds, till somebody comes within 420 or a works is hit; then it attacks as in the Organ's bay.
- **Whom they go for:** whoever hurt their works or a guard of it in the last 6 seconds, you or a squadmate; else as a strafer chooses.
- **The Organ's own** are as they were: `simtrace organ`, three fights of 150 seconds, the same to the last bit; so are the seven other planets.
- **Field guide:** Guards is a new kind of its own (Fork, Anvil); the three that fall are under Ground.
- **Cost:** `gpuframe`, best of 14, High: 8.3 to 8.4 ms, 8.0 to 8.2 and 8.4 to 8.6, before and after, from high, low and in the billows; in a fight 8.5 to 8.6.
- **Difficulty**, scripted hands (`surfacefight --biomes gas`), 192 flights a side and hand, the same seeds, before and after. The size and timing of the
  groups were chosen on other seeds, out of five ways tried:

| Sectors 5 / 8 / 12 | Average hands | Good hands |
|---|---|---|
| Time, median, before | 67 / 86 / 94 s | 47 / 59 / 68 s |
| after | 67 / 90 / 103 s | 49 / 57 / 70 s |
| Damage taken, mean, before | 211 / 284 / 342 | 122 / 147 / 199 |
| after | 180 / 272 / 295 | 134 / 144 / 171 |

  Over all sectors average hands take 3% longer (standard error 3) and 11% less damage (6), good hands 4% longer (3) and 4% less damage (6): a little lighter, if
  anything. The other planets took 100 / 130 / 118 s and 66 / 92 / 85 s at step 14. The hands never shoot at what floats, and never take cover.

## Built: step 11, the diving warship

`src/gen/diverplan.js` is its shape as numbers, `src/gen/diverloop.js` which ocean has one and the loop it sails, `src/sim/diverfight.js` its round (what wakes it, its parts, its
pay, its end), `src/sim/diverattacks.js` its five attacks. How an attack rests, picks its mark and shows itself was taken out of the walkers' code into
`src/sim/miniturns.js`, which both now use, as both use what the world makes for them (`miniIo` in `world.js`). Tab+` over an ocean brings it.

- **When and where:** rather under one ocean in two from sector 5 (134 of 300). A third of the seas have no loop for it, so its lot is 0.65, not a half. The loop is an oval, nowhere bent tighter
  than 110 round (it would turn on the spot), over a floor 66 down under all its length, 100 off any land, 450 off every target, its nearest place 600 to 1200 from where you arrive.
- **Its round goes on whether it fights or not:** 8 seconds under, the last 2.5 in a boil, 5 with its guns, 9 with its lids open. Its vents are open to you then with both gun houses standing.
- **What wakes it** is a hit of yours while it is up, or coming within 250 while it is up. Your wing's fire does nothing to it before. Under the water nothing reaches it: `UNDER WATER` on the dashed
  bracket; its core with the lids shut is `SEALED`, as a walker's is.
- **Pay** as proposed: a fifth with each gun house, the rest with the core, half a middle boss in all, and one hull patch.
- **Hurt badly, it dives early** (the owner, 27 December: "Make sure there's some difficulty to it"; before this the good pilot never lost). When its vents lose 15% of their whole hull in one opening it shuts them
  there and then: its steam with its whole warning, and as it goes a salvo out of its deck, six missiles more than its usual, at whoever they may, not only at one high over it. What its guns have begun they
  finish first. It is back up 2.5 seconds sooner, its boil as long as ever. Said once, in the comms: "YOU HURT IT · IT DIVES EARLY, FIRING". So the better you hit it, the more it answers.

**Departures from section 1,** most of them the walkers' own findings:

- **Its missiles and shells reach 1500, not 650 and 1000:** your rail reaches 1400. Past 600 four missiles more come, as fast as brings them there.
- **The spout** is 34 wide and hits for 26 (26 and 22 there), and rests 2 seconds; **the shells** warn 1.5 seconds, not 1.2, fly at 600, burst 22 wide and hit for 13. At the spec's
  sizes a ship circling 400 out or more lost less than half its shield and hull a minute, and four in ten who never dodge won. Its missiles rest 6 seconds, not 5: they did two thirds of its harm.
- **Both gun houses gone, its missiles come while it is up too,** at whoever is past its small guns' reach: else nothing would.
- **Nothing is begun that could not be ended:** no shells or small guns in the last two seconds before it dives, no spout warned of where there is no water to throw, no steam if it was
  woken too late to show it whole.
- **Its damage grows as the walkers' does,** not as a boss's.
- **Its missiles hit for 10 and its small guns for 3.5** (9 and 6 there). They and its shells were 11, 5 and 15 before it dived early: that fell on everybody the same, the early dive falls most on
  who hits it best. The small guns are what beats the big slow Mattock (with none it won all of 36 fights, with them at 5, 31%).

How it goes (`tests/tools/diverfight.mjs`; share won, the middle win's lowest shield and hull, the middle fight's seconds; pulse; its gun houses between its open vents):

| Pilot, ship | Sector 5 | Sector 8 | Sector 12 | Before |
| --- | --- | --- | --- | --- |
| Average, Wayfarer | 79%, 36%, 105 s | 70%, 33%, 108 s | 74%, 34%, 93 s | 83, 73, 83% |
| Good, Wayfarer | 98%, 55%, 66 s | 98%, 52%, 74 s | 95%, 48%, 80 s | 99, 99, 98% |
| Never dodges, Wayfarer: dies | 98% | 99% | 99% | 98, 99, 99% |
| Average, Gunship | 78%, 35%, 91 s | 68%, 34%, 90 s | 74%, 30%, 82 s | 83, 76, 85% |
| Average, Mattock | 45%, 27%, 72 s | 34%, 28%, 69 s | 38%, 25%, 60 s | 65, 40, 53% |
| Good, Mattock | 90%, 50%, 56 s | 80%, 42%, 60 s | 72%, 35%, 65 s | 97, 94, 90% |
| Average, Ironclad | 35%, 23%, 64 s | 23%, 21%, 62 s | 35%, 23%, 62 s | 52, 39, 43% |
| Good, Ironclad | 89%, 43%, 58 s | 85%, 40%, 62 s | 73%, 37%, 67 s | 96, 92, 89% |
| Good, Wayfarer, its vents alone |  | 96%, 42%, 77 s |  |  |

384 fights a sector for the Wayfarer and the average Mattock at 8, 192 else, none of them part of the tuning; "before", share won in the same fights (of those who never dodge, in 96 others),
is without the early dive, its missiles at 11, small guns at 5 and shells at 15.

- **The good pilot loses 2 to 5 fights in a hundred, not the 5 to 10 asked for.** What would take more of them takes it from the heavy ships first: they are hit by every missile of the
  covering salvo, light ones shake most of them off. With four missiles more in it, not six, the good pilot wins 99, 99 and 97%, the average one 86, 78 and 82%, the average Ironclad 48, 35 and 42% and Mattock 43% at 8.
- **No warden keeps a site where it sails** (`placeWarden`, as where a great walker walks), and gunboats come as they did. Two in three of its oceans would have had one too. Flown to the last target by
  hands that leave the warship alone (64 flights with both, 64 with it alone), the time is the same, 33 to 81 s, and the mean damage taken 3 to 27% more; but one that turns on you beside the other is two fights at once.

**Its look** (`src/gen/divers/`: hull, works, and the three sides' in `index.js`; the sheet is `npm run round -- docs/mockups/diving-warship/diver.js <out>`):

- **The approved picture's ship, drawn as a warship to come, not a grey submarine:** long and low with a ram bow and one sweeping edge line, a raked tower in three tiers with lit slits, two gun
  houses with mass, lids that lift on arms over ribbed, burning vents, hydroplanes and a stern fin, five missile doors, layered plates, a number, salt and rust at the waterline. Every gun, mast and door is where
  the sim has it. The Hegemony's has horns and teeth, the Compact's a dome and a tail, the rogues' spikes and funnels. About 12,500 triangles near, 9,500 far.
- **The sea is most of it** (`src/render/diverwater.js`: one sheet over the water and four spouts, no more): its dark hull seen through the water where your eye would have it, its masts' white wake, the boil where it
  will rise (wide, and white a second or so before the sim's own boil, so that it is plain from 600 off well before the ship is), water running off its flanks, a white ring before each missile, the sea dark and swelling before a spout, its steam's reach torn up white on the water, and at the end oil and foam.
- **It is worn down before your eyes** (`src/render/diverview.js`): a gun house gone is a burning wreck; its hull opens at three quarters, a half and a quarter. Sunk, its back breaks and both ends rise, burning, and go under, its dark shape
  below with them.
- **No spray or steam of it is cut square by the sea:** smoke thins out as it comes down to the water (`effects.seaAt`, set only where a warship is), so its steam is one billow.
- **Its film:** `npm run film -- diverfight <out>`, 53 s.
- **Its sounds** (`src/audio/diver.js`, when in `diverear.js`): eighteen. What comes from under the sea is low and dull, what is in the air sharp. It pings while it hunts you from below, never over the boil.
- **Cost:** 7.0 to 7.6 ms a frame on High with it filling the view, 1.7 to 2.4 on Low (the Keep: 6.3 and 1.6). Its shape takes a quarter of a second to build, so it is built a slice
  at a time in the space over its ocean (`wantDiver`): the way down to a session's first warship had stopped for 550 ms, against 333 with none, and stops for 367.

## Built: the sky fortress's look

`src/gen/fortplan.js` is its shape as numbers (fans, guns, flak, rocket boxes, hatches, jaws, the beam's lens, core, solids, what it breaks into), `src/gen/forts/` its drawing (`hull.js`, `parts.js`, and the two
navies' cuts in `index.js`), `src/sim/fort.js` how it flies, lists, sinks and lays its guns, `src/render/fortview.js` its view. Its fight is
"Built: step 12" below. `npm run shot -- fortfight --gpu` (BIOMES=city,lava,gas) shows it; `npm run gpuframe -- --scenes fort,fortnone,forthurt,forthurtnone` what it costs.

- **The owner's pick, A, at a ship's finish.** From the side it was flat: it has a deep keel in steps now, a chin and a skeg, its beam gun hung under all of it, and a castle in three decks with great braces from it down to each
  fan. No flight deck on its back: what it launches leaves by its jaws.
- **One machine, two navies.** Every part is in the same place on both. The Hegemony's is faceted, plated and ribbed, with funnels and raked fins; the Compact's round and smooth, with a visor for a bridge, a raked sail for a tower,
  broad blunt tails, and blue only on its lips and braces.
- **What each part does:** the fans turn, tip to steer, and each shot out loses the outer half of its duct and burns. Two gone, it leans over them, sinks 90 in 9 seconds, and six plates under its keel fall open round the core.
  The jaws open to launch, and go dark once two of its fans are gone. The guns stay within their arcs. The rockets' lids lift, the hatches of its pair of missiles open, the beam's lens lights. As its core is worn down its hull opens in three places. Killed, it comes apart in
  seven pieces (bow, middle, stern, four fans), each burning out before the ground.
- **Amber is what to shoot:** round each standing fan, and the core once bare.
- **Cost:** 18,600 triangles at most near (the limit), about 11,500 past 620 away; one draw whole, two or three hurt. On High, over a city and filling the view, 7.4 ms a frame with it and 7.1 to 7.2 without, whole or hurt; on Low 0.1 to 0.3 more.
- **What two readers of its pictures said** (they saw nothing else): both knew it for a flying fortress that launches craft, and both would shoot the fans first. Both named the Avengers' Helicarrier, which four fans will always call up;
  the jaws, the castle on its middle line, the braces and the keel are what is its own. Their other faults (the two navies alike but for paint, thin guns, a clean black hole for a wreck, broad blue bands like a toy's) were put right after; they have not seen it since.

## Built: step 12, the sky fortress fights

`src/gen/fortloop.js` is which planet has one and the loop it drifts round, `src/sim/fortfight.js` its fight (what wakes it, its parts, its pay, its end), `src/sim/fortattacks.js` its attacks and what it launches, by
`miniturns.js` as the walkers and the warship. Tab+` over a city, lava or the gas giant brings it.

- **When and where:** half of the cities, lava worlds and gas giants with no convoy, from sector 5: of 150 planets of each at sector 8, 34% of all cities, 39% of lava worlds and 49% of gas giants (which have no convoys). It takes the
  warden's turn there: a free city had a warden in 53 of 100 and a lava world in 62, and now half of them have the fortress and the other half their warden as before. A gas giant had only its gunboats.
- **It hangs higher over bare ground than was asked for:** its keel 130 over it once it has sunk, not 40 (still 40 over whatever stands there). Over lava and the cloud there was no room to come up at the core, and 4 to 13 fights in 100 never
  ended: the pilot flew round it with nothing to hit. Of the 2,016 fights below none ran out of time.
- **Hurt badly, it answers:** as a fan goes, and for each quarter of its core, its flak, rockets and missiles are ready at once, for three seconds at whoever it can see, each still showing its whole sign first. Said once in the comms: "YOU HURT IT · NOW IT
  FIRES EVERYTHING". So the better you hit it, the more it answers.

**Departures from section 1:**

- **The flak** reaches 1500, not 950 (your rail reaches 1400), and is four shells about the ring's middle, 9 each (12 till it launched in numbers), not one of 13; it shows for 1 second, not 0.9, and rests 3.4. **The missiles** go for anybody past 450 as well as whoever is
  over its back, two pairs past there, 10 each, every 6 seconds; **its flak shot out, for anybody anywhere:** else a pilot who shot its guns out first had a safe ring from 150 to 520 off.
- **The rockets** hit for 14, not 11, and rest 6 seconds, not 4.5: fewer and heavier. With everything oftener instead, a good pilot spent the fight turning away and it lasted up to three minutes.
- **The beam** is for whoever is within 360 of its middle, not 260, and rests 3.4 seconds, not 4.2: coming up at the core you start from about there.
- **Its damage grows as the walkers' does,** not as a boss's.
- **240 a fan stands:** the average fight is 97 to 110 seconds.

How it goes (`tests/tools/fortfight.mjs`; share won, the middle win's lowest shield and hull, the middle fight's seconds; pulse; two fans, then the core):

| Pilot, ship | Sector 5 | Sector 8 | Sector 12 |
| --- | --- | --- | --- |
| Average, Wayfarer | 84%, 43%, 101 s | 76%, 30%, 110 s | 79%, 41%, 97 s |
| Good, Wayfarer | 98%, 52%, 108 s | 98%, 50%, 134 s | 94%, 48%, 150 s |
| Never dodges, Wayfarer: dies | 100%, 29 s | 100%, 28 s | 100%, 28 s |
| Average, Wayfarer, one wingman | 88%, 42%, 93 s | 67%, 42%, 103 s | 92%, 43%, 101 s |
| Good, Wayfarer, one wingman | 96%, 61%, 107 s | 98%, 55%, 134 s | 92%, 56%, 128 s |
| Average, Gunship | 92%, 40%, 97 s | 79%, 38%, 100 s | 81%, 34%, 96 s |
| Good, Gunship | 100%, 60%, 114 s | 98%, 53%, 150 s | 94%, 48%, 157 s |
| Average, Mattock | 40%, 29%, 72 s | 17%, 26%, 68 s | 29%, 33%, 66 s |
| Good, Mattock | 88%, 50%, 113 s | 79%, 47%, 127 s | 67%, 25%, 113 s |
| Average, Ironclad | 60%, 26%, 83 s | 40%, 25%, 72 s | 46%, 39%, 73 s |
| Good, Ironclad | 96%, 49%, 98 s | 94%, 45%, 116 s | 85%, 38%, 127 s |

96 fights a sector for the Wayfarer, 48 else, none of them part of the tuning. With three wingmen (flown as its launches still came 14 seconds apart, not 12): the average won 88, 77 and 79, the good one 96, 98 and 96. Before this build's balancing, at sectors 5, 8 and 12: who never dodges died in 75, 88 and 92 of 100; the average won 96, 83 and 88, falling to 58%; the good one 100, 96 and 96, falling to 67 to 80%.

- **The good pilot loses 2 to 6 in a hundred, not the 5 to 20 asked for,** as with the warship and for the same reason: what takes more of them takes it from the heavy ships first. With its flak every 2.8 seconds, 13 a shell, and a sign of 0.9 it still won 85 to 92,
  while the average Mattock was left 10 wins in 100 and the average Ironclad 25.
- **Who never dodges** dies nearly always, as at every other mini-boss (98 to 100 there), more than the 60 to 75 in 100 aimed at: what an average pilot must dodge half of cannot leave alive one who dodges nothing.
- **No safe spot:** circled at 40 places round it, whole, with one fan gone or two, it takes 0.7 to 6 whole shields and hulls a minute. With all seven guns shot out as well, 0.7 and more, but for one: tight under its keel it is 0.2 to 0.6
  with its fans whole (when its core is sealed), 0.4 to 1.1 with two gone.
- **The planet itself** (57 flights of an average pilot at its targets, 57 of a good one, each planet with the fortress gone, left alone, and woken all the while): left alone, the same (time 92 and 92 s, damage taken 252 and 252, never downed in
  79 and 81 of 100). Woken, and not fought, the damage doubles (555; never downed in 53 of 100; the good one 82, from 96). It forgets you 900 off.
- **Cost:** on High 7.3 ms a frame with it filling the view against 7.4 without, hurt and burning 7.2 against 7.1; on Low 2.4 and 2.2 (the limit on High is 12).
- **Its film:** `npm run film -- fortfight <out> --mb 12`, 50 s.

## Built: what the sky fortress launches

`src/sim/fortlaunch.js`: what it carries (`CARRIES`, `launchesFrom`), when (`LAUNCH`) and how it leaves (`createDeck`). Drawn from the fight's own seed, each as it is needed; every kind its sector may bring is asked for before the fight (`render/raidersahead.js`).

- **Its first eight launches are of 2 to 6.** Sectors 5 and 6: 2 to 4 ships; 7 and 8: 2 to 5; 9: 3 to 5; from 10: 3 to 6. At least two kinds in three ships or more, never the same mix twice running.
- **It does not run out.** *(Owner, 28 December, asked whether it should keep launching until its core is destroyed, in smaller groups after the eighth launch: "And yes to airship.")* From the ninth on it launches twos, and from sector 9, where its least is three, twos and threes,
  of the same kinds by the same rules, one every 12 seconds: about the size and the pause the fight was first balanced with (two at a time, twelve seconds apart). The most in the air at once stays as it is, and a launch still waits for room.
- **Its kinds:** darts, strafers, snipers, and at the most one odd one a launch: a rammer, from sector 6 a buzzsaw, from 9 a pulse drone. Each in its own navy's build.
- **What it does not carry:** a minelayer or a frigate (36 fights a sector: a minelayer's mines cost you about 40 each and a frigate's missiles 110, a dart 5, a strafer 6; with both aboard the average pilot won 6 to 25 in 36),
  a shield drone (it would shelter the fans), a gunboat or a navy's own frigate (too wide for the jaws beside another), a grazer (it keeps to the ground).
- **Down two rails** from behind the black wall of its hangar, a row of two every 0.8 seconds, each flown by the fortress till it is 18 clear of its bow. The jaws stand open and lit till the last is out.
- **When:** the first 3 seconds after you wake it, then every 8 (it was 12), each once there is room for all of it: 6 of its own in the air at the most, 7 from sector 10 (with 8 the average Mattock won 26, 8 and 21 in 100, for 33, 17 and 24 before), and the game's own limit of 8 enemies still holds, those on the rails among them. A launch that waits is not lost.
  A shorter pause cost the average pilot nothing that could be measured: what holds a launch up is that the last one still flies.
- **Two fans gone, it launches no more,** as before: its core is under its plates till then, so whoever goes for the core stops the launches on the way, and has earned it. Those on the rails get out, the rest stay aboard. The core gone, whatever is on the rails burns with it.
- **Pay:** the first two of each launch pay, up to eight ships a fight, as its eight did: the first four launches have paid them all. The rest, and so all it launches past its eighth, pay and drop nothing, leave the combo as it was, and, a rogue's, wear no bounty ring.
- **In the comms:** one line a launch ("FOUR COMING OUT OF ITS BOW"); in the ninth's place, once, "IT WON'T STOP TILL TWO FANS ARE GONE" (not "go for its core": that cannot be hit before); and with its second fan "IT LAUNCHES NO MORE · ITS CORE IS BARE, UNDER IT", where it said it was sinking, which you see.

How it goes (`tests/tools/fortfight.mjs`, as the table of step 12: share won, the middle win's lowest shield and hull, the middle fight's seconds; before it, where flown on the same fights, the share won with two at a time):

| Pilot, ship | Sector 5 | Sector 8 | Sector 12 |
| --- | --- | --- | --- |
| Average, Wayfarer | 86% (83), 42%, 102 s | 83% (80), 35%, 109 s | 86% (85), 40%, 106 s |
| Good, Wayfarer | 96%, 54%, 121 s | 97%, 52%, 143 s | 93%, 45%, 152 s |
| Never dodges, Wayfarer: dies | 99%, 32 s | 100%, 29 s | 100%, 28 s |
| Average, Mattock | 35% (33), 32%, 74 s | 17% (17), 19%, 73 s | 28% (24), 23%, 76 s |
| Good, Mattock | 89% (90), 45%, 106 s | 80% (81), 40%, 109 s | 66% (73), 35%, 130 s |
| Average, Ironclad | 54%, 30%, 76 s | 46%, 35%, 82 s | 31%, 27%, 55 s |
| Good, Ironclad | 100%, 56%, 104 s | 90%, 47%, 121 s | 81%, 43%, 124 s |
| Average, Gunship | 85%, 43%, 101 s | 81%, 39%, 113 s | 75%, 43%, 91 s |
| Good, Gunship | 96%, 61%, 119 s | 98%, 54%, 128 s | 92%, 47%, 145 s |
| Average, Wayfarer, three wingmen | 88%, 48%, 91 s | 90%, 33%, 116 s | 90%, 33%, 107 s |
| Good, Wayfarer, three wingmen | 100%, 53%, 119 s | 96%, 52%, 108 s | 96%, 43%, 138 s |

96 fights a sector for the Wayfarer and the Mattock, 48 else. The pause and the number up were tried first, then what comes, last its own fire:

- **Its flak hits for 9, not 12,** for the Mattock's sake; its guns are as they were (at 5 and at 5.5 the same share won).
- **How many launches a fight sees:** 1.3 to 2.1, some 5 ships, 4 to 5 of them up at once (before: 1.9 and 3.6). The scripted pilots have two fans out in half a minute and shoot at half of what flies at them. Who shoots down what it launches and leaves its fans alone meets 6 to 7 launches, 21 to 29 ships, in two and a half minutes.
- **Since it does not run out,** the three pilots' fights at the fans, 96 a sector at 5, 8 and 12, are the same in every figure: none lasts to a ninth launch. Who leaves its fans alone for four minutes (48 fights a sector) is not ended by it, no more than before (0 to 4% died, 0 to 4% before), but has more to shoot at for nothing:

  | Leaves the fans alone, 240 s | Launches met, before and now (5, 8, 12) | Ships met | Credits |
  | --- | --- | --- | --- |
  | Average, Wayfarer | 6.6, 6.6, 6.8; now 12.7, 9.6, 7.8 | 19, 23, 31; now 31, 28, 34 | 137, 148, 162; now the same |
  | Good, Wayfarer | 7.5, 7.5, 7.8; now 17.0, 16.6, 11.6 | 22, 26, 36; now 41, 44, 46 | 171, 175, 171; now 185, 181, 171 |

  The few credits more are the share of a fan hit by chance while shooting at what flies past it; no ship after the eighth launch paid.
- **Pay of a won fight** in sectors 5, 8 and 12: 265, 431 and 664 credits, a rogue's bounties among them; 247, 420 and 656 before, without those. **Who only farms its launches** for 150 seconds: 147, 162 and 155 credits; 143, 168 and 154 before.
- **Cost:** on High over a city 7.8 ms a frame with eight ships of its kinds before your nose, as measured before the limit was 6 and 7, 7.8 with none; on Low 2.6 and 2.6. With six (`fortships`), on a busy computer, 9.1 and 8.5.
- **Its film:** `npm run film -- fortlaunch <out> --mb 12`, 31 s.

## Built: step 15, the forest's look

Built first as a debug planet: L goes round to it after the alien world. `src/sim/world.js` is untouched.
`npm run film -- forest`, `npm run shot -- forest`. The owner had said of new planets: "Make it feel somewhat livelier? Right now they all feel like dead rocks."

- **The ground** (`src/gen/terrain.js`): peaks to about 170 over the floors, half a rocky world's, of grey rock cut by gullies and standing in ledges 34 apart, green and wooded
  where they are level; wide floors; a river on three planets in four (ruins on the rest). Its sun stands 18 to 32 degrees up (elsewhere 25 to 60), which costs nothing.
- **The wood** (`src/gen/woods.js`, `src/render/forest/wood.js`): one draw of one 41-triangle shape in three forms, fir, broad crown and dead trunk. It stands in stands: old ones
  tall and dark, young ones low and light; about one tree in seven is golden, in groves; dead trunks gather; some clearings are in flower. **It thins round you**: from 1,000 off to
  1,600 there are fewer and fewer, the second half of them (High alone) between 540 and 1,000, each growing from nothing deep in the haze. Homes within 1,200 of where you land are found before it is planted, so no tree near you is cut for one. It keeps off targets, roads, landmarks, homes
  and water. **Only looked at:** your ship, shots and sight go through it, and the sim knows nothing of a tree. Needles fly, green or gold, where you brush a crown.
- **The mist** lies in banks in the valleys and is lit through towards the sun. It is worked out at the corners of what stands in it, so it is no layer; nothing that fights you wears it.
- **Who lives there:** rocky's herds, hamlets and convoys, birds in the crowns, and a saw yard: a truck goes out empty along its road and comes home with logs, under a fire tower.
- **The landmark** is the elder, a tree many times the height of the rest, with a lookout round it, solid as it is drawn. **Rocky's wreck is the other: they share it.**
- **From orbit:** broad dark woods, open country, bare heights, lakes, rivers, a few clouds.

**Its place in a run came after:** see "the forest's place in a run". Mist hides nothing from anyone: it is the look of the hazard section 3 speaks of, not the hazard.

**Frame cost**, M2 Pro, 1728 by 1000 at double density, `gpuframe`, best of 7, beside a rocky world from the same heights:

| | High, rocky / forest | Low, rocky / forest |
|---|---|---|
| 40 up | 5.5 / 5.6 | 1.2 / 1.4 |
| 220 up | 5.7 / 6.1 | 1.3 / 1.5 |
| A site's fight | 6.5 / 6.3 | 1.7 / 1.7 |

The limit is 12.

**Loading**, `node tests/tools/planetload.mjs <build> <build> --forest --each`, best of 4 on five planets with other builds running: 431 ms on the mean against a rocky world's 443. It was half as long again at first. What brought it down: the
valley floors ask for no hills; one map of the drawn ground (`drawnGround`) serves the chunks, the trees and the herds; half as many rock stacks are tried for.

**Rulings:** the wood stays as thick as it is for its few tenths of a millisecond; a target's open way is looked along twice as finely here, for a ledge's crest is narrow; the ledges make a height differ from the drawn ground by up to some 20 at an edge (a rocky world's by up to 100), so a tree
stands on the ground as drawn; loose stones and tufts do not, and one may hang a little over a ledge's edge, as on every planet.

## Built: step 15, the forest's place in a run

From sector 3 one planet in eight of the wild kinds is a forest: from sector 5, of those the gas giant's draw has left. The draw is the last of all, from a fork of its own
(`src/gen/scene.js`), and `tests/gasgiant.test.js` holds every other planet of 1,200 sectors to what it was, by digests made with the code before it (those the draw turns left out). The ball in space, the way down, the map's symbol
("Forest world"), the card (PLANET · FOREST), the log and the comms ("Forest surface") had their words from the look. `npm run film -- forest-run`, `npm run shot -- forest-card`.

- **What came to it:** the three great walkers (a beat for each on 60 planets of 60 tried, where rocky has one on 40 to 52), convoys, wardens, grazers, sites, the battle of two armies.
- **What stays off it:** the airfield, for now (the coordinating session's ruling; its strip takes rocky, desert and ice); the diving warship, which wants a sea; the sky fortress, which hangs over cities, lava
  and gas giants. The canyon run is no layout of its, as its hills have no canyons.
- **Its hazard is rocky's rockfall**, not the low mist of section 3: the nearest there is. Its cliffs are fewer, so boulders fall about a third as often. The mist is only looked at. A mist that hides would be a rule of its own, and a gentler planet.
- **Nothing drives through a tree.** Convoys and rigs did not. In a battle of two armies vehicles did, on 5 planets of 40: the strip's wide side was never kept clear, on any planet. `fieldClearings` now covers it, and a hull's room more. No run has such a battle yet.
- **Under the trees:** from 300 off and 30 up a crown stands in the way of 22 lines in 100 to a target or gun, 8 at 60 up, 3 at 100 (a hill in 23, 16 and 10). Shots go through crowns, and the marks show through them.
- **No night:** no planet of a run has one; suns only stand higher or lower.

**Difficulty**, scripted hands (`surfacefight`), sectors 8 and 12 together, 48 flights each. Damage is the median; hulls and crashes are a flight's mean.

| | Rocky | Forest | Ice | Desert |
|---|---|---|---|---|
| Weak: time / damage | 184 s / 397 | 179 / 596 | 175 / 724 | 186 / 639 |
| Weak: hulls emptied / crashes | 1.00 / 0.52 | 2.48 (one flight in particular; ±1.33) / 0.04 | 1.50 / 0.02 | 1.21 / 0.21 |
| Average: time / damage | 143 s / 286 | 128 / 453 | 130 / 528 | 123 / 394 |
| Average: hulls emptied / crashes | 0.23 / 0.58 | 0.58 / 0.04 | 0.83 / 0.00 | 0.48 / 0.21 |

So it is as hard as ice and desert, and **not level with rocky**: about half as much damage again, though a pilot flies into its hills a tenth as often. It has the same guns: from 40 and 90 up a gun has a clear line to 82 places in 100 round it,
against 60 on rocky, 73 on desert and 92 on ice. Its hills are half as high, by design. No number was moved to hide that: fewer guns here, or higher hills, would be the way if it should be as gentle as rocky.

**The great walkers** (`walkerfight`, average hands, share won, forest beside desert): the siege gun 90 and 89 in 100 at sectors 5 and 12, against 79 and 73 on desert and 91 and 91 on ice (360 fights each);
the Keep 79 and 77 at sectors 5 and 8 against 78 and 83; the gantry 83 and 73 against 82 and 80 (120 each). The limits are 60 to 90, flown on desert and ice together (the gantry's on desert and rocky); on the forest alone the siege gun stands at the top one, as on ice.

**Frame**, M2 Pro, 1728 by 1000 at double density, `gpuframe`, best of 5, High then Low, rocky / forest: a site's fight 6.8 / 6.5, then 1.8 / 1.8; 40 up 5.7 / 5.9, then 1.3 / 1.5; 220 up 6.2 / 6.3, then 1.5 / 1.6. The limit is 12.
Loading is the look's: nothing here adds to it.
