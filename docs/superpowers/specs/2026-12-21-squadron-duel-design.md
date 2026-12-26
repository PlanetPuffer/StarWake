# Squadron against squadron: a wing that helps, and an enemy who brings one too

Drafted 2026-12-21 from the owner's requests of that day; **approved by the owner on 2026-12-21** with
the recommended answers. Builds on
`2026-11-26-war-campaign-design.md` (§3: your squadron "help and never carry"), `2026-12-08-rival-flights-design.md`
(amended in §7), `2026-12-21-radio-voices-design.md`, `2026-12-21-hangar-command-design.md` and the draft
`2026-12-21-fleet-war-design.md`. Marks: *(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec;
*(Ruling)* a detail this spec settles. Numbers marked "measured" came from throwaway code in the real sim, since
reverted; the builder measures again.

## Intent
*(Owner, 2026-12-21)*
- "The sectors where I have my squadron or wingmen, they really feel overpowered in a way." "I really like those sectors
  with squadrons. Not sure how to balance it."
- "A squadron vs squadron sector would be good. Though say if we lose, don't we get downed all pilots, and same for the
  other side? How can we balance that?"

So squadron sectors stay as frequent as they are and nobody takes the squadron away: the wing leaves you half the work,
the enemy brings a squadron of its own, and a lost duel costs a pilot or two, never the roster.

## 1. What it is today (measured)
Scripted pilots in the real sim, three seeds a row, no boss, capped at 300 s, four regular mates unless said. The
**average** pilot has level 3 gear and is on target 8 to 16% of the time, the **good** one level 5 and 17 to 31%. They
are guesses at human hands, and their hull is refilled so every flight runs its length: read the comparisons, not the
seconds.

| | Sector 5 | Sector 8 | Sector 12 |
|---|---|---|---|
| Idle, two mates: clears in | 223, 146, 165 s | 280, 192, 260 | never, 252, 291 |
| Idle, four mates | 135, 127, 126 | 212, 165, 136 | 278, 173, 146 |
| Average, alone | never, 262, never | never | never |
| Average, four mates (your kills / the wing's) | 155, 98, 95 (30 / 70%) | 143, 122, 124 (26 / 72%) | 167, 116, 117 (29 / 71%) |
| Good, alone | never, 177, never | never, 177, 176 | never |
| Good, four mates | 121, 91, 81 (39 / 61%) | 141, 106, 93 (43 / 56%) | 157, 101, 105 (43 / 57%) |

- **You are right: the wing carries.** It clears the sector with you asleep, and does 70% of an average pilot's killing.
- **It takes none of the danger.** 80 to 91% of the enemies hunt *you*; about 3 mates fell in 70 flights.
- **What does it**: numbers (four are half as quick again as two) and tier (a veteran fires 1.4 to 2 times a rookie), so
  ranks 9 (the fourth place) and 10 (all veterans) are the ones that show. A mate's secondaries and modules are a third
  of the wing's fire. **What you buy for them does nothing here**: hardly anyone shoots at them.
- **Why every band passes**: the harness's pilot lands every shot (80 to 260 damage a second; the scripted hands land 6
  to 17), so the wing looks like 7 to 23% of the work, and no band asks what the wing does alone. Both are fixed in §8.
- **Tried and dropped**: pinning half the enemies to your mates changed nobody's share of the kills.

## 2. A wing that helps *(Proposal)*
In squadron sectors only, for mates and unnamed wingmen alike; an escort's, a defend's, an intercept's and a beacon's
wings fly as today. They keep their aim, hull, damage and habits; what changes is **who they wait for**.

1. **They follow your lead.** They hunt freely until 6 s after you last shot at something (an enemy within 900 and 10°
   of your nose: firing at nothing does not count). Then they close up on your wing and shoot only what is shooting at
   you or them. In the bay counts as fighting, so a landing costs nothing.
2. **They fly in pairs.** With three or four, at most half hunt at once; the others cover you, taking whatever is on
   your tail first. After a kill the hunter comes back to your wing for about 4 s and the other goes. A wing of two both
   hunt.
3. **They take turns with their secondaries**: one shared gap, 3 s to start for the Compact and 1.5 s for the Hegemony.
   Today each waits only on its own 1.5 s, where the enemy's elites already share theirs. Flares against a missile stay
   free.
4. **Named mates dodge**, as approved for a build of its own; it moved no number, and here the bands are measured once.
5. **The waves shrink a little**, here only: a base of about 0.035 in place of `SQUADRON_BASE` 0.08, which the objective
   sectors keep (`waveScale` sizes both today).

**What you would notice**: a mate on each shoulder, the one behind shooting the raider on your tail, `KITE · GOING IN`
as they swap. Stop, and they gather round you and the fight waits.

| Sector 8, four mates (measured) | Kills, you / the wing | Clears in | Today |
|---|---|---|---|
| Idle | - | **never past the first wave** (sectors 5 and 12 too) | 136 to 212 s |
| Average, regulars, Compact | 47 / 51% | 207, 197, 161 s | 26 / 72%, 143, 122, 124 s |
| Average, regulars, Hegemony | 66 / 32% | 265, 281, 229 s | 49 / 49% |
| Average, veterans | 50 / 49% | 182, 249, 224 s | 31 / 69% |
| Good, regulars, Compact | 63 / 36% | 171, 157, 124 s | 43 / 56%, 141, 106, 93 s |
| Good, regulars, Hegemony | 78 / 21% | 159, 171, 167 s | not measured |

- **The targets** *(for the harness, §8)*: an idle pilot never clears; the wing's share of kills is 30 to 55% for an
  average pilot and at least 25% for a good one. The Hegemony's 21% was with the 3 s gap; its 1.5 s is there to mend it
  and is not measured yet.
- **The price is time**: a sector lasts about half as long again as today's, still far quicker than alone.

## 3. How their squadron fights *(Proposal)*
One mind for a side, `src/sim/squad.js`, pure (a view in, orders out), used by a duel and by any flight of two or more.
- **They arrive together**, in formation, one hail from the leader: the pilot sworn to you, else the nemesis, else one
  with a score, else the best. Player ships, callsigns and colours as rival flights has it. Your leader is your best
  mate.
- **They pick on one of yours**: two at a time go for the mate who is worst hurt, for 12 s, then choose again; the
  others fly by their habit. Never more than two on you, a nemesis or a sworn rival included. The mate picked is marked
  `ON KITE`, the call for help of radio voices §4.4: **hitting their attacker is how you save them, and it is what your
  wing needs you for.**
- **They cover their own**: when one pulls out hurt, the nearest turns on whoever is chasing.
- **A fair fight between pilots** *(Ruling)*: a rival's fire on your mates is halved (`RIVAL_ON_MATE` 0.5). Today it
  grows with the sector as an enemy's does, and your mates' does not keep up: veterans against veterans at sector 12,
  all four of yours were out in 17 to 64 s, eight fights of eight, whoever flew. Their fire on you does not change.

## 4. The squadron duel *(a sector of its own: Owner; the design a Proposal)*
- **On the route**: one squadron card in two, from sector 4, unless one of the last two sectors flown was a duel or no
  named mate is fit; both sides' marks and `SQUADRON DUEL`. Drawn on its own stream before the card's capital, boss and
  twist, and a duel has none of the three. The 30% of squadron sectors stays; a run meets about one boss in twenty
  fewer. With the spacing it is a third of the squadron sectors flown: **a duel every two or three runs** for an average
  pilot (0.38 a run), most runs for a strong one (0.82).
- **How it goes**: one half-size wave, then 20 s to form up once it is down, then six hundred away, facing you, their
  squadron. No more waves: when one side breaks, it is over. Two to four and a half minutes, after the half wave. *(Was two to four.)*
- **How many**: rookies and regulars meet **one more than your wing has places**, at most five; veterans as many as they
  are. They fly at your named mates' average tier, rounded down, whoever they are (as your rank already lifts yours,
  `flownTier`); from sector 10 the leader one tier up.

