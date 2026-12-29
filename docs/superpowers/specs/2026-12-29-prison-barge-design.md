# The prison barge: the rogues' boss

Status: design approved on its film (29 Dec 2026); PRs 1 and 2 built (see Built). The film's design is `docs/mockups/rogue-boss/barge-sheet.js`.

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

Two armoured cell blocks side by side, a yard between, her stern joining them. About 1,030 units long, as on the film: longer than a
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
| 2 | the riot line (a wave), broadside from the cell windows | all of 1 |
| 3 | the elites (a wave), corkscrew of rockets, fire drums | all of 2, faster |
| 4 | the scrap storm, one block broken off | beam and drums faster, no more waves |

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
- **Broadside** (PR 3): the windows of one side light from bow to stern, then fire in that order; the gap between two decks is the way through.
- **Corkscrew** (PR 2): a drum's eight at once, winding round one line; through the middle or wide of it. In place of a salvo every 16 s, 12 in her last stage, at one 300 to 950 off. The drum spins
  1.9 s while its way is seen, and that stands still for the last 0.6; 55 round, 230 a second, 24 damage each.
- **Fire drums** (PR 3): rolled off the stern, burning where they stop; shot early they go off among her own.
- **Scrap storm** (PR 4): what broke off swirls round her for the last stage, with holes that pass over you.

### Ways out of the beam, any one enough

Before it fires: swerve off the line in the half second it stands; put a rock, a wreck or her own hull between; hit the emitter for a
fifth of its hull and the charge breaks. Held: boost 0.9 s and you strain loose; the same hit on the emitter by you or your
wing; slip out of phase or cloak; anything that crosses the line, her own turn included. It lets go by itself.
And the emitter can be shot off for good.

## 5. Her waves

- **The riot line** (PR 3): six to nine small rogue ships side by side with plates before them, that walk at you and break up when three are down.
- **The elites** (PR 4): two, flying as a pair, their ships drawn from the rogues' own pool each time. (The pair is our pick, for the owner to confirm.)

## 6. The whole squadron

The beam, the scrap and the rockets go for a wingman one time in four, as every boss's do (`bossquarry.js`), and hit whoever is in the way. The comms say
whose it is. A held wingman is loose on his own boost, or when you hit the emitter.

## 7. Repeatable

Nobody aboard has a name. What differs from run to run: which wave comes first, how many are in the line, which ships the elites fly, which side
the block breaks off, and the order of attacks (never the same twice running).

## 8. Length and place

30 to 60 seconds for a full kit, as every boss. She is to be the boss of the rogue-held sector (`2026-12-29-rogue-sector-design.md`, its
PR 5), met by a route card from sector 4. Until then a debug key alone brings her: Tab+End.

## 9. The PRs, in order

1. The ship, her parts, the holding beam, the scrap guns, a debug key. Not dealt.
2. Rocket drums, corkscrew, rockets shot down.
3. Riot line, broadside, fire drums.
4. The elites, the scrap storm, the broken block, her end.
5. The rogue-held sector deals her: bands, pay, her page.

## 10. Open with the owner

- The elites as a pair (section 5).
- Her size: 1,030 long, as on the film, is longer than a capital ship.
- The emitter stands higher than on the film, on a tower: at the film's height its level shots went through her own gantries.
- Where she is met (section 8).

## Built

**PR 1** (branch `barge`): sections 2 and 3, the holding beam and the scrap guns of section 4, sections 6 and 8 for those two. The drums turn after whoever they can
see and hold their fire. Her stages come and quicken both attacks. She is in no pool and on no encounter page. Rulings and figures:

- Her size stays as on the film, the emitter on its tower (the coordinating session's rulings).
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
