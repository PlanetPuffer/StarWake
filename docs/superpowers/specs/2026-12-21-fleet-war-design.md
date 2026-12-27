# Fleet battles that feel like war

Designed 2026-12-21 from the owner's requests of that day. Builds on the specs `2026-11-26-fleet-battles` (the tug of
war), `2026-12-21-capital-raid` (approved; the capitals' sections, parts and finishers, shared),
`2026-12-21-hangar-command` (amended in §9) and `2026-12-08-rival-flights`. **Approved by the owner on 2026-12-21, with one change** (your guns, see the end). *(Owner)*:
decided by the owner; *(Proposal)*: awaits approval with this spec; *(Ruling)*: a detail settled here. "Measured": a
throwaway prototype in the real sim, on the parts of main at `2adec9b`; the builder measures again.

## Intent
*(Owner)* "How do I help defeat the enemy fleet? ... its defenses, hangar bay, all seems protected." "Just a few
scattered bombers here and there." "Almost always we win." "Can we have a spend to repair ships? Repair very little for
a lot." Settled since: no dogfights for show; a reserve of 60 a side; ships with goals they leave only when attacked,
sent in groups by a capital that decides well; losing is real.

## 1. What it is today (measured, sector 8)
- **You win every time.** Three modelled pilots with two squadmates (§8) won 11 of 11. With nobody flying it is even.
- **Ships do not die.** 5 to 12 fall in a battle; 16 to 25 of each side's 30 never leave the bay. Six are out at once,
  and raising that to 14 changed nothing: fleet fire is too weak to kill.
- **Most of the enemy is closed to you and nothing says so**: a Meridian's emitters guard a section's guns and bays; a
  Bastion's bay hides behind a door until its battery breaks. And **your squadmates cannot hurt a capital**, only you
  and bombers.

## 2. Reading the fight *(Proposal)*
The capitals fall in the raid's three sections and steps: **open it** (a pair of emitters, batteries or coolant lines),
**silence it** (its fire-control node takes its small guns), **gut it** (its bays, if any). A battle forces no order; it
advises.
- **One marker, `NEXT`**, on one enemy part, saying what it gives: `EMITTER · OPENS THIS SECTION` (a battery or a
  coolant line the same), `NODE · SILENCES ITS GUNS`, `BAY · FEWER SHIPS`, `ENGINE · WEAKER BROADSIDES`. It is the next step
  of the section nearest you, or an engine when one is nearer than any section's step. It stays until that part dies or
  another section is 600 nearer.
- **What is shut looks shut**: the raid's shield ripple, dashed brackets, and under the reticle `SHIELDED · BREAK ITS
  EMITTERS` or `DOOR SHUT · BREAK ITS BATTERY`. All of it asks the raid's one question, `open(part)`.
- **The bars say what your kill did.** Beside each is its broadside weight, `BROADSIDE ×1.3`; a part falls, on either ship, and
  it flashes and counts to its new value.
- **News, joined, about six a minute**: `AFT SECTION OPEN`, `THEIR BAY IS GONE · 6 LOST`, `WE LOST AN ENGINE`.
  **Centre**, three in a battle: `THE FLEETS CLOSE`, `RESERVES OUT`, `CORE EXPOSED`. **Goal line**: the section's step
  and count, as in a raid.

## 3. Four acts *(the directions: Owner; the numbers a Proposal)*
| At | Act | Out a side | What you see |
|---|---|---|---|
| 0:00 | **Approach** | 2, then 7 to 9 by 0:20 | both fleets leave their bays in groups and close; the first broadsides |
| 2:00 | **Clash**, from 1:00 | 11 to 14 | the lines have met; two or three jobs in play; their squadron is in; the first wrecks |
| 4:00 | **Turning point**, about 3:30 | up to 18 (not yet flown) | a bar has passed half: both sides may spend their last 12; the most ships you will see |
| 6:00 | **The kill** | falling | one capital burns, its finisher is open, its fleet scatters or makes a last stand |

- **Ships must die** *(Ruling)*: a fleet ship's fire on another fleet ship is 3 times today's; on you, your mates and
  named pilots it is unchanged. The capitals' own guns stay as they are (at 3 times too, the Meridian swept the Hegemony
  away). Measured: 18 to 42 fall in a battle, against 5 to 12, and 23 to 60 launch from each side.
- **Broadsides you must not fly through**: for 2 s before each, its lanes glow from muzzle to target, and in one you
  read `BROADSIDE` under the reticle. A shell passing within 10 of you does 60 and throws you; it never hits fleet
  ships. **Wrecks stay**: the last 12 gunboats, frigates and larger burn where they fell.
- **The flak zone** is the raid's, no stronger; a silenced section is a hole in it, for you and your bombers.
- **The kill** is the raid spec's, once its PR 4 brings it (until then, today's core window): 30 s to take the
  Meridian's ring run or the Bastion's forge, for today's bonus; miss it and your capital's guns finish it, without the
  bonus. Your own capital falls the same way.

**Dropped**: *show dogfights* (Owner); *turning a fresh flank* (no number would change); *a bite off the bar when a
section falls* (early luck snowballs).

## 4. The fleet *(60 a side: Owner; the rest a Proposal)*
**A model tells you the danger**, so no job needs a look of its own: frigates and gunboats go for the capitals, strafers
hunt ships, darts swarm. Today's escort (a gunboat and a frigate) still jumps in first, beyond the 60; a General's extra
squad is one more swarm.

| Job | A group | Of 60 | Its goal | What makes the commander send it (§6): more with; less with each of its own out |
|---|---|---|---|---|
| **Interceptors** | 3 strafers | 12 | the nearest enemy bomber, breaker or raider | enemy bombers, breakers and raiders out, 0.5 each; 0.3 |
| **Swarm** | 4 darts | 16 | none: they hold the middle and fight what is near | 1.5; 0.3 |
| **Bombing run** | 2 frigates, 2 darts | 12 | the frigates: open guns and nodes, then bays; the darts: whoever is within 350 of a frigate | 1.6 + 1.2 × the share of enemy defences open; 0.22, and 0.1 an enemy interceptor |
| **Breakers** | 2 gunboats | 6 | what opens a section: emitters, batteries, coolant lines | 2 × the share still shut; 0.6 |
| **Raiders** | 1 gunboat, 2 darts | 6 | bays; the one you are in, if you are docked | 0.8 with over five enemy bays, else 0.4, and 0.6 if you landed in the last minute; 0.6 |
| **Guards** | 3 strafers | 6 | the nearest enemy within 700 of their own capital | enemies near its capital, 0.25 each; 0.4 |
| **The side's own** | 1 Aegis, or 1 Tether | 2 | the Aegis shelters a bombing run's lead frigate; the Tether drags the nearest foe off its line, as now | with its first bombing run after 1:00 |

- **The Aegis is new work**: today it stands between its friends and *you* and aims at you, whichever side it is on. Its
  ring lets a tenth of the damage in, so the answer is to kill it first. It is the first thing to drop.
- **Marks**: today's bomber triangle carries the job's word, `BOMBER`, `BREAKER`, `RAIDER`, `AEGIS` or `TETHER`, six at
  most. Only a breaker or raider on *your* capital gets an edge arrow.
- **Left out**: *engine hunters* (engines are your best early target); *minelayers* and *snipers* (built round your
  ship); *rammers* (they cannot hurt a part); *hunters* as a pool (§6 sends interceptors after you).
- **Elites** lead each group of the last 12, on both sides. **Rank perks** stay; a Grand Marshal's tougher bombers now
  include breakers and raiders, so what rank is worth (a sixth of a bar at most) is measured again.

## 5. Goals: kept, dropped, taken up again *(Owner; the numbers a Ruling)*
1. **Held**, as a bomber's quarry is today (`ai.quarryT` at Infinity).
2. **Hit by a ship within 350, it turns on it for 8 s.** A capital's guns do not turn it. New: a fleet ship remembers
   who hit it, as named pilots do (`hurtBy`).
3. **Back to the goal** when the 8 s end, or the attacker dies, docks or is past 350. For 10 s after, hits do not turn
   it, so two darts cannot hold a bomber for ever.
4. **Given up** when nothing of it is left: a breaker with nothing to open bombs; an escort whose frigate fell joins the
   nearest. At 40% hull it goes home, as today.

Measured: on their goal 82 to 91% of the time, 50 to 87 turnings a battle. **So shooting at a bombing run breaks it up
for 8 s**, whether you do it or your interceptors.

## 6. The fleet commander *(Owner: "a smarter decision"; the design a Proposal)*
One brain for each capital, the same rules (`sim/commander.js`, pure: what it sees in, a job out).
- **One group at a time**, 14 s apart at the quickest, from a standing bay, when there is room for all of it: 14 out, 18
  at the turning point. The gap grows as bays fall, × √(bays at the start ÷ bays standing); with none, nothing launches.
  Repaired ships rejoin the reserve under their job.
- **It scores each job on what it saw 10 s ago**, and sends the best that fits (§4's table, last column).
- **Bombers never go to zero** *(Owner)*: with fewer than two ships of the attacking jobs out (bombing run, breakers,
  raiders), the next group is breakers while more of the enemy is shut than open, else a bombing run, whatever the
  scores. The last 12 always hold one of each; without that rule, a side could run out late.
- **No job is more than half** of what is out once its group has left, or four ships if that is more. **Shut and open**
  count standing defences by `open(part)`; a bay behind a shut door counts as two shut.
- **It answers you**: three parts of its capital broken in 30 s, and its next interceptor group hunts you.
- **Two tempers**: the Compact answers (interceptors and guards +0.2); the Hegemony hits first (bombing runs +0.4).
  **You can fool both**: they see 10 s late and never recall a group.
- **It tells you**, as news: `ENEMY BOMBERS AWAY`, `BREAKERS INBOUND`, `RAIDERS AT OUR BAYS`, `THEIR RESERVE IS OUT`.
  Your own commander sees what you order from the bay and plans round it.
- **Bays matter now**: a bay and its twin fall together, with what they are repairing and half their share of the
  reserve (about 8 of a full 60).

**One battle's launches** (measured; seconds; `c` Compact, `h` Hegemony): 2c bombing run, 2h breakers, 16c swarm, 16h
bombing run, 30c interceptors, 30h swarm, 44c guards, 44h bombing run, 58h interceptors, 71c interceptors, 85h guards,
109h bombing run, 123h guards, 135c bombing run, 137h breakers, 319h raiders.

**Does it beat a fixed order?** Six battles each, the Compact's margin: both fixed +0.12; only the Compact thinking
**+0.22**; only the Hegemony +0.15, so its temper does not pay yet; both **+0.01**. Seeds swing by 0.1: "worth having",
not a size. (That test, and §8's middle row, flew darts as interceptors. The Aegis, Tether, elites, hunting you and
raiders after your bay were not flown at all.)

## 7. The enemy's squadron *(Owner; the numbers a Proposal)*
- **As many named pilots as you bring, two at least and four at most**, from the rival cast (`castFor`), at your mates'
  average tier; from sector 10 their leader is one tier up. A sworn rival leads, else the nemesis, else the best. An
  elite fills a place the cast cannot.
- **They arrive together at 1:00** with one hail, by callsign on HUD and radio. **Half are strikers**, going for your
  capital's open parts (new: a rival cannot take a part as its quarry today).
- **A named pilot's fire breaks parts, on either side** *(Ruling)*; a wingman's or a fighter's still does not. `Attack`
  in the bay sends your mates at your `NEXT`.
- **Hurt, they go home** and are back in 20 s; a sworn rival never does. New: rivals cannot dock today, so they share
  the code hangar command PR 1 writes for your mates. **No duel and no quarter in a battle** *(Ruling, amends the radio
  voices spec)*. Shot down, they are out of this battle.
- **The war counts the battle once** *(Ruling)*: a rival downed here moves no line, misses no run and makes no later
  flight due. It stays in your history. Measured on the war's model: counted as in a flight, a war can end in 3 runs
  where 4 are promised, and names met a run pass their limit of one.

## 8. How often you should win
***(Owner)* a strong pilot about 70%, an average one 50 to 55%, a weak one 30%.** Losing costs the clear bonus and the
war's line; a warp hole takes you on, as today.

Three scripted pilots in the real sim, two regular mates each: **strong** (level 4 gun, firing 90% of the time, openers
and engines first), **average** (level 3, half its time on fighters, the nearest open part), **weak** (level 2, 40%, the
nearest thing, shut or not). Mean margin, and battles won:

| | Strong | Average | Weak |
|---|---|---|---|
| Today | 0.95, 3 of 3 | 0.25, 4 of 4 | 0.10, 4 of 4 |
| New fleet, three enemy pilots, your fire on parts ÷2 | 0.67, 10 of 10 | 0.12, 7 of 10 | 0.02, 5 of 10 |
| Fire ÷3, strikers' fire on parts ×2, engines worth half | **0.23, 11 of 12** | **-0.05, 2 of 12** | **-0.05, 4 of 12** |

**The last row can be lost, and is near the targets, not on them**: the average pilot loses it by a hair, the strong one
still wins too often, and it barely tells average from weak. Build 4 tunes these dials, in this order, and if no mix
lands inside the bands it stops and asks:
1. **Your share of the wrecking**: a battle's parts take **half** of your damage *(Owner, 2026-12-21; a third was proposed)*. Bombers' stays, and a raid's takes all.
2. **Engines** (`ENGINE_LOSS` 0.5 to 0.25): four engines down today halve its guns within two minutes.
3. **Defences** (`DEFENCE_GAIN` 1.2 to 0.8): closer margins and a longer fight, for everyone.
4. **The enemy squadron**: its strikers' fire and its tier.

**The bands, by name**:
- **Unaided, even** (under 0.15 each, mean under 0.1, 6 to 9 min): **stays**. The new fleet, dial 3 set, 12 battles, no
  squadrons: 6.0 to 6.6 min, mean 0.10 and three past 0.15 (0.17 at most), almost always *your* side ahead: enemy swarms
  chase you as you sit there. Build 2 tunes that pull until the band holds.
- **"Best play wins by over 0.4"** (`battlemodel.test.js`) **must go**: it demands the easy win you want ended. In its
  place, the three pilots, 24 battles each: strong 60 to 80%, average 42 to 62%, weak 20 to 40%, none in under 3 min.
- **The war's pace holds, no band moved**: at 53% and 30% (its model has 65% and 35%) a war takes 9.7 runs, not 9.6, and
  weak play still loses 17 of 30, since it seldom reaches a battle.

## 9. From the bay: repairs, and what changes in hangar command
### 9.1 Repairs *(Owner: "very little for a lot"; the menu a Proposal)*
In a battle, once something is broken, a fourth block under `Call home`: **your capital**, one suggested job, an arrow
for the others, one key, **`8`** (built as `0`, with `-` for the arrow: `8` had become the next pilot); one line on a window 680 high or less. The minute in the bay is for choosing; the work
goes on after you launch.

| Repair | Base | Sector 8 | What you get | Crews |
|---|---|---|---|---|
| **What opens a section**: its pair of emitters, batteries or coolant lines | 700 | 1,090 | the section shuts again, its bay doors too | 30 s |
| **Fire control**: a section's node | 600 | 940 | its guns still standing fire again | 30 s |
| **A bay** and its twin | 600 | 940 | they launch again; their losses stay lost | 40 s |
| **An engine** | 500 | 780 | your guns get its share back | 25 s |
| **Patch the hull** | 700 | 1,090 | 3% of the bar (built as 2%) | at once |

- **Three a battle, one at a time**, at ×1, ×1.5, ×2, counted apart from the orders. **The rival never repairs** (since 2026-12-26 the damaged parts of both heal by
  themselves: "Built: the parts heal").
- **A part comes back at half its hull. The enemy can stop it**: while crews work the part stands at a quarter of its
  hull, doing nothing. Broken again before they finish, the job is lost and half the price comes back.
- **What it buys, measured with nobody flying**: at 3 minutes, a pair of emitters and a patch moved the margin by 0.08
  (0.03 of it the patch). One repair is worth about half a bomber flight and costs more: a turn in the fight, not a win.
  The node, a bay and an engine were not measured.

### 9.2 Amendments to hangar command *(Ruling)*
- **Bombers over "the fleet's cap of six"**: now over the commander's 14 or 18, and beyond the 60. **Its band**
  (everything bought, nobody flying: mean margin at most 0.25, 5.5 min or more) now covers repairs too.
- **What a hire moved the margin by**, sent at 90 s, nobody flying; in brackets, with a named pilot's fire breaking
  parts (§7). Three battles today, four in the new fleet; seeds swing by 0.03 to 0.1:

| | Two fighters | Elite | Rookie | Regular | Veteran | Bomber flight |
|---|---|---|---|---|---|---|
| Today | 0.04 | 0.01 | 0.02 (0.06) | 0.04 | 0.04 (0.08) | **0.11** |
| New fleet | 0.03 | 0 | not run | not run | (0.03) | **0.08** |
| Alive at the end, today | 4 of 6 | 1 of 3 | 3 of 3 | 3 of 3 | 3 of 3 | 5 of 6 |

- **"Aren't those pilots more overpowered?"** In a battle, no: a bomber flight at 450 does two to three times what a
  veteran does at 800. A pilot brings survival (all nine lived; two of three elites died within 30 s) and thins the
  enemy: each hire but the bombers cost it about 17 more ships. *(Proposal)* The approved prices stand, with the card
  saying so: `BREAKS THEIR CAPITAL` on the bombers, `HOLDS THE SKY` on the rest.

## 10. Performance
- **The step** (ratios, from a busy M2 Pro): 1.2 times the busiest boss fight's with six a side, **1.6 with 14**; the
  limit is 2.0. **The capitals' 97 parts are over half of it** (0.9 of the 1.6): the 29 that never fire 0.3, the 68 guns
  0.6. A ship is about 0.025, so 18 a side and two squadrons come to about 2.0 with nothing cut, which leaves nothing
  spare. The raid's parts (half the guns) and the first cut below should give back about 0.4.
- **The graphics card does not notice more ships**: 6, 14 and 20 a side took the same time on High and on Low. The
  processor does: about 6 draws and 0.07 ms a ship. High's cost is the graphics build's work, which build 2 waits for.
- **Budget** *(Ruling)*, 18 a side and both squadrons, High / Low: the step at most 2.0 times the boss fight's;
  processor 3.5 / 3.0 ms a frame, sim and scene; this spec's GPU work (lanes, fires, marks) 0.6 / 0.3 ms; 60 frames a
  second on the owner's Mac when quiet.
- **Where the room comes from**, in order: bays, engines, emitters and nodes leave the per-ship loops (they never think
  or fire); guns look for targets in turn; ships past 900 from you steer every other step. `fieldMax` (twelve today)
  becomes both caps, the escorts and both squadrons. If the room is not there, the cap falls to 12, not the frame rate.

## 11. Tests
- **The commander**, from a table of views. **Goals**: held, turned, back at 8 s, deaf for 10, given up. **Repairs**:
  each state, a site broken under its crews, refunds, §9.2's band. **Reading**: `NEXT` on both designs at every stage;
  every line within the message limits; the HUD changes no step.
- **Balance**: §8's bands and the unaided one, both sides; the 72 battles a tool in `tests/tools/`, a sample in the
  suite.
- **Tests that say today's fleet and change with it**: `battle.test.js`, `battlesim.test.js` (the cap, who may break a
  part, the perks), `battlehud.test.js`, and `fleetperf.test.js`, which must wait for a full field. Its step limit is
  unchanged; its two sphere counts are set for 12 ships, so build 2 measures them for 36 and tells the owner.

## 12. What it costs, and where you can stop *(Ruling)*
**Six builds; 2 and 3 are most of the work.** Each leaves a better game if it is the last.

| | Build | Size | Stop here and you have |
|---|---|---|---|
| 1 | **Read the fight** (§2) | small; no balance | an answer to "what do I shoot": the cheapest big win |
| 2 | **The fleet**: 60 a side, groups, jobs, goals, ships that die, dial 3, in a fixed order (§3 to §5, §10) | large; the balance risk | a real war to look at, still too easy |
| 3 | **The commander**: what goes when, the last 12, tempers, hunting you, Aegis and Tether (§6) | medium; balance | a capital that thinks |
| 4 | **An enemy that competes**: their squadron, the other dials, the win rates (§7, §8) | large; balance | battles you can lose |
| 5 | **Repairs** (§9) | medium | something to spend on when losing |
| 6 | **The spectacle**: broadside lanes, burning wrecks (§3) | small | danger and scenery between the capitals |

**Order**: 1 after honest targeting and the raid spec's PR 2, whose `open`, ripple, marks and goal line it uses. 2 after
the raid's PR 1 and the graphics build. 4 after hangar command PR 1 and rival flights PR 2. 5 after hangar command PR 2.
6 after the main batteries' build. Builds 2 to 6 edit `world.js`: one at a time. Opus for 2 to 5, Sonnet for 1 and 6.
Each a **minor** bump, with a changelog fragment.

## Decided by the owner (2026-12-21)

"I like all of them. Make the guns do half the damage." So the recommendation in each question below, but a battle's
capital parts take **half** of your guns' damage, not a third. *(Ruling, the coordinating session's)*: in this spec's trial
the strong pilot still won 10 of 10 at half, so the rest of the way to the win rates (about 70, 50 to 55 and 30%) comes from
the enemy, not from your guns: its squadron, its commander, its reserve's timing, its bombers. Build 4 tunes those first. If
the strong pilot cannot be brought near 70% with half, it stops and shows the owner the numbers. The raid's PR 1 changes the
parts (13 things to break, nodes that silence six guns), so measure again on top of it. Builds 1 to 4 come first, then
the owner plays before 5 and 6.

## The questions, as asked
1. **The win rates** (about 70, 50 to 55 and 30%) need two things: the old rule "best play wins by over 0.4 of a bar"
   goes, and your guns count a third as much against a battle's parts. *Recommended: yes to both.* At half, the strong
   pilot still won ten of ten.
2. **A named rival shot down in a battle does not move the war's line or miss a run.** *Recommended: yes.* The battle's
   result already counts, and counting both can end a war in three runs.
3. **Named pilots may break a capital's parts: your mates theirs, their strikers yours.** *Recommended: yes.*
4. **Repairs: three a battle, 500 to 700 each before the sector's factor, dearer than a bomber flight.** *Recommended:
   yes.*
5. **Build all six, or stop and look?** *Recommended: 1 to 4, play a few battles, then decide on 5 and 6.*

## Built

### Build 1: read the fight (branch `read-the-fight`, PR #297)

§2, with no balance change: the sim's step is untouched (`battleStatus`, read by the HUD, gained each capital's broadside
scale and parts standing). `src/sim/battlenext.js` picks `NEXT` (pure); `ui/hud.js` marks it with the raid's mark, writes
the goal line and steps, `BROADSIDE ×n` and the closed words; `ui/messages.js` words the news and the three cards. Checks:
`tests/battlenext.test.js`, `battlehud.test.js` (a whole battle's cards and news; the same seed, read or not, step for
step), `node tests/tools/readfight.mjs`, `npm run shot -- readfight --side compact --sector 8` (and `hegemony`).

Measured (three battles each, both sides): `NEXT` stays a median of 8 to 14 s on a pilot who shoots what it marks (the
shortest 1 s: a bomber broke it first), 29 to 82 s on one who does not; 0.7 to 2.2 news lines a minute;
three centre cards, then the result.

Rulings, and where it leaves §2:

- **Held by section.** "It stays until that part dies or another section is 600 nearer": after its part dies the same
  section carries on until it falls, so one ring's second emitter follows its first and the goal line does not jump.
- **An engine never takes over a mark.** An engine is marked when one is nearer than any step as the mark is chosen, but
  only another section takes a held mark: the stern's engines are some 750 from the bow's parts, and a lap of the ship
  traded the two every half lap.
- **None** once its core is exposed, once it is crippled (its broadside is at its floor: no part changes anything), or
  once the battle is lost (the goal line says to leave).
- **The goal line** for an engine is `BREAK ITS ENGINES · n OF m`; crippled, `BASTION CRIPPLED`.
- **The closed words** extend honest targeting's own (`closedBy`, so `open`): the word sits under the dashed bracket
  where you point. The shield's ripple is the flash a shielded part already gives a hit. A raid's words are unchanged.
- **`BROADSIDE` to two decimals** (§2's `×1.3` is one): an emitter moves it by about 0.04, which one decimal would not show.
  It stands under each bar, at the inner ends so the two read side by side; the bar of the ship that lost a part blinks,
  a gun too.
- **News** only for what changes the fight: a section opened, silenced or dark, a bay (with the fighters lost in it) and
  an engine. A single gun or the first of a pair is on the bar, not in the feed. No rate limit was needed.
- **The cards.** `THE FLEETS CLOSE` replaces the `FLEET BATTLE` card. At the first hull bar to half (§3's turning
  point) the card says `THEIR HULL AT HALF` or `OUR HULL AT HALF`, not §2's `RESERVES OUT`: **no reserve is held back
  until build 3's commander holds the last 12**, and that build turns this card into `RESERVES OUT`, said when they
  really go. `CORE EXPOSED` is once; a second core is news. Still in the centre: what is about you (`SHIP DESTROYED`, `TURN BACK`, a ship
  swapped aboard) and how it ended (`SECTOR CLEAR`, `BATTLE LOST`, `CAPITAL CRIPPLED`, the warp gate).
- **Marks keep clear** of the log and the roster under it (a raid's too: an edge label could stand on the roster).
- **The bar says `BROADSIDE`, not `GUNS`** (the coordinating session): `NODE · SILENCES ITS GUNS` and `GUNS SILENCED`
  mean the section's own point guns, and the figure is a capital's broadside weight, which silencing theirs does not
  lower (it raises yours); its own engines do, so the engine's line is `ENGINE · WEAKER BROADSIDES`.

### Build 2: the fleet (branch `war-fleet`)

§3 to §5, §8's unaided band and dial 3, §10. `src/sim/fleetjobs.js` (pure) holds the groups, their order, the goals and
the last twelve; the world launches them (`stepLaunches`) and marks the hits (`wasHit`); `ai.js` flies a ship on duty at its
task's quarry or its post. `ui/hud.js` `jobMarks` words the triangles. Checks: `tests/fleetjobs.test.js`, `battlesim.test.js`,
`battlemodel.test.js`, `node tests/tools/fleetwar.mjs` (nobody, or §8's three pilots, whole battles),
`npm run shot -- fleetwar`.

**The acts in the numbers** (unaided, 24 battles, means): out a side in the half minute from 0:00 about 6, from 0:30 11, from
1:00 to 4:00 11 to 13, from 4:00 14, from 4:30 16; 18 at most. Wrecks: 8 to 18 a side over a battle unaided, 24 to 48 in all
with a pilot.

**Unaided** (seeds 1 to 48, both sides, 96 battles): +0.05 on average flying for the Compact, -0.02 for the Hegemony, 6.0 to 7.4
min. **One of the 96 is past 0.15** (0.18), so "under 0.15 each" holds for 95 of 96, not for every battle there can be; on
`main` before it, 48 battles stayed within 0.10. A battle swings when a Bastion's fire control falls early and silences half
its guns at once. The test flies six seeds a side and holds.

**The three pilots** (12 battles a side; nothing tuned for them): strong won 24 of 24, +0.89 for the Compact and +0.98 for the
Hegemony; average 24 of 24, +0.35 and +0.43; weak 24 of 24, +0.21 and +0.26. **It is still far too easy**: §8's prototype had
an enemy squadron in it, and that and the win rates are build 4's.

**"Best play wins by over 0.4" is out until build 4**, as the owner decided. In its place `battlemodel.test.js` asks only
that best play wins, by more than average play, in over three minutes.

Rulings, and where it leaves the design:

- **Each side has its own fixed order.** With one order for both, the Compact won whichever side you flew for (+0.16 and
  -0.15): the Meridian's rings shield its guns, so runs do less to it. The Hegemony's breakers and bombers go first.
- **`DEFENCE_GAIN` is 0.7**, from the 0.9 the raid's PR 1 left (§8's range stops at 0.8, which put a battle at 0.20). Taking
  it on down to 0.5 moved neither the mean nor the widest battle much.
- **The escort counts within the 18** and fights as any ship; repaired ships rejoin the
  reserve: they leave with the next group from the bay they are in, so most are still aboard as a battle ends.
- **The last twelve go at the first hull bar to half, both sides' at once**, `RESERVES OUT` as the first of them leave. Build 3's
  commander decides when; until then it is the clock's.
- **The Aegis is built, and flies faster on a fleet's duty** (100, not 70): at its own speed it fell behind the frigate it
  shelters and had it under its ward 3 to 6% of the time; now about 45%. Everywhere else it flies as it did. A place later
  in the Compact's order was tried and put back: it moved the margins by 0.01, and in 5 battles of 12 no Aegis ever left.
- **An arrow** only for a breaker or raider on its run at your capital; the six marks are the nearest six, so one far off
  behind six nearer ships has none.

**The step** (§10): the first cut (29 idle parts a capital pair out of the loops that think, fly and fire) and three savings
that change nothing (a grid query without a set, the hull tests without garbage): every other fight is the same to the last
bit (`simtrace.mjs`). The second cut was already there: a battle's guns look only every `QUARRY_EVERY`. The third was tried and
left out: it made no difference that could be measured. With 18 a side the step is **1.6 to 1.8 times the prism's** by the least of a few rounds (what the test
holds) and 1.6 to 2.0 by CPU time, 1.7 the median of nine runs (all on a loaded machine), against 0.9 to 1.0 before; the limit stays 2.0, and little of it is left. The GPU on High: 5.7 ms against 5.6.

**The sphere counts**, measured again for 36 ships as §11 asks (`fleetperf.test.js`), for the owner to see:

| | 12 ships: counted, bound | 36 ships: counted, bound |
|---|---|---|
| Spheres a step for the shots | 624, 700 | 1,636, **1,700** |
| Spheres a step in the hulls | 298, 400 | 1,595, **2,000** |

**Pay**: your fleet's kills pay you in full, as they did, and there are more of them: a battle scores 10,000 to 14,000 with a
pilot (7,000 to 12,000 before), 3,200 to 4,800 with nobody at the stick (1,600 to 2,200).

### Build 3: the commander (branch `war-commander`, PR #311)

§6, with §4's table and §8's unaided band. `src/sim/commander.js` (pure) looks across once a second (`viewOf`), acts on the
look 10 s old (`watch`) and picks the next group (`order`); `fleetjobs.js` keeps the reserve (`groupFor`, `rejoin`,
`loseShare`), and build 2's fixed orders are gone. The world asks it as a group is due (`stepLaunches`) and says what left
(`groupAway`) and whose last twelve (`reservesOut`). Checks: `tests/commander.test.js` (a table of views),
`fleetjobs.test.js`, `battlesim.test.js`, `battlehud.test.js`, `node tests/tools/fleetwar.mjs --launches`.

**What each side sent, and when** (unaided, flying for the Compact; seconds; `*` one of its last twelve, `+` with its Aegis
or Tether):

| Seed | Compact | Hegemony |
|---|---|---|
| 1 (+0.091, 6.6 min) | 0 bombing, 15 swarm, 30 raiders, 66 interceptors+, 84 interceptors, 107 guards, 123 breakers, 243 bombing, 296 interceptors, 355 breakers\*, 389 interceptors\* | 0 breakers, 15 bombing, 30 breakers, 45 interceptors, 61 bombing+, 78 swarm, 96 breakers, 112 breakers, 130 bombing+, 148 interceptors, 165 breakers, 184 breakers, 206 bombing+, 224 breakers, 242 breakers, 258 bombing\*+, 278 breakers\*, 295 bombing, 312 raiders\*, 329 interceptors\*, 347 guards, 369 bombing, 386 breakers |
| 2 (-0.005, 6.9 min) | 0 bombing, 15 swarm, 30 raiders, 45 interceptors, 96 interceptors, 125 interceptors, 222 guards, 237 bombing+, 273 interceptors, 316 breakers\* | 0 breakers, 15 bombing, 31 breakers, 46 interceptors, 79 guards+, 101 raiders, 133 interceptors, 154 bombing, 170 breakers+, 184 breakers, 198 bombing, 213 guards, 229 bombing+, 244 swarm, 260 interceptors\*, 276 breakers\*, 291 breakers, 305 guards+, 320 breakers, 334 raiders\*, 349 interceptors, 364 bombing\*, 380 breakers, 394 guards, 410 interceptors+ |
| 3 (+0.032, 6.4 min) | 0 bombing, 15 swarm, 30 raiders, 45 interceptors, 125 interceptors, 148 interceptors, 184 guards, 231 bombing+ | 0 breakers, 15 bombing, 31 breakers, 46 interceptors, 61 guards+, 77 breakers, 92 bombing, 132 breakers, 147 breakers, 161 bombing, 180 breakers, 194 bombing, 209 interceptors, 231 swarm+, 250 breakers\*, 267 raiders\*, 285 bombing\*, 303 breakers+, 321 interceptors\*, 338 breakers, 358 guards, 379 raiders |

The Compact sends about 13 groups a battle and the Hegemony 22: its ships are hit more, go home, and go out again. A side has 11
to 13 out from 0:30 and 15 to 17 from 4:00; 18 at most. No bomber out, with nobody at the stick: about a second of a battle on average, 11 at the worst. The
last twelve begin at 4:20 for the Hegemony and 5:35 for the Compact in the middle battle. All four groups leave in most battles for
the Hegemony; for the Compact two, as a rule, before a bar falls, and in 4 of the 96 none.

**Unaided** (both sides, seeds 1 to 48, 96 battles): +0.04 on average flying for the Compact, -0.02 for the Hegemony, 6.1 to 7.3
min. **Three of the 96 are past 0.15** (0.17, 0.17 and 0.18); on seeds 49 to 96 none is. Build 2 had one (0.18), and at least one
(0.162). So it is as even as build 2, not evener, and "under 0.15 each" holds for about 98 battles in 100, not for all: a
battle swings by about 0.05 either way (one standard deviation). The commander could not end that. Some twenty settings of its
tempers, reserve and room, and a rule by which the side behind presses, moved the mean and not the swing. What is left is the
capitals' own (guns lost early silence more), which is `DEFENCE_GAIN`'s: build 4's. The test flies six seeds a side and holds.

**The three pilots** (12 battles a side; not tuned): strong won 24 of 24, +0.89 for the Compact and +0.98 for the Hegemony; average
24 of 24, +0.35 and +0.43; weak 24 of 24, +0.24 and +0.25. **The commander alone does not make it harder** (build 2: +0.89 and
+0.98, +0.35 and +0.43, +0.21 and +0.26). The rival sends a group after a strong pilot twice a battle, an average one once or
twice, a weak one about once. A strong pilot has every bay of the rival's down in about two and a half minutes: one or two groups
of its last twelve get away, or none, and nothing launches after that. Build 4 has that to answer.

**The step** (§10): five runs each in turn on one loaded machine, 18 a side out: **1.48 to 1.56 times the prism's**, build 2 1.63 to
1.75. Little of that is a saving: the test's battle now fills its field at about 1:07, not 2:11, with other ships about. Over eight
battles a step costs 0.29 ms against 0.30, so the commander costs nothing that can be measured. The limit stays 2.0. A profile is
flat (flying the ships 22%, the shots' hits 15%, keeping clear 11%); nothing was cut.

Rulings, and where it leaves the design:

- **The tempers' breakers**: §6's numbers alone gave the Compact +0.12 whichever side you flew for (up to 0.19). A gunboat at a part
  does the most damage, a Bastion's guns stand open to it and a Meridian's are under its rings. So the Hegemony scores breakers +1.5
  and the Compact -1.5: it sends them mostly to keep its bombers out. The rest of §6's tempers stand.
- **When the last twelve go**: past the turning point (a hull bar at half), at once for the Hegemony; for the Compact once it is a
  twentieth of a bar behind, or either bar is under 0.3. Either sends them before that once no more than four of its eight bays
  stand (counted as they are, not ten seconds late): with none they would never leave. A side sending them may have 18 out for it.
- **Two bombers least** counts the ships that break parts, not a run's or a raid's darts. With only two out, the last four
  places are kept for the next run, so it need not wait for room. With no other attack left aboard, one of the last twelve's goes
  early, and the rest stay; that is not `RESERVES OUT`. If the half rule holds every attack back, the next best job goes. **Bombers
  can still go to zero two ways**: with no bay left nothing launches (§6; a strong pilot's rival has none for the last two minutes),
  and with every ship that breaks parts lost there is none to send (a weak pilot's rival, now and then, near the end).
- **The Aegis or Tether** goes with a bombing run after 1:00, or with the next group while a run is out. The groups
  wait for room for it, 15 s in all, then go without. The Hegemony's leaves at about 1:01, the Compact's anywhere from 1:01 to 4:20, since it has less room.
- **You, owed a hunt, count as three breakers** in the interceptors' score, so the group comes soon, and not before all else; only a
  whole group of three hunts. It holds you until it is shot at, like any goal, and turns back to hunting their bombers while you are docked.
- **It sends nothing** when no job scores above zero, and thinks again half a second later. A gun gone dark counts neither shut nor open.
- **Repaired ships** make groups of their own under their job, and go along with the next group from any bay; a run's darts go
  only with a run. The escort's, and a repaired Aegis or Tether, only ever go along with a group.
- **A bay lost** takes half its share of the reserve from the jobs with most aboard, never from the last twelve.
- **The news**: the first side's reserve has the centre's one card, which now says whose; the other's is in the list. One line is
  added to §6's: `INTERCEPTORS AFTER YOU`.
- **Left for hangar command**: §6's "your own commander sees what you order from the bay and plans round it". There is nothing to
  order yet.

### Build 4: an enemy that competes (branch `war-rivals`)

§7 and §8's dials. `src/sim/enemysquad.js` (pure) holds the squadron's numbers and rules; the world flies it
(`stepRivals`). Checks: `tests/enemysquad.test.js`, `battlesim.test.js`, a sample of the win rates in
`battlemodel.test.js`, `node tests/tools/fleetwar.mjs`, `npm run shot -- warrivals`.

**Final numbers**: `STRIKER_FIRE` 7 (the prototype tried ×2), `DEFENCE_GAIN` 0.5 (from 0.7; §8 listed 0.8),
`ENGINE_LOSS` 0.25 (from 0.5), your guns ×0.5, tier your mates' average, `HOME_TIME` 20.

**Win rates** (sector 8, two regular mates, 24 battles a side; won, mean margin for the Compact / the Hegemony):

| Pilot | Tuned seeds 1 to 24 | Fresh seeds 101 to 124 | Before, on `main` (tuned; fresh) |
|---|---|---|---|
| strong | 24, 24 of 24; +0.56 / +0.78 | 24, 24; +0.61 / +0.75 | 48 of 48, +0.90 / +0.99; 48 of 48, +0.90 / +0.98 |
| average | 11, 14 (52%); +0.02 / +0.07 | 15, 12 (56%); +0.12 / +0.08 | 48 of 48, +0.37 / +0.41; 48 of 48, +0.40 / +0.42 |
| weak | 7, 4 (23%); -0.19 / -0.15 | 10, 6 (33%); -0.08 / -0.11 | 47 of 48, +0.25 / +0.22; 46 of 48, +0.21 / +0.23 |

No battle ends in under five and a half minutes. Your mates are shot down 0 to 0.6 times a battle, their rivals about
twice against a strong pilot and once against a weak one (the harness never loses you).

**The strong pilot wins every battle, over the 60 to 80% asked; the owner decides what next.** Over thirty mixes of
these dials were tried and none held all three bands: the strong pilot's mean margin sits far above the average one's at
every setting, and lowering both gains toward 0 brings every pilot to a coin flip together. A strong pilot cripples the
rival's capital early and its guns fall to the floor. Options: let a crippled battle capital fight on by the tug of war
(tried: the strong pilot's margins about halve and it still wins all, so the other dials would be tuned again); a handicap
that sets in only on a lead; or accept it.

**Unaided** (no squadrons), 96 battles a side: none past 0.15 (0.14 at most), mean +0.035 / -0.020, 6.4 to 7.4 min.
The Meridian ends ahead in about 80 of 96 flown for the Compact and 30 of 96 for the Hegemony, by little.

**The step** (§10), 18 a side out with four mates and four rivals against none of either, seven rounds in turn: 1.96
against 1.98 times the prism's, on a loaded machine. The squadrons cost nothing that can be measured; the machine's load
moves the ratio more than anything here. The limit stays 2.0.

Rulings, and where it leaves the design:

- **Every one of their squadron is a striker**, not half: with half, an average pilot won two thirds and a weak one half.
  A sworn pilot is none, and goes for whom they swore at. A striker hit from near turns on the shooter a while, as a
  fleet ship does (your own shots included).
- **The squadron comes only in a war** (a sector with the war's pilots): the unaided battle has none. With nobody of the
  cast fit, elites fill it.
- **In a battle a flight has no nerve**: no rival pulls out or breaks off, none asks quarter or calls you out. Hurt to
  the retreat mark it goes home to a standing bay and is out 20 s later, repaired; a sworn one never does. One whose bay
  is destroyed with it aboard is lost. When their fleet is beaten they warp out; when yours is, they stay with their fleet.
- **A rival shot down in a battle** goes in their history (and yours) and misses no run: no roll, no nemesis fall, no
  line moved. They are out for the rest of the run, and what they remember of it stands.
- **A striker on a part** comes at it from in front of its face and breaks away short of the hull.
- **A battle capital with no engines still turns**, at half rate, on its thrusters: it otherwise could not bring its guns
  to bear for the rest of the fight.
- **Fleet fighters line up again** when they miss a bay's mouth, by the routine your wing and the rivals use.
- **"Attack" sending your mates at your `NEXT`** is not built: hangar command PR 2 brings it.

### Build 5: repairs (branch `battle-repairs`)

§9.1. `src/sim/battlerepairs.js` holds the menu, what each job is worth now and the work under way; `landing.js` the price,
the wallet and the panel's block; `capitalraid.js` `works` is the one question "is this part up and doing its job", asked
wherever a part's work counts. Checks: `tests/battlerepairs.test.js`, `battlemends.test.js` (the band), `baydom`,
`baylayout`, `battlehud`, `capitaldamage`; `node tests/tools/fleetwar.mjs --buy repairs` (or `fix-open`, `fix-control`,
`fix-bay`, `fix-engine`, `fix-hull`); `npm run shot -- capital-repair --gpu`.

**The patch is 2% of the bar, not 3%.** At 3%, everything bought with three patches came to +0.208 for the Compact, over
the 0.20 aimed for (the capital tab needs the rest of the 0.25). The other numbers are §9.1's.

**Everything bought, nobody flying** (48 battles a figure, rank 3; the limit is a mean of 0.25 and 5.5 minutes):

| Bought | Compact | Hegemony | Shortest |
|---|---|---|---|
| Three orders, no repair (cover) | +0.125 | +0.088 | 6.2 min |
| and three patches: with you / attack / cover | +0.160 / +0.178 / +0.185 | +0.079 / +0.120 / +0.145 | 6.2 min |
| Elite, veteran, bombers and three patches (cover), **the most** | **+0.190** | +0.142 | 6.2 min |

**What each repair is worth**, nobody flying, in shares of a bar (Compact / Hegemony, 48 battles a figure; a mean is good to about 0.01):

| Repair | An ordinary battle | Where those parts come to it nearly broken |
|---|---|---|
| A section's shield, batteries or coolant | +0.002 / +0.011 | +0.023 / +0.011 |
| Fire control | +0.001 / +0.013 | +0.035 / +0.033 |
| A pair of bays | +0.001 / 0 | 0 / +0.003 |
| An engine | 0 / 0 (none broke) | +0.005 / +0.002 (0.1 to 0.2 done a battle) |
| A patch | +0.019 / +0.019 | |

**Win rates with three repairs bought** (rank 0, two regular mates; the one put forward each time):

| Pilot | Asked | As the owner was told: none, three (192 battles) | With the hunting mines and the broadside lanes (#365, #363): none, three (384 battles) |
|---|---|---|---|
| average | 42 to 62% | 56%, 71% | **64%, 76%** |
| weak | 20 to 40% | 30%, 39% | 34%, 40% |
| strong | 60 to 80% | 100%, 100% (48) | not run again |

**Decided by the owner, told 56% and 71%: *"Fleet battle repairs keep as they are"*.** So three repairs stand, at these prices and
a patch of 2%. Three patches in sector 8 cost 4,910 credits; its clear pays 1,850 and an average pilot's score about 1,600 more.
What is bought hardly matters: a shield, a fire control and a pair of bays gave 72% where three patches gave 71%.

**Measured since: the average pilot wins 64% with nothing bought, 2 points over the 62% asked.** Repairs have no part in that:
with none bought, twelve battles flown here and on `main` came out identical.
The other tables here were taken before those two builds; `battlemends` holds the band with them in.

**The crews are stopped more than they finish.** With both squadrons out, the rival's strikers go for a section's shield
first. Flown by the average scripted pilot, a shield, battery or coolant repair was finished about 1 time in 20, fire
control 2 in 5, a pair of bays 1 in 4. Standing it at half or all of its hull while they work changed that little (12 battles each).

**The step** (§10): no dearer: with every ship bought, 1.76 to 1.88 times the prism's fight against 1.79 to 1.87 on `main`, five runs of each in turn.
With nothing under way a repair costs one check for null a step.

Rulings, and where it leaves the design:

- **The keys are `0` and `-`.** `8` became "next pilot" in the bay (PR #355). `0` was the one number left, and the block is
  the last on the panel, so the numbers end where the panel does; `-` is the key beside it, and `›` does the same.
- **The job put forward is the one worth most now**: the broadsides it spares you and adds to yours over the time left, by
  the chance its crews finish (`REPAIRS` `odds`, from the figures above); it holds until another is worth a quarter more.
  In most battles that is the patch, and `-` steps to the rest.
- **A module of its own, not a line of `SOLD`** (`bayorders.js`): a repair sends no ship, is bought three times, names a
  part, takes time and can be lost.
- **A part under repair counts as broken** for your guns, bays, engines and the way into its section, stands where it can be
  shot, and shows no news as it is broken again but the repair's own line. A bay's doors ease free as it is bought.
- **A repair stopped still counts** towards the three. The patch counts too, and is done at once.
- **All of the price comes back** if the battle ends first: either bar down, a finisher under way, your capital lost, you
  dead aboard or in flight. Nothing is sold from then on. A squadron sector, a raid and the Hive-ark sell none.
- **A crippled capital repaired** past the mark is crippled no more, and may be again.
- **Two hooks for the capital tab**: `sector.battle.repairs = { share, first }`, the share of its hull a part comes back
  with (0.5) and what the first repair's price is multiplied by (1; at 0 it reads `Free`).
- **The panel under 760 high drops its small notes** while the block shows, and under 620 its fleet line too.
- **What you see**: the breach's fire damped, a crew and welding at it at once, a bay's lights stuttering, an engine
  unlit; `REPAIR · FORE SHIELD 18 S` under your capital's bar. A bay shows no crew: its mouth has nowhere for one to stand.

### Build 6: the spectacle (branch `war-spectacle`)

§3's broadsides and wrecks, in fleet battles only. `src/sim/broadside.js` holds the lanes, the shells and what they do to
you; `src/sim/mainguns.js` the main batteries' geometry, moved out of `src/render/batteries.js` so that the sim fires from
the barrels you see; `src/render/lanes.js` and `src/render/fallen.js` draw the two, and `src/render/wreckfire.js` the wrecks'
flames and smoke. `world.js` gained the check on your
ship and two events. Checks: `tests/broadsidelanes.test.js`, `tests/fallen.test.js`, `npm run shot -- broadsides`,
`npm run shot -- battle-wrecks`, the `spectacle` scene of `npm run gpuframe`.

**A lane never moves.** Two seconds before a broadside, each battery that will bear lays its shell: the arc from where
its muzzle will be to where the mark will be as it fires, worked out from how both ships move and turn. The lane is drawn
there, the shell flies there, and the hit test measures from that same arc, whatever the ship does meanwhile. So nothing
strikes you where no lane glowed for two seconds, and a lane never sweeps over you. The price: the drawn barrel may stand a little
off its lane's end when it fires (half a unit in the median, 33 at worst over a whole battle); past 25 the flash shows at
the lane's end and the barrel does not recoil.

Rulings, and where it leaves the design:

- **Once a broadside at most** you are struck, however many of its shells pass: 60 and a throw, away from the shell's path.
  Your own capital's shells do it too. No other ship is touched, a mate or a rival included.
- **The drawn lane is the danger**: two amber edges at the 10 units, dark lines beside them so they hold against a pale
  planet or the star, and between them a dark red haze faint enough to see a ship through. `BROADSIDE` shows from your
  hull's edge in, a little before a shell could reach you.
- **Every main battery that bears fires a shell of the sim's**, where four did and the view added others for show. The
  broadside's damage is the same, shared among them. A battery whose section breaks before the first shell leaves goes
  dark, and the rest carry its share; from then on all of them fly.
- **With no main battery left** (all three sections broken, common late in a battle you fly in), the broadside is four
  shells from the hull's flank, as before, with lanes of their own.
- **The lanes go dark unfired** if either capital falls before the first shell leaves.
- **The last shells at a beaten capital** glow for two seconds as well: laid 5 s before the window closes, not 3, and
  landing when they did.
- **The wrecks are scenery**: you, shots and ships pass through them. Twelve solid ones that never go would lie across
  the bombers' and fighters' lines for the whole battle, for ships to steer round or crash into, and you too. The sim
  keeps no hulks in a battle. The one your Wake raises goes; the one a capital flies into shrinks away. Creatures' wrecks
  do not stay.
- **A wreck burns with shapes of its own**, not the shared sparks and smoke, which were too small to read as a fire past
  30 units: tongues of flame leaning down its wind and a long, thin, dark trail lit on the star's side, one draw for
  every wreck. It is in pieces, burning at each break, and tumbles until it lies across the way it flew, then only rolls: whole and nose on, it
  was read as a ship under power. Three or four pieces, five to seven fires and one or two trails 150 to 230 long, by the ship's
  own size rather than its role's name (a gunboat is bigger than a frigate). On Low the trails are 0.6 as long.
- **Raids get neither**: a raided capital fires no broadsides, and its wrecks are the solid hulks they were.
- **§10's cuts were not needed.**

**Cost.** The step in the everything-bought battle against the prism's, same machine, two runs each: 1.98 and 1.91 on
`main`, 1.74 and 1.68 here; the limit stays 2.0. The graphics card: in the `spectacle` scene (both broadsides lit,
twelve wrecks burning) the wrecks and their fire take 0.2 ms on High (6.2 against 6.0, best of 41) and nothing it can
measure on Low (1.9 both), in 13 draws. The lanes, measured before with plainer wrecks, took nothing on High and at most
0.1 ms on Low.

**What it does to you**, 24 battles a pilot and side, the tool's pilots, flying as before, and leaving a lane 0.35 s
after it lights: the strong and average pilots are struck 0 to 0.3 times a battle, the weak 0 to 0.4, 0 to 2%
of all they take. The dodge moves nothing past noise: they seldom fly between the capitals.

**Win rates**, the same seeds on `main` and here (24 battles a side for the strong pilot, 96 for the average, 144 for the
weak), are where build 4 left them:

| Pilot | `main` | Here | Seeds 1 to 24 a side: not dodging, dodging |
|---|---|---|---|
| strong | 48 of 48 | 48 of 48 | 48, 48 of 48 |
| average | 113 of 192 (59%) | 111 of 192 (58%) | 27, 29 of 48 |
| weak | 94 of 288 (33%) | 98 of 288 (34%) | 22, 20 of 48 |

**Unaided**, 288 battles a side, mean margin and spread (sd) for the Compact and the Hegemony: +0.034, 0.041 and -0.024,
0.042 here; +0.032, 0.040 and -0.021, 0.042 on `main`. The same fight.

**One unaided battle may pass 0.15, by the owner's word.** One of those 576 does, at 0.160 (the most on `main` is
0.137), and it is one of the twelve the suite flies: the Hegemony's seed 3. In it the Meridian is crippled at 5.5
minutes, where on `main` it was at 6.3, and a crippled capital's guns fall to half at a stroke. With the solid wrecks
put back, one in 576 passes it too, another seed at 0.155: with this spread, a battle in some hundreds does, and any
change to a battle deals the seeds again. The owner, on 2026-12-23, told that "1 battle in 576 ended at 16%" against the
15% limit: *"Sure that's fine."* So `tests/battlemodel.test.js` keeps 0.15 and lets at most one of its twelve past it,
and none past 0.165. Measured again with the hunting mines (#365) merged in, all 576: still one, at 0.160, and the same
means.

### Built: the parts heal (branch `parts-heal`)

The owner, 2026-12-26: *"Oh yeah fix things overtime. If it's fully broken then no repairs during a fight."* And of your bought repairs
(§9.1), which stay as they are: *"Yeah keep that."* Plan: `docs/superpowers/plans/2026-12-26-parts-heal.md`.

**The rule** (`src/sim/partsheal.js`), one for both capitals of a fleet battle: a damaged part that nothing has hurt for `HEAL_WAIT` seconds
gets its hull back at `HEAL_RATE` of a full one a second. Any hit that hurts it stops it, and it waits again. A part destroyed stays so. A
closed part's hit goes to what keeps it closed (`keeperOf`), so it is that one which waits. It ends when either bar is down.

**Rulings.**

- **A part heals back to what it came with**, not past it: a capital whose defences an earlier battle broke starts at three quarters of their
  hull (`capitalstate.js`) and stays at three quarters, for the dock's repair is what it is sold.
- **A bought repair is worth what it was**: the part comes back at half its hull and heals back to half; one still under repair does not
  heal, its crews have it. The menders' drones' the same.
- **The hull bars do not heal**, nor the cruisers, which are ships and not a capital's parts. Raids, bosses and carriers are as they were.
- **The Hive-ark is in no fleet battle** (`battleDesign`: the Bloom's battles are fought by a Meridian); it is only raided, where nothing of
  this runs, so it keeps its own rule alone. A test holds that.
- **What a battle leaves broken needed no change**: only a part that is down counts (`brokenBy`), and those do not heal. The health a standing
  part ends with has never been carried home, healed or not.

**Seen and heard.** A few welding sparks on a healing part within 700 of you, about one burst in 0.7 s (`render/capitalcrew.js`, in the pool
every spark shares: no draw more). The comms say `THEIR CREWS MEND DAMAGED PARTS` once a battle, as a part of the rival's first heals. No
part of a capital has a health bar on the screen, so none rises.

**It does not bring the strong pilot nearer 70%, at any speed tried.** `fleetwar`, sector 8, two mates; battles won
(Compact / Hegemony), and the hull points a battle healed on the rival's capital:

| Wait, a full hull in | strong, 48 a side | average | weak | healed on the rival's, average |
|---|---|---|---|---|
| no healing, seeds 4001 to 4144 | 96 / 100% | 49 / 55% | 26 / 35% | 0 |
| 10 s, 4 min | 90 / 100% | 43 / 45% | 22 / 28% | 613 / 349 |
| 10 s, 2 min | 92 / 100% | 47 / 59% | 24 / 28% | 978 / 487 |
| 10 s, 1 min | 94 / 100% | 48 / 52% | 23 / 35% | 1,417 / 696 |
| no healing, seeds 5001 to 5288 | | 49 / 53% | 30 / 32% | 0 |
| 20 s, 4 min | | 45 / 55% | 28 / 30% | 433 / 281 |
| 10 s, 8 min | | 44 / 54% | 28 / 30% | 376 / 203 |
| **20 s, 8 min** (built) | | 47 / 55% | 27 / 28% | 269 / 166 |

The built one again beside none, on fresh seeds (6001 on); then both lots together:

| | strong | average | weak |
|---|---|---|---|
| battles a side | 96 | 480 | 144 |
| no healing | 98 / 100% | 47 / 58% | 25 / 31% |
| built | 97 / 100% | 48 / 54% | 22 / 35% |
| together, no healing (768 and 432 a side) | | 48 / 56% | 28 / 31% |
| together, built | | 47 / 54% | 26 / 31% |
| asked | about 70% | 50 to 55% | about 30% |

A strong pilot finishes what it starts: 90 to 300 points heal on its rival's parts, and it still wins by about 0.4 and 0.6 of a bar. The
others spread their fire, the average pilot at the Bastion most, whose engines, fire control and coolant stand open; the faster settings
seemed to cost it some 3 in 100. So the gentlest was taken, which moves no figure by more than chance. The average pilot for the Compact
was a little under what is asked before this, and still is. Typically chance alone moves a figure by 4 in 100 at 144 battles, by 3 at 288
and by 2 at 480.

**A fully improved capital** (`improvedwins`, 1,152 battles a side): 8.9 more in 100 for the Compact (48.9 then 57.8%), 13.1 for the
Hegemony (54.9 then 68.0%), give or take 2, within the owner's limits of 12 and 16. The first 384 alone had the Hegemony at 17.2, so the tool's
whole number was flown.

### Built: the extra wave (branch `losing-wave`)

The owner agreed on 2026-12-26 to try something that answers a lead (*"yeah let's try that"*), healing having moved nothing. Plan:
`docs/superpowers/plans/2026-12-26-losing-wave.md`.

**The rule** (`src/sim/extrawave.js`), one for both capitals: once a battle, a capital whose hull bar is `CALL_BEHIND` (a third of a full one)
behind the other's, not in the first minute and with more than `CALL_LEAST` (a fifth) of its own left, calls in more of its side's ships.
Eight of them in the first battles (sector 7), one more every four sectors, ten at most: gunboats and frigates, and three or four strafers. They
jump in behind their capital, so they have the whole battle to cross, and their hulls are `WAVE_HULL` (5) times a fleet ship's for it.

**The mark.** How often either capital is ever that far behind, no wave built, sector 8, two mates (72 battles a side for strong, 144 average, 96
weak; Compact / Hegemony pilots):

| Behind by | strong: theirs | yours | average: theirs | yours | weak: theirs | yours |
|---|---|---|---|---|---|---|
| 0.15 | 78 / 100% | 0 / 0% | 10 / 10% | 31 / 12% | 1 / 0% | 47 / 26% |
| 0.20 | 76 / 100% | 0 / 0% | 1 / 3% | 22 / 6% | 0 / 0% | 42 / 10% |
| 0.25 | 76 / 99% | 0 / 0% | 0 / 1% | 11 / 1% | 0 / 0% | 23 / 2% |
| 0.30 | 76 / 97% | 0 / 0% | 0 / 0% | 3 / 0% | 0 / 0% | 6 / 0% |
| 0.35 | 51 / 96% | 0 / 0% | 0 / 0% | 1 / 0% | 0 / 0% | 2 / 0% |

At 0.25, flown with the wave (96 battles a side strong, 240 the others), the weak Compact pilot won 52% where it had won 26: its own capital called
in 24% of its battles and won 93% of those. At 0.30 the strong pilot won 62% for the Compact and 76% for the Hegemony, whose rival is almost always
that far behind; a later mark is one a Bastion against a Compact pilot reaches less often, which brings the two together. Strong, 96 battles a side on the same
seeds: 0.32, 66 / 73%; 0.34, 75 / 70%; `PIERCE` 8 at 0.30, 70 / 85%. So the mark is **0.33**, and `PIERCE` stays 10.

**Rulings.**

- **Their hits go through to the hull bar** (`PIERCE`, 10 times each one's strength, whatever was left of the part it lands on). Breaking parts alone cannot turn a battle: with
  every gun and engine of the leader's down the two broadsides are only level again, and the lead stays. A bar's last point is never theirs to take.
- **They go for the guns, not the cruiser**, which the fleet's own gunboats go for first.
- **The fighters go for whoever has lately done their capital the most harm**: you, a squadmate, a named pilot or a ship of the fleet (`avenge`,
  by the harm the bosses' rule keeps, `bossquarry.js`).
- **The field holds no more ships than before**: they count among their fleet's, whose bays send no more until there is room again. Mostly the
  fleets have thinned by the time anyone calls. In a full field a wave that is called waits, and neither side's bays fill what room comes free until it
  is in (the review found a capital could otherwise die waiting).
- **One hurt that gets home is mended and comes out as any of the fleet's.** So does its fire: only the wave as it came goes through to a hull.
- **Said on the radio**, by a squadmate, else your side's control; nothing in the middle of the screen. The music's drum fill marks it.

**What it does to who wins** (`fleetwar`, sector 8, two mates; Compact / Hegemony, the same battles with the wave and without: 192 a side strong (seeds
20001 and 30001 on), 240 average, 120 weak):

| | strong | average | weak |
|---|---|---|---|
| no wave | 95 / 100% | 43 / 50% | 24 / 33% |
| **built** | 70 / 73% | 44 / 50% | 28 / 33% |
| asked | about 70% | about half | as before |
| built, turning on the wave (96) | 84 / 95% | | |
| their capital calls | 83 / 99% | 0 / 0% | 0 / 0% |
| mean length, no wave then built (minutes) | 6.5, 5.4 then 6.4, 5.2 | 7.0, 7.2 then 7.0, 7.2 | 6.3, 6.6 then 6.3, 6.6 |

Chance alone moves a strong figure by 3 in 100, an average one by 3, a weak one by 4. Yours calls in 2% of an average Compact pilot's battles and 6% of a weak
one's, and in none of a Hegemony pilot's.

- **Turning on it is the right answer.** The strong pilot above flies on at their capital's parts whatever comes. One that goes for the wave while any of it
  flies, its heavy ships first (`--answers`), wins 84 / 95% where the other wins 67 / 69% of the same 96 battles: about two thirds of what the wave took back
  for the Compact, five sixths for the Hegemony.
- **Pay.** The score a minute as the first bar falls is 19 / 27% higher for a strong pilot (the wave's ships are paid as any other's), but it wins less often. With
  the least a win pays counted in (half of `battlePay`), a minute pays 4 / 8% more, and 7 / 8% more to one that turns on the wave.
- **A fully improved capital is still worth its price** (`improvedwins`, 1,152 battles a side, average pilot): 7.5 more in 100 for the Compact (50.7 then
  58.2%) and 12.6 for the Hegemony (55.1 then 67.7%), give or take 2, where the same seeds gave 8.9 and 13.1 without the wave (the healing's figures above).
- **`tests/battlehands.test.js` "win rates by pilot" (then in `battlemodel.test.js`)** flew four seeds a side, set when a strong pilot won nearly all. It flies the first eight now, at the same
  shares (strong 5 in 8, average 2 to 6): strong wins 11 of 16, average 6. At seven in ten luck alone would take such a sample under its share about one time in six, so a
  later change to the fleet battle may trip it without having made strong play weaker: measure before touching the wave.