### 4.1 It ends when a side breaks, not when it is dead
*(Changed 2026-12-22 after the owner: "a squadron duel gets finished way too quick … it's so easy to reach the point of
them breaking away". The first rules broke a side at half, a hurt pilot costing as much as two thirds of one shot down.)*

- **Nerve**, one number a side, starts at its count of ships (you are not in yours). A pilot shot down costs 1, the
  leader too; one who leaves hurt costs 0.75 (shot down on the way, the rest); downing one of theirs gives nothing back.
  **A side breaks with nobody left to fight, a side of five also once four of them are shot down** (nerve 1; one who ran
  costs less, so with one run and three shot down its last ship fights on). No one loss breaks it.
- **A hurt pilot falls back first**: under a quarter of their hull a pilot turns away, holding fire, to behind those of
  theirs still fighting, for 6 s, getting their shield back, then comes in again. They leave for good only once their
  hull is down to three quarters of what it was when they fell back. A stubborn pilot and a sworn rival do neither.
- **At most two of a side are out afterwards** *(Ruling)*: the first two shot down settle as today. Any after them in
  the same rush counts as pulled out, with no roll for their life.
- **A rival holds by their tier** in a duel: hull and shield 2.2 times their usual (rookie), 2.55 (regular) or 2.4
  (veteran), `DUEL.tough`. Your mates hold as they do anywhere.
- **Their fire on your side does 0.72 of its usual harm** (`DUEL.fire`), on you and on your mates: a duel is longer, so
  the same fire killed more.
- **After 4 and a half minutes** the side with the smaller share of its nerve left breaks. Level, or within a tenth, it
  is **drawn**: they leave, the gate opens, no clear bonus and the front stays put, so hiding wins nothing.
- **On screen**: the goal line `BREAK THEIR SQUADRON · 3 LEFT`, each side's nerve as a short bar that jumps, the point a
  side of five breaks marked on it; the news `KITE FALLS BACK` or `KITE PULLS OUT`, and on the bar a pilot fallen back
  is in italics over a dotted line.

Measured, four seeds each, §2's wing and §3's focus:

| | Won | Lasts | Theirs shot down / pulled out | Yours |
|---|---|---|---|---|
| Good, 4 regulars v 5, sector 8, damage to mates not halved | 4 of 4 | 13 to 32 s | 1 / 4 | 0 / 0 or 1 |
| Average, the same, halved from here on | 4 of 4 | 36 to 112 s | 1 or 2 / 3 or 4 | 0 / 0 |
| Weak, the same | 0 of 4, three undecided | over 185 s | 0 / 0 or 1 | 0 / 1 to 4 |
| Average, 2 regulars v 3, sector 5 | 4 of 4 | 69 to 111 s | 0 or 1 / 2 or 3 | 0 / 0 |
| Good, 4 veterans v 4, sector 12 | 4 of 4 | 61 to 80 s | 0 or 1 / 3 or 4 | 0 / 0 or 1 |
| Average, the same | 1 of 4 | 74 to 182 s | 0 to 2 / 0 to 2 | 0 / 1 to 4 |

**So a duel costs a side nobody, one or two**, and it can be won or lost. **The aim** is your fleet battle rates: a good
pilot 70%, an average one 50 to 55%, a weak one 30%. As measured it is too kind to the good and too hard on the weak;
four seeds a row say no more than that. The dials, in order: `RIVAL_ON_MATE`, a rival's toughness in a duel, the extra
ship. Not in the prototype: breaking off, the draw, the stubborn, the opening wave, the cap of two.

### 4.2 What it means
| | Win | They break you | You break off |
|---|---|---|---|
| The front, in place of what the sector's space moves | +6 | −6 | −3 |
| Pay | what a squadron sector there pays | your kills, no clear bonus | your kills |
| Counts as cleared (mastery, standing) | yes | no | no |
| Pilots shot down, theirs and yours | a survivor misses the next run | the same | the same: leaving undoes nothing |
| Experience | +1 for each of yours | +1 for each of theirs, one swears an oath | none |
| Then | the gate, in place of the hole | they jump: they have what they came for | through the hole |

- **No run ends unless you die.** Then it is today's death, and the front takes the −6.
- **Breaking off** *(new: today a warp hole opens only on a lost battle)*: when they arrive, one opens 1,500 astern of
  you, or the nearest clear spot (`findGateSpot`), marked `BREAK OFF`. Fly through and your squadron comes with you.
- **The war counts the duel once** *(Ruling, as fleet war §7)*: a rival shot down in one moves no line, whoever shot
  them. Anyone shot down in a duel who lives, yours or theirs, **misses the next run** (`DUEL_RECOVERY`). This replaced
  1 to 3 runs out, the ordinary recovery, which both sides' duel casualties had before: a longer duel puts more of both
  rosters down, and at 1 to 3 a strong pilot's rivals fell under §5's floor of 5.5 of 8 fit. Your history with them
  keeps it: oaths and the nemesis read it.
- **Life and death are as today** (a burned ship's pilot lives 60% of the time or better, one that broke up 25%), with
  rival flights PR 3's 0.2 more for rivals once it lands.
- **Reserves**: with too few fit named pilots, a side fills its places with unnamed ones at the same tier, their ships
  and kits drawn from the duel's seed, `RESERVE` on their plates. They count for the duel, never for the roster. Nobody
  hurt is sent up.

## 5. The rosters, over a war (measured)
The war's own model (`tests/warpace.test.js`, copied), 60 campaigns of 40 runs, three mates picked, the duels won 30, 55
and 70% of the time. "Wiped out" is a duel fought to the last ship: the losers all shot down, by you, and worth a fleet
battle.

| | Named pilots fit after 10 runs, yours / theirs | After 30 | Runs with under half a roster, yours / theirs | Deaths a run | First war lasts |
|---|---|---|---|---|---|
| **Average**: today | 7.6 / 7.3 | 7.7 / 7.0 | 0 / 0% | 0.20 / 0.11 | 8.3 runs |
| flights of 2 to 5 (approved) | 7.3 / 6.9 | 7.4 / 6.1 | 0 / 2% | 0.19 / 0.10 | 7.8 |
| **and duels, as here** | **7.0 / 6.7** | **7.3 / 6.5** | **0 / 4%** | **0.22 / 0.13** | **8.5** |
| and duels, wiped out | 6.5 / 5.0 | 7.2 / 6.0 | 1 / 17% | 0.33 / 0.22 | 6.5 |
| **Strong**: today | 7.5 / 6.6 | 7.5 / 6.4 | 0 / 1% | 0.20 / 0.34 | 4.0 runs |
| flights of 2 to 5 | 7.7 / 6.5 | 7.7 / 5.8 | 0 / 10% | 0.19 / 0.36 | 3.5 |
| **and duels, as here** | **7.5 / 5.9** | **7.4 / 5.8** | **0 / 17%** | **0.28 / 0.40** | **3.8** |
| and duels, wiped out | 6.9 / 5.1 | 7.3 / 6.0 | 1 / 28% | 0.40 / 0.54 | 3.2 |

- **Your worry is right for the enemy, less so for you**: fought to the death, the rival is short of pilots in a quarter
  of a strong player's runs, while your own recover in one to three runs either way.
- **Most of their shortage comes from flights of 2 to 5**, already approved: each one you shoot down is out 5 to 7 runs.
  The duel adds little. Reserves fill in for 5% of an average pilot's duels, 24% of a strong one's.
- **A weak pilot's** barely move: 7.3 fit to their 7.9, before and after.
- **Limits the harness holds** *(Ruling)*, over 60 campaigns: each side has at least 5.5 of 8 fit on average after 10
  and 30 runs; under four fit in at most 1% of runs for yours and 20% for theirs; deaths a run at most 0.3 and 0.45; and
  never more than two of a side out for one duel.

## 6. Keeping up when it is hard *(Proposal)*
- **Answer a call**: hit a mate's attacker and for 12 s that mate pulls out only at an eighth of their hull. **Trust**
  works as approved: a mate at 2 or more drops their fight to cover you once.
- **There is no bay in a duel**, so nothing is sold there. In other squadron sectors hangar command's orders stand, and
  a ship you buy past your places hunts in its turn by §2's rules.

## 7. What this changes in approved specs *(Ruling)*
- **Rival flights PR 2** builds §3's `squad.js` (arrival, leader, focus, cover, pulling out, nerve) and `RIVAL_ON_MATE`
  with its flights of 2 to 5, which break off by the same nerve. Its size table, chance and *K* stand; a rival shot down
  in a flight still moves the line 6 and is out 5 to 7 runs. No flight is drawn in a duel, and as duels already bring
  named rivals more often where you bring a squadron, its chance is not raised.
- **Rival flights PR 3** keeps its 0.2 survival and its Encounters tab, which gains the duel.
- **"Dodging for your squadron's mates"**, a build of its own on the queue, joins PR 1 here.
- **Radio voices**: its "duel" is one pilot's challenge to you; neither it nor quarter is offered here, since pulling
  out does that job. In a duel every focused mate is marked, not one call at a time (still one voice), and trust moves
  only as there: under half hull, once a sector. A sworn rival does leave when their side breaks.
- **Hangar command**: your capital stands in no duel, so about a third fewer squadron sectors have your bay: some 1.1
  bays a run in place of its 1.5 (estimated). Question 3.
- **Fleet war §7**: the same picks, leader and focus from `squad.js`; its pilots go home to a bay in place of pulling
  out. Lead and pairs (§2) are off in a fleet battle, where a mate has a job.

## 8. The bands
**None is loosened.** The harness gets a term of its own for a squadron sector's wing, measured in the sim as
`WING_FIRE` was; the objective sectors keep today's. Measured with half the wing's fire, about what §2 leaves:

| Band | Today | Waves unchanged | Base 0.035 | Limit |
|---|---|---|---|---|
| Kill time to sector 12, Compact | 1.999 | **2.052, breaks** | 1.996 | 2.0 |
| Attrition to sector 12, Hegemony | 1.497 | **1.553, breaks** | 1.488 | 1.5 |
| Geared pilot at sector 12, Compact | 0.896* | 0.921 | 0.893* | at least 0.9 |
| Stock pilot at sector 8, Compact | 3.007 | 3.226 | 3.099 | at least 3 |
| The step from sector to sector | 1.075 | 1.075 | 1.079 | 1.08 |

\* My copy reads this one 0.008 under the suite, which has 0.904 today. **It is the one to watch**: at a base of 0.04 it
has room (0.901) but the Hegemony's attrition is 1.502. The gap between the two is narrow; if no base holds both, the
builder moves the room a squadron sector's mates bring, and if that fails stops and reports.

- **New terms, beside the old** *(Ruling)*: the wing alone (four veterans, sectors 5, 8 and 12, both sides; a pilot who
  does nothing, and one who fires at nothing) does not clear in 300 s; §2's kill shares, over 12 seeds, with §1's two
  pilots kept in `tests/handskit.js`.
- **The duel** has win rates, not attrition: §4.1's, 24 duels a pilot, each ±10. The step bands skip it as they skip a
  flight and a battle; the sector after it is compared with the sector before.
- **The war's pace**: with no squadron, as its test plays, an ordinary war takes 9.8 runs (9.6 today; 6 to 10 allowed)
  and weak play loses 32 first wars of 60 (33 today; over half needed). **Both are close.** `RECKONING` is the term to
  move. The bought roster's floor (at least 4 runs) was not measured, and is the first thing PR 3 checks.

## 9. Performance, words and tests
- **Cost** (measured, a busy Mac, so ratios): of the busiest boss fight's step, five rivals and four mates are 0.35, a
  full wave of a squadron sector 0.49, both at once 0.57. Limit 0.8, in `tests/perf.test.js`. No new meshes.
- **Words**, inside the approved limits. Centre: `SQUADRON DUEL` / "Break them before they break you"; `THEY BREAK OFF`;
  `WE BREAK OFF` / "The way out is open". News: `KITE PULLS OUT`. Voices: the leader's hail and one line a side as one
  breaks, written in PR 3 to the radio spec's rules.
- **Tests**: `squad.js` pure (focus, cover, nerve at every size, the leader lost, 3 minutes, two of a side at most);
  §2's lead, pairs and turns; the bank (the line moved once, recovery, reserves never on a roster; a duel won, lost,
  left, died in); an old save opens; a sector with no mates and no rival plays as today, seed for seed; §5's limits and
  §8's terms. `npm run shot` gains `duel`.

### Built: a cheaper step (branch `step-cost`)

Behaviour is unchanged (`tests/tools/simtrace.mjs`: every ship, shot and event the same as `main`, step for step).
`push` (avoidance) works in plain numbers until there is a push, and `shelterOf` gathers who it may shelter once and
measures each pair once. The gain is small: the wave and wing 0.096 to 0.090 and 0.101 to 0.094 ms a step in two
sittings, the prism's fight 0.211 to 0.196; a flight of five and four wingmen over the wave (with #286) no different
beyond the noise (0.125 and 0.124, to 0.128 and 0.120).

- **The wave grew dearer at PR #279**: 0.079 to 0.098 ms a step with the same prism, 9.2 to 10.5 ships flying on
  average, as a wing that does less leaves more of the wave alive.
- **The perf tests time a warmed game.** `benchInTurn` runs a spare of each fight 900 steps before it times anything.
  Timed cold, a rival flight read about 1.0 of the prism's fight; warmed, about 0.65, inside §9's 0.8.
- `tests/squadronperf.test.js` holds the wave with four wingmen by itself to 0.65 of the prism's step (it reads 0.45
  to 0.58).

