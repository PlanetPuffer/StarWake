# Space events and close calls

Designed 2026-12-23, changed the same day after the owner saw the first version, **approved by the owner on 2026-12-24**. Pictures:
`docs/mockups/space-events/` (`flare.mp4`, two stills), made in the game with a prototype. Marks: *(Owner)* said by the owner;
*(Proposal)* proposed here and approved with the spec; *(Ruling)* a detail settled here; "measured" means scripted pilots flown in the sim, the same
sectors with and without the event (§5).

*(Owner)* "I also like your point 1, 2, 4, 5": 4 is **space that does things**, 5 is **close calls you can feel**. Not approved, so
not here: slow motion at a kill.

*(Owner, on the first version)* "I don't like needing to hide for any aspect of the space events ie the solar flare. Just make it damage less
overall and make it an area of the sector that has this so user can avoid. Just don't like the hide word, also shouldn't it be in
the chat/comms?"

So: an event is now **a place in the sector**, seen in space and on the radar. You choose to go in or stay out. The words are one line in the comms.

# Decided by the owner (2026-12-24)

*(Owner)* "And yes I like the flare and comet. Ok to drop ice storm." So:

1. **The flare's harm**: 2.5% of your full shield and hull a second, shield first. Boosting across costs about 6%, cruising across 15%, sitting in it
   from start to end about 40%.
2. **The comet is in, the ice storm is out.** The comet has one plain gift, free boost, and takes the ice storm's place at ringed giants. Our scripted
   pilots hardly used it (§5), so watch in play whether anyone does.
3. **How often**: the flare in about a quarter of runs to sector 10, for every side; as built in PR 2 it was far rarer. PR 3 brings it there.

# The design

## 1. Rules for both *(Proposal)*

| | Solar flare | Comet |
|---|---|---|
| **Where** | Star corona | Asteroid belt, wreck field, ringed giant |
| **What it is** | A river of burning gas, 360 units across, from the star right across the sector | A lump of ice, with a trail 1,000 units long behind it |
| **Seen before it matters** | 8 s: its course shows faintly | 8 s: it is seen coming |
| **Lasts** | 22 s, the last 3 dying down | about 45 s |
| **Does** | Burns what is in it, slowly | Boost is free in its trail. The lump is a rock: do not hit it |
| **The rest of the sector** | Safe. The fight goes on | Safe. The fight goes on |

- **The same for everyone**: you, wingmen, raiders, creatures.
- **You are never in it when it starts.** The flare's near edge passes 160 units to one side of you, the comet 230 *(Ruling)*.
- **When**: from sector 3, one a sector at most, 6 s into a middle wave, in two of every three sectors that can have one: 0.7 in a run to sector 9 for a
  side's pilot, one for a pilot with no side. A surprise: the route card does not show it. Drawn on its own stream from the sector's seed,
  so no other draw moves *(Ruling)*.
- **Never with** *(PR 3 let in boss sectors and three twists, and lowered the odds: see "Built")* a boss, a duel, a rival flight, a fleet battle, a capital raid, a Bloom incursion, something to protect, a twist, or a planet below.

**The words** are one line, once, in the comms at the bottom left:

> **WAYFARER** Flare coming off the star, left side. Stay clear of it.
>
> **WAYFARER** Comet passing, left side. Boost is free in its trail.

- The side is the one you see from your cockpit: left, right, ahead, behind, above or below.
- Who says it: a squadmate if you have one; else your side's control, when your side is in the sector; flying alone, your own ship.
- No centre card, no count by the crosshair, no line at the top.
- **On the radar** the place is a band at its true size: dashed while it is coming, filled once it is there.

## 2. The two events

### Solar flare (`flare.mp4`, `solar-flare.jpg`)
- **It shows first**: a faint river on the course it will take, with an edge you can see from far off. After 8 s it lights at the star and the fire runs out along it at 420
  units a second. Then it burns, and dies down.
- **In it** the shield falls, then the hull, and the shield does not come back until you leave. No words tell you: the bars fall, the shield shimmers
  and it hisses. The shimmer and the hiss are not in the prototype, and are needed: a cold reader of the film asked "am I inside it?".
