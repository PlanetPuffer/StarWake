# Boss presence: bosses that fly with weight and last like bosses

Designed 2026-12-21 from the owner's play. Builds on the boss code (`src/sim/boss.js`, `ai.js`, `world.js`) and amends
`2026-12-08-boss-offence-design.md` (approved, not built; §4 says what changes). **Drafted, awaiting the owner.** Marks:
*(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this spec settles.
*measure* marks a number the builder sets in the harness (§5).

## Intent

*(Owner, 2026-12-21)* "the carrier and maybe dreadnought too, just floats around in space, instead of flying... they feel
weak still... I feel like a few shots and a carrier is down? They should feel like a proper boss that moves stately (I am
not sure about the other bosses, maybe similar syndrome)." And on how long a boss should last with a fully upgraded ship:
"**30-60 seconds**, to be honest, it really depends on the weapons the user have and type of things equipped, so its kind
of hard to uniformly fit inside one tight band". Still standing *(Owner, 2026-12-08)*: the carrier does not ram.

*(Ruling)* Read as: with a fully upgraded ship and any sensible loadout, 30 to 60 s, the best loadout against that boss
near 30 and the poorest near 60. So a floor and a ceiling over a named set of loadouts, not one median, and what you
bring still matters. Not here: new bosses, new boss attacks (the offence spec has them), capital ships, ordinary enemies.

## 1. The survey

Measured in the real sim with throwaway code on main at 3c77ad3: each boss alone in open space, its parts and fighters
live, against a scripted pilot who closes to about 380, holds its nose on the mark, fires everything and breaks away when
near, its hull too deep to fall. Three seeds, the median, in seconds from the first shot; each fight flown ignoring the
guards and taking them first, the quicker given. The pilot never wavers and never dodges: **a person takes longer**.

**The eight loadouts**, on a Wayfarer with every track and item at 5, three secondaries, two modules and overdrive: the
pulse, rail, Needle, scatter, Beam carbine (Compact) and acid sprayer (Bloom), each with a penetration missile, seekers
and a swarm pod; and the rail and the Mass driver (Hegemony), each with a penetration missile, the Lance and seekers. Each
cell: sector 1 to 12, today / **proposed** (§3, the carrier and dreadnought moving as in §2).

| Boss | Pulse | Rail | Needle | Scatter | Beam | Acid | Rail + Lance | Driver + Lance |
|---|---|---|---|---|---|---|---|---|
| Carrier | 5–6 / **40–45** | 3–5 / **38–38** | 5–6 / **40–40** | 6–9 / **48–53** | 4–5 / **36–41** | 5–7 / **48–49** | 3–4 / **38–38** | 3–4 / **37–38** |
| Dreadnought | 6–9 / **50–55** | 3–5 / **43–43** | 6–9 / **50–54** | 7–13 / **49–61** | 5–7 / **45–51** | 5–8 / **52–63** | 3–3 / **46–45** | 4–5 / **42–43** |
| Leviathan | 6–15 / **40–57** | 4–6 / **27–32** | 6–14 / **33–40** | 6–8 / **31–39** | 5–7 / **37–45** | 7–18 / **44–62** | 3–6 / **22–29** | 3–6 / **35–36** |
| Ringfort | 7–14 / **28–39** | 36–67 / **114–127** | 8–16 / **38–39** | 19–28 / **49–50** | 5–7 / **25–28** | 7–15 / **27–38** | 93–20 / **115–75** | 29–36 / **58–58** |
| Maelstrom | 6–17 / **44–47** | 3–4 / **28–32** | 5–8 / **28–44** | 16–28 / **41–54** | 5–7 / **36–43** | 6–18 / **46–48** | 3–3 / **27–29** | 4–12 / **28–43** |
| Ovarch | 6–9 / **41–45** | 4–5 / **29–32** | 5–7 / **30–32** | 8–12 / **34–49** | 4–6 / **37–40** | 7–10 / **47–55** | 3–5 / **30–32** | 3–6 / **30–33** |
| Prism | 7–9 / **35–38** | 5–7 / **34–39** | 7–8 / **36–38** | 7–10 / **36–39** | 5–6 / **33–35** | 7–10 / **35–37** | 3–7 / **33–37** | 3–7 / **27–38** |
| Ironmaw | 7–21 / **39–54** | 4–5 / **27–36** | 7–12 / **43–54** | 7–30 / **75–90** | 5–8 / **38–52** | 6–21 / **45–61** | 3–5 / **28–35** | 4–5 / **36–38** |

**The owner is right, and it is worse than it felt.** A fully fitted ship downs a carrier in 3 to 9 s: at sector 1, about
ten rail slugs, two penetration missiles and two seekers. The balance model's 12 to 26 s is a pulse and nothing else, with
no breach and no overdrive. **All eight share the "weak" problem**; only the ringfort resists, and only slow guns, which
its turning rings stop.

*Lighter ships*, today→proposed at sectors 1, 4, 8 and 12: half upgraded is a rail, two secondaries and overdrive at level
3 (a pulse in its place takes up to twice as long); stock is the ship you start with.

| Boss | Half upgraded | Stock |
|---|---|---|
| Carrier | 5→42, 5→42, 6→45, 7→45 | 19→59, 24→65, 45→70, 50→79 |
| Dreadnought | 5→46, 6→46, 7→46, 7→51 | 40→83, 54→93, 67→102, 76→109 |
| Leviathan | 8→32, 19→33, 22→39, 16→43 | 102→129, 148→162, 189→199, 216→225 |
| Ringfort | 38→61, 56→89, 62→96, 47→74 | 32→71, 49→82, 59→98, 61→113 |
| Maelstrom | 5→38, 5→41, 6→41, 6→42 | 47→89, 67→115, 87→130, 98→146 |
| Ovarch | 5→31, 6→37, 7→39, 9→41 | 30→70, 38→83, 51→91, 56→104 |
| Prism | 7→38, 10→40, 14→44, 16→47 | 24→51, 39→57, 47→74, 53→79 |
| Ironmaw | 5→49, 6→49, 8→50, 10→53 | 54→91, 68→106, 82→136, over 240 both |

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
  circle round you. Both want 445 to 510 between you where a pilot fights at about 350, so they spend the fight creeping
  away: **the dreadnought is side-on to you 3% of the time**, and its flank batteries hardly speak.
- **The ovarch, prism and Ironmaw have it too** (they stop dead and turn on the spot). **The leviathan does not**, and the
  ringfort and maelstrom are stations meant to hold their ground.

## 2. Movement with weight *(Proposal)*

**Stately, not nimble**: slow to turn, long to stop, always going somewhere. You cruise at 60 and boost at 150, so none of
this outruns you. For the carrier and the dreadnought `circle` is replaced by a **course** of legs:

- **A leg** is a straight, committed run past you to a point about 80° further round, about 470 from where you were as it
  began. It is not re-aimed as you move; once you have moved about 450 it picks a new one.
- **The surge**: it opens its engines onto a leg, to about 40 (the carrier) or 30 (the dreadnought), and eases to about 20
  for the turn. The engine glow follows the throttle already (`setEngines`); it never changes because the throttle never does.
- **The swing**: a turn of 10° to 11° a second, banking, the hull's path following its nose late (`alignRate` 0.6 to about
  0.4), so the stern swings wide. That lag is the weight.
