# Boss presence: bosses that fly with weight and last like bosses

Designed 2026-12-21 from the owner's play. Builds on the boss code (`src/sim/boss.js`, `ai.js`, `world.js`) and amends
`2026-12-08-boss-offence-design.md` (approved, not built; §4 says what changes). **Approved by the owner on
2026-12-21** with one change, a little more health for the carrier (see "Decided by the owner" at the end). Marks:
*(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this spec settles.
*measure* marks a number the builder sets in the harness (§5).

## Intent

*(Owner, 2026-12-21)* "the carrier and maybe dreadnought too, just floats around in space, instead of flying... they
feel weak still... I feel like a few shots and a carrier is down? They should feel like a proper boss that moves stately
(I am not sure about the other bosses, maybe similar syndrome)." And on how long a boss should last with a fully
upgraded ship: "**30-60 seconds**, to be honest, it really depends on the weapons the user have and type of things
equipped, so its kind of hard to uniformly fit inside one tight band". Still standing *(Owner, 2026-12-08)*: the carrier
does not ram.

*(Ruling)* Read as: with a fully upgraded ship and any sensible loadout, 30 to 60 s, the best loadout against that boss
near 30 and the poorest near 60. So a floor and a ceiling over a named set of loadouts, not one median, and what you
bring still matters. Not here: new bosses, new boss attacks (the offence spec has them), capital ships, ordinary
enemies.

## 1. The survey

Measured in the real sim with throwaway code on main at 3c77ad3: each boss alone in open space, its parts and fighters
live, against a scripted pilot who closes to about 380, holds its nose on the mark, fires everything and breaks away
when near, its hull too deep to fall. Three seeds, the median, in seconds from the first shot; each fight flown ignoring
the guards and taking them first, the quicker given. The pilot never wavers and never dodges: **a person takes longer**.

**The eight loadouts**, on a Wayfarer with every track and item at 5, three secondaries and overdrive its only module:
the pulse, rail, Needle, scatter, Beam carbine (Compact) and acid sprayer (Bloom), each with a penetration missile,
seekers and a swarm pod; and the rail and the Mass driver (Hegemony), each with a penetration missile, the Lance and
seekers. Measured at sectors 1, 4, 8 and 12, from the first of them each boss can appear at (`BOSS_FROM`; in brackets).
Each cell: that sector, then sector 12, today / **proposed** (§3, the carrier and dreadnought moving as in §2). Two
lighter ships close the table: half upgraded (a rail, a penetration missile, seekers and overdrive at level 3) and
stock, the ship you start with.

| Boss | Pulse | Rail | Needle | Scatter | Beam | Acid | Rail + Lance | Driver + Lance | Half upgraded | Stock |
|---|---|---|---|---|---|---|---|---|---|---|
| Carrier (1) | 5, 6 / **40, 45** | 3, 5 / **38, 38** | 5, 6 / **40, 40** | 6, 9 / **48, 53** | 4, 5 / **36, 41** | 5, 7 / **48, 49** | 3, 4 / **38, 38** | 3, 4 / **37, 38** | 5, 7 / **42, 45** | 19, 50 / **59, 79** |
| Dreadnought (1) | 6, 9 / **50, 55** | 3, 5 / **43, 43** | 6, 9 / **50, 54** | 7, 13 / **49, 61** | 5, 7 / **45, 51** | 5, 8 / **52, 63** | 3, 3 / **46, 45** | 4, 5 / **42, 43** | 5, 7 / **46, 51** | 40, 76 / **83, 109** |
| Leviathan (4) | 7, 15 / **48, 57** | 6, 6 / **28, 32** | 7, 14 / **34, 40** | 7, 8 / **34, 39** | 6, 7 / **38, 45** | 8, 18 / **46, 62** | 3, 6 / **28, 29** | 6, 6 / **36, 36** | 19, 16 / **33, 43** | 148, 216 / **162, 225** |
| Ringfort (4) | 8, 14 / **27, 39** | 28, 67 / **99, 127** | 14, 16 / **38, 39** | 26, 28 / **48, 50** | 6, 7 / **26, 28** | 8, 15 / **30, 38** | 76, 20 / **98, 75** | 43, 36 / **50, 58** | 56, 47 / **89, 74** | 49, 61 / **82, 113** |
| Maelstrom (8) | 16, 17 / **49, 47** | 4, 4 / **30, 32** | 7, 8 / **44, 44** | 28, 28 / **52, 54** | 6, 7 / **44, 43** | 17, 18 / **48, 48** | 3, 3 / **29, 29** | 6, 12 / **41, 43** | 6, 6 / **41, 42** | 87, 98 / **130, 146** |
| Ovarch (8) | 8, 9 / **44, 45** | 5, 5 / **32, 32** | 7, 7 / **31, 32** | 11, 12 / **49, 49** | 5, 6 / **39, 40** | 9, 10 / **54, 55** | 4, 5 / **32, 32** | 5, 6 / **32, 33** | 7, 9 / **39, 41** | 51, 56 / **91, 104** |
| Prism (8) | 8, 9 / **37, 38** | 7, 7 / **37, 39** | 8, 8 / **37, 38** | 9, 10 / **38, 39** | 6, 6 / **35, 35** | 9, 10 / **36, 37** | 6, 7 / **36, 37** | 6, 7 / **36, 38** | 14, 16 / **44, 47** | 47, 53 / **74, 79** |
| Ironmaw (8) | 12, 21 / **53, 54** | 5, 5 / **35, 36** | 9, 12 / **53, 54** | 19, 30 / **82, 90** | 8, 8 / **39, 52** | 12, 21 / **60, 61** | 4, 5 / **35, 35** | 5, 5 / **38, 38** | 8, 10 / **50, 53** | 82, 240+ / **136, 240+** |

**The owner is right, and it is worse than it felt.** A fully fitted ship downs a carrier in 3 to 9 s: at sector 1,
about ten rail slugs, two penetration missiles and two seekers. The balance model's 12 to 26 s is a pulse and nothing
else, with no breach and no overdrive. **All eight share the "weak" problem**; only the ringfort resists, and only slow
guns, which its turning rings stop. The half-upgraded ship is within a few seconds of the full one on six
of the eight; with a pulse for its rail it takes from a little less (the ringfort) to over twice as long (the leviathan).

*How each moves today* (90 s in phase 1 against a pilot who stays on it; "lengths" are its own):

| Boss | Speed | Lengths a minute | Turn, a second | Degrees round you a minute | Nose on its course | Standing still |
|---|---|---|---|---|---|---|
| Carrier | 16, never varying | 9 | 2.7° | 124 | 96% | 0% |
| Dreadnought | 14, never varying | 6 | 2.2° | 89 | 95% | 0% |
| Leviathan | 70, to 120 | 36 | 47° | 1,958 | 21% (it weaves and slides) | 0% |
| Ovarch | 6, to 20 | 8 | 2.2° | 137 | 35% | 66% |
| Prism | 2, to 16 | 2 | 1.3° | 87 | 14% | 86% |
| Ironmaw | 3, to 10 | 1 | 2.4° | 199 | 37% | 65% |
| Ringfort, Maelstrom | about 1 | under 2 | about 4° (they spin) | yours, not theirs | – | about 80% |

- **The carrier and the dreadnought float**: one speed, engines at one setting, a turn too slow to see, no course but a
  circle round you. In phases 1 and 2 they want 445 and 510 between you, where a pilot fights at about 350, so they
  creep away: **the dreadnought is side-on to you 3% of the time**, and its flank batteries hardly speak.
- **The ovarch, prism and Ironmaw have it too** (they stop dead and turn on the spot). **The leviathan does not**, and
  the ringfort and maelstrom are stations meant to hold their ground.

## 2. Movement with weight *(Proposal)*

**Stately, not nimble**: slow to turn, long to stop, always going somewhere. You cruise at 60 and boost at 150, so none
of this outruns you. For the carrier and the dreadnought `circle` is replaced by a **course** of legs:

- **A leg** is a straight, committed run past you to a point about 80° further round, about 470 from where you were as
  it began. It is not re-aimed as you move; once you have moved about 450 it picks a new one. That one distance replaces
  both bosses' `range` in all three phases (445, 445, 325 and 510, 510, 390 today).
- **The surge**: it opens its engines onto a leg, to about 40 (the carrier) or 30 (the dreadnought), and eases to about
  20 for the turn. Their top speeds rise from 16 and 14 to 44 and 40, used in full only to catch up with you. The engine
  glow follows the throttle already (`setEngines`); it hardly changes because the throttle hardly does. Once the brake and
  flames spec (`2026-12-21-brake-and-flames-design.md`) lands, flames show real speed against a ship's own top speed and
  lengthen as it gains, so a surge shows by itself; the builder keeps the surge near the top speed for that.
- **The swing**: they turn no faster than they can today (0.2 and 0.18 rad/s where they have 0.22 and 0.2), but the
  carrier at last uses it (5.6° a second on average against 2.7°), banking, the hull's path following its nose late (`alignRate` 0.6 to
  0.4 and 0.35), so the stern swings wide. That lag is the weight.
