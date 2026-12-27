# The Carrier and the Dreadnought, as proper bosses

Designed 2026-12-24. Design only: nothing in the game changes in this PR. Builds on `2026-12-21-boss-presence-design.md` (hardening,
seals, courses), `2026-12-08-boss-offence-design.md`, `2026-12-22-honest-targeting-design.md` and `2026-12-23-enemy-looks-design.md`
(the ship kit and its language). Pictures and two films: `docs/mockups/warship-bosses/`.
Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway trial of both fights in the real sim, or the ships in the real renderer (§11).

*(Owner, 24 December)* "To be honest I like the carrier and dreadnoughts, only that they were too weak and simple. But they work as
bosses as it fits the theme." To bigger ships fought in layers, in about 90 seconds: "Yes improve the dreadnought and carrier."
Before that: they should "feel like a proper boss that moves stately", and "Keep them deadly".

# Decided (2026-12-24)

*(Owner)* "I've agreed with all the rest of your designs": the three picks below stand. About 90 seconds only from sector 8, one steel
for each ship, and what you missed blows off at the next stage and still pays.

# For the owner

1. **May the 90 seconds come with the sector?** These two are the only bosses of sectors 1 and 2. If a fully upgraded ship needed 90 s
   there, a new one would need three minutes. *My pick: yes.* Meet the same two ships later and they carry more guns. A fully upgraded
   ship takes about 40 s at sectors 1 to 3, about 60 at 4 to 7, and 65 to 100 from sector 8.
2. **One steel for each ship, whoever flies it?** *My pick: yes.* The Carrier is blue-grey, the Dreadnought a warmer grey, and only
   the stripe and the engines are the side's. You then know the ship at a glance, and never take the Carrier for the ivory Meridian.
3. **When the ship reaches its next stage, should the guns or armour you missed blow off, and still pay you?** *My pick: yes*, so nobody
   has to hunt the last gun.

**Three things to know**
- **There were no approved new looks for these two to start from.** The enemy looks design leaves both alone, and no branch draws them.
  They are today's two shapes (a flat deck with an island; a long gun with a ship round it) redrawn in that design's language.
- **A fight lasts "about 90 seconds" from sector 8 only** (question 1). No other boss changes. The exact limits are in §10.
- **How deadly**: at sector 1 a new player's ship now has a fair chance (the test pilot won 5 of 5; today 0 against the Carrier, 2 against
  the Dreadnought). From sector 4 a ship with no upgrades loses, as it nearly always does today. The Carrier hits harder than today; the
  Dreadnought hits less each minute, over twice the minutes.

# 1. The two fights in short

**The Carrier.** You fly along its flight deck and knock out the guns, while strikes roll off the catapults ahead of you. The front of the
deck breaks away; now its bays open in its sides, launching with escorts beside them, and you take those. Then the bridge is bare: it
sends its last fighters, and you finish it there.

**The Dreadnought.** It lies side-on and fires its great guns one after another, bow to stern, at where you are going. You turn as they
stop swinging, come in under them and shoot its armour off in slabs. Then you go over the top, between the gun rows, for the missile racks on
its spine. Last its prow falls open, and the great beam it hid sweeps across you. Its open core is where you hurt it most.

| | Carrier | Dreadnought |
|---|---|---|
| Where you spend the fight | Over its deck, then off its sides, then by the bridge | Under its guns, then over the top, then at its bow |
| What it asks | Keep moving among many small things | Read one big thing and turn in time |

# 2. Size

| Long | You | Boss today | Cruiser (planned) | **These two** | Capital |
|---|---|---|---|---|---|
| Units | about 6 | 135 to 160 | 320 to 330 | **420 and 425** | 880 to 900 |

*(Proposal)* Half a capital, and three to four times today. Picture `11-sizes.jpg`.

- **Not a cruiser**: a third longer, twice as deep, a tower on top, and its own hull bar. A cruiser is one job on a slim hull.
- **Not a capital**: a capital is a place you go round; this is a ship that comes for you.
- **The same length in every sector** *(Ruling)*. What grows is what is fitted (§3): a small one at sector 1 would be today's again.

**How the boss Carrier is not a raid on the Meridian** *(Ruling)*

| | The Meridian | The Carrier |
|---|---|---|
| Moves | Holds its place | Under way, turns, runs past you |
| Hull | Takes no harm | One hull bar you wear down |
| What to do | A line of steps: shield, fire control, bay, in three sections | No steps: shoot anything open, in any order |
| Mends | Repairs its fighters | Nothing is mended |
| Ends | A finisher | It breaks up when its hull is gone |

# 3. What is fitted, by sector

*(Ruling)* Three forms of each. The empty places show, so a ship met later looks like the same ship, better armed. Pictures
`12-carrier-by-sector.jpg` and `13-dreadnought-by-sector.jpg`.

| | Sectors 1 to 3 | 4 to 7 | 8 on |
|---|---|---|---|
| **Carrier**: twin deck guns | 4 (other mounts lidded) | 6 | 8 |
| … bays in its sides | 2 (two plated over) | 4 | 4 |
| … flak guns on the hull | 4 | 4 | 4 |
| … escorts, from its second stage | none | 2 strafers | 2 gunboats |
| … mines from its keel | none | yes | yes |
| **Dreadnought**: great guns a side, three barrels each | 3 | 4 | 5 |
| … armour slabs a side | 2 loose, 2 riveted on | 3 and 1 | 4 |
| … missile racks | 3 | 3 | 3 |
| … small twin turrets, two above, two below | 4 | 4 | 4 |
| … rolls to bring its guns round | no | slowly | slowly |

A riveted slab is hull: it does not come off and guards nothing. A new player meets every stage of the fight, and fewer things at once.
The loose slabs are the ones nearest the bow, and the guns and bays fitted first are the first in `plan.js`'s lists. The pictures of
sectors 1 to 7 show all four slabs, since a riveted one looks the same but for its bolts.

# 4. The rule both fights share

*(Ruling)* Three stages, at the start, 65% and 30% of the hull (today 60% and 30%).

- **Each stage has one kind of thing guarding the hull.** While any of them stands, only 40% of what you do to the hull counts, as today;
  but it is taken off **after** the hardening below, not before, or shooting straight at the hull would be the quicker way.
- **Each one you break tears a share of the hull with it**: 12% of the whole, shared over that stage's, so 24% over the fight.
- **The next stage's are shut away until it comes**: they take no harm, are not picked and do nothing.
- **At the mark** the hull seals for 5 s, as now, and what is left of the last stage's goes with a blast. It tears nothing, and pays you.
- **If all of a stage's are broken before the mark**, the hull simply takes your fire in full until then.
- **The last stage has no guards.** It has one **weak point**, a part with no hull of its own that passes what it takes to the ship, half
  as much again, also counted after the hardening.
