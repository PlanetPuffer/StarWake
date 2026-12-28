# Cairn's yard, Gunnery school and Beacon (the home-planet design's PR 8)

1. **Yard** (`sim/base.js`): `yardWork(base)` (what it mends next, and in how many sectors), `yardOn(base)` (one more sector
   cleared), `mark` as an act; `run.js` `sectorOn` steps it with `quiet`, for a cleared sector alone. The map: `N`, a button,
   `Yard: Wall 3 in 2 sectors`; `sceneOf` hands the scene what stands in scaffolding.
2. **School**: one factor, `SCHOOL` in `base.js` (the guard of a skipped attack uses the same), laid on each gun by `baseguns.js`,
   gone when the school breaks in the fight.
3. **Beacon**: `sim/baseships.js`, the base's own roster of ships: who flies, `baseThink`, `BASE_SHIP_FIRE`. `basefight.js` calls
   them once, as the tower falls under half with the Beacon standing. They fly in `sim.wing`, so whatever meets a ship of your side
   meets them, marked `ofBase`: no place of your wing, no turn, no call, no row on the HUD, no pay.
4. **The tower's armour** drawn at II and III.
5. **Words**: Homes broken, the three buildings, how-to-play, the comms.
6. Balance (`basefight`, `basepace` with a yard and without), cost (`baseperf`, `gpuframe`), `simtrace`, the page.
