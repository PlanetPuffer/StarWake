# The dead ship: a huge wreck adrift that you can fly and fight inside

Status: **approved by the owner on 2026-12-24** ("Sure to dead ship"), all four steps built (see the "Built" sections); the owner's words of the same day on what is inside are in the last. Pictures: `docs/mockups/dead-ship/`.
Marks: *(Owner)* said so, *(Proposal)* mine to be changed.

**How I read the owner.** Offered "fight inside a giant dead ship", they answered (2026-12-23): "can be something floating
in space?" I take that as **yes, but not a place of its own**: a huge wreck drifting in an ordinary sector, which you may
fly into, fight in and leave as you like, or never enter. No loading, no door, no mission. If they meant something else,
this is the line to correct.

## What it is

An old capital of nobody's navy, long dead (`1-outside.jpg`): about 800 long, 210 across and 150 high, so your ship is a
speck beside it. Its back is broken and its after part hangs off at an angle. It is cold grey, with a few pale lamps
still lit and one amber light deep inside, which you can see through its torn roof from outside: that is what draws you in.

Inside (`2-inside.jpg`) it is halls, tight ways and open ribs, one after another, with sky in view from each of them so
you never feel lost.

## Decisions *(Proposal)*

| | |
|---|---|
| **Size of the ways** | Halls about 185 wide and 125 high inside. The tightest way is **58 wide and 52 high**. The biggest player ship is about 8 across, and the camera sits 11 behind and 3 above it. |
| **Ways in** | Bow, stern, the gap where its back broke, a torn roof, an open side, bare ribs: at least six. |
| **Never two the same** | Nine pieces in a drawn order, some flipped, the break before or after the middle, the tight way at a drawn height and side. Two tight pieces never touch. 40 seeds gave 40 different ships. |
| **Light** | Sun through the holes, falling in patches, worked out once as the sector is built. It is laid so its torn roof faces the sun. Grey throughout: amber means one thing only, the find. |
| **What is worth finding** | *(The owner's floating crates took its place: see step 4's "Built")* A strongbox on the dead reactor in the middle hall. Shoot it open and it gives one consumable, as a supply drop does. Once a ship, and it does not wait on the waves. |
| **Why go in during a fight** | Walls stop shots and break locks and missiles, and a pack has to follow you in a line through the tight way. |
| **Why not stay** | Your shield recharges at half speed inside (as in an ion storm), and enemies come in from both ends and through the roof. |
| **Do they follow you?** | Fighters do. Gunboats and anything larger wait outside at the holes. |
| **Where** | *(Now about half of runs, and past a Snare too: see step 4's "Built")* From sector 3, about one in six ordinary solo sectors, one in three of the wreck fields; one a sector at most. Not in boss, squadron, raid, battle, duel or planet sectors, or with a Snare. |
| **Its place** | At least 300 clear of where you arrive, the rocks kept out of it and 80 round it. It does not move or break. |

No new button, and one line on screen, once a run, as you first go in: **DEAD SHIP · SHIELD RECHARGE HALVED**.

## Can enemies fly in it?

Tried in the sim: you are led to and fro through the wreck, never firing, for two minutes, eight seeds a sector, against
a sector's own waves. The same flight in open space is beside it.

| Sector | Today's steering: died on its walls | With a guide: on its walls | Open space |
|---|---|---|---|
| 4 | 42 of 77 | 9 of 77 | 0 of 75 |
| 8 | 45 of 96 | 3 of 81 | 0 of 75 |
| 12 | 50 of 94 | 5 of 76 | 0 of 69 |

Longest any was stuck in it with the guide: 1.4 s. They spent about three quarters of their time in or at the wreck with it, a
sixth to a fifth without.

- **They do not get stuck, they crash.** Today's pilots feel a wall only as they are about to hit it, and in here that
  is too late. Left so, the wreck would clear the sector for you, so it cannot ship on today's steering.
- **A small guide fixes most of it.** 46 points in its ways and outside its holes, with the next one toward any other
  looked up; a quarter-second look for whether the way is clear; slower inside; braking into turns. The table is a first
  rough version: sectors 4 and 12 still miss the limit below.
- **To the build:** no more wall deaths than 1 in 20 of a sector's enemies, and none stuck for over 3 seconds.

## One plan

`deadShip(seed)` gives the pieces, their solids (111 boxes; the capitals have 47 to 65) and the points of the guide. The sim collides with
those boxes, the picture is plated onto them, and the light is worked out against them. What looks open is open.

## Budget

| | Measured on the scratch branch |
|---|---|
| GPU, High, ratio 2, 1728x1000 | From outside 5.7 ms with it, 5.3 without; close by 5.9 and 5.6; inside 8.0 and 7.9. The budget is 12. |
| Drawing | 107,000 triangles in 2 draws, no new lights, no shadows |
| A step of the sim | 0.11 to 0.26 ms with it and the guide, 0.05 to 0.06 in open space (a step is 16.7 ms) |
| Building | 0.76 s, nearly all of it the light: about 1.6 s more tunnel at the jump's 8 ms a frame |

The last is the one to improve: work the light out in a worker, or at half the detail and finish it after you arrive.
The machine was busy with other builds during all of these, so they are rough and likely high.

## Build plan

1. **The plan and the solids.** `deadShip(seed)`, placed in a sector, rocks kept out, a plain picture. *Tests:* over
   many seeds, 20 clear on the line through it, sky in view from every piece, six ways in, orders differ; shots and missiles stop on it.
2. **The guide.** *Tests:* the two limits above, by sector and side; no change to any fight without a wreck (`simtrace`).
3. **The picture and the light**, built in steps behind the tunnel, with a Low version. *Checks:* `gpuframe`, `jumpframes`, `shot`.
4. **What it does to the fight:** the strongbox (its guns and crates instead: see "Built"), the halved recharge, big ships waiting outside, the camera kept out of
   the walls. *Tests:* scripted hands who camp in it against hands who do not: camping never clears a sector faster or
   costs less hull; the difficulty bands hold unchanged.

Version: a minor bump when it ships.

## Not measured

- Anything a person flew. Above all, whether the tight way feels thrilling or just annoying.
- The camera near a wall. In the middle of the tightest way it has room all round; within about 12 of a wall it would
  pass into it, and nothing stops that yet.
- Whether fighting in it is easier or harder. In the test you did not shoot, and the halved recharge was not in it.
- Bloom creatures, your wing and a brood inside it, and Low quality.

## Settled with the owner (2026-12-24)

Each pick stands.

1. **Is this the reading you meant:** a wreck in an ordinary sector that you may ignore? My pick: yes.
2. **What should be inside?** My pick: one consumable. The other way is a rare part for the dock, worth more but slower to feel.
3. **How often?** My pick: about one in six ordinary sectors, so it stays an event. As that came to 12% of a navy pilot's runs (see "Built"
   below), the owner was asked again and agreed to **about half of runs to sector 10**, for step 4 to reach.