- **Bodies**: a leg never ends inside a big body's reach or past the arena's edge, and `avoidance` steers it between.
  Parts and turrets stay pinned and track as now.

Prototyped, the carrier averages 36 where it did 16, twice its lengths a minute, goes round you 331° a minute where it
did 124, and is side-on to you 84% of the time. **It is still easy to stay on**: with the same toughness its kill times
are 36 to 53 s moving and 36 to 47 s circling. Each boss in character:

- **The carrier: a broadside parade at arm's length.** It turns its bays and flak to you and passes behind its own
  fighters. A launch comes on the straight, never in the turn. It never closes and never rams.
- **The dreadnought: surge, steady, fire.** It runs a leg with its flank batteries on you; about 2.5 s before its lance
  is ready it throttles down to about 10 and **holds its heading** through the charge and sweep, then surges again: a
  tell of its own. *(Ruling)* It must: fired from a hull under way the lance landed on 14% of the heedless pilot's
  passes in phase 1 against the band's 40%; steadied, on 50 to 66% in every phase, that pilot losing 171 hull a minute
  (at least 40) and the ace none. Side-on goes from 3% to 61% of phase 1. In phase 3 its lance rests only 4 s and it
  hardly surged in the prototype, so there it steadies **bow-on, bearing down on you** to its closest range (*measure*).