- **Everyone's own steering keeps out of it**, from the moment it shows, unless they are chasing someone who is in it.
- **The clever pilot** cuts across it: whoever follows burns too.

### Comet (`comet.jpg`)
- It crosses at 80 units a second, 45 units in radius, breaking the rocks in its way. Its trail is 120 units across at the head and 260 at the end. You see through it.
- **In the trail the boost gauge fills, even while you boost.** For everyone: a raider in it can boost too.
- Everyone steers round the lump.

### Dropped
- **Shade, cover, being unseen**, and every word about it: the owner's call.
- **The ice storm**: an ice storm that does not stop anyone seeing has nothing left to do; slowing ships is not fun, and hurting them is the flare again.

## 3. Close calls *(Proposal)*
- **What counts**: passing within **8 units** of a hull and not touching it for 0.35 s after.

  | You pass | Only if |
  |---|---|
  | A rock (radius 6 or more), a hulk, a capital ship | You fly at 1.3 times your cruising speed or more: boosting |
  | A ship | You close at 100 units a second or more |
  | A missile | It was after you, and missed |

- **What you feel**: a whoosh on the side it passed, a small roll of the view, and the boost gauge ticks up by **15**. No words, no score,
  no credits.
- **It cannot be farmed.** The same thing pays once in 20 s, and nothing pays within 0.8 s of the last. At the very best
  that is 19 a second, and boosting burns 40.
- **It never interrupts aim.** The view only rolls about the crosshair, so what you aim at stays under it, and it does not
  roll at all while you fire. The ship itself is never moved.
- **Reduced motion**: no roll. The whoosh and the gauge stay.
- **Yours only**: enemies and wingmen get nothing *(Ruling)*.

## 4. What it costs to draw
Measured on an M2 Pro with `npm run gpuframe`, 1728x1000 at ratio 2, from **inside** the river and the trail, the dearest view there is.
Other work ran on the machine, so read these as close, not exact.

| ms a frame | High: without → with | Budget, High | Low: without → with | Budget, Low |
|---|---|---|---|---|
| Solar flare | 5.5 → 8.9 | +3.5 | 1.8 → 2.2 | +0.6 |
| Comet | 5.5 → 8.8 | +3.5 | 1.0 → 1.7 | +0.8 |

Both stay under the 12 ms limit, but this is not free. The gas is 16 steps through the sandstorm's own noise on High and 9 on Low; fewer steps on High is the first
thing to try if a real sector comes near the limit. Nothing is drawn or worked out when there is no event. A close call costs nothing to draw.

## 5. Is it fair?
Measured on GitHub: sectors 4, 5, 8 and 12, an average and a good scripted pilot, alone and with three wingmen, 30 or 40 sectors a figure.
"Fights on" ignores the event. "Uses it" keeps out of the flare, or boosts in the trail when it is near. "Stays in it" is the worst a pilot can do.

| | Events met | Damage taken in the sector, against no event | Its range | Time to clear | The flare's own share of a full ship |
|---|---|---|---|---|---|
| **Flare**, fights on | 364 | ×1.07 | 0.97 to 1.26 | ×1.00 | 0.4% |
| **Flare**, uses it | 364 | ×1.05 | 0.78 to 1.29 | ×0.98 | 0% |
| **Flare**, stays in it | 244 | ×1.13 | 0.95 to 1.34 | ×0.99 | 39% |
| **Comet**, fights on | 409 | ×1.01 | 0.95 to 1.16 | ×1.00 | |
| **Comet**, uses it | 409 | ×0.98 | 0.89 to 1.13 | ×1.00 | |
| **Comet**, rides it all along | 231 | ×1.06 | 0.96 to 2.12 | ×1.18 | |

- **The flare hardly touches a pilot who fights on**: 0.2 s in it on average, under half a percent of a full ship. That is what was asked for, and also its risk: many
  pilots will only ever watch it. The ×1.05 to ×1.07 is there even when the flare took nothing, so it is the fight going another way, not the fire.
