# The prison barge: the rogues' boss

Status: design approved on its film (29 Dec 2026); PRs 1 to 5 built (see Built). The film's design is `docs/mockups/rogue-boss/barge-sheet.js`.

## 1. The owner's words

- "I like the prison ship concept." "Keep it mind this is a prison ship adapted for rogue as they took it over [...] we can have a
  beam that freezes our ship from moving when it lands." "Rocket with drums - I like as a turret design for this ship."
- "we want to make it seem repeatable. If we have named inmates with set abilities, it's not gonna work."
- "Sure we can have riot line as a wave of its defenders, we can also have a few elites flying out too as another wave."
- "I like the barge too. Any additional ways it attacks you can think of?"
- "I do kind of like the prison barge's attack. Make sure the freezing beam doesn't shoot out of the wrong place (watch for the ship
  itself)."

Turned down, never to come back: cages or walls thrown, searchlights, named inmates, old security, frozen rockets, shackles, tear gas,
a ram, stealing, tag, shuttles.

## 2. The ship

Two armoured cell blocks side by side, a yard between, her stern joining them. 850 units long: shorter than any
capital ship (880 to 900), heavy to turn. No shield; her hull can be hurt from anywhere from the start, so any weapon in any order wins.

| Part | Where | Shot off |
| --- | --- | --- |
| Three rocket drums | two on the blocks' roofs, one hanging under the yard | no more rockets from that one |
| The holding beam's emitter | on a tower at her stern, over her own gantries | no more beams |
| Nine scrap guns, in three banks | at the bow, across the head of the yard | a third less in every blast |

Fuel drums stand in the yard (on the film, parked shuttles: turned down). The small roof guns are drawn and do not fire, as on the film.

## 3. How her lines of fire work

Every shot leaves its own mouth, wherever that is as the ship and the part turn, and passes through nothing of her. One test does it for
all (`src/sim/bargebeam.js clearLine`): the line, as thick as the beam, against every solid of her hull and the room round each drum. It
is asked for the warning line, the beam and its dying light, and the drums every step; the scrap's ways, fixed in her bow, are tested against it.

With her hull in the way the beam does not fire. She rolls, up to 44 degrees, as far as lets the emitter see over her side; if nothing
does within 2.5 seconds (9 while she is coming round), it is called off and another attack comes. Right under her it cannot see: the
hanging drum covers that from PR 2.

## 4. Stages

At 100, 75, 50 and 25 per cent of her hull. Between two attacks always a gap; never two that hold or block at once: no broadside or corkscrew
begins on somebody she holds.

| Stage | New in it | With |
| --- | --- | --- |
| 1 | holding beam, scrap guns, rocket drums | |
| 2 | her waves, the riot line and the elites by turns; broadside from the cell windows; fire drums out of her chutes at one hard by her | all of 1 |
| 3 | corkscrew of rockets, fire drums off her stern | all of 2, faster, a fresh round at once |
| 4 | one block broken off, then the scrap storm | beam and drums faster, the waves going on, a fresh round at once |

### Starting numbers

- **Holding beam**: every 14, 12, 11, 10 s by stage. A thin cold line finds you for 1.45 s, a quarter second late; it is laid where you
  are heading and stands still 0.55 s; then it fires, and holds the first ship on it for at most 2.2 s. From 130 to 1,250 away. No damage. Held,
  you cannot move; you can turn and shoot.
- **Scrap guns**: every 8 to 6 s, up to 900 away; the barrels glow for 1 s, then 27 torn plates a bank, 18 damage each before the sector's scale.
  Murderous close in, thin far out. The barrels are fast in her bow, so she aims with her whole hull: she fires only when where you will be as the plates
  come is within 4 degrees across and 5 over of her bow. Fly on as you are and they meet you; turn as the barrels glow and they do not. Not begun on one
  she holds nearer than 380. Every 20 s, as they come ready, she turns in for one blast, at 14 a second, by whichever side meets you sooner (against you, if
  you circle faster than she turns), for as long as that takes and 7 s more; where there is room (see Built, her course).
- **Rocket drums** (PR 2): eight rockets a drum, one after another, that can be shot down; a drum refills in 9 s. The drums take turns: 0.9 s to bear, a rocket every 0.42 s, 3.4 to 2.2 s
  by stage to the next one's. 215 a second, turning at 1 radian a second for 6.5 s; 12 damage each before the sector's scale; from 150 to 1,100 off.
