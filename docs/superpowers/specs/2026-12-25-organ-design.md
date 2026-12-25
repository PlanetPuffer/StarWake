# The Organ: a fort that sings, and its sound goes past your shields

Designed 2026-12-25, for the owner to approve. A **new** boss; nothing is replaced. No code yet. Builds on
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
2. The horns shudder for a second, then a round pale front of sound flies at where you are heading. Get out of its way.
3. It goes straight past your shield and bites your hull. Its guns fire ordinary bolts, which your shield does stop.
4. Six small satellites sit in its flanks. After a little damage they fly out and sing from the sides.
5. Destroy satellites and there is less sound from the sides. You never have to.
6. Staying far off is no rest, and nor is hugging it: close in, its guns fire far faster.
7. At half health its underside opens and guards fly out, five at a time, from racks of twenty-five.
8. A blast passing over a guard makes it ring and fire faster for a few seconds.
9. Shooting into the open underside does extra damage. A bonus, never the only way.
10. Kill the fort and everything it sent out dies with it.

# For the owner to decide (at most four)

1. **The same bite for every ship?** The sound takes as much health off a light ship as off a heavy one, so a light ship loses a
   far bigger part of its own. **My pick: yes, the same bite.** Light ships are quicker and get out of the way more easily.
2. **When do the horns choose their spot?** As they start to shudder, so the whole warning is yours to move in; or as the blast
   leaves, which is meaner and can catch you however well you fly when you are fairly near. **My pick: as they start to
   shudder.**
3. **A big fight?** About as long as a minute when you first meet it, and a minute and a half later in a run, like the biggest
   warship; or short like most. **My pick: big.** The satellites and the guards need time to be seen.
4. **When should you first meet it?** About the middle of a run, after you have met the Storm Fort. **My pick: the middle.** By
   then your ship is tough enough to carry the bites into the next sector.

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
the solid front hurts.**

| | Great horns' blast | A satellite's blast |
|---|---|---|
| Warning | 1 s: the mouth fills, the horns shudder, their drivers pump | 1 s: its mouth fills, the satellite shakes |
| Speed | 150 a second | 150 a second |
| Radius after flying `d` (from 60 on) | 8 + 0.04·d (40 across at 300 off, 64 at 600) | 0.7 × that |
| Bite | ≈7, past the shield | ≈4, past the shield |
| Thrown at a ship | 250 to 1,100 from the great horn's mouth, within 75° of the fort's nose, both measured to the ship as the shudder starts | 100 to 800 from that satellite, any side |
| Fades | at 1,300 flown | at 900 flown |

- *(Ruling, question 2)* **The spot is chosen as the shudder starts**: where the mark will be if it flies on as it is, turn and
  all, when a front leaving in 1 s gets there (`curveAhead` in `ai.js`: solve for the time `t` = 1 + distance at `t` ÷ 150,
  by the same scan and halving as `leadCurve`). Fire as you flew and you are hit; change what you are doing and you are not.
  A boost always helps and is never needed. With no such time within 10 s (a ship flying away as fast as the front), the shot is
  held and tried again.
- **The hit** *(Ruling)*: the front is the cap as drawn. A ship is struck when the front passes it: its middle, projected on the
  blast's line, is at `flown − 0.45·r·(side/r)²`, and its distance `side` from the line is under `r` + 0.9 of its radius. Test
  the step's whole travel, both ship and front. Each front strikes a ship once.