- **Staying in it** cost 39% in the 15 s our pilot managed. It is a mistake, not a death sentence.
- **Raiders keep out**: 0% to 1% of their time in the flare while you are out of it, and 60% to 64% when you sit in it, because they follow you.
- **Lives**: of 80 pilots who could die, 71 lived with no flare, 75 fighting on, 73 keeping out, 64 staying in it. Comet: 69, then 68, 67 and 62.
- **The comet's gift is unproved.** Pilots who used the trail when it was near were in it 0.2 s on average, and riding it all along was no gain (the ×2.12 is the good pilot in sector 4, who is hardly hurt there otherwise). It is a gift for a person who
  wants it, not a thing that wins fights.
- **Close calls** (not changed, measured with the first version): 0.3 to 3.5 a minute; at most one point more of the time boosting (38% to 39%).
- **The bands do not move.** The difficulty curve's tests (three of its files), and those of steering, radar, HUD and radio, passed on the prototype. They fly sectors with no event in them, so PR 2
  adds its own (§6). The full suite was not run.

**Not measured**: a sector with your side's ships in it; events on a slower Mac; and whether any of it is fun.

**One cold reader** (a fresh Sonnet) said of each picture where the danger or the gift was, which side was free, and what the radar's band meant. It
found raiders hard to see against the orange, and asked for the "inside it" cue above.

## 6. Building it
Three small PRs, each with its changelog entry. The prototype is branch `space-events-try`: never to be merged, but its sim rules (`src/sim/spaceevents.js`),
look (`src/render/spaceevents.js`), measuring (`tests/tools/spaceevents.mjs`) and picture tools are there to take from. Delete it after PR 3.

1. **Close calls**, on their own. Tests: each kind counts at 8 units and not at 9; a touch pays nothing; the same rock pays once in 20 s; circling
   one rock for two minutes never adds up to endless boost; no roll while firing or under reduced motion.
2. **The solar flare**, with what both events share: the draw, the comms line and who says it, the radar's band, the steering. Tests: the same seed gives the same event;
   none in any sector of §1's list; you are outside it when it starts, in 200 seeded coronas; a second in it costs 2.5% and one beside it nothing; the line's side is the
   side it is on; a raider steers round it, and follows you in; over 30 seeds the flare itself takes under 2% of a full ship from a pilot who fights on (measured: 1.2% at most); no difficulty band moves.
3. **The comet.** Tests: the gauge fills in the trail while boosting, and not beside it; its path passes 230 units to one side of you; everyone steers round the head.

PRs 2 and 3 add their scenes to `npm run gpuframe` and keep to §4's budget. The whoosh and the flare's hiss are made with the sound builds' own tools.

## Built

### PR 1: close calls (`close-calls`)

`src/sim/closecall.js` (the rules), `src/render/closeroll.js` (the roll), the whoosh in `src/audio/sounds.js`, tests in
`tests/closecall.test.js` and `tests/closeroll.test.js`, `tests/tools/closecalls.mjs` to count them. Rulings:

- **One thing** is a whole derelict, landmark, ruin, stand or site however many spheres it has; a capital ship with its
  guns; a boss with its mounted parts; the hulks one destroyed ship leaves. So a long hulk pays once, not sphere by sphere.
- **What else is a hulk:** props, landmarks, ruins, ground sites and a boss's orbiting debris, which the sim already
  treats as rock. A station and a jump trap's Snare count as a capital ship does, at their parts too. The ground, domes, planets and stars count for nothing.
- **Your own wing is no close call.** Formation flying beside you gave about 40% of the ship passes with three wingmen,
  for nothing you did. Freighters you pass count. Parked ground units do not.
- **A pass** is closing on a thing and then drawing away from it, half a unit each way at least; it pays 0.35 s later.
  Something that only appears beside you and leaves does not count (a launch out of a bay, a ship born alongside), nor
  does one you shoot before you are past it.
- **A touch** is contact as the game has it, not only a gap of nothing: a leviathan pushes you off at its full size, a
  saw hurts from just off its hull, a ram prow strikes, a missile goes off on you. Each of those pays nothing.
- **A ship's speed** is how fast you and it move past each other (not only your own flying); a rock's, a hulk's and a
  capital's is your own speed, 1.3 times your ship's full speed without boost.
