# The Reaver: escorts that fight, derelicts stripped

The owner's answers to two of the Reaver's open questions (`docs/backlog.md`, "Sides: the Reaver"): its escorts fight
on their own, and it strips the field's derelict hulks too. One small PR on `reaver-escorts-derelicts`.

## 1. Escorts fight on their own

- `ai.js` `escort`: an escort holds station on its guard while its quarry (picked as every dart's: the nearest hostile
  ship, you preferred) is out of `ESCORT_REACH` of the guard; once it comes within, the escort flies its dart attack
  on it, firing, and goes back to station when it leaves. `ESCORT_REACH` = `REAVER_RANGE` (450), the stolen turret's
  reach, so the group engages as one.
- Being hurt still breaks them off for good (`breakOff`, unchanged).
- The stolen turret already fires on its quarry within 450 wherever it flies; a test pins that it does so unprovoked.
- Delete the hold-fire wording; the escort's `fire: false` is gone with station-keeping's own return.
- A raid's Reaver arrives beside the nearest thing it can strip (a wreck or a derelict) between ARRIVE_NEAR (500, out of its reach) and its
  strip range of you, on the side facing you; with none, where any raider would.

## 2. Derelicts stripped

- The sim keeps one record per field derelict (`sim.derelictHulks`: its seed, its spheres, `side` drawn from its seed,
  `stripped`, `left`); its spheres stay the obstacle grid's as scenery, whole, stripped or not.
- `wreckOf` takes the nearest strippable of wreck hulks and derelicts (a derelict by its nearest sphere); `reaver` and
  `stepStrips` work on the spot (`stripSpot`: a hulk itself, a derelict's sphere nearest the Reaver).
- A derelict's `side`: Compact or Hegemony evenly from its own seed (fork `'side'`): the turret takes that side's kind.
- The view: a stripped derelict is redrawn bare (no greebles, darker hull) once it is stripped.
- Stripped derelicts are used up: `stripped` true, so the creature expansion's waking cannot take them.

## Harness

- `REAVER_PLATES` by environment: a wreck field's Reaver has three, any other two.
- Re-check the escorts' modelling (darts firing throughout): now about right.

## Tests first

`tests/reaver.test.js`: escorts engage a hostile within reach unhurt (you, a rival); hold station with none in reach;
return to station; turret fires unprovoked; a raid's Reaver arrives by a derelict; derelict records; strips a
derelict into a plate, the hulk still colliding; cap of four across wrecks and derelicts; stolen kind from the seed;
stripped derelicts never taken again. Existing escort tests adjusted to the new rule.