- **The Ironmaw: the haul.** It never stands: it trudges on an arc, its front on you, and every 12 s or so its engines
  roar and it hauls toward you at about 25 (its top speed is 10 today) for 4 s, stopping short at its range (*measure*).
- **The ovarch: it swims**, in slow beats, sideways round you. It hangs still only to stream, and later to swell for its
  burst, so stillness becomes the tell. **The prism: it glides**: after each lance it slides in silence about 60° round
  you, face on you, and settles before the next charge.
- *(Ruling)* Those three must move sideways with their faces on you, which the flight model cannot do (velocity follows
  the nose). They get one small addition, a drift the mind sets, eased at the ship's acceleration. Not prototyped.

## 3. Staying power

### What works, and what does not

The carrier at sector 8, seconds ignoring its bays / taking them first, one change at a time:

| | Stock | Pulse | Acid | Rail | Rail + Lance |
|---|---|---|---|---|---|
| Today | 64 / 45 | 7 / 6 | 8 / 6 | 7 / 5 | 6 / 3 |
| Six times the hull | over 240 / 134 | 58 / 17 | 62 / 18 | 50 / 14 | 37 / 10 |
| Armour twice as thick | 123 / 51 | 17 / 6 | 18 / 6 | 16 / 5 | 10 / 3 |
| A phase seal alone | 80 / 53 | 23 / 17 | 23 / 17 | 23 / 15 | 17 / 16 |
| Hardening alone | 77 / 61 | 40 / 34 | 48 / 38 | 38 / 30 | 37 / 31 |
| **All three below** (not moving) | 91 / 76 | 49 / 42 | 57 / 47 | 47 / 39 | 46 / 38 |

**Hull cannot do it**: six times as much still leaves a rail pilot done in 14 s, and a stock ship at it for over two
minutes. What must be limited is the burst. So, on all eight and **with no hull or shield changed**:

1. **The hull hardens under heavy fire** *(Proposal)*. Damage up to 1% of a boss's full hull a second lands in full;
   past that each further point counts for less, the more the harder it was hit in the last 2 s. Exactly: with `h` its
   recent damage past the free part (fading over 2 s), a further `a` passes as `K·ln((K + h + a) / (K + h))`, `K` = 2 s
   × its *knee* × its full hull. Knees: 2.5% a second for the carrier, dreadnought and ovarch, 2.4% prism, 3.5%
   maelstrom, 4% leviathan, 4.2% Ironmaw, 8% ringfort (*measure*). A full Lance on a breached, armoured carrier at
   sector 1, its shield down, takes about 185 of its 1,200 hull instead of about 845: still a bite. *(Ruling)* It is
   worked out **before** the weapon matchup, so a kinetic gun keeps its whole 1.25 on armour and acid its 0.75: that
   keeps loadouts different. It counts every source, your wing's too. A boss's parts and a prism's shards do not harden, but for the prison barge's parts (`src/sim/parthold.js`).
2. **A phase seals** *(Proposal)*. Nothing takes the hull past a phase mark (60%, 30%). It stops there, and for 5 s the
   hull takes nothing while the boss makes its phase's move: the carrier turns and scrambles, the dreadnought swings its
   flank to you. **The parts it has left can still be hurt**, and its fighters; a boss stripped bare gives you those 5 s
   to place yourself. A tear that comes in the seal lands as it ends (the prototype dropped it: *measure*). The prism's
   last seal is its shattering.
3. **Smaller tears** *(Proposal)*. A guard tears 12% of the hull off today, so guards are 24 to 48% of the life of every
   boss but the prism, which has none. All a boss's guards together now tear 12%: 6% each of two, 4% of three, 3% of
   four. Opening the armour (40% of the damage while one stands, unchanged) is still the quicker way: by a median of 6
   to 15 s, 35 on the ringfort; on the leviathan it is even.

**What the player sees** *(Ruling)*: a hardened hull's seams glow (a creature's hide blanches), and strong and weak hits on it look and sound as on any
other ship *(Owner, 2026-12-22)*; on a sealed one they spark dull;
the boss bar's `ARMORED` tag gains `HARDENED` and `SEALED`, with its seconds; the seal has a flash and a tone;
Encounters says it in a line. It must never read as a bug.

### Where it lands

154 of the survey's 176 fights fall in 30 to 60 s; today 169 are under 30. The poorest loadout takes 1.2 to 2.5 times
the best, but only 1.1 on the prism, which its builder should widen, and about 4 on the ringfort. **Two do not fit, and
are named rather than forced:**

- **The ringfort with a rail**, with or without the Lance (75 to 127 s, against 20 to 76 today): a slow gun meets a
  turning ring, and a person timing the gaps should do better (not measured). Up to 67 s over.
- **The Ironmaw with a scatter gun** (82 to 90 s): it must fight inside reach of the maw. Up to 30 s over.

The other 14 miss by 1 to 4 s and the builder tunes them in. The leviathan is the tightest: rail and Lance at 28 to 29,
acid at 62, a spread no knee alone can close, so if its free share does not either, its limits are 28 and 62, not a
flatter fight.

### The bands

Nothing here loosens a band, and **none of the owner's curve bands has to move**:

- *Attrition, kill time, the steps, kinds, upgrades and gunned* (`BANDS` in `tests/curvekit.js`) read a sector's waves
  only. The one exception is a capital raid (`raidCost`), whose "boss" is a capital's parts; they do not harden, so it
  must not change.
- *The boss-less ceiling* (`BOSSLESS_OVER`, 1.1) is a boss-less sector's clear over its boss version's, boss included. A
  longer boss makes it easier to hold: at sector 12 about 0.45 becomes about 0.32. But it now says less, and **at sector
  12 a boss sector will take about three times as long as a boss-less one**. *Boss pay* is not changed: 700 to 900
  credits at sector 8.
- *The fight bands* (hull lost a minute) stay a minute's worth, but the fights are longer, so **a pilot who never dodges
  takes several times as much in all**: the survey's rail pilot takes 59 damage from a sector 8 dreadnought today and
  499 after. An ace, at 10 to 15 a minute, loses about 10.
- *An older rule does go*: the weapon matchups spec's anti-goal that the starting loadout must not take more damage than
  before to kill a boss. This spec breaks it on purpose (question 1).

## 4. With the boss offence spec *(Ruling)*

This spec owns how bosses move and how long they last; that one owns what they throw. It amends the offence spec so:

- Its non-goal "more hull or armour on any boss", and "No boss gains hull or armour" (§6), are withdrawn for §3 here.
- Its anti-goal of "a damage sponge" stands, and is why this adds no hull. A stock ship's fight still grows: question 1.
- §1, the carrier's last stand: holding 600 "on a top speed of about 30" becomes the course at 600 with its surge of 40.
  "Its armour rule, its hull and its tears are not changed": its tears are 6%, and it hardens and seals. The scramble,
  flak, flares and no ram stand.
- §2, the leviathan, and §4, the ringfort: unchanged.
- §3, the ovarch: its larger body needs no hull change, as its knee holds its time; its stillness before the burst is §2
  here.
- §5 and §6, damage past sector 6 and the floors of 150 and 60 a minute, stand, but the builder checks each against the
  new lengths: at 150 a minute a stock pilot who never dodges loses about 150 in a sector 1 carrier's 59 s, and has 100
  hull and a shield of 100.

## 5. Harness and performance *(Ruling)*

- **`tests/tools/bossfights.mjs`** (PR 1): the survey's pilots and loadouts as a repository tool, any boss, sector and
  seed.
- **`tests/bosstime.test.js`**: `BOSS_FLOOR` 30 and `BOSS_CEILING` 60 for every boss and loadout, the quicker way, at
  its first sector and 12 (one seed in the suite, three in the tool), §3's two exceptions named with limits of their
  own; the stock limit (question 1); and the poorest loadout at least 1.2 times the best, so the hardening never
  flattens them.
- **`tests/bosscourse.test.js`**: the carrier's and dreadnought's speed rises and falls by a third over a leg; at least
  200° round a still pilot a minute; side-on at least half of phase 1; never in a body or out of the arena. The three
  that hung stand still under a third of the time outside their tells.
- **The model's `bossTime`** learns the seals and the hardening for a boss, not for a capital raid, or it keeps saying
  12 to 26 s.
- **Tests that pin today's numbers** change: the 12% tear, and the exact damage of a big hit on an armoured hull, which
  now hardens (the 40% itself stays) (`carrier`, `dreadnought`, `leviathan`, `ringfort`, `maelstrom`, `ovarch`,
  `breach`, `matchups`), the carrier's and dreadnought's ranges, and the scripted kills' time limits.
- **Performance**: a few numbers a boss a step and a logarithm a hit; the glow is a uniform on the hull's own material;
  nothing allocated a frame; the perf tests run in each PR.

## 6. PR plan *(Ruling)*

One at a time; they share `ai.js`, `world.js` and `boss.js`. This order rebuilds no boss twice:

1. **Staying power, all eight**: §3, the tool, the band, the bar's tags. Merged together with 2, or a carrier stripped
   of its guns only takes longer to die.
2. **The carrier, whole**: the course and boss offence PR 1 in one build, with its fight test.
3. **The dreadnought**: the course with its steadying; its fight bands re-measured.
4. **The leviathan**: boss offence PR 2 as written.
5. **The ovarch**: offence PR 3 (the body), then PR 4 (the attacks) with its swimming.
6. **The ringfort and damage past sector 6**: offence PR 5 as written.
7. **The prism and the Ironmaw move**: the haul, the glide.

All are full builds on Opus. "Honest targeting" and "capital and boss parts scaled up" (roadmap) come after 1, measured
with its tool. Each PR: a changelog fragment, checklist lines, a Built section here. A **minor** version bump.

## Decided by the owner (2026-12-21)

The recommendation in each question below, and one change:

- **The carrier gets a little more health**: "Add a slight more boost to the carrier health". *(Ruling, the coordinating
  session's)*: its hull goes from 1,200 to about 1,380 (15%), its shield and parts as they are. This is the one hull
  this spec raises. Its fully upgraded fights must still end within 60 s (they were 36 to 53), so the builder measures it
  with the knee and trims the hull before it breaks the ceiling. The curve's boss work rises a little with it: check that
  no band moves.
- On the length for a new ship: "Yes I like the time for brand new ship". Bosses fly better, pay no more, and a bad
  matchup means a longer fight.

On the carrier's build (#275), 2026-12-22:

- **Strong and weak hits show on a hardened boss as on any other ship**, and go dull only while it is sealed.
- **The carrier's flak leads you**, **a shell does 10**, and **every launch of its last stand brings another elite**: kept
  as built (the offence spec's Built section has why).

## The questions, as asked

*Decided: 30 to 60 s for a fully upgraded ship, by loadout.*

1. **How long may a stock ship take?** *Recommended: at most 90 s at sector 1 and 150 s by sector 8.* Your first carrier
   goes from about 19 s of steady fire to about 59, a dreadnought from 40 to 83; at sector 8 the carrier goes from 45 to
   70, the dreadnought 67 to 102, the Ironmaw 82 to 136. The leviathan is the exception (189 to 199). A half-upgraded
   ship with a rail lands at 33 to 53 s, but for the ringfort (74 to 96).
2. **The same 30 to 60 at every sector, or growing?** *Recommended: the same.* It comes out so by itself (a few seconds
   longer at sector 12 than at 1); the danger grows instead, by the offence spec.
3. **May the hull harden and seal, rather than gain hull?** *Recommended: yes.* The cost is that a huge burst stops
   deleting a boss: a full Lance takes about 15% of a carrier, not 70%.
4. **Should all five that float or hang be made to fly?** *Recommended: yes*, the carrier and dreadnought first.
5. **Should bosses pay more, now they take longer?** *Recommended: not yet*; play it first, since a boss sector already
   pays more than a boss-less one.
6. **Are the two exceptions fine** (the rail on a ringfort, the scatter gun on an Ironmaw)? *Recommended: yes*: bringing
   the wrong gun should cost you.

## Built: PR 1, staying power (`boss-staying`)

§3 as written, on all eight: `src/sim/staying.js` holds the hardening and the seal, one record on a boss's damage state
(`dmg.staying`), read in `damage.js` where damage reaches the hull. §2, how bosses move, is not in it: the carrier's
course is merged together with it.

Seconds from the first shot to the kill, today / **built**, three seeds, the median, the quicker of straight at the hull
and guards first (`node tests/tools/bossfights.mjs`; `240+`: not down in four minutes):

| Boss (sector) | Pulse | Rail | Needle | Scatter | Beam | Acid | Rail + Lance | Driver + Lance | Half upgraded | Stock | Spread |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Carrier (1) | 6 / **41** | 5 / **32** | 6 / **37** | 6 / **38** | 5 / **36** | 6 / **46** | 5 / **36** | 5 / **38** | 12 / **45** | 35 / **65** | 1.41 / **1.44** |
| Carrier (12) | 12 / **49** | 10 / **39** | 11 / **43** | 13 / **46** | 8 / **43** | 12 / **53** | 8 / **39** | 9 / **42** | 26 / **54** | 57 / **90** | 1.58 / **1.39** |
| Dreadnought (1) | 7 / **40** | 6 / **33** | 7 / **36** | 8 / **36** | 5 / **37** | 7 / **44** | 5 / **35** | 6 / **36** | 13 / **42** | 34 / **65** | 1.55 / **1.35** |
| Dreadnought (12) | 8 / **44** | 7 / **37** | 13 / **45** | 15 / **43** | 6 / **42** | 8 / **50** | 7 / **38** | 7 / **43** | 21 / **51** | 67 / **98** | 2.40 / **1.36** |
| Leviathan (4) | 14 / **53** | 10 / **36** | 13 / **40** | 6 / **37** | 7 / **39** | 14 / **51** | 6 / **29** | 6 / **39** | 13 / **39** | 184 / **188** | 2.59 / **1.84** |
| Leviathan (12) | 27 / **61** | 12 / **38** | 17 / **48** | 12 / **49** | 14 / **45** | 23 / **62** | 7 / **30** | 12 / **46** | 26 / **56** | 240+ / **240+** | 3.58 / **2.08** |
| Ringfort (4) | 13 / **36** | 12 / **36** | 13 / **36** | 26 / **47** | 12 / **33** | 12 / **32** | 12 / **36** | 13 / **36** | 18 / **41** | 52 / **90** | 2.21 / **1.46** |
| Ringfort (12) | 14 / **38** | 14 / **38** | 17 / **40** | 27 / **50** | 12 / **36** | 13 / **36** | 13 / **38** | 20 / **47** | 38 / **108** | 78 / **117** | 2.17 / **1.40** |
| Maelstrom (8) | 15 / **49** | 13 / **40** | 9 / **40** | 15 / **43** | 8 / **41** | 15 / **45** | 8 / **35** | 7 / **40** | 31 / **57** | 94 / **133** | 2.08 / **1.38** |
| Maelstrom (12) | 16 / **45** | 14 / **40** | 14 / **42** | 19 / **45** | 9 / **42** | 16 / **50** | 11 / **35** | 12 / **41** | 41 / **67** | 78 / **125** | 2.10 / **1.43** |
| Ovarch (8) | 13 / **53** | 9 / **36** | 9 / **34** | 9 / **37** | 9 / **45** | 14 / **54** | 8 / **35** | 7 / **34** | 28 / **52** | 103 / **122** | 2.14 / **1.58** |
| Ovarch (12) | 15 / **54** | 12 / **41** | 11 / **35** | 11 / **37** | 11 / **47** | 15 / **57** | 9 / **36** | 8 / **35** | 30 / **54** | 121 / **125** | 1.99 / **1.65** |
| Prism (8) | 13 / **40** | 10 / **39** | 13 / **39** | 12 / **39** | 8 / **35** | 12 / **38** | 8 / **37** | 8 / **30** | 19 / **46** | 48 / **83** | 1.68 / **1.32** |
| Prism (12) | 14 / **40** | 11 / **39** | 14 / **39** | 13 / **41** | 9 / **36** | 13 / **40** | 9 / **34** | 8 / **38** | 21 / **52** | 54 / **89** | 1.72 / **1.21** |
| Ironmaw (8) | 8 / **38** | 7 / **32** | 8 / **41** | 13 / **40** | 6 / **36** | 9 / **45** | 6 / **35** | 7 / **36** | 27 / **45** | 91 / **114** | 2.23 / **1.37** |
| Ironmaw (12) | 10 / **42** | 8 / **35** | 13 / **40** | 13 / **40** | 7 / **36** | 10 / **45** | 6 / **36** | 7 / **36** | 29 / **53** | 100 / **126** | 2.21 / **1.30** |

All 128 fully upgraded fights but the leviathan's extremes are inside 30 to 60 s.

- **The numbers**: knees 1.4% of the hull a second for the carrier and the dreadnought, 2.32% leviathan, 4.5% ringfort,
  2% ovarch, 2.8% maelstrom, 2.75% prism, 2.6% Ironmaw: set in this harness, and lower than the prototype's. The free
  part is kept for up to a second between shots, so a slow gun is not cheated of it.
- **The carrier's hull is 1,380**, the owner's 15%, untrimmed: its longest fully upgraded fight is 53 s.
- **The prism has no free part** (`free: 0`): it is what keeps its loadouts 1.2 apart, which no knee did.
- **The two named exceptions are not needed**, by this pilot as much as by the tuning (below). The rail on the ringfort takes 36 to 38 s and the scatter gun on the
  Ironmaw 40, so neither has a limit of its own; `tests/bosstime.test.js` holds both to
  60. This pilot flies round to a new side when its shots stop counting, which the survey's may not have done.
- **The leviathan has the limits §3 allows it**, 28 and 62: its free share did not close the spread. Rail and Lance takes 29 s, acid 62.
  A stock ship takes 188 s at sector 4 (limit 210, its own) and about 287 at 12, where today it takes over 240.
- **The stock limits hold** where each boss is first met: 65 s on the sector 1 carrier and dreadnought, at most 133 s on
  the rest but the leviathan. (The suite flies one seed of most: 70 s on the dreadnought, 144 on the maelstrom.)
- **The pilot is the survey's by description, not its code** (which was thrown away). It closes to 380 or its gun's reach,
  breaks away when near, and flies round to a guard that is turned away. Its "today" figures are
  close to §1's for most cells, not all: it breaks a ringfort's pylons and a maelstrom's clamps far quicker (a rail on
  the ringfort 12 s, against 28), and its stock ship is slower on the carrier (35 s, against 19).
- **The ringfort and the leviathan are held on the median of three seeds** in the suite, the rest on one: their fights turn on when a gap or a
  pass comes round. The half-upgraded rail needs 108 s on a sector 12 ringfort.
- **A phase's move during its seal** (the carrier's turn and scramble, the dreadnought's swing) belongs to the builds
  that give the bosses their courses. Nothing here moves a boss.
- **A tear in a seal is kept and lands as it ends**, and never past the next mark.
- **A boss staged into a phase** (the title show, the Encounters preview) is not sealed there.
- **What you see**: the hull material's own seams, lit through one uniform every rimmed hull shares (no new program;
  the GPU's frame is unchanged). At first they could not be seen at a fight's range, so the seams are read two mip levels
  sharper and a faint flush lies over the panels. The bar turns blue while sealed. A hit's effect is `sealed` while it is, in place of its matchup's.
- **The model's `bossTime`** hardens and seals, averaged over a sector's bosses: 55 to 61 s for a maxed pulse, 71 to 92 for
  a stock one. A capital raid's parts are plain work, as before. **No band moved.** `BOSSLESS_OVER`: a boss-less sector's clear is at most 0.27
  of its boss version's (its limit is 1.1).
- **The ringfort's phase 3 is announced as SOWING MINES**: CORE BREACHED would now come as its core seals.
- **`HARDENED` shows for much of a well-armed fight**: about 70% of a fully upgraded pulse's on the sector 1 carrier,
  sealed for a further 23%. So a hit keeps its strong or weak look and sound on a hardened hull, and is dull only on a
  sealed one *(Owner, 2026-12-22; at first it was dull on both)*.

## Built: PR 2, the carrier's course (`carrier-course`)

With the carrier's own weapons (the offence spec's PR 1, its Built section there). §2 as proposed, for the carrier alone;
the dreadnought's build takes `src/sim/course.js` as it is, with a `course` of its own numbers and its steadying.