- **A missile** is one that was after you (a mine is not one), watched on after it loses you. It has missed only once it
  flies away from you: drawing one out on a boost is no miss.
- **The roll** is 0.045 rad and 0.45 s, about the ray to the crosshair; firing either trigger or reduced motion drops it.
- **The gauge** flashes as it does for any refill (Slipstream's).

### PR 2: the solar flare (`space-events-two`)

`src/sim/spaceevents.js` (the rules), `src/render/spaceevents.js` (the look), `flarePush` in `src/sim/ai.js`, the band in
`src/ui/radarmodel.js` and `radar.js`, `setFlare` in `src/audio/audio.js`. Tests in `tests/spaceevents.test.js` and
`tests/spaceeventview.test.js`. `Tab+P` brings one now; `npm run shot -- flare` steps through it. Rulings:

- **The world draws it**, not the route, since only the world knows whether a rival flight or a distress call comes to the
  sector. Nothing is added to a run or a save.
- **Something to protect** takes in a freighter's distress call; **a twist** takes in a jump trap and the sector after it.
- **It comes far less often than §1 says.** Ordinary runs to sector 9, routed at random (`tests/tools/spaceevents.mjs
  --meet`, 400 of each): 0.04 a run for a side's pilot, 0.09 for one with no side, 0.11 for a Bloom pilot. §1's 0.7 and 1
  were for both events together and count sectors that end in a boss: with those let in, both events would come to about
  0.6 and 1 a run; as §1's list and §6's tests have it, about 0.3 and 0.4. Built as the list says. Answered since:
  see PR 3.
- **Its near edge is 160 from you exactly**; its course ends short of a planet it would touch and is laid clear of a capital ship by
  40. With no room on its own side it takes the other, and with none on either it looks again each second.
- **Capital ships do not burn**, nor parts mounted on a hull. What dies in it pays nobody, as in a star's heat.
- **No flash of a blow.** The burn sets off no red flash and no arrow: the bars, the shimmer and the hiss say it.
- **The shimmer** is ripples torn back over your shield while it holds. Once it is gone your hull trails flame, as every
  ship's in it does.
- **Its line is never the one dropped** when an exchange is on: it waits, as a mate down does, and with both
  waiting both are said.
- **Control** speaks where your side holds the sector or its capital is there; a Bloom pilot has none, and hears their own ship.
- **What is in the river stands out against it**, a dark shape with no gas drawn over it: a raider in it is easier to see.
- **On Low** the gas is 8 steps, not 9, to stay in §4's budget. Measured with `gpuframe`, on a busy machine: High 5.2 → 8.3
  ms, Low 1.0 → 1.6.
- **Measured again as built**, 180 coronas flown for each pilot (sectors 4, 8 and 12, two hands, alone and with three
  wingmen), damage taken in the sector against the same one without: fights on ×1.06 (0.91 to 1.19 by setting; the flare
  itself 0.04% of a full ship, 4.3% at worst), keeps out ×1.05 (nothing), sits in it ×1.31 (33%, 45% at worst). Raiders are
  in it 0% to 1% of their time while you are not, 34% to 63% when you sit in it.

### PR 3: the comet (`comet`)

A second kind on the flare's code: `src/sim/spaceevents.js` (its course, its trail, the gauge), `src/render/spaceevents.js`
(the gas and streaks shared, its lump), the band in `src/ui/radarmodel.js` and `radar.js`. Tests beside the flare's. `Tab+P`
brings the sector's own event, or with none a comet anywhere but a corona; `npm run shot -- comet` steps through it. Rulings:

- **The gift was not worth it as designed, for one reason: the trail came too late.** It started 1,740 units off and
  passed about 22 s after its line, when the fight had moved on. Its speed, its lump and the 230 stand; what changed:

  | | As designed | As built |
  |---|---|---|
  | Passes you | about 22 s after its line | 8 s after it, the warning §1 gives |
  | Trail, across | 120 at the head, 260 at the end | 200 and 400 |
  | Trail, long | 1,000 | 1,600 |
  | Where it passes | across the sector, any way | towards you, 230 to one side of the way you fly |

  Its worth, a pilot who fights on alone in sectors 4, 8 and 12 (belts, wreck fields, ringed giants):

  | | As designed | As built |
  |---|---|---|
  | Trail within 250 of the pilot at some time | 15 of 31 sectors | 115 of 123 |
  | For how long | 5.9 s | 14.1 s |
  | First, after its line | 21 s | 3 s |
  | In it, without trying | 0.46 s | 1.4 s |

- **Flown straight on, you never meet it**, lump or trail, at any speed: its course lies in the plane 230 to your side. With
  something in its way there it comes at another slant, else on another side.
- **It comes up out of the dark** over 2.5 s, 640 units back along its course, not in from the sector's edge. Its trail
  works from then on, and it is gone once the trail's end has left the sector, about 48 s in all.
- **In the trail** the gauge fills at your ship's own rate while you boost, and at once when you stop, with no wait. A
  raider's does too. A wingman's boost never runs out as it is, and most raiders' hardly does, so the gift is mostly yours.
- **The lump is a rock under way** to everything: shots stop on it, a crash hurts by how fast you and it meet, passing it
  close pays as any rock does, and everyone steers round it. It breaks rocks and big wrecks' hulks in its way.
- **A flare no longer minds derelict hulks**, which its fire does not harm: in a wreck field they left it no room.
- **Its course is laid clear** of planets and the star's heat by its whole trail, and of derelict hulks and capital ships,
  where they will be, by 40. With no room it looks again each second.
- **It makes no sound of its own.** §2 gives it none.
- **It is pale, grey-blue**, its light its own, so it reads as ice under any star.
- **How often: the owner's answer** ("a flare in about a quarter of runs"). §1's odds gave a flare in 4% to 11% of runs. An
  event may now come to more kinds of sector, at lower odds in each:

  | | §1, and as PR 2 built it | Now |
  |---|---|---|
  | Flare | star corona | star corona; and 28% of the events in a belt, a wreck field or beside a ringed giant, off their own star |
  | Boss sector | never | yes, in a middle wave. The boss waits for it to pass, its warning too, so no boss is ever fought in one |
  | Twist | never | an ambush, an elite wave or a salvage field, which leave the middle waves alone; never an ion storm or a bounty |
  | Odds in a sector that may have one | 2 in 3 | 47% for a navy's pilot, 33% with no side, 20% for the Bloom's (58%, 36% and 22.5% since the dead ship takes some of those sectors, for the same share of runs) |
  | Two sectors running | could | never (`run.afterEvent`) |

  The odds differ by side because the sectors do: a navy's pilot flies far fewer that nothing else has a claim on. The rest
  of §1's list stands, and a nebula still has none: its fog would cover either until it was on you.
- **What that gives**, 2,000 modelled runs to sector 10 for each (`spaceevents.mjs --meet`):

  | Drawn in a run | Navy | No side | Bloom |
  |---|---|---|---|
  | A solar flare | 24% | 25% | 25% |
  | A comet | 26% | 27% | 26% |
  | Either | 45% | 47% | 47% |
- **What a comet does to a sector**, the same sectors flown with and without it (`spaceevents.mjs --kind comet`, sectors 4,
  8 and 12, alone and with a wing of three; good hands 14 a row, average up to 16). A pilot who fights on is in the trail 1
  to 3 s of each fight and takes what it took before (within 0.16 of a full shield and hull). One who rides it has free
  boost for 37 to 42 s: with a wing it clears about 35 s later, and alone good hands took up to 0.9 more, for raiders are in
  the trail with it over half their time. A gift, with no free win in it.
- **In a boss sector** (sectors 4 and 8, 12 a row, good hands) it is the same: riding the comet cost at most 0.2 more, the
  flare took nothing from a pilot who kept out and about 37% from one who sat in it, which §5 asks. In 60 such sectors
  the boss had to wait in one, for a second.
- **What it costs to draw**, from inside the trail just behind the lump (`gpuframe`): High 5.7 → 8.1 ms (+2.4), Low 1.3 →
  2.0 (+0.7), inside §4's budget though the trail is larger than the one §4 measured.
