# The curve does not advance over a fleet battle

Fixes the band breach fleet battles PR 4 (#197) merged with (docs/backlog.md, "a step between kinds over a fleet
battle"): a battle uses up a sector number but flies no waves and no boss, so the sector after it stood two sectors'
growth above the one before, 28.3% across a change of kind against the kinds band's 23%. Ruling (the coordinating
session's): the sector after a battle is planned at the battle's own number on the curve.

## Shape

- `run.curveLag`: how far the curve stands behind the route's `run.sector` (the battles flown); 0 at `createRun`.
  `curveOf(run)` is `run.sector − run.curveLag`; `curveAfter(run)` the next sector's, a sector up or the same when the
  run's sector is a battle. `advanceRun` keeps the lag. (Built first as an absolute `run.curve`; changed to a lag
  because tests and debug that set `run.sector` would have left an absolute curve behind.) A run without the field
  (made before it existed) has no lag. Runs are not stored mid-way (only the summary is), so
  "surviving a save" means surviving every run transform: `restartSector`, `foldLeg`, `advanceRun`.
- `sectorOptions` passes `sector.curve` beside `sector.number`. `createSim` keeps `sim.sector` (the route's number)
  and adds `sim.curve` (`sector.curve ?? sector.number`).
- Follow the curve (difficulty): `difficulty`, the waves (`planWaves`, escort, defend, intercept plans), named pilots'
  seating, distress calls, the surface's mix, targets and guard sites, lone hostiles, extra groups, the wing
  (`planWing`), a raid's complement; in the route draw, the boss pool and the capital raid's opening sector.
- Follow the route (unchanged): the sector number shown, route draws and their seeds (card count, planets, twists,
  mix, territory, objectives, battle offers and due count), the scene (`planSector`, the descent biome), pay
  (boss/battle/capital pay, bounties, rescues, objective pay, clear bonus, landing prices, surface bonus), the war's
  counts and shift, mastery and standing, the summary.

## Tests first

1. `tests/run.test.js`: curve 1 at start; advances a sector normally, holds over a battle; restartSector and foldLeg
   keep it; a run with no `curveLag` is at its sector; sectorOptions carries it; the route after a battle at 7 never
   draws the ironmaw (from 8) or a capital raid.
2. `tests/world*.test.js`: a sim at sector 9, curve 8 has sector 9 and difficulty(8), and its waves are sector 8's.
3. `tests/curve.test.js`: the step over a battle: before at b − 1, after at `curveAfter` of the battle at b, every pair
   of kinds held to `stepBand(false)`, one kind to `stepBand(true)`; the "left to the owner" wording gone.

## Docs

Spec "Built" note (ruling, which consumers follow which), backlog entry replaced, CHANGELOG, roadmap status.