- **Broadside** (PR 3): from stage 2, every 13, 11, 9 s, at one off either flank, up to 620 out from it and within 34 degrees over or under. The cell windows of that side light from bow to stern, 2 s before
  each fires, over 1.3 s; then they fire in that order, three rounds each, 330 a second, 15 damage each before the sector's scale. Two sheets, one from each deck: one is laid where you will be half a second before the first
  shot, the other opens away from it; the gap between the two is the way through.
- **Corkscrew** (PR 2): a drum's eight at once, winding round one line; through the middle or wide of it. In place of a salvo every 16 s, 12 in her last stage, at one 300 to 950 off. The drum spins
  1.9 s while its way is seen, and that stands still for the last 0.6; 55 round, 230 a second, 24 damage each.
- **Fire drums** (PR 3): from stage 3, every 14 and 11 s, at one astern of her, 40 to 640 from the rack. It rattles 1.2 s, then six roll off, 0.32 s apart. Each stops 1.9 s later near where you are bound and burns 7 s, 40 round, 5 damage each
  0.4 s. Shot, one goes off early: 20 to you and yours within 75, 60 to what is hers, and another within 75 goes with it.
- **Scrap storm** (PR 4): what broke off swirls round her for the last stage, with holes that pass over you (figures under Built).

### Ways out of the beam, any one enough

Before it fires: swerve off the line in the half second it stands; put a rock, a wreck or her own hull between; hit the emitter for a
fifth of its hull and the charge breaks. Held: boost 0.9 s and you strain loose; the same hit on the emitter by you or your
wing; slip out of phase or cloak; anything that crosses the line, her own turn included. It lets go by itself.
And the emitter can be shot off for good.

## 5. Her waves

- **When** (PR 4; the owner, 29 Dec, after the films: "Make it harder by having more rounds of riot ships and elites"): from stage 2 to the last, the first 0.5 to 2 s in, either of the two, then turn about, never more than one round out. Each
  later stage brings its round at once, with no rest and no wait, as soon as at most one ship of hers flies and the field has room. Within a stage the next comes 10 s after the last began, or after a breath (half the time that one took
  to beat, 20 s at most) once that is down to one ship, whichever is later; smaller where the field has little room (no line under four, no fewer than two elites). Every ship of hers left over counts, whichever round it came in.
- **The riot line** (PR 3): Six or seven small rogue ships, up to nine from sector 8 where the field has room, come out of the hatch at the back of her yard three
  abreast, draw up side by side over her, 20 apart, and come on at 62 a second behind riot plates, turning slowly (0.32 a second), firing within 480. A plate stops 65% of what comes from within 65 degrees of its ship's nose, up to 26 before the sector's
  scale, and breaks. With three down, or 18 s after it drew up, the line breaks up, the plates are let go, and those left fight as any rogue does.
- **The elites** (PR 4): two, flying as a pair, three from sector 8, their ships drawn from the rogues' own pool each time, each with an elite's hull and kit, out of the same hatch. They go for one ship together, you or a
  squadmate, whoever hurts her most first; whoever hits one of them has the other after them for 4 s; and one left more than 320 behind closes up.

## 6. The whole squadron

The beam, the scrap and the rockets go for a wingman one time in four, as every boss's do (`bossquarry.js`), and hit whoever is in the way. The comms say
whose it is. A held wingman is loose on his own boost, or when you hit the emitter.

## 7. Repeatable

Nobody aboard has a name. What differs from run to run: which wave comes first, how many are in the line, which ships the elites fly, which side
the block breaks off, and the order of attacks (never the same twice running).

## 8. Length and place

30 to 60 seconds for a full kit, as every boss. She is to be the boss of the rogue-held sector (`2026-12-29-rogue-sector-design.md`, its
PR 5), met by its route card from sector 5 (built, PR 5). In open space a debug key alone brings her: Tab+End.

## 9. The PRs, in order

1. The ship, her parts, the holding beam, the scrap guns, a debug key. Not dealt.
2. Rocket drums, corkscrew, rockets shot down.
3. Riot line, broadside, fire drums.
4. The elites, the scrap storm, the broken block, her end. Built (branch `barge-elites`).
5. The rogue-held sector deals her: bands, pay, her page.

## 10. Open with the owner

