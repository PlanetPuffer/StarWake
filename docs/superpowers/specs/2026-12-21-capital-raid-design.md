# The capital raid: one fighter against a giant, in stages

Designed 2026-12-21 from the owner's requests of that day. Builds on `2026-11-26-capital-ships-design.md` (the raid),
`2026-11-26-fleet-battles-design.md` (the core and the break-up), `2026-12-21-living-capitals-design.md` (its lights and
wounds) and `2026-12-21-run-over-and-messages-design.md` (the words in flight). Checked against the code by a builder.
**Approved by the owner on 2026-12-21** with the recommended answers. Marks: *(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec;
*(Ruling)* a detail settled here.

## Intent

*(Owner, 2026-12-21)*

- "for capital raids, it feels really tedious, a super tedious mission than a skilled solo fighter trying to cripple enemy
  capital ships. So many objectives in one go (nothing in 'waves', like nothing says, shield first, then guns, then xyz,
  you know?) The guns are so many and so small too, at least from what I observe on the compact."
- "what specific ship are we sending? [...] It also feels dead... no ships fly out to defend? Obviously, not the same cap
  of 60, but some ships should still fly out, though it's a rushed defense so lower maximum and less ships."
- "The compact's ship doesn't really show a 'core' unlike the other capital ship. [...] Can we have a different kind of
  ending for it as a finisher?" Then, of the ring run (§4): "Yes, go with the ring run finisher."

Not here: the fleet battle's own rules, whose spec is being written beside this one.

## 1. What it is today, measured

On main after #258, sector 8, three seeds each: a script flies to the nearest thing that counts, fires with 1.2° of
wander, breaks off near the hull and never dodges. **A person takes longer**; compare the lines with each other.

| Seconds to cripple (middle of three) | Starting Wayfarer | Half upgraded | Maxed | Missiles | Scatter gun, close |
|---|---|---|---|---|---|
| Meridian, today | 417 | 288 | 258 | 259 | 900 (it ran out of time) |
| Meridian, staged (prototype of §2 and §3) | 279 | 186 | 143 | 163 | 552 |
| Bastion, today | 375 | 238 | 214 | 226 | 248 |
| Bastion, staged | 275 | 166 | 125 | 146 | 173 |

- **It is a list of 38 things on the Meridian** (24 of its 36 turrets, 6 emitters, 8 bays) and 29 on the Bastion (21 of 32
  guns, 8 bays). Nothing says which first; a shielded part shows a dim spark when hit.
- **Only about a third of the time is on the trigger**; the rest is flying round, breaking off, finding the next.
- **The guns are a chore and no threat.** Over a whole raid the small turrets landed 6 to 158 damage and the terrace
  batteries 8 to 113, where fighters did 600 to 3,300 and flying into the hull 150 to 1,050.
- **Why it feels dead** *(the cause)*. About 25 fighters do launch. But eight leave in the first two seconds, as it warps
  in 750 off, and fill the field's cap; after that one leaves only when another dies. Only 22 to 31% of launches are in
  your view, 315 to 440 off, where a fighter is 9 to 12 pixels wide in the hull's own colour. The hangar is empty by 90 to
  140 s: then 1 to 4 are out, for half the raid.

## 2. Three sections, one job at a time

*(Proposal)* Three sections, in the order you choose, each falling in the same three steps.

| Step | Meridian: FORE, MIDSHIP, AFT (one ring each) | Bastion: FORE WORKS, THE CANYON, AFT WORKS |
|---|---|---|
| 1. Open it | **Break the shield**: 2 emitters, one on each side of its ring | Works: **silence 2 batteries**; canyon: **cut 2 coolant lines** inside it |
| 2. Silence it | **Knock out fire control**: 1 node on the spine, under the ring | the same: 1 node (on the end, the belly or the keep's back) |
| 3. Gut it | **Wreck its bay**: 1, 2, 1 to break | Works: **wreck its hangars**, 2 each; the canyon has none |

**Thirteen things to break** on either ship, not 38 or 29, then the finisher. `crippled(cap)` becomes "all three sections
have fallen"; `plan.cripple` goes.

- **Physical reasons, not locks** *(Ruling)*. A ring's shield covers its node, guns and bays until both emitters fall. A
  battery's two hangars keep their doors shut but to launch, as today; breaking it jams them open. The rest may be broken
  in any order, and a step done early is ticked.
- **The node** *(role `firenode`; `node` is the leviathan's)* **silences the section's small guns** at once: they droop,
  dark. Shooting one for relief still pays its points; no step counts guns.
- **Fewer, bigger guns** *(Proposal, question 1)*: 18 on the Meridian (6 a section; 36 today) and 12 on the Bastion (24),
  each half again as wide (6.4 to 7.2, from 4.2 to 4.8); the 8 terrace batteries become 4 (15 to 16.5, from 11.3 to 12.5).
  Turrets fire every 1.9 s (Meridian) and 2.4 s (4.7 today), batteries 0.55 s (1): as much fire as now on the Bastion, a
  quarter more on the Meridian (§7).
- **A danger zone and a blind side** *(Proposal)*. Small guns cannot depress to the hull (a 15° dead cone, in battles
  too). Measured, 0.5 of the Meridian's 18 bear on you within 20 of the hull (3.4 of 36 today) and 2.4 at 150 to 300.
  Their shells burst within 10 of you for a bolt's damage: the middle distance hurts, and skill is going in low, or
  through a ring.
- **A bay's twin burns with it** *(Ruling)*. The Meridian's bays run through the spine in pairs, a Bastion sponson's two
  share a deck: wreck one and both are gone. Eight bays, four to break.
- **A section falls** when its steps are done: its lights die over the living capitals' 6 s, it fires and launches nothing
  and stays dark. The ship slows by a third and **rolls a quarter turn at 3° a second**: a fresh side.
- **The engaged section** is the one whose part you last damaged; until then, the nearest standing.
- **Places and hull** *(Ruling; the prototype's, tuned by the builder)*. Nodes, 11 to 12 in radius, 300 hull: on the
  spine's back under the fore and aft rings and its belly under the middle one; on the Bastion's fore end, belly and the
  keep's back. Coolant lines, 12 to 13, 180: one on each canyon wall, at opposite ends. Emitter, battery and bay hull as
  now. Total work about 2,260 (3,200 today) on the Meridian and 2,380 (2,890) on the Bastion.

## 3. The scramble

*(Owner: ships fly out, fewer than a fleet's.)* *(Proposal)* The defence is tied to what you attack.

| When | Who | Job (shared with the fleet battle) |
|---|---|---|
| It arrives | 3 strafers | patrol |
| First section attacked | 2 elite strafers, 1 strafer, 3 darts | interceptors: they come for you |
| Second | shield drone, 1 elite and 1 plain strafer, minelayer, 3 darts | guard; the minelayer works round the nearest bay standing |
| Last | sniper, 2 elite and 1 plain strafer, 3 darts, and the navy's own ship: an **Aegis** (Compact) or a **Tether** (Hegemony) | hunters |
| The finisher opens | 1 elite strafer | it follows you in |

- **25 in all, at most 8 out at once** (3 to 5 on average). 20 to 24 was first proposed; the bands need 25 (§7). The
  groups go by alarm, not by section, and do not grow with the sector (hull and damage do); repaired fighters come back on
  top. No bombers, breakers or raiders: a raided ship only defends. No new AI: each flies as its role does today, an elite
  as `makeElite` makes it, in the fleet battle's models for the same jobs.
- **The cause, fixed**: only the patrol is out as it warps in; an alarm's group leaves one at a time, 0.9 s apart, **from
  a bay you are looking at**, or after 5 s from the one facing you best. No bay standing, no one comes.
- **Seen leaving**: the bay flares red 2 s ahead with its siren, and each fighter has a bright trail and a small red
  bracket for 3 s. Without them the mockup's fighters were lost against the hull.
- **Measured in the prototype**: 51 to 79% of the Meridian's launches in view (22 to 31% today) and 34 to 54% of the
  Bastion's, whose bays all face outboard; after 90 s, 3 to 7 still out, not 1 to 4.
- **Repair and relaunch stays its signature** *(Owner, 2026-11-26)*: at 40% hull a fighter docks at the nearest bay
  standing and is back 9 s later, with the same flare.

## 4. The finishers

The third section down is the win: the ship is crippled and **the clear is paid then**, as today; the gate opens only once
the ship has broken up or jumped. *(Proposal)* Then it tries to jump: 75 s for the Meridian, 60 s for the Bastion, plus 10
s for each engine broken (the engines' only part in it). Finish it in time and it breaks up, for 25% of `capitalPay` more
(`FINISH_SHARE`, as in a fleet battle). Miss, and it jumps away crippled; nothing paid is lost. It holds still for it.

**The Meridian: the ring run** *(Owner)*. The rings overload: arcs crawl round them and each lights a coupling on its
inner face. A line of light runs through all three.

- **The way in** *(Ruling)*: the couplings sit a quarter turn apart (top of the fore ring, starboard of the middle, belly
  of the aft), so the line winds once down the hull. It passes the rings at 112, 124 and 112 from the axis, in the middle
  of an open quarter between the diagonal spokes, and swings 30 wider between them to clear the bay decks. By the plan's
  solids **every point is 42 or more from the hull**; the widest player ship's radius is 4.2. The tightest bend asks 1.4
  rad/s at cruise. Either end is a start.
- **The run**: the first coupling hit starts a 30 s clock. Each one broken snaps that ring's spokes and it tears loose
  behind you: its solids leave the hull's list for a drifting section, as `splitCapital` makes them. Miss one, or let the
  clock run out, and all three relight; go again while the ship is still here.
- **Coupling: 120 hull, 15 to 16 across the radius.** Measured with every player ship and five loadouts, sector 8 and the
  starting gun again at 15: **every one finishes in one pass at cruising speed**, in 10 to 17 s. Boosting takes 4 to 13 s,
  but with the starting gun it usually leaves a coupling standing: that is the skill. (The script could not hold an
  Interceptor in the lane at full boost.)
- **Under fire**: the guns are silent, so the rings do it. Each in turn, every 4 s after a 1 s glow, flashes across its
  own plane: 12 damage and a shove (the jelly's numbers) to anyone inside that ring. Time your pass.
- **The end**: `capitalbreak.js`'s blasts start at the far end and chase you out, and 5 s later it splits. From the last
  coupling the hull ends 180 away: 3 s at cruise.

**The Bastion: the forge** *(Proposal)*. With its coolant cut and its works dark the forge opens, burning.

- Only fire from within 180 of the forge counts, which is inside the canyon: the heat turns away the rest. Five columns of
  flame rise from the floor in turn (1 s glow, 2 s fire, 15 damage a second), one lane always clear. **Damage stays
  between dives**, so it is nerve, with nothing to repeat.
- **Forge: 360 hull.** Measured: half upgraded 14 to 18 s, maxed about 5 s, the starting gun 16 to 33 s, in one to three
  dives, every ship.

*(Ruling)* The older decision was "crippled in normal sectors, destroyed only in fleet battles". It now reads: **crippled
when you win, destroyed if you finish it** (question 2). This amends the living capitals' "a raid's rival never falls":
its Falling state starts at the third coupling or the forge.

## 5. Told in words and marks

*(Ruling; the messages spec's places and lengths, so after its build.)* The **goal line**, top left, always says the one
job and its count, with the section's steps under it, ticked as they fall; it replaces `raidText` and `raidLine`.

| Moment | Goal line | Centre card |
|---|---|---|
| Section engaged | `FORE SECTION · BREAK THE SHIELD · 1 OF 2` | none |
| Shield falls | `FORE SECTION · KNOCK OUT ITS FIRE CONTROL` | `SHIELD DOWN` / its guns answer to one node, under the ring |
| Alarm | unchanged | `SCRAMBLE` / six (seven, eight) fighters from its bays |
| Section falls | the next nearest section's | `FORE DARK`, `MIDSHIP DARK`, `CANYON DARK` / one section of three |
| Finisher | `THE RING RUN · 1 OF 3 · 0:21`, or `THE FORGE · HIT IT FROM INSIDE`; under it `IT JUMPS IN 1:15` | `RINGS OVERLOAD` or `FORGE OPEN` |

- **Only the current step's targets are marked**: amber brackets, name and distance, an edge arrow when out of view.
  Before you engage, one mark on each section.
- **One question, asked once** *(Ruling)*: `open(part)` in `capitalraid.js` (not shielded, behind a door or dark) is what
  the marks, aim assist, locks, your wing, bombers and honest targeting ask. A shot on a closed part ripples its shield.
- Mockups in `docs/mockups/capital-raid/`: `meridian-1-shield`, `-2-node`, `-3-scramble`, `-4-ring-run`,
  `-5-rings-overload`; `bastion-1-batteries`, `-2-canyon`, `-3-forge`. The prototype, with the effects and words drawn
  over it.

## 6. The fleet battle, your own capital and the Hive-ark

- **Shared**: the sections, their parts and steps, `open`, the marks and the jobs. A battle has no required order;
  breaking a node there silences six guns for good value, which answers "its defenses, hangar bay, all seems protected". A
  silenced gun counts as down for `defencesDown`; `bombTarget` (now `fleetjobs.js` `partFor`) puts emitters, batteries and nodes first.
- **Dark is read from the parts, and latches only in a raid** *(Ruling)*: so a battle's repairs, or the paid repair the
  owner asked for, bring a section back with its emitter or node, and `crippled` lifts.
- **The finishers there** *(Proposal)*: a bar at zero opens the finisher, whatever its sections. The window goes from 20
  to **30 s** (`CORE_WINDOW`): the run takes 10 to 17 and you must reach it. Yours: the bonus, as now. **Not taken, your
  capital's guns finish it**: its shells strike a Meridian's couplings a second apart, bow to stern, the rings tear loose
  and it breaks up behind them; or they fall into a Bastion's forge. Yours ends the same way if it loses.
- **Your capital** has the same parts, so half the cover mounts. `COVER_LANDED`, measured by hand, is in the squadron
  bands: PR 1 measures it again and tunes `COVER_EVERY` to hold it.
- **The Hive-ark** fits the same steps: burn a sac's roots, down its spitters, burst it; then the maw. Nothing is built.

## 7. Difficulty, pay and mastery

**No band is loosened, and none must move.** By the curve's model (`raidCost`, taught §2 and §3):

| Limit | Today | Staged: Meridian guns every 1.9 s | Staged: Bastion guns 2.4 s, batteries 0.55 s |
|---|---|---|---|
| Guns maxed, sector 12: at least 0.90 | 0.905 (Meridian), 0.910 | 0.905 | 0.905 |
| Step into the raid: at most 8% | 7.0%, 6.8% | 7.3% | 6.2% |

- The window is as narrow as today's; the interval, now each plan's own number, is the dial. A lighter defence (22 ships,
  no elites) fell to 0.58: that is why it is 25 with elites. The finisher is after the win, so outside the bands.
- `TURRETS_ON_YOU` (0.25) stays an assumption, and today's guns land far less than it says. The bursting shells close that
  gap: PR 1 measures what they land, and the owner is told before any band moves.
- **Pay** *(Ruling)*: as now, the top of the sector's band, half split by `POINTS` and half at the win. The split is over
  the thirteen and the engines (`firenode` 400, `coolant` 200, the rest as now); a bay's burnt twin pays nothing, and guns
  pay their points only. **Mastery and encounters** count the win, finished or not, as a boss downed; Encounters gains the
  node, the coolant line and the coupling.

## 8. Tests and performance

- **Lighter**, as a fleet battle needs: its step fell from 0.20 to 0.17 ms (97 live parts to 75), a Meridian raid's from
  0.11 to 0.09 ms (53 to 41). Measured in turns on a busy machine; the Bastion's runs differed too much to compare.
- The new look: at most 8 more draw calls (a sleeve, a line, pooled arcs), compiled as the view is built.
- Tests: steps open and tick; twins; a node silences only its section; dark latches only in a raid; each alarm rings once
  and never over 8 out; the lane clears every solid by 40; the couplings' relight and clock; the forge ignores fire from
  outside; a miss keeps the pay; the bands; the same seed, the same raid. `tests/tools/raid.mjs` keeps §1's script.

## 9. PR plan

PR 1 needs only #258 (merged), PR 2 the messages build. PRs 1 to 4 are in `world.js`: one at a time.

| PR | What | Size, model |
|---|---|---|
| 1 | Parts, sections, steps (told in `raidLine` for now), `open`, bigger guns; every band they move: raid, `COVER_LANDED`, battle model, fleet perf | full, large, Opus |
| 2 | Goal line, marks and cards; the scramble with its flare, trail and bracket; the raid's bands again | full, Opus |
| 3 | Both finishers in the raid, the jump clock, the break-up from one end | full, Opus |
| 4 | The finishers in the fleet battle and the AI's ending | medium, Opus |
| 5 | The look: sleeve, dark sections, arcs, forge fires; after living capitals PR 1, whose lights it uses | medium, Sonnet |

- PR 1 still launches today's fighters, so it needs an interval of its own (under 1.6 s, by the model); PR 2 sets §7's.
  **The fleet war's build should start after PR 1**, which gives it the parts and `open`; honest targeting too. Living
  capitals PRs 1 to 3 can go beside PRs 2 to 4 (not 1 or 5, in the same drawing files), its PR 4 after PR 4.

## Built

### PR 1: parts, sections, steps

The rules are pure, in `src/sim/capitalraid.js`: `stepsOf`, `jobOf`, `crippled`, `settle`, `shielded`, `silenced`,
`dark`, `open`, `raidJob` and `paidParts`. `open(part)` is what `ai.js targetable` asks, so aim assist, locks, the wing
and bombers follow it. Seconds to cripple and the bands are in the PR. `tests/tools/raid.mjs`, `raidband.mjs` and
`coverlanded.mjs` measure them again.

Numbers: small guns fire every 1.4 s on the Meridian and 1.1 s on the Bastion (the model: at 1.5 the unaligned gunned
floor broke, and under 1.05 the Bastion's step into a raid did), batteries every 0.55 s. `COVER_EVERY` went from 1.5 to
0.9 s, which holds `COVER_LANDED` on its own measurement (1.27 and 0.77 bolts a second against 1.26 and 0.78); on ten
seeds the Meridian reads 1.50 against 1.35 before and the Bastion 0.78 against 0.87.

Two numbers and one saving the plan did not foresee:

- `DEFENCE_GAIN` went from 1.2 to 0.9 (the fleet war design weighs 0.8). With thirteen targets a battle's defences go
  down in bigger lumps (a node silences six guns), and one unaided battle ended with the winner's bar at 17% against
  the battle model's limit of 15%. At 0.9 the worst is 14%.
- A capital gun's shell whose whole flight misses its own hull is no longer tested against it (`projectiles.js`
  `clearOf`): the faster guns had taken a fleet battle's hull tests from 312 spheres a step to 460 against a limit of
  400; it is 391.
- The sections, `open` and the steps reach the fleet battle as §6 says.

Rulings made while building:

- The line reads `SECTION · WHAT TO DO · n OF m · WHERE`, the where standing in for the marks of PR 2.
- A silenced gun only stops firing and stops being a target; its drooped, dark look is PR 5's.
- Each section fallen takes a third of the ship's full speed, so the last would stop it (it is crippled by then anyway).
- A shot-up small gun pays its flat points, no share of the capital's pay.
- A burst shell is a bolt that strikes a ship within the burst's reach; rocks and hulls still stop it at its own size.

### PR 2: the goal line, marks and cards, and the scramble

Rules in `src/sim/capitalraid.js` (`SCRAMBLE`, `scrambleOf`, `raidMarks`, the launch numbers), flown by `world.js`
(`raiseAlarm`, `stepScramble`); the words and marks in `ui/hud.js` and `ui/messages.js`; the bay's flare and the trails
in `render/scramble.js` (two draw calls), the siren in `audio.js`. `tests/capitalscramble.test.js`,
`capitalraidmarks.test.js` and `capitalraidlayout.test.js` (in Chrome, three sizes). Shots: `npm run shot --
raid-steps` and `raid-scramble`. The finisher's rows of §5 are PR 3's.

Where it leaves the sections above:

- **Intervals**: the Meridian's small guns fire every 1.8 s and the Bastion's every 2.3 s (§7 staged 1.9 and 2.4);
  batteries 0.55 s. The model now takes one wave an alarm, as a group comes only when you open a new section (one wave
  of the whole defence stepped 16 to 45% into a raid, against 8%), and leaves the follower out, as it comes after the
  win. §7's 1.9 and 2.4 counted it, and without it the unaligned gunned floor read 0.892 against 0.90.
- **The follower** (the twenty-fifth) jumps in behind you as the last section falls, where the finisher will open. In
  this PR that is the win.
- **A target behind its own hull** is bracketed in dashes and says where it is (`AT THE BOW`, `ON TOP`,
  `UNDERNEATH`, `AT THE STERN`, `FAR SIDE`): the Bastion's fore node stands on its bow face, where from a flank a
  bracket alone pointed at blank hull.
- A raided capital's alarm rings on your or your wing's first damage to a section, an engine counting for none; with
  no bay standing it rings nothing. So on a Bastion, felling the fore and aft works (every hangar) before touching the
  canyon keeps the hunters and their Tether aboard, though the model counts them.
- The bay is asked again before each launch, not once a group: one you have turned from is left for one you look at,
  and a bay flares again whenever the group moves to it or has been held back by a full field longer than a flare.
  Measured with `tests/tools/raid.mjs --fighters` (five seeds): 4 to 96% of the Meridian's launches in view and 0 to
  77% of the Bastion's, by loadout; the scripted pilot never turns to a flare, so a player should see more.
- The guard's minelayer runs across the mouth of the bay standing nearest it, 50 out, not ahead of you.

### PR 3: the two finishers

Rules in `src/sim/finisher.js` (the lane, `finisherMounts`, the columns, `openFinisher`), flown from `world.js` (the gate
waits for it); the break-up is `capitalbreak.js`'s (`chaseBlasts`); drawn by `render/finisher.js` (five meshes, each one draw, made with
the view) with the torn ring stripped from the capital's meshes (`render/capital.js stripRing`). Measured:
`tests/tools/finisher.mjs`. Shots: `npm run shot -- raid-finisher` and `raid-jump`.

Where it leaves §4 and §5:

- **A broken ring stays broken.** A miss or the clock relights only the couplings still standing: §4 has each broken one
  tear loose at once, so there is nothing of it to relight.
- The lane's turn eases off over 60 past the end rings (without it the line had a corner there); it stays 40.3 or more
  from every solid and asks under 1.4 rad/s.
- The blasts run from the end farther from you to 40 short of where you are. They are seen and heard only.
- At the cripple, `SECTOR CLEAR` is told in the news and not in the middle of the screen, so the finisher's card is the
  one card there.
- Ring flashes and the columns' burn are scaled by the sector's damage, as the jelly's are.
- Couplings and the forge pay no points; finishing pays.
- Pointing at the forge from beyond its reach, the bracket says `TOO FAR` (honest targeting).

### PR 4: the finishers in the fleet battle

The rules are still `src/sim/finisher.js`'s: a capital whose core is exposed (`capitalfight.js`) opens one, stepped with
the capitals (`world.js stepCapitals`), a raid's as before. Tests: `tests/battlefinisher.test.js`. Shots: `npm run shot --
battle-finisher` (taken) and `capital-fall` (left to the guns). Measured: `tests/tools/finisher.mjs --battle`.

Seconds from the core exposed to the ship finished, by the scripted pilot among both fleets, every ship and three
loadouts (`stock`, `maxed`, the starting gun at sector 15), the middle of three seeds, against the 30 s window:

| Starting | Meridian | Bastion |
|---|---|---|
| 900 away, by your own capital (the range the two hold) | 15 to 30 s; the Mattock and the Ironclad at sector 15 miss | 7 to 30 s; the Ironclad at sector 15 misses |
| 2,000 away | only the maxed Interceptor makes it | 17 to 27 s for six of the eight maxed; the rest miss |

So the window reaches as far as your own capital, for nearly every ship, and not much farther. The battle's bands are
untouched: they measure to the first bar at zero, before any finisher.

Where it leaves §6, and what it settles:

- **The exposed core is no longer shot.** Its finisher is the one way for you to end it: the core's own 400 hull and the
  hits on the hull near it are gone.
- **The guns' last shells** leave 3 s before the window closes and the first lands as it does, so a Meridian goes 2 s
  after it (three shells, a second apart), a Bastion under half a second after. Until the first lands it is still yours.
  They take only the couplings still standing. A Meridian they finish breaks up from bow to stern, a Bastion from its
  forge outward.
- **Only your fire counts on a coupling or the forge**, as only yours did on the core, and all of it: the half your guns
  do to a battle capital's other parts would have doubled the run.
- **Any ring torn off takes all that stood on it**, its emitters too (in a raid they are down by then).
- **Its shields fail as the core is exposed**, whatever emitters stand: every section opens and the sleeve fades, on your
  own capital too. A repair in that time brings none back.
- **It holds still**, as in a raid. Your own capital falling runs the same clock and ending, with no lane, no marks, and
  no flashes or flames to hurt you.
- **It pays through the clear**, as finishing the core did (`FINISH_SHARE`); the raid's own line and pay are the raid's.
- The rival's card is the finisher's (`RINGS OVERLOAD`, `FORGE OPEN`); `CORE EXPOSED` is now your own capital's. Under the
  goal line: `YOUR GUNS FINISH IT IN 0:22`; the run's own clock is not shown there, as the window always ends first. Once the
  shells land the goal is `YOUR GUNS FINISH IT` and its marks go. A part lost to the fall is no news.
- The warp hole of a lost battle opens while your capital is still whole, so it now allows for how far the wreck will
  spread, as a won battle's gate does.

### PR 5: the look

View only; no rule or number of the sim moved. The sleeve and its ripple are `render/shield.js` (one mesh a capital
with rings, a child of its hull); a fallen section's dark is `render/capitallife.js` (power, `uDead`) and
`render/capital.js` (paint); the silenced guns are `render/turrets.js`; the arcs, the lane and the forge's fires are
`render/finisher.js`; the wreck's glowing rents and fires are `render/capitalfight.js`. Shots: `npm run shot --
raid-look` and `raid-finisher`; GPU: `npm run gpuframe -- --scenes raidlook,ringrun,forge`.

Where it leaves the sections above, and what it settles:

- **The Bastion has no sleeve**: it has no rings, so no section of it is ever shielded. Its sections read open or dead,
  by its doors, lights, paint and guns.
- A shot turned away is told by the ripple alone; the bubble a shield flash drew round the part is gone for capital parts.
- A dead section keeps a third of its paint's colour and floor light or less, so it still reads as a hull.
- On your own side's capital the sleeve is drawn at 45%.
- The Encounters preview shows its capitals at rest, with no sleeve.
- Close to a ring, the lane, the arcs and the glow fade with their distance from the eye, so the coupling shows.
- A varying fed to `exp` or `pow` is clamped: on a grazed triangle it is carried past its corners, and one overflowed
  pixel bloomed the whole frame white.
- `gpuframe`'s `ringrun` scene had been flying a Bastion (the page's pilot is Compact); it and `forge` now name their
  capital.

## For the owner *(answered 2026-12-21: the recommendation in each)*

1. **Half as many small guns, each half again as big and firing faster?** Recommended: yes. It is what you asked of "so
   many and so small", and it is also what makes the battle cheaper to run.
2. **A raided capital destroyed if you finish it?** You approved the Meridian breaking up. Recommended: the same for the
   Bastion, and one you do not finish still jumps away crippled, with the win and its pay yours.
3. **25 defenders, 8 at once, led by elites?** Recommended: yes; fewer would make the raid easier than you set it.
4. **An elite in the finisher, not a named pilot?** Recommended: an elite. Named rivals keep their own arrivals, and one
   here every raid would wear them out and push the difficulty over your limit.