- **It turns toward you the side that still has guards**, at its own slow pace: the Carrier in its second stage, the Dreadnought in its
  first. You never have to chase it round for the last bay or slab. A captain would do it too: a bay wants to launch at you, and armour
  belongs between you and the ribs.
- **A pilot low over its deck or spine is not "in its way"**, so it holds its line under you *(today it would look for a new one every 3 s)*.

Taking the guards first is the quicker way for nearly every full kit; the arc gun's jumps break guards by themselves (§11).

Hardening stays: fire past a point is worth less, and that point (`knee`, and `free`, the part never cut) drops with the form. That is what
makes the fight longer.

| | Hull, ×sector | `knee` / `free` at sectors 1 to 3 | 4 to 7 | 8 on | Each guard's hull, ×sector, by form |
|---|---|---|---|---|---|
| Carrier | 1,300 at 1 to 3, then 1,380 | 0.0115 / 0.0085 | 0.008 / 0.0075 | 0.0044 / 0.0066 | gun 80, 70, 55; bay 130, 160, 120 |
| Dreadnought | 1,400 | 0.014 / 0.010 | 0.008 / 0.0075 | 0.0044 / 0.0066 | slab and rack 110, 110, 85 |

Bays, slabs and racks carry 40 of shield on top, as today's bays and vents do; the great guns (170) and small turrets (70) grow with the sector too. The form goes by `sim.curve`, as a boss's attacks do
(the sector, where there is one). Encounters shows the third.

# 5. The Carrier

## Its stages

| | 1. The guns | 2. The bays | 3. The bridge |
|---|---|---|---|
| Guards | The deck guns | The bays | None. Weak point: the bridge |
| You | Fly along the deck, or over it | Come at its sides | Go for the island |
| It launches | Two at a time off the bow catapults | Two at a time out of a bay | Its reserve, from hatches in its belly |
| It moves | Long straight runs past you | Lies side-on, a standing bay toward you | Its long runs again |
| Changes at the end | The front of the deck, its catapults and the guns left go | The bays left burn out dark | It breaks up |

## What each loss changes

| Lost | What it can no longer do | What you see |
|---|---|---|
| A deck gun | One gun fewer over the deck: its corner is open | The house blown off, its ring burning |
| The fore deck | Launch strikes | It drops away; the bare frames of the bow stand up |
| A bay | Launch or throw flares from there | Doors twisted, dark inside, fire and smoke aft |
| All the bays | Launch or throw flares at all. Its reserve comes at 30%, no longer as the last bay falls | Both sides dark |
| The bridge's shutters (they drop by themselves at 30%) | Hide its bridge | A bright band of windows |

## Its attacks

Damage is before the sector's growth; a bolt is 6. Three figures with bars are for sectors 1 to 3, 4 to 7, and 8 on.

| Attack | Stage | How often | Damage | How you see it | Your answer |
|---|---|---|---|---|---|
| Deck guns, twin bolts | 1 | 0.63 / 0.72 / 1 s a gun | 6 a bolt | Barrels follow you, a glow before each shot | Weave. Fly low: they reach no lower than 10° over the deck, so the far ones cannot bear, and they turn slowly (40° a second) |
| Strike off the deck | 1 | A pair every 9 s, at most 6 flying | Theirs | The deck lights run forward for 2 s, then two fighters roll | Shoot them on the catapults: they fly straight |
| Strike from a bay | 2 | A pair every 6 s from each open bay, at most 6 flying in all | Theirs | That bay brightens for 2 s | Hit the bay while it is lit |
| Flak from the hull | all | 1.8 / 2 / 2.3 s; a fifth sooner in stage 2, two fifths in stage 3 | 10 within 22 | Today's ring, 0.8 s ahead of the burst | Turn off the ring |
| Side flares | 2 | 4 every 8 s, from a standing bay's side, at a ship off that side within 250, never over the deck | 15 each | Four bright flares climb off that side, 3 s | Shoot them, boost off, or go over the deck |
| Mines from the keel, sector 4 on | 2, 3 | 3 every 14 s, only if you are under it | The game's mines | A hatch opens, the mines drop with their usual warning | Climb out from under, or shoot them |
| Last reserve | 3 | At once, then every 6 s, at most 6, the first an elite | Theirs | Belly hatches light | Clear them, or ignore them for the bridge |

The flares still take the missiles and mines you send at that side, as today, while a bay there stands.
It never rams *(Owner, earlier)*. More guns, each slower, so that a fight twice as long does not hurt twice as much.

**Escorts and fighters** *(Ruling)*: fighters are the holder's, as today. Never more than 6 fly at once, **escorts counted**. The
escorts keep within 150 of a standing bay and turn on whoever shoots at it. When the last bay goes they join the rest. They come
once, as stage 2 begins, are not replaced, pay as their kind does, and are the sector's own strafers or gunboats.

**How it moves** *(Ruling)*: today's course, wider and slower. It passes 600 off (today 470), at up to 40, turning 7° a second (today
11°): `reach` 600, `round` 70°, `moved` 560, `turn` 24. You can sit over its deck: it does not throw you off, its guns do.

**A run along the deck**, bow to stern, was flown in the trial: 6 to 12 hull at sector 1 flown straight, 2 to 6 weaving; 20 to 30 and 6 to 18 at
sector 8. The first trial had flares over the deck and lost 50 a run, which is why they now stay off it.

## The craft on its deck are its strikes (Owner, 25 December)

The fighters standing on the flight deck are the first stage's strikes: seven on the deck and one by the lift, as many as the
stage launches. For each strike two leave their places, roll to the catapults while the deck lights run, and launch; their
places stay empty. A pair every 9 s, at most 6 flying. A stage that outlasts them brings more up the lifts, seen coming up;
none appears out of thin air. They can be shot where they stand or roll, by anything: one shot is one fewer to take off (a
reward for a run along the deck, not needed to win). Once the fore deck goes, what still stands aft stays and no longer
launches; if the ship dies they burn with it. A bay's fighters are its own, on top of these. Parked and flying it is the same
fighter: same model, size and paint.

# 6. The Dreadnought

## Its stages

| | 1. The broadside | 2. The racks | 3. The beam |
|---|---|---|---|
| Guards | The armour slabs on its sides | The missile racks on its spine | None. Weak point: the open core of the beam |
| You | Turn as the guns settle, then come in under them | Over the top, between the gun rows | Cross its bow, hit the core as it charges |
| It moves | Lies side-on to you, a side with slabs left toward you, 330 to 580 off | The same, and from sector 4 rolls slowly to bring a gun row up | Side-on between beams; turns its bow on you to charge and sweep, and closes to 420 |
| Changes at the end | The slabs left fall; bare ribs | The racks left burn; the two halves of its prow fall away | It breaks up |

## What each loss changes