## Built: the plan and the solids (step 1, `dead-ship-one`, 2026-12-24)

The wreck stands in the sim and can be flown through. No run had one until step 4; it also comes by the debug key **Tab+D** (this sector again with one, and again
without), `starwake.jumpToSector(n, { deadShip: true, ... })` or `npm run shot -- dead-ship`.

**As designed:** `deadShip(seed)` (`src/gen/deadshipplan.js`) gives nine pieces in a drawn order, 111 boxes, about
1,025 from the tip of its jaw to its engines, with the line through it and its ways in; the picture is those boxes, painted. It is one more of `sim.solidHulls`, as the
capitals and the Snare are, so ships, shots, beams and missiles meet it by the code there was. It holds still.

| Over 1,000 seeds | |
|---|---|
| Least room on the line through it | 21.6 (the test holds 20) |
| Ways in | 9: bow, stern, the break, two roofs and the hall's, a side, two through the ribs; the narrowest lets a ball 21 in radius through |
| Sky in view from the middle of any way (150 seeds) | 2.5% of all round, at least, in the tight pieces |
| Different ships | every one: 16 orders of the pieces, 963 with the torn sides and the break counted, and the tight ways lie elsewhere in each |

**Rulings:**

- **Where it lies:** ahead of you if it can, 300 to 600 from where you arrive to its hull, 150 clear of a planet or a
  star's heat. It had a place in all of 1,500 sectors, 300 of each kind, and was ahead of you in nine of ten.
- **Its torn roof faces the sun,** so it often lies tilted to you.
- **The field:** a rock, derelict or hulk in it or within 80 is left out (a twentieth of a field, on average); a hulk goes whole.
- **No enemy spawns within 80 of its walls,** which puts every one outside it, and no gate opens in it.
- **Which sectors** (`deadShipAt` in `src/sim/run.js`): read as the table has it, one in six (one in three of the wreck
  fields) *of the sectors that may have one*: no boss, no Snare on the way, and none the Bloom holds, which I added.