## 10. PR plan *(Ruling)*
| | Build | Size, model | Order |
|---|---|---|---|
| 1 | **A wing that helps** (§2, §8's wing terms, mates dodging) | full, Opus | first: it answers the complaint alone |
| 2 | **Rival flights PR 2**, with `squad.js`, nerve, pulling out and `RIVAL_ON_MATE` (§3, §7) | full, Opus | after 1 |
| 3 | **The squadron duel** (§4, §5, §6's nerve rules, §9) | full, Opus | after 2 and the message build; before fleet war PR 3 |

Each edits `world.js` and the curve harness: one at a time, and none beside hangar command or radio voices PR 5. **Oaths
and the nemesis (radio voices PR 4), calls and trust (PR 5)** and rivals' 0.2 survival are not needed first: without
them the leader is the best pilot and the focused mate is only marked; whichever lands second joins the two. Each has a
changelog fragment and a **minor** version bump.

## For the owner *(answered 2026-12-21: the recommendation in each)*
1. **Your wing waits for you**: at most half of them hunt at once, and they hold when you stop shooting. A squadron
   sector takes about half as long again as today. *Recommended: yes.* The other way, weaker mates, makes named pilots
   feel poor.
2. **How often duels come**: one squadron card in two from sector 4, never twice in three sectors, which makes a third
   of the squadron sectors you fly. *Recommended: yes.*
3. **A duel has no capital of yours in it**, so you land about 1.1 times a run, not the 1.5 you approved in hangar
   command. *Recommended: accept it*; with your capital's guns beside you it is not squadron against squadron.
4. **How often you should win one**: 70, 50 to 55 and 30%, as you set for fleet battles. *Recommended: yes.*
5. **A duel lost costs 6 on the front, one or two pilots for one to three runs, and no pay for the clear; leaving costs
   3.** *Recommended: yes.*
6. **Rivals you shoot down in a duel do not each push the front.** *Recommended: yes*, as in fleet battles. Fought
   to the last ship and counted apiece, a strong player's war lasts 3.2 runs in place of 3.8.

## Built: a wing that helps (PR #279, branch `squad-wing`)

§2, §7's dodging and §8's wing terms. The rules are pure, in the new `src/sim/pairs.js` (the lead, the turns, the shared
gap); `wing.js` reads them (`dutyOf`: hunt, cover or hold), and `world.js` tells them of a shot and a kill. Rival flights
and the duel are not started.

**Beside a pilot who fights** (`tests/tools/wingshare.mjs`: four mates, sectors 5, 8 and 12, 12 seeds each, every seed its
own roster; the time counts a sector not cleared in 300 s as 300):

| Pilot, mates | The wing's kills, before → after | Seconds, before → after |
|---|---|---|
| Average, Compact regulars | 61 → 48% | 172 → 248 |
| Average, Compact veterans | 70 → 51% | 138 → 215 |
| Average, Hegemony regulars | 59 → 44% | 196 → 233 |
| Average, Hegemony veterans | 65 → 51% | 142 → 194 |
| Good, Compact regulars | 51 → 35% | 151 → 204 |
| Good, Compact veterans | 59 → 40% | 135 → 188 |
| Good, Hegemony regulars | 46 → 33% | 168 → 208 |
| Good, Hegemony veterans | 54 → 36% | 132 → 164 |

- An average pilot has not cleared at 300 s in 21 of 144 flights (2 before), a good one in 5 (none before).
- **Alone it never clears**: four veterans, sectors 5, 8 and 12, both sides, idle or firing at nothing.
  `tests/winghelps.test.js` holds that and the shares, for regulars, over the twelve rosters together.
- **Who your mates are matters**: §1 flew campaign 8's first four, a strong four. Beside those the wing still does 56, 60
  and 62% of an average Compact pilot's killing (sectors 5, 8, 12), and Hegemony veterans 57, 61 and 62%: over the
  55 that rosters in general hold to. `tests/winghelps.test.js` flies twelve rosters, so it does not hold this one.
- **The hands were set again**: §1's own code was not kept, so `tests/handskit.js`'s two pilots were fitted on the wing as
  it was to §1's shares beside campaign 8's four (30, 26 and 29% of the kills theirs; 39, 43 and 43%).

**The bands** (`tests/tools/squadmix.mjs`, every reachable mix, both sides, with and without your capital, and
`tests/curve.test.js`; none loosened):

| Band | Before | After | Limit |
|---|---|---|---|
| Kill time to sector 12, Compact | 1.9994 | 1.9955 | 2.0 |
| Attrition to sector 12, Hegemony | 1.4975 | 1.4978 | 1.5 |
| Geared pilot at sector 12, Compact | 0.9004 | 0.9015 | at least 0.9 |
| Stock pilot at sector 8, Compact | 3.017 | 3.151 | at least 3 |
| The step from sector to sector | 1.075 | 1.0795 | 1.08 |
| The step from an unnamed squadron's defence into a defend, Hegemony | 1.261 (three; two and four 1.227) | 1.220 | 1.23 |
| The step from one into a border, Compact | 1.104 (three; two and four 1.067) | 1.071 | 1.08 |

- **No one base holds them**, 0.035 included. An unnamed wing needs about 0.06: at 0.03 the geared Compact pilot is at 0.89, and the steps
  from a squadron's defence into a defend (1.265) and into a border (1.10) break. Mates in four places need less than
  0.04, or a Compact pilot's kill time breaks. The mates' room cannot mend that: no room moves kill time.
- **What holds** *(Ruling; two settings beyond §8's)*: **0.0375** for a wing of three or four (0.035 to 0.0385 holds; at
  0.035 the geared pilot is at 0.9002, and breaks with the wing's fire 5% higher),
  **0.07 for a pair** (`PAIR_BASE`: a pair hunts whole and keeps most of its fire), and **an unnamed wing of three or four
  brings one more enemy at once** (`WING_ROOM`), as one mate already does; with the Bastion there, three do and four do
  not (one more puts attrition at 1.504). The objective sectors keep 0.08 as
  `OBJECTIVE_BASE`.
- **The term** is `PAIRS_FIRE` (`tests/curvekit.js`): what a wing that waits lands of what it landed, by how many fly and
  each mate's tier, 0.43 to 0.87.
- **The bands hold by less than the term is known to.** `PAIRS_FIRE` is measured to a few hundredths. With it 5% higher
  every mix still holds, and 2% lower; 5% lower takes a Compact pilot's kill time to 2.0004 and a Hegemony one's
  attrition to 1.5005. The margins before this were as thin, on terms measured the same way.
- `squadmix.mjs` flew no unnamed wing, and now does. An unnamed wing of three was held by nothing, and broke three
  bands: the two steps above, and a geared Compact pilot with the Aegis bubble at 0.886 (0.925 now). It is held now, and
  so is the step into a defend from a sector with your capital.
- `HOME_WING` (a wing your capital launches) is multiplied by the new term and was not measured again.
- With `boss-staying` (#269) merged in, every figure is the same: it changes how long a boss lasts, and these bands read the
  waves.

**Rulings**
- They wait for your **first** shot, from the sector's start. A shot is anything you fire: guns, a secondary, an ability
  that attacks, a ram. The 10° are to an enemy's body, not its middle.
- A hunter's turn stays theirs after a kill until they have been back beside you 4 s; then the one who has waited longest
  goes, so for those seconds one fewer hunts. A hunter with no one in reach for 3 s gives their turn to another who
  has. Three hunt one at a time.
- One **covering** takes, within 300 of you, whoever shoots at you or is on your tail, then whoever shoots at them; one
  **holding**, whoever shoots at you or any of them. An enemy latched on counts as shooting. A mate with the guardian habit
  covers you by it.
- They keep closer: they boost to their place from 120 off, not 350.
- Unnamed wingmen follow the same rules; beacon and called wingmen do not. So "plays as today, seed for seed" is any sector
  but a squadron's (checked beside main: solo, escort, defend and intercept, both sides, two sectors each).
- An EMP that answers a missile waits on the shared gap; only flares are free.
- A mate dodges the enemy hunting them with its nose on them, or a hit, and only in squadron sectors. One a Bloom rider
  has turned against you dodges you there.

## Built: how their squadron fights (rival flights PR 2)

§3, §4.1's nerve and §7's build 2 are built as flights: see "Built: PR 2" in `2026-12-08-rival-flights-design.md`. The
duel itself (§4) is not.

## Built: the squadron duel (PR 3, branch `squadron-duel`)

`src/sim/duel.js` (numbers and pure rules) and `src/sim/duelfight.js` (flown), on PR 2's `squad.js` (its nerve and
pulling out split into `stepNerve`, which your side uses) and `rivalsquad.js`. A card's mix carries `duel`.

**Dial moved** (§4.1's second): a rival's hull and shield in a duel are **2.2 times** theirs elsewhere. `RIVAL_ON_MATE`
and the one extra ship are as they were. The difficulty bands, the war's pace (no squadron) and the flights read the same.

Win rates, 768 duels a pilot over two seed sets (`node tests/tools/duelfight.mjs --n 48`, and `--from 101`):

| Roster | Good (70%) | Average (50-55%) | Weak (30%) |
|---|---|---|---|
| Rookies 3 v 4, sector 5 | 94 | 48 | 19 |
| Regulars 2 v 3, sector 5 | 83 | 46 | 29 |
| Regulars 4 v 5, sector 8 | 69 | 43 | 25 |
| Veterans 4 v 4, sector 12 | 55 | 45 | 28 |
| **All** | **75** | **45** | **25** |

Over the four rosters each is within ten; **one roster alone is not** (a good pilot wins rookie duels nearly always and
veteran duels about half the time). No dial the spec names narrows that. Pilots put out a duel: yours about 0.1, theirs
0.2 (weak) to 0.9 (good). Theirs pull out far more than they are shot down (2 to 4 a duel). A duel lasts from 2 s (their
leader shot down as they arrive) to the 3 minutes, the middle one 30 to 170 s by roster; a weak or average pilot's draws
up to a third of rookie duels. Scripted hands die in up to half of veteran duels, mostly from the sector itself.

**§5**, with duels at these rates (`tests/warpace.test.js`): both sides at least 6.4 of 8 fit after 10 and 30 runs;
under four fit in 0% of yours and at most 6.5% of theirs; deaths a run at most 0.34. Duels met: 0.39 a run at ordinary
play (sectors 4 to 10), 0.66 strong, 0.03 weak. Your 17 of 30 weak wars lost and 8.99 runs ordinary are unchanged with no
squadron picked; with three mates picked a weak pilot loses almost none, duels or not, which predates this.

**Where it departs from the design:**
- A planet card is never a duel (nor is an objective's), so a run meets one a little less often than §4 says.
- No capital, boss, twist, distress call or rival flight in a duel's sector. Its half wave has no rogue raid or Reaver.
- Only the two navies' pilots are offered one: the Bloom has no squadron to duel with.
- The nerve counts those flying as their squadron arrives; a mate lost in the half wave is not in it, and with every
  mate lost there the duel is lost as they arrive.
- The break-off hole opens within 80 degrees of dead astern, 525 to 1500 off; with your back to the arena's edge it
  opens once there is room behind you. It closes as the duel is won or drawn.
- In a duel no pilot breaks off and comes back by their own nerve: §4.1's quarter hull is the only pulling out.
- A beacon wing may be called and counts for none of your nerve; a rival that shoots one down still gets its half back.
- A third pilot of a side shot down reads `GOT OUT` and is on no book.


## Built: a duel that lasts (branch `duel-length`)

§4.1 as changed above. A side carries its rules (`squad.js`): a flight keeps `SQUAD`, unchanged to the last bit
(`simtrace.mjs`, 77 of 77 the same); a duel's sides take `DUEL_NERVE` (`duel.js`).

**Measured** on main and on this build, 96 duels a row (`duelfight.mjs`'s hands); main on seeds 1 to 24 and 101 to
124, this build on 501 to 548. Seconds since they arrive as least / middle / most.

| Pilot | Roster | Won | Seconds | Theirs down / ran | You died | To the limit |
|---|---|---|---|---|---|---|
| Good | Rookies 3 v 4, s5 | 93 → 95% | 2/39/180 → 32/157/270 | 1.0/0.2 → 2.8/0.6 | 0 → 0% | 5 → 24% |
| Good | Regulars 2 v 3, s5 | 86 → 80% | 2/47/180 → 31/149/270 | 0.8/0.2 → 1.8/0.4 | 1 → 1% | 7 → 30% |
| Good | Regulars 4 v 5, s8 | 66 → 72% | 11/73/180 → 51/186/270 | 1.0/0.3 → 2.4/0.5 | 6 → 5% | 16 → 41% |
| Good | Veterans 4 v 4, s12 | 57 → 58% | 2/28/180 → 9/78/270 | 0.7/0.2 → 1.7/0.3 | 23 → 29% | 10 → 25% |
| Average | Rookies | 47 → 60% | 4/144/180 → 0/270/270 | 0.4/0.3 → 1.2/0.5 | 5 → 5% | 40 → 67% |
| Average | Regulars 2 v 3 | 47 → 49% | 4/91/180 → 10/270/270 | 0.3/0.2 → 0.9/0.2 | 5 → 5% | 35 → 58% |
| Average | Regulars 4 v 5 | 40 → 48% | 0/135/180 → 31/270/270 | 0.4/0.2 → 1.3/0.6 | 17 → 10% | 36 → 65% |
| Average | Veterans | 47 → 41% | 4/37/180 → 0/115/270 | 0.5/0.2 → 1.2/0.3 | 38 → 40% | 8 → 19% |
| Weak | Rookies | 19 → 28% | 0/165/180 → 0/270/270 | 0.1/0.1 → 0.2/0.4 | 10 → 8% | 47 → 81% |
| Weak | Regulars 2 v 3 | 32 → 28% | 0/168/180 → 0/270/270 | 0.1/0.2 → 0.3/0.2 | 11 → 6% | 44 → 75% |
| Weak | Regulars 4 v 5 | 30 → 29% | 0/141/180 → 15/270/270 | 0.2/0.4 → 0.4/0.4 | 22 → 24% | 34 → 71% |
| Weak | Veterans | 32 → 28% | 0/46/180 → 4/118/270 | 0.3/0.2 → 0.8/0.3 | 48 → 51% | 8 → 22% |

Over the four rosters: good 76 → 76%, average 45 → 50%, weak 28 → 28% (on the seeds of `tests/duelrates.test.js`: 78,
54 and 34%).

**Where it falls short of what was asked:**
- **A good pilot's rookie duel is won 95%** of the time, over the 80 that "within ten of 70" allows (93% on main), and so
  the good pilot's mean is 76, one over the 75 asked. Rookie toughness from 2.0 to 2.4 did not move it without sinking
  the weak pilot's below 20%.
- A good pilot's veteran duel is **78 s** in the middle, not 2 minutes, with 29% ending in your death; their regulars 4
  v 5 is 186 s, just over 3 minutes.
- A good pilot's duel ends under 60 s with you alive about 1 time in 9 (20% with veterans), not 1 in 20.
- **Average and weak reach the limit far more often**: 58 to 81% of rookie and regular duels, against 34 to 47% on main.
  Fewer of your side fall, so fewer duels end by nerve before the time does.

**The two closest alternatives** (rival hull and shield as rookie / regular / veteran, and their fire; fresh seeds;
good / average / weak mean wins):
- 2.0 / 2.5 / 2.5, fire 0.70, before mines took the dial: 76 / 50 / 31%. Rookie duels still 98% won, veterans 55%.
- 1.6 / 1.8 / 2.5, fire 0.70 (seeds 201 to 224, before mines took the dial): 80 / 51 / 32%. Average duels reach the
  limit a little less often (56 to 62% with rookies and regulars, 8% with veterans), but a good pilot's veteran duel
  falls to 59 s and rookie duels are won 100%.

**Rulings**
- **One toughness, by tier**, read where a rival is made (`world.js`). The earlier second multiplier on both sides
  (`DUEL.holds`) is gone.
- **The cause of the deaths was their fire.** Of the damage you take in a duel, rivals' fire was about 290 to 520 a
  duel, the world about 20 and the half wave under 30, and nobody died before the rivals arrived. So one duel-only dial
  on it (`DUEL.fire`), on your side; an ordinary flight is unchanged.
- **A mate falling back says no line of leaving** (the fact `fallsBack`): the `break` lines that say they are going are
  not offered to them. Their `back` lines answer as before. No new lines; no rival line for falling back.
- The shield comes back over the 6 s a pilot is back, under fire too: a rival falling back died within a second without
  it.
- A mate you answer for falls back only under an eighth of their hull.
- §5 (`warkit.js`): both sides at least 5.5 of 8 fit after 10 and 30 runs, under four fit in 0% of yours and at most
  10.9% of theirs, deaths a run at most 0.17 and 0.26. **The closest is a strong pilot's rivals, 5.52 fit after 30
  against a floor of 5.5.** A rival's dropped mine carries its owner in a duel, so the dial holds for it. The war's pace is unchanged.

## Built: tougher rookies (branch `tough-rookies`)

The owner, 25 December: "Yes for tougher rookies in squadron duels". A good pilot won 96% of them.

**The cause: a good hand's sights, not hull or fire.** In a rookie duel a good hand does 23 points of damage a second, an
average one 10, and your three mates 5 between them. It comes in bursts: a good hand's guns take a rookie's
whole hull and shield in about two seconds of steady aim. A pilot starts to dodge after half a second in your sights,
and on an attack run about a quarter of a second later again, so many rookies were shot down before they had turned. An
average hand's aim wanders off by itself in that time, so the dodge hardly touched them: with no dodging after their first loss a good hand's
duel took half as long (147 to about 70 s), an average one's about as long as before. So when a rookie breaks parts the
hands, where hull and fire do not.

**What rookies do now**, in a duel only (how regulars, veterans, and rookies anywhere else fly is unchanged):
- **They are jumpy** (`DODGE_GREEN`, `wing.js`): settle your nose on one (within 2.5 degrees of the lead, not 4) and they
  break in about 0.15 s, not 0.5, dropping an attack run with it.
- **They run on too long**: twice as long as another pilot, holding a line across yours with their guns silent (a jinker
  weaves instead, still shooting; a hunter corkscrews). *That is the opening*: follow the break and take them as it ends,
  before they may break again, or point at whoever is on your mate to make them break off a while (a hit takes them off that mate, as ever).
- **They only see your nose.** A hit does not make them break, so shots from your squadron, or yours from off their
  lead, land on a rookie who flies on.
- **One at a time dares come for you** (`DUEL_NERVE_GREEN`, `duel.js`), not two; the others go for your mates.

Measured, 288 duels a figure (rookies after: 576, half on fresh seeds, which read 80, 43 and 21%):

| Pilot, against rookies | Won | Middle duel | To the limit | You died | Theirs shot down |
|---|---|---|---|---|---|
| Good | 96 → **80%** | 152 → 260 s | 24 → 49% | 0 → 2% | 2.8 → 2.1 |
| Average | 52 → 43% | 270 → 270 s | 76 → 76% | 3 → 6% | 0.9 → 0.7 |
| Weak | 22 → 21% | 270 → 270 s | 85 → 86% | 7 → 7% | 0.2 → 0.2 |

Regulars and veterans read the same (one good hand's veteran duel in 288 went the other way). Over the four rosters: good 77 → 73%, average 46 → 44%, weak 27 →
27%. `tests/duelratesgood.test.js` now also holds a good hand to at most 90% against rookies (81% on its seeds).

**A fault mended on the way**, in any rival squadron (`squad.js` places): hit a third rival with two you had drawn off a
mate already on you, and it was meant to take the place of the one longest there, but lost it again the next step. With
one place that would have shown at each hit. The last you hit now keeps it, at most every 4 s. A cover whose chaser you
are also waits for a place, so an oath and a cover are still one.

**Where it falls short**
- **An average pilot wins about nine in a hundred fewer.** Every way tried moved the two together, about a point for
  two of the good hand's. The gentler choice is `DUEL.tough.rookie` 2.0 in place of 2.2: good 83%, average 47%, weak 23%.
- A good pilot's rookie duel is longer, and half of them run to the time limit.

**Tried and dropped** (96 to 288 duels each)
- After a loss, all of them on one of your mates, or hanging on that mate's tail: a good hand still won 95 to 98%. A
  rookie lands under one point of damage a second on a mate who mends twelve.
- Falling back behind the others when hurt fast: 94% with no shield back; with it, 67%, but an average hand 9%.
- The quick break set off by hits too: as good a hand's figure, but an average hand reaches the limit in 94% of duels.
- The quick break with two on you: an average hand died in 13% of duels, not 3%. Hence one at a time.