- **Bodies**: a leg never ends inside a big body's reach or past the arena's edge, and `avoidance` steers it between. Parts
  and turrets stay pinned and track as now.

Prototyped, the carrier averages 36 where it did 16, twice its lengths a minute, goes round you 331° a minute where it did
124, and is side-on to you 84% of the time. **It is still easy to stay on**: with the same toughness its kill times are 36 to
53 s moving and 36 to 47 s circling. Each boss in character:

- **The carrier: a broadside parade at arm's length.** It turns its bays and flak to you and passes behind its own fighters.
  A launch comes on the straight, never in the turn. It never closes and never rams.
- **The dreadnought: surge, steady, fire.** It runs a leg with its flank batteries on you; about 2.5 s before its lance is
  ready it throttles down to about 10 and **holds its heading** through the charge and sweep, then surges again: a tell of
  its own. *(Ruling)* It must: fired from a hull under way the lance landed on 14% of the heedless pilot's passes in phase 1
  against the band's 40%; steadied, on 50 to 66% in every phase, that pilot losing 171 hull a minute (at least 40) and the
  ace none. Side-on goes from 3% to 61% of phase 1. In phase 3 its lance rests only 4 s and it hardly surged in the
  prototype, so there it steadies **bow-on, bearing down on you** to its closest range (*measure*).
- **The Ironmaw: the haul.** It never stands: it trudges on an arc, its front on you, and every 12 s or so its engines roar
  and it hauls toward you at about 25 for 4 s, stopping short at its range (*measure*).
- **The ovarch: it swims**, in slow beats, sideways round you. It hangs still only to stream, and later to swell for its
  burst, so stillness becomes the tell. **The prism: it glides**: after each lance it slides in silence about 60° round you,
  face on you, and settles before the next charge.
- *(Ruling)* Those three must move sideways with their faces on you, which the flight model cannot do (velocity follows the
  nose). They get one small addition, a drift the mind sets, eased at the ship's acceleration. Not prototyped.

## 3. Staying power

### What works, and what does not

The carrier at sector 8, seconds ignoring its bays / taking them first, one change at a time:

| | Stock | Pulse | Acid | Rail | Rail + Lance |
|---|---|---|---|---|---|
| Today | 61 / 65 | 8 / 6 | 8 / 6 | 7 / 4 | 6 / 3 |
| Three times the hull | 164 / 166 | 26 / 9 | 29 / 9 | 21 / 7 | 16 / 6 |
| Six times the hull | over 240 | 57 / 17 | 62 / 17 | 41 / 13 | 37 / 10 |
| Armour twice as thick | 119 / 98 | 15 / 6 | 17 / 6 | 14 / 5 | 10 / 3 |
| A phase seal alone | 80 / 76 | 23 / 17 | 23 / 17 | 23 / 14 | 17 / 15 |
| Hardening alone | 93 / 96 | 39 / 29 | 46 / 34 | 37 / 26 | 39 / 25 |

**Hull cannot do it**: enough to slow a rail pilot makes a boss a four-minute wall for a new one. What must be limited is
the burst. So, on all eight and **with no hull or shield changed**:

1. **The hull hardens under heavy fire** *(Proposal)*. Damage up to 1% of a boss's full hull a second lands in full; past
   that each further point counts for less, the more the harder it was hit in the last 2 s. Exactly: with `h` its recent
   damage past the free part (fading over 2 s), a further `a` passes as `K·ln((K + h + a) / (K + h))`, `K` = 2 s × its
   *knee* × its full hull. Knees: 2.5% a second for the carrier, dreadnought and ovarch, 2.4% prism, 3.5% maelstrom, 4%
   leviathan, 4.2% Ironmaw, 8% ringfort (*measure*). A full Lance on a breached, armoured carrier at sector 1 takes about
   185 of its 1,200 hull instead of about 845: still a bite. *(Ruling)* It is worked out **before** the weapon matchup, so a
   kinetic gun keeps its whole 1.25 on armour and acid its 0.75: that keeps loadouts different. It counts every source,
   your wing's too. A boss's parts and a prism's shards do not harden.
2. **A phase seals** *(Proposal)*. Nothing takes the hull past a phase mark (60%, 30%). It stops there, and for 5 s the hull
   takes nothing while the boss makes its phase's move: the carrier turns and scrambles, the dreadnought swings its flank to
   you. **Its parts can still be hurt**, so there is always something to shoot, and no phase is over in a second. A tear that
   comes in the seal lands as it ends. The prism's last seal is its shattering.
3. **Smaller tears** *(Proposal)*. A guard tears 12% of the hull off today, so a boss's guards are 24 to 48% of its life. All
   its guards together now tear 12%: 6% each of two, 4% of three, 3% of four. Opening the armour (40% of the damage while one
   stands, unchanged) is still usually the quicker way, by about 6 to 12 s (the leviathan and the prism apart).

