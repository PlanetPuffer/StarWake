# The war, PR 1: the campaign and the front line (§1)

Spec: `docs/superpowers/specs/2026-11-26-war-campaign-design.md`, §1. Test-first, each step's tests seen failing first.

1. **The campaign** (`src/sim/campaign.js`, new). A war record `{ campaign, history }`: the campaign's seed, number,
   the two sides at war (the playable human sides), its front (a name and an environment mix drawn from the seed,
   never a name in the history), the line (a whole number from −100 to 100, from the first side's view), runs flown
   and the line's path; the history the last five campaigns, newest first. `newWar`, `mergeWar` (field by field),
   `lineFor(campaign, side)` (the line from a side's view; null for a side not at war).
2. **What moves it.** `MOVES` (rival sector cleared, border cleared, front line lost; capital raids, fleet battles
   and warp holes at zero), a run's tally of them (`tallySector`), the short run's weight, and the resistance near
   either end, integrated over the move. `shiftOf` gives the new line and the reasons; the pilots' push is PR 2's seam.
3. **Banking and resolution** (`bankWar`). A run for a side at war that is not assisted moves the line and counts; at
   either end the campaign is won or lost for the run's side, pays its bonus, goes into the history, and the next
   front opens from the seed.
4. **The save** (`progress.js`). `war` in `startingProgress`, `mergeProgress` (a save from before starts its first
   campaign) and `resetProgress` (kept).
5. **The run** (`run.js`). `createRun` fixes the line at launch (`run.war.line`, null when not at war);
   `advanceRun` tallies the sector left; `endRun` tallies the last, banks the war, adds the bonus; the summary's war
   line and `fromWar`, repaired by `mergeSummary`.
6. **Territory from the line** (`territory.js`). `territoryMap(line)`: forward moves "yours" into rival 1, back the
   other way; the flanks unchanged; the middle is `TERRITORY_MAP`. `drawTerritory` takes the line; `routeCards` and
   `createRun` pass the run's.
7. **The model.** A test simulating plausible runs over the real route cards: runs to resolve, the stretches' pace.
   Size the bonuses against the economy kit. Harness diagnostics at both extremes of the line.
8. **Readouts.** The warp screen's war line (line, runs, pending shift), the summary's rows, the hangar's War section.
9. Docs: the spec's Built section, CHANGELOG, backlog.
