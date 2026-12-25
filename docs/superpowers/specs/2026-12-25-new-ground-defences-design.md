# New ground defences

Five more things that stand on a planet's ground. Their looks are approved (`docs/mockups/ground-more` on the branch
`ground-look`: `defences.js`, the second of `carriers.js` and of `menders.js`, `smokegun.js` and `smoke.js`); this says
what they do. They follow the ground sites design (2026-12-07) and wear their holder's paint (2026-12-25, redrawn).

What the owner decided:

- **Pop-up gun:** sits sunk in the ground, rises, fires, sinks again. Hittable while up; its cover only slows a player.
- **Flak battery:** one big gun with many barrels; 5 to 8 seconds between bursts; gaps wide enough for the biggest ship.
- **Rocket carrier:** a vehicle whose side launchers fan out, visibly joined to it. Its rockets are their own kind of threat.
- **Repair rig:** 5 repairs in all; mends only what is damaged, never what is destroyed; 5 seconds for a full repair.
- **Smoke gun:** one big mortar, its bombs on a side chute (never two eyes from afar). Its bomb bursts near you, does some
  damage and leaves a dark cloud about 88 across: 7 seconds in still air, 3 in strong wind or a desert tornado, drifting
  with the wind. You can simply fly out of it. "Only thing to watch for is to not make it annoying". To be noticed from
  about 600 away on ice.

## Rules for all five

- **In an old one's place, never on top.** Each stands in for its nearest kin at a site: the site keeps its count of
  guards, where they stand, and everything else about it. Which guards are swapped is drawn from a stream of its own.
  At most one of each kind at a site; a site with one flak gun for both to take has the flak battery, so the pop-up gun
  is at 1 site in 4 in sectors 7 and 8.
- **No harder, no easier.** What a site lands on a pilot, and how long it takes to clear, is measured before and after
  with scripted pilots (`tests/tools/sitefight.mjs`), and numbers are set to what an old one does.