- **The course** (`course.js`, `ROLE_STATS.carrier.course`): legs ending 470 from you and 80° further round, 40 along
  them and 20 in the turn, top speed 44, turn rate 0.2, `alignRate` 0.4. A leg is left for a new one when you have moved
  450, come into its way, or its phase changes.
- **It looks before it takes a leg**: it flies each one out in its head, turn and lag and all, and 250 past its end for
  the turn off it, and takes the first with room of bodies, the arena's edge and you; with none, the one with most, your
  room counting five times. Without the 250 a leg could end nose on to a planet with no clear one after it: about a
  pilot parked by a body, 22 fights of 60 touched its harm, and now none. About one who cruises near a body a few still
  do, as before this build (`docs/backlog.md`).
- **It flies level**, climbing or diving at most 15° to your height. The first build laid each leg round the great circle
  it was on, so one that arrived from above dived past you nose down for the whole fight, which looked nothing like a great ship.
- **It goes round you the way that passes you.** A pilot who circled the same way as it was going kept it nose or stern
  on, side-on as little as 34% of the time; now 69% at the least.
- **Measured**, 90 s in open space from three arrivals: a still pilot is gone round 224 to 237° a minute, side-on 95 to
  97%, average speed 32, every leg 20 to 40. A pilot circling at cruise sees its side 69 to 97% of the time. The
  prototype averaged 36 and 331° a minute: this one eases longer for each turn.