| Lost | What it can no longer do | What you see |
|---|---|---|
| A slab | Cover the ribs there; once all are gone, both sides, your hits count in full | A 60-long plate turns away, ribs and lit pipes behind it |
| A great gun (any time, 170 hull; no guard) | That gun's part of the broadside: a gap in the row | The house gone, the ring burning |
| A rack | A third of its missiles | Tubes burning on the spine |
| All the racks | Fire missiles at all | The spine dark |
| The prow (by itself at 30%) | Hide its beam | Two great wedges fall off to either side |

## The rolling broadside

The one new attack, and the heart of this ship. *(Ruling)*
1. **1.2 s before** the first shot a lamp lights on each gun of that side and the barrels swing after you. `BROADSIDE` shows, as it
   does for a capital's.
2. **0.5 s before**, the barrels stop. That is your moment.
3. The guns fire bow to stern, 0.3 s apart, three shells each, at **where you would be if you had flown on as you were**.

It starts one only at a ship it can see, on that side, as far off as any shot of yours can hit it from (3,300; see *The long guns*
under Built). Lose it (a cloak, a storm, off its arc) before the barrels stop and it starts again; after that they fire where they
were laid. A rock in the way stops the shells. The first comes 2 s after it arrives, and later far off, as every rest there is longer. The shells are 3 round and stray 0.4° (today's bolts 1°),
so a ship that turned is missed by all of them.

So a pilot who holds the line is hit, and one who changes course is not. The other answers: leave its arc (75° either side of straight
out: over the top, underneath, off the bow or the stern), or break guns. A side with a gun gone has a hole in its row to fly through.

*Added by the owner (24 December 2026):* "make it so the last shot it fires from the side cannons be the one similar to our
secondary ... the shot that if it reaches proximity it blows up (not the mines)". The last shell of a side's broadside (the
third of the last gun that can still fire) is a flak shell; it replaces that shell, adds none.

## Its attacks

