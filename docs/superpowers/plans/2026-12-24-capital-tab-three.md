# The capital tab, PR 3: what your capital puts out

Row 3 of §10 in `../specs/2026-12-23-capital-tab-design.md`, changed twice by the owner on 2026-12-24 ("Decided", 6 and 7): the
engines no longer make the ship come more often, and what is bought are things that defend it, for a little help. Tier: full.

1. `src/sim/capitalstate.js`: the defences are sold two levels; `TOUGHER`, the engines' tenth, on every part and not the hull bar;
   `guards`, what the ship puts out; the odds by level go.
2. `src/sim/capitalguard.js`, test first: shield plates in the way of the enemy's shells, gun platforms on the ship's own cover
   guns' code, decoys for bombers and missiles. `world.js` gets a few lines, `fleetjobs.js` and `broadside.js` one place each.
3. The shapes, all in `src/gen/shipkit/guards.js`; drawn by `src/render/capitalguards.js`, in flight and in the tab.
4. The tab's words and bars; one line in the comms the first time each is lost, or decoys go out.
5. **Tuned by measuring** (`fleetwar.mjs --levels`), each improvement alone and all together: at most 5 points more battles won by an
   average or a weak pilot, either navy, and nobody flying with everything bought under 0.25.
6. Squadron sectors, if `tests/squadbands.js` holds unchanged with the platforms' bolts in the model.
7. Shots of the tab, and of each ship before and after, near and far.

Tests: `capitalguard` (new), `capitalstate`, `capitalhurt`, `capitalrun`, `capitalmodel`, `dockdom`, `capitaltablayout`, `battlemends`,
`battleorders`, `fleetperf`, `warpace`, `curve`, `curvesquad-*-capital`, `capitallook`, `capitalpicture`.