- **It never rams**: parked 200 ahead of its bow, it came no nearer than 32; 300 ahead, 119. It goes nowhere at you, but it
  does not stop for you: a pilot who holds a blind course at cruise can still fly into its side (one arrival in eight, circling at one radius).
- **During a seal** (§3, item 2) it makes its phase's move: it turns onto a new leg and launches along it.
- **Kill times** (`bossfights.mjs`): sector 1, 35 to 45 s over the eight fully upgraded loadouts, half-upgraded 42,
  stock 63 (limit 90). Sector 12: 40 to 49, half 49, stock 97. **The hull is untrimmed at 1,380.**
- The leviathan's top speed is 55, not the 70 of §1's table.
- At arm's length it is small on the screen: about 100 of 1,280 pixels long at 390 off, crossing its own length in 4 s.

## Built: PR 3, the dreadnought's course (`dreadnought-course`)

- **The course** (`ROLE_STATS.dreadnought.course`): legs ending 440 from you and 80° further round, 40 along them and 38
  in the turn, top speed 40, turn rate 0.18, `alignRate` 0.35 (the carrier: 0.2 and 0.4). A leg's turn keeps 160 off a
  body's harm, not 100: it turns wider than the carrier. The old `range` of its three phases is gone.
- **The steadying**: from 1 s before its lance is ready, at a pilot within 640 (farther off it is catching up, and
  lances from a leg at speed), until the last pass is swept it flies a leg of its own at 12,
  and as that ends another, on which it surges. It steadies the same way for a pilot in its path.