**For step 4, the owner's to settle: how often.** Those exclusions leave few sectors. Over 300 modelled runs to sector 10 with the
switch on, a run meets 0.13 wrecks flying for a navy (12% of runs) and 0.27 unaligned (24%): one in 30 to 50 ordinary
sectors, squadron ones counted, not one in six. (The draw is a sector's, not a card's: all the cards of one route share it.) Sectors with a boss would have to allow it, or its odds rise a good deal.

**Checked:** its cost is about 0.02 ms a step, sector 12's fight round you as you sit in the middle hall (a rough figure:
the machine was very busy).

**Not built, for the later steps:** enemies still fly on today's steering and will crash in it (step 2); no light, plates or
strongbox; locks are not broken by its walls; the camera passes into a wall near it; the shield recharges as anywhere.
A phase blink inside it can end in a wall, and a beacon's wing arrives 60 behind you, wall or not (7 of 120 in one); both are
pushed out unhurt (see the backlog).

## Built: the guide (step 2, `dead-ship-two`, 2026-12-24)

Enemies fly through it after you. Still in no run (`DEAD_SHIPS_OUT` is off).

**How:** `src/sim/wreckguide.js` stands between what a ship's own mind asks for and its controls, near the wreck only. With
a clear course and what it is after in sight, a ship flies as it likes. Otherwise it is led to the next of 50 points on the
shortest way there. Near walls it goes no faster than it can turn or stop. A sector without a wreck has no guide.

**The two limits hold in every set-up flown.** You are led to and fro through it at 60, never firing, against a sector's own
waves: 8 seeds each of 117 set-ups (sectors 3 to 15; each navy, the Bloom, unaligned; open, rival and border space; five
kinds of field; also you at 120, holding still in the middle hall, with a wing, and against a rival flight of four).

| | Limit | Worst set-up | All of it |
|---|---|---|---|
| Dead on its walls | 1 in 20 (5%) | 2.5% (corona, sector 12) | 235 of 40,516 (0.6%) |
| Stuck | 3 s | 2.2 s (a jelly) | |

Without the guide 32% to 41% died on its walls (sectors 4, 8 and 12).

**Is it a place to be safe in?** What lands on you a second, sectors 4, 8 and 12 in a rival's space:

| | In the wreck | The same in open space |
|---|---|---|
| Flying through, the waves after you | 1.61 | 2.05 |
| Holding in the middle hall, the waves after you | 2.03 | 3.59 |
| Flying through, a rival flight of four after you | 1.88 | 3.46 |

So it is a fight, but its walls are still cover: a little over half as much lands on you if you hold in the middle, or with a rival flight after you. **For step 4:**
the halved recharge has to make up for that, and its camping test has to say so.

**Rulings:**

- **Every ship is guided:** raiders, creatures, rival pilots, your wing and your brood. Big ships go in as well until step 4
  has them wait outside.
- **A ship holds its fire while a wall hides what it is after.** A pilot with no foe still fires at what crosses its nose.
- **Boost:** it needs a second of clear course. A ship being led does not boost, or needlefins dash into the walls; a pilot
  may, to keep up or to shake a leech off.
- **"Stuck" is counted only at a wall or while being led.** Barbshells, scavengers and jellies stand off you by choice, in
  open space too, for up to 46 s.
- **50 points,** not 46: the tight ways have one at each end, and there are more round the outside.

**Cost:** 0.11 to 0.12 ms a step against 0.04 in open space, on a quiet machine; 2 ms, once, to build (8 at worst).

**Known:**

- A wingman takes longer to shake a leech off in here: 0.5 to 2.9 s in seven of eight tries, 9.4 in one; 0.5 in open space.
- A led ship does not steer round rocks. The field is kept 80 clear of the wreck, and one of about 620 died on one.
- Close calls (`src/sim/closecall.js`) count its walls, as any big hull's: skimming them pays you a little boost.

## Built: the picture and the light (step 3, `dead-ship-three`, 2026-12-24)

Tab+D now shows the ship of the approved pictures. Still in no run (`DEAD_SHIPS_OUT` is off).

