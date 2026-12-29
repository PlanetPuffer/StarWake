# The prison barge: the rogues' boss

Status: design approved on its film (29 Dec 2026); PR 1 built (see Built). The film's design is `docs/mockups/rogue-boss/barge-sheet.js`.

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
  she holds nearer than 380. Every 18 s, as they come ready, she turns in for up to 26 s or two blasts, by whichever side meets you sooner (against you, if
  you circle faster than she turns), at 26 a second and no faster round than ever.
- **Rocket drums** (PR 2): eight rockets a drum, one after another, that can be shot down; a drum refills in 9 s.
- **Broadside** (PR 3): the windows of one side light from bow to stern, then fire in that order; the gap between two decks is the way through.
- **Corkscrew** (PR 2): a drum's eight at once, winding round one line; through the middle or wide of it.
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
- **A frame** at 1728x1000, ratio 2: 5.7 ms on High and 2.1 on Low, held in her beam with scrap in the air 5.8 and 2.2 (the Organ 5.3 and 1.4; 12 is the
  most). Her 148,904 triangles cost some 0.4 ms more than the Organ's 69,384, so she is drawn whole at any distance. Her hull is built in smaller steps on
  her way in; warned of as a wave does it, no frame is late as she comes, fires or holds you (`node tests/tools/bossframes.mjs barge`).
- **The beam** is a faint glow round a thin core and thins away within 420 of your eye, so what it holds and the sky show through.
- **The scrap went low and wide** because she steered her middle at where you were and fired at anyone within 22 degrees, while the barrels are fast, 32
  below her middle and spread their plates over 9 across and 7 over. She now steers the guns' own line at where the plates will meet you, her turn
  while they glow counted in. Their glow could not be seen at all (the breeches faced backwards): now it can. Flown round
  steadily for 200 s, from 500 to 850 off at 100 to 140 a second: 3 to 10 blasts, 3 plates of each on you (before: none to 7 blasts, and past 500 off never a plate).
- **The dying light** of a beam stays on the emitter's line and is out at once where her own hull or a rock cuts it. A wingman sees that the line or the
  scrap is for him, and boosts when held; a beam at him is over and above yours, as every boss's. Each way you come loose is said once.
- **Her end**: the beam, the ice and the warning go with her at once; plates in the air fly on, harmless, and burn out in 1.2 s; she breaks in three.
- **A first idea of the length**, `bossfights.mjs`, 2 seeds: at sector 4, 46 to 65 s with a full kit, 58 half, 84 stock; at sector 8, 60 to 91, 87 and 135. The full
  kits at 8 are over the 30 to 60 meant: PRs 2 to 5 set her hull, no band holds her yet. The scripted pilots do not know how long she is and fly into her,
  so what they take says little of her guns.