- *(Ruling)* **At the muzzle it hits as drawn**: for the first 60 flown `r` is the drawn radius (the mockup's `drawnAt`: from the
  mouth's to the size at 60, by a smoothstep). The great horns throw only at ships 250 and farther, so this catches just a ship
  that drifts across the mouth of a blast meant for someone farther off, after a second of the mouth filling in its face.
- *(Ruling)* It passes through rocks, hulks, satellites, guards and the fort, harming none of them. Nothing stops it: no rock, no
  barrier. Your shots pass through it as if it were not there.
- *(Ruling)* No two fronts meant for one ship may reach it within 0.8 s of each other: the later one's **shudder** starts late, so
  its spot is still chosen as it shudders. The pair past 600 is the one exception: one shudder, two fronts.
- *(Coordinator)* **Inside 250 of the great horn's mouth the great horns are silent.** The satellites still sing at you, and the
  turrets fire far faster: hugging it is no safe spot.

## Everything it throws

| Attack | Goes for | Tell | Damage | Answer |
|---|---|---|---|---|
| Great blast | you three in four, a wingman one in four | horns shudder 1 s | ≈7 hull, past shield | turn, climb or change speed; boost if you like |
| Satellite blast | the same, chosen by each satellite's turn | it shakes 1 s; off screen, an arrow at the edge | ≈4 hull, past shield | the same, or shoot the satellite |
| Turret bolts | each turret picks by `pickGunMark`: whoever is near or hurting it, you first | the turret swings onto its mark | 6 a bolt; reach 500 | jink; shield takes it; shoot the turret |
| Satellite cannon | the same rule | it swings onto its mark | 4 a bolt, one every 2.5 s each; reach 500 | the same |
| Fork (guard) | as a strafer chooses (`pickQuarry`) | it lines up and comes in | twin bolts, 3 each, every 1.5 s | a fighter like any other: hull 35 |
| Anvil (guard) | the same | its belly turret swings and glints 0.5 s | a shell, 8, every 3 s | slow: hull 90, shield 30 |

Bites, turret bolts and satellite bolts grow by the boss damage scale (`damageScale`: ×1.30 at sector 6, ×1.38 at 8, ×1.54 at
12). Guards are ordinary enemies, not mounted: their hulls and fire grow by the sector's enemy scales (fire ×1.30 from sector 6
on). Both go in `ai.js` `QUARRY_ROLES`, so they take wingmen and are drawn by a decoy. *(Ruling)* With you farther than 900
from the fort, every guard goes for you.

*(Ruling)* **The turrets take turns**: one bolt from one turret, every ≈2.0 s, 1.6 and 1.4 by stage, the next in line that bears
on its mark. All thirteen firing as a capital's do would drown the sound. With the mark inside 250 of the great horn's mouth,
one every ≈0.8 s. A lost turret's turn passes to the next; with none that bears, none fires.

## Stages

The game's three phases, sealed at each mark as every boss's hull is. The owner's "second phase" (the keel) is the third here.

| Hull left | What changes | Great blast | Satellite blasts | Turret bolt |
|---|---|---|---|---|
| All to 80% | **Horns.** Satellites docked; their cannons fire from the berths | every ≈3.5 s | none | every 2.0 s |
| 80 to 50% | **Satellites out.** They fly to their six stations; blast doors shut over the berths; the fort is otherwise whole | every ≈7 s | every ≈2.4 s ÷ (standing ÷ 6): 2.4 s with six, 14 s with one | every 1.6 s |
| Under 50% | **Keel open.** Guards | every ≈4 s | the same | every 1.4 s |

- "Every" is the rhythm meant for you; one for a wingman in your place is over and above yours (`restAfter`, `bossquarry.js`).
- Satellites sound one at a time, round in turn. Each dead one stretches the gap, so **fewer as they are destroyed** *(Owner)*.
  With none, the great horns carry on alone.
- *(Ruling)* Satellites leave at 80% **or 25 s after the fort arrives**, whichever is first. A clock starts only its own piece:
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
- *(Ruling)* 25 racked, so five waves. The next rides out when **3 or fewer still fly**, at least 8 s after the last: never more
  than 8 in the air. When the racks are empty the bay stays open and empty.
- *(Ruling)* **If you are slow to get there**, the keel opens anyway **75 s after the fort arrives**, whatever its hull. The bay and the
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
| **EMP** | Stuns satellites, turrets and guards and strips guards' shields. A stunned satellite starts no blast, and a shudder under way is dropped. A front already flying flies on. The great horns are the fort, and a boss is not stunned |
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
  the shudder, open the throttle and steer square to the front's line, away from it, until the front has passed. No boost. Caught, it takes the full bite on hull (80 at sector 1,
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

