# Chapter 3: the standoff

*(Owner, 27 December 2026, of its picture and film: "Yeah standoff mission is a yes.")* The mission is approved and built (see "Built" at
the end); its relic, the two guns, is still a proposal. *(Owner, 27 December 2026, of the couriers: "I don't like chapter 3
at all not gonna lie. Can't imagine how it will be designed.")* It takes the place of "The split"'s sector in
`2026-12-23-starwake-story-design.md` and of the two couriers in `2026-12-23-starwake-story-words.md`. Its film, of the game itself:
`npm run film -- standoff <out>` (59 s).

Two capital ships, one of each navy, lie nose to nose with their guns on each other, about to make peace. Rogues who live off the
war strike at both, so that each blames the other. Neither ship dares move. You fly in the gap and shoot the rogues down. Each hit
makes a ship angrier, and its guns glow hotter. If one loses its temper, both fire, with you in the middle, and it is lost. Hold for
two and a half minutes and both lower their guns and turn away.

## Minute by minute
| Time | What happens |
|---|---|
| Before | The warp ends 500 off the gap, side on: a ship at each edge of the view, a world between them. 12 quiet seconds, as a defend gives |
| 0:00 | **First strike**, on the ship nearer the way they come from: 4 darts. It teaches the rule: a hit, and that ship's guns redden |
| 0:35 | **Second strike**, on the other ship: 1 gunboat, 3 darts. Two of the darts come for you and your squad |
| 1:10 | **Both at once**, from two sides: a gunboat and 2 darts at each. You choose which to meet; the calmer ship can take more |
| 1:50 | **The last strike**: a frigate for the angrier ship, 2 gunboats for the other, darts at you |
| 2:30 | **Won.** Rogues left alive flee. The guns cool and lower, both ships turn away and burn off, and the gate opens |

A strike never waits for the last to be killed, so letting them live piles them up. The counts are a start, to be set by the harness to
win about as often as the living hull does.

## Anger, with no meter
- Each ship has an anger from 0 to 1. It rises with each rogue hit by the damage it does, and falls slowly once it has not been
  hit for some seconds, so a bad start can be mended.
- **You see it in the guns.** Cold metal, dull red, orange, then white at the muzzles with a slow beat. They are on top and below, so
  one or more shows from anywhere in the gap.
- **You hear it in the comms**, at a half and at three quarters. A ship close to firing and out of sight also has its marker at the
  screen's edge turn orange. Nothing goes in the middle but one line at the very end ("BASTION ABOUT TO FIRE"), truly deadly.
- **Your own shots never anger a ship.** Any weapon can be used in the gap, area weapons too.
- **Losing.** At 1 it does not fire at once: the lanes of its broadside light for two seconds, as in a fleet battle, so you can get out of them.
  Then the other answers. The fight is lost but your run goes on; the chapter's card comes again later.

## What the rogues bring
Ships the game has, no new weapon, no turrets: darts scratch, gunboats hurt, the frigate must not be left alone. Of each strike about two thirds go for the ships and a third for whoever is near them or hurting them: you or a
squadmate. Sitting far off loses, as nobody then stops the strikes.

## Your squad
Up to three mates split between the two ships by themselves and take what strikes there; the usual orders still send them all to
one ship. Flying alone, the strikes are smaller, as in a defend. The two ships' own small guns hold their fire: a shot from either
could start it. That is why it falls to you.

## Whoever you fly for
Every pilot plays the same fight: both ships hold fire on you, the rogues are nobody's, and no standing is lost with either navy.
Fly for a navy and its officer speaks first; fly for nobody and both ask you together; fly for the Bloom and one line changes: they
would sooner trust you than each other. No Bloom ships come.

## Any ship, any weapon
Strikes come in from 650 to 800 out, so a fast ship meets them early and a slow one waits by a hull. The gap is 420 wide, which every
weapon reaches across. A heavy ship can stand in the way: hits it takes anger nobody. The comms say which ship a strike is for as it
comes in, so a slow pilot is not caught at the wrong end.

## Words
The four recordings, the page and the log's line stay exactly as they are: the first shot, and nobody saying who fired it, is now
what the sector is about. **Out:** the memory core, the crew list cut in two, the couriers and both officers' "Those names are
ours". (The crew list that the last watch reads to the ship, in chapters 4 and 5, stays.) **In:**

*Two great ships have met to make peace. Neither has lowered its guns, and somebody would rather they never did.*

| When | Who | Line |
|---|---|---|
| You arrive | Each officer, in the same words | "We came to talk. Our guns go down when theirs do." |
| First strike | A rogue | "One good hit and they do the rest." |
| | A Compact officer | "We are hit! Was that them?" |
| You kill the first | A Hegemony officer | "That was no Compact ship. Keep them off us, pilot." |
| Half angry; three quarters | That ship's officer | "One more and we answer it." "Guns ready. I will not lose this ship to a trick." |
| You fly for the Bloom | A Hegemony officer | "A Bloom pilot. I trust you more than I trust them." |
| Won | A Compact officer, then a Hegemony one | "Lower the guns. All of them." "Ours too. Nobody fired. Write that down." |
| Lost (year 252 over again) | Both | "They fired! They fired first!" |

## What it costs
- **To draw** on High (1728x1000, ratio 2, best of 8 and the median, the machine busy with other builds): from the gap **8.0 ms (8.4)**,
  7.0 (7.7) without the two ships; with rogues 7.7 (8.6); both firing 7.1 (8.1). The ships add about 1 ms and 12 to 14 draws. Today's
  fleet battles read 9.7 (11.8) and 10.7 (11.2) just after. The limit is 12. The sim's own time was not measured.
- **To build:** medium, about 700 lines: the defend's clock and strikes with two things to guard, the capitals held still and
  silent, the heat (one number a ship in the hull's own shader), the broadside let go at the end, the guns lowered, the card, the
  lines. No new model. The two old wrecks and the second courier fall away.

## Open, for the owner
1. **If it is lost:** the card comes again later (my pick, and built so), or the run ends. 2. **Its relic:** the two guns, below. Which look?

## The relic: the two guns (a proposal)
*(Owner, 27 December 2026: "Yeah we can try the two guns, but I feel they would be expensive to have designed ontop of existing
ships we have no?")* So nothing goes on any hull. They are **two small guns that fly beside you**, a gift from each warship you
saved: one model each, for every ship. Pictures: `docs/mockups/twoguns/twoguns.jpg`
(`npm run round -- docs/mockups/twoguns/design.js <out>`).

**The look** (second round; the first was "not great"). Each gun is a small craft built round one great gun, one plainly Compact (white and
blue, curves), one plainly Hegemony (dark and orange, slabs), with its own engine and a clear outline from behind, where you see it.
- **A. One great gun, split in two:** each half a tall bow with its gun on the side towards you. To land or jump, the halves join into one ring.
- **B. Two hawks (my pick):** the gun lies along the back of a small winged craft, one with drooped gull wings, one with armoured shoulders and
  an engine at each end. The best outline from your seat, and placed highest of the three by all who ranked the pictures blind.
- **C. Two turning stars:** the whole craft is the barrel, with a star of blades round its waist that turns a step with every shot.

All three move the same way: folded as you cruise, open in a fight; the barrel runs back, the breech and vents glow after each shot. About
6,000 triangles a pair and 4 draws, for every ship.

**Where they fly.** Just past each wing tip with a little clear air between, by the wing's back edge (`WING` in
`docs/mockups/twoguns/flight.js`): only that place differs from ship to ship. The Switchblade counts as wide as it is open, so its blades never reach them. They ease onto their place, so they lean with you
and swing a little late as you turn. Nothing they do stands between you and the crosshair.

**Firing.** By themselves, at your target while you fire at it, led, within your gun's reach and 450 at most: one shot a second
each, in turn. The barrel kicks back. They never pick a target of their own, and nothing you do needs a key.

**The blast.** A gun's hit marks an enemy in its colour for 3 seconds. A hit by the other gun in that time sets off a blast: a ring half
blue, half orange, wound round itself as it grows, 20 wide each way, on it and whoever is near. One blast in 4 seconds at most. It never hurts you, your squad, or a ship
that is not your enemy. A boss's shut parts and armour stop it as they stop any blast.

**How strong.** The target: **about a tenth more harm done by an average pilot, blast included**, most of it from the blast. First
numbers, as shares of what your main gun would do in a second if every shot hit: a shot 1 in 100, a blast 1 in 10. With level 5 Pulse
blasters (192 a second) that is 2 a shot and 19 a blast; the wingman drone's shot is 8, three a second. This guesses that an average pilot
lands 4 shots in 10, which was not measured. **It breaks one rule of the story's design: a relic "adds no power", so the difficulty limits
do not see it.** They must be run with the guns on, at early and late sectors.

| Beside | What they do |
|---|---|
| The wingman drone | Both fly. It keeps its place, 7 right, 3 up and 6 back; on the Starwake that is inside their gap. Its hits mark nothing |
| The Shepherd's or a brood's pack | They join no pack and take no orders from its perks. The pack circles 25 to 35 out, well past them |
| A swarm | Nothing special: the blast takes those near the one you shoot, and its 4 seconds keep it from clearing the wall for you |
| A planet | They fly and fire as in space, at ground targets too, and rise over ground that their side of the ship would dip them into |
| The Nightjar's cloak, or the module's | They fade with you and hold fire: a shot would give you away. The same in smoke or a storm if you hold fire |
| A landing or a jump | They stop firing, join and tuck in behind; out again as you have the stick back |

**They cannot be hit**, as the wingman drone cannot, and block no shot. No enemy aims at them. When you are shot down they go out with you.

**Shared with the wingman drone:** its keeping station and its led shot (`stepDrone`, made a function that takes a place, a target and
numbers, so there is one of it and not three), and the view's turning, flame and halo (`render/drone.js`). The blast is the world's
`blast`, as flak's. New: the marks, the joining, the two drawings, the blast's colours. About 350 lines, small.

**Cost on High.** 3,600 triangles and 10 draws for the pair (each a hull, a flame and three soft glows), on a frame that draws the fight at 8 to 10
ms: too little to time apart from noise, by the count. Far off, 2,200. **Not timed**, nor the blast, whose sparks come out of the
effects' own pool and add no draw.

## Doubts
- To a ship dead ahead, four of the Meridian's six great guns turn (and can fire), and eight of the Bastion's nine (six can fire). It reads well.
- Broadsides are laid flank to flank today; nose to nose was only tried in pictures. How fast anger rises is the whole fight, and wants
  many flown fights before it is set.

## Built
### Step 1: the sector (branch `story-standoff`)
`sim/standoff.js`, its lines in `sim/standofflines.js`, the heat in `render/gunheat.js`. The chapter is still switched off (`voyage.js`
CHAPTERS_OUT); Tab + O reaches the sector after the living hull. Its numbers were set again in step 2, below.

- **The ships** are the game's own two, armed and held (`holding`), so their guns train on each other by the fleet battle's own
  rules, laid up to fire. Nose to nose no broadside bears by itself: only a lost temper lays one. No rock or wreck within 260 of their line.
- **Anger** is `cap.anger`. A rogue's hit adds its damage, as in the first sector, over 1,650. *(Ruling: by who fired it: a dart's in full, a
  gunboat's by six tenths, a frigate's missile three times over. Unweighted, a gunboat did four fifths of all the
  harm, and shooting darts was worth nothing.)* Unhit for 6 s it cools by 0.003 a second.
- **Your own shots** stop on the hull and anger nobody, nor do your mates' *(as designed)*.
- **The clock** is 2:30 from the first step, the 12 quiet seconds in it: strikes at 0:12, 0:45, 1:20 and 1:55 *(Ruling: a defend's length)*.
  Every sector past the fifth adds a fifth of a dart to each strike, three at most.
- **Your squadron:** the card brings up to three of yours and no strangers; the strikes grow by about a sixth for each. Alone, none. *(Ruling: mates pick
  their own fights as in any sector; they are not told off one to each ship.)*
- **Who a strike goes for:** each rogue sent at a ship has one of its great guns as its mark. One that you or a mate hits turns on whoever
  is near for 4 s, then goes back to its ship, and does not turn again until 8 s after that hit. The rest hunt you and your squad from the start.
- **Lost:** the angry ship's lanes light for 2 s, the other answers 1.4 s later, and each fires again every 9 s until you leave. The gate
  opens after 7 s, nothing is taken off your pay, and the card comes again.
- **Won:** the guns drop at the speed they always move, the ships turn away at theirs (a degree and a half a second, so you leave
  before they are round), hardly under way at first so that they do not meet.
- **In the middle of the screen:** only "BASTION ABOUT TO FIRE" (or MERIDIAN). Close to firing with none of its guns in view, an orange arrow at the edge.

### Step 2: its balance, the radio and the film (the relic waits for its look)
- **Why the Grafter and the Ironclad were shot down** (42 and 26 of 100 weak pilots; a Wayfarer of the same hull 10): their stolen
  guns and turrets fire by themselves, so they kept hitting a gunboat, and every hit held it on them for 4 s more. It never went
  back to its ship. *(Ruling: a rogue turns on you for 4 s in every 8 at most, whoever hits it. No rule is for one ship.)*
- **The frigate's missiles never followed anything** (the review found it): the great guns the rogues are sent at had no number of their
  own, so a missile lost them at once and hit only by luck. They follow now, and everything was measured again. *(Ruling: with
  that, a missile counts three times over where step 1 had six, a gunboat's shot six tenths for a half, over a temper of 1,650 for
  1,150, which cools at half step 1's speed. Of the 540 rules of anger tried on the same fights, these came nearest to what was asked.)*
- **By sector**: a whole dart more a strike at sectors 8 and 11 took a weak pilot from 6 wins of 20 to 3. It now grows a little each sector.
- **With a squadron**: a mate shoots rogues down as you do, so each brings 15% more of the strikes over what a mate adds anywhere
  else. The frigate still comes alone.
- **Room for 15 rogues at once** alone and 19 with a squadron (13 and 14 before): with less, a pilot who did nothing filled the field
  with less harm to the ships. When it is full the frigate is the next one in.
- **From the review, besides**: your own navy's officer speaks first as you arrive, and to anyone else both speak at once; "They fired!" comes
  with the first shells, from the ship they are fired at; every gun glows, however it is turned; the card counts no mate shot down in the
  sector before; gunboats and frigate are built in the jump. *(Ruling: neither ship takes you aboard, your own navy's either.)*
- **On the radio**, the chapter done: three lines a squadmate may say as a sector is cleared and one a rival may meet you with, in
  place of others. Nothing is added to ordinary sectors.

**Won of 20, an average pilot / a weak one**, on fights not used to set the numbers (`standofffight`, 80 each alone, 40 with three
mates of the Compact, so a figure may be off by 1 alone and 2 with mates):

| Ship | alone, 7 | alone, 12 | three mates, 7 | three mates, 12 |
|---|---|---|---|---|
| Wayfarer | 18 / 7 | 17 / 9 | 16 / 12 | 14 / 10 |
| Interceptor | 18 / 9 | 18 / 10 | 18 / 12 | 20 / 12 |
| Gunship | 17 / 8 | 16 / 6 | 18 / 8 | 16 / 8 |
| Tendership | 18 / 6 | 17 / 6 | 16 / 9 | 16 / 8 |
| Nightjar | 18 / 10 | 17 / 10 | 16 / 8 | 16 / 14 |
| Mattock | 17 / 5 | 16 / 6 | 12 / 6 | 14 / 7 |
| Switchblade | 18 / 3 | 16 / 6 | 16 / 10 | 17 / 8 |
| Shepherd | 18 / 17 | 19 / 16 | 18 / 14 | 18 / 13 |
| Ironclad | 18 / 8 | 18 / 8 | 14 / 12 | 14 / 9 |
| Grafter | 18 / 10 | 18 / 10 | 14 / 10 | 14 / 12 |
| **All** | **17.7 / 8.3** | **17.2 / 8.7** | **15.8 / 10.0** | **15.9 / 10.1** |

A good pilot won 28 of 30 at sector 7 and 27 of 30 at 12 (Wayfarer). One who does nothing or flies off lost all 240, alone and with
three mates. By main gun (Wayfarer, sector 7, 40 each): pulse 19 / 6, scatter 15 / 4, rail 20 / 8, needlegun 19 / 18, arccaster 14 / 3, ricochet 19 / 9, beamcarbine 18 / 12, massdriver 18 / 10, acidsprayer 18 / 14.

**Where it misses what was asked** (average 14 to 17, weak 7 to 10): alone, an average pilot wins a little over 17; a weak one wins 3 to 6 in
the Mattock, Switchblade and Tendership, 6 in the Gunship at sector 12, and 16 or 17 in the Shepherd, whose pack does the work.
Easier for the first three is easier still for average pilots. Hardly anyone is shot down now (3 of 3,200 alone).