| Attack | Stage | How often: 1 to 3 / 4 to 7 / 8 on | Damage | How you see it | Your answer |
|---|---|---|---|---|---|
| Rolling broadside, 3 shells a gun, 640 a second | all | 6 / 7 / 8 s; 1 s sooner in stage 2, 2 s later in stage 3 (0.5 s sooner at 4 to 7, 1 s later from 8: PR 7); past 650 off, as much longer as you are farther | 7.5 / 6 / 6 a shell | Above | Turn as the barrels stop |
| Missiles, one a standing rack | 2 | Every 9 s | Today's | The racks' lids glow 1 s; they go straight up first | Flares, or lead them round |
| Small turrets, 70 hull, not guards | all | 0.63 / 0.72 / 1 s each; a third sooner in stage 2, half in stage 3 | 6 a bolt | Bolts | Keep moving, or break them. They cover above and below |
| The beam | 3 only | 4 s of rest, 2 of charge, two passes of 3: about every 12 s (today's last pattern) | 45, today's | The core lights ring by ring for 2 s, a thin line shows, then 3 s of sweep | Turn square across the line and hold, or boost |

- **Each stage brings one new thing**: the broadside, then missiles, then the beam. The racks are gone by the last, so it has no missiles
  *(today it has both)*.
- **The beam is never fired before stage 3** *(Owner: the "main beam exposed at the end")*.
- **No spot is safe for long**: above and below are out of the great guns' arc, but in the small turrets', and from sector 4 it rolls
  up to 20° at 4° a second toward you.

**How it moves**: up to 38, turning 6° a second (today 10°): `reach` 580, `round` 70°, `moved` 560, `turn` 26, `swing` 200. No escorts: it needs none, and it keeps the two fights apart.

# 7. How they die

*(Ruling)* The hull reaches nothing and it stops firing at once; its fighters fly on. Four small blasts run along it over 2.5 s, then it
breaks in **three**, at the places the fight had already torn, a larger blast at each break. **None of it harms you**, as today: you have
won, and pay and the clear count at the first moment. The pieces drift apart, turning, their edges glowing. They are solid, each the boxes
of its part of the hull, and are gone after 20 s or with the sector. Picture `10-breaking-up.jpg`.

# 8. Targeting and words

- **The pick stays as honest targeting has it**: by angle, only what your gun can reach and hurt. This stage's guards, the great guns and
  the small turrets are picked; so is the hull.
- **A bay or rack whose turn has not come** gets the dashed bracket and one new word, `SHUT`. A dead or riveted part gets none.
- **The weak point is picked as a part**, so the bracket and the lead sit on the bridge or the core.
- **The boss bar** has two ticks, at 65% and 30%, and says the stage for 3 s as it begins (today only the second and third do). These take
  the place of today's notes and of the Carrier's `LAST STAND` card:

| | Start | 65% | 30% |
|---|---|---|---|
| Carrier | `TAKE ITS GUNS` | `ITS BAYS ARE OPEN` | `ITS BRIDGE IS BARE` |
| Dreadnought | `BREAK ITS ARMOUR` | `RACKS ON ITS SPINE` | `ITS BEAM IS OUT` |

No new buttons, no step list. The Encounters entries are rewritten to match.

# 9. Look and paint

- **The Carrier** reads by its flat deck on posts over a slim hull, two catapults in a forked bow, guns in tubs along the edges, an
  island aft on one side. **The Dreadnought** reads by its deep straight sides, a row of great turrets a side, a long closed prow.
- **Paint** *(Proposal, question 2)*: steel is the ship's; stripe and engines the holder's: ochre for raiders, blue for the Compact,
  bronze for the Hegemony. Picture `14-who-flies-them.jpg`. Red is on nothing. Today's rule for who flies a boss stays.
- **Windows** in short rows on the island and tower, and few on the hull. Every gun stands in a ring let into the deck.
- **Light means something**: deck lamps are a strike, a lit bay is a launch, gun lamps are a broadside, lit rings are the beam.

# 10. What stays, what moves

- **Pay** stays `bosspay.js`'s, weights and bands: both take the same places. The parts share it as now, by points, and what
  falls at a mark pays its share. A fight up to twice as long for the same pay is still a sector's boss, and prices in the dock hang on it.
- **The difficulty model** (`tests/curvekit.js`): `bossSoak(s)` reads a boss's hull, `knee`, `free` and parts from its form at `s` in
  place of one set. Like today's it counts every part, great guns and small turrets too, so it reads the Dreadnought long. Seconds, today
  to new:

| Sector | Carrier, stock / maxed | Dreadnought, stock / maxed | The pool's mean, maxed |
|---|---|---|---|
| 1 | 67 to 74 / 58 to 66 | 76 to 87 / 61 to 66 | 60 to 66 |
| 4 | 73 to 102 / 60 to 86 | 84 to 132 / 65 to 98 | 55 to 69 |
| 8 | 79 to 130 / 63 to 113 | 93 to 179 / 69 to 133 | 58 to 72 |
| 12 | 84 to 134 / 64 to 114 | 99 to 189 / 71 to 138 | 60 to 75 |

  The model's attrition is the waves' alone, so no curve band moves. The harness also asks that a sector without a boss take
  at most 1.1 times as long as one with; it takes a fifth as long at sector 8
  (0.20, today 0.23) and at 12 (0.22, today 0.26).
- **The limits in `bosstime.test.js`**, for these two alone, a fully upgraded ship: 30 to 60 s at sectors 1 to 3 as now, 45 to 80 at 4 to 7,
  60 to 110 from 8. A stock ship's most, 90 s at sector 1, holds. No test limits a stock ship later; one took 171 s at sector 12.
- **A sector with one of them lasts 30 to 50 s longer from 8 on.** That is the point, and only two bosses in eight there.

# 11. Measured

**Seconds to kill, ten full kits / half upgraded / stock** (`bossfights.mjs`'s pilot, three seeds, the middle one, the quicker of
straight at the hull and guards first):

| Sector | Carrier today | Carrier new | Dreadnought today | Dreadnought new |
|---|---|---|---|---|
| 1 | 35 to 45 / 42 / 63 | 31 to 54 / 42 / 66 | 34 to 43 / 40 / 69 | 37 to 49 / 44 / 61 |
| 4 | 38 to 46 / 44 / 81 | 53 to 73 / 58 / 106 | 36 to 44 / 42 / 81 | 50 to 73 / 59 / 146 |
| 8 | 39 to 48 / 46 / 92 | 64 to 97 / 74 / 121 | 36 to 47 / 44 / 89 | 71 to 96 / 81 / 142 |
| 12 | 39 to 49 / 48 / 97 | 65 to 97 / 78 / 125 | 37 to 48 / 46 / 80 | 69 to 93 / 87 / 171 |

- The spread between kits is 1.30 to 1.75 (at least 1.2 is asked).
- **Guards first is quicker by a third to a half**, a rail gun at sector 8: 75 s against 124 at the Carrier's hull, 73 against 135 at the
  Dreadnought's. The arc gun is about even; so is a stock ship against the Dreadnought from sector 4.
- The pilot goes round to a bay a little sooner than in today's tests: from above, the deck's edge hides one.

**How deadly.** The same pilot on its own hull, with half of every hit landing, as if it dodged the rest. Fights won of five:

| Sector | Carrier today, half upgraded / stock | New | Dreadnought today | New |
|---|---|---|---|---|
| 1 | 5 / 0 | 5 / 5 | 5 / 2 | 5 / 5 |
| 4 | 5 / 0 | 5 / 0 | 5 / 2 | 5 / 0 |
| 8 | 5 / 0 | 5 / 0 | 4 / 2 | 5 / 0 |
| 12 | 5 / 0 | 5 / 0 | 2 / 0 | 1 / 0 |

So **kinder at sector 1**, where a new player flies a stock ship, and from sector 4 about as hard as today. The full kit flown (rail) won
all of its fights. Hull lost a minute by a pilot who circles and never dodges, the mean of the three stages (an ace who dodges loses 0 or 1):

| Sector | Carrier today | New | Dreadnought today | New |
|---|---|---|---|---|
| 1 | 275 | 364 | 317 | 119 |
| 8 | 411 | 536 | 522 | 234 |
| 12 | 457 | 600 | 610 | 288 |

The Dreadnought's is lower because its first stage asks little of one who only circles far off, and the fight is longer. The least that
`carrierfight` and `dreadnoughtfight` ask (150 and 40) holds.

**Cost.** The step takes the same time as today's bosses', within what the machine's noise allows: 0.06 to 0.08 ms a step in the middle of a
fight at sector 12, 0.13 at its worst five seconds, where today's prism is 0.13. Frames, milliseconds, best of four on a busy machine,
1728x1000 at ratio 2:

| High (Low) | Nobody there | Today's | Carrier, whole | Dreadnought, whole |
|---|---|---|---|---|
| The whole ship in view | 6.1 (1.3) | 6.1 (1.2) | 6.5 (1.9) | 6.9 (1.7) |
| Close | 6.0 (2.0) | 6.1 (1.2) | 7.4 (2.5) | 7.4 (2.5) |
| Along the deck | 6.0 (2.2) | 6.0 (1.2) | 7.1 (2.2) | 7.9 (2.7) |

- **Hurt, they cost up to 8.8 (Carrier) and 10.7 (Dreadnought)** in the same views, if the shader for torn plate runs over all of it. The budget is 12 with the
  whole fight on top, so *(Ruling)* the build paints wounds only on the piece that is hurt, and may cost at most 3 ms more than today's
  in any view. That is a limit to meet, not a measurement.
- About 57,000 more triangles than today's Carrier at most (the hull, all parts and doors), and as many draws (60 against 65).

**Not in the trial**: escorts, keel mines, the roll, fewer missiles for a lost rack. The weak point is in it as half your fire landing on it.
The first three add danger; the PR that builds each measures it. Nothing here has been played.

# 12. The build

Seven PRs in this order; each keeps every test's band. Full tier but 6.

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | **Guards by stage**: `boss.js` gives a boss its forms (`BOSS_FORMS`: from which sector, hull, `knee`, `free`, parts) and each part its stage; armour counted after the hardening (`damage.js`), shut parts, what falls at a mark, the model's terms. Used at once by today's two ships, hulls and bands as they are: the Carrier's turrets guard stage 1 and its bays 2, the Dreadnought's batteries 1 and its vents 2. Bosses without stages keep today's armour | yes |
| 2 | **The Carrier's new hull** at its size, its parts and solids, its course, room to arrive: `findBossSpot` clears 230 round these two and sets them 750 to 1,000 off (today 500 to 750), so the whole ship is in view and off your nose | yes, the spot |
| 3 | **The Carrier's fight**: strikes off the deck, the bays' launches, the weak point, what it says | yes |
| 4 | **The Dreadnought's new hull**, parts, solids, course, lying side-on | no |
| 5 | **The Dreadnought's fight**: rolling broadside and its shells, racks, the beam last | yes |
| 6 | **Breaking**: wounds, slabs, deck and prow as falling pieces, the break-up | a little: it says what fell |
| 7 | **From sector 4**: the roll *(escorts and keel mines are the Carrier's alone)* | no |

- The bands of these two move in 3 and 5, with each fight; 2 and 4 keep today's fight, retuned to stay in today's band.
- 1 before all. 2 and 3 can go beside 4, but 3 and 5 not at once.
- **Files**: `src/gen/warships/` (from the mockup's `carrier.js`, `dreadnought.js`, `parts.js`, `plan.js`), `gen/shipplan.js`,
  `sim/boss.js`, `damage.js`, `ai.js`, `course.js`, `targeting.js` (`SHUT`), `encounterfacts.js`, `ui/hud.js` (it reads `BROADSIDE` off capitals only,
  and the armoured bar off `guard`), `ui/messages.js`, `render/` for the paint (from `paint.js`) and the pieces. **Deleted**: today's
  `carrierDesign` and `dreadnoughtDesign` and what only they use, and the mockup's code once the build carries it.
- **`ROLE_STATS.guard` can no longer say who guards**, since a gun guards in stage 1 only: one function, `guardsNow(boss)`, takes its place
  for these two in `world.js`, `hud.js`, `showpilot.js`, `tests/bosskit.js` and `tests/bosstimekit.js`.
- **New roles**: `deckgun`, `slab`, `rack`, `bridge`, `core`; the great gun and the bay keep `broadside` and `hangar`. Points as today's
  `turret` for a gun, `hangar` for a bay, `vent` for a slab or rack; the weak points none. Places are `plan.js`'s (its `tubes` are the racks,
  its `cheeks` the prow's halves), the great guns' barrels 6 above their rings. The bridge stands at (41, 57, 50), 12 round, the core at
  (0, -3, -205), 14 round, and the beam leaves at (0, -3, -222).
- **Of the enemy looks build plan it replaces nothing**: that plan leaves both ships alone, and only that line of it is now out of date.
  Its step 1 (the engine glow's dial) should land before PR 2, or PR 2 brings it.
- **With other designs**: the cruisers use the same `BROADSIDE` word and break in three the same way; whichever is built first
  makes the shared piece. The Arsenal and the Swarm can use PR 1's stages.

**Tests**
- `tests/bosstime.test.js`: for these two the band by sector: 30 to 60 s, 45 to 80 from 4, 60 to 110 from 8. Stock limits, the spread and
  every other boss are not touched. Sectors 4 and 8 join what it flies for these two. New: guards first is the quicker way for at least
  eight of the ten full kits at every one of those sectors.
- `tests/curve.test.js`, `tests/curvekit.js`: the terms of §10.
- `carrierfight` and `dreadnoughtfight`: today's limits on hull lost kept (a pilot who never dodges loses at least 150 and 40 a
  minute, an ace at most 15 and 10), one row a form. The Dreadnought's tests of its beam read stage 3 only, and of its missiles stages 1
  and 2, where each now is. Its ace learns the broadside's stop. New: a pilot who turns at the stop is missed by
  every shell, and one who holds the line is hit by most; a pilot who weaves down the deck at sector 1 loses at most 8 hull a run, and less than one who flies it straight.
- `carrier`, `carrierweapons`, `dreadnought`, `bosscourse`, `bossspot`, `partsfit`, `bossparts`, `bossstaying`, `bosspresence`: rewritten where they
  state today's parts. New: a shut part takes nothing and is never picked; what is left at a mark goes, tears nothing and pays; no more
  than 6 fly, escorts counted; every part's mount is on the drawn hull; solids fit what is drawn within 8 on most shots.
- `perf` and `arenaperf` as they are.
- **By eye**: `npm run shot` scenes for both ships whole, in each stage and breaking, and `npm run gpuframe` with a scene beside each.

**Version**: minor.

# 13. How the pictures were made

They were drawn by mockup code that went once both ships were built (it is in git history): every picture and film in the real
game's page and light. In the pictures and films the ships and their pieces are the
mockup's; your ship, the fighters, the Meridian, the sky and the blasts are the game's. The blasts look a little square: that is the
game's known square glow, which has its own fix coming.

A fresh reader, shown the pictures without words, told the two ships apart in all but the smallest pictures: one as an aircraft carrier in
space, with a runway, lit side bays and a burning bridge; the other as a battleship with a hidden giant cannon in its bow. "They read as
serious machines", and the view along the deck and the broadside were the best. It read the fights in the right order. It found the
first drawings' gun mounts stuck on, the shells like lamp tubes, the bays too bright, the bare bow like a hole, the fires like lace and
two squares hovering over the deck; all were redrawn. It still could not tell from the film alone that the falling wedges were the prow.

# Built

## PR 1: guards by stage

- **`BOSS_FORMS`** (`src/sim/boss.js`): each boss's list of forms, `{ from, hull, knee, free, parts }`; `parts` names, by role, the
  `stage` a part guards in and its own `hull`. `bossForm(role, sector)` picks the last one from that sector or before. The two ships have
  one form each today; their hull and `knee` are no longer in `ROLE_STATS`. A boss with no forms reads `ROLE_STATS`, as before.
- **A stage is the phase of that number.** Who guards is asked in one place, `src/sim/stages.js`: `guardsNow(boss)`, `isGuarded(boss)`.
- *(My call)* **A shot on a shut part lands on the hull**, as one on a gland lands on its plate, so nothing you fire is lost: acid
  there burns the hull, a ram prow strikes the two once, and an EMP passes the part by.
- *(My call)* **The hull you hold gives way to a part shut into it that your aim has rested on** for 0.25 s, as a held part does; no
  other ship does. Without it the hull held the bracket and `SHUT` was hardly ever seen.
- *(My call)* **Both ships' first mark moves from 60% to 65% now**, as §4 has it, since the stages hang on it.
- *(My call, from the harness)* **The guards' hulls, and the Dreadnought's `knee`, are retuned to keep today's bands.** With today's numbers
  a stock ship took 93 to 98 s over the Dreadnought at sector 1 (90 allowed), and a full kit up to 64 s at sector 12 (60 allowed). Now a turret
  has 55 (was 70), a bay 120 (160) and a battery 100 (170). That let the quickest kits kill a Dreadnought at sector 1 in about 31 s (30 is the
  least allowed), so its `knee` is 0.012 (0.014), which makes it 34. No limit in `bosstime` moved.
- **The boss bar** says `ITS BAYS ARE OPEN` at the Carrier's 65%, and `ITS HULL IS BARE` at both ships' 30%: `LAUNCH BAYS SURGING` and
  `ALL GUNS` were no longer true. PRs 3 and 5 bring §8's words.
- **The Carrier's last stand** begins as its bays go: at 30%, or sooner if you break both.
- **What falls at a mark is your kill**: it pays its share and counts to your combo, and the whole fight still pays what `bosspay.js` says.
- **Left for later PRs**: the new hulls, sizes, attacks and weak points; the ship turning its guards toward you; the stage's words at the start.

**Seconds to kill**, as in §11 (ten full kits / half upgraded / stock, three seeds, the middle one):

| Sector | Carrier before | Carrier now | Dreadnought before | Dreadnought now |
|---|---|---|---|---|
| 1 | 35 to 45 / 42 / 63 | 36 to 50 / 44 / 68 | 34 to 43 / 40 / 69 | 34 to 48 / 45 / 79 |
| 4 | 38 to 46 / 44 / 81 | 38 to 53 / 55 / 78 | 36 to 44 / 42 / 81 | 36 to 50 / 47 / 92 |
| 8 | 39 to 48 / 46 / 92 | 40 to 53 / 50 / 97 | 36 to 47 / 44 / 89 | 37 to 52 / 54 / 115 |
| 12 | 39 to 49 / 48 / 97 | 41 to 53 / 49 / 90 | 37 to 48 / 46 / 80 | 39 to 52 / 53 / 116 |

**Hull lost a minute by a pilot who never dodges**, by stage: the Carrier 120, 261, 342 (before 204, 262, 358); the Dreadnought
47, 27, 100 (before 47, 413, 490), as its batteries are gone after the first: **it is much quieter from 65% on until PR 5
brings its new attacks**. The limits (150 and 40, the mean of the three) hold. An ace still loses none.

## PRs 4 and 5: the Dreadnought's hull and its fight

PR 1 came in with them (it was held open so that no release has its quiet Dreadnought), and as much of PR 6 as this ship needs: what falls off it, its bow and
its breaking in three. The design is `src/gen/warships/dreadnought.js`, the fight `src/sim/dreadnought.js`, the picture `src/render/warshipview.js`, the breaking `src/sim/breakup.js`.

- **One design a form, read by both sides**: the sim's mounts, solids and break lines and the drawing come from the same numbers. The drawing is the
  mockup's. *(My call)* Three boxes of the solid hull and the aft turret on the spine moved a little so that they fit what is drawn.
- *(My call)* **A great gun lifts 75° and dips 45°.** A side warns only while one of its standing guns could reach you.
- *(My call)* **Its shells meet at you.** Each barrel is laid on its own with the shell's flight counted in, so a pilot who holds the course is hit by most
  of them, as §12 asks. From the first of the warning each is laid for its own turn to fire, so that at the stop it is still. It costs that pilot more than the trial's figures (below). One who turns at the stop is missed by all of them.
- *(My call)* **It lies side-on to where you will be in five seconds.** Turning at 6° a second to where you are, it was side-on to a pilot who circles it
  65% of the first two stages; now it is 87%.
- *(My call)* **It asks for room by its own shape** (`course.js`, `wide` and `slow`): half its beam at the bow, middle and stern, and it turns slower where no way
  has room. Two rules of every boss's course were wrong for a ship this long and are mended for all: a leg is looked at to its end, not 30 s on, and one whose end has slipped
  inside the turning circle is given up rather than circled. It turns at 25 of speed, a third under its run.
- *(My call)* **It measures 235 from its middle**, where the mockup's half length was 217: the bow tip is that far out.
- *(My call)* **The beam's arc stays where it was laid as the bow swings** (`carryBeam`). The bow is 222 ahead of what the ship turns about, and its swing alone took the beam off
  a pilot who did nothing.
- *(My call)* **Missiles leave straight up out of their tubes and then curve to you.** The racks keep their clock back while they cannot see you, so the lids always glow their whole second.
- *(My call)* **At a mark nothing flies off the Dreadnought but its own pieces**: the loose panels other bosses shed are left out. Its slabs and its bow drift off to be seen, not hit;
  the three pieces it dies in are solid, as a few spheres each.
- *(My call)* **Nothing says `SHUT` at its bow.** The beam's core is not seen until the bow falls; a shut rack is, as §8 has it.
- **The Encounters show it once**, at its full form.
- **The course tests ask less of this ship than of the old one**, as it turns at 6° a second by the design, where that turned at 10: 175° a minute round a pilot who is still (200; it flies 183 to 189), its nose
  25° off you by the end of a seal (65), 20 of speed between lances (25), and 3 lances and one bearing down in 90 s (4 and 2). A leg it left before it was under way, to lie side-on, is not
  held to a leg's speeds. The Carrier's are as they were.
- **The timing pilot has ways of its own round this ship** (`bosstimekit.js`): it flies wider, off the nearest of the hull and not its middle, and takes a part for in sight a little sooner. Flown as at any other boss
  it went aft of a ship so long, and the guns' deck hid the slabs from it. Every other boss is timed as before.
- **Words** as §8. The model reads the form it flies at each sector (`bossSoak`); no curve band moved.

**Seconds to kill** (ten full kits / half upgraded / stock, three seeds, the middle one). The limits are §10's and hold; the spread is 1.25 to 1.38.

| Sector | Before | Now | The trial |
|---|---|---|---|
| 1 | 34 to 43 / 40 / 69 | 38 to 52 / 43 / 72 | 37 to 49 / 44 / 61 |
| 4 | 36 to 44 / 42 / 81 | 53 to 70 / 61 / 109 | 50 to 73 / 59 / 146 |
| 8 | 36 to 47 / 44 / 89 | 72 to 90 / 86 / 142 | 71 to 96 / 81 / 142 |
| 12 | 37 to 48 / 46 / 80 | 73 to 97 / 85 / 141 | 69 to 93 / 87 / 171 |

**Flown with their own hull, half of every hit landing** (five fights each): every full kit and the half upgraded ship win all five at 1, 4, 8 and 12. A stock ship wins 5, 2, 3 and 0
(before, the half upgraded ship won 5, 5, 4 and 2, and a stock ship 2, 2, 2 and 0).

**Hull lost a minute by a pilot who never dodges**, by stage and the mean of the three. An ace loses none at any sector.

| Sector | Before | Now | The trial's mean |
|---|---|---|---|
| 1 | 47, 413, 490: 317 | 132, 845, 184: 387 | 119 |
| 4 | not measured | 108, 881, 249: 413 | not measured |
| 8 | 522 | 240, 1128, 434: 601 | 234 |
| 12 | 610 | 338, 1294, 544: 725 | 288 |

**It is the second stage that kills who does not move**: guns, turrets and missiles together, twice the old ship's worst. Kept, as the owner asked for it deadly and a pilot who
dodges half of it wins with less trouble than before. `BOSS_PHASES`' `rest` in that stage (−1 s) is the number to raise if it is too much.

**Frames**, High (Low), best of five, 1728 by 1000 at ratio 2, 5.5 (1.0) with nobody there:

| View | The old hull | The new, whole | Its armour and bow gone, all of it burning |
|---|---|---|---|
| The whole ship | 5.6 (1.2) | 5.7 (1.3) | 6.0 (1.4) |
| Filling the screen | 5.5 (1.1) | 5.3 (1.2) | 6.0 (1.5) |

As first built it cost 9.0 whole and 10.5 burning. Almost all of that was the shader's loop over the wounds near a pixel, paid by a sound hull too; written out one by one, the same
picture costs next to nothing, and the Arsenal's near view went from 8.3 to 5.9.

**Its coming**: its shape is built in the kit's queue as the other kit bosses' are, from the moment it is said to be on its way (`wantBoss`'s moment, 4 s ahead), what it breaks into with it, and is
drawn once very small before it is met. At sector 1 and then 8, in two sessions, no frame came late between the warning and three seconds after it arrived, and its death sorts nothing out.

**Left**: the roll (PR 7, below); the mockup's code, which the Carrier's hull still needs and takes with it when it is built.

## The broadside's flak shell, and the leviathan's wake

- The broadside's last shell is the flak cannon's shell (the pool, look, burst, sound and ring mark the carrier's flak has), drawn
  2.4 times the size. It is laid and flies as the other shells do (640 a second), bursts beside what it passes or where it
  was laid, and does the ringfort's core's harm (11 times the damage scale, half that at the rim).
- The later in the row it leaves, the wider it bursts: from 16 with a fuse of 6 (the bow gun alone) to the ringfort's 28 and
  10 (1.2 s later or more). From 100 off with one gun left, a turn made as the barrels stop could not clear a wider one;
  from a long row you have had longer to get clear.
- Measured in the sim from 100 to 550 off: a turn of 90 degrees or a boost made as the barrels stop is clear. Flying on or
  turning 10 degrees is hit at 250 to 350 on every row; turning 1.2 s late is hit on the shortest row, not the longer ones.
- A gun fires three shells a broadside (it could fire a fourth when its first fell exactly on time), and nothing of its side
  fires after the flak. A volley whose last guns lose you half way through, as the ship turns, has no flak shell.
- A leviathan's cloud is drawn thinner (`src/render/cloud.js` `THIN`): 1.08 of its reach instead of 1.25, faint inside
  with its edge marked, and fainter still over its head and coils. Where it hurts is unchanged; the ovarch's acid and
  spore clouds look as before.
- A danger card for a boss's charge goes when the boss that sent it dies.

## The long guns

*Owner (24 December 2026), asked whether the big side guns should fire at any distance you can hit it from, slower and easier to
dodge when you are far away:* "Yeah update the big side guns."

The guns fired only within 650, while a rail driver reaches 1,400 and more with upgrades, so a player far off shot it for free.

- **They reach 3,300.** The longest shot is the Interceptor's rail driver, fully upgraded: 2,576, about 3,020 fired at full boost,
  plus the 240 the ship reaches from its middle. `tests/broadside.test.js` works that out from the ships, perks and weapons as they
  are, so a longer one fails the test until the guns are lengthened. In a sector's arena (1,600 across its radius) this is anywhere.
- *(My call)* **Past 650 a side's rest runs slower**, by 650 over your distance: twice as far, broadsides twice as far apart. It runs
  down step by step, so coming in close after a long-range broadside brings the close pace back at once. Up to 650 nothing changes:
  the warning, the lock, the gaps, the shells, the interval and the flak.
- **Laid on you past 650, a shell flies 0.5 s past where it was laid**, where that is longer than the 2 s any enemy's bolt lives.
  The flak already flew to where it was laid. The longer flight is what makes them easier to dodge.
- **The warning carries.** `BROADSIDE` and the growl have no range (the growl plays at full from anywhere). The lamps are small at
  1,400 off, three warm points, but seen.
- *(My call)* **How it sails is unchanged.** Against a pilot who keeps 1,000 or 1,400 off, a great gun bears 72% and 63% of the time,
  and it warns 5.9 and 4.3 times a minute, against 6.5 and 4.6 at the most.

**Measured** (stage 1 at sector 1, the ship held side-on, 16 broadsides each; broadsides a minute from a side, and damage a minute to a
pilot who holds still / flies straight). One who turns or boosts as the barrels stop takes none at any distance.

| Off | Broadsides a minute | Still / straight | Before |
|---|---|---|---|
| 300, 500, 650 | 10 | 688 / 688 | the same (at 650 only while still within it) |
| 800 | 8.1 | 559 / 533 | none |
| 1,000 | 6.5 | 336 / 311 | none |
| 1,400 | 4.6 | 159 / 157 | none |

Far off less than a full row lands, as the shells stray 0.4°.


## PR 2: the Carrier's hull

The approved drawing as a warship (`src/gen/warships/carrier.js`), 420 long in three forms, with today's fight on it until
PR 3. What is drawn, hit, aimed and fired comes from the same places.

- **Forms** (by sector 1, 4, 8): 4, 6 and 8 deck guns; 2, 4 and 4 bays; four flak guns of the hull's own always. The deck
  guns are a new part, `deckgun`; the old carrier's four turrets are gone. A bay rolls open at the
  mark that unshuts it, and first launches once it is open.
- **It guards by stage** as PR 1 set out: at 65% the deck guns left are destroyed, the fore deck and catapults are torn away, and the
  bays are stage 2's.
- **It arrives** 750 to 1,000 off, with 230 clear round it, and flies the Arsenal's turning law (`about`, `uprightTo`):
  it comes about between legs, level and bow first, leaning 2 degrees and pitching 15 at most. Its course is 480 round
  you in legs of 65 degrees, and it keeps a leg until you have moved 1,000 from where it began, so you can fly round to
  its far bay. Its last stand holds about 600 off.
- **It goes at least 155 degrees round a still pilot a minute**, not 200: that figure was set while it was the smallest
  of the warships. Any steady figure from 150 to 185 was allowed; 155 is what holds every time and danger limit at this
  length. It turns 9 degrees a second (spec 7), 42 top speed, and its flak ring shows 0.95 s ahead (spec 0.8 s): an ace
  with no boost left could not turn off it sooner.
- **Worn metal** (`look.worn`), with soot from its own guns, bays, catapults and flak.
- **A carrier fight is longer from sector 4 in this PR already** (section 10's bands), not only from PR 3 as section 12
  had it: the longer hull is what takes the time.
- **It breaks in three** as it dies, at the two cuts.
- **Numbers** (`BOSS_FORMS.carrier`): hull, `knee`, free share and part hulls by form, tuned to section 10's limits, which
  `tests/bosstime.test.js` now holds for it too.
- **Cost:** up to 86,200 triangles, within 57,000 over the old ship's 30,600 (worn metal adds none); on High a frame in
  the broadside view 7.1 to 7.4 ms, against 6.6 with today's ship in it, under section 11's 3 ms more.
- **Wingmen** break off a great ship at its hull, not its middle: at this length their old rule flew them into it.
- *(My call)* The harness's pilots ring it 500 off (was nearer): at its length the old ring ran along its own hull.

## PR 3: the Carrier's fight

Three stages, as section 5 sets them (`src/sim/ai.js` carrier, `src/sim/carrierfight.js` for the deck), with the owner's
word of 25 December on the craft standing on its deck.

- **Stage 1, its guns.** Eight fighters stand on the deck (seven and one on the lift). Every 9 s two roll to the
  catapults while the lamps run over the last 2 s before the throw, and go off the bow; never more than 6 fly. They are the
  sim's own darts, pinned to the deck: shot where they stand or roll, they pay as a dart and are one fewer. They do not
  count in the field till they fly. The lifts bring up two more only when none is left. They burn with the ship.
- **Stage 2, its bays.** It lies side-on where it has room, a standing bay toward you. Side flares come only now, only off a
  side with a bay standing, never over its deck. Forms 2 and 3 send two escorts (strafers, gunboats) that keep within 150 of
  a bay, counted in the 6.
- **Stage 3, its bridge.** The shutters drop and the bridge is a weak point (role `bridge`, half as much again, no points, never
  broken). The reserve comes now, no longer as the last bay falls.
- **Deck guns** fire both barrels, 0.63, 0.72 and 1.11 s apart by form. **Flak** is 1.8, 2 and 2.15 s apart by form, a
  fifth sooner in stage 2, two fifths in stage 3. **Keel mines**, forms 2 and 3, stages 2 and 3: three every 14 s while you are
  under it.
- **Its fighters' size:** every fighter of its own, on the deck, out of a bay or from its belly, is 4.5 in radius (a dart met
  alone is 1.5 to 2.5), so the ones standing on a deck 420 long are seen. *(My call)*
- **The places:** one on the forward lift, seven in two lines on the open deck ahead of it, where the island and the gun houses
  do not hide them. Under each, a pale pad edged in the holder's paint (the Compact's a middle steel-blue, its fighters being
  ivory), a small steady lamp at each corner; the pad stays when its fighter has gone. *(My call)*
- **Lifts:** a pair at most every 9 s, and each lift's place pays and drops once, so lifts shot at are not worth farming.
- **Words:** `TAKE ITS GUNS`, `ITS BAYS ARE OPEN`, `ITS BRIDGE IS BARE` on the boss bar; the `LAST STAND` card is gone.
- **Where the figures differ from section 5:** the third form's deck guns 1.11 s (spec 1) and flak 2.15 s (spec 2.3): the
  owner's test that a pilot who never dodges loses more past sector 6 did not hold at 2.3 (424 hull a minute at sector 10
  against 426 at 6; now 451). The flak ring stays 0.95 s ahead.
- **Retuned for section 10's times:** first form `knee` 0.011; second form deck gun hull 55, bay 120 (the rail took 96 s at
  sector 4 by the hull's way round).
- **Test pilot:** the one that turns off each flak ring now stops boosting 0.35 s before the burst: at 1.8 s between shells a
  pilot who boosts the whole ring has no boost for the next. The limit (no shell lands on it) is as it was.

## PR 7: the Dreadnought's roll

From sector 4 on, in its second stage, it rolls to bring the gun row nearer you to bear: up with you over it, down with you under it, at most 20° at
4° a second, taken up and left off over a second. **Escorts and keel mines, on PR 7's line, are not built for it**: the owner did not approve escorts for this
ship, and §6 gives it neither.

- **It is the helm's roll** (`ROLL` and `ownRoll` in `sim/dreadnought.js`), so the one hull turns: its guns, racks, solids, wounds, what falls off it, its marks and its picture go with it.
- *(My call)* **It rolls only as far as brings you well into that row's arc**: from 55° over the row or 25° under it (its guns lift 75° and dip 45°), and the whole 20° from 75° and 45°.
- *(My call)* **Off its side it tips you its deck or its belly**, whichever is less, till the small turrets there are 4° into their arc (5 to 15° over). Held level, a
  pilot off its side lies between the arcs of the two above and the two below, and none reached them; its old banking gave them turns. The turrets gone, it does not.
- *(My call)* **A row it has brought to you warns as it settles**, rested or not, with its whole 1.2 s of warning: once each time it comes from level, more than 8° over; one firing already as it settles does not fire twice.
- *(My call)* **It rolls after you only where that row, all the way over, would have you in its arc**: not off its bow or its stern, not far under its keel, and not right
  over its racks, 10 to 30 either side of its middle, where neither row could. Cross to its other side and it rolls the other way. A row with no gun left is not brought up: breaking the row is a way in. One it cannot see it does not roll after.
- *(My call)* **In its last stage it rolls level and stays level**, and its beam does not start to charge until it is. From 20° over that takes 6 s, and that stage begins with its hull sealed for 5.
- **Before this it was not level**: like any ship it heels into its turns, up to 50° and at 12° a second, and flown round it turns nearly all the time. It still does in its first stage and at
  sectors 1 to 3. So its second stage can begin with it farther over than 20°, still rolling: it takes that up without a jolt and is back within 20° in about 8 s. From sector 4 its second and third stages now have the roll instead, so there it leans less than it did, but at you.
- **Its jets**: a nozzle at four places along each gun deck's edge. Down one edge and up the other they fire as it rolls, and only then.
- **The room over its deck stays upright** (`course.js` aboard), so a pilot over the racks is not taken to be in its way because it rolled.

**Its last stage's rest** *(my call)*. As first built the roll made the fight easier: 38, 27 and 11 of 50 won where it had been 26, 21 and 8. The great guns fired as often as before. It was
its small turrets: with the old banking gone and the ship held level for its beam, in its last stage 0.4 (sector 4) and 0.2 (sector 8) of its four bore on you at a time, where 1.7 had, and
with nothing breaking the lull your shield won back 20% more a minute. The tip off its side mends that in stage 2. In the last stage it cannot: its beam rests 4 s, too short to roll over and be level again. So there its great guns
rest less, by its form's `last` (`boss.js`): 6.5 s from broadside to broadside at sectors 4 to 7 (9 before), 9 from 8 on (10 before). Sectors 1 to 3 keep their 8.

**Before → now** (medians of five fights; the wins of ten, or five a ship):

| | Sector 4 | 8 | 12 |
|---|---|---|---|
| Seconds to kill it, ten full kits | 53 to 70 → 53 to 71 | 72 to 90 → 71 to 90 | 73 to 101 → 71 to 101 |
| … half upgraded | 61 → 62 | 86 → 89 | 86 → 86 |
| … stock | 109 → 109 | 139 → 135 | 121 → 119 |
| Fights won of 10, half of every hit landing: half upgraded | 10 → 10 | 9 → 9 | 6 → 7 |
| … stock | 6 → 7 | 4 → 2 | 0 → 0 |
| … the ten ships you can buy, stock, of 50 | 26 → 25 | 21 → 21 | 8 → 7 |
| … the same with four times the seeds, of 200 | 94 → 93 | 77 → 84 | 24 → 30 |
| Hull lost a minute in stage 2, a pilot 400 off who never dodges | 855 → 891 | 1106 → 1055 | 1271 → 1219 |
| … one 150 off | 810 → 862 | 1085 → 1099 | 1240 → 1263 |
| … an ace | 0 → 0 | 0 → 0 | 0 → 2 |
| … in stage 3, 400 off | 216 → 457 | 435 → 512 | 544 → 620 |

It takes as long to beat, and is won as often. No band or limit moved. In its last stage, one who sits 400 off and never dodges now loses twice as much at sector 4 as before the roll; an ace nothing there.

**Left**: nothing of the Dreadnought's design.