- **Where it left §2, and why.** §2 had a surge of about 30, a steadying of about 10 begun 2.5 s ahead, legs of about
  470 and an ease to about 20 in the turn. With those it went round a still pilot well under §5's 200° a minute (about
  90 to 190 across what was tried): it lances every 4 to 6 s and spends much of its time slowed. So it surges to its
  top speed, hardly eases in the turn (the steadying is its ease), steadies at 12 (at 24 the lance landed on under 20%
  of the strafer's passes) and only 1 s ahead. Through the charge it is still slowing: about 33 as the charge starts,
  19 to 14 as the first pass does, 12 as the last ends.
- **Its engines hold it against the bodies' pull** (`ROLE_STATS.dreadnought.holds`, one line in `world.js` `pull`).
  Following its nose this late, near a star it stalled sideways, gravity cancelling what its turn made, and sat in the
  heat. The carrier still feels the pull.
- **The seal** (§3): while sealed it turns its flank to you at its turning speed, about 70° off its bow in the 5 s
  from bow-on.
- **Phase 3** (`closes: 250`, centre to centre): farther off than that as it lances, it brings its bow round and bears
  in. A pilot who stays on it sees its hull come within about 70 of them (150 before); one who sits still, 140 (310).
- **It leaves its leg for the seal or the bearing-in only with room to** (`course.js` `roomAlong`), and takes a new
  leg when it is done.
- **Your wing flies round a boss under way** (`wing.js` `bulk`, `ai.js` avoidance): it took the boss's bulk as
  standing still, and a dreadnought at 40 ran into a wingman; it now turns off it by their closing speed, a carrier's
  as well.
- **What still is not held**: a pilot sitting inside a star's heat by the arena's edge leaves it no leg clear of the
  heat, and it can dip its hull, never its middle, into it (the carrier's course does the same).
- **Measured** (`bossflight.mjs`, three seeds, 90 s a phase; before → after, a pilot who stays on it):

  | phase | side-on % | speed slow/mean/fast | round you, °/min | lance hits % | battery bolts /min | hull lost /min |
  | --- | --- | --- | --- | --- | --- | --- |
  | 1 | 5 → 90 | 14/14/14 → 12/23/40 | 90 → 305 | 100 → 100 | 40 → 99 | 86 → 510 |
  | 2 | 5 → 90 | 14 → 12/20/34 | 90 → 297 | 100 → 100 | 58 → 138 | 282 → 1112 |
  | 3 | 76 → 87 | 14 → 12/17/31 | 127 → 272 | 100 → 100 | 108 → 185 | 809 → 1634 |

  A still pilot: side-on 71 to 95%, hull 34/151/597 → 294/822/1295. One circling it: side-on 85 to 92%, hull
  60/262/478 → 34/450/438, the lance's hits in phase 3 60% → 40%. The lance fires as often as before (5.3, 6 and 9.3
  passes a minute).
- **The fight's bands** hold (`dreadnoughtfight.test.js`, sector 1): the strafer loses 47, 413 and 490 hull a minute by
  phase (43, 199, 427 before) and takes the lance on 4.3, 5.7 and 5.5 passes (3.2, 3.5, 5); the ace loses none.
- **Kill times** (`bossfights.mjs`), seconds, before → after:

  | sector | the eight fully upgraded | half upgraded | stock (limit 90 at sector 1) |
  | --- | --- | --- | --- |
  | 1 | 33 to 44 → 31 to 43 | 42 → 39 | 65 → 69 |
  | 12 | 37 to 57 → 38 to 50 | 51 → 45 | 98 → 80 |

## Built: step 4, the leviathan's attacks (`leviathan-offence`)

The offence spec's PR 2: its Built section there has the attacks, the numbers and where it left the spec. The
leviathan's staying power is as PR 1 left it, its hull 1,480 for 1,600 so its fight is no longer than it was.

## Built: step 7, the prism and the Ironmaw (`prism-ironmaw`, #334)

**Movement.** The drift of §2 is built (`fly` in `src/sim/flight.js`: a velocity the mind sets, eased at the ship's
acceleration). Both keep their hulls 40 outside a body's reach, and the Ironmaw's engines now hold it against the
bodies' pull. The Ironmaw trudges round you at 8 and every 12 s (and as a phase seals it) roars and hauls in at up to
25 for 4 s, stopping 90 inside its range. The prism, after each lance and as it seals, glides about 60 degrees round
you (at any height) at up to 70 to a place marked as it starts, settles 1 s, then charges, and holds still through the
lance; else it closes only from past its range, with its lance at least 3 s off.

**Why each was so hard** (a scripted pilot taking half of every hit, sector 8, damage by source):
- The Ironmaw: its spit, 44 to 46% (12 bolts of 10 in a 4 degree fan every 3.5 to 5 s, **with no warning at all**); its
  rail 16 to 22%; saw blades 13 to 22%; its machines' pulses 11 to 12%; jaws up to 14%.
- The prism: **your own shots off its mirrors, 90%**. `bossfights.mjs --share` scaled only the sector's damage, so
  those shots landed in full in its "half dodged" figures: the 5, 3, 3, 3 this spec's numbers started from. The kit now
  scales them too. Measured so, the old prism already won 24, 24, 23, 22.
- The maelstrom (not built) is neither: its body and crash 53 to 66%, turrets 19 to 26%, flung debris 15 to 21%.

**Numbers.** Ironmaw: spit 4.5 a bolt (10) with a 1 s flare and a ring closing on its maw, clocks 7/6/5 s (5/4/3.5);
rail 100 (110); saw blade 9 (18); machines' pulse 4 (9); jaws 40 (60), ringed too; top speed 25 (10), acceleration 10
(5); its damage grows past sector 6 and the `grows` flag is gone. Prism: mirrors send back 60% (75%), plates 450 hull
(180), which keeps the loadouts' fight times at least 1.2 apart once it moves; lance unchanged; top speed 70 (16),
acceleration 35 (8).

| Wins of 24, sectors 8/12/16/20 (mirrored shots halved too) | Before | After |
|---|---|---|
| Ironmaw, half of every hit dodged | 10, 4, 6, 4 | 24, 23, 16, 14 |
| Prism, half of every hit dodged | 24, 24, 23, 22 | 22, 18, 17, 17 |
| Leviathan, the mark | 21, 19, 17, 15 | unchanged |
| Ironmaw, nothing dodged | 0, 0, 0, 0 | 3, 0, 0, 0 |
| Prism, nothing dodged | 1, 0, 0, 0 | 3, 2, 2, 1 |

| Hull lost a minute, the strafer, mean of three phases | Before | After |
|---|---|---|
| Ironmaw, sectors 8/12/16/20 | 503 at every sector | 227, 282, 338, 372 |
| Prism, sectors 8/12/16/20 | 158, 224, 292, 334 | 224, 293, 363, 408 |

Fight time at sector 8, the eight fitted loadouts: Ironmaw 34 to 45 s before, 31 to 42 after; prism 30 to 40 before,
32 to 40 after. Stock at sector 8: Ironmaw 114 to 108 s, prism 83 to 88. Every band held, none moved.

**Where it left the spec, and what had gone stale.**
- The ovarch's swimming, listed with step 5, was never built: it still hangs still. Not built here.
- The leviathan's top speed is 55, not the 70 this spec was written around.
- The glide's speed, settle time and the haul's stop short of range were left to measure.
- The Ironmaw wins more than the leviathan at sectors 8 and 12 (24, 23 against 21, 19) and about what it does at 16
  and 20: its growth past sector 6, turned back on, steepens it.