**What the player sees** *(Ruling)*: hits on a hardened hull spark dull and its seams glow (a creature's hide blanches); the
boss bar's `ARMORED` tag gains `HARDENED` and `SEALED`, with its seconds; the seal has a flash and a tone; Encounters says
it in a line. It must never read as a bug.

### Where it lands

213 of the survey's 256 fights (8 bosses, 8 loadouts, 4 sectors) fall in 30 to 60 s; today 247 are under 30. Most of the
rest are within 5 s of an end and the knees settle them. The poorest loadout takes 1.2 to 2.2 times the best on most bosses;
on the prism only 1.1 to 1.3, which its builder should widen. **Three do not fit, and are named rather than forced:**

- **The ringfort with a rail**, with or without the Lance (75 to 127 s, against 20 to 93 today): a slow gun meets a turning
  ring, and a person timing the gaps does better. Up to 67 s over.
- **The Ironmaw with a scatter gun** (75 to 90 s): it must fight inside reach of the maw. Up to 30 s over.
- **The leviathan with a rail and Lance** (22 s at sector 1, 28 to 29 after): up to 8 s under.

### The bands

Nothing here loosens a band, and **none of the owner's curve bands has to move**:

- *Attrition, kill time, the steps, kinds, upgrades and gunned* (`BANDS` in `tests/curvekit.js`) read a sector's waves only.
- *The boss-less ceiling* (`BOSSLESS_OVER`, 1.1) is a boss-less sector's clear over its boss version's, boss included. A
  longer boss makes it easier to hold: at sector 12 about 0.45 becomes about 0.32. But it now says less, and **a boss sector
  will take about three times as long as a boss-less one**. *Boss pay* is not changed: 700 to 900 credits at sector 8.
- *The fight bands* (hull lost a minute) stay a minute's worth, but the fights are longer, so **a pilot who never dodges takes
  several times as much in all**: the survey's rail pilot takes 59 damage from a sector 8 dreadnought today and 499 after.
  An ace, at 10 to 15 a minute, loses about 10.
- *An older rule does go*: the weapon matchups spec's anti-goal that the starting loadout must not take more damage than
  before to kill a boss. This spec breaks it on purpose (question 1).

## 4. With the boss offence spec *(Ruling)*

This spec owns how bosses move and how long they last; that one owns what they throw. It amends the offence spec so:

- Its non-goal "more hull or armour on any boss", and "No boss gains hull or armour" (§6), are withdrawn for §3 here.
- §1, the carrier's last stand: holding 600 "on a top speed of about 30" becomes the course at 600 with its surge of 40. "Its
  armour rule, its hull and its tears are not changed": its tears are 6%, and it hardens and seals. The scramble, flak,
  flares and no ram stand.
- §2, the leviathan, and §4, the ringfort: unchanged.
- §3, the ovarch: its larger body needs no hull change, as its knee holds its time; its stillness before the burst is §2 here.
- §5 and §6, damage past sector 6 and the floors of 150 and 60 a minute, stand, but the builder checks each against the new
  lengths: at 150 a minute a stock pilot who never dodges loses about 150 in a sector 1 carrier's 59 s, and has 100 hull and
  a shield of 100.

## 5. Harness and performance *(Ruling)*

- **`tests/tools/bossfights.mjs`** (PR 1): the survey's pilots and loadouts as a repository tool, any boss, sector and seed.
- **`tests/bosstime.test.js`**: `BOSS_FLOOR` 30 and `BOSS_CEILING` 60 for every boss and loadout, the quicker way, at sectors 1
  and 12 (one seed in the suite, three in the tool), §3's three exceptions named with limits of their own; the stock limit
  (question 1); and the poorest loadout at least 1.2 times the best, so the hardening never flattens them.
- **`tests/bosscourse.test.js`**: the carrier's and dreadnought's speed rises and falls by a third over a leg; at least 200°
  round a still pilot a minute; side-on at least half of phase 1; never in a body or out of the arena. The three that hung
  stand still under a third of the time outside their tells.
- **`cost`'s `bossTime`** in the model learns the seals and the hardening, or it keeps saying 12 to 26 s.
- **Tests that pin today's numbers** change: the 40% and 12% (`carrier`, `dreadnought`, `leviathan`, `ringfort`, `maelstrom`,
  `ovarch`, `breach`, `matchups`), the carrier's ranges, and the scripted kills' time limits.
- **Performance**: a few numbers a boss a step and a logarithm a hit; the glow is a uniform on the hull's own material; nothing
  allocated a frame; the perf tests run in each PR.

## 6. PR plan *(Ruling)*

One at a time; they share `ai.js`, `world.js` and `boss.js`. This order rebuilds no boss twice:

1. **Staying power, all eight**: §3, the tool, the band, the bar's tags. Merged together with 2, or a carrier stripped of its
   guns only takes longer to die.
2. **The carrier, whole**: the course and boss offence PR 1 in one build, with its fight test.
3. **The dreadnought**: the course with its steadying; its fight bands re-measured.
4. **The leviathan**: boss offence PR 2 as written.
5. **The ovarch**: offence PR 3 (the body), then PR 4 (the attacks) with its swimming.
6. **The ringfort and damage past sector 6**: offence PR 5 as written.
7. **The prism and the Ironmaw move**: the haul, the glide.

All are full builds on Opus. "Honest targeting" and "capital and boss parts scaled up" (roadmap) come after 1, measured with
its tool. Each PR: a changelog fragment, checklist lines, a Built section here. A **minor** version bump.

## For the owner

*Decided: 30 to 60 s for a fully upgraded ship, by loadout.*

1. **How long may a stock ship take?** *Recommended: at most 90 s at sector 1 and 150 s by sector 8.* Your first carrier goes
   from about 19 s of steady fire to about 59, a dreadnought from 40 to 83; at sector 8 most are 70 to 136 s. The leviathan is
   the exception (189 s there today, 199 after). A half-upgraded ship with a rail lands at 31 to 53 s, but for the
   ringfort (61 to 96).
2. **The same 30 to 60 at every sector, or growing?** *Recommended: the same.* It comes out so by itself (a few seconds longer
   at sector 12 than at 1); the danger grows instead, by the offence spec.
3. **May the hull harden and seal, rather than gain hull?** *Recommended: yes.* The cost is that a huge burst stops deleting a
   boss: a full Lance takes about 15% of a carrier, not 70%.
4. **Should all five that float or hang be made to fly?** *Recommended: yes*, the carrier and dreadnought first.
5. **Should bosses pay more, now they take longer?** *Recommended: not yet*; play it first, since a boss sector already pays more than a boss-less one.
6. **Are the three exceptions fine** (the rail on a ringfort, the scatter gun on an Ironmaw, a Lance on a leviathan)?
   *Recommended: yes*: bringing the wrong gun should cost you.
