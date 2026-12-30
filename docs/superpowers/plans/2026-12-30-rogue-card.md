# Rogue space's card: plan (PR 4 of the rogues' sector)

Spec: `docs/superpowers/specs/2026-12-29-rogue-sector-design.md`, sections 1, 4, 5 and 8. Built on PRs 1 to 3.

**What it is.** One of a route's own cards becomes `Rogue space`: a territory of a kind of its own (`rogue`), laid out as
the rogues' space, over the Breaking Shore where the run may have a planet, its boss drawn from the usual ones.

1. **The deal** (`src/sim/run.js offerRogues`, its numbers in `src/sim/roguecard.js`), last of all, on a stream of its own:
   from sector 5, one route in four, once a run. It takes the place of an ordinary solo card, and only where another card is
   left that is neither a raid, an incursion, a fleet battle, a duel nor an objective (so no story sector is touched, and
   whoever passes is forced into nothing). The rest of the deal is the same to the last bit. A run that begins late is
   dealt none among the sectors it skips.
2. **The sector.** `run.rogue` goes by the territory. Two waves in space, the shore, the boss; where the last sector was a
   planet's, the space alone with its waves and the boss. No twist, trap, dead ship, distress call or space event.
3. **Pay** as open space's. Measured beside an ordinary sector.
4. **Words:** the card's lines, the map's picture with the rogues' mark, a line as you arrive in space and on the ground.
5. **Measured:** how often it is met (`tests/tools/rogueruns.mjs`, which also holds the deals against another checkout's),
   pay and difficulty, the four band sets on GitHub, `simtrace`.

**Tests:** `tests/roguecard.test.js` (the deal, the streams, the once, the sectors skipped, what it never replaces, a run
flown through all three layers, each side's pilot, an attack on the base due at the same warp), `tests/routemodel.test.js` and the
map's (words and picture).
