# The Organ: a fort that sings, and its sound goes past your shields

Designed 2026-12-25. The owner approved building it after the Swarm (the same day: "Sure yeah. Do those"). A **new**
boss; nothing is replaced. No code yet. Builds on
`2026-12-24-boss-quarry-design.md` (who a boss goes for) and `2026-12-21-boss-presence-design.md` (how long one lasts).
It must not feel like the Storm Fort (`2026-12-25-storm-fort-design.md`): that one lays a wire or gas first, has walls, a
bubble and an inside. The Organ throws round fronts of sound you see coming across open space, then sends out its
satellites and its guards. Nothing lingers, nothing walls you in.

The drawing is on branch `wave-fort-look`, `docs/mockups/wave-fort/`: `organ-layout.js` (where everything stands),
`organ-waves.js` (the blast), `guards.js` (the Fork and the Anvil), `organ-rig.js` (how it moves), `organ3.jpg`,
`organ-blast.jpg` and `organ.mp4` (the blast's settled look). PR 1 brings what it needs from there. The older
`organ-attacks-*.jpg` show the blast before it was settled.

*(Owner)* said by the owner; *(Coordinator)* ruled by the coordinating session; *(Ruling)* settled here. Numbers marked ≈ are
where the build starts; the sim settles them. Damage and hull are at sector 1 and grow with the sector.

# How the fight goes

1. A broad armoured fort with a bank of great horns faces you and turns to keep them on you.
2. Everything shudders for a second: the great horns, and six small satellites sitting in its flanks. Then a broad chord of round pale
   fronts flies at where you are heading. Climb, dive or turn out of its way.
3. It goes straight past your shield and bites your hull. Its guns fire ordinary bolts, which your shield does stop.
4. After a little damage, or fifty seconds, the satellites fly out. Each now takes its own aim, a better one than the chord's.
5. Destroy satellites and there is less sound. You never have to.
6. Staying far off is no rest, and nor is hugging it: close in, its guns fire far faster.
7. At half health, or after a hundred seconds, its underside opens and guards fly out, five at a time, from racks of twenty-five.
8. A blast passing over a guard makes it ring and fire faster. Shooting into the open underside does extra damage, never the only way.
9. It is a harder boss: expect to lose a good part of your hull. A well flown ship of any kind can still finish it.
10. Kill the fort and everything it sent out dies with it.

# Decided (25 December)

1. **The same bite for every ship:** yes. The sound takes as much health off a light ship as off a heavy one; light ships get out of the way
   more easily.
2. **The horns choose their spot as they start to shudder,** so the whole warning is yours to move in. (The loose satellites, since the
   owner's change below, choose later: §2.)
3. **A big fight:** about a minute when you first meet it, a minute and a half later in a run.
4. **First met about the middle of a run,** after the Storm Fort.

*(Owner, 25 December, after reading the fight)* "At the start the organ plays the main horn and the satellite ones. When taken some
damage, or 50s, the satellite fly out, each making a better aimed shot at you than the previous one as a whole. Another thing to edit,
make the main horns sound blast a bit bigger. At half health or after 100s, the bottom open and guards drop out. And don't worry too much
about lost health, this is supposed to be a harder boss."

# 1. What it is

A fortress that is a bank of nine flared horns in slanted pale armour: a long blade raked up to one side, a short cheek on the
other, a command tower, a deep keel with the guard bay in it, a drawn-out stern. About **565 across, 330 tall and 390 long** by
the drawing (`organ-layout.js`, its unit 5.6 of the game's). Trim in the holding side's paint *(Coordinator)*.

- **Nine horns**, the great one in the middle. They are the fort itself: no part to break.
- **Six sound satellites** in berths, three up the blade, three in the cheek, each with one small cannon *(Owner)*.
- **Thirteen turrets** that turn and lift, covering every side *(Owner: "fully rotatable turrets and cannons")*.
- **Nine banks of side jets** (24 nozzles) that fire against each blast's shove *(Owner: "jet stream coming out from the sides of it in an
  attempt to stabilize")*. Look only: no damage, no push.
- **The bay** in the keel, shut until half health, with 25 guards racked in five columns: three of Forks, two of Anvils.

*(Ruling)* **No bubble, no plates, no armour.** Every shot on its hull counts from the first. Satellites and turrets are not
guards: breaking them quiets it, and opens nothing.

*(Ruling)* It holds its ground and turns toward its mark at ≈0.2 radians a second (the Storm Fort: 0.05), so a ship at cruise
farther than ≈300 cannot stay behind it (60 u/s round a circle of 300 is 0.2). Its mark for turning is you. Past **600** it
comes after you: at 12 u/s to 900, and beyond that at 1.1 times your ship's cruising top speed until you are within 900 again, so
no ship that is not boosting gets away from it.

# 2. What it does

## The sound

*(Owner)* "Some sort of waves as attack. Like sound wave? Something that can hurt a ship straight to the health, ignores the
shields." Sound works in space because it makes your ship's own metal ring; no air is needed. *(Owner)* "We also don't need a
quiet section. The player should just try to avoid the sound attacks in general."

A **blast** is a solid front, not a hoop *(Coordinator)*: thin, pale, see-through, round, bulging the way it flies, bending what
is behind it. The mouth fills and shudders for 1 s; the front leaves **as wide as the mouth** (≈52 in radius for the great horn,
≈22 for a satellite) and is squeezed to its own size within 60 flown; up to 5 fading ripples and a faint column trail it. **Only
the solid front hurts.** *(Owner: "make the main horns sound blast a bit bigger")* The great horns' blast is a quarter wider than the
mockup draws it (`organ-waves.js` `radiusAt`, 8 + 0.04·d): PR 2 gives the great horns their own number. The satellites' stays.

| | Great horns' blast | A satellite's blast |
|---|---|---|
| Warning | 1 s: the mouth fills, the horns shudder, their drivers pump | 1 s: its mouth fills, the satellite shakes |
| Speed | 200 a second | 225 a second; in the chord, 200 to 330 |
| Radius after flying `d` (from 60 on) | 10 + 0.05·d (50 across at 300 off, 80 at 600) | 5.6 + 0.028·d (28 across at 300) |
| Bite | 5, past the shield | 2, past the shield |
| Thrown at a ship | 250 to 1,100 from the great horn's mouth, within 75° of the fort's nose, both measured to the ship as the shudder starts | loose: 120 to 800 from that satellite, any side; docked: with the chord |
| Fades | at 1,300 flown | at 900 flown; in the chord, 1,300 |

- *(Decided 2)* **The great horns' spot is chosen as the shudder starts**: where the mark will be if it flies on as it is, turn and
  all, when a front leaving in 1 s gets there (`curveAhead` in `ai.js`: solve for the time `t` = 1 + distance at `t` ÷ 200,
  by the same scan and halving as `leadCurve`). Fire as you flew and you are hit; change what you are doing and you are not.
  A boost always helps and is never needed. With no such time within 10 s (a ship flying away as fast as the front), the shot is
  held and tried again.

### The chord: the horns and the docked satellites as one instrument

*(Owner: "At the start the organ plays the main horn and the satellite ones")*, *(Coordinator: one shudder, one marked spot)*. While
satellites are docked, every great blast is a **chord**: the great front and one front from **every satellite standing in its berth**.

- One shudder, one spot, chosen for the great front as above.
- *(Ruling)* **Each satellite has its own place round the great front**, edge to edge with it at the spot, on its own side of the fort:
  the three on the blade to one side, the three in the cheek to the other, each side low (45° down), level and high (45° up) by the height
  of its berth. So the chord is a broad crescent either side of the great blast, and **straight up and straight down stay open**.
  A satellite broken in its berth leaves its place empty and the chord thinner.
- *(Ruling)* **Every front reaches its place at the same instant.** The great one flies at 200; a satellite's as fast as that takes,
  never under 200 or over 330 (the few that would need more arrive a little late).
- *(Ruling)* **A chord strikes a ship once**: at the great bite if the great front touches it, else at a satellite's. So the chord does
  not stack; it catches the dodge that was too small.
- *(Ruling)* **With the great horns silent** (inside 250) the docked satellites sing the chord alone, all at the one spot: the same
  timing, set by the nearest of them.
- Past 600 the pair below is two great fronts; the satellites ring the first only.

- **The hit** *(Ruling)*: the front is the cap as drawn. A ship is struck when the front passes it: its middle, projected on the
  blast's line, is at `flown − 0.45·r·(side/r)²`, and its distance `side` from the line is under `r` + 0.9 of its radius. Test
  the step's whole travel, both ship and front. Each front strikes a ship once.
- *(Ruling)* **At the muzzle it hits as drawn**: for the first 60 flown `r` is the drawn radius (the mockup's `drawnAt`: from the
  mouth's to the size at 60 (13 for the great one), by a smoothstep). The great horns throw only at ships 250 and farther, so this catches just a ship
  that drifts across the mouth of a blast meant for someone farther off, after a second of the mouth filling in its face.
- *(Ruling)* It passes through rocks, hulks, satellites, guards and the fort, harming none of them. Nothing stops it: no rock, no
  barrier. Your shots pass through it as if it were not there.
- *(Ruling)* No two **blasts** meant for one ship (a chord is one) may reach it within 0.8 s of each other: the later one's **shudder** starts late, so
  its spot is still chosen as it shudders. The pair past 600 is the one exception: one shudder, two fronts.
- *(Coordinator)* **Inside 250 of the great horn's mouth the great horns are silent.** The satellites still sing at you, and the
  turrets fire far faster: hugging it is no safe spot.

### A loose satellite's aim

*(Owner: "each making a better aimed shot at you than the previous one as a whole")*. Once out, each sings by itself and aims for
itself, from its own side. *(Coordinator, Ruling)* It takes its spot **late, 0.5 s into its 1 s shudder**, so it knows more about where you
are going than the chord did. **Under 200 off it takes it 0.1 s in**, or a heavy ship close by could not get clear (§5). The moment it
takes the spot shows: its mouth snaps to full brightness and the shudder's pitch holds. Move after that.

## Everything it throws

| Attack | Goes for | Tell | Damage | Answer |
|---|---|---|---|---|
| Great blast, a chord while satellites are docked | you three in four, a wingman one in four | horns and docked satellites shudder 1 s | 5 hull, past shield (2 if only a satellite's front caught you), and deeper while your hull rings (below) | climb, dive or turn; boost if you like |
| Loose satellite's blast | the same, chosen by each satellite's turn | it shakes 1 s, its mouth snaps bright as it takes aim; off screen, an arrow at the edge | 2 hull, past shield, and deeper while your hull rings | move after it aims, or shoot the satellite |
| Turret bolts | each turret picks by `pickGunMark`: whoever is near or hurting it, you first | the turret swings onto its mark | 6 a bolt; reach 500 | jink; shield takes it; shoot the turret |
| Satellite cannon | the same rule | it swings onto its mark | 4 a bolt, one every 6 s each; reach 500 | the same |
| Fork (guard) | as a strafer chooses (`pickQuarry`) | it lines up and comes in | twin bolts, 3 each, every 1.5 s | a fighter like any other: hull 35 |
| Anvil (guard) | the same | its belly turret swings and glints 0.5 s | a shell, 8, every 6 s | slow: hull 90, shield 30 |

*(Ruling, PR 5)* **Your hull rings.** One that a sound has caught rings for 6 s. One that takes nothing, as you blink out of phase, leaves no ringing. The next to catch it while it does bites twice as deep, the one after
that three times, and so on: to twice in the first stage, six times in the others. Six seconds clear and it is quiet again. So a sound missed now and then
costs little, and never dodging a great deal. The fronts of one sound bite alike. It holds for a wingman as for you.

Bites, turret bolts and satellite bolts grow by the boss damage scale (`damageScale`: ×1.30 at sector 6, ×1.38 at 8, ×1.54 at
12). Guards are ordinary enemies, not mounted: their hulls and fire grow by the sector's enemy scales (fire ×1.30 from sector 6
on). Both go in `ai.js` `QUARRY_ROLES`, so they take wingmen and are drawn by a decoy. *(Ruling)* With you farther than 900
from the fort, every guard goes for you.

*(Ruling)* **The turrets take turns**: one bolt from one turret, every 2.2 s, the next in line that bears
on its mark. All thirteen firing as a capital's do would drown the sound. With the mark inside 250 of the great horn's mouth,
one every ≈0.8 s. A lost turret's turn passes to the next; with none that bears, none fires.

## Stages

The game's three phases, sealed at each mark as every boss's hull is. The owner's "second phase" (the keel) is the third here.

| Hull left | What changes | Great blast | Satellite blasts | Turret bolt |
|---|---|---|---|---|
| All to 80% | **Horns.** Satellites docked: they sing with the horns, and their cannons fire from the berths | a chord every 5 s | in the chord | every 2.2 s |
| 80 to 50% | **Satellites out.** They fly to their six stations; blast doors shut over the berths; the fort is otherwise whole | every 9 s | every 5 s ÷ (standing ÷ 6): 5 s with six, 30 s with one | every 2.2 s |
| Under 50% | **Keel open.** Guards | every 8 s | the same | every 2.2 s |

- "Every" is the rhythm meant for you; one for a wingman in your place is over and above yours (`restAfter`, `bossquarry.js`).
- Loose satellites sound one at a time, round in turn. Each dead one stretches the gap, so **fewer as they are destroyed** *(Owner)*.
  With none, the great horns carry on alone.
- *(Owner; the marks are the coordinator's)* Satellites leave at 80% **or 50 s after the fort arrives**, whichever is first. A clock starts only its own piece:
  satellites that leave early fly out and sing at once; the great horns' and turrets' rhythms, the bar and the seals go by hull
  alone. They never come back and pay nothing.
  One destroyed in its berth never flies. Stations are `organ-layout.js`'s `STATIONS` (≈295 to 350 from the fort's middle), and
  turn with the fort.
- *(Ruling)* **Past 600** the great horns throw two at once: one where you are heading, one where you are.
- A satellite stays a mounted part: `organfight.js` moves its `mount.offset` from berth to station over 3 s. It can be shot all
  the way, and starts no blast until it arrives. It is not a freed part.

## The guards *(Owner)*

"The underside opens and guards come out, five at a time with 25 in reserve."

- A wave is three Forks and two Anvils: the front row rides down the rails, then leaves (1.8 s down, then away; Forks quick and
  wide, Anvils slow and straight). They can be shot once clear of the doors.
- *(Ruling)* 25 racked, so five waves. The next rides out when **one or none still flies** (3 or fewer until PR 5), at least 8 s after the last: never more
  than 6 in the air. When the racks are empty the bay stays open and empty.
- *(Owner)* **The keel opens at half health or 100 s after the fort arrives**, whichever is first. The bay and the
  waves then work in full (and the comms say it); its rhythms, hull marks, seals and bar stay where they are.
- **Ringing** *(Owner: tie them to the satellite)*: a front that passes over a guard (the same test as a hit) makes its edges
  shimmer and its fire come **twice as fast for 4 s**. It does the guard no harm.
- *(Ruling)* A guard pays nothing and drops nothing (the boss pays one fixed sum, so guards cannot be farmed). When the fort
  falls every guard goes dark and bursts over the next 2 s.
- **The bay** *(Owner: a bonus, never the only way)*: while open, a shot that lands inside it does ≈1.5 times its harm to the
  fort's hull. *(Ruling)* A part that never dies, `organbay`, with `relay: 1, weak: 1.5`, as
  the Dreadnought's core (`weak` counts after hardening, and only for a boss with forms, which this is). It has no form stage, so
  it is no guard: `isShut` gets its own test, shut until the keel is open. Its hit box is the mockup's `BAY`, and the hull's solids
  leave that cavity (the shut doors are solids of their own that go as they open).

## Past shields: what exactly it skips

*(Ruling)* The sound takes what is left of you in this order: **flesh** (a Bloom pilot's, which is grown hull), then **hull**.

| | Against the sound |
|---|---|
| Your shield, any kind | Skipped. Untouched, and it goes on recharging: a hit of sound does not restart its wait |
| Aegis bubble, Barrier, Refractor | Skipped. (All still work on bolts.) |
| Nova shield | Sound never breaks it, so never sets it off |
| Braces: Armour surge, Fortress, Momentum, Switchblade's open wings | Work: they say every hit lands lighter |
| Gunship's cap on one hit | Applies; the bites are far under it |
| Second wind | Sound can take you under the line and set it off; the shield it refills stops bolts only |
| Repair module, repair kit | Work, and matter more here. A level 5 module gives back half a hull every ≈23 s |
| Shield cell | No use against sound |
| Repair drones | There are none for your ship: the game's mend your capital ship |
| Shepherd's drones, mines, decoys | The sound passes over them |
| The Starwake (not built; 320 hull, 180 shield) | Feels it least. A bite **is** a hit for its healing, which restarts its 8 s wait |
| A wingman | The same: past its shield, to its hull |

## What your tools do

| | |
|---|---|
| **EMP** | Stuns satellites, turrets and guards and strips guards' shields. A stunned satellite starts no blast and adds no front to a chord, and a shudder of its own under way is dropped. A front already flying flies on. The great horns are the fort, and a boss is not stunned |
| **Flares** | Nothing against a blast: it is not a missile. They fly at guards and satellites as small missiles, as ever |
| **Cloak** (and storm or smoke) | Unseen as a shudder would start: no blast, bolt or guard goes for you. A front already aimed still flies to its spot |
| **Decoy** | Draws guards as it draws fighters. The horns, satellites and turrets ignore it |
| **Siphon** | Nothing by that name exists in the game today. If one is added it may drain the fort as it drains any boss; it does nothing to a front |
| **Phase blink** and other moments nothing can hit you | A front passes harmlessly |

# 3. Whom it goes for, and every way to win

- Aimed blasts take a mark with `markFor` as the shudder starts and keep it (held: a warning never changes hands), one in four a
  wingman, and a wingman whenever you are out of its reach or unseen (`bossquarry.js`, as every boss). `may` is the reach and arc
  in §2.
- A front strikes **everyone in its way**, whoever it was meant for.
- **A squadmate** *(Ruling)*: one a front is meant for, or is about to cross, turns across it after 0.6 s. This is a small break of its
  own in `wing.js` for every wingman (`dodgeControls` needs a named pilot and turns off a gun's line, so it is not used): from
  the shudder, open the throttle and steer square to the front's line, away from it, until the blast has passed (from a chord, climb or dive: whichever is nearer its way out). No boost. Caught, it takes the full bite on hull (80 at sector 1,
  so ≈10 bites). Its hull does not mend, so a wingman is worn down slowly over a long fight.
- **A passive player far off must not win through the squadron.** He still draws three blasts in four that are in reach, past
  600 they come in pairs, it comes after him (past 900 faster than he cruises), the guards turn on him, and the keel opens by
  itself. Tested starting at 1,300.

Any order, any weapon, any stock ship: straight at the hull, never a satellite or turret; satellites first; turrets first; guards
ignored or cleared; the bay used or not. Each is only quicker or safer. Rocks still block your shots and the bolts; nothing has
to be hidden behind.

# 4. What is said and heard

*(Owner)* The middle of the screen is for what is about to kill you. *(Coordinator)* **The Organ puts no words there.** The
pictures' `SOUND: MOVE` is not in the game. Comms, each once a fight as it first happens to you:

- First shudder at you: `ITS HORNS ARE SHAKING · CLIMB OR TURN AWAY · IT GOES PAST SHIELDS`
- Satellites leave: `SATELLITES OUT · SOUND FROM THE SIDES`
- Keel opens: `ITS UNDERSIDE'S OPEN · GUARDS · SHOOT IN THERE FOR MORE`
- First sound to catch you: `YOUR HULL IS RINGING · ANOTHER NOW BITES DEEPER`
- First guard rings: `THE SOUND'S SETTING THEM OFF`

A blast for a wingman is said as theirs every time, one line that the next replaces: `SOUND ON TALLOW`.

The bar names the stages: `HORNS`, `SATELLITES OUT`, `KEEL OPEN`.

**Telling it is yours**: the shudder's sound is full and close when the blast is for you, faint when it is a wingman's. A blast or
satellite off your screen that has chosen you gets the pale arrow at the screen's edge. A blast on its way is seen.

**Sounds** (`src/audio/organ.js`; **the warning's is still to be designed**, a first idea follows): a low organ chord swelling over the 1 s of shudder; a deep thump as the front leaves; its hum
rising in pitch as it nears; **your own hull ringing like a struck bell** when it bites, harder the deeper; a thinner, higher voice for satellites;
the jets' hiss; the keel doors' grind; a chime as a guard rings.

**Look**: the mouth fills; horns shake and pump; each side jet fires for under a second against the shove (`burst` in `organ-rig.js`); the fort
gives a little and is caught. Your own ship's sides shimmer as a ringing guard's do, for as long as your hull rings. Nothing flashes; fronts are pale and
see-through. With reduced motion on, the fort does not rock and the front does not ripple.

# 5. How hard, how long, when, and what it pays

## Deadly enough (worked out on paper, not flown)

*The table is the first paper, kept for its reasons; what is built and measured is under "PR 5" below.*

Sector 8, a minute, every shot landing. Sound is past shields; bolts are turrets only (satellite cannons and guards add to them). A
chord counts its great bite once.

| Stage | Sound | Turret bolts | Both |
|---|---|---|---|
| Horns | 193 | 248 | 442 |
| Satellites out (six) | 262 | 310 | 573 |
| Keel open (six) | 331 | 355 | 686 |

Beside it, a pilot who never dodges, shield and hull, as measured in the specs named: Storm Fort 511, 732, 851 at sector 8;
Prism today 431, 646, 763; Maelstrom today 313, 408, 478. A pilot who heeds: the Storm Fort takes 71 to 201 a minute, the Prism
and Maelstrom about 40, mostly off the shield.

*(Owner: "this is supposed to be a harder boss")* **What gets through here is hull, which does not come back, and more of it than
from any of those** (as designed. Since 29 December 2026 the Storm Fort's last stage may take more, by the owner's word: "Storm fort can hit too hard."). The bites stay small; the pressure is in how often. These are its tests (*Ruling*; sector 8,
`tests/organfight.test.js`):

- never dodges: at least 400 damage a minute, of it hull at least 220, and no stage less than the one before;
- reads every tell (the ace, taught to leave a blast's path): at least 60 damage a minute in all, and **at most 40 hull a minute
  from sound** (a stock Wayfarer);
- **every stock ship** flown by the ace, with its own hull and no repair, ends the fight alive at sectors 6 and 8. Over a
  long stock fight this is the tighter limit for a light ship: about 30 a minute on the Interceptor, 40 on the Wayfarer;
- at least 70% of blasts aimed at the strafer hit it, at most 20% of those aimed at the ace.

## Thin hull, thick shield (paper; a 90 s fight, one front in six catching you)

The paper uses the average of the three stages' sound with one blast in six catching you, ≈44 hull a minute, so ≈65 over 90 s and
≈110 over a stock ship's longest 150 s. Die-in times are for a ship that never dodges with the first stage's sound and bolts, shield at
its stock size, no repair.

| Ship | Hull / shield | Never dodging, dies in | Hull gone after 90 s |
|---|---|---|---|
| Interceptor | 75 / 50 | 17 s | 87% |
| Nightjar | 90 / 45 | 18 s | 73% |
| Switchblade | 94 / 47 | 19 s | 70% |
| Wayfarer | 100 / 50 | 20 s | 66% |
| Gunship | 150 / 60 | 29 s | 44% |
| Mattock | 160 / 50 | 29 s | 41% |
| Gunship, Bulwark shield | 150 / 108 | 35 s | 44% |
| Interceptor, Bulwark shield | 75 / 90 | 22 s | 87% |
| Starwake | 320 / 180 | 68 s | 20% |

At one in six a light ship does not last a long fight without a repair: it must be flown better than that (one in ten over 150 s costs
65, which the Interceptor survives). That is the harder boss; the test above holds that it can be done.

A heavy shield buys time against bolts only; a thick hull buys time against both. Fair to both because shield builds keep their
shield whole against the sound (it recharges behind the bites) and thin hulls belong to the quickest ships. A warp mends 20%
of the hull (30% the Wayfarer), so **the Organ is felt in the sector after it**. If the sim's ace loses more than the test
allows, the lever is the bite, not the dodge.

## Can it be dodged (measured in the flight model, `flight.js`, no sim)

*Measured on paper at the first speeds (150 a second); as built it is `tests/tools/organways.mjs` that says, see "PR 5" below.*

Stock Wayfarer, Mattock and Interceptor, 63 starts each (7 headings, 3 throttle settings, flying straight or turning), 0.35 s to react
from the moment the spot is taken, the best of turning, climbing, diving, braking or opening the throttle either way, **no boost**.
Each figure is starts with a way out, Wayfarer / Mattock / Interceptor.

**The great blast, the new size.** At every one of 200, 250, 300, 450 and 600 off, spot chosen as the shudder starts (ruled):
63 / 63 / 63. For comparison, chosen 0.5 s before the front leaves: 59 / 55 / 59 at 200, 61 / 61 / 61 at 250, all from 300; chosen as
it leaves: 32 / 24 / 43 at 200.

**The chord**, six satellites in their places: 63 / 63 / 63 at 250, 300, 450 and 600 off; satellites alone at 100, 150 and 200: all
63. Climbing or diving alone does it from two starts in three, and so does turning. A ship that does nothing was caught from all but one
start in the whole run. Arcing the satellites over the top and bottom too is not ruled: that would shut the way up.

**A loose satellite's blast:**

| It takes its spot | From 100 off | 150 | 200 | 250 and on |
|---|---|---|---|---|
| 0.5 s into the shudder | 50 / 39 / 55 | 58 / 54 / 59 | 61 / 60 / 61 | **63 / 63 / 63 (ruled from 200)** |
| 0.2 s into the shudder | **60 / 57 / 61** | **61 / 61 / 63** | 63 / 63 / 63 | |

The bold cells are what was first built: under 200 the earlier moment, or the Mattock close in has no way out from two starts in five.

## How long

*(Decided 3)* **Fought as a big ship**: `tests/bosstime.test.js` `GROWS.organ = [[1, 30, 60], [8, 60, 110]]`: 30 to 60 s
for a fully upgraded ship at sectors 6 and 7 (aim ≈50), 60 to 110 from sector 8 (aim ≈90), stock at most 150 s, the spread
between loadouts at least 1.2. The test needs two changes: the Organ is measured at sectors 6, 8 and 12 (a growing fight is read
at 1, 4, 8 and 12 today), and its "guards first is quicker" check is asked only of bosses that have guard parts (the Organ has
none). Three forms (`BOSS_FORMS.organ`, with no parts in any): from sector 1 hull 2,000, knee 0.02, free 0.006; from 8 4,000, 0.019, 0.003;
from 12 3,600, 0.018, 0.0035 (paper had two, 2,000 and 2,600, which gave 39 to 43 s at sector 8, under the band; PR 5).
`SURVEY_FROM.organ` is 6. Its two seals (at 80% and 50%) are 10 s of the total.

**The clocks against the length.** Stages go by hull, so **any fight that is won sees all three**. In a 90 s kill the satellites leave
at about 20 s and the keel opens at about 50; in a 150 s one, at about 30 and 80. So the 50 s and 100 s clocks fire in no fight inside
these bands: they are there for the pilot who is not hurting it. At sectors 6 and 7 the fight is short, the keel is open for only
15 to 30 s and two or three waves of guards at most are seen; all five are for slower fights.

## When, how often, pay

- *(Decided 4)* **First met from sector 6** (`BOSS_FROM`): sector 4 is the Storm Fort's, and two forts should not
  arrive together.
- **How often** `BOSS_DRAW` 2, as the Storm Fort.
- **Pay** `BOSS_WEIGHT` 11/14, between the Ovarch and the Prism: ≈605 credits at sector 6, about one upgrade. Turrets share
  the boss's sum by points as any boss's parts do. **Satellites pay nothing and do not come back**; guards pay nothing.

# 6. The end

The horns sound once all together with no front, out of tune; blasts walk the bank from the small horns to the great one, the
satellites and guards go dark and burst, and the hull breaks into the blade, the cheek and the keel. About 2.5 s.

# 7. Code

| File | What |
|---|---|
| `src/gen/warships/organ.js` (new) | the hull from the mockup's layout, its solids, parts' places, pieces for the fall; in a warship's two draws |
| `src/sim/organfight.js` (new) | the rhythm, marks, chords, loose satellites' aim, fronts in flight (stepped by the world, not stopped by a stun), turret turns, satellites' flight, waves, the bay, the fall |
| `src/sim/boss.js` | `BOSS_PHASES.organ` (1, 0.8, 0.5), `BOSS_FORMS.organ` |
| `src/sim/ai.js` | roles `organ`, `organgun` (aims as `turret`, fires only on its turn), `organsat`, `organbay`, `fork` (flies as a strafer), `anvil` (as a gunboat, with a belly turret) |
| `src/sim/damage.js` | `applyDamage(..., { pastShield: true })`: skips the shield layer and leaves its timer; flesh then hull |
| `src/sim/world.js` | small hooks only: `organIo`, the step, `hurt` passing `pastShield` (and skipping `soakBubble`), spawn and drop of guards |
| `src/sim/wing.js` | a wingman's break from a front |
| `tests/bosstime.test.js` | the two changes in §5 |
| `src/render/organsound.js` (new) | the fronts and the guards' shimmer |
| `src/audio/organ.js` (new), `organear.js` (new) | sounds, and what is heard when |
| `src/sim/run.js`, `bosspay.js`, the guide, comms, `encounterfacts.js` | the switch |

Starting numbers the builder needs:

| Role | Hull / shield | Radius | `POINTS` | Flies and fires as |
|---|---|---|---|---|
| `organ` | by its form | its solids | 3500 | holds, turns |
| `organgun` | 70 / 0 | as `turret` | 100 | aims as `turret`, fires on its turn, bolt at `enemyBoltSpeed` |
| `organsat` | 90 / 0 | 14 (body and sounding board; panels not solid) | 0 | a mounted part; its cannon reaches 500 |
| `organbay` | never dies | the `BAY` box | 0 | nothing |
| `fork` | 35 / 0 | 5 | 0 | a strafer's flight and attack runs |
| `anvil` | 90 / 30 | 6.5 | 0 | a gunboat's flight; its shell is a bolt that bursts within 10, as a `pdturret`'s |

**Drawing the blast.** The mockup (`organ-waves.js`) draws each in 3 draws (column, ripples, front) and 4,992 triangles; eight in
the air added 0.5 to 0.8 ms on High at ratio 2, mostly one full-frame copy. That was measured on a loaded machine, in the fort's
scene and off the final canvas, not the game's HDR frame: **it must be measured again in the game.** The game builds each mesh
once and reuses it, scaled in the shader (instanced: 3 draws for all fronts), copies the frame at most once a step and only while
a front is up (no bending on Low), and depth tests it rather than drawing the scene again as the mockup does.
Chords put many more in the air than the mockup measured: seven each, up to about three chords at once far off (≈24 fronts), and the
bigger great front covers about half as much screen again. If it costs too much, a chord's satellite fronts get fewer triangles and no
ripples or column.

## Triangles and frame time

The budget is 12 ms a frame on High at ratio 2. From the artist: fort at rest 128,862, satellite 3,702 flying, Fork 2,632,
Anvil 4,112. For comparison the Storm Fort is 87,000 in two draws at ≈6.3 ms. Before it ships:

- the fort at rest, docked satellites and turrets in, **at most ≈90,000**;
- **racked guards are not drawn while the bay is shut**, and open they are simple shapes of ≈400 each (≤ 10,000 in all)
  *(Coordinator: drawn simpler)*;
- guards flying ≤ 6 and ≤ ≈2,500 each, one instanced draw for each kind; satellites one for all; turrets one for all;
- the jets use the game's own thruster draw.

A frame with the keel open, six guards, six satellites and eight fronts in the air, and one with three chords in the air, must each
be no dearer than the
Dreadnought's (`gpuframe`, High and Low).

## Tests

- `organ.test.js`: the hull's places against the layout; every turret clear of its own hull; triangle counts.
- `organfight.test.js`: the hit test (a front passing, a ship just outside the rim); past the shield, flesh then hull, shield and
  its timer untouched; spot chosen at the shudder; the chord's places, one instant, one strike, thinner when broken; a loose satellite's late spot; silent inside 250; arc; 0.8 s spacing; fewer blasts with fewer satellites;
  EMP, cloak, decoy, flares; marks and warnings held; waves, the cap of 6, the 50 s and 100 s clocks; ringing; the bay's 1.5;
  guards dying with the fort; the damage bars and every stock ship's survival (§5); a passive far-off player with three wingmen does not win.
- `organfront.test.js`: the dodge table above, from the sim.
- The killing blow by your own shot, then frames drawn through `actors.js`.
- `bosstime`, `bossweights`, `bosspay`, `bossodds`, `bossquarry` tests; `fightkit.js` gets `organ: 6` and an ace that leaves a
  front's path; `tests/tools/organfight.mjs` flies the ways to win.

# 8. In what order it is built

Each is green alone, and **no run meets it until the last** (`BOSS_DRAW` 0, a debug key).

| PR | What | Touches | Side by side |
|---|---|---|---|
| 1 | The hull, turrets, berths, jets, the fall; triangles down. Registers the role everywhere a test asks: `BOSS_PHASES`, `BOSS_FORMS`, `BOSS_FROM`, `BOSS_DRAW` 0, `BOSS_WEIGHT` 11/14, `POINTS`, its name; `conductor.test.js` and `bossstages.test.js` updated | `gen/warships/organ.js`, `boss.js`, `ai.js`, `run.js`, `bosspay.js`, `actors.js` | with 2 (2 takes its places from the layout file, copied in by 1 first) |
| 2 | The sound: past shields, great blasts, the chord from the berths (satellites as parts there, so breaking one thins it), turret turns, marks, wingmen breaking, drawing and sounds | `organfight.js`, `ai.js`, `damage.js`, `world.js`, `wing.js`, `organsound.js`, `audio/` | with 1 |
| 3 | Satellites loose: berths shut, flight, their own aim and cannons | `organfight.js`, `ai.js`, the satellite's drawing | after 2; its drawing with 2 |
| 4 | Keel, racks, Fork and Anvil, ringing, the bay | `organfight.js`, `ai.js`, `world.js`, ship drawings | after 3; the two guards' drawings with 2 or 3 |
| 5 | The switch: `BOSS_DRAW` 2, numbers tuned, bars and bands, comms, guide | `run.js`, `tests/` | last, alone |

# 9. Risks

- **Too hard on light ships.** Bites add up across sectors, and it is meant to be hard. Lever: how often it sounds, then the bite; test:
  every stock ship's fight.
- **The chord too easy**, since climbing and diving stay open. The ace and strafer shares say; the lever is a narrower gap.
- **Too easy to dodge.** Choosing the spot at the shudder gives the whole second. Anyone who keeps weaving may never be hit by
  the far fronts (5 s in flight at 600). The pairs past 600 and the turrets are the answer; the strafer's 60% test says.
- **Too easy to stay behind** in the first stage, close in under 300: no great blast, but turrets.
- **The frame.** The fort is half as heavy again as the Storm Fort, and the front's bending is new.
- **Clutter**: six satellites, six guards and up to three chords at once. Fronts are see-through; guards capped.
- **Two forts** in one game: kept apart by sector and by how they play.

# 10. Not checked

- Nothing has been flown in the sim: every damage figure in §5 but the dodge table is paper, and the paper assumes every bolt of
  the never-dodger lands.
- The dodge figures are the flight model alone: flat fronts, one blast at a time (never a chord with a loose one or a turret's bolts),
  no rocks, no atmosphere, three of the ships, no upgrades, the berths' places taken from the mockup with the fort faced square at you. The sim's `curveAhead` may aim a little differently from the path used.
- The hull, knee, bolt and guard numbers are starting values; fight length is unmeasured.
- Triangle counts are the artist's, not re-counted; no frame time measured.
- That thirteen turrets on these mounts each have a clear field once the hull is rebuilt.
- How it looks with each side's paint, and that the front reads against a bright sky or a planet.
- The blast's frame cost in the game's own frame, and the warning's sound.

# 11. Built

## PR 1: the hull, turrets, berths, side jets and its fall

- **Where:** `src/gen/warships/organlayout.js`, `organparts.js`, `organ.js`; `src/sim/organfight.js`; `src/render/organview.js`;
  `tests/organ.test.js`. Tab+Q brings one in. `BOSS_DRAW` 0, `BOSS_WEIGHT` 13/16 (the scale is in sixteenths now).
- **Cost:** 89,888 triangles at rest with its satellites and turrets in (limit 90,000). 5.9 ms a frame on High and 1.4 on Low, as the
  Storm Fort; 6.2 filling the view (limit 12).
- **Rulings made while building:**
  - It breaks into four, not three: its heart (horns, tower, stern) is the fourth and drifts off slower, and the blade, the cheek and the keel leave it some four
    times as fast as another warship's pieces, or it would not be seen on something so big. Its satellites burst through the fall.
  - The rig takes 28 moving parts a ship and the turrets need 26, so the docked satellites' own small cannons are drawn still. PR 3
    draws the loose ones as their own.
  - One turret moved from under the keel's aft end to the top of the stern, the one at the blade's tip stands some 47 farther out
    and three stand 2 or 3 farther out than in the mockup, so that none's barrels touch the hull and at least one bears on you from every way round.
  - Low down, some turrets have the fort itself in their way on one side. PR 2 must check the line past the hull before one fires.
  - The side jets leave aft, as drawn: they are seen from beside and behind it, hardly from in front.
  - A horn is solid straight across its mouth: a shot into it bursts there.
- **Left to later PRs:** every attack and the satellites as targets (2), loose satellites (3), guards and the bay (4), the draw, the
  guide and the numbers (5). The stages' names go on its bar (`BOSS_PHASE_NOTES`) as each does what it says. The mockup's `organ-waves.js`, `guards.js` and `satellite.js` are in for them.

## PR 2: its sound and its guns

- **Where:** `src/sim/organfront.js` (a front), `organfight.js` (when, at whom, the turrets' turns), `damage.js` and `world.js` (`pastShield`,
  the one damage that goes past shields), `wing.js` (`leaveSound`); `src/render/organsound.js`, `organview.js`, `highframe.js` (`BEND`);
  `src/audio/organ.js`, `organear.js`; tests `organfight`, `organsound`, `organsaid`. `tests/tools/fightsectors.mjs organ` prints the sound's share.
- **What it lands** (hull lost, damage taken, a minute; sector 8, by stage): one who never dodges 183 (367), 259 (407), 335 (443), struck by 18 of
  19 sounds; from far off 164 (313) to 204 (379); a good pilot 29 (43) to 29 (48), struck by 3 of 19. Sound alone: 174 and 29 (limit 40). The
  floor of 400 is met on the mean (406), not in stage 1 (367): the guards and the loose satellites are still to come, and PR 5 tunes.
- **How long it lasts:** 38 to 43 s at sector 8 fully upgraded, 55 half upgraded, all won though never dodging. The stock ship never dodging dies.
- **Every stock ship, flown by a hand that gets out of the way** (0.35 s to hear it, one sound in four never noticed; nine fights each, own hull, no
  repair; `bossfights.mjs organ --ships all --misses 0.25`; won, the middle fight's seconds and the hull left):

  | | Sector 6 | Sector 8 |
  |---|---|---|
  | Wayfarer | 9 of 9, 114 s, 31% | 8 of 9, 154 s, 42% |
  | Interceptor | 9, 97 s, 38% | 6, 133 s, 21% |
  | Gunship | 9, 104 s, 68% | 9, 134 s, 48% |
  | Tender | 9, 127 s, 53% | 9, 173 s, 28% |
  | Nightjar | 9, 97 s, 44% | 9, 120 s, 28% |
  | Mattock | 9, 137 s, 63% | 9, 176 s, 66% |
  | Shepherd | 8, 120 s, 21% | 3, beaten in the middle fight |
  | Ironclad | 9, 93 s, 83% | 9, 118 s, 51% |
  | Grafter (its flesh takes it first) | 9, 127 s, 100% | 9, 162 s, 100% |
  | Switchblade | 9, 109 s, 72% | 9, 142 s, 55% |

  Noticing every sound, every one of them wins at both (`organships.test.js`), but in up to 201 s at sector 6 and 269 at 8 (the Mattock): dodging costs
  shooting time. For PR 5: the 150 s limit, and the Shepherd at sector 8.
- **Cost:** two chords in the air, one filling the view: 6.6 ms a frame on High and 1.8 on Low; 45 fronts, about what a wing of four brings (56 at the most), 6.8 and 2.1 (the Dreadnought 6.4 and 1.5; limit 12).
- **Rulings made while building:**
  - A front bends what is behind it as the frame goes out to the screen: it takes from the scene's alpha, and the output pass bends by that. Copying the
    half-drawn frame, as the mockup does, cost 7 ms.
  - While its satellites are docked it has one rhythm, a sound each 3 s, in all three stages. PR 3 gives the great horns their own (6 and 3.5 s) as they leave.
  - A chord strikes once: hit first by a satellite's front and then by the great one, you are topped up to the great one's bite.
  - Past 600 a second great front goes to where you are now, on its own. Under 250 the great horns hold and the nearest satellites sound alone.
  - A Bloom pilot's flesh, which the sound eats before the hull, waits out its own quiet after it, though the shield goes on recharging: sharing the
    shield's wait, the flesh healed straight through a whole fight.
  - Light added by a glow or a flame leaves the frame's alpha alone in the game too (`addedlight.js`), as in the dock's preview: it hid the bend. And only what
    is itself seen through a front is bent into it, so a hull before or beside one keeps its edge.
  - The horns sound an octave and more up as well, or a laptop's speakers had little of them.
  - Its turrets lead your turn and spread 0.6 of a degree, or they hit nothing at these distances; no other turret's aim is changed.
  - Side jets: seven banks of nine lean outward now; the inner blade's and the stern quarters' stay aft.
  - The satellites' own small cannons are PR 3's.
- **Left to later PRs:** as PR 1 has it, but for what is above. PR 5's: the floors of §5 (400 and 60 a minute), the stock ship's 150 s, `bosstime`'s band. Held now, in
  `organfight.test.js`: sound at most 40 a minute off the ace, one in five striking; seven in ten the strafer.

## PR 3: its satellites loose

- **Where:** `src/sim/organfight.js` (`flySats`, `startLone`, `stepLone`), `organfront.js` (`reach`, `soundFor`), `ai.js` (`organsat`), `boss.js`
  (`pin`: a part that moves about its host has its own speed), `breakup.js`; `src/gen/warships/organsats.js`, `src/render/organview.js`
  (`createOrganSats`), `organsound.js`; `src/audio/organ.js`; tests `organloose`, `organsats`. Pictures: `warshiplook organloose`; the film: `soundrecord --scenes organloose`.
- **What it lands** (hull lost, damage taken, a minute, by stage): one who never dodges 700 (804), 845 (945), 928 (1028) at sector 8 and 654 (757), 790 (891),
  868 (968) at 6, struck by 32 of 35 sounds in the second stage; before, at 8, 183 (367), 259 (407), 335 (443). From far off 430 (545) to 674 (774). A good
  pilot 29 (59), 0 (19), 0 (11) at 8, by sound alone 29, 0 and 0 (limit 40): struck by none of 37 and 42 sounds once they are loose.
- **Every stock ship** (one sound in four never noticed, 60 fights each, own hull, no repair; won of 60, the middle fight's seconds, the hull left; before is main):

  | | Sector 6 | before | Sector 8 | before |
  |---|---|---|---|---|
  | Wayfarer | 60, 124 s, 64% | 60, 115 s, 55% | 60, 161 s, 75% | 56, 154 s, 35% |
  | Interceptor | 60, 109 s, 69% | 60, 100 s, 32% | 60, 139 s, 54% | 46, 132 s, 28% |
  | Gunship | 60, 119 s, 87% | 60, 104 s, 68% | 60, 162 s, 71% | 60, 136 s, 45% |
  | Tender | 60, 134 s, 75% | 60, 125 s, 54% | 60, 177 s, 54% | 59, 162 s, 34% |
  | Nightjar | 60, 101 s, 80% | 60, 97 s, 26% | 60, 130 s, 62% | 60, 121 s, 34% |
  | Mattock | 58, 157 s, 82% | 60, 137 s, 55% | 58, 209 s, 72% | 60, 179 s, 42% |
  | Shepherd | 60, 135 s, 71% | 57, 124 s, 37% | 60, 179 s, 27% | 20, beaten in the middle fight |
  | Ironclad | 60, 112 s, 92% | 60, 93 s, 57% | 60, 146 s, 78% | 60, 119 s, 54% |
  | Grafter | 60, 134 s, 100% | 60, 129 s, 100% | 60, 180 s, 100% | 60, 173 s, 100% |
  | Switchblade | 60, 109 s, 74% | 60, 106 s, 50% | 60, 139 s, 77% | 60, 135 s, 56% |

  They help every ship but the Mattock: a chord of seven fronts becomes one small front at a time, so the Shepherd wins 60 of 60 at sector 8 (20 before). They
  make every fight 4 to 30 s longer. The Mattock, the slowest at it, loses 2 of 60 at both (0 before), none at 8 with their cannons silenced.
- **Cost:** six loose, one aiming and three chords in the air: 6.8 ms a frame on High, 2.0 on Low (limit 12). Drawing the sound makes 200 to 490 bytes of
  garbage a frame (limit 900).
- **Rulings made while building:**
  - The six are a drawing of their own hung on the fort (18 moving parts, 11,100 triangles), as the fort's had no moving parts left: together 89,192
    of the 90,000, so PR 4's keel, guards and bay must save before they add.
  - Their cannon stands on an arm beside the board, clear of the berth's mouth: on the shoulder it could not bear while docked.
  - Turns go from one side of the fort to the other, so two sounds running never come from the same side with all six out.
  - One whose sound would be within 0.8 s of another for the same ship waits and keeps its turn, and up to a second lost so is made up after. Asked
    again as it takes its aim: if you have moved so that the two would crowd, it holds its shudder, its ring half closed and its climbing sound over, till they do
    not: some 16 times in two minutes against one who weaves, 2.7 s at the longest.
  - A stunned one hangs where it is, on its way or at its station, and its turn passes. The gap goes by how many are fit to sing, so an EMP
    on some slows the rest as if they were lost.
  - The tell is a ring that closes on the one about to sing, full bright once it has its aim, and the others' lamps are dark: with a glow alone nobody could
    tell in the pictures which of the six it was. It has two sounds: one that climbs while it seeks, one that holds once it has aimed.
  - One lost loose leaves no wound, fire or blast at its berth, then or as the fort falls; one lost docked does.
- **Left to PR 5:** the satellites' cannons (six of 4 a bolt each 2.5 s) are most of what is added to the damage of one who does not dodge, in the first
  stage too, and what beats the Mattock.

## PR 4: its keel and its guards

- **Where:** `src/sim/organwave.js` (the bay, the waves, the rails, the ringing), `ai.js` (`fork`, `anvil`, `organbay`), `boss.js` (shut till open),
  `world.js` (`guard`, `guardsEnd`); `src/gen/warships/organguards.js`, `organracks.js`; `src/render/organview.js`, `organring.js`; `src/audio/organ.js`,
  `organear.js`; test `organguards`. Pictures: `warshiplook organguards`; the film: `soundrecord --scenes organguards`; the frame: `gpuframe --stage
  --scenes organkeel`.
- **What it lands** (hull lost, damage taken, a minute, by stage, sectors 6 and 8): one who never dodges 654 (757), 790 (891), 944 (1044) and 700 (804),
  845 (945), 1004 (1104); the last stage before the guards was 868 (968) and 928 (1028). One who heeds everything 27 (55), 0 (18), 0 (23) and 29 (59),
  0 (19), 0 (23). In the last stage the Anvils are most of what the guards add (about 76 a minute of hull); the Forks about 9.
- **Every stock ship** (one sound in four never noticed, 60 fights each, own hull, no repair; won of 60, the middle fight's seconds, the hull left):

  | | Sector 6 | before (PR 3) | Sector 8 | before (PR 3) |
  |---|---|---|---|---|
  | Wayfarer | 60, 124 s, 64% | 60, 124 s, 64% | 60, 162 s, 79% | 60, 161 s, 75% |
  | Interceptor | 60, 110 s, 69% | 60, 109 s, 69% | 60, 140 s, 54% | 60, 139 s, 54% |
  | Gunship | 59, 121 s, 94% | 60, 119 s, 87% | 59, 163 s, 80% | 60, 162 s, 71% |
  | Tender | 60, 136 s, 91% | 60, 134 s, 75% | 60, 179 s, 77% | 60, 177 s, 54% |
  | Nightjar | 60, 103 s, 84% | 60, 101 s, 80% | 60, 131 s, 62% | 60, 130 s, 62% |
  | Mattock | 54, 160 s, 71% | 58, 157 s, 82% | 57, 210 s, 78% | 58, 209 s, 72% |
  | Shepherd | 60, 135 s, 53% | 60, 135 s, 71% | 60, 182 s, 25% | 60, 179 s, 27% |
  | Ironclad | 59, 119 s, 83% | 60, 112 s, 92% | 57, 153 s, 46% | 60, 146 s, 78% |
  | Grafter | 60, 136 s, 100% | 60, 134 s, 100% | 60, 183 s, 100% | 60, 180 s, 100% |
  | Switchblade | 60, 109 s, 86% | 60, 109 s, 74% | 60, 140 s, 77% | 60, 139 s, 77% |

  Every ship wins. The Mattock loses the most fights to the guards, and the Shepherd and the Ironclad come out of them with the least hull. Some ships end with more hull than before: the guards are not a gain for them
  in the damage figures above, and why the middle fight ends better was not looked into.
- **Triangles and frame time:** the fort, its docked satellites and what hangs in its bay are 87,984 (limit 90,000; the fort's hull alone went from
  89,192 with satellites to 78,588 by not drawing what nobody sees), the racked guards 7,500 (limit 10,000). A guard in the air is some 3,700
  (Fork) and 4,150 (Anvil) triangles in all its meshes. Keel open, eight guards (six at the most since PR 5), six satellites, eight fronts: 5.8 ms on High, 1.7 on Low; the
  Dreadnought in the same run 6.0 and 1.4 (at its worst 6.3 and 1.5). The guards themselves cost nothing that run could measure; three chords and
  six loose satellites, PR 3's scene, are 6.4 and 2.1.
- **Where it differs from the text above:**
  - A guard is drawn as any raider is, not one instanced draw a kind: that scene and the perf tests hold.
  - A guard flying is over the ≈2,500 triangles asked.
  - The fang before the bay stands where the middle rail's guard would fly, so it leaves to one side and then the other, wave about.
  - A Fork holds its attack runs longer than a strafer: its guns are slow.
  - An Anvil glints half a second before each shell, and ticks; the fort says so. Ringing does not cut that half second short.
  - The bay is taken from below, as it opens: the wing and your own guns too.
  - A guard on its rail holds its fire, and no cannon can be torn off it.
  - A Fork's bolts land little. Left to PR 5, with the tuning.

## PR 5: its difficulty, and runs meet it

- **The switch:** `BOSS_DRAW.organ` 2, from sector 6. Over 12,896 route cards of 800 runs (400 seeds, both sides) against main, only which boss a card names
  changes: none before sector 6, no card gains or loses a boss, and no other field moves. The guide has its page, so a defeat counts.
- **What was wrong.** One who never dodged was taken apart by the satellites' cannons (about half of all he lost), while one who heeded it was hardly touched
  once they were loose (19 and 23 a minute). A slow ship spent half the fight getting out of a sound every two seconds and fired for 14% of it.
  Guards left alone piled up to eight and beat the Ironclad.
- **What changed:** it sounds less often (5, 9 and 8 s by stage, a loose satellite each 5 s; 3, 6, 3.5 and 2 before) and its sound is quicker (200, a
  satellite's 225; 150 before), the great bite is 5 (7) and a satellite's 2 (4), turret bolts fly at 340 (260) every 2.2 s in every stage, a satellite's cannon and an Anvil fire each
  6 s (2.5 and 3), and the next guards come with one or none left (three).
- **Your hull rings** (§2; `organfront.js` `RINGING`): each sound that catches you within 6 s of the last bites one bite deeper, to 2 bites in the first stage
  and 6 in the others. It is how the fight tells one who does not heed it from one who misses a sound now and then. Without it, and with bites of 6 and 4,
  never dodging cost little more hull than a Storm Fort in the first stage and two thirds as much in the others. With ringing to four times on those bites the
  Shepherd won 49 fights of 60 at sector 8 and the Interceptor 50, so the single bites came down. You are told of it the first time it catches you, your hull
  rings harder the deeper it bites, and your ship's sides shimmer while it lasts.
- **Damage a minute, sector 8, the fort held at each stage** (six seeds; hull in brackets; the Storm Fort never dodged: 500 (294), 747 (577), 776 (578) then;
  515 (298), 591 (271), 925 (701) since its changes of 29 December, its last stage taking more hull than the Organ's. The owner lets it: "Storm fort can hit too
  hard." So the test holds the Organ over the Storm Fort in its first two stages only):

  | Pilot | Before | After |
  |---|---|---|
  | Never dodges | 804 (700), 945 (845), 1,104 (1,004) | 497 (372), 769 (645), 805 (689) |
  | Never dodges, far off | 545, 714, 863 | 351 (147), 582 (378), 687 (502) |
  | Heeds it all | 59 (29), 19 (0), 23 (0) | 87 (3), 108 (0), 107 (0) |

  Twelve other seeds: 492 (357), 764 (631), 802 (672).

- **The ordinary pilot** (one sound in four never noticed, stock ships, own hull, no repair; won of 60, the middle fight's seconds, the hull left). The four
  hardest, main's Organ against this one, the same pilot and the same fights:

  | | Main, sector 6 | 8 | 12 | Now, sector 6 | 8 | 12 |
  |---|---|---|---|---|---|---|
  | Mattock | 60, 159 s, 76% | 59, 208 s, 59% | 59, 229 s, 54% | 60, 129 s, 85% | 59, 233 s, 67% | 59, 233 s, 62% |
  | Shepherd | 59, 133 s, 47% | 52, 178 s, 37% | 46, 207 s, 24% | 59, 115 s, 71% | 54, 213 s, 51% | 53, 216 s, 47% |
  | Ironclad | 58, 110 s, 76% | 56, 150 s, 61% | 56, 167 s, 48% | 60, 109 s, 81% | 58, 195 s, 72% | 57, 197 s, 66% |
  | Interceptor | 60, 107 s, 64% | 58, 145 s, 54% | 52, 162 s, 40% | 60, 102 s, 77% | 58, 182 s, 52% | 56, 182 s, 47% |

  Every ship, 60 fights it was not tuned on:

  | | Sector 6 | 8 | 12 |
  |---|---|---|---|
  | Wayfarer | 60, 109 s, 84% | 59, 198 s, 68% | 59, 197 s, 65% |
  | Interceptor | 60, 101 s, 76% | 58, 183 s, 48% | 54, 182 s, 49% |
  | Gunship | 60, 107 s, 89% | 60, 183 s, 73% | 60, 187 s, 70% |
  | Tender | 60, 117 s, 81% | 59, 213 s, 64% | 59, 214 s, 59% |
  | Nightjar | 60, 103 s, 80% | 60, 170 s, 69% | 59, 170 s, 66% |
  | Mattock | 60, 128 s, 87% | 60, 236 s, 70% | 59, 234 s, 65% |
  | Shepherd | 60, 114 s, 73% | 56, 214 s, 45% | 54, 218 s, 45% |
  | Ironclad | 60, 109 s, 85% | 60, 197 s, 67% | 60, 200 s, 63% |
  | Grafter | 60, 121 s, 100% | 60, 224 s, 100% | 60, 225 s, 100% |
  | Switchblade | 60, 102 s, 88% | 60, 176 s, 72% | 60, 178 s, 69% |

  The Shepherd stands on its floor (54 of 60 at sector 8): bites or ringing any deeper take it under. The ordinary pilot still ends most fights with more hull
  than on main, where it sounded far oftener.
- **The hull:** between its horns and beside its keel were pockets a ship could be pushed into and not leave (scripted pilots scraped there for minutes).
  They are filled; a test looks for any place against it with fewer than two ways straight out in 60.
- **Every blow leaves a way out with no boost** (`tests/tools/organways.mjs`): the Mattock, Wayfarer and Interceptor, 63 starts each, from a chord, from a
  loose satellite 120 off or more, from both within 1.2 s, and with an Anvil's shell too.
- **The test's own pilot changed:** `bosstimekit.js`'s hand, when it minds the Organ's sound, now breaks away from the hull until it is clear or for 8 s, not
  2.5 s. The old one left the slow Mattock parked before the horns.
- **…and which sounds it misses** (`organkit.js`) is now chance, each its own. Before, they were spread so evenly that it never missed two in a row, which no
  pilot does and ringing turns on. The figures above, main's too, are with this one; those of PRs 2 to 4 are not.
- **What the figures a minute are:** of a hull that cannot run out. A stock Wayfarer, Shepherd, Interceptor or Mattock that never dodges falls in 15 to 20 s
  at sector 8 and 16 to 23 s at 6 (ten fights each), still in the first stage.