**The hull** (`src/render/deadshiphull.js`): every box the sim collides with is plated, ribbed and torn at its open edges, on
the plan's own numbers. A test looks at it from hundreds of places, in it and out: nothing hangs where nothing is solid,
walls are where they look, nothing solid-looking stands over 6 off a wall, and nothing at all comes within 15 of the line
through it. Only thin torn struts, cables and the mast stand farther out, and shots pass them.

**The light** (`src/render/deadshiplight.js`), all worked out once, no lights added to the scene:

- **The sun** is a depth map, drawn once from its side as the sector loads. The try-out worked it out a corner at a time; this gives
  its patches sharp edges, with the shadows of the ribs and torn struts in them.
- **The sky, and what sunlit walls throw back,** is worked out on a grid of points 13 apart, against the same boxes the sim has.
- **A few pale lamps:** two in a hall, three in a tight way. One dead window band, on the bridge.
- **No face is black:** the least light any has is a fixed share of its paint.

| | |
|---|---|
| GPU a frame, High, ratio 2, 1728x1000 | 5.5 ms with all of it in view, 5.3 close by, 5.2 inside; the plain boxes before: 5.0, 4.9, 4.9. The budget is 12 |
| The same, Low | 2.1, 1.1 and 1.0 ms; before: 1.8, 0.9 and 0.8 |
| Drawing | about 117,000 triangles, 9 pieces that are each left out when out of view |
| Building it, in the jump | about 0.1 s of work in steps of a few ms, on a busy machine; 0.76 s in the try-out |
| Its light, as you drop in | about 0.15 s of work, 3 ms a frame, done as the drop ends |
| The jump | 18 jumps to a sector with one, nine on High and nine on Low: one frame lost in all, and the build without it loses one in the same jump |

**Rulings:**

- **The light is finished after you arrive, with no worker.** It is five times cheaper than the try-out's, so it fits in the
  drop. Until it is done each face has a guess: bright if it looks outward, dim if not. All of it within the jump held the white
  light 0.1 to 0.3 s longer on a busy machine.
- **The amber light is on the dead reactor's head,** four lamps flush with it, not on a strongbox: a box you could not shoot
  would be a lie, and the strongbox is step 4's. It can stand in that light.
- **Low** leaves out the pipes, cables and torn struts (a third of the triangles), though not their shadows. High leaves them out past 650.
- **The jaw is narrower and the engines blunter** than in the approved picture, as the solids are: there, they stood 16 past them.
- **Its paint is cold grey, but an orange star makes it warm,** as it does everything else in the sector.

**Checked:** `gpuframe` (scenes `wreck`, `wrecknear`, `wreckin`), `jumpframes --wreck` (every plain space sector jumped to has one), `shot -- dead-ship`.

**Known:** the camera still passes into a wall near it (step 4). Ships in there take the sun as if there were no walls, so
a fighter stays bright in the shade: kept, since you have to see it.

## Built: its guns and crates, and into runs (step 4, `dead-ship-four`, 2026-12-24)

**The owner, 2026-12-24,** in place of the strongbox: "For the dead ship, throw some internal defended in there so it's not a
safe flight. We can have some consumable floating in there for the user to fly in, shoot, and drop for us to touch and collect."
And on how often: about half of runs.

What is in it is `src/sim/wreckinside.js`, by the wreck's seed; drawn by `src/render/wreckinside.js`.

- **Its guns:** five to seven, on the walls, floor and roof of its four kinds of hall, one at least in nearly every one. None within 40 of a way
  in, nor within 26 of the line through it (its radius is 4, so 22 stay clear). One sleeps until someone is within 170 and in sight;
  then a growl, and its red eye flickers on as it turns: 1.1 s at least. It fires five bolts in half a second, its barrel still
  from a third of a second before the first, so a ship that turns as the eye brightens is missed; then it rests 1.4 s. After 6 s with nobody it goes
  dark. It fires at whoever is nearest that its bolts can hurt: you, your wing, your pursuers (not a bounty's ace, nor a boss's own). Shot, it stays broken; nobody is paid for it, nor for what it kills.
- **Its crates:** two or three, one always in the middle hall, by a wall and off the line, each with a small amber lamp. They
  break to your fire alone and let go of one consumable, drawn as every found one is (`supplyKind`), which is a pickup like any other. With
  full racks a pickup does what it always did.
- **Your shield recharges at half speed inside it;** yours only. The comms say so once a sector, as you come within 260: "Dead
  warship near. Its guns still work, and your shield recharges at half speed inside."