- **The whole squadron.** They go for you, but a quarter of the time for a squadmate in their reach, by the bosses' own
  rule (`src/sim/bossquarry.js`), and for a squadmate when you are out of their reach. A shot on a squadmate is extra: it
  never uses up one of yours. A warning says whom it is for: only yours sounds, and a squadmate's comes with no
  tone. (A ground gun never has an arrow at the screen's edge; these are no different.)
- **Nothing in the middle of the screen, no new keys, no new words** but each one's name on its bracket and its page.
- **Alive ground keeps its creatures:** none of the five stands on an alien world.
- **Any order, any weapon, any ship.** None is a site's required target, none hides, none cannot be hurt.

| | Stands in for | From sector | How often | Hull | Score |
|---|---|---|---|---|---|
| Pop-up gun | a flak gun | 5 | 1 site in 3 | 60 | 275 |
| Flak battery | a flak gun | 7 | 1 site in 3 | 100 | 350 |
| Rocket carrier | a missile battery | 6 | 1 battery in 3 | 140 | 325 |
| Repair rig | a radar | 5 | 1 radar in 2 | 130 | 300 |
| Smoke gun | a mine mortar | 5 | 1 mortar in 2 | 120 | 275 |

Why these: each does its kin's job in another way, so a site keeps its mix of threats. They start a sector or more after
the kin they stand in for, so you know that one first. Scores are the old ones' (200 to 350): a little over the kin's,
since each takes a moment more to deal with. A city's districts swap theirs the same way.

## Pop-up gun (`popup`)

| | | Why |
|---|---|---|
| Hull | 60; a quarter of any harm gets through while its lids are shut | under the flak gun's 110, for the time its lids cost you; a barbshell's rule and share |
| Reach | 650, all round | the flak gun's and beam tower's |
| Cycle | sunk 4 to 6 s; rises 1 s; aims 1 s; fires; stays up 1.5 s; sinks 0.8 s | about 4 s open in every 9: long enough down that it does not keep you dodging, and it can be hurt then too |
| Shot | one heavy shell, 16 damage, 230 a second, where you will be | by measurement: see below |
| Warning | lids swing open, it rises with its coils lit, its barrel levels on you and its coils burn; the last 0.3 s its aim is locked | the beam tower's: 2 s from the first sign, and the moment to turn |

- **Never blocked.** Shut, its lids can be shot through at a quarter, and hits on them spark weakly, as on any
  armor. It comes up whenever
  anyone is in reach, whoever they are, and never stays down to spite you. With nobody in reach it waits sunk.
- **Counter:** hit it while it is up; turn when its barrel stops following you.

## Flak battery (`flakbattery`)

| | | Why |
|---|---|---|
| Hull | 100 | about the flak gun's 110: one that keeps you dodging must not also stand longer |
| Reach | 700 | the mortar's: it is one to see coming |
| Between bursts | 5 to 8 s | the owner's |
| Warning | its barrels light one pair after another over 1.2 s as a ring shows where each shell will burst; they burst 0.5 s after it fires | 1.7 s to read it: twice a carrier's hull flak, for twenty times the sky |
| Burst | ten shells, two high in five files across your way, a sixth file left empty | the drawing's wall |
| Each shell | 7 damage within 14 | by measurement: see below; flying straight on meets two |
| The gap | 40 clear between the rings on either side, one file left or right of straight ahead | the biggest ship is 9 across (Ironclad, Switchblade): four of them would pass |

- **What to do:** a small turn into the gap, or over, under or round the wall. Flying straight on meets the two shells
  either side of your way.
- The wall is laid across the way you are going as the barrels start to light, where you will be as it bursts, and does
  not move after. Its smoke hangs a moment and does no harm.
- **Counter:** it cannot turn a wall once it is laid; cloak or leave its reach while it lights and it fires nothing; its
  breeches stand open while it cools.
- Two in reach take turns: one lights only when no other's wall hangs near you, or each would close the other's gap.

## Rocket carrier (`rocketcarrier`)

| | | Why |
|---|---|---|
| Hull | 140 | a battery's 130, on tracks |
| Reach | 650 | between the battery's 600 and the mortar's 700 |
| Cycle | drives to another stand of its own and rests, 2.5 to 4 s in all; stands and fans its three pods 1.1 s; fires for 1 s; packs up 1 s; about 7 s in all | the battery's 5.5 to 6.5 s, slower for its bigger salvo |
| Rockets | twelve, unguided, four a pod, one after another, 190 a second, 14 damage each on a hit | by measurement: see below. A lane of four lands 56, what a battery's homing salvo does; these do not follow |
| The fan | the middle pod at where you will be, the others 23 degrees either side | the drawing's angle; clean lanes between the three trails |
| Warning | it stops, lifts its spine and fans its pods, the rockets brightening in their mouths | nobody misses it: 1.1 s, a battery's 1 s |

- **Its own threat:** missiles follow you and can be dodged late; these fly straight in three lanes of four. Hold your
  course in a lane and you take the pod; turn out of it as they fire and none reach you; turn before, and it turns after you. A hard turn may carry you into the next lane.
  The spine keeps turning after you as it fires, so the lanes sweep; each rocket goes straight once it has left.
- It drives between stands within 60 of its spot, over dry ground no steeper than 32 degrees, clear of all that stands there, and never fires on
  the move. With no clear way to one it stays where it is.
- It aims no lower than 6 degrees up: hugging the ground, you are under its lanes.
- Rockets can be shot down, and point defence of yours stops them, as any missile.
- **Counter:** hit it while it stands with its pods out, or catch it driving. Stunned, or with you cloaked or out of its
  reach, it packs up with the rockets it has left.

## Repair rig (`repairrig`)

| | | Why |
|---|---|---|
| Hull | 130 | above the radar's 100: it moves and it is worth finding |
| Repairs | 5 in all, a cell on its back going dark for each | the owner's |
| A repair | 20 % of a structure's hull a second, 5 s for a full one; never its shield | the owner's |
| Whom | the most hurt target or guard within 200, under 90 % of its hull. It goes at once, and starts once nothing has hit it for 3 s | what you are shooting stays hurt; what you left is mended. At 150 nearly 1 rig in 3 had nothing it could reach, at 200 1 in 6 (1 in 4 since it keeps off cracks and steep banks) |
| Pace | drives at 22 a second, one job at a time | a target 60 off is reached in 3 s, so you see it go |

- **Never the only way:** keep shooting anything and it dies as it did; one hit on its patient ends a repair, and the
  charge in it is gone. Two rigs never mend one thing. Spent, it does nothing more. It has no gun.
- A charge goes in as the torches light, and is spent whatever comes of it: five at most, then its arms fall and its
  lights go out. It mends no other rig, no rocket carrier (which will not stand still) and nothing up on a roof.
- None on an ocean world: its isles are too steep to drive off, and it would do nothing.
- **Warning:** its torches light on what it mends, whose bracket shows its hull rising.
- **Counter:** shoot it first, finish what you start, or make it waste its five.

## Smoke gun (`smokegun`)

| | | Why |
|---|---|---|
| Hull | 120 | the mortar's |
| Reach | 650 | the drawing's; the mortar's 700 |
| Bomb | 75 a second, big, blinking; one hit breaks it to a harmless puff | the drawing's |
| Where | 1.5 s ahead of you and to one side, over clear ground, never on your nose | turn, or fly on, and you miss it |
| Burst | 12 damage within 30 | "some damage": half a mine |
| Cloud | 88 across, 7 s in still air, 3 in strong wind or near a tornado, drifting with it | the owner's |
| Rest | one cloud a pilot, then 12 s from its end, shared by every smoke gun on the planet | "not annoying": you are in smoke a small part of a fight |
| Warning | a spark flies to the spot first and blinks there till the bomb bursts | 2 s or more |

- Inside, your ship, the ground under you, what is within 45 and every mark stay; the far view goes. Enemy guns and
  missiles lose whoever is inside it too.
- **Seen on ice from 600:** a darker barrel and a band of its holder's accent round it; checked at 600 on every ground.
- **Counter:** shoot the bomb, turn, or fly straight on: out in a second and a half.

## Damage, by measurement

The new guns give more warning than a flak gun, so what they land turns on whether you heed it. Their damage is set so
that the mean of a pilot who heeds no warning and one who heeds them all is about what a flak gun lands. By
`sitefight.mjs`, damage a minute within 700 of the gun:

| | Heeds none | Heeds all | Mean |
|---|---|---|---|
| Flak gun | 16.4 | (gives no such warning) | 16.4 |
| Pop-up gun | 24.3 | 3.5 | 13.9 |
| Flak battery | 29.7 | 3.2 | 16.5 |

## Tests

- Each role: its numbers, its cycle, its warning before every shot, who it goes for with a wing and without, nothing fired
  at an unseen or cloaked player, that it can be killed at every moment of its cycle.
- Sites: never more guards than before, kin only, the sectors and shares above, none on alive ground, the rest of every
  site as it was to the last number.
- The wall: every flyable ship passes the gap at any angle of the wall, and flying straight on is hit.
- Before and after: `sitefight.mjs`, by sector and hands. The difficulty bands as they are.
- One draw each, at the triangles of the guns there now; frame cost beside main.

## Build

1. Pop-up gun and flak battery, the swap, and the measuring tool.
2. Rocket carrier and repair rig.
3. Smoke gun and its cloud.

## Built

### Build 1: the pop-up gun and the flak battery

As above, in `src/sim/groundguns.js`, `src/gen/shipkit/groundguns.js` and `src/gen/sites.js` (`STAND_INS`).

**Sites before and after.** 960 flights with the guns, two kinds of hands, sectors 5, 7, 9 and 12, three biomes, each set
against the same flight with flak guns in their places (which lands 525 and clears in 283 s, on average). The aim, set
before the last measurement and on surfaces not used to choose the numbers, was within 5 % on both:

| Pilot | Damage a flight | Time to clear |
|---|---|---|
| Heeds no warning | +22, give or take 9 (+4 %) | +1 s, give or take 3 |
| Heeds every warning | **+54, give or take 12 (+10 %)** | +12 s, give or take 3 (+4 %) |

The second pilot's damage misses the aim. The new guns land less on it than the flak guns did (6 a flight against 20); the
rest is missile batteries, which land 62 more. The likely reason, not proven: it drops everything to dodge, so it shoots
less and stays longer near guns it does not dodge. As many flights clear their sites (58 % against 59 %).
It was worse at first (+7 % and +11 %, and 20 s longer): the pop-up gun's rest went from 3 to 5 s, and both hulls came down.

**Frame cost** (`gpuframe.mjs`, High / Low, ms): a wall of ten rings 5.9 / 1.4 before and after; a site 6.8 / 1.6 before,
6.8 / 1.8 after; rocky ground 6.3 / 1.4 before, 6.4 / 1.4 after.

**Not as first written.** No SHUT on the bracket: its lids turn most of a hit, not all. Flying straight on meets two of the
ten shells. A battery waits while another's wall hangs near you.

**Not checked:** flown by a person.

### Build 2: the rocket carrier and the repair rig

As above, in `src/sim/groundcrew.js` and `src/gen/shipkit/groundcrew.js`. A site has room for one of them at most.

**Sites before and after.** 960 flights, as for build 1 (sectors 6, 7, 9 and 12), each set against the same flight with
missile batteries and radars in their places. The aim, written before measuring and measured on surfaces not used to
choose a number, was within 5 % on both:

| Pilot | Damage a flight | Time to clear |
|---|---|---|
| Heeds no warning | -30 of 638, give or take 9 (-5 %) | +3 s, give or take 3 |
| Heeds every warning | **-47 of 672, give or take 11 (-7 %)** | +3 s, give or take 4 |

The second pilot's damage misses the aim, a little on the easy side. It turns out of the carrier's lanes; no scripted
pilot dodges the homing missiles of the battery it stands in for. As many flights clear their sites (559 of 960 against 564).
At first it was easier (-6 % and -13 %): the rockets went from 150 a second and 9 damage to 190 and 14, so that one lane
lands what a battery's salvo does. More would down whoever is caught in one.

**The rig left alive.** 240 flights by pilots who never shoot at it and go for another target at every pass, with a rig for
every radar against none: 3 s longer to clear, give or take 2 (1 %), and 104 cleared against 105.
The scripted pilots finish what they start, so a rig begins about one repair in five flights, and one in a flight or
two for pilots who do not. It is a small threat by the owner's own rule: only what is hurt and not destroyed.

**Frame cost** (`gpuframe.mjs`, High / Low, ms): four carriers in a volley and four rigs 5.6 / 1.4, as with batteries and
radars there; a site 6.2 / 1.7 before and after; rocky ground 5.7 / 1.3 before and after.

**Against the drawings.** The carrier's spine turns on an axle a little higher, with taller cheeks and a pin through them,
so that its pods clear the hull as it turns; the rig's six fingers open a little less far, and its spent arms fall less.
They are drawn with their own parts: the shelf's track pod and folding arm are the convoys', and look unlike these.

**Not as first written.** Rockets burst on a hit, not within 5. The noses brighten together, not one after another. The rig
goes to its patient at once and waits there, or it would come too late to mend anything; it looks within 200, not 150.
None on ocean worlds. Both keep off cracks and steep banks: neither leaned past about 32 degrees at 160 sites on rocky,
ice, desert and lava ground. The price: 28 rigs of 100 there found no way to anything hurt near them, and 7 carriers of 49
fought a minute from their first place.

**Not checked:** flown by a person. The radar's calls for help are not in the measurement, which clears fliers away: a site
whose radar is a rig calls none.

### Build 3: the smoke gun and its cloud

As above, in `src/sim/smoke.js` (the clouds), `src/sim/groundguns.js`, `src/gen/shipkit/smokegun.js` and
`src/render/smoke.js`.

**Sites before and after.** 960 flights, as for the others (sectors 6, 7, 9 and 12), each set against the same flight with
mine mortars in their places. The aim, set before measuring, was within 5 % on both:

| Pilot | Damage a flight | Time to clear |
|---|---|---|
| Heeds no warning | **-30 of 584, give or take 8 (-5.2 %)** | -3 s, give or take 2 (-1 %) |
| Heeds every warning | -26 of 594, give or take 9 (-4.3 %) | +4 s, give or take 3 (+1 %) |

The first pilot's damage misses the aim by a hair, on the easy side. A mortar lands about 50 a minute on whoever is near
it; the smoke gun's bomb landed nothing on these pilots, who neither stop nor speed up into it. As many flights clear their
sites (543 of 960 against 542). It was left there: a bomb that lands on whoever flies on would break the rule that you can.

**Not as first written.**

- It looks for a place before it marks one, and holds its fire where there is none: over high or broken ground, where
  smoke would hide what you are about to fly into, or when its slow bomb would be more than 5 s on the way. So it does not
  shoot at a ship hovering far off, or one flying away at the edge of its reach.
- One cloud for you, and at most one more for the whole squadron; theirs is never where you are, nor on your way. With no
  such place it looks to you instead.
- Flying on at your speed or turning you miss the burst; speeding up straight ahead can carry you into it, for its 12.
- From the inside a veil over the far view does most of the hiding: billows alone let bright ground show through in places.
- What shines (shots, sparks, trails) shows through the smoke. It keeps your own shots in sight inside it. A shield's dome
  does not.

**Frame cost** (`gpuframe.mjs`, High / Low, ms): inside the cloud 10.3 / 2.3 and just within its edge 10.7 / 2.3, where the
same view without it takes 6.7 / 1.6 (budget 12; a wall of dust filling the view takes 10.4 / 2.1). A site, a city, rocky
and desert ground: as before.

**Not checked:** flown by a person; how it plays with a squadron, which the measurement leaves out.
