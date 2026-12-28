# The end of the road: the plan (the duel, step 2, first part)

Spec: `../specs/2026-12-27-starwake-boss-design.md`, "The end of the road, round by round". Behind the duel's debug key; nothing of it is in any run.

1. `src/sim/starwakerounds.js`: five slices of hull, the order in each, what a slice that lasts gets. No clock but the rest between two attacks.
2. `src/sim/starwakebreath.js`: Starfall's five forms from one shell. 3. `src/sim/starwakestars.js`: the constellation's three ends from one figure.
4. `src/sim/trail.js`: a wake that stays, and is blown out. 5. `src/sim/starwakewarm.js`. 6. `src/sim/starwakeagain.js`: the chases; the world stands the ship (`standTwin`).
7. `starwakefight.js` runs them beside what it had; `world.js` only gives them their shots, blasts and burns.
8. `src/render/starwakeroad.js` and `starwakefrost.js`: all of it in a few instanced draws, thin near the eye.
9. The measuring pilots learn an answer to each; then the table, `HULL` and `RESTS.between` first, never the signs. `tests/starwakeroad.test.js`, a test a rule.

Next: Communion in round 3; the constellation's window in round 5; the wreck, the jump and the Gate.
