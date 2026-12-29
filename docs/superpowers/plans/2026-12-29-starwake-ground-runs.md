# A ground battle met in a run (row 5 of the ground war, second half)

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, sections 9, 10 and 4. The battle itself is there (`ground-front`).

1. **The deal** (`src/sim/fronts.js`, `run.js` `routeCards`): last of all, on a stream of each card's own, a planet card a navy's pilot is offered, on ground a battle is built for, may be a front line: `card.front = { theirs, role }`. No boss, two waves above. Odds by whose space it is; your own space's is 0 till a defence is designed. Never where the run is owed a boss. `run.front` follows the card; the run of boss-less sectors is as it was.
2. **The sector** (`world.js`): two waves, the descent, the battle; won: the clear with half of the pay, a supply drop, the gate; lost: the gate alone. The other half is shared over what you and your wing break (`warend.js`), in place of those kills' points.
3. **The books** (`run.js`, `campaign.js`, `summarymodel.js`): mastery 2 as a boss sector, the war's line 5 or 2.5, a battle lost told and moving nothing.
4. **Walkers** met alone leave deserts (`walkerpath.js`).
5. **What is told**: the map's mark and line, the card's line, the descent, the end; a guide page.
6. **Measured** by `tests/tools/groundruns.mjs`: battles by sector and side, walkers, pay a run before and after.