- **Big ships stay out:** a Gunboat and any role as big (a Tether, a Reaver, a Mimic) take its halls as filled in, so they go round it to
  the hole nearest you and fire in when they see you. A Reaver and a Mimic stand there; a Gunboat and a Tether cannot stand still, so they nose
  in, come about and nose in again. Pilots go in whatever they fly.
- **The camera** is drawn in at once where a wall stands between it and your ship, and let back out slowly. Within 4.5 of the ship
  it would be in it, so the ship is not drawn (under 1% of a flight through).
- **A phase blink** counts big hulls as walls, a capital's too.

| One flight through, nobody else there, 60 seeds | Past the guns: shield and hull lost (worst) | Shooting them (worst) | Guns broken, of 6 | Consumables, of 2.6 |
|---|---|---|---|---|
| Weak, a stock ship, sector 4 | 60% (100%), 1 of 60 died | 45% (101%), 1 died | 3.5 | 1.4 |
| Average, sector 4 | 22% (46%) | 22% (80%) | 4.3 | 1.9 |
| Good, sector 4 | 13% (26%) | 15% (54%) | 4.5 | 2.1 |
| Weak, a stock ship, sector 8 | 66% (103%), 2 died | 62% (138%), 3 died | 3.0 | 1.4 |
| Average, sector 8 | 24% (51%) | 25% (60%) | 4.2 | 1.8 |
| Good, sector 8 | 14% (29%) | 16% (57%) | 4.5 | 2.1 |

An average or a good pilot loses shield and hardly ever hull. In a real sector whoever follows you in adds to it, and is shot at too.

**Camping in it does not pay.** A whole sector fought from its middle hall, never leaving, with its guns broken beforehand (the best it could be),
beside the same hands fighting out round it, and with no wreck there; 12 seeds, 400 s at most, hull made good all the while:

| | No wreck: cleared, lost (full ships a wave) | Out round it | From its middle hall |
|---|---|---|---|
| Average, sector 4 | 5 of 12, 1.43 | 7 of 12, 1.52 | 0 of 12, 1.58 |
| Good, sector 4 | 8 of 12, 0.96 | 10 of 12, 0.66 | 0 of 12, 1.13 |
| Average, sector 8 | 2 of 12, 1.81 | 3 of 12, 1.60 | 0 of 12, 2.92 |
| Good, sector 8 | 7 of 12, 1.42 | 6 of 12, 1.62 | 0 of 12, 1.94 |

So who stays out of it is as well off as today.

**How often:** `deadShipAt` draws by whose pilot flies: 60% of the sectors that may have one for a navy's, 25% with no side, 26%
for the Bloom's, and 1.6 times that in a wreck field. A Snare on the way no longer rules one out: you find it once you are out. That lets
in sectors no event can come to. The events' odds rise a little to make up for the sectors a wreck takes.

| Of 400 runs to sector 10 | A dead ship | A flare, before and now | A comet, before and now |
|---|---|---|---|
| A navy's pilot | 50.3% | 22.0%, 22.8% | 27.0%, 27.0% |
| No side | 49.3% | 26.3%, 25.8% | 24.3%, 25.0% |
| The Bloom's | 49.8% | 25.0%, 25.5% | 27.3%, 26.8% |

**Chased through it** (compact, sectors 4, 8 and 12, three spaces, belt and wreck field, 5 seeds each): 0 to 1.5% of a sector's enemies die on its walls (limit 5%),
the longest any is stuck is 1.7 s (limit 3 s), and a step costs 0.07 to 0.11 ms with the fight in it.

**Rulings:**

- **The one switch, `DEAD_SHIPS_OUT`, is gone** now that it has nothing left to hold back.
- **The line is said once a sector, not once a run,** in the comms and not as a card, as events are. It is the warning.
- **The amber light on the reactor stays,** and amber still means the find: the crates' lamps are amber, so the guns' eyes are red.
- **Most crates can be seen from some spot outside.** The halls have so many holes that two crates in three have a clear line from 60 past at
  least one. Each drifts where the fewest look onto it: from 180 out, 0.7 of them on average, as a point of light.
- **A weak pilot in a stock ship can die in there:** 1 to 3 flights in 60. An average or a good one never did. Softer guns would leave those two nothing to fear.
- **An enemy's bolts break the guns too,** but its missiles only stop on them, as on any derelict.

**Known:** its walls do not break locks (the table above says they do); a beacon's wing can still arrive in a wall (see the backlog). Nobody has
flown it.
