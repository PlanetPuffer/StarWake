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
- **Upgrades**: hull and shield by the player's own formula for that ship (`SHIPS` and the Hull and shield levels) at
  the tier's level, not the enemy hull curve: a rival is as tough as a player in that ship at that level, in sector 1
  and in sector 15 alike.
- **Consumables**: what kitted enemies already use, used as a player would: flares against a homing missile, a repair
  at half hull, overdrive. No new consumable AI; a rival does not carry beacons, decoys or the rest.
- **What it is in the sim**: an enemy of a new role, `rival`. Its speed, turn and boost come from its ship's `SHIPS`
  row, as a wingman's do (`wingShip`); it is steered by the hunting mind a turned wingman already flies with
  (`wing.js turnedThink`, "you first" among its quarry), made to serve an enemy; its points and wave weight are the
  role's own, *measure*. The pilot's stored role stays as data: it still chooses their habit, and nothing else reads it.
- **Flying**: by their traits and habit, on a map of the rival's own: a trait of 0.5 flies as a plain elite does,
  above it better (tighter aim, quicker reactions, earlier breaks), below it worse. Today's map can only make a named
  enemy worse than a plain elite. Your mates' map is not touched (for a mate a trait of 1 is a perfect shot, which is a
  different scale), so the squadron's bands and `MATE_FIRE` do not move.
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
- Recovery stays counted in runs, as your squadron's is.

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
  - a **floor**: the time the reference pilot at full upgrades needs to kill one rival of each tier, in seconds,
    *measure*, set so a maxed weapon never again kills one in 2 to 4 shots; a rival's hull and shield are a player's
    by §4, so the floor is about how well it flies and how it uses its kit;
  - a **ceiling**: a sector with a flight is at most *K* times the attrition and kill time of the same sector without
    one. The builder measures the range the design gives at each size and the owner picks *K* before PR 2 merges.
- **The step bands skip a flight sector**, as the curve already does not advance over a fleet battle: the sectors
  either side are compared with each other.
- **A rarity test** pins the chance and size tables of §2 over many seeds.
- Terms to measure: `RIVAL_FIRE`, the toughness and threat of each ship at each tier, the lift of the rival's flying
  map.
- **The war's pace** (`tests/warpace.test.js`): rivals are downed only by you, you will meet them less often, and
  they will live more often, so the war's pace moves. It is re-measured in each PR and `PILOT_PUSH` and `RECKONING`
  retuned to hold the test's band; if it cannot hold, the build stops and reports.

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
- **The bounty ace** is not changed here. The owner agreed (2026-12-08) to keep it a rogue in a raider hull (so the player
  ships stay the mark of a roster pilot) and to buff it in its own small spec: better flying, a kit that rises with the
  sector, a bounty to match.
- **Squadron sectors down to 30%** (your decision, 2026-12-08: today about 42% from sector 3, up to 52% at either end
  of the war line) is a separate tuning build; it is in the queue in `docs/roadmap-status.md`.
- **Hopping in and out of the bay** is not limited by the 30-second bay clock (#234); only rising prices discourage it.
