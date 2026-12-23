# Rival flights: the enemy's named pilots fly as we do

Designed 2026-12-08 with the owner. Builds on `2026-11-26-war-campaign-design.md` (the rosters, their records and the
downed-and-recover cycle in `src/sim/pilots.js settlePilots`), the squadron (`src/sim/squadron.js`, `wing.js`), the
kits (`src/sim/kits.js`) and the seating of named pilots (`src/sim/seating.js`). It **reverses one ruling of the war
spec** (its line "a ship: one of the shared roles for a rival, one of the six player ships for your side"): a rival now
flies a player ship too. The owner's decisions are marked *(Owner)*; the coordinating session's proposals the owner
approved are marked *(Approved)*; everything else is a ruling of this spec *(Ruling)*. Numbers marked *measure* are
set by the builder in the harness (§8), not here.

## Intent

*(Owner, 2026-12-08)* "A duel against people like us, has to be rare." The enemy's named pilots should be our equals:
"special enemy will have the same kind of ships, upgrades, loadouts, consumables, as a normal player or similar to our
squad", and sometimes "a group of that".

Why now: "currently the named rivals are kind of weak, 2-4 shots of my rail driver (maxed out obviously), in sector 8
and below, is an easy kill once found."

What was found (2026-12-08, on main after #231):

- A named rival is an elite with a name: a raider hull (mostly a dart or a strafer) at 1.5×, 2× or 4× toughness by
  tier, an elite's kit at level 1 (a primary on the gun roles, one secondary, one module), no shield unless a veteran
  (an ace's kit at level 3). A regular dart at sector 8 has about 69 hull and shield together; a maxed Wayfarer has
  320 to 440.
- It flies no better than a plain elite, and usually worse: its traits only ever lengthen its reactions and widen its
  aim (`pilotFlying`), where a plain elite flies with every trait at 1.
- It is common, not rare: from sector 4 it takes the seat of a lone elite of its role and side 45% of the time, two a
  sector at most (as an upper bound, about 60% of sectors at sector 6 and 80% at sector 8; the role match makes the
  real rate lower, not measured).

Goals: a rare fight that is hard on purpose; named faces that come back; the same roster cycle our squadron lives by.
Non-goals: a new sector kind, a route card marker, a new class of enemy beside the roster. Anti-goal: a rival tuned
down until it fits the ordinary bands, which is how they became weak.

## Approaches

1. **A rival squadron sector**: a new special sector kind, marked on the route. Rare and free to be hard, but the
   special share is full (0.001 left) and the owner did not want a sector kind.
2. **The named rivals themselves, upgraded and regrouped** *(Owner's pick)*: "We dont need a special rival sector,
   just replace the named rivals sectors chance with this... an enemy roster that can occur randomly."
3. **A new class apart from the roster** (rogue hunters): no ruling to reverse, but no names or history, and the weak
   rivals stay weak.

## 1. What changes *(Owner)*

- Named rivals no longer take lone elites' seats. `PILOT_ODDS`, `MAX_NAMED` and the per-elite seating go; lone elites
  stay exactly as they are, anonymous. The tests and tools built on that seating (`tests/pilotsim.test.js`,
  `runpilots.test.js`, `rider.test.js`, `warpace.test.js`'s `seatedIn`, `curvekit.js sectorWaves({ cast })`) are
  rewritten for flights in the PR that removes it.
- Named rivals arrive only as a **rival flight**: 1 to 5 of the rival side's roster, each in a player ship with a
  player's kit, in an ordinary sector, at random.
- The wave around them **does not shrink**: "I dont want wave around them to shrink, it should be a hard round."
  `seating.js pay()` goes with the seating.

## 2. How often, and how many *(Approved, 2026-12-08)*

The owner: "1/15 in first sector, and it goes higher slightly the more sectors we clear. Also the chance of more named
rivals show up increases too", and "15 and up add 5th (the most) we can have."

**The chance a sector has a flight**: `1/15 + 0.02 × (sector − 1)`, capped at 0.30 (reached at sector 13).

| Sector | 1 | 2 | 3 | 4 | 6 | 8 | 10 | 12 | 13+ |
|---|---|---|---|---|---|---|---|---|---|
| Chance | 6.7% | 8.7% | 10.7% | 12.7% | 16.7% | 20.7% | 24.7% | 28.7% | 30% |

**The size of the flight**, drawn once the sector has one:

| Sector | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 1 to 3 | 100% | | | | |
| 4 to 6 | 70% | 30% | | | |
| 7 to 9 | 40% | 40% | 20% | | |
| 10 to 14 | 25% | 35% | 25% | 15% | |
| 15 and up | 15% | 25% | 25% | 20% | 15% |

Rules *(Ruling)*:

- Where the old seating applied: an aligned pilot at war, the space waves of an ordinary sector (solo or squadron),
  never a surface, an objective, a capital raid or a fleet battle. One flight a sector at most.
- The flight is drawn from the rival roster's pilots who are not recovering; a flight is as large as its draw or the
  pilots available, whichever is fewer, and a sector whose roster has nobody flying has no flight.
- The chance applies from sector 1 (the owner's "1/15 in first sector"), where the old seating began at sector 4.
- **A rival with a score to settle** (a history with you, not yet met this run) still finds you: the first eligible
  sector from sector 4 (as today, `ELITE_FROM`) has a flight whatever the chance, led by one of them. **One forced
  flight a run**, not one for each such rival as today: the others with a score join that flight first, up to its
  drawn size, and after that are picked first for any flight the chance brings.
- The draw is seeded with the sector (`createRng(seed).fork('flight')`) and made for every eligible sector whether or
  not it has a flight, so a sector's flight is the same on a retry and no other draw shifts. Building and placing the
  flight draws from that fork only, never from the sim's or the wing's rng.
- Over a 12-sector run this comes to about two flights *(derived)*.

## 3. What a flight is *(Owner)*

"Make the named rival come in 1-4 ships [now 1-5]... One being like a named elite that leads a bunch of raiders, more
being like a squad."

- **One pilot**: added to an ordinary group of their side in the middle wave, at its head (the group keeps every
  ship it had, and its lone elite if it has one), and arrives with it.
- **Two or more**: arrive together as a squad in the middle wave, as one enemy group at one spawn point, in
  formation, beside that wave's ordinary ships. (Your own squadron's arrival code places ships behind you on your
  wing; only the look, the kit and the paint are shared with it.)
- In a squadron sector the flight meets your squadron: your mates and wingmen engage rival pilots as any enemy
  (they are not "yours to take", unlike a bounty ace).
- *(Ruling)* The leader is the pilot with a score to settle when there is one, otherwise the highest tier.

## 4. The ship and what it carries *(Owner in outline; the details are rulings)*

"The same kind of ships, upgrades, loadouts, consumables, as a normal player or similar to our squad."

- **Ship**: one of the six player ships, from the pilot's seed, by the rule a mate's ship is chosen (`mateShip`),
  in the rival side's paint. The side-only ships (Shepherd, Ironclad) stay out, as their spec rules.
- **Loadout**: by the rule a mate's kit is chosen (`mateKit`, the ally kit table), less what an enemy cannot fire
  today: no lance (the enemy kit stepper has no charged shot) and no penetrator. Any other common primary and
  secondary, any shield (a bulwark or a nova behaves as an ace's does; the others are plain capacity), and a module
  (never cloak or drone, which stay the player's; a rookie has none, as a rookie mate has none). Levels by tier, as a
  mate's: rookie 1, regular 3, veteran 5. The new primaries open to them by the tier rule in `kits.js` (`TIER_RANK`,
  exported for this). The kit is drawn on its own seed fork, so an existing rival's kit changes once, when this lands.
- **Upgrades** *(Owner, 2026-12-08; reverses "as tough as a player")*: hull and shield by the player's own formula for
  that ship (`SHIPS` and the Hull and shield levels) at the tier's level, times a multiplier by tier
  (`squadron.js RIVAL_TOUGH`), not the enemy hull curve, so the same in sector 1 and sector 15. The owner suggested
  about 1.5× a rookie rising to about 2.5× a veteran, tuned to the time-to-kill targets of §8 with dodging doing most
  of the work; as built they are **1.3× a rookie, 1.35× a regular, 1.6× a veteran**, under the suggestion because
  dodging alone about doubles the time to kill.
- **Consumables**: what kitted enemies already use, used as a player would: flares against a homing missile, a repair
  at half hull, overdrive. No new consumable AI; a rival does not carry beacons, decoys or the rest.
- **Their kit at what they fight** *(Owner, 2026-12-08: "Rivals missiles and secondaries should be able to fight the
  wingmen")*: a rival's secondaries and module turn on whatever they fight, you or a wingman or a mate alike, by the same
  rules and scaling as an elite's at you (a seeker or swarm locks it within its reach and cone, flak bursts by it, mines
  are sown across its path, an EMP reaches it: a wingman in a rival's pulse loses its shield as you do). Only a lock
  on you warns you; turning from one prey to another, what their kit held lets go. Rivals only: an ordinary elite's and an
  ace's kit stay on you (the bounty ace's own build decides its). A wingman or mate carrying flares throws them at a
  rival's seeker homing on them, as you do (the wing's flares already answered any homing missile on them).
- **What it is in the sim**: an enemy of a new role, `rival`. Its speed, turn and boost come from its ship's `SHIPS`
  row, as a wingman's do (`wingShip`); it is steered by the hunting mind a turned wingman already flies with
  (`wing.js turnedThink`, "you first" among its quarry), made to serve an enemy; its points and wave weight are the
  role's own, *measure*. The pilot's stored role stays as data: it still chooses their habit, and nothing else reads it.
- **Flying**: by their traits and habit, on a map of the rival's own: a trait of 0.5 flies as a plain elite does,
  above it better (tighter aim, quicker reactions, earlier breaks), below it worse. Today's map can only make a named
  enemy worse than a plain elite. Your mates' map is not touched (for a mate a trait of 1 is a perfect shot, which is a
  different scale), so the squadron's bands and `MATE_FIRE` do not move.
- **Dodging** *(Owner, 2026-12-08; the numbers are rulings)*: lined up in your sights (you have them as your target,
  your lead on them) or hit, a rival dodges, from the traits every named pilot already has, so each differs:
  **reflexes** how quickly they react once lined up; **nerve** whether they hold an attack run under fire or break away
  early; **aggression** how soon they turn back in. The **style** is their habit's: a jinker jinks (a hard weave, a
  kick of boost, guns still on you), a hunter rolls (a corkscrew about your line of fire), the rest break hard across
  it, boosting and holding fire. One mechanism keyed on a pilot's traits and habit (`wing.js dodgeControls`, `pilot.dodge`),
  deterministic, drawing nothing. The owner wants it for every named pilot: **this PR turns it on for rivals only**;
  your squadron's mates (it moves the squadron bands) and the bounty's ace each get it in a build of their own.
- **Fire**: their guns hit by the enemy kit rule (`KIT_DPS`, the homing cut) on the `rival` role's own fire rate,
  scaled by one term *measure* (`RIVAL_FIRE`) so a flight meets its band (§8). A full player's damage against a
  player's hull would be a two-second fight.
- **No side abilities**: the X abilities stay the player's.

Building them: today only `addWingman` builds a player ship, and it is tied to your side (paint, refit, the wing list,
the ally damage branch). A rival is an **enemy** (in `sim.enemies`, so it holds a wave open, is targeted, scored and
drawn as one) built from the same plan (`planShip(look, shipId, …, kitLoadout(kit))`). The builder shares one function
for "a named pilot's player ship" between the two teams and does not copy `addWingman`.

## 5. The roster's cycle *(Owner)*

"The named enemies should have downed planes and pilots that come for you. It goes through the same cycle as if our
squad has a downed ship. Pilots that didnt survive gets replaced. Tho make it a higher chance that they do."

The cycle already exists for both rosters (`settlePilots`): a downed pilot rolls to live, a survivor is out one to
three runs and returns in a new ship, the dead are replaced at once by a rookie with a fresh name. What changes:

- **Rivals live more often** *(Owner; the numbers are a ruling)*: a rival's odds of living are your pilots' odds for
  the same loss and nerve (`SURVIVE`, `SURVIVE_NERVE`) plus 0.2, capped at 0.9, so the steadiest veteran still dies one
  time in ten and the roster still turns over. `lives` takes the side for this; `SURVIVE` itself does not change.
- A rival downed in a flight is recorded as downed by you, as a seated pilot is today; their record, experience and
  tier rise as now, so a rival who keeps surviving you becomes a veteran in a better-kitted ship.
- Recovery stays counted in runs, as your squadron's is, one to three for either side.
- **A rival shot down counts for more in the war** *(Owner, 2026-12-08: a rival shot down counts for more in the war;
  the terms are rulings)*: each rival you shoot down moves the line `MOVES.rivalDowned` for your side, and if they live
  they are out longer than one to three runs (`pilots.js RIVAL_RECOVERY`, five to seven). Rivals are rare and hard now,
  so each one downed matters; it speeds the war for a pilot who wins duels and does nothing for one who does not.
  - *(Owner, 2026-12-08, on PR #239)* "I feel the rival kill is too big of a deal, fleet battle 12 is good, rival kill
    make it 6": `MOVES.rivalDowned` is 6, a fleet battle stays 12. With the push halved the longer recovery comes back
    in, and `PILOT_PUSH` and `RECKONING` move the least that holds the war's pace (§8, the Built section's grid).

## 6. The size of the fight *(Owner: "Adjust the size of the fight accordingly")*

Read as: a flight must not crowd the wave out, nor be crowded out by it.

- The field's room grows by one ship for each rival in the flight (a term of its own; your mates add one place per
  two), from the first flight of one, so the ordinary wave arrives whole beside a flight of five. The field is sized
  before the waves are seated today (`world.js fieldMax`), so the flight is drawn first.
- `MAX_FIELD_ROOM` rises by five with it, and with it the pools sized from `MAX_FIELD` (the HUD's edge arrows, the
  wind-up rings) and their tests.
- The perf tests (`tests/*perf.test.js`) cover a flight of five in a squadron sector with four wingmen; the result is
  said in the PR. No perf baseline is raised without saying why.

## 7. What the player sees *(Ruling)*

- No route card marker: a flight is a surprise.
- On arrival, a callout naming the leader and the count (as a named pilot's arrival is called today), and the squad
  radio reacts as it does to a named rival.
- Names over the ships and the roster cards on the right (#220) work as they do for named pilots now.
- The Encounters tab shows the rival side's roster in their player ships.
- A rival's kill pays what a named pilot's kill pays today; no bounty is added.

## 8. The harness and the band *(Approved in outline; the numbers are the owner's to set)*

The owner: "its okay if they make a round more difficult, because its supposed to be."

- **The ordinary bands do not move** and are not measured through a flight: every band case runs with no flight in
  the sector, as it runs with no twist today. No band the owner set is loosened. The cases that today hold the bands
  with the whole rival roster seated among the lone elites (`tests/curve.test.js`, fresh and seasoned) go with that
  seating: an ordinary sector no longer has a named rival in it, and a flight is held by its own band below.
- **A flight has its own band**, measured in `tests/curvekit.js` for flights of 1 to 5 at sectors 1, 4, 8, 12 and 15,
  fresh and seasoned rosters:
  - a **floor** *(Owner, 2026-12-08: time to kill is the measure, not shots)*: the time the reference pilot at full
    upgrades on a maxed rail driver needs to kill one rival of each tier, in seconds. The owner's targets: a rookie about
    12 s, a regular about 18, a veteran about 25 to 30 ("Lets try that for now"). The floor is set a little under each
    (`tests/curvekit.js RIVAL_FLOOR`: 10, 15 and 25 s on the median), and tuned to land near the targets with dodging
    and the toughness by tier of §4;
  - a **ceiling**: a sector with a flight is at most *K* times the attrition and kill time of the same sector without
    one. The builder measures the range the design gives at each size and the owner picks *K* before PR 2 merges.
- **The step bands skip a flight sector**, as the curve already does not advance over a fleet battle: the sectors
  either side are compared with each other.
- **A rarity test** pins the chance and size tables of §2 over many seeds.
- Terms to measure: `RIVAL_FIRE`, the toughness and threat of each ship at each tier, the lift of the rival's flying
  map.
- **The war's pace** (`tests/warpace.test.js`): rivals are downed only by you, you will meet them less often, and
  they will live more often, so the war's pace moves. It is re-measured in each PR and `PILOT_PUSH` and `RECKONING`
  retuned to hold the test's band; if it cannot hold, the build stops and reports. In PR 1 they could not alone (the
  owner's ruling of 2026-12-08 above, §5): see the Built section for the grid.

## 9. Save compatibility *(Ruling)*

A roster pilot's stored role stays and is still validated on load; it now chooses only their habit, and their ship
comes from their seed. Old saves load unchanged, with no migration; a rival's kit is redrawn once (§4).

## 10. PR plan *(Ruling)*

Each is a full build (Opus), one at a time: they share `run.js`, `world.js`, `seating.js` and `tests/curvekit.js`.

1. **PR 1**: the shared builder for a named pilot's player ship on either team; the `rival` role, its mind and its
   flying map; a flight of one at the chance of §2 (every draw is size 1), with its place of room, replacing the
   seating, its pay and the tests built on them; the harness terms, the floor, the rarity test for the chance; the
   war's pace re-measured.
2. **PR 2**: the size table (flights of 2 to 5), the squad arrival, the field's room and `MAX_FIELD_ROOM`, the ceiling
   band (the owner picks *K* from the measured range), the perf tests; the war's pace re-measured.
3. **PR 3**: the survival odds (the war's pace re-measured), the Encounters tab, the callouts and radio.

## For the owner

- **The ceiling *K*** (§8): yours to pick once PR 2 has measured it.
- **One forced flight a run** (§2): today every rival with a score to settle finds you once a run; here one flight a
  run is forced and the others join it or wait for the chance. Say if each should still get their own.
- **The roster's band cases go** (§8): the ordinary bands were also held with the whole rival roster seated in the
  waves. With no named rival in an ordinary wave those cases have nothing to measure, and the flight's own band takes
  their place.
- **Sector 1**: a rival in a player-level ship against a stock pilot is a real threat even alone; the floor and
  ceiling are measured there first, and if a lone rookie at sector 1 cannot fit any sensible ceiling the builder stops
  and reports, as with any band.
- **The long tail** (PR 1): against the reference pilot, 5 of 48 regular and 13 of 48 veteran duels ran past 60 s
  (none of the rookies). The medians are on your targets; feel a few long ones in play and say if they drag.
- **Dodging for your mates and the bounty ace** follows in builds of their own (this PR is rivals only), as you asked.
- **The bounty ace** is not changed here. The owner agreed (2026-12-08) to keep it a rogue in a raider hull (so the player
  ships stay the mark of a roster pilot) and to buff it in its own small spec: better flying, a kit that rises with the
  sector, a bounty to match.
- **Squadron sectors down to 30%** (your decision, 2026-12-08: today about 42% from sector 3, up to 52% at either end
  of the war line) was a separate tuning build, since built (the objective sectors design, "Built: squadron
  sectors down to 30%").
- **Hopping in and out of the bay** is not limited by the 30-second bay clock (#234); only rising prices discourage it.

## Built: PR 1 (a flight of one)

What was built:

- **The flight** (`src/sim/seating.js`, rewritten): `flightChance`, `drawFlight` on the sector's `flight` fork (two draws
  for every sector a flight may come to). A flight of one joins the first ordinary group of the rival side (not an
  elite wave's, an ace's, a raid's or a fusion's) from the middle wave out, at its head (`FLIGHT_AHEAD` = 40 ahead of
  the group's first ship as it spawns); the group keeps every ship. The field's room grows by one for it. The old
  seating, `PILOT_ODDS`, `MAX_NAMED`, `pay()` and `PILOT_HULL` are gone, with `tests/seating.test.js`,
  `pilotbudget.test.js`, `pilotai.test.js`, `curvekit.js sectorWaves({ cast })`, `PILOT_THREAT` and the roster band
  cases of `tests/curve.test.js`.
- **The forced flight**: one a run, the run's `war.forced` once a sector with it has been flown (advanced past, or a
  leg folded; a sector flown again forgets it).
- **The rival** (`world.js addRival`): an enemy of the role `rival` (`ROLE_STATS`, a quarry role), in their player
  ship from their seed (`mateShip`), built by the one function for a named pilot's player ship (`pilotShip`) that
  your mates' arrival uses too, in their side's paint; `squadron.js rivalToughness` (×`RIVAL_TOUGH` by tier); their
  kit `pilots.js rivalKit` (`kits.js RIVAL_KIT`, on the `rival kit <tier>` fork, so every rival's kit was redrawn once);
  flying `pilots.js rivalFlying` (`RIVAL_MAP`); thinking `wing.js rivalThink` (the turned wingman's mind: `pickQuarry`
  by habit, re-picked every `QUARRY_EVERY` × their reflexes, kept as a raider's quarry so a decoy draws them and their
  kit fires on it); dodging `wing.js dodgeControls` (`DODGE`, `DODGE_STYLE`). `POINTS.rival` = 165 (× ELITE_POINTS:
  what a named pilot paid on the mean over the roles they flew). The nameplate names their ship. The war's Pilots
  dossier shows the tier and player ship, and the rival kit.
- **The war**: `MOVES.rivalDowned` = 6 a rival you shoot down (the owner's on PR #239; 11 as first opened), a rival you
  shoot down out 5 to 7 runs if they live (`RIVAL_RECOVERY`), `PILOT_PUSH` 3 → 2.5, `RECKONING` 0.1 → 0.11.
- **A rival's kit at what they fight** (the owner's on PR #239): `world.js kitPreyOf`, rivals only.

Measured (tests/rivals.test.js; one rival against the reference pilot at full upgrades on a maxed rail driver, weaving,
the aim assist on the lead; 48 seeds of ship, kit and habit; every trait at the tier's mean on a fresh cast: rookie 0.45,
regular 0.6, veteran 0.8; capped at 60 s):

| Tier | ×toughness | Median | Mean | Fastest | Past 60 s | Floor | Without dodging (median) |
|---|---|---|---|---|---|---|---|
| Rookie | 1.3 | 12.4 s | 13.9 s | 4.8 s | 0 of 48 | 10 s | 7.2 s |
| Regular | 1.35 | 17.3 s | 25.3 s | 7.2 s | 5 of 48 | 15 s | 9.7 s |
| Veteran | 1.6 | 29.3 s | 34.6 s | 10.0 s | 13 of 48 | 25 s | 15.1 s |

At every trait 0.5: medians 12.7, 19.3 and 31.9 s. About 97% of the shots the pilot fires land, with dodging or
without; dodging cuts the time the pilot has them lined up (rookie 13% → 9%, regular 15% → 9%, veteran 17% → 10%).
Before this PR's dodging and toughness (as §4 first stood) a maxed rail downed a rookie in about 3 shots and 5.4 s.
`RIVAL_THREAT` (what one lands a second on the pilot, at `RIVAL_FIRE` = 1 and sector 1): rookie 2.6, regular 4.8,
veteran 9.0, the term PR 2's ceiling is measured with.

The war's pace (tests/warpace.test.js, ordinary play's mean runs / weak play's losses of 30 / the bought roster's mean
and least): main before the flights 9.57 / 28 / 6.02 and 4. With flights and nothing retuned 12.16 / 27 / 6.65. Tried:

| PILOT_PUSH | RECKONING | rivalDowned | Longer recovery | Ordinary | Weak lost | Bought mean / least |
|---|---|---|---|---|---|---|
| 3 | 0.07 | – | – | 10.93 | 10 | 6.41 / 4 |
| 3 | 0.08 | – | – | 11.32 | 20 | 6.44 / 4 |
| 3 | 0.05 | – | – | 9.90 | 4 | 6.19 / 4 |
| 4 | 0.05 | – | – | 10.02 | 9 | 5.49 / 3 |
| 5 | 0.04 | – | – | 9.61 | 8 | 4.74 / 3 |
| 3 | 0.1 | – | 3–5 runs | 11.39 | 24 | 6.47 / 4 |
| 3 | 0.1 | – | 4–6 runs | 11.00 | 24 | 6.46 / 4 |
| 3 | 0.1 | 10 | – | 9.66 | 24 | 5.90 / 3 |
| 3 | 0.12 | 12 (one a run) | 3–5 runs | 9.65 | 28 | 5.89 / 3 |
| 2.5 | 0.14 | 12 (one a run) | 3–5 runs | 9.75 | 25 | 6.36 / 4 |
| 2.5 | 0.14 | 12 | – | 9.43 | 28 | 6.32 / 4 |
| **2.5** | **0.14** | **11** | – | **9.64** | **28** | **6.40 / 4** |

PR #239 opened on the last row (11). The owner then ruled the push to 6 (2026-12-08); with it, tried:

| rivalDowned | Recovery (you shot them down) | PILOT_PUSH | RECKONING | Ordinary | Weak lost | Bought mean / least | Fails |
|---|---|---|---|---|---|---|---|
| 6 | 1–3 | 2.5 | 0.14 | 10.94 | 28 | 6.80 / 4 | ordinary |
| 6 | 3–5 | 2.5 | 0.14 | 10.68 | 28 | 6.67 / 4 | ordinary |
| 6 | 4–6 | 2.5 | 0.14 | 10.43 | 28 | 6.68 / 4 | ordinary |
| 6 | 3–5 | 3 | 0.1 | 10.02 | 24 | 6.07 / 3 | ordinary, bought least |
| 6 | 3–5 | 2.5 | 0.12 | 10.15 | 23 | 6.53 / 4 | ordinary |
| 6 | 4–6 | 2.5 | 0.12 | 10.01 | 23 | 6.52 / 4 | ordinary |
| 6 | 4–6 | 2.7 | 0.12 | 10.09 | 25 | 6.42 / 4 | ordinary |
| 6 | 4–6 | 2.5 | 0.11 | 9.90 | 19 | 6.48 / 4 | holds |
| 6 | 4–6 | 2.5 | 0.1 | 9.78 | 16 | 6.39 / 4 | holds, weak thin |
| 6 | 4–6 | 3 | 0.1 | 9.80 | 23 | 6.07 / 3 | bought least |
| 6 | 4–6 | 2.7 | 0.1 | 9.70 | 19 | 6.23 / 3 | bought least |
| 6 | 5–7 | 2.5 | 0.12 | 9.92 | 23 | 6.47 / 4 | holds |
| 6 | 5–7 | 3 | 0.1 | 9.59 | 22 | 6.05 / 3 | bought least |
| 6 | 5–7 | 2.7 | 0.1 | 9.58 | 18 | 6.22 / 3 | bought least |
| 6 | 5–7 | 2.5 | 0.1 | 9.61 | 16 | 6.35 / 4 | holds, weak thin |
| **6** | **5–7** | **2.5** | **0.11** | **9.77** | **19** | **6.43 / 4** | **holds (built)** |

Built: the last row. With PR 3's +0.2 to a rival's survival modelled on it: 9.76 / 19 / 6.39 and 4, no change. The
headroom under 10 runs is about a quarter of a run.

Rulings:

- The chance and the forced flight count by the sector number a player sees, not the curve.
- A sector a flight may come to holds an ordinary group of the rival side; elsewhere nothing is drawn.
- A rival with a score to settle is picked first in any flight, also a chance flight before sector 4.
- The forced flight counts as flown once its sector has been flown.
- On the rival map nerve breaks a rival off only below 0.5 (`breakAt` up to half their hull at a nerve of 0).
- A rival fires only on what they fight. With no foe (you cloaked or down) they fly to where you were last seen.
- A rival's kit damage keeps the enemy kit rule's difficulty growth; their hull and shield do not grow.
- A rival's shield is their kit's (a bulwark's or a nova's as an ace's), never rescaled again by `bulwarkShield`.
- A rival's wreck wakes as a strafer, as a wingman's player ship does, carrying no pilot or kit.
- The floor and threat are measured at each tier's mean traits (the owner asked for the measure as before; at 0.5 the
  medians are a little longer, above).
- A stun limps a rival; a fused one flies erratically, its mind at the fusion's pace, as any fusion.
- "Under fire" is a hit by a shot (yours, your wing's, any ship's), not a rock's or the heat's; most dodges start on a
  hit, since the reference pilot rarely holds a rival lined up long enough for the lined-up trigger alone.
- A rival's kit (secondaries and module) turns on what they fight (`kitPreyOf`), you or a ship of your side; only a
  lock on you warns, and your ship's lock slow slows only a lock on you.
- `kits.js TIER_RANK` stays unexported: `gunsAtTier` (exported) is all a rival's kit needs.

## Built: PR 2 (flights of 2 to 5, flying as a squad)

Built as amended by the squadron duel design (§3, §7; its build 2). `src/sim/squad.js` is one pure mind for a side;
`src/sim/rivalsquad.js` puts its orders on a flight's ships.

**As the spec says:** the size table and one forced flight a run (§2); the field's room (+1 a rival) and
`MAX_FIELD_ROOM` up by five (§6); arriving together, one hail from the leader, two at a time on your worst-hurt mate for
12 s, never more than two on you, covering their own, one hurt under a quarter of its hull pulling out, nerve with the
whole flight breaking at half, and a rival's fire on your mates halved (`RIVAL_ON_MATE`); a rival shot down still moves
the war's line 6 and is out 5 to 7 runs.

**Rulings made while building, to overturn if wrong:**

- The leader is the rival with a score to settle, else the highest tier (oaths and the nemesis are not built).
- The mate picked on is marked by the pickers' names (`KITE · ON WREN`); radio calls for it are radio PR 4 and 5.
- A flight of two picks on a mate with one, so the other can stay on you.
- One held off you with no one else to go for circles you and holds fire; hitting it swaps it in.
- A flight of one is as PR 1 built it (agreed by the coordinating session, 2026-12-22): it breaks off for a while when hurt and comes back, and never pulls out. The
  squad's rules are for two or more. (Letting one alone jump away would let most flights escape the war's count.)
- A pilot the Bloom fuses costs their flight no nerve until the fusion is shot down.
- Hitting one that picks on your mate draws it onto you, and no other takes its place until they choose again.
- `RIVAL_ON_MATE` halves every rival's fire on every wingman of yours, a flight of one included.
- The squadron duel's "at most two of a side out" and three-minute rule are the duel's, not a flight's.

**The draw** is seven draws for any sector that may bring a flight (whether, how many, five picks), where §2 said two.

**Big flights against a lone pilot keep their strength and size** (the owner, 2026-12-22: "Keep them deadly"): a flight
is not smaller or weaker when you have no wingmen.

**The ceiling *K* (§8) is 7, from sector 4.** The coordinating session's choice of 2026-12-22, following from the owner's
answer above and the builder's recommendation; the owner has been told and may still change it. Modelled (`tests/curvekit.js flightCost`, held in
`tests/curve.test.js`): leader a veteran and the rest regulars (fresh), or all veterans (seasoned), against the maxed
reference pilot with no wingmen. Kill time / attrition of the sector with the flight over without it, at the largest
size drawn there:

| Sector | Fresh | Seasoned |
|---|---|---|
| 4 (2) | 4.07 / 5.30 | 4.07 / 6.61 |
| 8 (3) | 2.81 / 3.52 | 2.81 / 4.28 |
| 12 (4) | 2.54 / 3.17 | 2.54 / 3.83 |
| 15 (5) | 3.21 / 3.79 | 3.78 / 6.15 |

**Sectors 1 to 3 are outside the ceiling**, held by the floor only. The ceiling is a ratio to the sector's own waves, and
the reference pilot (maxed) clears those early waves in seconds (about 1 s of fire at sector 1), so even one rival is
several to 25 times them: no sensible *K* could hold there. What can turn up, measured:

- **Size:** always one (the size table; no forced flight before sector 4).
- **How often:** in 3,000 modelled runs, a flight flew in 3.8% of sector 1s, 5.4% of sector 2s and 5.7% of sector 3s
  (under the table's 6.7, 8.7 and 10.7%, as sectors with no ordinary wave of theirs bring none); 14% of runs meet one
  in the first three sectors.
- **An average lone pilot against it**, the flight by itself with no waves, 96 fights a sector, 300 s at most (won /
  lost / neither):

| Sector | Stock ship (level 1) | Half upgraded (level 3) |
|---|---|---|
| 1 | 45 / 2 / 49 | 88 / 0 / 8 |
| 2 | 45 / 4 / 47 | 88 / 0 / 8 |
| 3 | 44 / 4 / 48 | 87 / 0 / 9 |

  With the stock ship the median win takes 85 to 101 s and about half the fights are not over at 300 s; a rookie was
  never the death of them (0 of 23 a sector), a veteran once or twice in 10. The scripted pilot never breaks away or
  uses a consumable, and in play the sector's waves fire too.

**Flown in the sim** (`tests/tools/flightfight.mjs`, a flight by itself, scripted pilots who never break away or use a
consumable; 12 fights a cell, sector 8, fights won of 12 by size 1 to 5):

| Pilot | Alone | With three wingmen |
|---|---|---|
| Average | 11, 7, 4, 3, 2 | 12, 10, 11, 9, 7 |
| Good | 12, 11, 8, 7, 8 | 12, 12, 12, 11, 11 |

**The war's pace** (`tests/warpace.test.js`, a flight now breaking by nerve): ordinary play 8.99 runs on the mean
(6 to 10); weak play loses 17 of 30 first wars, 31 of 60 (32 on main; over half needed). Nothing retuned.

**How often:** 1,030 flights in 2,000 modelled runs (sectors 4 to 10): 746 of one, 229 of two, 53 of three, 2 of four.

**Cost: the 0.8 limit holds.** The squadron duel design's §9 limits five rivals and four mates, with a squadron
sector's wave, to 0.8 of the busiest boss fight's step; `tests/flightperf.test.js` holds it. It failed (0.90 to 1.06)
while the perf tests timed code the JIT had not compiled yet; timing a warmed game (#291) it reads 0.56 to 0.71 over
five runs. The limit was not moved.

## Built: PR 3 (rivals live more often; the Encounters tab shows their ships)

**The odds (§5).** A downed rival lives on your pilots' odds for the same loss and nerve plus `RIVAL_EDGE` 0.2, at most
`RIVAL_MOST` 0.9: broke up 0.45 to 0.8 by nerve (was 0.25 to 0.6), burned 0.8 to 0.9 (was 0.6 to 0.95). So the steadiest
rival whose ship burns now dies one time in ten, up from one in twenty. Every downing of a rival rolls so, a duel's
too; the nemesis still makes no roll, and a duel still puts out at most two a side. Your pilots' odds are unchanged
(an ejection seat still takes them past 0.9).

**The war's pace** (`tests/warpace.test.js`, every band as it stood; `PILOT_PUSH` and `RECKONING` not retuned):

| | Before | After |
|---|---|---|
| Ordinary play, runs a war takes (mean / median) | 8.99 / 9 | 8.90 / 9 |
| Weak wars lost, of 30 | 17 | 17 |
| Bought roster, mean / least | 6.24 / 4 | 6.21 / 4 |
| Fit rivals after 30 runs, weak / ordinary / strong | 7.73 / 6.82 / 6.50 | 7.68 / 6.55 / 6.15 |
| Fit of yours after 30, the same | 7.32 / 7.62 / 7.73 | 7.33 / 7.63 / 7.77 |
| Rivals' rosters under four fit (band: at most 20%) | 0 / 1.6 / 5.5% | 0 / 2.1 / 10.2% |
| Veterans after 30, yours and theirs, ordinary | 3.47 and 3.52 | 3.45 and 3.62 |
| The same, strong | 3.23 and 2.63 | 3.07 and 2.70 |

(The figures are `tests/warpace.test.js`'s diagnostics, run on the odds before and after.)

**Fewer rivals are fit, not more.** A rival who dies is replaced by a fit rookie at once; one who lives is out 1 to 3
runs, or 5 to 7 when you shot them down. Living more often so means more of the roster recovering. At strong play the
rivals have fewer than five fit after 22% of runs (15% before), fewer than two after 0.9% (0.3%) and none after 0.1%.
At ordinary play: 8.1% (6.2%), 0.1% and none. A flight is as large as the pilots fit, as §2 has it. Shortening
`RIVAL_RECOVERY` would give them back; it was the owner's push of 2026-12-08, so it was left.

**The Encounters tab (§7).** A side's Pilots page names each pilot's ship on their tile and stages the chosen one in
the pane (`show.js stageShow({ pilot })`): a show like any entry's, the rival brought in by `sim.spawnRival`, so it is
their plan, paint and kit as a sector flies them, firing its own weapons. The page opens on the first pilot, so the
pane never shows some other enemy. The ship is shown whether or not you have met its type (before, the pane showed the
pilot's stored raider role once you had, a ship no rival has flown since PR 1). With no side chosen the page says why
it is empty, as before. Nothing new is saved (§9).

**Left out:** §10's callouts and radio were built by the radio voices design.