- Her size: settled by the owner on 31 December, 850 long. Capital ships are the biggest thing met, but for the final Gate.
- The emitter stands higher than on the film, on a tower: at the film's height its level shots went through her own gantries.
- Where she is met (section 8).

## Built

**PR 1** (branch `barge`): sections 2 and 3, the holding beam and the scrap guns of section 4, sections 6 and 8 for those two. The drums turn after whoever they can
see and hold their fire. Her stages come and quicken both attacks. She is in no pool and on no encounter page. Rulings and figures:

- The emitter stays on its tower (the coordinating session's ruling). Her size was the film's until branch `barge-size` below; the lengths and
  distances in the notes of PR 1 to 5 are of that size, 7 to 6 of what they are now where they are hers.
- **A frame** at 1728x1000, ratio 2: 6.4 ms on High and 2.3 on Low, held in her beam with scrap in the air 6.5 and 2.4, and 5.9 and 2.2 as the beam is drawn now (the Organ 5.9 and 1.6; 12 is the
  most). Her 148,904 triangles cost some 0.5 ms more than the Organ's 69,384, so she is drawn whole at any distance. Her hull is built in smaller steps on
  her way in; warned of as a wave does it, no frame is late as she comes, fires or holds you (`node tests/tools/bossframes.mjs barge`).
- **The beam** reaches the ship it holds from every camera. It used to thin away within 420 of your eye, and your ship is 11 off it: so it seemed to end on her
  own flank. Now it is a cone, 11 to each side at her emitter and 1.5 at the ship held, no less than two fifths as bright near your eye, with its light about the
  ship.
- **The line before it** is a hairline with a soft edge (`src/render/softlines.js`), as wide on the screen at your ship as at her emitter: its light runs out
  along it as it looks for you, and it is brighter and steady as it stands, to 8 past where it is laid. (As a tube of `lines.js`, seen to the end, it was a flat ribbon
  wider toward the camera, and a wedge past your ship.) The beam as it dies, on nobody or as it lets go, has soft edges too, and thins away nearer your eye than 22.
- **The scrap went low and wide** because she steered her middle at where you were and fired at anyone within 22 degrees, while the barrels are fast, 32
  below her middle and spread their plates over 9 across and 7 over. She now steers the guns' own line at where the plates will meet you, her turn
  while they glow counted in. Their glow could not be seen at all (the breeches faced backwards): now it can. Her aim also
  shook every other step, for where her guns will be hung on the turn she had made the step before: that is read steadily now. Flown round for 200 s, her beam
  off, at a steady 100 to 140 a second, 500 to 850 off: 2 to 7 blasts, 5 at the middle, 3 plates of each on you. By a pilot at a cruise, her beam on, from five sides: 600 to 850 off
  2 to 5 (3.7 at the middle; before, 0 to 8 and 3.2), and 500 off, where her prows pass, 0 to 6 (0 to 1).
- **Her course** (`tests/bosscourse.test.js`, the limits of every other boss): it was set for a ship half as wide as she is, and shorter. Her half beam is 250; her legs
  end 860 off you, not 520, for a leg that ends within her own length brings her prows round through you; 34 a second, and she brakes at 9. She steered round every
  rock within half a kilometre and so never flew the leg she had chosen: she asks 150 of them (she breaks what she touches). A leg is asked for room between her bow, middle and stern as
  well. Worst figures, turn-ins and all: 132 from one parked at the arena's edge (before, without her turn-ins, 39 into them; the limit 90), 101 clear of a body one hides by (76 into it; 0).
- **Her turn-in** needs 110 round the whole of her, whichever way she lies, from a body, the edge and one who stands still, and is left when that runs out. One who flies (35 a second and up) passes
  her bow by himself. Her rows in that test: parked from 150 before her prows (the others' from 86 to 120: a hull this long, at the speed of her legs, can neither stop
  nor turn off somebody put 100 before it), circled 700 off (at 400 a pilot is inside her), 75 degrees round you a minute, her legs watched for 180 s.
- **The dying light** of a beam stays on the emitter's line and is out at once where her own hull or a rock cuts it. A wingman sees that the line or the
  scrap is for him, and boosts when held; a beam at him is over and above yours, as every boss's. Each way you come loose is said once.
- **Her end**: the beam, the ice and the warning go with her at once; plates in the air fly on, harmless, and burn out in 1.2 s; she breaks in three.
- **A first idea of the length**, `bossfights.mjs`, 2 seeds: at sector 4, 46 to 63 s with a full kit, 58 half, 81 stock; at sector 8, 64 to 82, 83 and 135. The full
  kits at 8 are over the 30 to 60 meant: PRs 2 to 5 set her hull, no band holds her yet. The scripted pilots do not know how long she is and fly into her,
  so what they take says little of her guns.

**PR 2** (branch `barge-rockets`): the rocket drums, the corkscrew, and rockets shot down, of section 4 (`src/sim/bargerockets.js`). Rulings and figures:

- **One drum fires at a time**, the next full one round that sees somebody, so that there is a gap between two salvos. It turns a notch a rocket, as on the film, and each rocket
  lies in the very tube it is drawn in till it goes, out through the guide; its fins fold out in flight. A fired tube is empty; once its turn is over the drum fills tube by tube, 9 s for all eight.
- **Never through herself**: every rocket's way out is asked of `bargebeam.js clearLine` as it is about to go, from its tube along the barrel as that stands; for a corkscrew, as wide as it winds. In the air a salvo's rocket turns after
  its mark only while she is not between them, and bears away from her hull if it is flying at it: without that about one in ten went off on her own flank as she turned (639 sent from 15 places round her: none now; circled close and fast, a few still do). A drum kept
  from it waits, and gives its turn up after 2.5 s. One that meets her hull all the same goes off there, harmless. The drums tip 20 degrees low, not 8, so that they see over the edge of
  her roof. Dead astern, behind her tower, and hard against her flank no drum sees you.
- **All eight of a corkscrew leave by the guide**, in 0.7 s, for the drum has one: the drum lets go and spins right round. So each is an eighth of a turn behind the last, which is what winds them. Each goes off beside a
  ship within 18 of it, so there is no slipping between two in the wall; about 30 round the middle is clear, and more than 80 off the line.
  They hunt nobody, so no decoy draws them and no flare goes for one, though one that touches a flare goes off; a shot or an EMP stops them. Shoot some down and there is a hole to go through.
- **Never with her beam**: no corkscrew begins on one she holds or has a line on, and no line on one a corkscrew is for.
- **A salvo's rockets** are missiles as any other's: flares, decoys, a shot, an EMP and point defence do to them what they do elsewhere; cloaked, you are sent no more. One salvo in four is for a wingman, as
  every boss's attacks (`bossquarry.js`), told him and said in the comms. As she goes down they lose you and fly on, as an Arsenal's do.
- **Her length**, `bossfights.mjs`, 2 seeds, full kits: 43 to 60 s at each of sectors 4, 8 and 12, half 53 to 61, stock 80, 91 and 101. Less hull alone did not do it at sector 8 (2,700 of 3,800 gave 57 to 76): most of her length was what
  she lets through a second, so from sector 8 she has 2,200 (2,400 before her riot line came), and hardens later; before that 1,800 (1,900). All her attacks are kept.

**PR 3** (branch `barge-line`): the riot line of section 5 (`src/sim/bargeriot.js`), the broadside (`bargebroadside.js`) and the fire drums (`bargefuel.js`) of section 4. Rulings and figures:

- **One at a time** (`bargeturns.js`): the holding beam, the corkscrew, the broadside, the fire drums and the riot line as it comes out take turns, 1.2 s apart, and none comes twice running at the same ship while another could come between (after 9 s it may).
  One called off before it fired took no turn. Nothing that holds or closes a way begins at one with a fire or the line close by. Her scrap guns and salvos keep clocks of their own.
- **How many ride in the line** (the coordinating session's ruling): six or seven in a plain sector, eight or nine now and then from sector 8 where the field has room; the most ships in a fight stays as it is, and the line's places in it are kept from when the hatch opens. Darts, and from sector 6 strafers two times in five. Killed for points once each, however
  often a line comes. If whoever it comes at falls, it turns on you. Her fall ends them as an Organ's guards are ended: dark, each bursting in its turn.
- **A plate slows, never blocks**: from above, from the side and from behind it does nothing, a heavy shot goes on through what is left of it, and what burns on the ship goes round it.
- **The broadside covers her flanks** close in, where no drum sees, and the fire drums her stern, behind the tower: at rest dead astern, off a flank or hard against it, what is meant for there comes every cycle of it (within some 15 of her ribs nearly all the shots pass by: she fires there and seldom hits). Two places are left where only the riot line comes, and nothing in her
  last stage, to one who could stay there as she turns: close under her (120 to 300 below), and off either quarter of her stern, by the end of her cell block (off the right one her beam looks for you and does not catch you). Every shot leaves a window you see lit and passes through
  nothing of hers. Each window the sim fires from is a pane of glass that is drawn and can be seen from outside (tested against her triangles).
- **A fire drum is one of the world's mines**, so that any shot finds it. It hurts her own as well, the riot line and her hull.
- **Whom they go for**: a squadmate one time in four, as every boss's attacks; he is told, and it is said in the comms whose it is. None begins at one she cannot see; a broadside or fire drums not yet gone are called off as you cloak, and
  those of the line hold their fire. All three go for a decoy while one flies.
- **Heard and said** (`src/audio/bargeear.js`, `messages.js`): a siren as the hatch opens, the windows' whine as they light, the drums coughing alight on the rack; each its own, over by the time it can hurt. One line each in the comms, shorter after the first
  time. Nothing in the middle of the screen.
- **Her end**: the drums go with her at once, and no fire is left over the store or the jump; not another window fires.
- **Her length**, `bossfights.mjs`, 2 seeds at sectors 4 and 8: full kits 40 to 61 s (acid 61 at sector 4, the arc gun 61 at 8, the rest 58 or under), stock 79 and 88, with 1,800 of hull and 2,200 from sector 8.
- **A frame** at 1728x1000, ratio 2: 5.8 ms on High and 2.2 on Low with her line out and her broadside in the air, 6.5 and 2.3 with your eye among six fires (whole and quiet, 5.8 and 2.3; 12 is the most). No frame is late as the first line, broadside or fire
  drums come (`bossframes`, High and Low). Every other fight is the same to the last bit (`simtrace`).
- **Rocks**: in 20 real sectors with nobody shooting, 4 of 132 in the line were lost to rocks on their way at you, and no line broke up for it.

### Smaller drums and far smaller rockets (the owner, on the film: "the drums are too big and the rockets coming out is even bigger")

- A drum is 0.65 of its first size, all three alike: `DRUM.s` 0.585, the one number its ring, trunnions, tube mouths, wounds, hit ball
  (59.2 to 38.5, so 0.42 of the mark it was) and the room lines of fire leave it (105 to 68) follow. Its health, harm and timing stay.
- A rocket is half as wide as the tube it lies in. Its ribbon is at its widest under half that tube (and, its points spaced by its width, about a third as long), its flame and the flash at the
  mouth are 6 across against a bore of 13. The corkscrew stays 55 round, its middle open.
- It is seen coming by a red lamp blinking at its nose, which its body cannot hide: never narrower than 0.008 of its distance.
- What a shot must hit to bring a rocket down stays 8 (`ROCKETS.size`): fair play, and not far past what is seen (fins 6.5 out, the lamp).

**PR 4, first part** (branch `barge-elites`): the elites (`src/sim/bargeelites.js`) and more rounds of both waves (`bargewaves.js`), by one hatch (`bargehatch.js`). Rulings and figures:

- **Which ships**: of the rogues' mix at that depth, those that carry an elite's kit and pick whom they fight: dart, strafer, rammer, gunboat, frigate. A sniper, a minelayer and a shielder pick nobody, and so would never go for a squadmate.
- **Only the riot line takes a turn** among what holds or closes a way, and one that is due has the next (`bargeturns.js waitsFor`): else her other attacks could keep it waiting. The elites close nothing and take none.
- **A line of four or five** breaks up with all but two down, not three. Each place in either wave pays once, however often it comes. The one left of a pair joins the next.
- **More rounds** (the owner, above): with fast kits a fight saw one line and one round of elites. Each new stage now brings its round at once.

**PR 4, second part**: the block, the storm, her end, and no quiet place by her.

- **The block**: at a quarter of her hull one of her two cell blocks, drawn each time, burns along its seam for 2.2 s, goes off to its side rolling (up to 60 a second), shoves and hurts (20) whoever it goes into, and comes apart 2.6 s
  later. Its walls, its rocket drum, its windows and its chute go with it, and none of them fires from when the seam burns. It waits for a broadside from that side to end and for nobody to be on the way out of the hatch.
- **The storm**: what broke off gathers 3 s, harmless, then turns round a line 80 over her keel, three arms with holes, from 210 off that line to 490 amidships, 600 either way along her. In an arm: 4 damage (before the sector's scale) every
  0.4 s; each is heard 1.1 s before it is on you. Her beam takes nobody where it passes. It is drawn from the same 210, and nowhere inside the hull she still has.
- **No quiet place**: from stage 2 fire drums also come out of a chute under each block and through her yard's floor, three at a time, at one within 340 of its mouth; her broadside reaches one hard against her ribs.
- **Her end**: the storm lets go, hurts nobody and is out in 5 s; she breaks up in turn, bow to stern. She is cut across in two places as well as along her blocks: her bow goes at 0.6 s, her middle at 1.5, her stern at 2.5, a great blast across her at each cut and three at her stern, and what is left is six pieces, nine if no block had gone. Before, one block left the rest whole.
- **Her length and how hard**, `bossfights.mjs barge --sector 4,8 --waves --taken`, 3 seeds, a pilot who never dodges: full kits 58 to 73 s at sector 4, 56 to 78 at sector 8, with 2,300 of hull and 2,450 from sector 8; every full kit sees at
  least four rounds, both kinds. The stock ship, on its own hull with 35% of hits landing, 12 seeds: sector 4, 156 s, 12 won; sector 8, 245 s, 7 won (15 of 24). **Short of the 8 of 12 wanted at sector 8**: it was 9 of 12 till the torn block's
  drum was made to fall silent as this section says, which alone moves it. Nothing else was changed to meet it.
- **Known**: one who matches her roll exactly can stay unhurt by her ribs for up to about a minute, with her waves off.

### PR 5, the boss of the rogues' space (branch `barge-boss`)

- **The deal**: she ends that sector always and is met nowhere else (`roguecard.js ROGUE_BOSS`, `run.js offerRogues`); not in the pool other sectors draw from. Nothing else on any route moves (66,000 routes beside main's: none different but in the card itself).
- **From berth to berth** (`src/sim/wreckcourse.js`): at the wrecks' own level 9 places in 100 hold her whole. She goes between places where all of her can come round, over the wrecks, under them and between, by straight ways that are clear for
  the whole of it, and holds to that line after her turn. The hauler and the lane the ring is hauled along count as wrecks. While the hauler lies at its work she does not steer round it as well (other ships do). In open space her course is as it was.
- **Both sides of the wrecks are in her reach in every layout tried** (160): where one side would be cut off, a way leads round up to 335 past the arena's edge, where she alone is not turned home. Of 587 places all over the arena at most 9 lie past 1,250 of every berth.
- *(Ruling)* **She makes haste on the long way round**: with all of yours more than 1,250 off she flies up to 90 on the straight and is through a turn as wide as ever in half the time; eased before anyone is in reach, however fast they come; none with you down or her
  riot line out. One who flies to the far side of the wrecks and stays waits some 60 s in the middle of 24 flights; four in five are met within 80 s, **the longest took 110 to 155** (75 was the aim): she climbs 18 degrees at most, so from top to bottom is some 3,000 of way however fast she is. 1,250 is not out of sight: one who waits in the open may watch her hurry from 1,300 off (not mended; the owner's to say). In her haste she brakes for a new way only where, slowed, she has room to come round to it.
- **One who stops before her bow** is waited for 5 s, then she comes on slowly: nobody holds her where she is.
- **The riot line** goes round her 420 off her middle line, along with her and half as fast again as it comes on, and round a great wreck in its way; it does not grow old on either way (18 s at most). Before, ships of it were lost on her own masts.
- **She arrives** at a berth in view, off your nose, all of her clear of the wrecks. Where a layout has none in view she jumps in out of it (2 of 8 layouts tried over the shore: above, 1,700 to 1,840 off); the edge arrow and the radar mark her.
- **What it costs**: her fight at its fullest there (last stage, storm, a round out) 6.6 to 7.4 ms a frame on High, 2.9 on Low (`gpuframe --scenes roguebarge`; 12 is the most). Her ways are laid out while the sector loads, 25 to 60 ms on most layouts, up to 300 on
  a loaded machine where a way must lead round. The way in from the route page then loses 2 to 5 frames, the longest 83 ms (`jumpframes --rogue`, which lays them now; limit 300 in all). Choosing a leg takes 1 to 9 ms.
- **Pay**: a usual boss's, by her toughness (444 at sector 5, between the Storm Fort's 438 and the Swarm's 450); with the ships of her rounds a fight there scored 9,300 to 10,600 beside the Swarm's 8,500, three seeds each, as long.
- **How hard**, her hull (2,300, and 2,450 from sector 8) and the rest between her rounds as they were; nothing dropped. `bossfights.mjs barge --waves`, open space, a pilot who never dodges:
  full kits 56 to 74 s at sector 5 and 56 to 82 at 8, three seeds. The stock ship on its own hull with 35% of hits landing, 24 seeds: 19 won at sector 5, 15 at sector 8 in a middle time of 266 s (9 within the tool's usual 240 s: give it `--limit 400`).
  `rogueboss.mjs` among the wrecks, 24 seeds, gun, missile and shield at level 2 (sector 5) and 3 (sector 8), fights lost of 24:

  | Hands, sector | The barge | The usual bosses, mean (least to most) |
  |---|---|---|
  | average, 5 | 15 | 21.8 (10, the Ghost; the rest 22 to 24) |
  | good, 5 | 15 | 21.5 (8, the Ghost; the rest 22 to 24) |
  | average, 8 | 13 | 22.3 (6, the Ghost; the rest 23 or 24) |
  | good, 8 | 17 | 22.1 (6, the Ghost; the rest 21 to 24) |

  So average hands lose to her 0.6 to 0.7 times as often as to a usual boss (1.3 was the most). **Good ones lose to her less often than to those, where as often was wanted**: all but the Ghost beat these scripted hands nearly always, so they tell little of how hard a boss is for a person. With the stock ship and good hands at sector 5 she won 9 of 12, the
  Dreadnought, the Maelstrom and the Swarm 12, the Storm Fort 11. A harder barge would cost the stock ship its 7 of 12 at sector 8. Not mended.

### Her size, 850 (branch `barge-size`, 31 December)

The owner: a capital ship is the biggest thing met but for the Gate, so she is 850 long, not 1,030. As drawn she had been 990; the 1,030 was the length of
what a shot hits, which runs on over her engines' flames (now 887).

- **One number sets it**: `LENGTH` in `src/gen/warships/bargelayout.js`, over how long the drawing is in its own units (141.4). A test measures the drawn hull and holds it under every capital ship.
- **What goes with her size**, all from that number: her fittings, wounds, fires and flames, how far her wings reach and what her legs and turns keep clear of others (a leg ends 780 off, her prows 405 ahead of
  her middle), the riot line's way round her (376, which leaves room for the line's own width), the storm's room (69 over her, 180 to 421 out, 515 long), her broken block's way, the rocket's stand off its rack.
- **What belongs to the fight and stayed**: every reach, speed, harm, telegraph and count of her attacks; how fast she flies and turns; how far off she keeps, arrives and parks; how far off a riot line sees you. The numbers in the notes above are of the old size.
- **How hard**, her hull as it was: `bossfights.mjs barge --sector 4,8 --waves --taken`, 12 seeds, the mean over the eleven full kits, before and after: 66 and 66 s at sector 4, 69 and 69 s at sector 8; harm taken a minute, over all twelve,
  350 and 374, 423 and 388. `rogueboss.mjs`, fights won at both sectors by both hands: 32 and 23 of 160 (seeds 1 to 40), 67 and 64 of 400 (41 to 140), a lost one lasting 82 and 84 s. All of it within chance. She passes the wrecks by 106 at the least, where it was 21.

**Branch `barge-close`**: her blind place is closed. Whoever stays in her yard, close over or under her, or hard by her side is thrown at with scrap out of the ports nearest
them (`src/sim/bargeflak.js`, `PORTS` in `bargelayout.js`, drawn by `src/render/bargescrap.js`). The ports glow for 1.5 s first, and who leaves then is not hit.

- **How hard**, fights won at sector 8, of 24, before and after. One who sits close above her: full ship 23 and 17, half 20 and 11. The average hand as before; the good hand as before with a full ship, 15 and 12 with a half one.
- **The chutes** stay rusted steel when hot: the fire is at the bottom of the throat, its light on the throat's walls and the lip's inner edge, with a little in the air before the mouth. Each throat is as deep as her plate behind it allows (`deep`).
- **The frame**, in her yard as they throw, with the scrap and the throats' light and without (`gpuframe`, best of 9): High 6.6 and 6.6 ms, Low 3.0 and 3.0; four draw calls more.
