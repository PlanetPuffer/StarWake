# Wing fixes: the ground, your side's refit, your perks

The owner's brief (2026-12-07): close the wingman items in `docs/backlog.md`. Rulings go in a Built section of
`docs/superpowers/specs/2026-11-23-allies-design.md`.

1. **The ground.** Measure first (Node probe, the clearance test's setup: you hugging a rocky surface 25 over it with a
   beacon wing, seeds 1–20, the drawn wing and each of the six ships forced). The pull-up (`ai.js pullUp`) predicts a
   straight line along the velocity, cut short at the goal (`timeToMeet`), and acts only once that line comes under the
   clearance: a dive at a low spot, or a path the steering bends down onto a spire, is caught too late.
   - Test first: widen `tests/wing.test.js`'s clearance test to seeds 1–20 for every ship (a test-only `ship` on
     `callWing` so each ship is flown), seen failing.
   - Fix in `pullUp`, shared by every flier on a surface (the same fault puts enemies into mesa walls, see the
     backlog's "Creature expansion, PR 8"): an escape check. The path the pull-up's own steering would fly (a climb along
     its heading, wings level) is flown ahead in the ship's own flight model (`stepAtmosphere`, or `stepFlight` for a
     creature that floats) for a couple of seconds; when its lowest point comes within a margin of the least clearance,
     the ship climbs now, whatever its goal. The straight-line clearance (the goal's look-ahead) stays as it is for the
     ordinary keeping of height.
   - Check whether the escort steering really holds a dive its spot does not ask for (the Allies part 2 note); fix in
     the wing if it does, else record the ruling.
   - Re-pin any pinned enemy path test that moves (surface runs only; space is untouched), each with its reason.
2. **Your side's refit on your wing.** Test first: a wingman of your side carries your side's refit hull and shield
   edits (Compact ×0.9 hull, ×1.15 shield; Hegemony ×1.1 hull), elites and mates too; unaligned none. The Bloom's wing
   is fused (`fusion.js fuse`, PR 4a), which stands for its refit: no second flesh or shield cut (ruling). Build it in
   `sides.js` (a `wingRefit(side)` from the refit's own `hull`/`shield` edits) and `world.js addWingman`. Re-measure
   every band in `tests/curve*.test.js` and the squadron bands; tune only builder's numbers if one moves.
3. **Perks never reach a wingman.** Tests: your ship's perks (Ram plate, Fortress, Momentum, Marksman, Knife fighter,
   the hull and shield perks, the once-a-sector perks) and your rank's own perks leave a wingman's hull, shield, damage,
   flight and the hits it takes as a perkless pilot's would; the squadron's rank perks (`squadSlots`, `allyElites`,
   `squadTier`) still reach it as meant. Fix any leak found.
4. Full suite, a fresh opus review, CHANGELOG, Built section, verify-checklist lines, backlog (strike the closed lines,
   a section for deferred minors), PR (not merged).