- First shudder at you: `ITS HORNS ARE SHAKING · MOVE OFF YOUR LINE · IT GOES PAST SHIELDS`
- Satellites leave: `SATELLITES OUT · SOUND FROM THE SIDES`
- Keel opens: `ITS UNDERSIDE'S OPEN · GUARDS · SHOOT IN THERE FOR MORE`
- First guard rings: `THE SOUND'S SETTING THEM OFF`

A blast for a wingman is said as theirs every time, one line that the next replaces: `SOUND ON TALLOW`.

The bar names the stages: `HORNS`, `SATELLITES OUT`, `KEEL OPEN`.

**Telling it is yours**: the shudder's sound is full and close when the blast is for you, faint when it is a wingman's. A blast or
satellite off your screen that has chosen you gets the pale arrow at the screen's edge. A blast on its way is seen.

**Sounds** (`src/audio/organ.js`; **the warning's is still to be designed**, a first idea follows): a low organ chord swelling over the 1 s of shudder; a deep thump as the front leaves; its hum
rising in pitch as it nears; **your own hull ringing like a struck bell** when it bites; a thinner, higher voice for satellites;
the jets' hiss; the keel doors' grind; a chime as a guard rings.

**Look**: the mouth fills; horns shake and pump; each side jet fires for under a second against the shove (`burst` in `organ-rig.js`); the fort
gives a little and is caught. A bitten ship's edges shimmer as a ringing guard's do. Nothing flashes; fronts are pale and
see-through. With reduced motion on, the fort does not rock and the front does not ripple.

# 5. How hard, how long, when, and what it pays

## Deadly enough (worked out on paper, not flown)

Sector 8, a minute, every shot landing. Sound is past shields; bolts are turrets only (satellite cannons and guards add to them).

| Stage | Sound | Turret bolts | Both |
|---|---|---|---|
| Horns | 166 | 248 | 414 |
| Satellites out (six) | 221 | 310 | 531 |
| Keel open (six) | 283 | 355 | 638 |

Beside it, a pilot who never dodges, shield and hull, as measured in the specs named: Storm Fort 511, 732, 851 at sector 8;
Prism today 431, 646, 763; Maelstrom today 313, 408, 478. A pilot who heeds: the Storm Fort takes 71 to 201 a minute, the Prism
and Maelstrom about 40, mostly off the shield.

**The Organ's difference is that what gets through is hull, which does not come back.** So its bites are small, and these are its
tests (sector 8, `tests/organfight.test.js`):

- never dodges: at least 300 damage a minute, of it hull at least 150, and no stage less than the one before;
- reads every tell (the ace, taught to leave a front's path): at least 40 damage a minute in all, and **at most 25 hull a minute
  from sound**; and a stock Interceptor flown by the ace, with its own hull, ends the fight alive at sectors 6 and 8;
- at least 60% of fronts aimed at the strafer hit it, at most 15% of those aimed at the ace.

## Thin hull, thick shield (paper; a 90 s fight, one front in six catching you)

The paper uses the average of the three stages, ≈37 hull a minute, so ≈55 over 90 s. Die-in times are for a ship that never
dodges with the first stage's sound and bolts, shield at its stock size, no repair.

| Ship | Hull / shield | Never dodging, dies in | Hull gone after the fight |
|---|---|---|---|
| Interceptor | 75 / 50 | 18 s | 74% |
| Nightjar | 90 / 45 | 20 s | 62% |
| Switchblade | 94 / 47 | 20 s | 59% |
| Wayfarer | 100 / 50 | 22 s | 56% |
| Gunship | 150 / 60 | 30 s | 37% |
| Mattock | 160 / 50 | 30 s | 35% |
| Gunship, Bulwark shield | 150 / 108 | 37 s | 37% |
| Interceptor, Bulwark shield | 75 / 90 | 24 s | 74% |
| Starwake | 320 / 180 | 72 s | 17% |

A heavy shield buys time against bolts only; a thick hull buys time against both. Fair to both because shield builds keep their
shield whole against the sound (it recharges behind the bites) and thin hulls belong to the quickest ships. A warp mends 20%
of the hull (30% the Wayfarer), so **the Organ is felt in the sector after it**. If the sim's ace loses more than the test
allows, the lever is the bite, not the dodge.

## Can it be dodged (measured in the flight model, `flight.js`, no sim)

A stock Wayfarer and Mattock, 63 starts each (7 headings, 3 throttle settings, flying straight or turning), 0.35 s to react, the
best of turning, climbing, braking or opening the throttle, **no boost**:

| The spot is chosen | From 200 off | 250 | 300 | 450 and on |
|---|---|---|---|---|
| as the front leaves (Wayfarer / Mattock) | 42 / 27 | 50 / 47 | 61 / 59 | 63 / 63 |
| 0.5 s before | 60 / 59 | 62 / 61 | 63 / 63 | 63 / 63 |
| **as the shudder starts (ruled)** | **63 / 63** | **63 / 63** | **63 / 63** | **63 / 63** |

With 0.6 s to react, ruled way, 250 and 300: all clear. So the coordinator's "turning or braking clears it" holds only if the spot
is chosen at the shudder. Braking alone clears about half: flying straight at the horns, slowing changes nothing sideways; you
must turn or climb. A satellite's front (0.7 of the great one's radius), ruled way, from 100: Wayfarer 63, Mattock 61; from 150: 63, 62.

## How long

*(Ruling, question 3)* **Fought as a big ship**: `tests/bosstime.test.js` `GROWS.organ = [[1, 30, 60], [8, 60, 110]]`: 30 to 60 s
for a fully upgraded ship at sectors 6 and 7 (aim ≈50), 60 to 110 from sector 8 (aim ≈90), stock at most 150 s, the spread
between loadouts at least 1.2. The test needs two changes: the Organ is measured at sectors 6, 8 and 12 (a growing fight is read
at 1, 4, 8 and 12 today), and its "guards first is quicker" check is asked only of bosses that have guard parts (the Organ has
none). Why: it has six satellites and 25 guards, and a 40 s kill never sees the second wave. Two forms
(`BOSS_FORMS.organ`, with no parts in either): from sector 1 hull ≈2,000, knee ≈0.035; from 8 ≈2,600, ≈0.025. `SURVEY_FROM.organ`
is 6. Its two seals (at 80% and 50%) are 10 s of the total.

## When, how often, pay

- *(Ruling, question 4)* **First met from sector 6** (`BOSS_FROM`): sector 4 is the Storm Fort's, and two forts should not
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
| `src/sim/organfight.js` (new) | the rhythm, marks, fronts in flight (stepped by the world, not stopped by a stun), turret turns, satellites' flight, waves, the bay, the fall |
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

## Triangles and frame time

The budget is 12 ms a frame on High at ratio 2. From the artist: fort at rest 128,862, satellite 3,702 flying, Fork 2,632,
Anvil 4,112. For comparison the Storm Fort is 87,000 in two draws at ≈6.3 ms. Before it ships:

- the fort at rest, docked satellites and turrets in, **at most ≈90,000**;
- **racked guards are not drawn while the bay is shut**, and open they are simple shapes of ≈400 each (≤ 10,000 in all)
  *(Coordinator: drawn simpler)*;
- guards flying ≤ 8 and ≤ ≈2,500 each, one instanced draw for each kind; satellites one for all; turrets one for all;
- the jets use the game's own thruster draw.

A frame with the keel open, eight guards, six satellites and eight fronts in the air must be no dearer than the
Dreadnought's (`gpuframe`, High and Low).

## Tests

- `organ.test.js`: the hull's places against the layout; every turret clear of its own hull; triangle counts.
- `organfight.test.js`: the hit test (a front passing, a ship just outside the rim); past the shield, flesh then hull, shield and
  its timer untouched; spot chosen at the shudder; silent inside 250; arc; 0.8 s spacing; fewer blasts with fewer satellites;
  EMP, cloak, decoy, flares; marks and warnings held; waves, the cap of 8, the 25 s and 75 s clocks; ringing; the bay's 1.5;
  guards dying with the fort; the three damage bars of §5; a passive far-off player with three wingmen does not win.
- `organfront.test.js`: the dodge table above, from the sim.
- The killing blow by your own shot, then frames drawn through `actors.js`.
- `bosstime`, `bossweights`, `bosspay`, `bossodds`, `bossquarry` tests; `fightkit.js` gets `organ: 6` and an ace that leaves a
  front's path; `tests/tools/organfight.mjs` flies the ways to win.

# 8. In what order it is built

Each is green alone, and **no run meets it until the last** (`BOSS_DRAW` 0, a debug key).

| PR | What | Touches | Side by side |
|---|---|---|---|
| 1 | The hull, turrets, berths, jets, the fall; triangles down. Registers the role everywhere a test asks: `BOSS_PHASES`, `BOSS_FORMS`, `BOSS_FROM`, `BOSS_DRAW` 0, `BOSS_WEIGHT` 11/14, `POINTS`, its name; `conductor.test.js` and `bossstages.test.js` updated | `gen/warships/organ.js`, `boss.js`, `ai.js`, `run.js`, `bosspay.js`, `actors.js` | with 2 (2 takes its places from the layout file, copied in by 1 first) |
| 2 | The sound: past shields, great blasts, turret turns, marks, wingmen breaking, drawing and sounds | `organfight.js`, `damage.js`, `world.js`, `wing.js`, `organsound.js`, `audio/` | with 1 |
| 3 | Satellites: berths shut, flight, their blasts and cannons | `organfight.js`, `ai.js`, the satellite's drawing | after 2; its drawing with 2 |
| 4 | Keel, racks, Fork and Anvil, ringing, the bay | `organfight.js`, `ai.js`, `world.js`, ship drawings | after 3; the two guards' drawings with 2 or 3 |
| 5 | The switch: `BOSS_DRAW` 2, numbers tuned, bars and bands, comms, guide | `run.js`, `tests/` | last, alone |

# 9. Risks

- **Too hard on light ships.** Bites add up across sectors. Lever: the bite; tests: the ace's 25 hull a minute and the stock Interceptor's fight.
- **Too easy to dodge.** Choosing the spot at the shudder gives the whole second. Anyone who keeps weaving may never be hit by
  the far fronts (5 s in flight at 600). The pairs past 600 and the turrets are the answer; the strafer's 60% test says.
- **Too easy to stay behind** in the first stage, close in under 300: no great blast, but turrets.
- **The frame.** The fort is half as heavy again as the Storm Fort, and the front's bending is new.
- **Clutter**: six satellites, eight guards and three fronts at once. Fronts are see-through; guards capped.
- **Two forts** in one game: kept apart by sector and by how they play.

# 10. Not checked

- Nothing has been flown in the sim: every damage figure in §5 but the dodge table is paper, and the paper assumes every bolt of
  the never-dodger lands.
- The dodge table is the flight model alone: flat fronts, one front at a time, no rocks, no atmosphere, no Interceptor or other
  ship, no upgrades. The sim's `curveAhead` may aim a little differently from the path used.
- The hull, knee, bolt and guard numbers are starting values; fight length is unmeasured.
- Triangle counts are the artist's, not re-counted; no frame time measured.
- That thirteen turrets on these mounts each have a clear field once the hull is rebuilt.
- How it looks with each side's paint, and that the front reads against a bright sky or a planet.
- The blast's frame cost in the game's own frame, and the warning's sound.
