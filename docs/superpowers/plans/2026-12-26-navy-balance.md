# Plan: both navies' new capital ships, balanced

Spec: `docs/superpowers/specs/2026-12-24-capital-look-design.md` ("Built: both ships balanced"). Tier: full.

1. **Why weak hands lose more than nobody.** `fleetwar` gets an `idle` pilot (does nothing, in the battle a pilot flies) and flags that
   leave out either squadron. Who damages what, by side and hands, is counted in a scratch copy of the sim.
2. **Mend the cause by one rule**: fire on a battle capital's closed part lands on what keeps it closed (`capitalraid.js` `keeperOf`,
   two lines in `world.js` `hurt`). Test first (`battlesim`). How much of it does is tuned by `fleetwar`, 120 battles a
   cell on seeds 1001 to 1120, then held by 240 a cell on fresh ones; at most four rounds.
3. **Small guns**: `raid --taken` for both ships and `raidband`; numbers change only if a band asks.
4. **The Talon's shutters**: drawn back whenever you are within `WATCH_RANGE` of the hull (`capitallife.js` `drawnBack`); test in `capitallife`.
5. **The late frame as a shell tears**: a look, mended only if its cause is found.
6. The tests that hold the shares, `improvedwins`, the bands; the review; the docs.
